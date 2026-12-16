import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  resolveSystemDesignProblemParam,
  resolveSystemDesignTrackParam,
} from '../lib/navigation/deepLink.js';
import { getGlobalSearchItems, searchCatalog } from '../lib/search/catalogSearch.js';
import { ALL_PROBLEMS } from '../lib/system-design/problems/index.js';
import { generateSitemapXml } from '../pages/sitemap.xml.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

describe('System Design Lab — Phase 7 Release, Feature Gating, Discovery & Assets', () => {
  test('deepLink helpers resolve tracks and problem IDs deterministically with safe fallbacks', () => {
    const validIds = ALL_PROBLEMS.map((p) => p.id);
    assert.equal(resolveSystemDesignTrackParam('lld'), 'lld');
    assert.equal(resolveSystemDesignTrackParam('oop'), 'lld');
    assert.equal(resolveSystemDesignTrackParam('HLD'), 'hld');
    assert.equal(resolveSystemDesignTrackParam('bogus', 'hld'), 'hld');

    assert.equal(resolveSystemDesignProblemParam('rate-limiter', validIds), 'rate-limiter');
    assert.equal(resolveSystemDesignProblemParam('parking-lot', validIds), 'parking-lot');
    assert.equal(resolveSystemDesignProblemParam('nonexistent', validIds, 'url-shortener'), 'url-shortener');
  });

  test('Global Search and dynamic sitemap hide /labs/system-design when flag is false and expose it by default/true', () => {
    const prev = process.env.NEXT_PUBLIC_SYSTEM_DESIGN_LAB;
    try {
      process.env.NEXT_PUBLIC_SYSTEM_DESIGN_LAB = 'false';
      assert.equal(
        getGlobalSearchItems().some((i) => i.route === '/labs/system-design'),
        false
      );
      assert.equal(generateSitemapXml().includes('/labs/system-design'), false);
      assert.equal(fs.existsSync(path.join(ROOT, 'public/sitemap.xml')), false);

      delete process.env.NEXT_PUBLIC_SYSTEM_DESIGN_LAB;
      const itemsDefault = getGlobalSearchItems();
      assert.equal(
        itemsDefault.some((i) => i.route === '/labs/system-design'),
        true
      );
      const searchHit = searchCatalog({ query: 'url shortener', items: itemsDefault });
      assert.ok(searchHit.results.some((r) => r.route === '/labs/system-design'));
      assert.equal(generateSitemapXml().includes('https://www.algomania.in/labs/system-design'), true);
    } finally {
      if (prev === undefined) delete process.env.NEXT_PUBLIC_SYSTEM_DESIGN_LAB;
      else process.env.NEXT_PUBLIC_SYSTEM_DESIGN_LAB = prev;
    }
  });

  test('Navbar, Footers, and Homepage guard System Design Lab links strictly behind feature flag', () => {
    const files = [
      'src/components/Navbar.js',
      'src/components/Footer.js',
      'src/components/home/HomeHeader.js',
      'src/components/home/HomeFooter.js',
      'src/components/home/CapabilitiesBento.js',
    ];
    for (const rel of files) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      assert.match(src, /isSystemDesignLabEnabled/, `Missing feature flag guard in ${rel}`);
      assert.match(src, /\/labs\/system-design/, `Missing lab route link in ${rel}`);
    }
  });

  test('public/brand/algomania-logo.png is compressed strictly under 100 KB', () => {
    const logoPath = path.join(ROOT, 'public/brand/algomania-logo.png');
    assert.equal(fs.existsSync(logoPath), true);
    const stat = fs.statSync(logoPath);
    assert.ok(stat.size < 100 * 1024, `Expected logo < 100 KB, got ${stat.size} bytes`);
    assert.ok(stat.size > 5 * 1024, `Logo suspiciously small: ${stat.size} bytes`);
  });

  test('pages/labs/system-design.js declares complete title, description, and OpenGraph tags', () => {
    const src = fs.readFileSync(path.join(ROOT, 'pages/labs/system-design.js'), 'utf8');
    assert.match(src, /<title>System Design Lab/);
    assert.match(src, /meta\s+name="description"/);
    assert.match(src, /meta\s+property="og:title"/);
  });
});
