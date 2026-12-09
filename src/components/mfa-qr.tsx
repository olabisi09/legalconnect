"use client";

import { QRCodeSVG } from "qrcode.react";

/**
 * The QR code an authenticator app scans to add the account. The backend's qrCodeUrl is an
 * otpauth:// link (not an image), so it's drawn here. Drawn on white with a quiet zone so
 * phone cameras read it in dark mode too.
 */
export function MfaQr({ value, size = 168 }: { value: string; size?: number }) {
  return (
    <div className="inline-block rounded-[3px] border border-lc-ink/12 bg-white p-3">
      <QRCodeSVG
        value={value}
        size={size}
        level="M"
        marginSize={1}
        title="Scan with your authenticator app"
      />
    </div>
  );
}
