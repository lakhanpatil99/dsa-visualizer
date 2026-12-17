/**
 * Object-Oriented Low-Level Design (LLD) building blocks and UML relationship types.
 */

export const LLD_EDGE_RELATIONS = Object.freeze([
  { id: 'has', label: 'has', description: 'Composition / holds a field reference to' },
  { id: 'uses', label: 'uses', description: 'Dependency / method calls or accepts as parameter' },
  { id: 'implements', label: 'implements', description: 'Class implements an interface contract' },
  { id: 'inherits', label: 'inherits', description: 'Subclass extends a base class' },
]);

export const LLD_PALETTE = Object.freeze([
  {
    id: 'lld-class',
    kind: 'class',
    label: 'Class',
    category: 'lld',
    icon: '/system-design/icons/lld/class.svg',
    color: '#EF592A',
    keywords: ['class', 'object', 'entity', 'model', 'service', 'manager'],
    description: 'Concrete blueprint holding data fields and behavior methods.',
    capabilities: ['lld-class'],
    defaultLld: {
      kind: 'class',
      name: 'NewClass',
      attributes: ['id: string'],
      methods: ['execute(): void'],
    },
  },
  {
    id: 'lld-interface',
    kind: 'interface',
    label: 'Interface',
    category: 'lld',
    icon: '/system-design/icons/lld/interface.svg',
    color: '#28533D',
    keywords: ['interface', 'abstract', 'contract', 'strategy', 'state', 'policy'],
    description: 'Contract defining methods that concrete classes implement (e.g. Strategy/State).',
    capabilities: ['lld-interface'],
    defaultLld: {
      kind: 'interface',
      name: 'IStrategy',
      attributes: [],
      methods: ['apply(): void'],
    },
  },
  {
    id: 'lld-enum',
    kind: 'enum',
    label: 'Enum',
    category: 'lld',
    icon: '/system-design/icons/lld/enum.svg',
    color: '#0284c7',
    keywords: ['enum', 'status', 'type', 'state', 'constant'],
    description: 'Fixed set of named constants like SeatStatus, Direction, or VehicleType.',
    capabilities: ['lld-enum'],
    defaultLld: {
      kind: 'enum',
      name: 'StatusEnum',
      attributes: ['ACTIVE', 'INACTIVE'],
      methods: [],
    },
  },
]);

export function getLldBlockDefinition(id) {
  return LLD_PALETTE.find((item) => item.id === id) || null;
}

export function createLldNodeData({
  kind = 'class',
  name = 'NewClass',
  attributes = [],
  methods = [],
}) {
  const def =
    LLD_PALETTE.find((item) => item.kind === kind) || LLD_PALETTE[0];
  return {
    nodeType: def.id,
    label: name,
    category: 'lld',
    icon: def.icon || '',
    color: def.color,
    description: def.description,
    capabilities: [def.id],
    note: '',
    lld: {
      kind: def.kind,
      name,
      attributes: [...attributes],
      methods: [...methods],
    },
  };
}
