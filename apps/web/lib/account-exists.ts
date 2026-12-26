// Jawaban seragam saat orang mendaftar padahal akunnya sudah ada (docs/arsitektur-akun.md § "Sudah punya akun").
// Nama organisasi tempat ia terdaftar sengaja tidak disebut: siapa pun bisa mengetik email/nomor orang lain.
export const ACCOUNT_EXISTS = {
  code: "account_exists",
  error: "Anda sudah punya akun. Silakan masuk, atau pakai Lupa password.",
} as const;
