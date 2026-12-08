import { LinkedListModel } from '../../src/data-structures/models/LinkedListModel.js';

const ADDRESS_POOL = [
  '0x104A',
  '0x108F',
  '0x10C4',
  '0x110E',
  '0x1152',
  '0x1198',
  '0x11D0',
  '0x1214',
];

function deterministicAddress(id, fallbackIdx) {
  let hash = 0;
  const s = String(id || fallbackIdx);
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) % 4096;
  }
  return `0x${(0x1000 + hash).toString(16).toUpperCase()}`;
}

export class LinkedListPlayground {
  constructor(type = 'singly', initialValues = [14, 28, 42, 67]) {
    this.model = new LinkedListModel(type);
    this.addressMap = new Map();
    this.addrCounter = 0;
    initialValues.forEach((v) => {
      const res = this.model.insertAtTail(v);
      const createdId = res?.nodeId || res?.node?.id;
      if (createdId) {
        this.addressMap.set(
          createdId,
          ADDRESS_POOL[this.addrCounter % ADDRESS_POOL.length]
        );
        this.addrCounter++;
      }
    });
    this._syncAddresses();
  }

  getType() {
    return this.model.type;
  }

  setType(type) {
    this.model.setType(type);
    this._syncAddresses();
  }

  _syncAddresses() {
    const nodes = this.model.toArray();
    nodes.forEach((n, idx) => {
      if (!this.addressMap.has(n.id)) {
        const addr =
          this.addrCounter < ADDRESS_POOL.length
            ? ADDRESS_POOL[this.addrCounter]
            : deterministicAddress(`${n.data}-${this.addrCounter}`, idx);
        this.addressMap.set(n.id, addr);
        this.addrCounter++;
      }
    });
  }

  snapshot() {
    this._syncAddresses();
    const nodes = this.model.toArray();
    const isCircular = this.model.type === 'circular';
    const isDoubly = this.model.type === 'doubly';

    return nodes.map((n, idx) => {
      const nextNode =
        idx < nodes.length - 1
          ? nodes[idx + 1]
          : isCircular && nodes.length > 0
          ? nodes[0]
          : null;
      const prevNode =
        isDoubly && idx > 0
          ? nodes[idx - 1]
          : isDoubly && isCircular && idx === 0 && nodes.length > 0
          ? nodes[nodes.length - 1]
          : null;

      return {
        id: n.id,
        value: n.data,
        index: idx,
        address: this.addressMap.get(n.id),
        nextAddress: nextNode ? this.addressMap.get(nextNode.id) : 'NULL',
        prevAddress: prevNode ? this.addressMap.get(prevNode.id) : 'NULL',
        pointsToHead: isCircular && idx === nodes.length - 1,
      };
    });
  }

  insertAtBeginning(value) {
    const res = this.model.insertAtHead(value);
    if (!res.success) return { ...res, nodes: this.snapshot() };
    this._syncAddresses();
    return {
      success: true,
      operation: 'INSERT_BEGINNING',
      activeNodeId: res.nodeId,
      pseudocode: [
        `newNode = Node(${value})`,
        'newNode.next = head',
        'head = newNode',
      ],
      explanation: `Allocated ${value} and updated HEAD to point to the new node.`,
      nodes: this.snapshot(),
    };
  }

  insertAtEnd(value) {
    const res = this.model.insertAtTail(value);
    if (!res.success) return { ...res, nodes: this.snapshot() };
    this._syncAddresses();
    return {
      success: true,
      operation: 'INSERT_END',
      activeNodeId: res.nodeId,
      pseudocode: [
        `newNode = Node(${value})`,
        'while curr.next != null: curr = curr.next',
        'curr.next = newNode',
      ],
      explanation: `Traversed to tail and linked new node ${value}.`,
      nodes: this.snapshot(),
    };
  }

  insertAtPosition(index, value) {
    const idx = Number(index);
    const num = Number(value);
    if (isNaN(idx) || idx < 0 || idx > this.model.size()) {
      return {
        success: false,
        message: `Position must be between 0 and ${this.model.size()}.`,
        nodes: this.snapshot(),
      };
    }
    const res = this.model.insertAtIndex(idx, num);
    if (!res.success) return { ...res, nodes: this.snapshot() };
    this._syncAddresses();
    return {
      success: true,
      operation: 'INSERT_POSITION',
      activeNodeId: res.nodeId,
      pseudocode: [
        `prev = nodeAt(${idx - 1})`,
        `newNode = Node(${num})`,
        'newNode.next = prev.next; prev.next = newNode',
      ],
      explanation: `Inserted ${num} at index ${idx} by rewiring adjacent pointers.`,
      nodes: this.snapshot(),
    };
  }

  deleteFromBeginning() {
    const res = this.model.deleteAtHead();
    if (!res.success) return { ...res, nodes: this.snapshot() };
    return {
      success: true,
      operation: 'DELETE_BEGINNING',
      activeNodeId: this.model.head?.id || null,
      pseudocode: ['temp = head', 'head = head.next', 'free(temp)'],
      explanation: `Removed ${res.removedData} from HEAD and advanced HEAD pointer.`,
      nodes: this.snapshot(),
    };
  }

