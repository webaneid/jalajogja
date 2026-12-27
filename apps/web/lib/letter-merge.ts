// Resolver merge fields untuk template surat
// Sintaks: {{key}} — di-resolve saat preview/generate PDF
// Contoh: {{org.name}} → "IKPM Yogyakarta"

// ─── Sanitizer: perbaiki autolink-broken merge fields ────────────────────────
// Masalah: Tiptap dengan autolink=true menyimpan {{variable}} sebagai 3 node:
//   text:"{{"  +  link(href="http://variable", text="variable")  +  text:"}}"
// Regex di resolveMergeFields tidak bisa match karena `}` dari JSON ada di antaranya.
// Sanitizer ini menyatukan kembali node-node tersebut menjadi satu text node.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fixNodes(nodes: any[]): any[] {
  const result: ReturnType<typeof fixNodes> = [];
  let i = 0;
  while (i < nodes.length) {
    const curr = nodes[i];

    // Rekursi ke children terlebih dahulu
    if (curr.content) {
      curr.content = fixNodes(curr.content);
    }

    // Deteksi pola autolink-broken: text ending "{{" + link node + text starting "}}"
    if (
      curr.type === "text" &&
      typeof curr.text === "string" &&
      curr.text.endsWith("{{") &&
      i + 2 < nodes.length
    ) {
      const link = nodes[i + 1];
      const end  = nodes[i + 2];

      const hasLinkMark = Array.isArray(link?.marks) &&
        link.marks.some((m: { type: string }) => m.type === "link");

      if (
        link?.type === "text" &&
        hasLinkMark &&
        end?.type === "text" &&
        typeof end.text === "string" &&
        end.text.startsWith("}}")
      ) {
        // Gabungkan menjadi satu text node
        const before = curr.text.slice(0, -2); // teks sebelum "{{"
        const after  = end.text.slice(2);       // teks sesudah "}}"
        const merged = `${before}{{${link.text}}}${after}`;

        // Pertahankan marks yang ada di curr (jika ada), hilangkan link mark
        const newNode: Record<string, unknown> = { type: "text", text: merged };
        if (curr.marks && curr.marks.length > 0) newNode.marks = curr.marks;

        result.push(newNode);
        i += 3;
        continue;
      }
    }

    result.push(curr);
    i++;
  }
  return result;
}

function fixAutolinkMergeFields(jsonStr: string): string {
  if (!jsonStr) return jsonStr;
  let doc: Record<string, unknown>;
  try {
    doc = JSON.parse(jsonStr);
  } catch {
    return jsonStr; // bukan JSON valid — return as-is (plain text / HTML)
  }
  // Hanya proses dokumen Tiptap
  if (!doc || doc.type !== "doc" || !Array.isArray(doc.content)) return jsonStr;
  doc.content = fixNodes(doc.content as ReturnType<typeof fixNodes>);
  return JSON.stringify(doc);
}

type MergeContext = {
  org: {
    name:    string;
    address: string;
    phone:   string;
    email:   string;
  };
  letter: {
    number:  string;
    date:    string;
    subject: string;
    sender:  string;
    recipient: string;
  };
  signers: Array<{
    name:     string;
    position: string;
    division: string;
  }>;
  // Konteks penerima — terisi saat pilih dari kontak/anggota atau mail merge bulk
  recipient?: {
    name:         string;
    title:        string; // jabatan/gelar penerima (dari letter_contacts.title)
    organization: string; // instansi penerima (dari letter_contacts.organization)
    phone:        string;
    email:        string;
    address:      string;
    number:       string; // nomor anggota
    nik:          string;
    alumni?: string;
    stambuk?: string;
    birth_place?: string;
    birth_date?: string;
    gender?: string;
  };
  /** Variabel buatan sendiri (sudah diformat) — lihat lib/letter-variables.ts */
  vars?: Record<string, string>;
};

import { ROMAN_MONTHS, ID_MONTHS, formatHijri } from "./letter-date";

// ─── Helper: tanggal hari ini dalam berbagai format ─────────────────────────

// hijriOffset: penyesuaian hari kalender pemerintah RI vs kalkulasi internasional (-1/0/+1)
function buildTodayVars(hijriOffset = 0): Record<string, string> {
  const now  = new Date();
  const dd   = String(now.getDate()).padStart(2, "0");
  const mm   = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = String(now.getFullYear());

  return {
    "today":        `${dd}/${mm}/${yyyy}`,
    "today.roman":  ROMAN_MONTHS[now.getMonth()],
    "today.year":   yyyy,
    "today.id":     `${now.getDate()} ${ID_MONTHS[now.getMonth()]} ${yyyy}`,
    "today.hijri":  formatHijri(now, hijriOffset),
  };
}

