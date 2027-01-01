import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const Module = require("node:module");
const typescript = require("typescript");
const root = resolve(dirname(new URL(import.meta.url).pathname), "..");

function loadTypeScriptModule(relativePath, mocks = {}) {
  const filename = resolve(root, relativePath);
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
    Object.hasOwn(mocks, specifier)
      ? mocks[specifier]
      : originalRequire(specifier);
  loaded._compile(outputText, filename);
  return loaded.exports;
}

const progression = loadTypeScriptModule("src/lib/daily-progression.ts", {
  "@/lib/sl-time": {},
});
const { canStudentAccessAnswerPdf } = loadTypeScriptModule(
  "src/lib/pdf-access.ts",
  { "@/lib/daily-progression": progression }
);

function makePdf({
  id,
  title,
  subjectId = "physics",
  unitId = "unit-2",
  pdfType = "question",
  setOrder = null,
  status = "published",
} = {}) {
  return {
    id,
    title,
    subject_id: subjectId,
    unit_id: unitId,
    pdf_type: pdfType,
    set_order: setOrder,
    status,
    scheduled_publish_at: null,
  };
}

function makeAdminClient(submissions = [], grants = []) {
  const filtersByTable = new Map();
  return {
    filtersByTable,
    from(table) {
      assert.ok(
        table === "student_submissions" ||
          table === "additional_practice_access"
      );
      const filters = [];
      filtersByTable.set(table, filters);
      const sourceRows =
        table === "student_submissions" ? submissions : grants;
      const query = {
        select() {
          return this;
        },
        eq(column, value) {
          filters.push(["eq", column, value]);
          return this;
        },
        is(column, value) {
          filters.push(["is", column, value]);
          return this;
        },
        or(value) {
          filters.push(["or", value]);
          return this;
        },
        order(column, options) {
          filters.push(["order", column, options]);
          return this;
        },
        limit(count) {
          filters.push(["limit", count]);
          return this;
        },
        then(resolve, reject) {
          const rows =
            table === "student_submissions"
              ? sourceRows
              : sourceRows.filter((grant) =>
                  filters.every(
                    ([operator, column, value]) =>
                      operator !== "eq" || grant[column] === value
                  )
                );
          return Promise.resolve({ data: rows, error: null }).then(resolve, reject);
        },
      };
      return query;
    },
  };
}

test("parses supported Daily Ques, Question, Answers, Answer, and Q titles", () => {
  for (const [title, number] of [
    ["Daily Ques 01", 1],
    ["Daily Ques 1", 1],
    ["Daily Question 01", 1],
    ["Daily Answers 01", 1],
    ["Daily Answer 1", 1],
    ["Daily Q 01", 1],
    ["Question 03", 3],
  ]) {
    assert.equal(progression.parseQuestionNumber(title), number, title);
  }
});

test("matches matching Physics and Chemistry question-answer titles", () => {
  for (const subjectId of ["physics", "chemistry"]) {
    for (const [questionTitle, answerTitle] of [
      ["Daily Ques 01", "Daily Answers 01"],
      ["Daily Ques 02", "Daily Answers 02"],
      ["Daily Question 03", "Daily Answer 03"],
      ["Daily Q 01", "Daily Answer 1"],
    ]) {
      const question = makePdf({
        id: `${subjectId}-${questionTitle}`,
        title: questionTitle,
        subjectId,
      });
      const answer = makePdf({
        id: `${subjectId}-${answerTitle}`,
        title: answerTitle,
        subjectId,
        pdfType: "answer",
      });

      assert.equal(
        progression.findAnswerForQuestion(question, [answer])?.id,
        answer.id
      );
    }
  }
});

test("does not pair different numbers, subjects, or units", () => {
  const question = makePdf({ id: "question-1", title: "Daily Ques 01" });
  const answer = makePdf({
    id: "answer-2",
    title: "Daily Answers 02",
    pdfType: "answer",
  });

  assert.equal(progression.findAnswerForQuestion(question, [answer]), null);
  assert.equal(
    progression.findAnswerForQuestion(question, [
      { ...answer, subject_id: "chemistry" },
    ]),
    null
  );
  assert.equal(
    progression.findAnswerForQuestion(question, [
      { ...answer, title: "Daily Answers 01", unit_id: "unit-3" },
    ]),
    null
  );
});

test("uses set_order when both values exist and rejects conflicting orders", () => {
  const question = makePdf({
    id: "question-4",
    title: "Question Four",
    setOrder: 4,
  });
  const answer = makePdf({
    id: "answer-4",
    title: "Answer Four",
    pdfType: "answer",
    setOrder: 4,
  });
  assert.equal(progression.findAnswerForQuestion(question, [answer])?.id, answer.id);
  assert.equal(
    progression.findAnswerForQuestion(question, [
      { ...answer, set_order: 5 },
    ]),
    null
  );

  const numberedQuestion = makePdf({
    id: "numbered-question-4",
    title: "Daily Ques 04",
    setOrder: 4,
  });
  assert.equal(
    progression.findAnswerForQuestion(numberedQuestion, [
      {
        ...answer,
        title: "Daily Answers 05",
      },
    ]),
    null
  );
});

