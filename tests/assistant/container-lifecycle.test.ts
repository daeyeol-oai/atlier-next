import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const sourceText = readFileSync(
  fileURLToPath(
    new URL(
      "../../src/components/assistant/shopping-assistant-container.tsx",
      import.meta.url,
    ),
  ),
  "utf8",
);
const sourceFile = ts.createSourceFile(
  "shopping-assistant-container.tsx",
  sourceText,
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);

function callTexts(name: string) {
  const matches: string[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === name
    ) {
      matches.push(node.getText(sourceFile));
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return matches;
}

function variableInitializer(name: string) {
  let match = "";
  const visit = (node: ts.Node) => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === name &&
      node.initializer
    ) {
      match = node.initializer.getText(sourceFile);
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return match;
}

describe("shopping assistant Realtime lifecycle", () => {
  it("does not bootstrap or connect a Realtime session from a mount effect", () => {
    const effects = callTexts("useEffect");

    expect(effects.length).toBeGreaterThan(0);
    for (const effect of effects) {
      expect(effect).not.toMatch(
        /(?:requestBootstrap|prepareTextRealtimeSession|ensureTextRealtimeSession|connectRealtimeSession)\s*\(/,
      );
    }
  });

  it("connects lazily when the panel opens or the first message is sent", () => {
    const openHandler = variableInitializer("handleOpenChange");
    const messageHandler = variableInitializer("handleSendMessage");

    expect(openHandler).toContain("if (!open)");
    expect(openHandler).toContain("prepareTextRealtimeSession()");
    expect(messageHandler).toContain("prepareTextRealtimeSession()");
    expect(sourceText).toContain("onOpenChange={handleOpenChange}");
  });

  it("clears authenticated transcripts and tool state on every auth transition", () => {
    expect(sourceText).toContain(
      'window.addEventListener("atelier:auth-changed", handleAuthChanged)',
    );
    expect(sourceText).toMatch(
      /const handleAuthChanged = \(\) => \{\s*resetAssistantSession\(\);\s*\}/,
    );
  });
});
