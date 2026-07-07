import { describe, it, expect } from "vitest";
import {
  aggregateLayerEdges,
  computePortals,
  findCrossLayerFileNodes,
} from "../edgeAggregation";
import type { KnowledgeGraph, GraphNode, GraphEdge, Layer } from "@understand-anything/core/types";

const mkNode = (id: string): GraphNode => ({
  id,
  name: id,
  type: "file",
  summary: "",
  tags: [],
  complexity: "simple",
});

const mkEdge = (
  source: string,
  target: string,
  type: GraphEdge["type"] = "calls",
): GraphEdge => ({
  source,
  target,
  type,
  direction: "forward",
  weight: 1,
});

const mkGraph = (
  nodes: GraphNode[],
  edges: GraphEdge[],
  layers: Layer[],
): KnowledgeGraph => ({
  version: "1.0.0",
  project: {
    name: "test",
    languages: [],
    frameworks: [],
    description: "",
    analyzedAt: "",
    gitCommitHash: "",
  },
  nodes,
  edges,
  layers,
  tour: [],
});

// ---------------------------------------------------------------------------
// aggregateLayerEdges
// ---------------------------------------------------------------------------
describe("aggregateLayerEdges", () => {
  it("returns empty array when there are no cross-layer edges", () => {
    const graph = mkGraph(
      [mkNode("a"), mkNode("b")],
      [mkEdge("a", "b")],
      [{ id: "L1", name: "L1", description: "", nodeIds: ["a", "b"] }],
    );
    expect(aggregateLayerEdges(graph)).toEqual([]);
  });

  it("aggregates edges crossing two layers", () => {
    const graph = mkGraph(
      [mkNode("a"), mkNode("b"), mkNode("c")],
      [mkEdge("a", "b"), mkEdge("a", "c", "imports")],
      [
        { id: "L1", name: "L1", description: "", nodeIds: ["a"] },
        { id: "L2", name: "L2", description: "", nodeIds: ["b", "c"] },
      ],
    );
    const agg = aggregateLayerEdges(graph);
    expect(agg).toHaveLength(1);
    expect(agg[0].count).toBe(2);
    expect(agg[0].edgeTypes.sort()).toEqual(["calls", "imports"]);
  });

  it("merges bidirectional edges into the same canonical pair", () => {
    const graph = mkGraph(
      [mkNode("a"), mkNode("b")],
      [mkEdge("a", "b"), mkEdge("b", "a")],
      [
        { id: "L1", name: "L1", description: "", nodeIds: ["a"] },
        { id: "L2", name: "L2", description: "", nodeIds: ["b"] },
      ],
    );
    const agg = aggregateLayerEdges(graph);
    expect(agg).toHaveLength(1);
    expect(agg[0].count).toBe(2);
  });

  it("skips edges where one endpoint has no layer assignment", () => {
    const graph = mkGraph(
      [mkNode("a"), mkNode("b"), mkNode("orphan")],
      [mkEdge("a", "orphan")],
      [{ id: "L1", name: "L1", description: "", nodeIds: ["a", "b"] }],
    );
    expect(aggregateLayerEdges(graph)).toEqual([]);
  });

  it("produces separate aggregations for multiple layer pairs", () => {
    const graph = mkGraph(
      [mkNode("a"), mkNode("b"), mkNode("c")],
      [mkEdge("a", "b"), mkEdge("a", "c")],
      [
        { id: "L1", name: "L1", description: "", nodeIds: ["a"] },
        { id: "L2", name: "L2", description: "", nodeIds: ["b"] },
        { id: "L3", name: "L3", description: "", nodeIds: ["c"] },
      ],
    );
    const agg = aggregateLayerEdges(graph);
    expect(agg).toHaveLength(2);
  });
});

