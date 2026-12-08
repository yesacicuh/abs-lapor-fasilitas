# Kesepakatan Kerja & Daftar Pembuatan Proyek — LaporFasilitas (TIK3181)

**Repository:** [https://github.com/yesacicuh/abs-lapor-fasilitas](https://github.com/yesacicuh/abs-lapor-fasilitas)  
**Stack Utama:** Node.js, Express, SQLite, RabbitMQ, Docker Compose, OpenTelemetry + Jaeger, RFC 9457

---

## Bagian 1: Kesepakatan Alur Kerja Git & Branching Tim

1. **Branch `main` Dilindungi (Protected):**
   * Dilarang melakukan `git push origin main` secara langsung.
   * Semua perubahan wajib digabungkan melalui **Pull Request (PR)** ke `main`.
   * Setiap PR wajib di-review dan di-**Approve** oleh minimal **1 anggota tim lain** sebelum di-merge.

2. **Pembagian Branch per Anggota:**
   * **Yedida:** `feat/ticket-service`
   * **Gracia:** `feat/facility-auth`
   * **Putri:** `infra/docker-ci`
   * **Julia:** `docs/api-eval`

3. **Standar Pesan Commit (Conventional Commits):**
   * `feat:` menambah fitur/endpoint baru (contoh: `feat: tambah endpoint POST /tickets`)
   * `fix:` memperbaiki bug/error
   * `docs:` menambah/memperbarui dokumentasi atau kontrak API
   * `test:` menambah skrip pengujian otomatis
   * `chore:` konfigurasi Docker, CI, atau dependency

4. **Perintah Mulai Kerja untuk Setiap Anggota:**

       git clone [https://github.com/yesacicuh/abs-lapor-fasilitas.git](https://github.com/yesacicuh/abs-lapor-fasilitas.git)
       cd abs-lapor-fasilitas
       git checkout -b <nama-branch-masing-masing>

---

## Bagian 2: Daftar Artefak & Fitur yang Harus Dibuat per Anggota

### 1. Yedida — Koordinator, Arsitek, & `ticket-service` (Service B)
**Branch:** `feat/ticket-service` | **Folder:** `services/ticket-service/` & `docs/adr/`

- [x] Buat repository GitHub (`yesacicuh/abs-lapor-fasilitas`) & struktur folder
- [x] Undang Gracia, Putri, dan Julia sebagai Collaborator
- [ ] Aktifkan aturan branch protection di `main`
- [ ] Tulis `docs/adr/0001-pemilihan-message-broker.md` (RabbitMQ untuk event `ticket.resolved`)
- [ ] Tulis `docs/adr/0002-strategi-autentikasi.md` (JWT stateless & role `user` / `admin`)
- [ ] Bangun `services/ticket-service/` + SQLite (`tickets.db`) + `.env.example`
- [ ] Pasang middleware verifikasi JWT & error Problem Details (`application/problem+json` RFC 9457)
- [ ] Buat 4 endpoint: `POST /tickets`, `GET /tickets`, `GET /tickets/:id`, `PATCH /tickets/:id/status`
- [ ] Pasang panggilan sinkron `GET /facilities/{id}` + timeout + retry + circuit breaker (`opossum`) dengan fallback `PENDING_VERIFICATION`
- [ ] Kirim event `ticket.resolved` ke RabbitMQ saat status tiket menjadi `RESOLVED`
- [ ] Pasang log JSON (`pino` + `correlation_id`) & OpenTelemetry tracing ke Jaeger
- [ ] Tulis minimal 2–3 test otomatis (`jest` + `supertest`) & review PR anggota tim

   ### 2. Gracia — Backend `facility-service` & Autentikasi (Service A)
   **Branch:** `feat/facility-auth` | **Folder:** `services/facility-service/`

   - [ ] Sepakati payload JWT (`id`, `username`, `role`: `user` / `admin`) & skema endpoint fasilitas
   - [ ] Bangun `services/facility-service/` + SQLite (`facilities.db`) + seed data awal user & fasilitas
   - [ ] Buat endpoint `POST /auth/login` (mengembalikan token JWT)
   - [ ] Buat endpoint `GET /facilities` dan `GET /facilities/:id` (serta `POST /facilities` untuk `admin`)
   - [ ] Pasang middleware JWT, error RFC 9457, log JSON (`pino`), & OpenTelemetry tracing
   - [ ] Buat `services/facility-service/Dockerfile` & minimal 2–3 test otomatis (`jest` + `supertest`)

### 3. Putri — Backend `notification-service` (Service C), Broker, Docker, & CI
**Branch:** `infra/docker-ci` | **Folder:** `services/notification-service/`, `compose.yaml`, & `.github/workflows/`

- [x] Sepakati format event `ticket.resolved` & nama exchange/queue RabbitMQ bersama Yedida & Julia
- [x] Bangun `services/notification-service/` + SQLite (`notifications.db`) dengan pencegahan duplikasi (*idempotency*)
- [x] Buat consumer RabbitMQ untuk event `ticket.resolved` & endpoint `GET /notifications`
- [x] Siapkan konfigurasi terpusat log JSON (`pino` + `correlation_id`) & OpenTelemetry (Jaeger) untuk semua service
- [x] Buat `Dockerfile` untuk `notification-service` & `ticket-service`
- [x] Susun `compose.yaml` di root repo (3 service + RabbitMQ + Jaeger dalam satu `docker compose up`)
- [x] Buat workflow GitHub Actions `.github/workflows/ci.yml` & minimal 2–3 test otomatis (`jest` + `supertest`)

### 4. Julia — Kontrak API, Dokumentasi Teknis, & Evaluasi Sistem
**Branch:** `docs/api-eval` | **Folder:** `docs/` & file dokumentasi root

- [ ] Susun spesifikasi OpenAPI 3.0 lengkap di `docs/api/openapi.yaml` (semua service, JWT, & RFC 9457)
- [ ] Susun spesifikasi AsyncAPI di `docs/api/asyncapi.yaml` untuk event `ticket.resolved`
- [ ] Tulis `README.md`, `docs/quickstart.md`, `docs/errors.md`, dan `CHANGELOG.md`
- [ ] Uji seluruh skenario sistem & simpan bukti tangkapan layar ke `docs/bukti/`
- [ ] Tulis analisis arsitektur & ketahanan sistem di `docs/evaluasi.md`
- [ ] Kumpulkan rekap penggunaan AI seluruh anggota kelompok dan susun di `docs/penggunaan-ai.md`