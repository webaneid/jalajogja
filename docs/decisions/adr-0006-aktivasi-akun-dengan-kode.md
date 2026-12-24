# ADR-0006: Akun anggota diaktifkan / direset dengan kode, admin tidak mengisi password

Status: Accepted (2026-12-24, keputusan user)

## Konteks
Admin tenant bisa mengisi password anggota secara langsung, sehingga bisa masuk sebagai anggota itu.

## Keputusan
Admin hanya menerbitkan kode sekali pakai (dikirim ke anggota, atau ditampilkan sekali). Anggota sendiri yang membuat password.

## Konsekuensi
- Kode yang ditampilkan ke admin masih bisa dipakai admin; karena itu dibatasi ke anggota yang identitasnya memang dikendalikan tenant itu.
- Anggota tanpa email dan tanpa WA hanya bisa lewat kode yang ditampilkan.
