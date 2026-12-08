"use client";

import { Smartphone } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

/** The standard UPI payment link every Indian UPI app understands (and the QR code encodes). */
export function upiUri(id: string, name: string, amount: number) {
  const q = new URLSearchParams({ pa: id, pn: name || "Portfolio seat", am: amount.toFixed(2), cu: "INR", tn: "Portfolio seat" });
  // Keep the @ readable: a few UPI apps don't decode %40 in the payee address
  return `upi://pay?${q.toString().replace(/\+/g, "%20").replace(/%40/g, "@")}`;
}

/**
 * Pay by UPI: a QR code to scan, and on a phone the UPI app itself. The UPI ID
 * is never written out on the page (the payer's app shows it before they pay).
 */
export function UpiPay({ id, name, amount }: { id: string; name: string; amount: number }) {
  const uri = upiUri(id, name, amount);
  const [svg, setSvg] = useState("");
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

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div
        className="size-44 shrink-0 overflow-hidden rounded-2xl bg-white p-2 shadow-[var(--shadow-md)] [&_svg]:size-full"
        role="img"
        aria-label={`UPI QR code to pay ₹${amount}`}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      <div className="min-w-0 flex-1 text-center sm:text-left">
        <p className="text-[15.5px] font-medium">Scan with any UPI app</p>
        <p className="mt-1 text-[14px] text-ink-3">GPay, PhonePe, Paytm, FamPay… ₹{amount} is filled in. Check the name your app shows, then pay.</p>
        {phone && (
          <a href={uri} className="mt-4 inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-[14px] font-medium text-bg transition hover:opacity-90">
            <Smartphone className="size-4" /> Open UPI app
          </a>
        )}
      </div>
    </div>
  );
}