test("distinguishes locked, preparing, and available answer states", () => {
  const answer = makePdf({
    id: "answer-1",
    title: "Daily Answers 01",
    pdfType: "answer",
  });
  const submission = { answers_unlock_at: "2026-12-27T02:30:00.000Z" };

  assert.equal(
    progression.getAnswerStatus(
      answer,
      submission,
      new Date("2026-12-27T02:29:59.999Z")
    ),
    "locked"
  );
  assert.equal(
    progression.getAnswerStatus(
      null,
      submission,
      new Date("2026-12-27T02:30:00.000Z")
    ),
    "preparing"
  );
  assert.equal(
    progression.getAnswerStatus(
      answer,
      submission,
      new Date("2026-12-27T02:30:00.000Z")
    ),
    "available"
  );
  assert.equal(
    progression.getAnswerStatus(
      { ...answer, status: "draft" },
      submission,
      new Date("2026-12-27T02:30:00.000Z")
    ),
    "preparing"
  );
});

test("answer access requires the exact published pair and the student's unlocked submission", async () => {
  const question = makePdf({ id: "question-1", title: "Daily Ques 01" });
  const answer = makePdf({
    id: "answer-1",
    title: "Daily Answers 01",
    pdfType: "answer",
  });
  const admin = makeAdminClient([
    { answers_unlock_at: "2026-12-27T02:30:00.000Z" },
  ]);

  const access = await canStudentAccessAnswerPdf(
    admin,
    "student-1",
    answer,
    question,
    new Date("2026-12-29T00:00:00.000Z")
  );

  assert.equal(access.allowed, true);
  const filters = admin.filtersByTable.get("student_submissions");
  assert.ok(
    filters.some(
      ([operator, column, value]) =>
        operator === "eq" && column === "student_id" && value === "student-1"
    )
  );
  assert.ok(
    filters.some(
      ([operator, column, value]) =>
        operator === "eq" && column === "pdf_id" && value === "question-1"
    )
  );
  assert.ok(
    filters.some(
      ([operator, column, value]) =>
        operator === "eq" && column === "subject_id" && value === "physics"
    )
  );
  assert.ok(
    filters.some(
      ([operator, column, value]) =>
        operator === "eq" && column === "unit_id" && value === "unit-2"
    )
  );
});

test("admin-approved unit access unlocks matching answers without a submission", async () => {
  const question = makePdf({ id: "question-1", title: "Daily Ques 01" });
  const answer = makePdf({
    id: "answer-1",
    title: "Daily Answers 01",
    pdfType: "answer",
  });
  const admin = makeAdminClient([], [
    { student_id: "student-1", subject_id: "physics", unit_id: "unit-2" },
  ]);

  const access = await canStudentAccessAnswerPdf(
    admin,
    "student-1",
    answer,
    question,
    new Date("2026-12-27T00:00:00.000Z")
  );

  assert.deepEqual(access, {
    allowed: true,
    reason: "approved_additional_practice_access",
  });
  const filters = admin.filtersByTable.get("additional_practice_access");
  assert.ok(
    filters.some(
      ([operator, column, value]) =>
        operator === "eq" && column === "student_id" && value === "student-1"
    )
  );
  assert.ok(
    filters.some(
      ([operator, column, value]) =>
        operator === "eq" && column === "subject_id" && value === "physics"
    )
  );
  assert.ok(
    filters.some(
      ([operator, column, value]) =>
        operator === "eq" && column === "unit_id" && value === "unit-2"
    )
  );
  assert.equal(admin.filtersByTable.has("student_submissions"), false);
});

test("an approved grant for another unit cannot unlock this answer", async () => {
  const question = makePdf({ id: "question-1", title: "Daily Ques 01" });
  const answer = makePdf({
    id: "answer-1",
    title: "Daily Answers 01",
    pdfType: "answer",
  });
  const admin = makeAdminClient([], [
    { student_id: "student-1", subject_id: "physics", unit_id: "unit-3" },
  ]);

  const access = await canStudentAccessAnswerPdf(
    admin,
    "student-1",
    answer,
    question,
    new Date("2026-12-27T00:00:00.000Z")
  );

  assert.equal(access.allowed, false);
  assert.equal(admin.filtersByTable.has("student_submissions"), true);
});

test("answer access rejects unrelated, unpublished, and not-yet-unlocked answers", async () => {
  const question = makePdf({ id: "question-1", title: "Daily Ques 01" });
  const answer = makePdf({
    id: "answer-1",
    title: "Daily Answers 01",
    pdfType: "answer",
  });
  const futureAdmin = makeAdminClient([
    { answers_unlock_at: "2026-12-27T02:30:00.000Z" },
  ]);

  const futureAccess = await canStudentAccessAnswerPdf(
    futureAdmin,
    "student-1",
    answer,
    question,
    new Date("2026-12-27T02:29:59.999Z")
  );
  assert.equal(futureAccess.allowed, false);

  const wrongPairAccess = await canStudentAccessAnswerPdf(
    makeAdminClient([]),
    "student-1",
    { ...answer, title: "Daily Answers 02" },
    question,
    new Date("2026-12-29T00:00:00.000Z")
  );
  assert.equal(wrongPairAccess.allowed, false);

  const unpublishedAccess = await canStudentAccessAnswerPdf(
    makeAdminClient([]),
    "student-1",
    { ...answer, status: "draft" },
    question,
    new Date("2026-12-29T00:00:00.000Z")
  );
  assert.equal(unpublishedAccess.allowed, false);

  const unmatchedAccess = await canStudentAccessAnswerPdf(
    makeAdminClient([]),
    "student-1",
    answer,
    null,
    new Date("2026-12-29T00:00:00.000Z")
  );
  assert.equal(unmatchedAccess.allowed, false);
});
