import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { withAuth } from '../lib/auth.js';
import User from '../models/User.js';
import admin from '../lib/firebaseAdmin.js';

process.env.NODE_ENV = 'test';

function createMockRes() {
  return {
    statusCode: null,
    jsonData: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.jsonData = data;
      return this;
    },
  };
}

test('withAuth default (no loadDbUser option) calls User.findOne and loads req.dbUser', async () => {
  const fakeDbUser = {
    _id: 'db-user-1',
    firebaseUid: 'userDefault1',
    displayName: 'Alice',
  };
  const findOneMock = mock.method(User, 'findOne', async (query) => {
    if (query?.firebaseUid === 'userDefault1') {
      return fakeDbUser;
    }
    return null;
  });

  try {
    let seenDbUser = undefined;
    const handler = async (req, res) => {
      seenDbUser = req.dbUser;
      return res.status(200).json({ ok: true, dbUserId: req.dbUser?._id });
    };

    const protectedHandler = withAuth(handler);
    const req = {
      headers: { authorization: 'Bearer mock-token-userDefault1-verified-password' },
      _mockDb: true,
    };
    const res = createMockRes();

    await protectedHandler(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(findOneMock.mock.callCount(), 1);
    assert.deepEqual(seenDbUser, fakeDbUser);
    assert.equal(res.jsonData.dbUserId, 'db-user-1');
  } finally {
    findOneMock.mock.restore();
  }
});

test('withAuth with loadDbUser: false skips User.findOne and sets req.dbUser to null while verifying token', async () => {
  const findOneMock = mock.method(User, 'findOne', async () => {
    throw new Error('User.findOne should not be called when loadDbUser is false');
  });

  try {
    let seenUser = null;
    let seenDbUser = undefined;
    const handler = async (req, res) => {
      seenUser = req.user;
      seenDbUser = req.dbUser;
      return res.status(200).json({ ok: true, uid: req.user?.uid });
    };

    const protectedHandler = withAuth(handler, {
      requireEmailVerified: true,
      loadDbUser: false,
    });
    const req = {
      headers: { authorization: 'Bearer mock-token-skipUser1-verified-password' },
      _mockDb: true,
    };
    const res = createMockRes();

    await protectedHandler(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(findOneMock.mock.callCount(), 0);
    assert.equal(seenDbUser, null);
    assert.equal(seenUser.uid, 'skipUser1');
    assert.equal(seenUser.emailVerified, true);
  } finally {
    findOneMock.mock.restore();
  }
});

test('withAuth with loadDbUser: false skips dbConnect outside test env while default calls dbConnect', async () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevGlobalMongoose = global.mongoose;

  const authMock = mock.method(admin, 'auth', () => ({
    verifyIdToken: async () => ({
      uid: 'prodSimUser',
      email: 'prodsim@example.com',
      email_verified: true,
      firebase: { sign_in_provider: 'password' },
    }),
  }));
  const findOneMock = mock.method(User, 'findOne', async () => null);
  const connectMock = mock.method(mongoose, 'connect', async () => ({
    connection: { readyState: 1 },
  }));

  try {
    process.env.NODE_ENV = 'development';
    global.mongoose = { conn: null, promise: null };

    let skipHandlerCalled = false;
    const skipProtected = withAuth(
      async (req, res) => {
        skipHandlerCalled = true;
        return res.status(200).json({ ok: true, uid: req.user.uid, dbUser: req.dbUser });
      },
      { requireEmailVerified: true, loadDbUser: false }
    );

    const reqSkip = { headers: { authorization: 'Bearer real-looking-jwt-token' } };
    const resSkip = createMockRes();
    await skipProtected(reqSkip, resSkip);

    assert.equal(resSkip.statusCode, 200);
    assert.equal(skipHandlerCalled, true);
    assert.equal(resSkip.jsonData.dbUser, null);
    assert.equal(connectMock.mock.callCount(), 0);
    assert.equal(findOneMock.mock.callCount(), 0);

    // Now test default (loadDbUser defaults to true) calls dbConnect
    let defaultHandlerCalled = false;
    const defaultProtected = withAuth(async (req, res) => {
      defaultHandlerCalled = true;
      return res.status(200).json({ ok: true });
    });

    const reqDefault = { headers: { authorization: 'Bearer real-looking-jwt-token' } };
    const resDefault = createMockRes();
    await defaultProtected(reqDefault, resDefault);

    // dbConnect either called mongoose.connect (if MONGODB_URI existed at module load)
    // or threw missing MONGODB_URI inside dbConnect (handled as 500 before handler ran).
    const calledConnect = connectMock.mock.callCount() > 0;
    const attemptedDbConnectWithoutUri = resDefault.statusCode === 500 && !defaultHandlerCalled;
    assert.equal(calledConnect || attemptedDbConnectWithoutUri, true);
  } finally {
    process.env.NODE_ENV = prevNodeEnv;
    global.mongoose = prevGlobalMongoose;
    connectMock.mock.restore();
    findOneMock.mock.restore();
    authMock.mock.restore();
  }
});

test('withAuth with loadDbUser: false rejects missing or forged tokens with 401', async () => {
  const findOneMock = mock.method(User, 'findOne', async () => {
    throw new Error('User.findOne should not run on 401');
  });

  try {
    let handlerCalled = false;
    const protectedHandler = withAuth(
      async (req, res) => {
        handlerCalled = true;
        return res.status(200).json({ ok: true });
      },
      { requireEmailVerified: true, loadDbUser: false }
    );

    const resMissing = createMockRes();
    await protectedHandler({ headers: {} }, resMissing);
    assert.equal(resMissing.statusCode, 401);
    assert.equal(resMissing.jsonData.code, 'UNAUTHORIZED');
    assert.equal(handlerCalled, false);

    const resForged = createMockRes();
    await protectedHandler(
      { headers: { authorization: 'Bearer forged.invalid.token' } },
      resForged
    );
    assert.equal(resForged.statusCode, 401);
    assert.equal(resForged.jsonData.code, 'INVALID_TOKEN');
    assert.equal(handlerCalled, false);
    assert.equal(findOneMock.mock.callCount(), 0);
  } finally {
    findOneMock.mock.restore();
  }
});

test('withAuth with loadDbUser: false rejects unverified email with 403 when requireEmailVerified is true', async () => {
  const findOneMock = mock.method(User, 'findOne', async () => {
    throw new Error('User.findOne should not run on 403');
  });

  try {
    let handlerCalled = false;
    const protectedHandler = withAuth(
      async (req, res) => {
        handlerCalled = true;
        return res.status(200).json({ ok: true });
      },
      { requireEmailVerified: true, loadDbUser: false }
    );

    const req = {
      headers: { authorization: 'Bearer mock-token-unverifiedUser9-unverified-password' },
    };
    const res = createMockRes();
    await protectedHandler(req, res);

    assert.equal(res.statusCode, 403);
    assert.equal(res.jsonData.code, 'EMAIL_VERIFICATION_REQUIRED');
    assert.equal(handlerCalled, false);
    assert.equal(findOneMock.mock.callCount(), 0);
  } finally {
    findOneMock.mock.restore();
  }
});

test('Routes that need req.dbUser still receive it and keep default withAuth behavior', async () => {
  const fakeDbUser = {
    _id: 'mongo-user-99',
    firebaseUid: 'routeDbUser',
    displayName: 'Bob',
  };
  const findOneMock = mock.method(User, 'findOne', async () => fakeDbUser);

  try {
    const dbUserConsumingHandler = withAuth(
      async (req, res) => {
        return res.status(200).json({
          userId: req.dbUser?._id,
          displayName: req.dbUser?.displayName,
        });
      },
      { requireEmailVerified: true }
    );

    const req = {
      headers: { authorization: 'Bearer mock-token-routeDbUser-verified-password' },
      _mockDb: true,
    };
    const res = createMockRes();
    await dbUserConsumingHandler(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(res.jsonData.userId, 'mongo-user-99');
    assert.equal(res.jsonData.displayName, 'Bob');
    assert.equal(findOneMock.mock.callCount(), 1);
  } finally {
    findOneMock.mock.restore();
  }

  // Confirm dbUser-dependent routes were NOT switched to loadDbUser: false
  const keepAsIsRoutes = [
    'pages/api/auth/delete-account.js',
    'pages/api/auth/progress.js',
    'pages/api/certificates/my-certificates.js',
    'pages/api/competitions/submit.js',
  ];
  for (const relPath of keepAsIsRoutes) {
    const src = fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
    assert.doesNotMatch(src, /loadDbUser\s*:\s*false/, `${relPath} must keep loadDbUser enabled`);
  }

  // Confirm all 9 optimized routes preserve requireEmailVerified: true alongside loadDbUser: false
  const optimizedRoutes = [
    'pages/api/competitions/stats.js',
    'pages/api/internships/my-applications.js',
    'pages/api/internships/apply.js',
    'pages/api/certificates/download/[id].js',
    'pages/api/admin/applications.js',
    'pages/api/admin/payments.js',
    'pages/api/admin/issue-certificate.js',
    'pages/api/admin/revoke-certificate.js',
    'pages/api/admin/update-application.js',
  ];
  for (const relPath of optimizedRoutes) {
    const src = fs.readFileSync(path.join(process.cwd(), relPath), 'utf8');
    assert.match(
      src,
      /withAuth\(handler,\s*\{\s*requireEmailVerified:\s*true,\s*loadDbUser:\s*false\s*\}\)/,
      `${relPath} must explicitly requireEmailVerified: true and set loadDbUser: false`
    );
  }
});
