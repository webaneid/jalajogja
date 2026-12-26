// Jawaban saat orang mendaftar padahal akunnya sudah ada (docs/arsitektur-akun.md § "Sudah punya akun").
// Nama organisasi tempat ia terdaftar sengaja tidak disebut: siapa pun bisa mengetik email/nomor orang lain.
export function accountExistsMessage(isMember: boolean, subject = "Nomor Anda"): string {
  return `${subject} sudah terdaftar${isMember ? " sebagai anggota IKPM Gontor" : ""}, Anda tidak perlu mendaftar kembali.`;
}

export const accountExists = (isMember: boolean, subject?: string) =>
  ({ code: "account_exists", error: accountExistsMessage(isMember, subject) }) as const;
