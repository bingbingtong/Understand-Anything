import { describe, it, expect } from "vitest";
import type { Node, Edge } from "@xyflow/react";
import {
  applyDagreLayout,
  applyForceLayout,
  nodesToElkInput,
  mergeElkPositions,
  NODE_WIDTH,
  NODE_HEIGHT,
  ELK_DEFAULT_LAYOUT_OPTIONS,
} from "../layout";
import type { ElkInput } from "../elk-layout";

const mkNode = (id: string, overrides?: Partial<Node>): Node => ({
  id,
  position: { x: 0, y: 0 },
  data: {},
  ...overrides,
});

const mkEdge = (source: string, target: string, id?: string): Edge => ({
  id: id ?? `${source}-${target}`,
  source,
  target,
});

// ---------------------------------------------------------------------------
// applyDagreLayout
// ---------------------------------------------------------------------------
describe("applyDagreLayout", () => {
  it("returns positioned nodes for a simple 2-node graph", () => {
    const nodes = [mkNode("a"), mkNode("b")];
    const edges = [mkEdge("a", "b")];
    const result = applyDagreLayout(nodes, edges);
    expect(result.nodes).toHaveLength(2);
    for (const n of result.nodes) {
      expect(typeof n.position.x).toBe("number");
      expect(typeof n.position.y).toBe("number");
    }
  });

  it("returns edges unchanged", () => {
    const edges = [mkEdge("a", "b")];
    const result = applyDagreLayout([mkNode("a"), mkNode("b")], edges);
    expect(result.edges).toBe(edges);
  });

  it("positions nodes in TB direction by default (first node above second)", () => {
    const result = applyDagreLayout(
      [mkNode("a"), mkNode("b")],
      [mkEdge("a", "b")],
    );
    const posA = result.nodes.find((n) => n.id === "a")!.position;
    const posB = result.nodes.find((n) => n.id === "b")!.position;
    expect(posA.y).toBeLessThan(posB.y);
  });

  it("supports LR direction", () => {
    const result = applyDagreLayout(
      [mkNode("a"), mkNode("b")],
      [mkEdge("a", "b")],
      "LR",
    );
    const posA = result.nodes.find((n) => n.id === "a")!.position;
    const posB = result.nodes.find((n) => n.id === "b")!.position;
    expect(posA.x).toBeLessThan(posB.x);
  });

  it("uses custom node dimensions when provided", () => {
    const dims = new Map([["a", { width: 400, height: 200 }]]);
    const result = applyDagreLayout(
      [mkNode("a"), mkNode("b")],
      [mkEdge("a", "b")],
      "TB",
      dims,
    );
    expect(result.nodes).toHaveLength(2);
  });

  it("uses wider spacing for large graphs (>50 nodes)", () => {
    const nodes = Array.from({ length: 60 }, (_, i) => mkNode(`n${i}`));
    const edges = nodes.slice(1).map((n, i) => mkEdge(`n${i}`, n.id));
    const result = applyDagreLayout(nodes, edges);
    expect(result.nodes).toHaveLength(60);
  });

  it("handles empty graph", () => {
    const result = applyDagreLayout([], []);
    expect(result.nodes).toEqual([]);
    expect(result.edges).toEqual([]);
  });

  it("handles disconnected nodes", () => {
    const result = applyDagreLayout(
      [mkNode("a"), mkNode("b"), mkNode("c")],
      [],
    );
    expect(result.nodes).toHaveLength(3);
  });

  it("accepts spacingOverrides", () => {
    const result = applyDagreLayout(
      [mkNode("a"), mkNode("b")],
      [mkEdge("a", "b")],
      "TB",
      undefined,
      { nodesep: 200, ranksep: 200 },
    );
    const posA = result.nodes.find((n) => n.id === "a")!.position;
    const posB = result.nodes.find((n) => n.id === "b")!.position;
    expect(posB.y - posA.y).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// applyForceLayout
// ---------------------------------------------------------------------------
describe("applyForceLayout", () => {
  it("returns positioned nodes for a simple graph", () => {
    const nodes = [mkNode("a"), mkNode("b")];
    const edges = [mkEdge("a", "b")];
    const result = applyForceLayout(nodes, edges);
    expect(result.nodes).toHaveLength(2);
    for (const n of result.nodes) {
      expect(typeof n.position.x).toBe("number");
      expect(typeof n.position.y).toBe("number");
    }
  });

  it("returns edges unchanged", () => {
    const edges = [mkEdge("a", "b")];
    const result = applyForceLayout([mkNode("a"), mkNode("b")], edges);
    expect(result.edges).toBe(edges);
  });

  it("handles empty graph", () => {
    const result = applyForceLayout([], []);
    expect(result.nodes).toEqual([]);
    expect(result.edges).toEqual([]);
  });

  it("uses custom node dimensions for collision radius", () => {
    const dims = new Map([["a", { width: 500, height: 300 }]]);
    const result = applyForceLayout(
      [mkNode("a"), mkNode("b")],
      [mkEdge("a", "b")],
      dims,
    );
    expect(result.nodes).toHaveLength(2);
  });

  it("separates nodes by community when communityMap is provided", () => {
    const nodes = [mkNode("a"), mkNode("b"), mkNode("c"), mkNode("d")];
    const edges = [mkEdge("a", "b"), mkEdge("c", "d")];
    const communityMap = new Map([
      ["a", 0],
      ["b", 0],
      ["c", 1],
      ["d", 1],
    ]);
    const result = applyForceLayout(nodes, edges, undefined, communityMap);
    expect(result.nodes).toHaveLength(4);
  });

  it("filters edges referencing non-existent nodes", () => {
    const nodes = [mkNode("a"), mkNode("b")];
    const edges = [mkEdge("a", "b"), mkEdge("a", "ghost")];
    const result = applyForceLayout(nodes, edges);
    expect(result.nodes).toHaveLength(2);
  });

  it("scales forces for large graphs (>100 nodes)", () => {
    const nodes = Array.from({ length: 110 }, (_, i) => mkNode(`n${i}`));
    const edges = [mkEdge("n0", "n1")];
    const result = applyForceLayout(nodes, edges);
    expect(result.nodes).toHaveLength(110);
  });
});

// ---------------------------------------------------------------------------
// nodesToElkInput
// ---------------------------------------------------------------------------
describe("nodesToElkInput", () => {
  it("converts nodes and edges to ELK input format", () => {
    const nodes = [mkNode("a"), mkNode("b")];
    const edges = [mkEdge("a", "b", "e1")];
    const dims = new Map<string, { width: number; height: number }>();
    const result = nodesToElkInput(nodes, edges, dims);
    expect(result.id).toBe("root");
    expect(result.children).toHaveLength(2);
    expect(result.edges).toHaveLength(1);
  });

  it("uses default NODE_WIDTH/NODE_HEIGHT when dims are missing", () => {
    const nodes = [mkNode("a")];
    const dims = new Map<string, { width: number; height: number }>();
    const result = nodesToElkInput(nodes, [], dims);
    expect(result.children[0].width).toBe(NODE_WIDTH);
    expect(result.children[0].height).toBe(NODE_HEIGHT);
  });

  it("uses provided dimensions from the dims map", () => {
    const nodes = [mkNode("a")];
    const dims = new Map([["a", { width: 500, height: 300 }]]);
    const result = nodesToElkInput(nodes, [], dims);
    expect(result.children[0].width).toBe(500);
    expect(result.children[0].height).toBe(300);
  });

  it("applies default layout options", () => {
    const result = nodesToElkInput([mkNode("a")], [], new Map());
    expect(result.layoutOptions).toEqual(ELK_DEFAULT_LAYOUT_OPTIONS);
  });

  it("merges layout options overrides", () => {
    const override = { algorithm: "force" };
    const result = nodesToElkInput([mkNode("a")], [], new Map(), override);
    expect(result.layoutOptions!.algorithm).toBe("force");
    expect(result.layoutOptions!["elk.direction"]).toBe("DOWN");
  });

  it("generates edge ids when not provided", () => {
    const nodes = [mkNode("a"), mkNode("b")];
    const edges: Edge[] = [{ id: undefined as unknown as string, source: "a", target: "b" }];
    const result = nodesToElkInput(nodes, edges, new Map());
    expect(result.edges[0].id).toBe("e0");
  });

  it("maps edge sources and targets as string arrays", () => {
    const nodes = [mkNode("a"), mkNode("b")];
    const edges = [mkEdge("a", "b", "e1")];
    const result = nodesToElkInput(nodes, edges, new Map());
    expect(result.edges[0].sources).toEqual(["a"]);
    expect(result.edges[0].targets).toEqual(["b"]);
  });
});

// ---------------------------------------------------------------------------
// mergeElkPositions
// ---------------------------------------------------------------------------
describe("mergeElkPositions", () => {
  it("applies positions from ELK output to original nodes", () => {
    const nodes = [mkNode("a"), mkNode("b")];
    const positioned: ElkInput = {
      id: "root",
      children: [
        { id: "a", x: 100, y: 200, width: 280, height: 120 },
        { id: "b", x: 300, y: 400, width: 280, height: 120 },
      ],
      edges: [],
    };
    const result = mergeElkPositions(nodes, positioned);
    expect(result[0].position).toEqual({ x: 100, y: 200 });
    expect(result[1].position).toEqual({ x: 300, y: 400 });
  });

  it("falls back to {x:0, y:0} for unmatched nodes when position is defined", () => {
    const nodes = [mkNode("a", { position: { x: 50, y: 60 } }), mkNode("missing")];
    const positioned: ElkInput = {
      id: "root",
      children: [{ id: "a", x: 100, y: 200 }],
      edges: [],
    };
    const result = mergeElkPositions(nodes, positioned);
    expect(result[0].position).toEqual({ x: 100, y: 200 });
    // Unmatched node uses `n.position ?? {x:0,y:0}` — preserves original position
    expect(result[1].position).toEqual({ x: 0, y: 0 });
  });

  it("uses {x:0, y:0} when node has no original position and is not in ELK output", () => {
    const nodes: Node[] = [{ id: "a", data: {} } as Node];
    const positioned: ElkInput = { id: "root", children: [], edges: [] };
    const result = mergeElkPositions(nodes, positioned);
    expect(result[0].position).toEqual({ x: 0, y: 0 });
  });

  it("propagates width/height for container nodes from ELK output", () => {
    const nodes = [mkNode("container")];
    const positioned: ElkInput = {
      id: "root",
      children: [{ id: "container", x: 10, y: 20, width: 600, height: 400 }],
      edges: [],
    };
    const result = mergeElkPositions(nodes, positioned);
    expect((result[0] as Node & { width?: number }).width).toBe(600);
    expect((result[0] as Node & { height?: number }).height).toBe(400);
  });

  it("handles empty positioned children", () => {
    const nodes = [mkNode("a")];
    const positioned: ElkInput = { id: "root", children: [], edges: [] };
    const result = mergeElkPositions(nodes, positioned);
    expect(result).toHaveLength(1);
  });
});
