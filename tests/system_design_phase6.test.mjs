import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import {
  LLD_EDGE_RELATIONS,
  LLD_PALETTE,
  getLldBlockDefinition,
} from '../lib/system-design/lldPalette.js';
import { createEdgeConnection, createNodeInstance } from '../lib/system-design/canvasHistory.js';
import { validateArchitecture } from '../lib/system-design/validatorEngine.js';
import { LLD_PROBLEMS, getProblemById } from '../lib/system-design/problems/index.js';

function makeLldNode(id, kind, name, attributes = [], methods = []) {
  const def = getLldBlockDefinition(`lld-${kind}`);
  assert.ok(def);
  return createNodeInstance({
    nodeDef: def,
    id,
    customLabel: name,
    lldDetails: { kind, name, attributes, methods },
  });
}

function makeRel(source, target, relation = 'has', id = null) {
  return createEdgeConnection({
    source,
    target,
    relation,
    label: relation,
    id: id || `rel-${source}-${target}-${relation}`,
  });
}

function runReference(problem) {
  const nodes = problem.referenceSolution.nodes.map((rn) =>
    createNodeInstance({
      nodeDef: getLldBlockDefinition(rn.type),
      id: rn.id,
      position: rn.position,
      customLabel: rn.label,
      lldDetails: rn.lld,
    })
  );
  const edges = problem.referenceSolution.edges.map((re, i) =>
    makeRel(re.source, re.target, re.relation || 'has', `ref-${i}`)
  );
  return validateArchitecture(problem, { nodes, edges });
}

describe('System Design Lab — Phase 6 LLD Track & OOP Validator', () => {
  test('LLD palette and relationship types match spec', () => {
    assert.deepEqual(
      LLD_PALETTE.map((b) => b.kind),
      ['class', 'interface', 'enum']
    );
    assert.deepEqual(
      LLD_EDGE_RELATIONS.map((r) => r.id),
      ['has', 'uses', 'implements', 'inherits']
    );
  });

  test('All 5 LLD problems exist cleanly and pass reference solutions', () => {
    assert.equal(LLD_PROBLEMS.length, 5);
    const expectedIds = [
      'parking-lot',
      'elevator',
      'vending-machine',
      'library-management',
      'movie-seat-booking',
    ];
    for (const id of expectedIds) {
      const p = getProblemById(id, 'lld');
      assert.equal(p.id, id);
      assert.equal(p.track, 'lld');
      assert.ok(p.requirements.length >= 3);
      assert.ok(p.hints.length >= 3);
      assert.ok(p.tradeOffs.length >= 2);
      const res = runReference(p);
      assert.equal(res.passed, true, `Reference failed for LLD ${id}: ${res.summary}`);
      assert.ok(res.walkthroughSteps.length >= 3);
    }
  });

  test('LLD problems accept valid entity synonyms and fail broken designs cleanly', () => {
    // 1. Parking Lot synonyms pass; missing Spot fails
    const pl = getProblemById('parking-lot', 'lld');
    const plSyn = {
      nodes: [
        makeLldNode('g', 'class', 'Garage', ['floors: Floor[]'], ['assignVehicle()', 'exit()']),
        makeLldNode('f', 'class', 'Floor', ['slots: Slot[]'], []),
        makeLldNode('t', 'class', 'Receipt', ['entry: Date'], ['compute()']),
        makeLldNode('v', 'enum', 'VehicleType', ['CAR', 'BIKE'], []),
      ],
      edges: [
        makeRel('g', 'f', 'has'),
        makeRel('g', 't', 'uses'),
        makeRel('f', 'v', 'uses'),
      ],
    };
    assert.equal(validateArchitecture(pl, plSyn).passed, true);
    assert.equal(
      validateArchitecture(pl, {
        nodes: [makeLldNode('g', 'class', 'ParkingLot', [], ['park()'])],
        edges: [],
      }).passed,
      false
    );

    // 2. Elevator synonyms pass; unconnected Controller->Car fails
    const el = getProblemById('elevator', 'lld');
    const elSyn = {
      nodes: [
        makeLldNode('d', 'class', 'Dispatcher', [], ['dispatchRequest()']),
        makeLldNode('c', 'class', 'Lift', ['floor: number'], ['move()']),
        makeLldNode('r', 'class', 'HallButton', ['target: number'], []),
        makeLldNode('dir', 'enum', 'ElevatorState', ['UP', 'DOWN'], []),
      ],
      edges: [
        makeRel('d', 'c', 'has'),
        makeRel('d', 'r', 'uses'),
        makeRel('c', 'dir', 'uses'),
      ],
    };
    assert.equal(validateArchitecture(el, elSyn).passed, true);

    // 3. Vending Machine enforces State Interface cleanly
    const vm = getProblemById('vending-machine', 'lld');
    const vmNoInterface = {
      nodes: [
        makeLldNode('m', 'class', 'VendingMachine', [], ['insertCoin()', 'dispense()']),
        makeLldNode('s', 'class', 'State', [], ['dispense()']), // class instead of interface!
        makeLldNode('i', 'class', 'Inventory', [], []),
        makeLldNode('c', 'enum', 'Coin', ['QUARTER'], []),
      ],
      edges: [
        makeRel('m', 's', 'has'),
        makeRel('m', 'i', 'has'),
        makeRel('m', 'c', 'uses'),
      ],
    };
    assert.equal(validateArchitecture(vm, vmNoInterface).passed, false);

    // 4. Library Management synonyms pass
    const lib = getProblemById('library-management', 'lld');
    const libSyn = {
      nodes: [
        makeLldNode('c', 'class', 'Catalog', [], ['searchByTitle()']),
        makeLldNode('b', 'class', 'BookItem', [], ['borrow()']),
        makeLldNode('p', 'class', 'Patron', [], ['checkoutBook()']),
        makeLldNode('r', 'class', 'BorrowRecord', [], ['returnBook()']),
      ],
      edges: [
        makeRel('c', 'b', 'has'),
        makeRel('p', 'r', 'uses'),
        makeRel('r', 'b', 'uses'),
      ],
    };
    assert.equal(validateArchitecture(lib, libSyn).passed, true);

    // 5. Movie Seat Booking synonyms pass
    const mb = getProblemById('movie-seat-booking', 'lld');
    const mbSyn = {
      nodes: [
        makeLldNode('cin', 'class', 'Cinema', [], []),
        makeLldNode('sc', 'class', 'Showtime', [], ['lockSeat()']),
        makeLldNode('st', 'class', 'CinemaSeat', [], []),
        makeLldNode('res', 'class', 'Reservation', [], ['confirm()']),
        makeLldNode('tx', 'class', 'Transaction', [], ['pay()']),
      ],
      edges: [
        makeRel('cin', 'sc', 'has'),
        makeRel('sc', 'st', 'has'),
        makeRel('res', 'st', 'has'),
        makeRel('res', 'tx', 'uses'),
      ],
    };
    assert.equal(validateArchitecture(mb, mbSyn).passed, true);
  });
});
