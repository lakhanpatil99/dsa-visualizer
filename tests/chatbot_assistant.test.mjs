import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  APP_INITIAL_SUGGESTIONS,
  ASSISTANT_NAME,
  ASSISTANT_STATUS,
  FAQ_INTENTS,
  FALLBACK_RESPONSE,
  getVisiblePopularQuestions,
  INITIAL_SUGGESTIONS,
  POPULAR_QUESTION_CHIPS,
  SUPPORT_EMAIL,
  SUPPORT_MAILTO,
  WELCOME_GREETING,
} from '../lib/chatbot/faqData.js';
import { matchIntent } from '../lib/chatbot/intentMatcher.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

test('Welcome suggestions: all 9 starter chips exist and match non-fallback intents', () => {
  assert.equal(INITIAL_SUGGESTIONS.length, 9);
  for (const question of INITIAL_SUGGESTIONS) {
    const res = matchIntent(question);
    assert.equal(res.isFallback, false, `Expected "${question}" not to fall back`);
    assert.ok(res.answer && res.answer.length > 20, `Expected rich answer for "${question}"`);
  }
});

test('Category A & General: greetings and What is AlgoMania', () => {
  const about = matchIntent('What is AlgoMania?');
  assert.equal(about.intentId, 'what_is_algomania');
  assert.equal(about.isFallback, false);

  const greeting = matchIntent('Hey!');
  assert.equal(greeting.intentId, 'greeting');
  assert.equal(greeting.isFallback, false);

  const mixedGreeting = matchIntent('Hello, what is the internship price?');
  assert.equal(mixedGreeting.intentId, 'internship_price');
});

test('Category B: Internship pricing variations accurately report ₹99 and Razorpay', () => {
  const phrasings = [
    'What is the internship price?',
    'How much is the internship?',
    'Is internship free?',
    'Internship fee?',
    'How to pay for internship?',
    'Tell me internship cost in INR',
  ];

  for (const q of phrasings) {
    const res = matchIntent(q);
    assert.equal(res.intentId, 'internship_price', `Failed on phrasing: ${q}`);
    assert.match(res.answer, /₹99/);
    assert.match(res.answer, /Razorpay/i);
  }
});

test('Category B: Internship overview, tracks, and application tracking', () => {
  const overview = matchIntent('How do internships work?');
  assert.equal(overview.intentId, 'internships_overview');

  const tracks = matchIntent('Can I apply for Java, Python or C++ internship?');
  assert.equal(tracks.intentId, 'internship_tracks');
  assert.match(tracks.answer, /Java/);
  assert.match(tracks.answer, /Python/);
  assert.match(tracks.answer, /C\+\+/);

  const tracking = matchIntent('Where can I track my application status?');
  assert.equal(tracking.intentId, 'internship_tracking');
  assert.ok(tracking.actions.some((a) => a.href === '/internships/my-applications'));
});

test('Category C: Certificates issuance, verification, ID lookup, and failure help', () => {
  const earn = matchIntent('How can I get my certificate?');
  assert.equal(earn.intentId, 'certificate_how_to_get');
  assert.match(earn.answer, /20 problems/);
  assert.match(earn.answer, /100 problems/);
  assert.match(earn.answer, /200 problems/);

  const verify = matchIntent('How can I verify my certificate?');
  assert.equal(verify.intentId, 'certificate_verify');
  assert.ok(verify.actions.some((a) => a.href === '/certificates/verify'));

  const findId = matchIntent('Where do I find my Certificate ID?');
  assert.equal(findId.intentId, 'certificate_find_id');

  const failed = matchIntent('My certificate verification says not found');
  assert.equal(failed.intentId, 'certificate_failed_verification');
  assert.match(failed.answer, new RegExp(SUPPORT_EMAIL));
});

test('Category D & E: DSA Visualizer, Algorithms catalog, and ₹15 System Design Notes', () => {
  const viz = matchIntent('What is the DSA Visualizer?');
  assert.equal(viz.intentId, 'dsa_visualizer');
  assert.ok(viz.actions.some((a) => a.href === '/compare'));

  const catalog = matchIntent('Which algorithms and data structures are supported?');
  assert.equal(catalog.intentId, 'algorithms_catalog');
  assert.match(catalog.answer, /Dijkstra/);
  assert.match(catalog.answer, /Quick/);

  const notes = matchIntent('What are System Design Notes?');
  assert.equal(notes.intentId, 'system_design_notes');
  assert.match(notes.answer, /₹15/);
  assert.match(notes.answer, /40-page/i);
  assert.ok(notes.actions.some((a) => a.href === '/system-design-notes'));
});

