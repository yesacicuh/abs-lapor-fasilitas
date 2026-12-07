# ADR 0001: Pemilihan RabbitMQ sebagai Message Broker untuk Komunikasi Asinkron

- **Status:** Accepted
- **Tanggal:** 2026-12-07
- **Penulis:** Yedida (Koordinator & Arsitek)

## Konteks
Pada sistem **LaporFasilitas**, ketika status tiket laporan berubah menjadi `RESOLVED` di `ticket-service`, sistem perlu mencatat dan mengirimkan notifikasi melalui `notification-service`. Jika pengiriman notifikasi dilakukan secara sinkron lewat HTTP request, gangguan sementara pada `notification-service` akan menghambat respons perubahan status tiket dan berisiko menghilangkan riwayat notifikasi.

## Keputusan
Kami memilih **RabbitMQ** (protokol AMQP 0-9-1) sebagai message broker untuk pertukaran event asinkron `ticket.resolved` dengan konfigurasi berikut:
- **Exchange:** `laporfasilitas.events` (tipe `topic`, `durable: true`)
- **Routing Key:** `ticket.resolved`
- **Queue:** `notification.ticket_resolved` (`durable: true`)
- **Payload Event:** Menyertakan `event_id` (UUID) dan `correlation_id` untuk mendukung *idempotency* pada consumer dan pelacakan lintas layanan (*distributed tracing*).

## Alternatif yang Dipertimbangkan
1. **HTTP Webhook / REST Sinkron:** Ditolak karena menciptakan ketergantungan ketat (*tight coupling*) dan tidak memiliki mekanisme antrean ulang bawaan jika consumer sedang down.
2. **Apache Kafka:** Ditolak karena kebutuhan sumber daya RAM/CPU yang besar untuk dijalankan bersamaan dengan 3 layanan Node.js dan Jaeger dalam satu lingkungan Docker Compose lokal.
3. **Redis Pub/Sub:** Ditolak karena sifatnya *fire-and-forget* tanpa jaminan persistensi pesan (*acknowledgment*) apabila `notification-service` mengalami restart.

## Konsekuensi
- **Positif:** `ticket-service` dapat merespons klien dengan cepat setelah pesan masuk ke broker, pesan tetap aman di antrean saat consumer down, serta tersedia RabbitMQ Management UI (port `15672`) untuk memantau antrean saat demo.
- **Negatif:** Membutuhkan implementasi *idempotency check* (berbasis `event_id` unik di SQLite) pada `notification-service` karena RabbitMQ menerapkan jaminan pengiriman *at-least-once*.