# Changelog

Seluruh perubahan penting pada proyek **LaporFasilitas (TIK3181)** didokumentasikan dalam file ini mengikuti format [Keep a Changelog](https://keepachangelog.com/id-ID/1.0.0/) dan standar [Conventional Commits](https://www.conventionalcommits.org/).

## [1.0.0] - 2026-12-09

### Added (`feat`)
* **Struktur Monorepo & ADR:** Inisialisasi struktur repository `abs-lapor-fasilitas`, aturan perlindungan branch `main`, serta Architecture Decision Records (`0001-pemilihan-message-broker.md` dan `0002-strategi-autentikasi.md`).
* **`facility-service` (Service A):** Implementasi endpoint autentikasi `POST /auth/login` (JWT HS256 dengan klaim `user` dan `admin`), manajemen data fasilitas (`GET /facilities`, `GET /facilities/:id`, `POST /facilities`), database SQLite mandiri, serta seed data awal.
* **`ticket-service` (Service B):** Implementasi endpoint `POST /tickets`, `GET /tickets`, `GET /tickets/:id`, dan `PATCH /tickets/:id/status` dengan validasi sinkron ke `facility-service`, proteksi *timeout*, *retry*, *circuit breaker* (`opossum`) dengan fallback `PENDING_VERIFICATION`, serta publisher event `ticket.resolved` ke RabbitMQ.
* **`notification-service` (Service C):** Implementasi consumer RabbitMQ pada exchange `laporfasilitas.events` (queue `notification.ticket_resolved`), penyimpanan idempoten berbasis `ticket_id`, dan endpoint `GET /notifications` dengan dukungan filter `reporter_id` dan `ticket_id`.
* **Observabilitas & Standar Error:** Middleware `X-Correlation-ID`, logging terstruktur JSON (`pino`), *distributed tracing* OpenTelemetry ke Jaeger, serta format error terpadu RFC 9457 (`application/problem+json`).
* **Kontrak API & Dokumentasi:** Penyusunan `docs/api/openapi.yaml` (OpenAPI 3.0.3), `docs/api/asyncapi.yaml` (AsyncAPI 2.6.0), `README.md`, `docs/quickstart.md`, `docs/errors.md`, `docs/evaluasi.md`, dan `docs/penggunaan-ai.md`.

### Changed & Fixed (`fix` / `chore`)
* **Infrastruktur Docker & CI/CD:** Penambahan `Dockerfile` untuk setiap microservice, orkestrasi penuh pada `compose.yaml` (3 service + RabbitMQ + Jaeger), dan pipeline otomatis GitHub Actions (`.github/workflows/ci.yml`).
* **Perbaikan Driver SQLite & Test Runner pada CI Linux:** Mengganti `better-sqlite3` dan `jest` pada `notification-service` dengan `sql.js` (WebAssembly) serta test runner bawaan `node --test` untuk mengatasi crash `SIGSEGV (exit code 139)` pada lingkungan Linux CI.