"use client";

// "Exportar meus dados (CSV)" (T13, F5): a form that posts to POST /perfil/exportar, so the proxy
// checks its origin and session like any change (NFR14.6); without JavaScript the browser posts it
// and saves the attachment itself. With JavaScript the file is fetched, checked to be the CSV and
// handed to the browser as a download; anything else shows "Não foi possível exportar." with
// "Tentar de novo" and no file (NFR9.24).
import { type FormEvent, useState } from "react";
import { Button } from "@/ui-kit/Button/Button";
import { PROFILE_ROW } from "./profile-row";

export const EXPORT_FAILED_MESSAGE = "Não foi possível exportar.";
const FALLBACK_NAME = "orcabeto-lancamentos.csv";

/** The file name of `Content-Disposition: attachment; filename="…"`. */
export function fileNameOf(disposition: string | null): string {
  const match = /filename="([^"]+)"/.exec(disposition ?? "");
  return match?.[1] ?? FALLBACK_NAME;
}

/** Fetches the export; throws unless the answer is the CSV itself. */
export async function fetchExport(
  action: string,
  send: typeof fetch = fetch,
): Promise<{ blob: Blob; fileName: string }> {
  const response = await send(action, { method: "POST", credentials: "same-origin" });
  const type = response.headers.get("content-type") ?? "";
  if (!response.ok || response.redirected || !type.startsWith("text/csv")) {
    throw new Error(`export failed: ${response.status}`);
  }
  return {
    blob: await response.blob(),
    fileName: fileNameOf(response.headers.get("content-disposition")),
  };
}

function saveFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function ExportDataForm({
  label,
  action,
  send,
  save = saveFile,
}: {
  label: string;
  action: string;
  /** Injected in tests. */
  send?: typeof fetch;
  save?: (blob: Blob, fileName: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function exportNow() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const file = await fetchExport(action, send);
      save(file.blob, file.fileName);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form
        method="post"
        action={action}
        onSubmit={(event: FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          void exportNow();
        }}
      >
        <button
          type="submit"
          aria-busy={busy || undefined}
          data-testid="profile-item-export"
          className={PROFILE_ROW}
        >
          {busy ? "Exportando…" : label}
        </button>
      </form>
      {failed ? (
        <div role="alert" data-testid="export-error" className="flex items-center gap-3 pb-2">
          <p className="type-label text-destructive">{EXPORT_FAILED_MESSAGE}</p>
          <Button
            variant="link"
            className="min-h-11"
            data-testid="export-retry"
            onClick={() => void exportNow()}
          >
            Tentar de novo
          </Button>
        </div>
      ) : null}
    </>
  );
}