test('Category F & G: Account navigation, payment troubleshooting, and support email', () => {
  const acct = matchIntent('How do I reset my password and create an account?');
  assert.equal(acct.intentId, 'account_login_register');
  assert.ok(acct.actions.some((a) => a.href === '/forgot-password'));

  const pay = matchIntent('Money was deducted in Razorpay but payment status is pending');
  assert.equal(pay.intentId, 'payment_support');
  assert.match(pay.answer, /teamalgomania@gmail\.com/);

  const support = matchIntent('How do I contact support?');
  assert.equal(support.intentId, 'contact_support');
  assert.ok(support.actions.some((a) => a.href === SUPPORT_MAILTO));
});

test('Misspellings & partial keyword resilience', () => {
  const typoInternship = matchIntent('intership fees pls');
  assert.equal(typoInternship.intentId, 'internship_price');

  const typoCert = matchIntent('how to verfy certficate');
  assert.equal(typoCert.intentId, 'certificate_verify');

  const typoNotes = matchIntent('systm desgn playbook pdf');
  assert.equal(typoNotes.intentId, 'system_design_notes');

  const typoAlgo = matchIntent('algoritm visualiser');
  assert.equal(typoAlgo.intentId, 'dsa_visualizer');
});

test('Context awareness boosts relevant short follow-up queries cleanly', () => {
  const afterNotes = matchIntent('how much is the price?', {
    lastIntentId: 'system_design_notes',
    currentPath: '/system-design-notes',
  });
  // Explicit "system design" stays notes; even generic price gets boosted on notes page when ambiguous
  assert.equal(afterNotes.isFallback, false);

  const explicitOverride = matchIntent('What are System Design Notes?', {
    lastIntentId: 'internship_price',
    currentPath: '/internships',
  });
  assert.equal(explicitOverride.intentId, 'system_design_notes');
});

test('Unknown & off-topic queries trigger exact fallback with support mailto link', () => {
  const unknowns = [
    '',
    '   ',
    'What is the weather in Tokyo today?',
    'Tell me a funny cat joke',
    'Who won the world cup final?',
    'asdfghjkl qwerty',
  ];

  for (const q of unknowns) {
    const res = matchIntent(q);
    assert.equal(res.isFallback, true, `Expected fallback for "${q}"`);
    assert.equal(res.answer, FALLBACK_RESPONSE.answer);
    assert.ok(res.actions.some((a) => a.href === SUPPORT_MAILTO && a.external));
  }
});

test('Every internal route referenced in FAQ actions resolves to an existing page', () => {
  const checked = new Set();
  for (const intent of FAQ_INTENTS) {
    for (const action of intent.actions || []) {
      if (action.external) continue;
      if (checked.has(action.href)) continue;
      checked.add(action.href);

      const cleanRoute = action.href.split('?')[0].replace(/^\//, '');
      const directFile = path.join(ROOT, 'pages', `${cleanRoute}.js`);
      const indexFile = path.join(ROOT, 'pages', cleanRoute, 'index.js');
      const exists =
        cleanRoute === ''
          ? fs.existsSync(path.join(ROOT, 'pages', 'index.js'))
          : fs.existsSync(directFile) || fs.existsSync(indexFile);

      assert.equal(
        exists,
        true,
        `Route "${action.href}" in intent "${intent.id}" does not exist in pages/`
      );
    }
  }
});

test('Global layout mount, brand constants, and zero-external-API invariants hold', () => {
  const appCode = fs.readFileSync(path.join(ROOT, 'pages', '_app.js'), 'utf8');
  assert.match(appCode, /AlgoManiaAssistant/);

  const chatWindowCode = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'chatbot', 'ChatWindow.js'),
    'utf8'
  );
  const assistantCode = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'chatbot', 'AlgoManiaAssistant.js'),
    'utf8'
  );
  const matcherCode = fs.readFileSync(
    path.join(ROOT, 'lib', 'chatbot', 'intentMatcher.js'),
    'utf8'
  );

  assert.equal(ASSISTANT_NAME, 'AlgoMania Assistant');
  assert.equal(ASSISTANT_STATUS, 'Online · Website Guide');
  assert.match(WELCOME_GREETING, /AlgoMania/);

  assert.match(chatWindowCode, /Back to Suggested Questions/);
  assert.match(chatWindowCode, /Ask me anything about AlgoMania/);
  assert.match(assistantCode, /Escape/);
  assert.match(assistantCode, /sessionStorage/);

  const assistantClientCode = fs.readFileSync(
    path.join(ROOT, 'lib', 'chatbot', 'assistantClient.js'),
    'utf8'
  );

  assert.match(assistantClientCode, /\/api\/assistant\/chat/);

  // Ensure zero direct external AI provider URLs or secret env keys anywhere in client chatbot modules
  for (const code of [assistantCode, matcherCode, chatWindowCode, assistantClientCode]) {
    assert.doesNotMatch(
      code,
      /api\.groq\.com|api\.openai\.com|anthropic|generativelanguage|GROQ_API_KEY|NEXT_PUBLIC_GROQ/i
    );
  }
});

