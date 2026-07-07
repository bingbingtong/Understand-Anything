import type { CallGraphEntry } from "../../types.js";
import type { TreeSitterNode } from "./types.js";

/**
 * Options describing how a language maps AST nodes to call-graph information.
 */
export interface CallGraphWalkOptions {
  /**
   * Return the caller name to push onto the function stack when entering
   * `node` (i.e. `node` is a function/method/constructor definition), or a
   * falsy value if `node` does not introduce a new caller scope.
   */
  getFunctionName(node: TreeSitterNode): string | null | undefined;
  /**
   * Return the callee names for any calls made directly at `node`. Only
   * invoked while inside a caller scope. Return an empty array when `node`
   * is not a call.
   */
  getCallees(node: TreeSitterNode): string[];
}

/**
 * Walk an AST and build a call graph using a shared function-scope stack.
 *
 * Every language extractor follows the same traversal shape: push a caller
 * name when entering a function-like node, record calls found within the
 * current scope, recurse into children, then pop. This helper centralizes
 * that scaffolding so extractors only describe the language-specific pieces
 * via {@link CallGraphWalkOptions}.
 */
export function walkCallGraph(
  rootNode: TreeSitterNode,
  options: CallGraphWalkOptions,
): CallGraphEntry[] {
  const entries: CallGraphEntry[] = [];
  const functionStack: string[] = [];

  const walk = (node: TreeSitterNode): void => {
    const name = options.getFunctionName(node);
    const pushed = name != null && name !== "";
    if (pushed) functionStack.push(name);

    if (functionStack.length > 0) {
      const caller = functionStack[functionStack.length - 1];
      const lineNumber = node.startPosition.row + 1;
      for (const callee of options.getCallees(node)) {
        entries.push({ caller, callee, lineNumber });
      }
    }

    for (let i = 0; i < node.childCount; i++) {
      const child = node.child(i);
      if (child) walk(child);
    }

    if (pushed) functionStack.pop();
  };

  walk(rootNode);
  return entries;
}

/** Recursively traverse an AST tree, calling the visitor for each node. */
export function traverse(
  node: TreeSitterNode,
  visitor: (node: TreeSitterNode) => void,
): void {
  visitor(node);
  for (let i = 0; i < node.childCount; i++) {
    const child = node.child(i);
    if (child) traverse(child, visitor);
  }
}

/** Extract the unquoted string value from a string-like node. */
export function getStringValue(node: TreeSitterNode): string {
  for (let i = 0; i < node.childCount; i++) {
    const child = node.child(i);
    if (child && child.type === "string_fragment") {
      return child.text;
    }
  }
  return node.text.replace(/^['"`]|['"`]$/g, "");
}

/** Find the first child matching a type. */
export function findChild(node: TreeSitterNode, type: string): TreeSitterNode | null {
  for (let i = 0; i < node.childCount; i++) {
    const child = node.child(i);
    if (child && child.type === type) return child;
  }
  return null;
}

/** Find all children matching a type. */
export function findChildren(node: TreeSitterNode, type: string): TreeSitterNode[] {
  const result: TreeSitterNode[] = [];
  for (let i = 0; i < node.childCount; i++) {
    const child = node.child(i);
    if (child && child.type === type) result.push(child);
  }
  return result;
}

/** Check if a node has a child of the given type (used for export/visibility checks). */
export function hasChildOfType(node: TreeSitterNode, type: string): boolean {
  for (let i = 0; i < node.childCount; i++) {
    const child = node.child(i);
    if (child && child.type === type) return true;
  }
  return false;
}
