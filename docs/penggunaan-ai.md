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

## 3. Mathilda (`notification-service`)
### Mathilda — Backend `notification-service`, Message Broker, Docker, & CI/CD
* **AI Tool yang Digunakan:** Gemini
* **Area Pemanfaatan AI:**
  1. **Arsitektur & Consumer `notification-service`:** Menyusun kerangka dasar REST API Express (ES Modules), endpoint `GET /notifications` beserta filter query (`reporter_id`, `ticket_id`), dan implementasi RabbitMQ consumer (`amqplib`) untuk event `ticket.resolved` dengan mekanisme koneksi ulang otomatis (*auto-retry*).
  2. **Database & *Idempotency*:** Merancang skema tabel SQLite dan logika pencegahan duplikasi (*idempotency*) menggunakan `INSERT OR IGNORE` pada kolom `ticket_id` serta migrasi ke `sql.js` agar kompatibel lintas sistem operasi tanpa dependensi binary native C++.
  3. **Observabilitas & Error Handling:** Mengimplementasikan format *error response* standar RFC 9457 (`application/problem+json`), *structured JSON logging* menggunakan `pino` yang menyertakan `correlation_id`, serta konfigurasi OpenTelemetry exporter menuju Jaeger.
  4. **Orkestrasi Container & GitHub Actions CI:** Menyusun `Dockerfile`, mengintegrasikan 5 layanan utama (`facility-service`, `ticket-service`, `notification-service`, `rabbitmq`, dan `jaeger`) di dalam `compose.yaml`, serta menulis skrip pengujian otomatis menggunakan `node:test` dan `supertest` pada `.github/workflows/ci.yml`.
* **Verifikasi & Modifikasi Mandiri:**
  * Menyelaraskan konfigurasi `.env.example`, `JWT_SECRET`, port, serta kontrak event RabbitMQ bersama anggota tim pengembang `facility-service` dan `ticket-service`.
  * Melakukan *debugging* dan perbaikan mandiri atas kendala *segmentation fault* (exit code `139`) di runner Linux GitHub Actions dengan mengganti `better-sqlite3` + Jest menjadi `sql.js` + `node --test`, serta membersihkan artefak runtime SQLite (`.db-shm`, `.db-wal`) dari tracking Git.
  * Memverifikasi secara langsung hasil eksekusi `npm run lint`, 4/4 skenario `npm test` (penyimpanan event, *idempotency*, filter `GET /notifications`, dan RFC 9457 404), serta kelulusan status pengecekan di GitHub Actions CI.

## 4. Julia (Kontrak OpenAPI, AsyncAPI, & Dokumentasi Sistem)
- **Peran & Lingkup:** Penyusunan kontrak API (`docs/api/openapi.yaml` & `docs/api/asyncapi.yaml`), dokumentasi utama (`README.md`, `docs/quickstart.md`, `docs/errors.md`, `CHANGELOG.md`), pengujian End-to-End, serta analisis evaluasi arsitektur (`docs/evaluasi.md`).
- **Tools AI yang Digunakan:** Gemini.
- **Contoh Prompt & Konteks Penggunaan:**
  - *Prompt:* "Susun spesifikasi OpenAPI 3.0.3 (`docs/api/openapi.yaml`) untuk seluruh endpoint `facility-service`, `ticket-service`, dan `notification-service` lengkap dengan skema keamanan JWT Bearer dan error RFC 9457 (`application/problem+json`)."
  - *Prompt:* "Buat spesifikasi AsyncAPI 2.6.0 (`docs/api/asyncapi.yaml`) untuk broker RabbitMQ dan event `ticket.resolved` yang selaras dengan implementasi `notification-service`."
- **Verifikasi & Modifikasi Manual:**
  - Menyelaraskan nama exchange (`laporfasilitas.events`) dan antrean (`notification.ticket_resolved`) agar cocok dengan kode `services/notification-service/src/mq/consumer.js`.
  - Memvalidasi seluruh contoh request/respons dan ketahanan *circuit breaker* melalui pengujian E2E pada Docker Compose serta mendokumentasikan hasilnya pada `docs/evaluasi.md` dan `docs/bukti/`.