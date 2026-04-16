import { GraphData, GraphNode, GraphEdge, NodeType } from './graph-types';

const NODE_SHAPES: Record<NodeType, { open: string; close: string }> = {
  idea:      { open: '((',  close: '))' },  // circle
  process:   { open: '[',   close: ']'  },  // rectangle
  decision:  { open: '{',   close: '}'  },  // diamond
  ai:        { open: '([',  close: '])' },  // stadium
  milestone: { open: '[[',  close: ']]' },  // subroutine
  risk:      { open: '[',   close: ']'  },

  // --- NEW TYPES (added after NodeType expansion) ---
  entry:     { open: '[',   close: ']' },
  delivery:  { open: '[',   close: ']' },
  app:       { open: '[',   close: ']' },
  core:      { open: '[',   close: ']' },
  data:      { open: '[',   close: ']' },
  obs:       { open: '[',   close: ']' },
  rust:      { open: '([',  close: '])' }, // برای فان 😎 Rust رو stadium گذاشتم
};


// edge style های ساده — بدون > در وسط
const EDGE_STYLES: Record<string, string> = {
  default:    '-->',
  dependency: '-.->', 
  flow:       '-->',   // ← fix: ==> با label syntax مشکل داره، از --> استفاده میکنیم
  reference:  '---',
};

function sanitizeLabel(label: string): string {
  return label
    .replace(/"/g, "'")
    .replace(/[<>{}[\]()]/g, '')  // ← همه کاراکترهای خطرناک رو حذف کن
    .replace(/\n/g, ' ')
    .trim();
}

function sanitizeId(id: string): string {
  // id باید فقط alphanumeric و underscore باشه
  return id.replace(/[^a-zA-Z0-9_]/g, '_');
}

function nodeToMermaid(node: GraphNode): string {
  const shape = NODE_SHAPES[node.type];
  const label = sanitizeLabel(node.label);
  const safeId = sanitizeId(node.id);
  return `  ${safeId}${shape.open}"${label}"${shape.close}`;
}

function edgeToMermaid(edge: GraphEdge): string {
  const style = EDGE_STYLES[edge.type] || '-->';
  const safeSource = sanitizeId(edge.source);
  const safeTarget = sanitizeId(edge.target);

  if (edge.label) {
    const safeLabel = sanitizeLabel(edge.label);
    // فرمت صحیح برای labeled edge در mermaid 10.x:
    // source -->|"label"| target
    // نه: source -->|"label"|> target  ← این اشتباهه
    return `  ${safeSource} ${style}|"${safeLabel}"| ${safeTarget}`;
  }
  
  return `  ${safeSource} ${style} ${safeTarget}`;
}

export function graphToMermaid(graph: GraphData): string {
  if (!graph.nodes.length) {
    // یه گراف خالی که valid باشه
    return 'flowchart LR\n  empty["No nodes yet"]';
  }

  const lines: string[] = [];
  lines.push(`flowchart ${graph.direction ?? 'LR'}`);
  lines.push('');

  // Group nodes by type
  const typeGroups = new Map<NodeType, GraphNode[]>();
  graph.nodes.forEach(node => {
    if (!typeGroups.has(node.type)) typeGroups.set(node.type, []);
    typeGroups.get(node.type)!.push(node);
  });

  // Render nodes — subgraph فقط وقتی بیشتر از یه node داریم
  typeGroups.forEach((nodes, type) => {
    if (nodes.length > 1) {
      const groupLabel = type.charAt(0).toUpperCase() + type.slice(1) + 's';
      // subgraph id هم باید safe باشه
      lines.push(`  subgraph ${type}Group["${groupLabel}"]`);
      nodes.forEach(node => lines.push('  ' + nodeToMermaid(node).trimStart()));
      lines.push('  end');
    } else {
      nodes.forEach(node => lines.push(nodeToMermaid(node)));
    }
    lines.push('');
  });

  // Render edges
  graph.edges.forEach(edge => {
    lines.push(edgeToMermaid(edge));
  });

  lines.push('');

  // Style classes
  lines.push('  classDef ideaStyle fill:#7C3AED,stroke:#A78BFA,stroke-width:2px,color:#fff');
  lines.push('  classDef processStyle fill:#1D4ED8,stroke:#60A5FA,stroke-width:2px,color:#fff');
  lines.push('  classDef decisionStyle fill:#B45309,stroke:#FCD34D,stroke-width:2px,color:#fff');
  lines.push('  classDef aiStyle fill:#065F46,stroke:#34D399,stroke-width:2px,color:#fff');
  lines.push('  classDef milestoneStyle fill:#1E3A5F,stroke:#38BDF8,stroke-width:2px,color:#fff');
  lines.push('  classDef riskStyle fill:#991B1B,stroke:#FCA5A5,stroke-width:2px,color:#fff');
  lines.push('');

  // Apply classes — با safe id
  graph.nodes.forEach(node => {
    lines.push(`  class ${sanitizeId(node.id)} ${node.type}Style`);
  });

  return lines.join('\n');
}
