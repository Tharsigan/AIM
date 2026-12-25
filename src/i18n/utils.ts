import type { TranslationDictionary } from "./dictionaries/en";

export function translateSubjectName(
  slugOrName: string | undefined | null,
  dict: TranslationDictionary
): string {
  if (!slugOrName) return "";
  const lower = slugOrName.toLowerCase();
  if (lower.includes("physics")) return dict.common.physics;
  if (lower.includes("chem")) return dict.common.chemistry;
  if (lower.includes("math")) return dict.common.mathematics;
  if (lower.includes("bio")) return dict.common.biology;
  return slugOrName;
}

export function translateDifficulty(
  difficulty: string | undefined | null,
  dict: TranslationDictionary
): string {
  if (!difficulty) return dict.common.medium;
  const lower = difficulty.toLowerCase();
  if (lower === "easy") return dict.common.easy;
  if (lower === "hard") return dict.common.hard;
  return dict.common.medium;
}

export function translatePdfStatus(
  status: string | undefined | null,
  dict: TranslationDictionary
): string {
  switch (status) {
    case "published":
      return dict.admin.statusPublished;
    case "scheduled":
      return dict.admin.statusScheduled;
    case "processing":
      return dict.admin.statusProcessing;
    case "awaiting_review":
      return dict.admin.statusAwaitingReview;
    case "failed":
      return dict.admin.statusFailed;
    default:
      return dict.admin.statusDraft;
  }
}
