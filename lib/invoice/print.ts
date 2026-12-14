/**
 * Prints an HTML document (e.g. an invoice) without leaving the page: it's
 * loaded into a hidden, sandboxed iframe and that frame's print dialog opens
 * ("Save as PDF" works from there too). The sandbox allows no scripts, so the
 * document can't run code; `allow-modals` is what lets print() open.
 */
export function printHtml(html: string, title = "Invoice"): Promise<void> {
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-same-origin allow-modals");
    frame.setAttribute("aria-hidden", "true");
    frame.title = title;
    Object.assign(frame.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0" });

    const cleanup = () => {
      // Some browsers return from print() before the dialog closes; wait a beat.
      setTimeout(() => frame.remove(), 1000);
      resolve();
    };
    frame.onload = () => {
      const win = frame.contentWindow;
      if (!win) return cleanup();
      win.addEventListener("afterprint", cleanup, { once: true });
      win.focus();
      win.print();
      // Browsers without afterprint support.
      setTimeout(cleanup, 60_000);
    };
    frame.srcdoc = html;
    document.body.appendChild(frame);
  });
}
