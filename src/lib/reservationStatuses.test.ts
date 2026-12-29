import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const allowed = ["pending", "approved", "rejected", "expired", "cancelled", "annule"];
function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith(".ts") ? [join(dir, e.name)] : []);
}
function table(node: ts.Node): string | undefined {
  if (ts.isCallExpression(node)) {
    if (ts.isPropertyAccessExpression(node.expression)) {
      if (node.expression.name.text === "from" && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) return node.arguments[0].text;
      return table(node.expression.expression);
    }
  }
  return undefined;
}
describe("reservation status writes", () => {
  it("every server-written reservation status is permitted by the archived constraint", () => {
    const sql = readFileSync("db/manual-migrations/08_reservations_status_annule.sql", "utf8");
    expect([...sql.matchAll(/'([^']+)'/g)].map(m => m[1])).toEqual(allowed);
    const writes: string[] = [];
    for (const path of files("supabase/functions")) {
      const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
      const declarations = new Map<string, ts.Expression>();
      const gather = (node: ts.Node) => {
        if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) declarations.set(node.name.text, node.initializer);
        ts.forEachChild(node, gather);
      };
      gather(source);
      const inspectPayload = (node: ts.Expression) => {
        if (ts.isIdentifier(node) && declarations.has(node.text)) return inspectPayload(declarations.get(node.text)!);
        if (ts.isArrayLiteralExpression(node)) return node.elements.forEach(inspectPayload);
        if (!ts.isObjectLiteralExpression(node)) return;
        for (const p of node.properties) {
          if (!ts.isPropertyAssignment(p) || p.name.getText(source).replace(/["']/g, "") !== "status") continue;
          expect(ts.isStringLiteral(p.initializer), `${path}: status must be explicitly verified`).toBe(true);
          const value = (p.initializer as ts.StringLiteral).text;
          expect(allowed, `${path}: ${value}`).toContain(value);
          writes.push(value);
        }
      };
      const visit = (node: ts.Node) => {
        if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)
          && ["update", "insert", "upsert"].includes(node.expression.name.text)
          && table(node.expression.expression) === "reservations") node.arguments.forEach(inspectPayload);
        ts.forEachChild(node, visit);
      };
      visit(source);
    }
    expect(writes.length).toBeGreaterThan(0);
    expect(writes).toContain("annule");
    expect(writes).toContain("cancelled");
    expect(writes).toContain("approved");
    expect(writes).toContain("expired");
  });
});
