import test, { describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  isPromoRouteExcluded,
  shouldShowAcademyPromo,
} from '../lib/webinars/promoPopupPolicy.js';
import { NODE_CATEGORIES } from '../lib/system-design/nodePalette.js';
import { LLD_PALETTE } from '../lib/system-design/lldPalette.js';

const ROOT = process.cwd();
const read = (relPath) => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

describe('System Design Lab Focus — Promos, AdSense, Top-Bar Assistant, and Category Icons', () => {
  test('excludes /labs/system-design, subpaths, and query strings from promo popups while leaving / intact', () => {
    for (const route of [
      '/labs/system-design',
      '/labs/system-design/',
      '/labs/system-design?track=hld&problem=url-shortener',
      '/labs/system-design?track=lld&problem=parking-lot#canvas',
      '/labs/system-design/overview',
    ]) {
      assert.equal(isPromoRouteExcluded(route), true, `${route} must be excluded from promos`);
      assert.equal(
        shouldShowAcademyPromo({ pathname: route }),
        false,
        `${route} must never trigger shouldShowAcademyPromo`
      );
    }

    assert.equal(isPromoRouteExcluded('/'), false);
    assert.equal(shouldShowAcademyPromo({ pathname: '/' }), true);
    assert.equal(isPromoRouteExcluded('/algorithms'), false);

    const promoModalSrc = read('src/components/webinars/AutomationAcademyPromoModal.js');
    assert.match(promoModalSrc, /isPromoRouteExcluded\(pathname\) && open/);
    assert.match(promoModalSrc, /setOpen\(false\)/);
  });

  test('gates Google AdSense out of /labs/system-design in _document.js and forces full-page load on links into the lab', () => {
    const docSrc = read('pages/_document.js');
    assert.match(docSrc, /__NEXT_DATA__\?\.page/);
    assert.match(docSrc, /isSystemDesignLabRoute/);
    assert.match(docSrc, /\{!disableAds &&/);
    assert.match(docSrc, /pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js/);

    const labPageSrc = read('pages/labs/system-design.js');
    assert.match(labPageSrc, /adsbygoogle/);
    assert.match(labPageSrc, /window\.location\.reload\(\)/);

    for (const file of [
      'src/components/home/HomeHeader.js',
      'src/components/home/CapabilitiesBento.js',
      'src/components/home/HomeFooter.js',
      'src/components/Footer.js',
      'src/components/Navbar.js',
      'pages/algorithms.js',
      'src/components/chatbot/ChatWindow.js',
      'src/components/chatbot/MarkdownMessage.js',
    ]) {
      const src = read(file);
      assert.equal(
        /<Link[^>]+href=["']\/labs\/system-design/.test(src),
        false,
        `${file} must not use client-side <Link> directly to /labs/system-design`
      );
    }

    const searchSrc = read('src/components/search/GlobalSearchModal.js');
    assert.match(searchSrc, /window\.location\.assign\(chosen\.route\)/);
    assert.match(searchSrc, /isFullReloadRoute/);
  });

  test('wires existing AlgoMania Assistant into the top bar with mutual exclusion and desktop/mobile lab presentation', () => {
    const assistantSrc = read('src/components/chatbot/AlgoManiaAssistant.js');
    assert.match(assistantSrc, /algomania:assistant-toggle/);
    assert.match(assistantSrc, /algomania:assistant-close/);
    assert.match(assistantSrc, /algomania:assistant-state/);
    assert.match(assistantSrc, /!isHiddenRoute && !isLabRoute && !isOpen/);
    assert.match(assistantSrc, /isLabRoute=\{isLabRoute\}/);

    const chatWindowSrc = read('src/components/chatbot/ChatWindow.js');
    assert.match(chatWindowSrc, /isLabRoute = false/);
    assert.match(chatWindowSrc, /fixed top-14 left-0 right-0 bottom-0 sm:left-auto z-40/);
    assert.match(chatWindowSrc, /rounded-t-3xl sm:rounded-none/);
    assert.match(chatWindowSrc, /data-testid="lab-assistant-panel"/);

    const shellSrc = read('src/components/system-design/SystemDesignLabShell.js');
    assert.match(shellSrc, /data-testid="top-bar-assistant-btn"/);
    assert.match(shellSrc, /algomania:assistant-toggle/);
    assert.match(shellSrc, /algomania:assistant-state/);
    assert.match(shellSrc, /algomania:assistant-close/);
    assert.match(shellSrc, /setAddPanelState\(null\)/);
    assert.match(shellSrc, /setResultsOpen\(false\)/);
  });

  test('replaces 2-letter category badges with all 10 44px SVGs from public/system-design/icons/categories/', () => {
    const expectedFiles = {
      all: 'all-nodes.svg',
      client: 'clients.svg',
      net: 'edge-network.svg',
      compute: 'compute.svg',
      data: 'storage-db.svg',
      cache: 'cache-locks.svg',
      messaging: 'messaging.svg',
      external: 'external-apps.svg',
      ops: 'auth-ops.svg',
      brands: 'popular-tools.svg',
    };

    for (const cat of NODE_CATEGORIES) {
      const file = expectedFiles[cat.id];
      assert.ok(file, `Category ${cat.id} must have a mapped SVG file`);
      const fullPath = path.join(ROOT, 'public/system-design/icons/categories', file);
      assert.equal(fs.existsSync(fullPath), true, `Missing SVG file: ${fullPath}`);
    }

    const panelSrc = read('src/components/system-design/WhatComesNextPanel.js');
    assert.match(panelSrc, /\/system-design\/icons\/categories\/all-nodes\.svg/);
    assert.match(panelSrc, /width="44"/);
    assert.match(panelSrc, /height="44"/);
    assert.match(panelSrc, /alt=""/);
    assert.equal(panelSrc.includes('cat.label.slice(0, 2).toUpperCase()'), false);
  });

  test('replaces 2-letter LLD Class/Interface/Enum badges with 44px SVGs from public/system-design/icons/lld/', () => {
    const expectedLldFiles = {
      'lld-class': 'class.svg',
      'lld-interface': 'interface.svg',
      'lld-enum': 'enum.svg',
    };

    for (const block of LLD_PALETTE) {
      const file = expectedLldFiles[block.id];
      assert.ok(file, `LLD block ${block.id} must have a mapped SVG file`);
      assert.equal(block.icon, `/system-design/icons/lld/${file}`);
      const fullPath = path.join(ROOT, 'public/system-design/icons/lld', file);
      assert.equal(fs.existsSync(fullPath), true, `Missing LLD SVG file: ${fullPath}`);
    }

    const panelSrc = read('src/components/system-design/WhatComesNextPanel.js');
    assert.equal(panelSrc.includes('isLld || !node.icon'), false);
  });
});