// Resolusi sederhana: ganti semua {{key}} dengan nilai dari context
// Sebelum replace: sanitasi autolink-broken JSON (letter lama)
// hijriOffset: opsional, diambil dari settings.letter_hijri_offset (default 0)
export function resolveMergeFields(template: string, ctx: MergeContext, hijriOffset = 0): string {
  // Perbaiki letter lama yang tersimpan saat autolink=true aktif
  const sanitized = fixAutolinkMergeFields(template);

  const flat: Record<string, string> = {
    "org.name":            ctx.org.name,
    "org.address":         ctx.org.address,
    "org.phone":           ctx.org.phone,
    "org.email":           ctx.org.email,
    "letter.number":       ctx.letter.number,
    "letter.date":         ctx.letter.date,
    "letter.subject":      ctx.letter.subject,
    "letter.sender":       ctx.letter.sender,
    "letter.recipient":    ctx.letter.recipient,
    // Signer pertama (biasanya kepala/ketua)
    "signer.name":         ctx.signers[0]?.name     ?? "",
    "signer.position":     ctx.signers[0]?.position ?? "",
    "signer.division":     ctx.signers[0]?.division ?? "",
    // Penerima — dari kontak/anggota terpilih atau mail merge bulk
    "recipient.name":         ctx.recipient?.name         ?? "",
    "recipient.title":        ctx.recipient?.title        ?? "",
    "recipient.organization": ctx.recipient?.organization ?? "",
    "recipient.phone":        ctx.recipient?.phone        ?? "",
    "recipient.email":        ctx.recipient?.email        ?? "",
    "recipient.address":      ctx.recipient?.address      ?? "",
    "recipient.number":       ctx.recipient?.number       ?? "",
    "recipient.nik":          ctx.recipient?.nik          ?? "",
    "recipient.alumni": ctx.recipient?.alumni ?? "",
    "recipient.stambuk": ctx.recipient?.stambuk ?? "",
    "recipient.birth_place": ctx.recipient?.birth_place ?? "",
    "recipient.birth_date": ctx.recipient?.birth_date ?? "",
    "recipient.gender": ctx.recipient?.gender ?? "",
    // Tanggal hari ini — di-resolve server-side saat render/generate PDF
    ...buildTodayVars(hijriOffset),
  };

  // Isi Tiptap berupa JSON: nilai harus di-escape supaya kutip/baris baru tidak merusak atau menyisipkan node
  const isJson = sanitized.trimStart().startsWith("{\"");
  return sanitized.replace(/\{\{([^}]+)\}\}/g, (_, key: string) => {
    // hasOwn: nama seperti {{constructor}} tidak boleh mengambil bawaan objek
    const name = key.trim().toLowerCase();
    const value = Object.hasOwn(flat, key.trim()) ? flat[key.trim()]
      : ctx.vars && Object.hasOwn(ctx.vars, name) ? ctx.vars[name] : undefined;
    if (value === undefined) return `{{${key}}}`;
    return isJson ? JSON.stringify(String(value)).slice(1, -1) : String(value);
  });
}

// Bentuk MergeContext dari data yang sudah ada di generate-pdf route
export function buildMergeContext(params: {
  orgName:    string;
  orgAddress: string;
  orgPhone:   string;
  orgEmail:   string;
  letterNumber: string;
  letterDate:   string;
  subject:      string;
  sender:       string;
  recipient:    string;
  signers: Array<{ name: string; position: string; division: string }>;
  // Opsional — dari kontak/anggota terpilih di form, atau mail merge bulk
  recipientData?: {
    name:          string;
    title?:        string;
    organization?: string;
    phone?:        string;
    email?:        string;
    address?:      string;
    number?:       string;
    nik?:          string;
    alumni?: string;
    stambuk?: string;
    birth_place?: string;
    birth_date?: string;
    gender?: string;
    vars?:         Record<string, string>;
  };
}): MergeContext {
  return {
    org: {
      name:    params.orgName,
      address: params.orgAddress,
      phone:   params.orgPhone,
      email:   params.orgEmail,
    },
    letter: {
      number:    params.letterNumber,
      date:      params.letterDate,
      subject:   params.subject,
      sender:    params.sender,
      recipient: params.recipient,
    },
    signers: params.signers,
    vars: params.recipientData?.vars,
    recipient: params.recipientData
      ? {
          name:         params.recipientData.name,
          title:        params.recipientData.title        ?? "",
          organization: params.recipientData.organization ?? "",
          phone:        params.recipientData.phone        ?? "",
          email:        params.recipientData.email        ?? "",
          address:      params.recipientData.address      ?? "",
          number:       params.recipientData.number       ?? "",
          nik:          params.recipientData.nik          ?? "",
          alumni: params.recipientData.alumni ?? "",
          stambuk: params.recipientData.stambuk ?? "",
          birth_place: params.recipientData.birth_place ?? "",
          birth_date: params.recipientData.birth_date ?? "",
          gender: params.recipientData.gender ?? "",
        }
      : undefined,
  };
}