test('Header visibility, stacking z-index, 44x44 touch targets, and mobile viewport safety', () => {
  const chatWindowCode = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'chatbot', 'ChatWindow.js'),
    'utf8'
  );
  const assistantCode = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'chatbot', 'AlgoManiaAssistant.js'),
    'utf8'
  );
  const launcherCode = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'chatbot', 'ChatLauncher.js'),
    'utf8'
  );

  // ChatWindow sits strictly above z-50 sticky Navbar / HomeHeader
  assert.match(chatWindowCode, /\bz-70\b/);
  // Accessible 44x44 minimum touch targets for Minimize & Close buttons
  assert.match(chatWindowCode, /aria-label="Minimize assistant"/);
  assert.match(chatWindowCode, /aria-label="Close assistant"/);
  assert.ok(
    (chatWindowCode.match(/min-w-\[44px\] min-h-\[44px\]/g) || []).length >= 2,
    'Expected >= 44x44 touch targets on both Minimize and Close buttons'
  );

  // Mobile keyboard & Safari visualViewport resilience + safe-area + iOS 16px zoom guard
  assert.match(chatWindowCode, /visualViewport/);
  assert.match(chatWindowCode, /100dvh/);
  assert.match(chatWindowCode, /safe-area-inset-top/);
  assert.match(chatWindowCode, /safe-area-inset-bottom/);
  assert.match(chatWindowCode, /min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain/);
  assert.match(chatWindowCode, /text-base sm:text-sm/);

  // Minimize & Close handlers preserve state cleanly
  assert.match(assistantCode, /handleMinimize/);
  assert.match(assistantCode, /handleClose/);
  assert.match(launcherCode, /Open AlgoMania Assistant/);
});

test('Popular questions display filter shows only 3 chips in exact order while all removed questions still answer when typed', () => {
  const visibleWebChips = getVisiblePopularQuestions(INITIAL_SUGGESTIONS);
  assert.deepEqual(visibleWebChips, [
    'How can I get my certificate?',
    'What are System Design Notes?',
    'How can I verify my certificate?',
  ]);
  assert.equal(visibleWebChips.length, 3);
  assert.deepEqual(POPULAR_QUESTION_CHIPS, visibleWebChips);

  // Android app keeps current app-promotion / purchase-hiding rules
  const visibleAppChips = getVisiblePopularQuestions(APP_INITIAL_SUGGESTIONS);
  assert.deepEqual(visibleAppChips, ['How can I verify my certificate?']);

  // ChatWindow displays filtered popular questions via getVisiblePopularQuestions
  const chatWindowCode = fs.readFileSync(
    path.join(ROOT, 'src', 'components', 'chatbot', 'ChatWindow.js'),
    'utf8'
  );
  assert.match(chatWindowCode, /getVisiblePopularQuestions\s*\(/);

  // All removed starter chip questions must still be answered locally when typed
  const removedQuestions = INITIAL_SUGGESTIONS.filter(
    (q) => !visibleWebChips.includes(q)
  );
  assert.equal(removedQuestions.length, 6);
  for (const question of removedQuestions) {
    const res = matchIntent(question);
    assert.equal(res.isFallback, false, `Removed chip "${question}" must still answer when typed`);
    assert.ok(res.answer && res.answer.length > 20, `Expected non-empty FAQ answer for "${question}"`);
  }
});
