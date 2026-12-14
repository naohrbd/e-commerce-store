"use client";

import { useState } from "react";
import { PrinterIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/skeleton";
import { printHtml } from "@/lib/invoice/print";
import { apiErrorMessage } from "@/redux/api/baseApi";
import { useAppDispatch } from "@/redux/hooks";
import { toastAdded } from "@/redux/features/ui/uiSlice";

/**
 * Fetches an order's invoice (rendered on the server from lib/invoice/template.ts)
 * and opens the print dialog, where it can also be saved as a PDF.
 */
export function PrintInvoiceButton({
  load,
  variant = "outline",
  size = "lg",
  className,
  label = "Print invoice",
}: {
  load: () => Promise<string>;
  variant?: "outline" | "default" | "ghost" | "secondary";
  size?: "sm" | "lg" | "default";
  className?: string;
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const dispatch = useAppDispatch();

  async function onClick() {
    setBusy(true);
    try {
      await printHtml(await load());
    } catch (err) {
      dispatch(toastAdded({ kind: "error", title: "Couldn't open the invoice", description: apiErrorMessage(err) }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" variant={variant} size={size} className={className} onClick={onClick} disabled={busy}>
      {busy ? <Spinner label="Preparing invoice" className="size-3.5" /> : <PrinterIcon aria-hidden />}
      {label}
    </Button>
  );
}
