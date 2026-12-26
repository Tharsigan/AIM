import { SignJWT, importPKCS8 } from "jose";
import { createAdminClient } from "@/lib/supabase/server";
import type { PdfType, Subject, Unit } from "@/types/database";

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
}

export interface DriveSyncResult {
  configured: boolean;
  syncedCount: number;
  skippedCount: number;
  repairedCount: number;
  errors: string[];
  syncedItems: {
    id: string;
    title: string;
    pdf_type: PdfType;
    unitTitle: string | null;
    subjectSlug?: string | null;
    repaired?: boolean;
  }[];
}

type DriveAuth = { accessToken: string | null; apiKey: string | null };

export function isGoogleDriveConfigured(): boolean {
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID?.trim();
  if (!folderId) return false;

  const hasServiceAccount = Boolean(
    process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL?.trim() &&
      process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim()
  );
  const hasApiKey = Boolean(
    process.env.GOOGLE_DRIVE_API_KEY?.trim() ||
      process.env.YOUTUBE_API_KEY?.trim()
  );

  return hasServiceAccount || hasApiKey;
}

async function getDriveAccessToken(): Promise<string | null> {
  const email = process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_EMAIL?.trim();
  const rawKey = process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_PRIVATE_KEY?.trim();
  if (!email || !rawKey) return null;

  const privateKeyPem = rawKey.replace(/\\n/g, "\n");
  const key = await importPKCS8(privateKeyPem, "RS256");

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

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Google OAuth token error: ${errText}`);
  }

  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  return tokenJson.access_token || null;
}

async function driveFetch(path: string, auth: DriveAuth): Promise<Response> {
  const separator = path.includes("?") ? "&" : "?";
  const url = auth.accessToken
    ? `https://www.googleapis.com/drive/v3/${path}`
    : `https://www.googleapis.com/drive/v3/${path}${separator}key=${encodeURIComponent(
        auth.apiKey || ""
      )}`;

  const headers: Record<string, string> = {};
  if (auth.accessToken) {
    headers.Authorization = `Bearer ${auth.accessToken}`;
  }

  return fetch(url, { headers, cache: "no-store" });
}