// ---------------------------------------------------------------------------
// computePortals
// ---------------------------------------------------------------------------
describe("computePortals", () => {
  it("returns portals for a layer with cross-layer edges", () => {
    const graph = mkGraph(
      [mkNode("a"), mkNode("b")],
      [mkEdge("a", "b")],
      [
        { id: "L1", name: "API", description: "", nodeIds: ["a"] },
        { id: "L2", name: "Data", description: "", nodeIds: ["b"] },
      ],
    );
    const portals = computePortals(graph, "L1");
    expect(portals).toHaveLength(1);
    expect(portals[0].layerId).toBe("L2");
    expect(portals[0].layerName).toBe("Data");
    expect(portals[0].connectionCount).toBe(1);
  });

  it("returns empty array for a layer with no cross-layer edges", () => {
    const graph = mkGraph(
      [mkNode("a"), mkNode("b")],
      [mkEdge("a", "b")],
      [{ id: "L1", name: "L1", description: "", nodeIds: ["a", "b"] }],
    );
    expect(computePortals(graph, "L1")).toEqual([]);
  });

  it("uses precomputed aggregation when provided", () => {
    const graph = mkGraph([], [], [
      { id: "L1", name: "A", description: "", nodeIds: [] },
      { id: "L2", name: "B", description: "", nodeIds: [] },
    ]);
    const precomputed = [
      { sourceLayerId: "L1", targetLayerId: "L2", count: 5, edgeTypes: ["calls"] },
    ];
    const portals = computePortals(graph, "L1", precomputed);
    expect(portals).toHaveLength(1);
    expect(portals[0].connectionCount).toBe(5);
  });

  it("shows portal from both directions (target side)", () => {
    const graph = mkGraph(
      [mkNode("a"), mkNode("b")],
      [mkEdge("a", "b")],
      [
        { id: "L1", name: "API", description: "", nodeIds: ["a"] },
        { id: "L2", name: "Data", description: "", nodeIds: ["b"] },
      ],
    );
    const portals = computePortals(graph, "L2");
    expect(portals).toHaveLength(1);
    expect(portals[0].layerId).toBe("L1");
  });
});

// ---------------------------------------------------------------------------
// findCrossLayerFileNodes
// ---------------------------------------------------------------------------
describe("findCrossLayerFileNodes", () => {
  it("finds nodes in active layer that connect to target layer", () => {
    const graph = mkGraph(
      [mkNode("a"), mkNode("b"), mkNode("c")],
      [mkEdge("a", "c"), mkEdge("b", "c")],
      [
        { id: "L1", name: "L1", description: "", nodeIds: ["a", "b"] },
        { id: "L2", name: "L2", description: "", nodeIds: ["c"] },
      ],
    );
    const result = findCrossLayerFileNodes(graph, "L1", "L2");
    expect(result).toEqual(new Set(["a", "b"]));
  });

  it("includes nodes from reverse-direction edges", () => {
    const graph = mkGraph(
      [mkNode("a"), mkNode("b")],
      [mkEdge("b", "a")],
      [
        { id: "L1", name: "L1", description: "", nodeIds: ["a"] },
        { id: "L2", name: "L2", description: "", nodeIds: ["b"] },
      ],
    );
    const result = findCrossLayerFileNodes(graph, "L1", "L2");
    expect(result).toEqual(new Set(["a"]));
  });

  it("returns empty set when no cross-layer edges exist", () => {
    const graph = mkGraph(
      [mkNode("a"), mkNode("b")],
      [],
      [
        { id: "L1", name: "L1", description: "", nodeIds: ["a"] },
        { id: "L2", name: "L2", description: "", nodeIds: ["b"] },
      ],
    );
    expect(findCrossLayerFileNodes(graph, "L1", "L2").size).toBe(0);
  });

  it("returns empty set when layer does not exist", () => {
    const graph = mkGraph(
      [mkNode("a")],
      [],
      [{ id: "L1", name: "L1", description: "", nodeIds: ["a"] }],
    );
    expect(findCrossLayerFileNodes(graph, "L1", "nonexistent").size).toBe(0);
  });
});
