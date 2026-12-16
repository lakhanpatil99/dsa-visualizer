import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';

import { ALGORITHMS } from '../src/engine/AlgorithmRegistry.js';
import {
  SEARCH_CATEGORIES,
  GLOBAL_SEARCH_ITEMS,
  searchCatalog,
  getHighlightSegments,
} from '../lib/search/catalogSearch.js';

describe('AlgoMania Navigation & Smart Search System', () => {
  // ── 1. Search Engine Accuracy & Edge Cases ───────────────────────────────
  describe('Smart Catalog Search Engine (lib/search/catalogSearch.js)', () => {
    it('matches full algorithm names and partial keywords ("quick" -> Quick Sort)', () => {
      const partial = searchCatalog({ query: 'quick', items: ALGORITHMS });
      assert.ok(partial.results.some((r) => r.id === 'quick'));
      assert.equal(partial.results[0].id, 'quick');

      const exact = searchCatalog({ query: 'Quick Sort', items: ALGORITHMS });
      assert.equal(exact.results[0].name, 'Quick Sort');
    });

    it('matches "binary" across Binary Search, Binary Search Tree, and Binary Heap', () => {
      const { results } = searchCatalog({ query: 'binary', items: ALGORITHMS });
      const ids = results.map((r) => r.id);
      assert.ok(ids.includes('binary_search'), 'Should include Binary Search');
      assert.ok(ids.includes('bst'), 'Should include Binary Search Tree (BST)');
      assert.ok(ids.includes('binary_heap'), 'Should include Binary Heap');
    });

    it('matches "graph", "dynamic", "greedy", "string", "linked", "stack", and "queue"', () => {
      assert.ok(
        searchCatalog({ query: 'graph', items: ALGORITHMS }).results.length >= 6,
        'Should return graph algorithms'
      );
      assert.ok(
        searchCatalog({ query: 'dynamic', items: ALGORITHMS }).results.some((r) => r.id === 'knapsack'),
        'Should return dynamic programming algorithms'
      );
      const greedy = searchCatalog({ query: 'greedy', items: ALGORITHMS }).results.map((r) => r.id);
      assert.ok(greedy.includes('dijkstra') && greedy.includes('kruskal'));

      assert.ok(
        searchCatalog({ query: 'kmp', items: ALGORITHMS }).results.some((r) => r.id === 'kmp')
      );
      assert.ok(
        searchCatalog({ query: 'linked', items: ALGORITHMS }).results.some((r) => r.id === 'linked_list')
      );
      assert.ok(
        searchCatalog({ query: 'stack', items: ALGORITHMS }).results.some((r) => r.id === 'stack')
      );
      assert.ok(
        searchCatalog({ query: 'queue', items: ALGORITHMS }).results.some((r) => r.id === 'queue')
      );
    });

    it('handles case-insensitivity and extra whitespace cleanly', () => {
      const upper = searchCatalog({ query: '   BINARY   SEARCH   ', items: ALGORITHMS });
      assert.equal(upper.results[0].id, 'binary_search');
      assert.equal(upper.normalizedQuery, 'binary   search');
    });

    it('returns empty results when no topics match', () => {
      const empty = searchCatalog({ query: 'zzz_nonexistent_topic_xyz', items: ALGORITHMS });
      assert.equal(empty.totalCount, 0);
      assert.deepEqual(empty.results, []);
    });

    it('combines category filter and search query accurately', () => {
      const treesSearch = searchCatalog({
        query: 'search',
        category: 'Trees',
        items: ALGORITHMS,
      });
      assert.ok(treesSearch.results.some((r) => r.id === 'bst'));
      assert.ok(!treesSearch.results.some((r) => r.id === 'linear_search'));

      const greedyFilter = searchCatalog({
        query: '',
        category: 'Greedy',
        items: ALGORITHMS,
      });
      const greedyIds = greedyFilter.results.map((r) => r.id);
      assert.ok(greedyIds.includes('dijkstra') && greedyIds.includes('kruskal'));

      const mismatch = searchCatalog({
        query: 'dijkstra',
        category: 'Sorting',
        items: ALGORITHMS,
      });
      assert.equal(mismatch.totalCount, 0);
    });

    it('supports System Design Notes discovery in Global Search items', () => {
      const { results } = searchCatalog({
        query: 'system design',
        items: GLOBAL_SEARCH_ITEMS,
      });
      assert.ok(results.some((r) => r.route === '/system-design-notes'));
    });

    it('supports every listed SEARCH_CATEGORIES chip with genuine items', () => {
      for (const cat of SEARCH_CATEGORIES) {
        const { results } = searchCatalog({ category: cat, items: ALGORITHMS });
        assert.ok(results.length > 0, `Category "${cat}" should have at least 1 real item`);
      }
    });

    it('generates lossless highlight segments safely', () => {
      const segments = getHighlightSegments('Quick Sort (Divide)', 'quick');
      assert.equal(segments.map((s) => s.text).join(''), 'Quick Sort (Divide)');
      assert.equal(segments[0].match, true);
      assert.equal(segments[0].text, 'Quick');
    });

    it('verifies every catalog route maps to an existing Next.js page', () => {
      for (const item of GLOBAL_SEARCH_ITEMS) {
        const baseRoute = item.route.split('?')[0].replace(/^\//, '');
        const pageFile = path.resolve(process.cwd(), 'pages', `${baseRoute}.js`);
        const indexPageFile = path.resolve(process.cwd(), 'pages', baseRoute, 'index.js');
        assert.ok(
          fs.existsSync(pageFile) || fs.existsSync(indexPageFile),
          `Route "${item.route}" for "${item.name}" must map to an existing page`
        );
      }
    });
  });

  // ── 2. Navigation & UI Contract Tests ────────────────────────────────────
  describe('Navigation & Search UI Contracts', () => {
    it('Navbar includes System Design Notes with PREMIUM · ₹15 on desktop, dropdown, and mobile drawer without removing existing links', () => {
      const navbar = fs.readFileSync(path.resolve('src/components/Navbar.js'), 'utf-8');

      assert.ok(navbar.includes('href="/system-design-notes"'));
      assert.ok(navbar.includes('System Design Notes'));
      assert.ok(navbar.includes('PREMIUM · ₹15'));
      assert.ok(navbar.includes('GlobalSearchModal'));
      assert.ok(navbar.includes('setMobileMenuOpen(false)'));

      // Preserve existing nav items
      for (const route of [
        '/internships',
        '/competitions',
        '/certificates',
        '/certificates/verify',
        '/algorithms',
        '/compare',
        '/graphs/route-lab',
        '/dashboard',
        '/app',
      ]) {
        assert.ok(navbar.includes(`href="${route}"`), `Navbar must preserve ${route}`);
      }
    });

    it('HomeHeader replaces Notes button with System Design Lab while preserving mobile drawer and GlobalSearchModal', () => {
      const homeHeader = fs.readFileSync(
        path.resolve('src/components/home/HomeHeader.js'),
        'utf-8'
      );

      assert.equal(homeHeader.includes('href="/system-design-notes"'), false);
      assert.ok(homeHeader.includes('href="/labs/system-design"'));
      assert.ok(homeHeader.includes('isSystemDesignLabEnabled'));
      assert.ok(homeHeader.includes('GlobalSearchModal'));
      assert.ok(homeHeader.includes('setMobileMenuOpen'));
      assert.ok(homeHeader.includes('href="/algorithms"'));
    });

    it('Catalog page implements required placeholder, clear button, category filters, result count, and empty state', () => {
      const catalog = fs.readFileSync(path.resolve('pages/algorithms.js'), 'utf-8');

      assert.ok(catalog.includes('Search algorithms, data structures, topics...'));
      assert.ok(catalog.includes('No matching topics found.'));
      assert.ok(catalog.includes('Try a different keyword or clear your filters.'));
      assert.ok(catalog.includes('Clear Search'));
      assert.ok(catalog.includes('SEARCH_CATEGORIES'));
      assert.ok(catalog.includes('searchCatalog'));
      assert.ok(catalog.includes('SearchHighlight'));
      assert.ok(catalog.includes('overflow-x-hidden'));
    });

    it('GlobalSearchModal supports Escape to close and accessible dialog semantics', () => {
      const modal = fs.readFileSync(
        path.resolve('src/components/search/GlobalSearchModal.js'),
        'utf-8'
      );

      assert.ok(modal.includes("e.key === 'Escape'"));
      assert.ok(modal.includes('role="dialog"'));
      assert.ok(modal.includes('aria-modal="true"'));
      assert.ok(modal.includes('No matching topics found.'));
      assert.ok(modal.includes('Clear Search'));
    });

    it('Unified Catalog discovers "Notes", "System Design", typo "notse", and "Complexity", and Footers/Homepage link to System Design Notes', () => {
      const catalogSrc = fs.readFileSync(path.resolve('pages/algorithms.js'), 'utf-8');
      const footerSrc = fs.readFileSync(path.resolve('src/components/Footer.js'), 'utf-8');
      const homeFooterSrc = fs.readFileSync(path.resolve('src/components/home/HomeFooter.js'), 'utf-8');
      const indexSrc = fs.readFileSync(path.resolve('pages/index.js'), 'utf-8');

      assert.ok(catalogSrc.includes('GLOBAL_SEARCH_ITEMS'));
      assert.ok(footerSrc.includes('href="/system-design-notes"'));
      assert.ok(homeFooterSrc.includes('href="/system-design-notes"'));
      assert.ok(indexSrc.includes('href="/system-design-notes"'));

      const notesRes = searchCatalog({ query: 'Notes', items: GLOBAL_SEARCH_ITEMS });
      assert.ok(notesRes.results.some((r) => r.route === '/system-design-notes'));

      const typoRes = searchCatalog({ query: 'notse', items: GLOBAL_SEARCH_ITEMS });
      assert.ok(typoRes.results.some((r) => r.route === '/system-design-notes'));

      const complexityRes = searchCatalog({ query: 'Complexity', items: GLOBAL_SEARCH_ITEMS });
      assert.ok(complexityRes.results.some((r) => r.route === '/compare'));

      const sysDesignFilter = searchCatalog({ category: 'System Design', items: GLOBAL_SEARCH_ITEMS });
      assert.ok(sysDesignFilter.results.some((r) => r.route === '/system-design-notes'));
    });
  });
});
