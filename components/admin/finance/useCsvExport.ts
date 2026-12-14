"use client";

import { useState } from "react";
import { useExportFinanceCsvMutation } from "@/redux/api/adminApi";

export type ExportKind = "orders" | "transactions";

/** Saves text as a file via a temporary object URL. */
export function downloadText(text: string, filename: string, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser a tick to start the download before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/**
 * Fetches a finance CSV through RTK Query (so auth/refresh works as usual and no
 * token ends up in a URL) and downloads it. Failures are toasted globally.
 */
export function useCsvExport() {
  const [trigger] = useExportFinanceCsvMutation();
  const [pending, setPending] = useState<ExportKind | null>(null);
  const [status, setStatus] = useState("");

  async function run(kind: ExportKind, from: string, to: string) {
    setPending(kind);
    setStatus(`Preparing ${kind} export…`);
    try {
      const csv = await trigger({ kind, from, to }).unwrap();
      const filename = `${kind}-${from}-to-${to}.csv`;
      downloadText(csv, filename);
      setStatus(`Downloaded ${filename}`);
    } catch {
      setStatus("Export failed.");
    } finally {
      setPending(null);
    }
  }

  return { run, pending, status };
}
