import type { PublicDocumentSummary } from "./types";
import { formatDate } from "./utils";

/**
 * Display rules for the association's public documents (協會文件), shared by
 * /document, /document/[slug], /about, /contact and the sitemap, plus the
 * lookup of the legal/governance documents shown on /about and /contact.
 */

type Dated = Pick<PublicDocumentSummary, "published_at" | "updated_at" | "current_version">;

/**
 * When a document's content last changed. The record's own updated_at is not
 * reliable (older CMS releases bumped it on every view/download), so prefer
 * the current version's upload date.
 */
export function getDocumentUpdatedAt(document: Dated | null | undefined): string | null {
  if (!document) return null;
  return (
    document.current_version?.uploaded_at ||
    document.published_at ||
    document.updated_at ||
    null
  );
}

/** The "last updated" date as shown to readers, or null when unknown. */
export function documentUpdatedLabel(document: Dated | null | undefined): string | null {
  const updatedAt = getDocumentUpdatedAt(document);
  return updatedAt ? formatDate(updatedAt) : null;
}

/** The newest "last updated" date across documents, as shown to readers. */
export function latestDocumentUpdateLabel(documents: Dated[]): string | null {
  const newest = documents
    .map((document) => getDocumentUpdatedAt(document))
    .filter((value): value is string => Boolean(value))
    .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0];
  return newest ? formatDate(newest) : null;
}

/** The first 16 characters of a file hash, for display next to downloads. */
export function hashPreview(hash: string | null | undefined): string | null {
  return hash ? `${hash.slice(0, 16)}...` : null;
}

/**
 * Canonical list of the association's legal/governance documents, as titled in
 * the CMS document library. Matching is by exact title, so a renamed document
 * shows up in `missing` (and as a build warning on /about) instead of silently
 * disappearing.
 */
export interface GovernanceRow {
  key: string;
  title: string;
  purpose: string;
}

export const GOVERNANCE_DOCUMENTS = [
  {
    key: "license",
    title: "內政部立案證書",
    purpose: "證明本會依法完成立案",
  },
  {
    key: "registration",
    title: "法人登記證書",
    purpose: "證明法人主體登記狀態",
  },
  {
    key: "letter",
    title: "內政部立案函",
    purpose: "主管機關核准立案公函",
  },
  {
    key: "charter",
    title: "台灣尤塞氏症暨視聽弱協會章程（2024-01-27）",
    purpose: "組織治理與會員權責規範",
  },
] as const satisfies readonly GovernanceRow[];

export type GovernanceKey = (typeof GOVERNANCE_DOCUMENTS)[number]["key"];

export interface GovernanceLookup {
  /** Documents found, by governance key. */
  byKey: Partial<Record<GovernanceKey, PublicDocumentSummary>>;
  /** Governance documents with no document of that exact title. */
  missing: GovernanceRow[];
}

export function findGovernanceDocuments(documents: PublicDocumentSummary[]): GovernanceLookup {
  const byKey: GovernanceLookup["byKey"] = {};
  const missing: GovernanceRow[] = [];
  for (const row of GOVERNANCE_DOCUMENTS) {
    const document = documents.find((doc) => doc.title === row.title);
    if (document) byKey[row.key] = document;
    else missing.push(row);
  }
  return { byKey, missing };
}
