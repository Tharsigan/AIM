/**
 * Live Google Drive → unit mapping repair.
 * Run: node scripts/repair-drive-units.mjs
 */
import { readFileSync } from "fs";
import { createClient } from "@supabase/supabase-js";
import { SignJWT, importPKCS8 } from "jose";

try {
  const env = readFileSync(".env", "utf8");
  for (const line of env.split("\n")) {
    const m = line.match(/^([^#=]+)=(.*)$/);
    if (!m) continue;
    const k = m[1].trim();
    let v = m[2].trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    v = v.replace(/\\n/g, "\n");
    if (!process.env[k]) process.env[k] = v;
  }
} catch {}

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
    if (preferredSubjectId) {
      const inSubj = fuzzy.filter((u) => u.subject_id === preferredSubjectId);
      if (inSubj.length === 1) return inSubj[0];
    }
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

function detectPdfType(fileName) {
  return /\b(ans|answer|answers|marking|scheme|key|solutions?)\b/i.test(
    fileName
  )
    ? "answer"
    : "question";
}

function detectFolderPdfType(name) {
  const lower = name.toLowerCase();
  if (/\b(ans|answer|answers|marking|scheme|key|solutions?)\b/.test(lower))
    return "answer";
  if (/\b(ques|question|questions|paper|papers|mcq)\b/.test(lower))
    return "question";
  return null;
}

function parseDriveSetOrder(fileName) {
  const base = fileName.replace(/\.pdf$/i, "").trim();
  const patterns = [
    /(?:daily\s*)?(?:question|ques|answer|answers|ans|q|a|paper)\s*0*(\d+)/i,
    /^0*(\d+)\s*[-–.]/,
    /^0*(\d+)$/,
  ];
  for (const re of patterns) {
    const m = base.match(re);
    if (m) return Number(m[1]);
  }
  return null;
}

async function getToken() {
  const email = process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL?.trim();
  const rawKey = process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim();
  const key = await importPKCS8(rawKey.replace(/\\n/g, "\n"), "RS256");
  const assertion = await new SignJWT({
    scope: "https://www.googleapis.com/auth/drive.readonly",
  })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(email)
    .setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt()
    .setExpirationTime("55m")
    .sign(key);
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  if (!tokenRes.ok) throw new Error(await tokenRes.text());
  return (await tokenRes.json()).access_token;
}

async function listChildren(folderId, token) {
  const files = [];
  let pageToken;
  do {
    const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
    const params = new URLSearchParams({
      fields: "nextPageToken,files(id,name,mimeType)",
      pageSize: "200",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
    });
    if (pageToken) params.set("pageToken", pageToken);
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${q}&${params}`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    files.push(...(data.files || []));
    pageToken = data.nextPageToken;
  } while (pageToken);
  return files;
}

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } }
);

const [{ data: subjects }, { data: units }, { data: existing }] =
  await Promise.all([
    admin.from("subjects").select("*"),
    admin.from("units").select("*").order("unit_number"),
    admin
      .from("pdf_resources")
      .select("id, drive_file_id, unit_id, subject_id, pdf_type, title")
      .not("drive_file_id", "is", null),
  ]);

const existingByDrive = new Map(
  (existing || []).map((r) => [r.drive_file_id, r])
);
const token = await getToken();
const root = process.env.GOOGLE_DRIVE_FOLDER_ID.trim();
const FOLDER = "application/vnd.google-apps.folder";
const queued = [];
const errors = [];

async function walk(folderId, ctx, depth = 0) {
  if (depth > 6) return;
  const kids = await listChildren(folderId, token);
  for (const item of kids) {
    const path = `${ctx.path}/${item.name}`;
    if (item.mimeType === "application/pdf" || item.name.toLowerCase().endsWith(".pdf")) {
      if (!ctx.subjectId) {
        errors.push(`No subject for ${path}`);
        continue;
      }
      queued.push({
        file: item,
        unit: ctx.unit,
        subjectId: ctx.unit?.subject_id || ctx.subjectId,
        pdfType:
          ctx.pdfType === "answer" || detectPdfType(item.name) === "answer"
            ? "answer"
            : "question",
        path: ctx.path,
      });
      continue;
    }
    if (item.mimeType !== FOLDER) continue;
    const matchedSubj = matchSubjectByFolderName(item.name, subjects || []);
    const nextSubjectId = matchedSubj?.id || ctx.subjectId;
    const matchedUnit = matchUnitByFolderName(
      item.name,
      units || [],
      nextSubjectId
    );
    await walk(
      item.id,
      {
        subjectId: matchedUnit?.subject_id || nextSubjectId,
        unit: matchedUnit || ctx.unit,
        pdfType: detectFolderPdfType(item.name) ?? ctx.pdfType,
        path,
      },
      depth + 1
    );
  }
}

await walk(root, { subjectId: null, unit: null, pdfType: null, path: "" });

let repaired = 0;
let alreadyOk = 0;
let inserted = 0;

// Bulk-clear set_order on all Drive PDFs so unit moves cannot collide
const driveIds = (existing || []).map((r) => r.id);
if (driveIds.length) {
  await admin
    .from("pdf_resources")
    .update({ set_order: null, updated_at: new Date().toISOString() })
    .in("id", driveIds);
  console.log(`Cleared set_order on ${driveIds.length} Drive PDFs`);
}

for (const entry of queued) {
  const row = existingByDrive.get(entry.file.id);
  if (!row) {
    if (!entry.unit) {
      errors.push(`No unit for new ${entry.file.name} at ${entry.path}`);
      continue;
    }
    try {
      const dlRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(entry.file.id)}?alt=media&supportsAllDrives=true`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!dlRes.ok) {
        errors.push(`Download failed ${entry.file.name}: ${dlRes.status}`);
        continue;
      }
      const buffer = Buffer.from(await dlRes.arrayBuffer());
      const safeName = entry.file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `${entry.subjectId}/${Date.now()}_drive_${safeName}`;
      const { error: uploadErr } = await admin.storage
        .from("pdf-resources")
        .upload(storagePath, buffer, {
          contentType: "application/pdf",
          upsert: false,
        });
      if (uploadErr) {
        errors.push(`Storage ${entry.file.name}: ${uploadErr.message}`);
        continue;
      }
      const setOrder = parseDriveSetOrder(entry.file.name);
      const title = entry.file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim();
      const { data: ins, error: insErr } = await admin
        .from("pdf_resources")
        .insert({
          title,
          description: `Synced from Drive (${entry.path})`,
          subject_id: entry.subjectId,
          unit_id: entry.unit.id,
          pdf_type: entry.pdfType,
          drive_file_id: entry.file.id,
          storage_path: storagePath,
          public_url: "",
          file_size: buffer.length,
          status: "awaiting_review",
          is_structured_set: setOrder != null && entry.pdfType === "question",
          set_order: setOrder,
          total_questions: 10,
        })
        .select("id")
        .single();
      if (insErr) {
        errors.push(`Insert ${entry.file.name}: ${insErr.message}`);
        continue;
      }
      existingByDrive.set(entry.file.id, {
        id: ins.id,
        drive_file_id: entry.file.id,
        unit_id: entry.unit.id,
        subject_id: entry.subjectId,
        pdf_type: entry.pdfType,
        title,
      });
      inserted += 1;
    } catch (e) {
      errors.push(`Insert ${entry.file.name}: ${e.message || e}`);
    }
    continue;
  }
  const correctUnitId = entry.unit?.id || null;
  if (
    row.unit_id === correctUnitId &&
    row.subject_id === entry.subjectId &&
    (row.pdf_type || "question") === entry.pdfType
  ) {
    alreadyOk += 1;
    continue;
  }
  if (!correctUnitId) {
    errors.push(`No unit for existing ${entry.file.name} at ${entry.path}`);
    continue;
  }
  const setOrder = parseDriveSetOrder(entry.file.name);
  // Clear sequence first to avoid unique (subject,unit,set_order) conflicts
  await admin
    .from("pdf_resources")
    .update({ set_order: null, updated_at: new Date().toISOString() })
    .eq("id", row.id);

  let { error } = await admin
    .from("pdf_resources")
    .update({
      unit_id: correctUnitId,
      subject_id: entry.subjectId,
      pdf_type: entry.pdfType,
      description: `Synced from Drive (${entry.path})`,
      is_structured_set: setOrder != null && entry.pdfType === "question",
      set_order: setOrder,
      updated_at: new Date().toISOString(),
    })
    .eq("id", row.id);

  if (error) {
    const retry = await admin
      .from("pdf_resources")
      .update({
        unit_id: correctUnitId,
        subject_id: entry.subjectId,
        pdf_type: entry.pdfType,
        description: `Synced from Drive (${entry.path})`,
        set_order: null,
        is_structured_set: false,
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.id);
    error = retry.error;
  }
  if (error) {
    errors.push(`${entry.file.name}: ${error.message}`);
    continue;
  }
  await admin
    .from("extracted_questions")
    .update({
      unit_id: correctUnitId,
      subject_id: entry.subjectId,
      updated_at: new Date().toISOString(),
    })
    .eq("pdf_id", row.id);
  repaired += 1;
}

// Verify
const { data: after } = await admin
  .from("pdf_resources")
  .select("pdf_type, subject:subjects(slug), unit:units(unit_number,title)")
  .not("drive_file_id", "is", null);

const summary = {};
for (const p of after || []) {
  const key = `${p.subject?.slug}|U${p.unit?.unit_number}|${p.unit?.title}|${p.pdf_type}`;
  summary[key] = (summary[key] || 0) + 1;
}

console.log(
  JSON.stringify(
    {
      discovered: queued.length,
      repaired,
      alreadyOk,
      inserted,
      errors: errors.slice(0, 10),
      mappingAfter: summary,
    },
    null,
    2
  )
);
