# Katalog Error Standar RFC 9457 (Problem Details)

Seluruh microservice pada **LaporFasilitas** (`facility-service`, `ticket-service`, dan `notification-service`) mengembalikan respons kesalahan menggunakan format standar **RFC 9457** dengan header HTTP:

```http
Content-Type: application/problem+json
```

## Struktur Objek Problem Details

Setiap respons error memiliki struktur JSON yang seragam:

```json
{
  "type": "[https://laporfasilitas.local/errors/forbidden](https://laporfasilitas.local/errors/forbidden)",
  "title": "Forbidden",
  "status": 403,
  "detail": "Peran pengguna 'user' tidak diizinkan mengakses resource ini.",
  "instance": "/tickets/550e8400-e29b-41d4-a716-446655440000/status"
}
```

| Field | Tipe | Deskripsi |
| :--- | :--- | :--- |
| `type` | `string (URI)` | Pengidentifikasi kategori masalah yang terjadi |
| `title` | `string` | Ringkasan singkat jenis error yang konsisten dengan kode status HTTP |
| `status` | `integer` | Kode status HTTP yang dikirimkan oleh server |
| `detail` | `string` | Penjelasan spesifik mengenai penyebab error pada permintaan tersebut |
| `instance` | `string` | Path endpoint yang dipanggil saat error terjadi |

---

## Daftar Kode Status & Penyelesaian

### 1. `400 Bad Request` — Validasi Payload atau Transisi Status Tidak Valid
* **Penyebab Umum:**
  * Field wajib (`facility_id`, `title`, `description`, `username`, atau `password`) kosong atau bertipe tidak sesuai.
  * Nilai `status` pada `PATCH /tickets/:id/status` bukan salah satu dari `OPEN`, `IN_PROGRESS`, atau `RESOLVED`.
* **Contoh Respons:**
  ```json
  {
    "type": "[https://laporfasilitas.local/errors/validation-error](https://laporfasilitas.local/errors/validation-error)",
    "title": "Bad Request",
    "status": 400,
    "detail": "Field facility_id, title, dan description wajib diisi.",
    "instance": "/tickets"
  }
  ```
* **Solusi:** Periksa kembali struktur body JSON sesuai kontrak pada `docs/api/openapi.yaml`.

### 2. `401 Unauthorized` — Token JWT Tidak Ada, Kedaluwarsa, atau Tidak Valid
* **Penyebab Umum:**
  * Header `Authorization: Bearer <token>` tidak disertakan.
  * Token JWT rusak, sudah kedaluwarsa (`exp`), atau ditandatangani dengan `JWT_SECRET` yang berbeda antar-service.
  * Kredensial login salah pada `POST /auth/login`.
* **Contoh Respons:**
  ```json
  {
    "type": "[https://laporfasilitas.local/errors/unauthorized](https://laporfasilitas.local/errors/unauthorized)",
    "title": "Unauthorized",
    "status": 401,
    "detail": "Token autentikasi tidak ditemukan atau tidak valid.",
    "instance": "/tickets"
  }
  ```
* **Solusi:** Lakukan login ulang melalui `POST /auth/login` pada `facility-service` (`:3001`) untuk memperoleh token baru dan pastikan `JWT_SECRET` pada `.env` seragam.

### 3. `403 Forbidden` — Hak Akses Peran (RBAC) Ditolak
* **Penyebab Umum:**
  * Pengguna dengan peran `user` mencoba mengakses endpoint khusus `admin` (seperti `POST /facilities` atau `PATCH /tickets/:id/status`).
  * Pengguna mencoba mengakses detail tiket milik pelapor lain pada `GET /tickets/:id`.
* **Contoh Respons:**
  ```json
  {
    "type": "[https://laporfasilitas.local/errors/forbidden](https://laporfasilitas.local/errors/forbidden)",
    "title": "Forbidden",
    "status": 403,
    "detail": "Hanya pengguna dengan peran admin yang dapat memperbarui status tiket.",
    "instance": "/tickets/550e8400-e29b-41d4-a716-446655440000/status"
  }
  ```
* **Solusi:** Gunakan akun dengan peran `admin` untuk operasi manajemen fasilitas dan perubahan status tiket.

### 4. `404 Not Found` — Resource atau Endpoint Tidak Ditemukan
* **Penyebab Umum:**
  * ID fasilitas (`facility_id`) tidak terdaftar di `facility-service` saat pembuatan tiket.
  * ID tiket (`id`) tidak ditemukan di `ticket-service`.
  * URL route atau metode HTTP tidak tersedia pada layanan tujuan.
* **Contoh Respons:**
  ```json
  {
    "type": "[https://laporfasilitas.local/errors/not-found](https://laporfasilitas.local/errors/not-found)",
    "title": "Resource Not Found",
    "status": 404,
    "detail": "Fasilitas dengan ID 'fac-999' tidak ditemukan.",
    "instance": "/facilities/fac-999"
  }
  ```
* **Solusi:** Periksa daftar ID yang valid melalui `GET /facilities` atau `GET /tickets`.

### 5. `503 Service Unavailable` — Gangguan Layanan Dependensi Kritis
* **Penyebab Umum:**
  * Koneksi ke broker RabbitMQ terputus saat operasi yang membutuhkan pengiriman pesan langsung.
  *(Catatan: Untuk panggilan sinkron `GET /facilities/:id` dari `ticket-service`, kegagalan layanan ditangani dengan graceful degradation menjadi status `201 Created` dengan `verification_status: "PENDING_VERIFICATION"` alih-alih mengembalikan `503`.)*
* **Contoh Respons:**
  ```json
  {
    "type": "[https://laporfasilitas.local/errors/service-unavailable](https://laporfasilitas.local/errors/service-unavailable)",
    "title": "Service Unavailable",
    "status": 503,
    "detail": "Layanan dependensi sedang tidak dapat dijangkau sementara waktu.",
    "instance": "/tickets"
  }
  ```
* **Solusi:** Pastikan seluruh kontainer termasuk `rabbitmq` berjalan sehat menggunakan `docker compose ps`.