import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const Module = require("node:module");
const typescript = require("typescript");
const root = resolve(dirname(new URL(import.meta.url).pathname), "..");
const filename = resolve(root, "src/lib/rules-acknowledgment.ts");
const source = readFileSync(filename, "utf8");
const { outputText } = typescript.transpileModule(source, {
  compilerOptions: {
    module: typescript.ModuleKind.CommonJS,
    target: typescript.ScriptTarget.ES2022,
    esModuleInterop: true,
  },
});
const loaded = new Module(filename);
loaded.filename = filename;
loaded.paths = Module._nodeModulePaths(dirname(filename));
loaded._compile(outputText, filename);

const {
  CURRENT_RULES_VERSION,
  isRulesAcknowledgmentProtectedPath,
  needsRulesAcknowledgment,
} = loaded.exports;

test("student dashboard and learning APIs require current rules acknowledgment", () => {
  for (const path of [
    "/dashboard",
    "/dashboard/daily-mcqs",
    "/dashboard/profile",
    "/api/daily-papers",
    "/api/daily-papers/submit",
    "/api/pdf-practice",
    "/api/pdfs/123/file",
    "/api/student/dashboard",
  ]) {
    assert.equal(isRulesAcknowledgmentProtectedPath(path), true, path);
  }
});

test("public, admin, account recovery, and acknowledgment routes remain outside the gate", () => {
  for (const path of [
    "/dashboarding",
    "/rules",
    "/admin",
    "/api/admin/practice-requests",
    "/api/student/rules-acknowledgment",
    "/api/student/clear-data/request",
    "/api/auth/profile",
    "/api/subjects",
  ]) {
    assert.equal(isRulesAcknowledgmentProtectedPath(path), false, path);
  }
});

test("only an acknowledgment matching the current version satisfies the gate", () => {
  assert.equal(needsRulesAcknowledgment(null), true);
  assert.equal(needsRulesAcknowledgment("older-version"), true);
  assert.equal(needsRulesAcknowledgment(CURRENT_RULES_VERSION), false);
  assert.equal(needsRulesAcknowledgment("version-a", "version-a"), false);
});
