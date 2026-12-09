# LaporFasilitas — Sistem Pelaporan & Pemeliharaan Fasilitas Kampus (TIK3181)

**LaporFasilitas** adalah sistem backend terdistribusi berbasis arsitektur **Microservices** untuk melaporkan, memverifikasi, memantau penanganan kerusakan fasilitas kampus, serta mengirimkan notifikasi penyelesaian secara asinkron.

## Arsitektur & Pola Komunikasi

Sistem menerapkan pola komunikasi **Hybrid (Sinkron + Asinkron)** dengan standar ketahanan (*resilience*) dan observabilitas terdistribusi:

* **Komunikasi Sinkron (REST/JSON + Circuit Breaker):** Saat pelapor membuat tiket baru (`POST /tickets`), `ticket-service` memvalidasi keberadaan dan status fasilitas ke `facility-service` (`GET /facilities/{id}`) menggunakan mekanisme *timeout*, *retry*, dan *circuit breaker* (`opossum`). Jika `facility-service` sedang tidak tersedia, tiket tetap diterima (`201 Created`) dengan status `PENDING_VERIFICATION`.
* **Komunikasi Asinkron (Event-Driven via RabbitMQ):** Saat petugas (`admin`) memperbarui status tiket menjadi `RESOLVED` (`PATCH /tickets/{id}/status`), `ticket-service` menerbitkan event `ticket.resolved` ke exchange `laporfasilitas.events`. `notification-service` mengonsumsi pesan dari queue `notification.ticket_resolved` secara idempoten (anti-duplikasi berdasarkan `ticket_id`).
* **Keamanan & Kontrak Error:** Autentikasi menggunakan **JWT stateless** (`HS256`) dengan pembagian peran `user` dan `admin`. Seluruh respons error mematuhi standar **RFC 9457 Problem Details** (`application/problem+json`).
* **Observabilitas:** Setiap request membawa header `X-Correlation-ID` yang dicatat ke log JSON terstruktur (`pino`) dan dilacak lintas layanan menggunakan **OpenTelemetry + Jaeger**.

## Pembagian Layanan & Tim Pengembang

| Service / Artefak | Port Lokal | Tanggung Jawab Utama | Penanggung Jawab |
| :--- | :--- | :--- | :--- |
| **`facility-service`** (Service A) | `3001` | Autentikasi JWT (`POST /auth/login`) & master data fasilitas (`/facilities`) | Gracia |
| **`ticket-service`** (Service B) | `3002` | Manajemen tiket laporan (`/tickets`), circuit breaker, & publisher event | Yedida |
| **`notification-service`** (Service C) | `3003` | Consumer RabbitMQ (`ticket.resolved`) & riwayat notifikasi (`/notifications`) | Putri |
| **RabbitMQ** | `5672` / `15672` | Message broker AMQP & Management UI | Putri |
| **Jaeger** | `16686` | Distributed tracing UI (OpenTelemetry OTLP HTTP) | Putri & Yedida |
| **Kontrak API & Dokumentasi** | — | OpenAPI 3.0, AsyncAPI 2.6, panduan, pengujian E2E, & evaluasi | Julia / Yedida |

## Struktur Direktori Proyek

```text
abs-lapor-fasilitas/
├── .github/workflows/ci.yml      # Pipeline CI GitHub Actions (ESLint & Unit Test)
├── docs/
│   ├── adr/                      # Architecture Decision Records (RabbitMQ & JWT)
│   ├── api/
│   │   ├── openapi.yaml          # Spesifikasi REST API (OpenAPI 3.0.3)
│   │   └── asyncapi.yaml         # Spesifikasi Event RabbitMQ (AsyncAPI 2.6.0)
│   ├── bukti/                    # Tangkapan layar pengujian End-to-End & ketahanan
│   ├── errors.md                 # Katalog error standar RFC 9457
│   ├── evaluasi.md               # Analisis arsitektur, ketahanan, & keterbatasan
│   ├── penggunaan-ai.md          # Rekapitulasi penggunaan AI seluruh anggota tim
│   └── quickstart.md             # Panduan instalasi & pengujian cepat
├── services/
│   ├── facility-service/         # Microservice A (Express + SQLite)
│   ├── ticket-service/           # Microservice B (Express + SQLite + Opossum + AMQP)
│   └── notification-service/     # Microservice C (Express + sql.js + AMQP Consumer)
├── .env.example                  # Template variabel lingkungan
├── CHANGELOG.md                  # Catatan riwayat rilis & perubahan proyek
├── compose.yaml                  # Orkestrasi seluruh layanan dengan Docker Compose
└── README.md