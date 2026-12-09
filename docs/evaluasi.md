# Evaluasi Arsitektur, Ketahanan, & Keterbatasan Sistem — LaporFasilitas

## 1. Evaluasi Pola Komunikasi Hybrid (Sinkron vs. Asinkron)

Sistem **LaporFasilitas** menggabungkan komunikasi sinkron (REST/JSON) dan asinkron (AMQP/RabbitMQ) berdasarkan karakteristik proses bisnisnya:

* **Komunikasi Sinkron (`ticket-service` -> `facility-service`):** Digunakan saat pembuatan tiket (`POST /tickets`) karena sistem membutuhkan konfirmasi langsung apakah `facility_id` valid dan terdaftar. Latensi rendah dan respons langsung dibutuhkan agar pelapor segera mendapat kepastian status verifikasi.
* **Komunikasi Asinkron (`ticket-service` -> RabbitMQ -> `notification-service`):** Digunakan saat penyelesaian tiket (`PATCH /tickets/:id/status` menjadi `RESOLVED`). Pengiriman notifikasi bersifat *event-driven* sehingga `ticket-service` tidak perlu menunggu `notification-service` selesai menulis ke database sebelum membalas respons admin (*loose coupling*). Jika `notification-service` sedang restart, pesan tetap aman tersimpan di queue `notification.ticket_resolved` (`durable: true`).

## 2. Evaluasi Ketahanan (*Resilience*) & Toleransi Kesalahan

1. **Circuit Breaker & Graceful Degradation (`opossum`):**
   * Panggilan sinkron `GET /facilities/:id` dilindungi *timeout* (2–3 detik), *retry* maksimal 2 kali, dan *circuit breaker*.
   * **Hasil Pengujian:** Ketika `facility-service` dihentikan (`docker compose stop facility-service`), `ticket-service` tidak mengalami *cascading failure* atau mengembalikan error `500/503`. Sistem melakukan *fallback* dengan tetap menerima laporan tiket (`201 Created`) dan menandainya sebagai `PENDING_VERIFICATION`, lalu otomatis pulih (*half-open* -> *closed*) setelah `facility-service` kembali aktif.
2. **Idempotency pada Consumer (`notification-service`):**
   * Tabel `notifications` menerapkan constraint `UNIQUE` pada kolom `ticket_id` dan menyisipkan data menggunakan `INSERT OR IGNORE`.
   * **Hasil Pengujian:** Pengiriman ulang event `ticket.resolved` dengan `ticket_id` yang sama tidak menghasilkan notifikasi ganda dan pesan tetap di-`ack` agar tidak memicu *infinite redelivery loop* di RabbitMQ.

## 3. Evaluasi Observabilitas & Standarisasi Kontrak

* **Pelacakan Lintas Layanan:** Header `X-Correlation-ID` diteruskan dari request HTTP masuk, ke panggilan REST antar-service, hingga ke header pesan AMQP (`x-correlation-id`), sehingga jejak eksekusi dapat ditelusuri secara utuh di log JSON (`pino`) maupun Jaeger UI (`http://localhost:16686`).
* **Konsistensi Error RFC 9457:** Seluruh layanan mengembalikan `application/problem+json` dengan struktur seragam (`type`, `title`, `status`, `detail`, `instance`), memudahkan sisi klien membedakan kesalahan validasi (`400`), autentikasi (`401`), otorisasi (`403`), maupun resource tidak ditemukan (`404`).

## 4. Keterbatasan Sistem & Rencana Pengembangan

* **Keterbatasan Saat Ini:**
  1. Setiap layanan masih menggunakan SQLite lokal di dalam volume kontainer, sehingga belum mendukung *horizontal scaling* multi-replika untuk layanan yang sama.
  2. Tiket dengan status `PENDING_VERIFICATION` belum memiliki *background reconciliation job* otomatis untuk memverifikasi ulang setelah `facility-service` pulih.
  3. Belum tersedia *Dead Letter Exchange (DLX)* khusus untuk menampung pesan RabbitMQ yang gagal diproses karena format JSON rusak.
* **Rencana Pengembangan:** Migrasi penyimpanan ke PostgreSQL terkelola per service, penambahan *worker* rekonsiliasi status `PENDING_VERIFICATION`, serta konfigurasi DLX pada RabbitMQ.