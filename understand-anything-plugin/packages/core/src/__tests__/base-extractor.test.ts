import { describe, it, expect } from "vitest";
import {
  traverse,
  getStringValue,
  findChild,
  findChildren,
  hasChildOfType,
} from "../plugins/extractors/base-extractor.js";
import type { TreeSitterNode } from "../plugins/extractors/types.js";

/** Minimal fake TreeSitterNode for unit testing. */
function fakeNode(
  type: string,
  text: string,
  children: ReturnType<typeof fakeNode>[] = [],
): TreeSitterNode {
  return {
    type,
    text,
    childCount: children.length,
    child(i: number) {
      return children[i] ?? null;
    },
  } as unknown as TreeSitterNode;
}

// ---------------------------------------------------------------------------
// traverse
// ---------------------------------------------------------------------------
describe("traverse", () => {
  it("visits the root node", () => {
    const root = fakeNode("root", "");
    const visited: string[] = [];
    traverse(root, (n) => visited.push(n.type));
    expect(visited).toEqual(["root"]);
  });

  it("visits all descendants depth-first", () => {
    const grandchild = fakeNode("gc", "gc");
    const child1 = fakeNode("c1", "c1", [grandchild]);
    const child2 = fakeNode("c2", "c2");
    const root = fakeNode("root", "", [child1, child2]);

    const visited: string[] = [];
    traverse(root, (n) => visited.push(n.type));
    expect(visited).toEqual(["root", "c1", "gc", "c2"]);
  });

  it("handles a node with no children", () => {
    const leaf = fakeNode("leaf", "text");
    const visited: string[] = [];
    traverse(leaf, (n) => visited.push(n.type));
    expect(visited).toEqual(["leaf"]);
  });

  it("handles deeply nested trees", () => {
    let current = fakeNode("level3", "");
    current = fakeNode("level2", "", [current]);
    current = fakeNode("level1", "", [current]);
    current = fakeNode("level0", "", [current]);

    const visited: string[] = [];
    traverse(current, (n) => visited.push(n.type));
    expect(visited).toEqual(["level0", "level1", "level2", "level3"]);
  });
});

// ---------------------------------------------------------------------------
// getStringValue
// ---------------------------------------------------------------------------
describe("getStringValue", () => {
  it("extracts text from a string_fragment child", () => {
    const fragment = fakeNode("string_fragment", "hello");
    const stringNode = fakeNode("string", '"hello"', [fragment]);
    expect(getStringValue(stringNode)).toBe("hello");
  });

  it("strips surrounding quotes when no string_fragment child exists", () => {
    const node = fakeNode("string", '"world"');
    expect(getStringValue(node)).toBe("world");
  });

  it("strips single quotes", () => {
    const node = fakeNode("string", "'value'");
    expect(getStringValue(node)).toBe("value");
  });

  it("strips backticks", () => {
    const node = fakeNode("string", "`template`");
    expect(getStringValue(node)).toBe("template");
  });

  it("returns raw text when no quotes are present", () => {
    const node = fakeNode("identifier", "myVar");
    expect(getStringValue(node)).toBe("myVar");
  });

  it("prefers string_fragment over stripping quotes", () => {
    const fragment = fakeNode("string_fragment", "correct");
    const other = fakeNode("other", "ignored");
    const node = fakeNode("string", '"wrong"', [other, fragment]);
    expect(getStringValue(node)).toBe("correct");
  });
});

// ---------------------------------------------------------------------------
// findChild
// ---------------------------------------------------------------------------
describe("findChild", () => {
  it("returns the first child matching the type", () => {
    const target = fakeNode("identifier", "foo");
    const other = fakeNode("string", "bar");
    const root = fakeNode("root", "", [other, target]);
    expect(findChild(root, "identifier")).toBe(target);
  });

  it("returns null when no child matches", () => {
    const root = fakeNode("root", "", [fakeNode("string", "x")]);
    expect(findChild(root, "identifier")).toBeNull();
  });

  it("returns null for a node with no children", () => {
    const leaf = fakeNode("leaf", "");
    expect(findChild(leaf, "anything")).toBeNull();
  });

  it("returns the first match when multiple children match", () => {
    const first = fakeNode("identifier", "first");
    const second = fakeNode("identifier", "second");
    const root = fakeNode("root", "", [first, second]);
    expect(findChild(root, "identifier")).toBe(first);
  });
});

// ---------------------------------------------------------------------------
// findChildren
// ---------------------------------------------------------------------------
describe("findChildren", () => {
  it("returns all children matching the type", () => {
    const a = fakeNode("param", "a");
    const b = fakeNode("param", "b");
    const sep = fakeNode("comma", ",");
    const root = fakeNode("params", "", [a, sep, b]);
    const result = findChildren(root, "param");
    expect(result).toEqual([a, b]);
  });

  it("returns empty array when no children match", () => {
    const root = fakeNode("root", "", [fakeNode("other", "x")]);
    expect(findChildren(root, "param")).toEqual([]);
  });

  it("returns empty array for a node with no children", () => {
    expect(findChildren(fakeNode("leaf", ""), "x")).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// hasChildOfType
// ---------------------------------------------------------------------------
describe("hasChildOfType", () => {
  it("returns true when a child of the given type exists", () => {
    const root = fakeNode("decl", "", [
      fakeNode("export", "export"),
      fakeNode("identifier", "foo"),
    ]);
    expect(hasChildOfType(root, "export")).toBe(true);
  });

  it("returns false when no child of the given type exists", () => {
    const root = fakeNode("decl", "", [fakeNode("identifier", "foo")]);
    expect(hasChildOfType(root, "export")).toBe(false);
  });

  it("returns false for a node with no children", () => {
    expect(hasChildOfType(fakeNode("leaf", ""), "anything")).toBe(false);
  });
});