  deleteFromEnd() {
    const res = this.model.deleteAtTail();
    if (!res.success) return { ...res, nodes: this.snapshot() };
    return {
      success: true,
      operation: 'DELETE_END',
      activeNodeId: this.model.tail?.id || null,
      pseudocode: ['while curr.next.next: curr = curr.next', 'curr.next = null', 'free(tail)'],
      explanation: `Removed tail node ${res.removedData} and updated final next pointer.`,
      nodes: this.snapshot(),
    };
  }

  deleteAtPosition(index) {
    const idx = Number(index);
    const nodes = this.model.toArray();
    if (isNaN(idx) || idx < 0 || idx >= nodes.length) {
      return {
        success: false,
        message: nodes.length === 0 ? 'List is empty.' : `Position must be between 0 and ${nodes.length - 1}.`,
        nodes: this.snapshot(),
      };
    }
    if (idx === 0) return this.deleteFromBeginning();
    if (idx === nodes.length - 1) return this.deleteFromEnd();

    const targetNode = nodes[idx];
    const remaining = nodes.filter((_, i) => i !== idx);
    const type = this.model.type;
    this.model.clear();
    remaining.forEach((item) => {
      const r = this.model.insertAtTail(item.data);
      if (r?.nodeId && this.addressMap.has(item.id)) {
        this.addressMap.set(r.nodeId, this.addressMap.get(item.id));
      }
    });
    if (this.model.type !== type) this.model.setType(type);

    const updated = this.snapshot();
    return {
      success: true,
      operation: 'DELETE_POSITION',
      activeNodeId: updated[idx - 1]?.id || null,
      pseudocode: [
        `prev = nodeAt(${idx - 1})`,
        'target = prev.next',
        'prev.next = target.next; free(target)',
      ],
      explanation: `Bypassed and removed node ${targetNode.data} at index ${idx}.`,
      nodes: updated,
    };
  }

  search(value) {
    const res = this.model.search(value);
    const nodes = this.snapshot();
    const matchedNode = res.found && res.index >= 0 ? nodes[res.index] : null;
    return {
      success: res.found,
      operation: 'SEARCH',
      foundIndex: res.index,
      activeNodeId: matchedNode?.id || null,
      visitedIds: nodes.slice(0, res.found ? res.index + 1 : nodes.length).map((n) => n.id),
      pseudocode: [
        'curr = head; idx = 0',
        `while curr != null: if curr.data == ${value}: return idx`,
        'curr = curr.next; idx += 1',
      ],
      explanation: res.found
        ? `Found value ${value} at index ${res.index} (${matchedNode?.address}).`
        : `Traversed ${nodes.length} nodes; ${value} was not found.`,
      nodes,
    };
  }

  reverse() {
    const values = this.model.toArray().map((n) => ({ id: n.id, data: n.data }));
    if (values.length <= 1) {
      return {
        success: true,
        operation: 'REVERSE',
        activeNodeId: values[0]?.id || null,
        pseudocode: ['prev = null, curr = head', 'while curr: next = curr.next; curr.next = prev'],
        explanation: 'List has 0 or 1 node; reversing leaves structure unchanged.',
        nodes: this.snapshot(),
      };
    }

    const type = this.model.type;
    const reversedValues = [...values].reverse();
    this.model.clear();
    reversedValues.forEach((item) => {
      const r = this.model.insertAtTail(item.data);
      if (r?.nodeId && this.addressMap.has(item.id)) {
        this.addressMap.set(r.nodeId, this.addressMap.get(item.id));
      }
    });
    if (this.model.type !== type) this.model.setType(type);

    const nodes = this.snapshot();
    return {
      success: true,
      operation: 'REVERSE',
      activeNodeId: nodes[0]?.id || null,
      pseudocode: [
        'prev = null, curr = head',
        'while curr != null: next = curr.next; curr.next = prev; prev = curr; curr = next',
        'head = prev',
      ],
      explanation: `Reversed all ${nodes.length} node pointers in-place; new HEAD is ${nodes[0]?.value}.`,
      nodes,
    };
  }

  traverse() {
    const nodes = this.snapshot();
    return {
      success: true,
      operation: 'TRAVERSE',
      visitedIds: nodes.map((n) => n.id),
      activeNodeId: nodes[nodes.length - 1]?.id || null,
      pseudocode: [
        'curr = head',
        'while curr != null: visit(curr.data); curr = curr.next',
      ],
      explanation:
        nodes.length > 0
          ? `Traversed ${nodes.length} nodes: ${nodes.map((n) => n.value).join(' → ')}${this.model.type === 'circular' ? ' → (HEAD)' : ' → NULL'}.`
          : 'List is empty (HEAD → NULL).',
      nodes,
    };
  }
}

export default LinkedListPlayground;
