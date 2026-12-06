import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';

import {
  INITIAL_PARTNERS,
  computeFoodDeliveryDispatch,
  analyzeProfessionalNetwork,
  computeMapRoute,
  rankRecommendedPosts,
  searchEcommerceCatalog,
} from '../lib/home/realWorldSimulations.js';
import { LAB_ALGORITHMS, generateLabSteps } from '../lib/home/homepageLabEngine.js';
import { LinkedListPlayground } from '../lib/home/linkedListPlayground.js';

describe('AlgoMania Homepage Experience 2.0 — Simulations, Lab & UI Contracts', () => {
  // ── 1. Real-World Algorithm Simulations ───────────────────────────────────
  describe('Real-World Algorithm Simulations (lib/home/realWorldSimulations.js)', () => {
    it('A. Food Delivery Dispatch computes Dijkstra shortest routes and picks nearest partner', () => {
      const dispatch = computeFoodDeliveryDispatch(INITIAL_PARTNERS, 'R', 'C');
      assert.equal(dispatch.candidates.length, 3);
      assert.ok(dispatch.nearestPartner);
      assert.ok(dispatch.nearestPartner.totalKm <= dispatch.candidates[1].totalKm);
      assert.equal(dispatch.nearestPartner.fullRoute[0], dispatch.nearestPartner.nodeId);
      assert.ok(dispatch.nearestPartner.fullRoute.includes('R'));
      assert.equal(
        dispatch.nearestPartner.fullRoute[dispatch.nearestPartner.fullRoute.length - 1],
        'C'
      );

      // Moving a partner updates nearest partner dynamically
      const moved = [
        { id: 'P1', name: 'Aarav', nodeId: 'B', rating: 4.9 },
        { id: 'P2', name: 'Diya', nodeId: 'D', rating: 4.8 },
        { id: 'P3', name: 'Kabir', nodeId: 'E', rating: 4.7 },
      ];
      const updatedDispatch = computeFoodDeliveryDispatch(moved, 'R', 'C');
      assert.equal(updatedDispatch.nearestPartner.id, 'P2');
    });

    it('B. Professional Network computes 1st/2nd degree, mutual counts, BFS and DFS traversals', () => {
      const bfsRes = analyzeProfessionalNetwork('ananya', 'bfs');
      assert.equal(bfsRes.degrees.ananya, 0);
      assert.deepEqual(bfsRes.firstDegree.sort(), ['meera', 'priya', 'rohan']);
      assert.ok(bfsRes.secondDegree.includes('vikram'));
      assert.ok(bfsRes.mutualCounts.vikram >= 1);
      assert.equal(bfsRes.traversalOrder.length, 7);

      const dfsRes = analyzeProfessionalNetwork('ananya', 'dfs');
      assert.equal(dfsRes.traversalOrder.length, 7);
      assert.equal(dfsRes.traversalOrder[0], 'ananya');
    });

    it('C. Maps Navigation finds Dijkstra & A* shortest route and alternative route', () => {
      const dijkstraRoute = computeMapRoute('MUM', 'SAT', 'dijkstra');
      assert.equal(dijkstraRoute.shortest.path[0], 'MUM');
      assert.equal(
        dijkstraRoute.shortest.path[dijkstraRoute.shortest.path.length - 1],
        'SAT'
      );
      assert.ok(dijkstraRoute.shortest.distance > 0 && dijkstraRoute.shortest.distance < Infinity);
      assert.ok(dijkstraRoute.alternative);
      assert.ok(dijkstraRoute.alternative.distance >= dijkstraRoute.shortest.distance);

      const astarRoute = computeMapRoute('MUM', 'SAT', 'astar');
      assert.equal(astarRoute.shortest.distance, dijkstraRoute.shortest.distance);
    });

    it('D. Social Recommendation Engine ranks posts deterministically via interest weights', () => {
      const systemsFirst = rankRecommendedPosts({ Systems: 100, DSA: 10, Frontend: 10, AI: 10 }, 1);
      assert.equal(systemsFirst[0].category, 'Systems');

      const aiFirst = rankRecommendedPosts({ Systems: 5, DSA: 5, Frontend: 5, AI: 100 }, 1);
      assert.equal(aiFirst[0].category, 'AI');
    });

    it('E. E-Commerce Search supports O(1) SKU hash lookup, Binary Search budget trace, and sort', () => {
      const skuRes = searchEcommerceCatalog({ query: 'SKU-104' });
      assert.equal(skuRes.items.length, 1);
      assert.equal(skuRes.items[0].sku, 'SKU-104');
      assert.match(skuRes.lookupMethod, /Hash Map/);

      const budgetRes = searchEcommerceCatalog({ maxPriceTarget: 4500, sortBy: 'price_desc' });
      assert.ok(budgetRes.binaryTrace.length >= 1);
      assert.ok(budgetRes.items.every((p) => p.price <= 4500));
      assert.ok(budgetRes.items[0].price >= budgetRes.items[budgetRes.items.length - 1].price);
    });
  });

  // ── 2. Interactive 10-Algorithm Lab Engine ────────────────────────────────
  describe('Interactive Algorithm Lab Engine (lib/home/homepageLabEngine.js)', () => {
    it('supports all 10 working algorithms and reaches valid final states', () => {
      assert.equal(LAB_ALGORITHMS.length, 10);

      for (const algo of LAB_ALGORITHMS) {
        const steps = generateLabSteps(algo.id, [48, 19, 65, 27, 82, 14, 56, 33], 56);
        assert.ok(steps.length >= 2, `${algo.id} must produce multi-step trace`);

        const last = steps[steps.length - 1];
        if (algo.type === 'array') {
          assert.deepEqual(last.array, [14, 19, 27, 33, 48, 56, 65, 82]);
        } else if (algo.type === 'search') {
          assert.equal(last.array[last.found], 56);
        } else if (algo.type === 'graph') {
          assert.equal(last.visited.length, 6);
        } else if (algo.type === 'tree') {
          assert.deepEqual(last.visited, [12, 25, 37, 50, 62, 75, 88]);
        }
      }
    });
  });

  // ── 3. Linked List Playground (Singly, Doubly, Circular) ──────────────────
  describe('Linked List Playground (lib/home/linkedListPlayground.js)', () => {
    it('executes all 9 operations accurately across Singly, Doubly, and Circular lists', () => {
      const pg = new LinkedListPlayground('singly', [10, 20, 30]);
      assert.deepEqual(
        pg.snapshot().map((n) => n.value),
        [10, 20, 30]
      );

      pg.insertAtBeginning(5);
      pg.insertAtEnd(40);
      pg.insertAtPosition(2, 15);
      assert.deepEqual(
        pg.snapshot().map((n) => n.value),
        [5, 10, 15, 20, 30, 40]
      );

      pg.deleteFromBeginning();
      pg.deleteFromEnd();
      pg.deleteAtPosition(1); // deletes 15
      assert.deepEqual(
        pg.snapshot().map((n) => n.value),
        [10, 20, 30]
      );

      const found = pg.search(20);
      assert.equal(found.success, true);
      assert.equal(found.foundIndex, 1);

      const rev = pg.reverse();
      assert.deepEqual(
        rev.nodes.map((n) => n.value),
        [30, 20, 10]
      );

      const trav = pg.traverse();
      assert.equal(trav.visitedIds.length, 3);

      // Doubly & Circular mode switching
      pg.setType('doubly');
      assert.equal(pg.getType(), 'doubly');
      assert.equal(pg.snapshot()[1].prevAddress, pg.snapshot()[0].address);

      pg.setType('circular');
      assert.equal(pg.getType(), 'circular');
      assert.equal(pg.snapshot()[2].pointsToHead, true);
    });
  });

  // ── 4. Homepage Components & Preserved Functionality Contracts ────────────
  describe('Homepage 2.0 UI & Regression Contracts', () => {
    it('renders all redesigned sections and preserves Hero, Credential Verification & HomeFooter', () => {
      const indexSrc = fs.readFileSync(path.resolve('pages/index.js'), 'utf-8');
      const conceptSrc = fs.readFileSync(
        path.resolve('src/components/home/ConceptDiscoveryGrid.js'),
        'utf-8'
      );
      const realWorldSrc = fs.readFileSync(
        path.resolve('src/components/home/RealWorldShowcase.js'),
        'utf-8'
      );
      const linkedListSrc = fs.readFileSync(
        path.resolve('src/components/home/LinkedListShowcase.js'),
        'utf-8'
      );
      const capSrc = fs.readFileSync(
        path.resolve('src/components/home/CapabilitiesBento.js'),
        'utf-8'
      );

      assert.ok(indexSrc.includes('ConceptDiscoveryGrid'));
      assert.ok(indexSrc.includes('RealWorldShowcase'));
      assert.ok(indexSrc.includes('LinkedListShowcase'));
      assert.ok(indexSrc.includes('FeaturedInteractivePreview'));
      assert.ok(indexSrc.includes('CapabilitiesBento'));
      assert.ok(indexSrc.includes('action="/certificates/verify"'));
      assert.ok(indexSrc.includes('id="interactive-preview"'));

      assert.ok(conceptSrc.includes('Explore the logic behind everyday technology.'));
      assert.ok(conceptSrc.includes('id="algorithm-index"'));
      assert.ok(realWorldSrc.includes('The algorithms behind the apps you use every day.'));
      assert.ok(linkedListSrc.includes('Understand memory, one node at a time.'));
      assert.ok(capSrc.includes('/system-design-notes'));
    });
  });
});
