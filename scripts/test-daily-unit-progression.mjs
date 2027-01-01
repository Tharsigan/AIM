import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const Module = require("node:module");
const typescript = require("typescript");
const root = resolve(dirname(new URL(import.meta.url).pathname), "..");
const filename = resolve(root, "src/lib/daily-progression.ts");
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
const originalRequire = loaded.require.bind(loaded);
loaded.require = (specifier) =>
  specifier === "@/lib/sl-time" ? {} : originalRequire(specifier);
loaded._compile(outputText, filename);

const {
  getAuthorizedUnitIds,
  getSequentiallyAuthorizedUnitIds,
  resolveUnitAccessState,
} = loaded.exports;

function makeUnit(id, subjectId, unitNumber) {
  return {
    id,
    subject_id: subjectId,
    unit_number: unitNumber,
    title: `Unit ${unitNumber}`,
  };
}

function makePdf(id, subjectId, unitId) {
  return {
    id,
    subject_id: subjectId,
    unit_id: unitId,
  };
}

const physicsUnits = [
  makeUnit("p1", "physics", 1),
  makeUnit("p2", "physics", 2),
  makeUnit("p3", "physics", 3),
  makeUnit("p4", "physics", 4),
  makeUnit("p7", "physics", 7),
  makeUnit("p8", "physics", 8),
];
const chemistryUnits = [
  makeUnit("c1", "chemistry", 1),
  makeUnit("c2", "chemistry", 2),
];
const units = [...physicsUnits, ...chemistryUnits];
const questionPdfs = [
  makePdf("p1a", "physics", "p1"),
  makePdf("p1b", "physics", "p1"),
  makePdf("p2a", "physics", "p2"),
  makePdf("p3a", "physics", "p3"),
  makePdf("p4a", "physics", "p4"),
  makePdf("p7a", "physics", "p7"),
  makePdf("p8a", "physics", "p8"),
  makePdf("c1a", "chemistry", "c1"),
  makePdf("c2a", "chemistry", "c2"),
];

function getAuthorized({
  subjectUnits = physicsUnits,
  startingUnit,
  completedPdfIds = new Set(),
  approvedAccessUnitIds = new Set(),
  availablePdfs = questionPdfs,
}) {
  return getAuthorizedUnitIds({
    units: subjectUnits,
    startingUnit,
    approvedAccessUnitIds,
    questionPdfs: availablePdfs,
    completedPdfIds,
  });
}

test("unlocks one sequential unit only after every published paper in the current unit is submitted", () => {
  const startingUnit = physicsUnits[0];
  const initial = getAuthorized({ startingUnit });
  assert.deepEqual([...initial], ["p1"]);

  const onePaperComplete = getAuthorized({
    startingUnit,
    completedPdfIds: new Set(["p1a"]),
  });
  assert.deepEqual([...onePaperComplete], ["p1"]);

  const firstUnitComplete = getAuthorized({
    startingUnit,
    completedPdfIds: new Set(["p1a", "p1b"]),
  });
  assert.deepEqual([...firstUnitComplete], ["p1", "p2"]);

  const secondUnitIncomplete = getAuthorized({
    startingUnit,
    completedPdfIds: new Set(["p1a", "p1b", "p2a"]),
  });
  assert.deepEqual([...secondUnitIncomplete], ["p1", "p2", "p3"]);
});

test("starting at a later unit does not authorize earlier units and advances from that start", () => {
  const startingUnit = physicsUnits[2];
  const initial = getAuthorized({ startingUnit });
  assert.deepEqual([...initial], ["p3"]);

  const completedStart = getAuthorized({
    startingUnit,
    completedPdfIds: new Set(["p3a"]),
  });
  assert.deepEqual([...completedStart], ["p3", "p4"]);
});

test("chemistry progression is independent from physics progression", () => {
  const authorized = getAuthorized({
    subjectUnits: chemistryUnits,
    startingUnit: chemistryUnits[0],
    completedPdfIds: new Set(["c1a"]),
  });

  assert.deepEqual([...authorized], ["c1", "c2"]);
});

test("starting at Unit 07 does not authorize earlier units", () => {
  const authorized = getAuthorized({
    startingUnit: physicsUnits.find((unit) => unit.unit_number === 7),
  });
  assert.deepEqual([...authorized], ["p7"]);
});

test("a unit without published question content blocks automatic progression beyond it", () => {
  const availablePdfs = questionPdfs.filter((pdf) => pdf.unit_id !== "p2");
  const authorized = getAuthorized({
    startingUnit: physicsUnits[0],
    completedPdfIds: new Set(["p1a", "p1b"]),
    availablePdfs,
  });

  assert.deepEqual([...authorized], ["p1"]);
});

test("approved access adds only a unit in the same subject without changing normal progression", () => {
  const startUnit = physicsUnits[0];
  const completedPdfIds = new Set(["p1a", "p1b"]);
  const normal = getSequentiallyAuthorizedUnitIds({
    units,
    startingUnit: startUnit,
    questionPdfs,
    completedPdfIds,
  });
  const authorized = getAuthorized({
    subjectUnits: units,
    startingUnit: startUnit,
    completedPdfIds,
    approvedAccessUnitIds: new Set(["p4", "c2"]),
  });

  assert.deepEqual([...normal], ["p1", "p2"]);
  assert.deepEqual([...authorized], ["p1", "p2", "p4"]);
});

test("unit state keeps content, authorization, and request status distinct", () => {
  assert.equal(
    resolveUnitAccessState({
      contentAvailable: false,
      isAuthorized: false,
      hasApprovedAccess: false,
      latestRequestStatus: null,
    }),
    "no_content"
  );
  assert.equal(
    resolveUnitAccessState({
      contentAvailable: true,
      isAuthorized: false,
      hasApprovedAccess: false,
      latestRequestStatus: null,
    }),
    "request_access"
  );
  assert.equal(
    resolveUnitAccessState({
      contentAvailable: true,
      isAuthorized: false,
      hasApprovedAccess: false,
      latestRequestStatus: "pending",
    }),
    "pending"
  );
  assert.equal(
    resolveUnitAccessState({
      contentAvailable: true,
      isAuthorized: true,
      hasApprovedAccess: false,
      latestRequestStatus: "rejected",
    }),
    "accessible"
  );
  assert.equal(
    resolveUnitAccessState({
      contentAvailable: true,
      isAuthorized: false,
      hasApprovedAccess: true,
      latestRequestStatus: "approved",
    }),
    "accessible"
  );
  assert.equal(
    resolveUnitAccessState({
      contentAvailable: true,
      isAuthorized: false,
      hasApprovedAccess: false,
      latestRequestStatus: "rejected",
    }),
    "request_access"
  );
});
