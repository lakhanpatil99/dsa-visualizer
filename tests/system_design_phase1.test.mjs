import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { isSystemDesignLabEnabled } from '../lib/system-design/featureFlag.js';
import {
  NODE_CATEGORIES,
  NODE_PALETTE,
  getNodeDefinition,
  nodeSatisfiesCapability,
  filterNodePalette,
} from '../lib/system-design/nodePalette.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

describe('System Design Lab — Phase 1 Foundation', () => {
  test('Renamed icon directory exists with manifest, license, and 11 generated brand SVGs', () => {
    const oldDir = path.join(ROOT, 'public/SD LAB PRACTICE ICONS');
    const newDir = path.join(ROOT, 'public/system-design/icons');
    assert.equal(fs.existsSync(oldDir), false, 'Old SD LAB PRACTICE ICONS folder should be removed');
    assert.equal(fs.existsSync(newDir), true, 'public/system-design/icons must exist');
    assert.equal(fs.existsSync(path.join(newDir, 'manifest.json')), true);
    assert.equal(fs.existsSync(path.join(newDir, 'LUCIDE-LICENSE.txt')), true);

    const expectedBrands = [
      'kafka.svg',
      'redis.svg',
      'rabbitmq.svg',
      'postgresql.svg',
      'mysql.svg',
      'mongodb.svg',
      'cassandra.svg',
      'elasticsearch.svg',
      'nginx.svg',
      'docker.svg',
      'kubernetes.svg',
    ];
    for (const file of expectedBrands) {
      const fullPath = path.join(newDir, 'brands', file);
      assert.equal(fs.existsSync(fullPath), true, `Missing brand SVG: ${file}`);
      const content = fs.readFileSync(fullPath, 'utf8');
      assert.match(content, /<svg[^>]+viewBox="0 0 48 48"/);
    }
  });

  test('Every node in NODE_PALETTE has valid fields and resolves to an existing public SVG', () => {
    assert.ok(NODE_CATEGORIES.length >= 9);
    assert.ok(NODE_PALETTE.length >= 48);

    const seenIds = new Set();
    for (const node of NODE_PALETTE) {
      assert.ok(node.id && !seenIds.has(node.id), `Duplicate or empty node id: ${node.id}`);
      seenIds.add(node.id);
      assert.ok(node.label);
      assert.ok(node.category);
      assert.ok(node.icon.startsWith('/system-design/icons/'));
      assert.ok(Array.isArray(node.keywords) && node.keywords.length > 0);
      assert.ok(node.description && node.description.length > 10);
      assert.ok(Array.isArray(node.capabilities) && node.capabilities.length > 0);

      const svgFile = path.join(ROOT, 'public', node.icon.replace(/^\//, ''));
      assert.equal(fs.existsSync(svgFile), true, `Missing icon SVG on disk for ${node.id}: ${node.icon}`);
    }

    const s3 = getNodeDefinition('amazon-s3');
    assert.ok(s3);
    assert.equal(s3.icon, '/system-design/icons/object-storage.svg');
  });

  test('Brand nodes satisfy matching abstract system-design capabilities', () => {
    assert.equal(nodeSatisfiesCapability('redis', 'in-memory-cache'), true);
    assert.equal(nodeSatisfiesCapability('redis', 'cache'), true);
    assert.equal(nodeSatisfiesCapability('kafka', 'event-stream'), true);
    assert.equal(nodeSatisfiesCapability('kafka', 'pub-sub'), true);
    assert.equal(nodeSatisfiesCapability('rabbitmq', 'message-queue'), true);
    assert.equal(nodeSatisfiesCapability('postgresql', 'sql-db'), true);
    assert.equal(nodeSatisfiesCapability('mysql', 'sql-db'), true);
    assert.equal(nodeSatisfiesCapability('mongodb', 'nosql-db'), true);
    assert.equal(nodeSatisfiesCapability('cassandra', 'nosql-db'), true);
    assert.equal(nodeSatisfiesCapability('elasticsearch', 'search-index'), true);
    assert.equal(nodeSatisfiesCapability('nginx', 'load-balancer'), true);
    assert.equal(nodeSatisfiesCapability('docker', 'service'), true);
    assert.equal(nodeSatisfiesCapability('kubernetes', 'service'), true);
    assert.equal(nodeSatisfiesCapability('amazon-s3', 'object-storage'), true);

    assert.equal(nodeSatisfiesCapability('redis', 'sql-db'), false);
    assert.equal(nodeSatisfiesCapability('nginx', 'object-storage'), false);
  });

  test('filterNodePalette searches keywords, labels, and categories accurately', () => {
    const cacheHits = filterNodePalette({ query: 'redis' });
    assert.ok(cacheHits.some((n) => n.id === 'redis'));
    assert.ok(cacheHits.some((n) => n.id === 'in-memory-cache'));

    const brandOnly = filterNodePalette({ category: 'brands' });
    assert.equal(brandOnly.length, 12);
  });

  test('Feature flag is enabled by default and returns false when NEXT_PUBLIC_SYSTEM_DESIGN_LAB === "false"', () => {
    const prev = process.env.NEXT_PUBLIC_SYSTEM_DESIGN_LAB;
    try {
      delete process.env.NEXT_PUBLIC_SYSTEM_DESIGN_LAB;
      assert.equal(isSystemDesignLabEnabled(), true);

      process.env.NEXT_PUBLIC_SYSTEM_DESIGN_LAB = 'false';
      assert.equal(isSystemDesignLabEnabled(), false);

      process.env.NEXT_PUBLIC_SYSTEM_DESIGN_LAB = 'true';
      assert.equal(isSystemDesignLabEnabled(), true);
    } finally {
      if (prev === undefined) {
        delete process.env.NEXT_PUBLIC_SYSTEM_DESIGN_LAB;
      } else {
        process.env.NEXT_PUBLIC_SYSTEM_DESIGN_LAB = prev;
      }
    }
  });

  test('Route pages/labs/system-design.js uses SSR notFound gate and overflow-x-clip', () => {
    const routeSrc = fs.readFileSync(path.join(ROOT, 'pages/labs/system-design.js'), 'utf8');
    assert.match(routeSrc, /getServerSideProps/);
    assert.match(routeSrc, /notFound:\s*true/);
    assert.match(routeSrc, /isSystemDesignLabEnabled/);
    assert.match(routeSrc, /overflow-x-clip/);
  });
});
