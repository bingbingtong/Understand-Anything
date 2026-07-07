import { describe, it, expect } from "vitest";
import { buildChatPrompt } from "../understand-chat.js";
import type { KnowledgeGraph, GraphNode, GraphEdge, Layer } from "@understand-anything/core";

const makeNode = (
  overrides: Partial<GraphNode> & { id: string; name: string },
): GraphNode => ({
  type: "file",
  summary: "",
  tags: [],
  complexity: "simple",
  ...overrides,
});

const sampleGraph: KnowledgeGraph = {
  version: "1.0.0",
  project: {
    name: "chat-test",
    languages: ["TypeScript"],
    frameworks: ["Express"],
    description: "A test project",
    analyzedAt: "2026-01-01T00:00:00Z",
    gitCommitHash: "abc123",
  },
  nodes: [
    makeNode({
      id: "auth",
      name: "AuthService",
      type: "class",
      filePath: "src/auth.ts",
      summary: "Handles authentication logic",
      tags: ["auth"],
    }),
    makeNode({
      id: "db",
      name: "DatabasePool",
      type: "class",
      filePath: "src/db.ts",
      summary: "Database connection pool",
      tags: ["database"],
    }),
  ],
  edges: [
    {
      source: "auth",
      target: "db",
      type: "depends_on",
      direction: "forward",
      weight: 0.8,
    },
  ],
  layers: [
    {
      id: "api",
      name: "API Layer",
      description: "HTTP endpoints",
      nodeIds: ["auth"],
    },
  ],
  tour: [],
};

describe("buildChatPrompt", () => {
  it("returns a string containing the user question", () => {
    const prompt = buildChatPrompt(sampleGraph, "How does auth work?");
    expect(prompt).toContain("How does auth work?");
  });

  it("includes the system instruction preamble", () => {
    const prompt = buildChatPrompt(sampleGraph, "test");
    expect(prompt).toContain("knowledgeable assistant");
    expect(prompt).toContain("knowledge graph context");
  });

  it("includes knowledge graph context with node information", () => {
    const prompt = buildChatPrompt(sampleGraph, "authentication");
    expect(prompt).toContain("AuthService");
  });

  it("includes project metadata in the context", () => {
    const prompt = buildChatPrompt(sampleGraph, "auth");
    expect(prompt).toContain("chat-test");
  });

  it("includes separator lines", () => {
    const prompt = buildChatPrompt(sampleGraph, "test");
    expect(prompt).toContain("---");
  });

  it("prefixes user question with bold label", () => {
    const prompt = buildChatPrompt(sampleGraph, "explain");
    expect(prompt).toContain("**User question:**");
  });

  it("works with an empty query", () => {
    const prompt = buildChatPrompt(sampleGraph, "");
    expect(prompt).toContain("**User question:**");
    expect(typeof prompt).toBe("string");
  });

  it("works with a graph that has no matching nodes", () => {
    const prompt = buildChatPrompt(sampleGraph, "xyznonexistent");
    expect(prompt).toContain("xyznonexistent");
    expect(typeof prompt).toBe("string");
  });
});
