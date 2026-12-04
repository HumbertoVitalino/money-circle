// Server only: the Markdown body of a published legal text (BR21.1, BR21.14). The files are
// shipped with the server bundle through `outputFileTracingIncludes` in next.config.ts.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { isPublishedVersion, type LegalDocumentKind } from "./catalog";

const LEGAL_ROOT = path.join(process.cwd(), "src", "account", "legal");

/** The body of `kind` at `version`, without the review comment kept at the top of the file. */
export async function readLegalDocument(kind: LegalDocumentKind, version: string): Promise<string> {
  // Only catalog entries are read, so a request value never becomes a file path.
  if (!isPublishedVersion(kind, version)) throw new Error(`Unknown ${kind} version`);
  const raw = await readFile(path.join(LEGAL_ROOT, kind, `${version}.md`), "utf8");
  return raw.replace(/^<!--[\s\S]*?-->\s*/, "");
}
