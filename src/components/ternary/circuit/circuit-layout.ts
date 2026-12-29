import {
  GATE_ARITY,
  type Circuit,
  type CircuitNode,
  type Edge,
  type System,
} from "@/lib/ternary";

export const TILE_WIDTH = 144;
export const TILE_HEIGHT = 64;
export const RAIL_WIDTH = 150;
export const RAIL_HEIGHT = 48;
export const COLUMN_GAP = 76;
export const ROW_PITCH = 84;
export const HEADER_HEIGHT = 28;
export const CANVAS_PADDING = 16;
export const STUB_LENGTH = 14;

export interface PlacedNode {
  id: string;
  col: number;
  row: number;
  node: CircuitNode;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SchematicColumn {
  key: string;
  label: string;
  kind: "in" | "gate" | "out";
  index: number;
  x: number;
  width: number;
  nodes: PlacedNode[];
}

export interface SchematicLayout {
  columns: SchematicColumn[];
  nodes: Record<string, PlacedNode>;
  width: number;
  height: number;
  rows: number;
  gateColumns: number;
}

export interface WireGeometry {
  key: string;
  edge: Edge;
  from: string;
  to: string;
  port: number;
  path: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  channelX: number;
  backward: boolean;
  inCycle: boolean;
  warning: boolean;
}

export interface PortStubGeometry {
  key: string;
  to: string;
  port: number;
  x: number;
  y: number;
  path: string;
}

export interface JunctionGeometry {
  id: string;
  source: string;
  x: number;
  y: number;
}

export interface WireRouting {
  wires: WireGeometry[];
  stubs: PortStubGeometry[];
  junctions: JunctionGeometry[];
}

/** Required input ports: input=0, output=1, gate=its arity. */
export function portsOf(n: CircuitNode): number {
  if (n.kind === "input") return 0;
  if (n.kind === "output") return 1;
  return n.gate ? GATE_ARITY[n.gate] : 0;
}

/** Human label for a node in tiles and select options. */
export function nodeName(n: CircuitNode): string {
  if (n.kind === "gate") return n.gate ?? "gate";
  return n.label || n.id;
}

/** Every node's output, COMPARE included, follows the circuit's active system. */
export function outSystemFor(system: System): System {
  return system;
}

/** Topological depth per node (inputs = 0). Memoized DFS with a visiting guard
 *  so a cycle in a half-edited circuit lays out (as depth 0) instead of hanging. */
export function computeDepths(c: Circuit): Record<string, number> {
  const incoming = new Map<string, string[]>();
  for (const e of c.edges) {
    let l = incoming.get(e.to);
    if (!l) incoming.set(e.to, (l = []));
    l.push(e.from);
  }
  const depth: Record<string, number> = {};
  const visiting = new Set<string>();
  const calc = (id: string): number => {
    if (id in depth) return depth[id];
    if (visiting.has(id)) return 0; // ponytail: cycle guard, breaks recursion at the back-edge
    visiting.add(id);
    let d = 0;
    for (const src of incoming.get(id) ?? []) d = Math.max(d, calc(src) + 1);
    visiting.delete(id);
    return (depth[id] = d);
  };
  for (const n of c.nodes) calc(n.id);
  return depth;
}

export function edgeKey(e: Edge): string {
  return `${e.from}->${e.to}#${e.port}`;
}

function placedNode(
  node: CircuitNode,
  col: number,
  row: number,
  x: number,
  width: number,
  height: number,
): PlacedNode {
  const y =
    HEADER_HEIGHT +
    CANVAS_PADDING +
    row * ROW_PITCH +
    (ROW_PITCH - height) / 2;
  return { id: node.id, col, row, node, x, y, width, height };
}

function orderBySources(
  nodes: CircuitNode[],
  c: Circuit,
  placedRows: Map<string, number>,
): CircuitNode[] {
  const incoming = new Map<string, string[]>();
  for (const e of c.edges) {
    const list = incoming.get(e.to);
    if (list) list.push(e.from);
    else incoming.set(e.to, [e.from]);
  }
  return nodes
    .map((node, index) => {
      const sources = (incoming.get(node.id) ?? []).filter((id) =>
        placedRows.has(id),
      );
      const avg = sources.length
        ? sources.reduce((sum, id) => sum + (placedRows.get(id) ?? 0), 0) /
          sources.length
        : 0;
      return { node, index, avg };
    })
    .sort((a, b) => a.avg - b.avg || a.index - b.index)
    .map((entry) => entry.node);
}

export function buildSchematicLayout(c: Circuit): SchematicLayout {
  const depths = computeDepths(c);
  // Only gates define the t-columns: an output node sits one level deeper than
  // its source, but it is drawn in the OUT probe column, so counting it would
  // leave an empty trailing t-column before OUT.
  const maxGateDepth = c.nodes.reduce(
    (m, n) => (n.kind === "gate" ? Math.max(m, depths[n.id] ?? 0) : m),
    0,
  );
  // A circuit without gates has no t-column at all (an empty circuit used to
  // show a placeholder "t1").
  const hasGates = c.nodes.some((n) => n.kind === "gate");
  const gateColumns = hasGates ? Math.max(1, maxGateDepth) : 0;

  const inX = CANVAS_PADDING;
  const gateX = (col: number) =>
    CANVAS_PADDING +
    RAIL_WIDTH +
    COLUMN_GAP +
    (col - 1) * (TILE_WIDTH + COLUMN_GAP);
  const outX = gateX(gateColumns + 1);

  const placedRows = new Map<string, number>();
  const placedNodes: Record<string, PlacedNode> = {};
  const columns: SchematicColumn[] = [];

  const inputs = c.nodes.filter((n) => n.kind === "input");
  const inPlaced = inputs.map((node, row) => {
    const placed = placedNode(node, 0, row, inX, RAIL_WIDTH, RAIL_HEIGHT);
    placedRows.set(node.id, row);
    placedNodes[node.id] = placed;
    return placed;
  });
  columns.push({
    key: "in",
    label: "IN",
    kind: "in",
    index: 0,
    x: inX,
    width: RAIL_WIDTH,
    nodes: inPlaced,
  });

  const gatesByCol = new Map<number, CircuitNode[]>();
  for (const n of c.nodes) {
    if (n.kind !== "gate") continue;
    const col = Math.max(1, depths[n.id] ?? 0);
    const list = gatesByCol.get(col);
    if (list) list.push(n);
    else gatesByCol.set(col, [n]);
  }

  for (let col = 1; col <= gateColumns; col++) {
    const ordered = orderBySources(gatesByCol.get(col) ?? [], c, placedRows);
    const placed = ordered.map((node, row) => {
      const p = placedNode(node, col, row, gateX(col), TILE_WIDTH, TILE_HEIGHT);
      placedRows.set(node.id, row);
      placedNodes[node.id] = p;
      return p;
    });
    columns.push({
      key: `t${col}`,
      label: `t${col}`,
      kind: "gate",
      index: col,
      x: gateX(col),
      width: TILE_WIDTH,
      nodes: placed,
    });
  }

  const outputs = c.nodes.filter((n) => n.kind === "output");
  const outOrdered = orderBySources(outputs, c, placedRows);
  const outCol = gateColumns + 1;
  const outPlaced = outOrdered.map((node, row) => {
    const p = placedNode(node, outCol, row, outX, RAIL_WIDTH, RAIL_HEIGHT);
    placedRows.set(node.id, row);
    placedNodes[node.id] = p;
    return p;
  });
  columns.push({
    key: "out",
    label: "OUT",
    kind: "out",
    index: outCol,
    x: outX,
    width: RAIL_WIDTH,
    nodes: outPlaced,
  });

  const rows = Math.max(
    1,
    ...columns.map((column) => column.nodes.length),
  );
  const width = outX + RAIL_WIDTH + CANVAS_PADDING;
  const height =
    HEADER_HEIGHT + CANVAS_PADDING + rows * ROW_PITCH + CANVAS_PADDING;

  return {
    columns,
    nodes: placedNodes,
    width,
    height,
    rows,
    gateColumns,
  };
}

export function portY(placed: PlacedNode, port: number): number {
  const ports = portsOf(placed.node);
  if (ports <= 1) return placed.y + placed.height / 2;
  const safePort = Math.max(0, Math.min(port, ports - 1));
  return placed.y + (placed.height * (safePort + 1)) / (ports + 1);
}

export function routeWires(layout: SchematicLayout, c: Circuit): WireRouting {
  const wires: WireGeometry[] = [];
  const stubs: PortStubGeometry[] = [];
  const outgoingCount = new Map<string, number>();
  for (const e of c.edges) {
    outgoingCount.set(e.from, (outgoingCount.get(e.from) ?? 0) + 1);
  }

  const adjacency = new Map<string, string[]>();
  for (const n of c.nodes) adjacency.set(n.id, []);
  for (const e of c.edges) {
    const list = adjacency.get(e.from);
    if (list && layout.nodes[e.to]) list.push(e.to);
  }
  const canReach = (start: string, target: string): boolean => {
    if (start === target) return true;
    const seen = new Set<string>();
    const stack = [start];
    while (stack.length) {
      const id = stack.pop();
      if (id === undefined) continue;
      if (id === target) return true;
      if (seen.has(id)) continue;
      seen.add(id);
      for (const next of adjacency.get(id) ?? []) {
        if (!seen.has(next)) stack.push(next);
      }
    }
    return false;
  };

  c.edges.forEach((edge, index) => {
    const src = layout.nodes[edge.from];
    const tgt = layout.nodes[edge.to];
    if (!src || !tgt) return;
    const x0 = Math.round(src.x + src.width);
    const y0 = Math.round(src.y + src.height / 2);
    const x1 = Math.round(tgt.x);
    const y1 = Math.round(portY(tgt, edge.port));
    const backward = src.col >= tgt.col;
    const inCycle = canReach(edge.to, edge.from);
    let path: string;
    let channelX: number;
    if (!backward) {
      const gapStart = src.x + src.width;
      const gapEnd = tgt.x;
      const gap = Math.max(1, gapEnd - gapStart);
      const slot = index % 7;
      const frac = 0.18 + (slot / 6) * 0.64;
      channelX = Math.round(gapStart + gap * frac);
      path = `M ${x0} ${y0} H ${channelX} V ${y1} H ${x1}`;
    } else {
      const yRoute = Math.round(layout.height + 10 + (index % 5) * 8);
      channelX = Math.round(
        Math.max(
          CANVAS_PADDING / 2,
          Math.min(src.x, tgt.x) - COLUMN_GAP / 2,
        ),
      );
      path = `M ${x0} ${y0} V ${yRoute} H ${channelX} V ${y1} H ${x1}`;
    }
    wires.push({
      key: edgeKey(edge),
      edge,
      from: edge.from,
      to: edge.to,
      port: edge.port,
      path,
      x0,
      y0,
      x1,
      y1,
      channelX,
      backward,
      inCycle,
      warning: backward || inCycle,
    });
  });

  for (const node of c.nodes) {
    const placed = layout.nodes[node.id];
    if (!placed) continue;
    const ports = portsOf(node);
    for (let port = 0; port < ports; port++) {
      const wired = c.edges.some(
        (e) => e.to === node.id && e.port === port,
      );
      if (wired) continue;
      const x = Math.round(placed.x);
      const y = Math.round(portY(placed, port));
      stubs.push({
        key: `${node.id}#${port}`,
        to: node.id,
        port,
        x,
        y,
        path: `M ${x} ${y} H ${x - STUB_LENGTH}`,
      });
    }
  }

  const junctions: JunctionGeometry[] = [];
  for (const [source, count] of outgoingCount) {
    if (count <= 1) continue;
    const placed = layout.nodes[source];
    if (!placed) continue;
    junctions.push({
      id: `junction-${source}`,
      source,
      x: Math.round(placed.x + placed.width),
      y: Math.round(placed.y + placed.height / 2),
    });
  }

  return { wires, stubs, junctions };
}
