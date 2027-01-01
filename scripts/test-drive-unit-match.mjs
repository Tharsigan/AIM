/**
 * Unit matching tests for Google Drive folder → AIM unit mapping.
 * Run: node scripts/test-drive-unit-match.mjs
 */
import assert from "node:assert/strict";

function normalizeForCompare(value) {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\u0B80-\u0BFF]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseUnitFolderName(folderName) {
  const trimmed = folderName.trim();
  const withLabel = trimmed.match(/^unit\s*0*(\d+)\s*[-–—:.]?\s*(.*)$/i);
  if (withLabel) {
    return {
      number: Number(withLabel[1]),
      titlePart: normalizeForCompare(withLabel[2] || ""),
    };
  }
  return { number: null, titlePart: normalizeForCompare(trimmed) };
}

function matchUnitByFolderName(folderName, units, preferredSubjectId) {
  const pool = preferredSubjectId
    ? units.filter((u) => u.subject_id === preferredSubjectId)
    : units;
  if (pool.length === 0) return null;

  const { number, titlePart } = parseUnitFolderName(folderName);

  if (number != null && preferredSubjectId) {
    const byNum = pool.find((u) => u.unit_number === number);
    if (byNum) return byNum;
  }

  if (titlePart) {
    for (const u of pool) {
      if (normalizeForCompare(u.title) === titlePart) return u;
    }
  }

  if (number != null) {
    const byNum = pool.filter((u) => u.unit_number === number);
    if (byNum.length === 1) return byNum[0];
  }

  if (titlePart && titlePart.length >= 4) {
    const fuzzy = pool.filter((u) => {
      const t = normalizeForCompare(u.title);
      return (
        t.includes(titlePart) ||
        titlePart.includes(t) ||
        t.replace(/s\b/g, "") === titlePart.replace(/s\b/g, "")
      );
    });
    if (fuzzy.length === 1) return fuzzy[0];
  }

  return null;
}

function matchSubjectByFolderName(name, subjects) {
  const lower = name.toLowerCase().trim();
  const compact = lower.replace(/[^a-z]/g, "");
  for (const s of subjects) {
    const slug = s.slug.toLowerCase();
    const sname = s.name.toLowerCase();
    if (
      lower === slug ||
      lower === sname ||
      lower.includes(slug) ||
      lower.includes(sname) ||
      slug.includes(compact) ||
      sname.includes(compact)
    ) {
      return s;
    }
  }
  const aliases = {
    physics: ["phy", "phys", "physics"],
    chemistry: ["chem", "chemistry", "che"],
  };
  for (const s of subjects) {
    const keys = aliases[s.slug.toLowerCase()] || [];
    if (keys.some((a) => compact === a || compact.startsWith(a))) return s;
  }
  return undefined;
}

const subjects = [
  { id: "phys", slug: "physics", name: "Physics" },
  { id: "chem", slug: "chemistry", name: "Chemistry" },
];

const units = [
  { id: "p1", subject_id: "phys", unit_number: 1, title: "Measurement" },
  { id: "p2", subject_id: "phys", unit_number: 2, title: "Mechanics" },
  { id: "p3", subject_id: "phys", unit_number: 3, title: "Oscillations and Waves" },
  { id: "p4", subject_id: "phys", unit_number: 4, title: "Thermal Physics" },
  { id: "c1", subject_id: "chem", unit_number: 1, title: "Atomic Structure" },
  { id: "c2", subject_id: "chem", unit_number: 2, title: "Structure and Bonding" },
  { id: "c3", subject_id: "chem", unit_number: 3, title: "Chemical Calculations" },
];

assert.equal(matchSubjectByFolderName("Chem", subjects)?.slug, "chemistry");
assert.equal(matchSubjectByFolderName("Phy", subjects)?.slug, "physics");
assert.equal(matchSubjectByFolderName("Phy ", subjects)?.slug, "physics");
assert.equal(matchSubjectByFolderName("Physics", subjects)?.slug, "physics");

assert.equal(
  matchUnitByFolderName("Unit 01 - Atomic Structure", units, "chem")?.id,
  "c1"
);
assert.equal(
  matchUnitByFolderName("Unit 02 - Mechanics", units, "phys")?.id,
  "p2"
);
assert.equal(
  matchUnitByFolderName("Unit 03 - Oscillation and waves", units, "phys")?.id,
  "p3"
);
assert.equal(
  matchUnitByFolderName("Unit 01 - Atomic Structure", units, "chem")?.id,
  "c1"
);
// Must NOT map chem unit 01 to chemical calculations
assert.notEqual(
  matchUnitByFolderName("Unit 01 - Atomic Structure", units, "chem")?.id,
  "c3"
);
// Must NOT map physics unit 03 to thermal physics
assert.notEqual(
  matchUnitByFolderName("Unit 03 - Oscillation and waves", units, "phys")?.id,
  "p4"
);

console.log("Drive unit/subject matching tests passed.");
