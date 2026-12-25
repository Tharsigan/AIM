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
  errors: string[];
  syncedItems: {
    id: string;
    title: string;
    pdf_type: PdfType;
    unitTitle: string | null;
  }[];
}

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

async function driveFetch(
  path: string,
  auth: { accessToken: string | null; apiKey: string | null }
): Promise<Response> {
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
  auth: { accessToken: string | null; apiKey: string | null }
): Promise<DriveFile[]> {
  const q = `'${folderId}' in parents and trashed = false`;
  const params = new URLSearchParams({
    q,
    fields: "files(id,name,mimeType,size)",
    pageSize: "200",
    supportsAllDrives: "true",
    includeItemsFromAllDrives: "true",
  });

  const res = await driveFetch(`files?${params.toString()}`, auth);
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`Google Drive API error (${res.status}): ${errBody}`);
  }

  const data = (await res.json()) as { files?: DriveFile[] };
  return data.files || [];
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/^unit\s*\d+\s*[:\-–.]?\s*/i, "")
    .replace(/^\d+\s*[:\-–.]\s*/, "")
    .replace(/[^a-z0-9\u0B80-\u0BFF]+/g, " ")
    .trim();
}

function matchUnitByFolderName(
  folderName: string,
  units: Unit[],
  preferredSubjectId?: string
): Unit | null {
  const normFolder = normalizeText(folderName);
  if (!normFolder) return null;

  const pool = preferredSubjectId
    ? units.filter((u) => u.subject_id === preferredSubjectId)
    : units;

  // 1. Exact normalized match
  for (const u of pool) {
    if (normalizeText(u.title) === normFolder) return u;
  }

  // 2. Unit number match (e.g. "Unit 1" or "1")
  const numMatch = folderName.match(/(?:unit\s*)?(\d+)/i);
  if (numMatch && pool.length > 0 && preferredSubjectId) {
    const num = Number(numMatch[1]);
    const byNum = pool.find((u) => u.unit_number === num);
    if (byNum && normFolder.length <= 8) return byNum;
  }

  // 3. Substring containment match
  for (const u of pool) {
    const normUnit = normalizeText(u.title);
    if (
      normUnit &&
      (normUnit.includes(normFolder) || normFolder.includes(normUnit))
    ) {
      return u;
    }
  }

  return null;
}

function detectPdfType(fileName: string, subFolderName?: string): PdfType {
  const combined = `${subFolderName || ""} ${fileName}`.toLowerCase();
  if (
    /\b(ans|answer|answers|marking|scheme|key|solutions?)\b/.test(combined)
  ) {
    return "answer";
  }
  return "question";
}

