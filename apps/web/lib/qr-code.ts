// QR Code generator — dipakai di server component (Node.js runtime)
// Return: data URL "data:image/png;base64,..." siap dipakai di <img src={...} />
import QRCode from "qrcode";

/** Warna terlalu muda digelapkan sampai kontras terhadap putih ≥ 4.5 supaya tetap terbaca pemindai. */
export function scannable(hex: string) {
  let h = hex.replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return "#000000";
  let rgb = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  const luminance = () => rgb.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i]!, 0);
  while (1.05 / (luminance() + 0.05) < 4.5) rgb = rgb.map((v) => Math.floor(v * 0.9));
  return `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

export async function generateQrDataUrl(text: string, darkColor = "#000000"): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 200,
    margin: 1,
    errorCorrectionLevel: "M",
    color: {
      dark:  scannable(darkColor),
      light: "#ffffff",
    },
  });
}

// Helper: bentuk URL verifikasi lengkap dari hash
export function buildVerifyUrl(slug: string, verificationHash: string, copyId?: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:6202";
  return `${base}/${slug}/verify/${verificationHash}${copyId ? `?s=${copyId}` : ""}`;
}
