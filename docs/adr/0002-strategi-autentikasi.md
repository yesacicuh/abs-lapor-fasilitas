# ADR 0002: Strategi Autentikasi dan Otorisasi Berbasis JWT Stateless

- **Status:** Accepted
- **Tanggal:** 2026-12-07
- **Penulis:** Yedida (Koordinator & Arsitek)

## Konteks
Arsitektur **LaporFasilitas** terbagi menjadi tiga layanan independen (`facility-service`, `ticket-service`, dan `notification-service`) dengan database SQLite masing-masing (*database-per-service*). Setiap layanan perlu memverifikasi identitas pengguna dan hak akses peran (`user` vs `admin`) tanpa harus melakukan kueri berulang ke database pengguna di `facility-service` pada setiap request.

## Keputusan
Kami menerapkan autentikasi **JSON Web Token (JWT) stateless** dengan aturan berikut:
- **Penerbit Token (*Issuer*):** `facility-service` melalui endpoint `POST /auth/login`.
- **Algoritma Penandatanganan:** `HS256` menggunakan `JWT_SECRET` bersama yang dikonfigurasi melalui environment variable.
- **Struktur Klaim Payload:**
  ```json
  {
    "sub": "usr-001",
    "username": "mahasiswa1",
    "role": "user",
    "iat": 1733558400,
    "exp": 1733562000
  }