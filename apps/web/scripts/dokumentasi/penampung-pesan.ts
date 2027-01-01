/**
 * Penampung WhatsApp dan email tiruan untuk mencoba alur berkode di komputer lokal. Tidak ada pesan yang keluar.
 *   bun run scripts/dokumentasi/penampung-pesan.ts
 * Server aplikasi dijalankan dengan:
 *   WHATSAPP_SERVICE_URL=http://127.0.0.1:6231 WHATSAPP_API_USER=uji WHATSAPP_API_PASS=uji
 *   SMTP_HOST=127.0.0.1 SMTP_PORT=6232 SMTP_USER=uji SMTP_PASS=uji SMTP_FROM=uji@contoh.test
 * Baca isinya: GET http://127.0.0.1:6231/pesan
 * Menautkan HP: GET /tautkan membuat perangkat dianggap sudah memindai kode QR, GET /lepas mengembalikannya.
 */
import { createServer } from "node:http";
import { createServer as tcp } from "node:net";

const pesan: { jalur: "wa" | "email"; ke: string; isi: string }[] = [];
let tertaut = false;
// Kotak-kotak acak, bukan kode QR sungguhan
const QR = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 25"><rect width="25" height="25" fill="#fff"/>${Array.from({ length: 625 }, (_, i) => ((i * 7919) % 11) % 2 ? `<rect x="${i % 25}" y="${Math.floor(i / 25)}" width="1" height="1"/>` : "").join("")}</svg>`;
const catat = (p: (typeof pesan)[number]) => { pesan.push(p); if (pesan.length > 200) pesan.shift(); };

createServer((req, res) => {
  let data = "";
  req.on("data", (d) => { data += d; });
  req.on("end", () => {
    res.setHeader("content-type", "application/json");
    if (req.url === "/pesan") return res.end(JSON.stringify(pesan));
    if (req.url === "/kosongkan") pesan.length = 0;
    if (req.url === "/tautkan") tertaut = true;
    if (req.url === "/lepas") tertaut = false;
    if (req.url === "/app/devices") return res.end(JSON.stringify({ results: [{ device: req.headers["x-device-id"], jid: tertaut ? "6281200000999@s.whatsapp.net" : "", connected: tertaut }] }));
    if (req.url === "/app/login") return res.end(JSON.stringify({ results: { qr_link: "/qr.svg", qr_duration: 30 } }));
    if (req.url === "/qr.svg") { res.setHeader("content-type", "image/svg+xml"); return res.end(QR); }
    if (req.url === "/send/message") {
      const p = JSON.parse(data || "{}") as { phone?: string; message?: string };
      catat({ jalur: "wa", ke: String(p.phone ?? "").replace(/\D/g, ""), isi: p.message ?? "" });
    }
    res.end(JSON.stringify({ code: "SUCCESS", message: "ok", results: { message_id: "uji", status: "ok" } }));
  });
}).listen(6231, "127.0.0.1");

tcp((s) => {
  let isiSurat = false, sisa = "", ke = "", surat = "";
  s.on("error", () => {});
  s.write("220 penampung\r\n");
  s.on("data", (d) => {
    sisa += d.toString("utf8");
    for (let i = sisa.indexOf("\r\n"); i >= 0; i = sisa.indexOf("\r\n")) {
      const baris = sisa.slice(0, i);
      sisa = sisa.slice(i + 2);
      if (isiSurat) {
        if (baris !== ".") { surat += `${baris}\n`; continue; }
        isiSurat = false;
        const [kepala = "", ...badan] = surat.split("\n\n");
        const b = badan.join("\n\n");
        catat({ jalur: "email", ke, isi: /base64/i.test(kepala) ? Buffer.from(b, "base64").toString("utf8")
          : b.replace(/=\n/g, "").replace(/=([0-9A-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16))) });
        surat = ""; s.write("250 ok\r\n");
      } else if (/^EHLO/i.test(baris)) s.write("250-penampung\r\n250 AUTH PLAIN LOGIN\r\n");
      else if (/^AUTH/i.test(baris)) s.write("235 ok\r\n");
      else if (/^RCPT TO:<(.+)>/i.test(baris)) { ke = /<(.+?)>/.exec(baris)![1]!; s.write("250 ok\r\n"); }
      else if (/^DATA/i.test(baris)) { isiSurat = true; s.write("354 kirim\r\n"); }
      else if (/^QUIT/i.test(baris)) { s.write("221 selesai\r\n"); s.end(); }
      else s.write("250 ok\r\n");
    }
  });
}).listen(6232, "127.0.0.1");
console.log("Penampung pesan: WhatsApp 6231, email 6232");