function cleanPdfTitle(fileName: string): string {
  return fileName.replace(/\.pdf$/i, "").replace(/[_]+/g, " ").trim();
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
        .select("drive_file_id")
        .not("drive_file_id", "is", null),
    ]);

  const subjectList = (subjects || []) as Subject[];
  const unitList = (units || []) as Unit[];
  const existingDriveIds = new Set(
    (existingDriveRows || [])
      .map((r) => r.drive_file_id as string | null)
      .filter((id): id is string => Boolean(id))
  );

  // Collect PDFs with their resolved Unit & Subject
  interface QueuedDrivePdf {
    file: DriveFile;
    unit: Unit | null;
    subjectId: string;
    pdfType: PdfType;
  }

  const queued: QueuedDrivePdf[] = [];
  const errors: string[] = [];

  const FOLDER_MIME = "application/vnd.google-apps.folder";
  const PDF_MIME = "application/pdf";

  const matchSubject = (name: string): Subject | undefined => {
    const lower = name.toLowerCase();
    return subjectList.find(
      (s) =>
        lower.includes(s.slug.toLowerCase()) ||
        lower.includes(s.name.toLowerCase())
    );
  };

  const detectFolderPdfType = (name: string): PdfType | null => {
    const lower = name.toLowerCase();
    if (/\b(ans|answer|answers|marking|scheme|key|solutions?)\b/.test(lower)) {
      return "answer";
    }
    if (/\b(ques|question|questions|paper|papers|mcq)\b/.test(lower)) {
      return "question";
    }
    return null;
  };

  const defaultSubjectId = subjectList[0]?.id || "";

  async function walkFolder(
    folderId: string,
    ctx: {
      subjectId: string;
      unit: Unit | null;
      pdfType: PdfType | null;
    },
    depth = 0
  ): Promise<void> {
    if (depth > 5) return;
    const children = await listFolderChildren(folderId, auth);

    for (const item of children) {
      if (item.mimeType === PDF_MIME || item.name.toLowerCase().endsWith(".pdf")) {
        const fileType = detectPdfType(item.name);
        const resolvedType: PdfType =
          ctx.pdfType === "answer" || fileType === "answer" ? "answer" : "question";
        if (ctx.subjectId) {
          queued.push({
            file: item,
            unit: ctx.unit,
            subjectId: ctx.unit?.subject_id || ctx.subjectId,
            pdfType: resolvedType,
          });
        }
        continue;
      }

      if (item.mimeType !== FOLDER_MIME) continue;

      const folderType = detectFolderPdfType(item.name);
      const matchedSubj = matchSubject(item.name);
      const nextSubjectId = matchedSubj?.id || ctx.subjectId;
      const matchedUnit =
        ctx.unit || matchUnitByFolderName(item.name, unitList, matchedSubj?.id || (ctx.subjectId !== defaultSubjectId ? ctx.subjectId : undefined));

      await walkFolder(
        item.id,
        {
          subjectId: matchedUnit?.subject_id || nextSubjectId,
          unit: matchedUnit,
          pdfType: folderType ?? ctx.pdfType,
        },
        depth + 1
      );
    }
  }

  await walkFolder(rootFolderId, {
    subjectId: defaultSubjectId,
    unit: null,
    pdfType: null,
  });

  let syncedCount = 0;
  let skippedCount = 0;
  const syncedItems: DriveSyncResult["syncedItems"] = [];

  for (const entry of queued) {
    if (existingDriveIds.has(entry.file.id)) {
      skippedCount += 1;
      continue;
    }

    try {
      const dlRes = await driveFetch(
        `files/${encodeURIComponent(entry.file.id)}?alt=media&supportsAllDrives=true`,
        auth
      );
      if (!dlRes.ok) {
        errors.push(`Failed to download "${entry.file.name}" (${dlRes.status}).`);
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
        errors.push(`Storage upload failed for "${entry.file.name}": ${uploadErr.message}`);
        continue;
      }

      const title = cleanPdfTitle(entry.file.name);
      const { data: inserted, error: insErr } = await admin
        .from("pdf_resources")
        .insert({
          title,
          description: entry.unit
            ? `Synced from Drive (${entry.unit.title})`
            : "Synced from Google Drive — pending admin approval",
          subject_id: entry.subjectId,
          unit_id: entry.unit?.id || null,
          pdf_type: entry.pdfType,
          drive_file_id: entry.file.id,
          storage_path: storagePath,
          public_url: "",
          file_size: buffer.length,
          status: "awaiting_review",
          is_structured_set: false,
          total_questions: 10,
          uploaded_by: uploadedByUserId || null,
        })
        .select("id, title, pdf_type")
        .single();

      if (insErr) {
        errors.push(`Database insert failed for "${entry.file.name}": ${insErr.message}`);
        continue;
      }

      existingDriveIds.add(entry.file.id);
      syncedCount += 1;
      syncedItems.push({
        id: inserted.id,
        title: inserted.title,
        pdf_type: inserted.pdf_type as PdfType,
        unitTitle: entry.unit?.title || null,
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
    errors,
    syncedItems,
  };
}
