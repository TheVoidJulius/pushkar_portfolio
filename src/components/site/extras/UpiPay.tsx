"use client";

import { Check, Copy, Smartphone } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

/** The standard UPI payment link every Indian UPI app understands (and the QR code encodes). */
export function upiUri(id: string, name: string, amount: number) {
  const q = new URLSearchParams({ pa: id, pn: name || id, am: amount.toFixed(2), cu: "INR", tn: "Portfolio seat" });
  // Keep the @ readable: a few UPI apps don't decode %40 in the payee address
  return `upi://pay?${q.toString().replace(/\+/g, "%20").replace(/%40/g, "@")}`;
}

/** Pay by UPI: a QR code to scan on a laptop, the UPI app on a phone, and the ID to copy. */
export function UpiPay({ id, name, amount, onPaid }: { id: string; name: string; amount: number; onPaid: () => void }) {
  const uri = upiUri(id, name, amount);
  const [svg, setSvg] = useState("");
  const [copied, setCopied] = useState(false);
  // Only mounted after a click, never on the server, so the media query can be read straight away
  const [phone] = useState(() => typeof window !== "undefined" && matchMedia("(pointer: coarse)").matches);

  useEffect(() => {
    let live = true;
    QRCode.toString(uri, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#111111", light: "#ffffff" } })
      .then((s) => live && setSvg(s))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [uri]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: the ID is on screen to type */
    }
  };

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
      <div
        className="size-44 shrink-0 overflow-hidden rounded-2xl bg-white p-2 shadow-[var(--shadow-md)] [&_svg]:size-full"
        role="img"
        aria-label={`UPI QR code to pay ₹${amount} to ${id}`}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div className="min-w-0 flex-1 text-center sm:text-left">
        <p className="text-[15.5px] font-medium">Scan with any UPI app</p>
        <p className="mt-1 text-[14px] text-ink-3">GPay, PhonePe, Paytm, FamPay… ₹{amount} is filled in for you.</p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
          {phone && (
            <a href={uri} className="inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[14px] font-medium text-bg transition hover:opacity-90">
              <Smartphone className="size-4" /> Open UPI app
            </a>
          )}
          <button type="button" onClick={copy} className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 font-mono text-[13.5px] transition hover:bg-surface-2" aria-label={`Copy UPI ID ${id}`}>
            {copied ? <Check className="size-4 text-mint" /> : <Copy className="size-4" />} {id}
          </button>
        </div>
        <p className="mt-4 text-[13.5px] text-ink-3">
          Paid?{" "}
          <button type="button" onClick={onPaid} className="text-ink underline underline-offset-4">
            Claim your seat
          </button>{" "}
          with the UPI transaction ID (UTR) from your app.
        </p>
      </div>
    </div>
  );
}
