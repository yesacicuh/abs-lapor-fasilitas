# Log Penggunaan AI — Proyek LaporFasilitas

Dokumen ini mencatat penggunaan asisten AI selama proses perancangan, pengembangan, pengujian, dan dokumentasi layanan **LaporFasilitas**.

## 1. Yedida (`ticket-service` & Arsitektur Sistem)

| Tahap Pengembangan | Prompt / Tujuan Penggunaan AI | Hasil yang Dihasilkan AI | Verifikasi & Modifikasi Manual |
| :--- | :--- | :--- | :--- |
| **Perancangan Arsitektur & ADR** | Membandingkan message broker (RabbitMQ vs Kafka) dan strategi autentikasi JWT stateless untuk kebutuhan skala proyek. | Draf struktur `0001-pemilihan-message-broker.md` dan `0002-strategi-autentikasi.md`. | Menyesuaikan konsekuensi arsitektur, pemilihan *topic exchange* RabbitMQ (`lapor.events`), serta pembagian peran `user` dan `admin`. |
| **Core REST API & Database** | Menyusun kerangka Express.js, skema SQLite mandiri (`tickets.db`), dan validasi alur status tiket (`OPEN` → `IN_PROGRESS` → `RESOLVED`). | Kode `src/app.js`, `src/db/database.js`, dan `src/routes/tickets.js`. | Memverifikasi seluruh endpoint mengembalikan format error RFC 9457 (`application/problem+json`) dan menguji alur status secara lokal. |
| **Ketahanan (Resilience)** | Mengimplementasikan panggilan sinkron ke `facility-service` dengan timeout, retry, dan Circuit Breaker (`opossum`). | Kode `src/services/facilityClient.js` dengan mekanisme fallback `PENDING_VERIFICATION`. | Menguji skenario saat `facility-service` mati agar sistem tetap merespons `201 Created` dan otomatis pulih (*auto-recover*) saat layanan kembali aktif. |
| **Event & Observabilitas** | Integrasi publisher RabbitMQ (`ticket.resolved`), structured logging JSON (`pino`), serta tracing OpenTelemetry. | Kode `src/services/rabbitmq.js`, `src/middlewares/correlation.js`, dan `src/tracing.js`. | Memastikan header `X-Correlation-ID` diteruskan dari request HTTP hingga ke payload event RabbitMQ dan log JSON. |
| **Testing, Docker & CI/CD** | Membuat 5 skenario automated test (`jest` + `supertest`), mock modul `uuid` ESM, `Dockerfile`, dan pipeline `.github/workflows/ci.yml`. | Kode `tests/tickets.test.js`, `jest.config.js`, `eslint.config.js`, dan `ci.yml`. | Menjalankan `npm test` dan `npm run lint` secara lokal hingga lolos 5/5 test dan memverifikasi status hijau pada GitHub Actions. |

---

## 2. Gracia (`facility-service`)
### Gracia Eka Putri Samino (`facility-service`)
- **Peran & Lingkup:** Pengembangan microservice `facility-service` (autentikasi JWT, master data fasilitas, error handling RFC 9457, observabilitas Pino & OpenTelemetry, serta automated testing & CI).
- **Tools AI yang Digunakan:** Gemini.
- **Contoh Prompt & Konteks Penggunaan:**
  - *Prompt:* "Bantu rancang skema SQLite mandiri untuk tabel `users` dan `facilities` beserta middleware autentikasi JWT dan error handler standar RFC 9457 (`application/problem+json`)."
  - *Prompt:* "Buat skenario automated test dengan Jest dan Supertest untuk menguji `POST /auth/login`, `GET /facilities/:id`, dan pembatasan role `admin` pada `POST /facilities`."
- **Verifikasi & Modifikasi Manual:**
  - Menyesuaikan struktur endpoint dan tipe respons agar selaras dengan kontrak `docs/openapi.yaml`.
  - Memastikan `JWT_SECRET` serta endpoint Jaeger OTLP (`http://jaeger:4318/v1/traces`) seragam dengan konfigurasi `compose.yaml`.
  - Menjalankan verifikasi lokal (`npm test`, `npm run lint`, dan simulasi endpoint dengan Supertest) sebelum melakukan *push*.

## 3. Putri (`notification-service`)
*(Diisi oleh Putri setelah PR `notification-service` selesai)*

## 4. Julia (Kontrak OpenAPI, AsyncAPI & Dokumentasi)
*(Diisi oleh Julia setelah PR dokumentasi selesai)*