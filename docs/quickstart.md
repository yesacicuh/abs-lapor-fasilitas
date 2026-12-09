# Panduan Memulai Cepat (Quickstart Guide)

Dokumen ini menjelaskan langkah-langkah menjalankan seluruh microservice **LaporFasilitas** dari kondisi awal (*clean clone*) hingga pengujian alur utama dan simulasi ketahanan sistem.

## 1. Prasyarat Perangkat Lunak

* **Docker Desktop** (atau Docker Engine + Docker Compose v2)
* **Git**
* **Node.js v20+** (opsional, hanya jika menjalankan unit test secara lokal di luar kontainer)
* **PowerShell**, **cURL**, atau **Postman** untuk pengujian endpoint API

## 2. Instalasi & Menjalankan Layanan

1. **Clone repository dan masuk ke direktori proyek:**
   ```bash
   git clone [https://github.com/yesacicuh/abs-lapor-fasilitas.git](https://github.com/yesacicuh/abs-lapor-fasilitas.git)
   cd abs-lapor-fasilitas