async function listFolderChildren(
  folderId: string,
  auth: DriveAuth
): Promise<DriveFile[]> {
  const files: DriveFile[] = [];
  let pageToken: string | undefined;

  do {
    const q = `'${folderId}' in parents and trashed = false`;
    const params = new URLSearchParams({
      q,
      fields: "nextPageToken,files(id,name,mimeType,size)",
      pageSize: "200",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
    });
    if (pageToken) params.set("pageToken", pageToken);

    const res = await driveFetch(`files?${params.toString()}`, auth);
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Google Drive API error (${res.status}): ${errBody}`);
    }

    const data = (await res.json()) as {
      files?: DriveFile[];
      nextPageToken?: string;
    };
    files.push(...(data.files || []));
    pageToken = data.nextPageToken;
  } while (pageToken);

  return files;
}

function normalizeForCompare(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\u0B80-\u0BFF]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** "Unit 01 - Atomic Structure" → { number: 1, titlePart: "atomic structure" } */
function parseUnitFolderName(folderName: string): {
  number: number | null;
  titlePart: string;
} {
  const trimmed = folderName.trim();
  const withLabel = trimmed.match(
    /^unit\s*0*(\d+)\s*[-–—:.]?\s*(.*)$/i
  );
  if (withLabel) {
    return {
      number: Number(withLabel[1]),
      titlePart: normalizeForCompare(withLabel[2] || ""),
    };
  }
  const bareNum = trimmed.match(/^0*(\d+)\s*[-–—:.]?\s*(.*)$/);
  if (bareNum && bareNum[1].length <= 2) {
    return {
      number: Number(bareNum[1]),
      titlePart: normalizeForCompare(bareNum[2] || ""),
    };
  }
  return { number: null, titlePart: normalizeForCompare(trimmed) };
}

/**
 * Match a Drive folder name to a DB unit.
 * Priority: unit number within subject → exact title → unique fuzzy title.
 * Never uses AI. Never crosses subjects when subject is known.
 */
export function matchUnitByFolderName(
  folderName: string,
  units: Unit[],
  preferredSubjectId?: string | null
): Unit | null {
  const pool = preferredSubjectId
    ? units.filter((u) => u.subject_id === preferredSubjectId)
    : units;
  if (pool.length === 0) return null;

  const { number, titlePart } = parseUnitFolderName(folderName);

  // 1. Unit number within subject (authoritative for "Unit 01 - …")
  if (number != null && preferredSubjectId) {
    const byNum = pool.find((u) => u.unit_number === number);
    if (byNum) return byNum;
  }

  // 2. Exact normalized title (full folder or title part after "Unit N -")
  if (titlePart) {
    for (const u of pool) {
      if (normalizeForCompare(u.title) === titlePart) return u;
    }
  }

  // 3. Unit number even without subject (only if unique across pool)
  if (number != null) {
    const byNum = pool.filter((u) => u.unit_number === number);
    if (byNum.length === 1) return byNum[0];
    // Prefer preferred subject if multiple subjects share numbers
    if (preferredSubjectId) {
      const inSubj = byNum.find((u) => u.subject_id === preferredSubjectId);
      if (inSubj) return inSubj;
    }
  }

  // 4. Unique fuzzy containment on title part (singular/plural etc.)
  if (titlePart && titlePart.length >= 4) {
    const fuzzy = pool.filter((u) => {
      const t = normalizeForCompare(u.title);
      return (
        t.includes(titlePart) ||
        titlePart.includes(t) ||
        // oscillation ↔ oscillations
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

/**
 * Match subject folders: Physics, Chemistry, Phy, Chem, Phys, etc.
 */
export function matchSubjectByFolderName(
  name: string,
  subjects: Subject[]
): Subject | undefined {
  const lower = name.toLowerCase().trim();
  const compact = lower.replace(/[^a-z]/g, "");

  // Direct / contains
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

  // Abbreviations used in this Drive: Phy, Phys, Chem
  const aliases: Record<string, string[]> = {
    physics: ["phy", "phys", "physics"],
    chemistry: ["chem", "chemistry", "che"],
  };
  for (const s of subjects) {
    const keys = aliases[s.slug.toLowerCase()] || [];
    if (keys.some((a) => compact === a || compact.startsWith(a))) {
      return s;
    }
  }

  return undefined;
}

function detectPdfType(fileName: string): PdfType {
  const lower = fileName.toLowerCase();
  if (
    /\b(ans|answer|answers|marking|scheme|key|solutions?)\b/.test(lower)
  ) {
    return "answer";
  }
  return "question";
}

function detectFolderPdfType(name: string): PdfType | null {
  const lower = name.toLowerCase();
  if (/\b(ans|answer|answers|marking|scheme|key|solutions?)\b/.test(lower)) {
    return "answer";
  }
  if (/\b(ques|question|questions|paper|papers|mcq)\b/.test(lower)) {
    return "question";
  }
  return null;
}

function cleanPdfTitle(fileName: string): string {
  return fileName.replace(/\.pdf$/i, "").replace(/[_]+/g, " ").trim();
}

/** Extract sequence number from "Daily Ques 16.pdf" / "Daily Answers 03.pdf". */
export function parseDriveSetOrder(fileName: string): number | null {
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

interface QueuedDrivePdf {
  file: DriveFile;
  unit: Unit | null;
  subjectId: string;
  pdfType: PdfType;
  folderPath: string;
}

async function discoverDrivePdfs(
  rootFolderId: string,
  auth: DriveAuth,
  subjectList: Subject[],
  unitList: Unit[]
): Promise<{ queued: QueuedDrivePdf[]; errors: string[] }> {
  const queued: QueuedDrivePdf[] = [];
  const errors: string[] = [];
  const FOLDER_MIME = "application/vnd.google-apps.folder";
  const PDF_MIME = "application/pdf";

  async function walkFolder(
    folderId: string,
    ctx: {
      subjectId: string | null;
      unit: Unit | null;
      pdfType: PdfType | null;
      path: string;
    },
    depth = 0
  ): Promise<void> {
    if (depth > 6) return;
    let children: DriveFile[];
    try {
      children = await listFolderChildren(folderId, auth);
    } catch (err) {
      errors.push(
        `Failed listing "${ctx.path || "ROOT"}": ${
          err instanceof Error ? err.message : "Unknown error"
        }`
      );
      return;
    }

    for (const item of children) {
      const itemPath = `${ctx.path}/${item.name}`.replace(/\/+/g, "/");

      if (
        item.mimeType === PDF_MIME ||
        item.name.toLowerCase().endsWith(".pdf")
      ) {
        const fileType = detectPdfType(item.name);
        const resolvedType: PdfType =
          ctx.pdfType === "answer" || fileType === "answer"
            ? "answer"
            : "question";

        if (!ctx.subjectId) {
          errors.push(
            `Skipped "${itemPath}" — could not resolve subject from folder path.`
          );
          continue;
        }

        queued.push({
          file: item,
          unit: ctx.unit,
          subjectId: ctx.unit?.subject_id || ctx.subjectId,
          pdfType: resolvedType,
          folderPath: ctx.path,
        });
        continue;
      }

      if (item.mimeType !== FOLDER_MIME) continue;

      const folderType = detectFolderPdfType(item.name);
      const matchedSubj = matchSubjectByFolderName(item.name, subjectList);
      const nextSubjectId = matchedSubj?.id || ctx.subjectId;

      // CRITICAL: prefer unit match from THIS folder over inherited parent unit.
      // Previously `ctx.unit || match` caused wrong sticky units across the tree.
      const matchedUnit = matchUnitByFolderName(
        item.name,
        unitList,
        nextSubjectId
      );
      const nextUnit = matchedUnit || ctx.unit;

      await walkFolder(
        item.id,
        {
          subjectId: nextUnit?.subject_id || nextSubjectId,
          unit: nextUnit,
          pdfType: folderType ?? ctx.pdfType,
          path: itemPath,
        },
        depth + 1
      );
    }
  }

  await walkFolder(rootFolderId, {
    subjectId: null,
    unit: null,
    pdfType: null,
    path: "",
  });

  return { queued, errors };
}

export async function syncGoogleDriveFolderToSupabase(
  uploadedByUserId?: string
): Promise<DriveSyncResult> {
  const rootFolderId = process.env.GOOGLE_DRIVE_FOLDER_ID?.trim();
  if (!rootFolderId || !isGoogleDriveConfigured()) {
    return {
      configured: false,
      syncedCount: 0,
      skippedCount: 0,
      repairedCount: 0,
      errors: [
        "Google Drive sync is not configured. Set GOOGLE_DRIVE_FOLDER_ID and GOOGLE_DRIVE_SERVICE_ACCOUNT_* or GOOGLE_DRIVE_API_KEY in .env.",
      ],
      syncedItems: [],
    };
  }

  const accessToken = await getDriveAccessToken();
  const apiKey =
    process.env.GOOGLE_DRIVE_API_KEY?.trim() ||
    process.env.YOUTUBE_API_KEY?.trim() ||
    null;
  const auth = { accessToken, apiKey };

  const admin = createAdminClient();
  const [{ data: subjects }, { data: units }, { data: existingDriveRows }] =
    await Promise.all([
      admin.from("subjects").select("*"),
      admin.from("units").select("*").order("unit_number"),
      admin
        .from("pdf_resources")
        .select("id, drive_file_id, unit_id, subject_id, pdf_type, title, status")
        .not("drive_file_id", "is", null),
    ]);

  const subjectList = (subjects || []) as Subject[];
  const unitList = (units || []) as Unit[];
  const subjectById = new Map(subjectList.map((s) => [s.id, s]));

  const existingByDriveId = new Map(
    (existingDriveRows || [])
      .filter((r) => r.drive_file_id)
      .map((r) => [r.drive_file_id as string, r])
  );

  const { queued, errors } = await discoverDrivePdfs(
    rootFolderId,
    auth,
    subjectList,
    unitList
  );

  let syncedCount = 0;
  let skippedCount = 0;
  let repairedCount = 0;
  const syncedItems: DriveSyncResult["syncedItems"] = [];

  // Bulk-clear set_order before repairs so unit moves cannot collide
  // on unique index (subject_id, unit_id, set_order).
  const needsAnyRepair = queued.some((entry) => {
    const existing = existingByDriveId.get(entry.file.id);
    if (!existing) return false;
    return (
      existing.unit_id !== (entry.unit?.id || null) ||
      existing.subject_id !== entry.subjectId ||
      (existing.pdf_type || "question") !== entry.pdfType
    );
  });
  if (needsAnyRepair && existingDriveRows?.length) {
    await admin
      .from("pdf_resources")
      .update({ set_order: null, updated_at: new Date().toISOString() })
      .in(
        "id",
        existingDriveRows.map((r) => r.id)
      );
  }

  for (const entry of queued) {
    const existing = existingByDriveId.get(entry.file.id);

    // Already synced — repair unit/subject mapping if wrong
    if (existing) {
      skippedCount += 1;
      const correctUnitId = entry.unit?.id || null;
      const correctSubjectId = entry.subjectId;
      const needsRepair =
        existing.unit_id !== correctUnitId ||
        existing.subject_id !== correctSubjectId ||
        (existing.pdf_type || "question") !== entry.pdfType;

      if (needsRepair && correctUnitId) {
        const setOrder = parseDriveSetOrder(entry.file.name);

        const { error: updErr } = await admin
          .from("pdf_resources")
          .update({
            unit_id: correctUnitId,
            subject_id: correctSubjectId,
            pdf_type: entry.pdfType,
            description: entry.unit
              ? `Synced from Drive (${entry.folderPath || entry.unit.title})`
              : existing.title,
            is_structured_set:
              setOrder != null && entry.pdfType === "question",
            set_order: setOrder,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existing.id);

        if (!updErr) {
          // Keep extracted questions on the same unit as their source PDF
          await admin
            .from("extracted_questions")
            .update({
              unit_id: correctUnitId,
              subject_id: correctSubjectId,
              updated_at: new Date().toISOString(),
            })
            .eq("pdf_id", existing.id);

          repairedCount += 1;
          syncedItems.push({
            id: existing.id,
            title: existing.title,
            pdf_type: entry.pdfType,
            unitTitle: entry.unit?.title || null,
            subjectSlug: subjectById.get(correctSubjectId)?.slug || null,
            repaired: true,
          });
        } else {
          // If set_order still conflicts, keep correct unit without sequence
          const { error: fallbackErr } = await admin
            .from("pdf_resources")
            .update({
              unit_id: correctUnitId,
              subject_id: correctSubjectId,
              pdf_type: entry.pdfType,
              description: entry.unit
                ? `Synced from Drive (${entry.folderPath || entry.unit.title})`
                : existing.title,
              set_order: null,
              is_structured_set: false,
              updated_at: new Date().toISOString(),
            })
            .eq("id", existing.id);

          if (!fallbackErr) {
            repairedCount += 1;
            syncedItems.push({
              id: existing.id,
              title: existing.title,
              pdf_type: entry.pdfType,
              unitTitle: entry.unit?.title || null,
              subjectSlug: subjectById.get(correctSubjectId)?.slug || null,
              repaired: true,
            });
          } else {
            errors.push(
              `Failed repairing unit for "${entry.file.name}": ${fallbackErr.message}`
            );
          }
        }
      }
      continue;
    }

    // New file — download + insert
    try {
      if (!entry.unit) {
        errors.push(
          `Skipped new file "${entry.folderPath}/${entry.file.name}" — unit folder could not be matched.`
        );
        continue;
      }

      const dlRes = await driveFetch(
        `files/${encodeURIComponent(entry.file.id)}?alt=media&supportsAllDrives=true`,
        auth
      );
      if (!dlRes.ok) {
        errors.push(
          `Failed to download "${entry.file.name}" (${dlRes.status}).`
        );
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
        errors.push(
          `Storage upload failed for "${entry.file.name}": ${uploadErr.message}`
        );
        continue;
      }

      const title = cleanPdfTitle(entry.file.name);
      const setOrder = parseDriveSetOrder(entry.file.name);
      const { data: inserted, error: insErr } = await admin
        .from("pdf_resources")
        .insert({
          title,
          description: `Synced from Drive (${entry.folderPath})`,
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
          uploaded_by: uploadedByUserId || null,
        })
        .select("id, title, pdf_type")
        .single();

      if (insErr) {
        errors.push(
          `Database insert failed for "${entry.file.name}": ${insErr.message}`
        );
        continue;
      }

      existingByDriveId.set(entry.file.id, {
        id: inserted.id,
        drive_file_id: entry.file.id,
        unit_id: entry.unit.id,
        subject_id: entry.subjectId,
        pdf_type: entry.pdfType,
        title: inserted.title,
        status: "awaiting_review",
      });

      syncedCount += 1;
      syncedItems.push({
        id: inserted.id,
        title: inserted.title,
        pdf_type: inserted.pdf_type as PdfType,
        unitTitle: entry.unit.title,
        subjectSlug: subjectById.get(entry.subjectId)?.slug || null,
      });
    } catch (err) {
      errors.push(
        `Error syncing "${entry.file.name}": ${
          err instanceof Error ? err.message : "Unknown error"
        }`
      );
    }
  }

  return {
    configured: true,
    syncedCount,
    skippedCount,
    repairedCount,
    errors,
    syncedItems,
  };
}
