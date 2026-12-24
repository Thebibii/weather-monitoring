# Weather Monitoring & Subscription System

UAS Microservices Architecture (RPL-MSA01) - Group C: Weather Monitoring &
Subscription System.

Aplikasi cuaca berbasis microservices: pengunjung dapat melihat dan mencari
cuaca tanpa login, sedangkan pengguna terdaftar dapat menyimpan lokasi
favorit, berlangganan notifikasi cuaca, dan menerima notifikasi di dalam
aplikasi setiap kali data cuaca lokasi langganannya diperbarui.

## Studi kasus

Group C meminta sistem pemantauan cuaca dan langganan dengan ketentuan:

- Landing page langsung menampilkan cuaca suatu lokasi tanpa autentikasi.
- Pencarian lokasi dengan suhu, kelembapan, kondisi, dan prakiraan cuaca.
- Pengguna terautentikasi dapat menyimpan lokasi favorit dan mengelola
  langganan notifikasi.
- Notifikasi cuaca di dalam aplikasi untuk lokasi yang dilangganan, dipicu
  event `weather.updated`.
- Bila API eksternal gagal, data terakhir tetap ditampilkan beserta waktu
  pembaruannya.
- Pembaruan data cuaca dapat dipicu manual (tombol Perbarui).
- Minimal dua microservice independen, dua bahasa pemrograman, dan dua
  DBMS berbeda, masing-masing service memiliki database sendiri.
- Frontend hanya mengakses service melalui API Gateway dengan autentikasi
  JWT.
- Komunikasi synchronous REST dan asynchronous event melalui message
  broker.
- Minimal dua resilience pattern, structured logging, Docker Compose,
  pengujian end-to-end, dan simulasi kegagalan yang didokumentasikan.

## Fitur

- **Cuaca publik tanpa login.** Halaman utama langsung menampilkan cuaca
  kota pembuka (preferensi terakhir pengguna, atau Kota Padang sebagai
  fallback pertama) lengkap dengan suhu, terasa seperti, kelembapan, angin,
  tekanan, prakiraan per jam 24 jam, dan prakiraan 7 hari dengan nama hari
  penuh.
- **Pencarian lokasi** dengan loading state, menggabungkan Open-Meteo
  Geocoding dan Nominatim (OpenStreetMap) khusus Indonesia, sehingga nama
  kota/kabupaten seperti Padang Panjang dan Tanah Datar ditemukan dengan
  wilayah yang benar.
- **Favorit dan langganan terpisah.** Bintang menyimpan lokasi sebagai
  favorit (bookmark); lonceng menyalakan langganan notifikasi untuk lokasi
  tersebut. Pengguna dapat menyimpan banyak lokasi tetapi hanya menerima
  notifikasi dari yang dilangganan.
- **Notifikasi dalam aplikasi** yang dibuat dari event `weather.updated`
  melalui Redis Streams, dengan badge jumlah belum dibaca yang sinkron
  antarhalaman, tandai satu/semua dibaca, dan perlindungan anti-duplikat.
- **Autentikasi JWT.** Register, login, profil, ubah nama, dan ganti
  password. Password disimpan sebagai hash bcrypt.
- **Preferensi kota terakhir (hybrid).** Kota pilihan eksplisit pengguna
  login disimpan per akun di database, kota tamu disimpan di browser,
  membuka link kota orang lain tidak menimpa preferensi, dan logout kembali
  ke preferensi tamu.
- **Fallback data terakhir.** Snapshot cuaca terakhir disimpan di MySQL;
  bila Open-Meteo gagal, data terakhir tetap disajikan dengan penanda
  `stale` dan waktu pembaruan.
- **Antarmuka gaya iOS** dengan liquid glass, ikon SVG Lucide, font Plus
  Jakarta Sans, top bar glass tanpa sidebar, menu yang hanya muncul setelah
  login, dan tema langit yang mengikuti kondisi/waktu kota aktif di semua
  halaman.
- **Degradasi terkendali.** Bila satu service mati, bagian lain tetap jalan
  dan pengguna melihat pesan yang jelas, bukan halaman rusak. Buktinya ada
  di [docs/failure-simulation.md](docs/failure-simulation.md).

## Technology stack

| Komponen | Teknologi | Port | Tanggung jawab |
|---|---|---:|---|
| frontend | React + Vite, shadcn/ui, Lucide | 5173 | Antarmuka; cuaca publik tanpa login |
| gateway | Express (Node.js) | 8080 | Single entry point, verifikasi JWT, policy akses, timeout/retry/circuit breaker, metrics, request-id |
| weather-service | Laravel 12, PHP 8.2, MySQL 8.0 | 8000 (internal) | Data Open-Meteo, geocoding hybrid, snapshot cuaca terakhir, publish event |
| subscription-service | Express (Node.js), PostgreSQL 16 | 3001 (internal) | Auth/JWT, favorit, langganan, notifikasi, preferensi kota, consumer event |
| message broker | Redis 7 Streams | 6379 (internal) | Event `weather.updated` (XADD, consumer group, XACK) |

Dua bahasa pemrograman (PHP dan JavaScript) dan dua DBMS (MySQL dan
PostgreSQL) dipakai sesuai ketentuan, dengan database terpisah per service:
Weather Service memiliki MySQL sendiri, Subscription Service memiliki
PostgreSQL sendiri, dan tidak ada service yang membaca database service
lain.

Alasan pemilihan:

- Laravel nyaman untuk HTTP client dengan timeout/retry ke Open-Meteo dan
  publish event; consumer yang berjalan terus lebih natural di Express.
- PostgreSQL cocok untuk relasi user-favorit-langganan-notifikasi-preferensi
  dan unique constraint anti-dobel (misalnya notifikasi idempoten per
  `(event_id, user_id)`).
- Redis Streams selaras dengan materi kuliah dan menyimpan log event dengan
  consumer group serta acknowledgement, berbeda dari Pub/Sub yang
  fire-and-forget.
- React dan Express adalah stack yang paling dikuasai selain Laravel,
  sehingga seluruh implementasi dapat dijelaskan saat pengujian.

## Arsitektur

```mermaid
flowchart LR
    Browser["Browser<br/>React + Vite"]
    Gateway["API Gateway<br/>Express :8080<br/>JWT, policy, circuit breaker"]
    Weather["Weather Service<br/>Laravel PHP 8.2"]
    Subscription["Subscription Service<br/>Express"]
    MySQL[("MySQL<br/>snapshot cuaca")]
    Postgres[("PostgreSQL<br/>user, favorit, langganan,<br/>notifikasi, preferensi")]
    Redis[("Redis Streams<br/>weather.updated")]
    OpenMeteo["Open-Meteo API<br/>+ Nominatim"]

    Browser -->|"REST /api (satu-satunya jalur)"| Gateway
    Gateway -->|REST| Weather
    Gateway -->|REST| Subscription
    Weather --> MySQL
    Weather -->|XADD event| Redis
    Redis -->|XREADGROUP + XACK| Subscription
    Subscription --> Postgres
    Weather -->|HTTPS| OpenMeteo
```

Penjelasan lengkap, alur request, alur event, dan keputusan teknis ada di
[docs/architecture.md](docs/architecture.md). Dokumentasi endpoint ada di
[docs/api.md](docs/api.md).

Prinsip yang dijaga:

- Frontend hanya berbicara ke API Gateway; service bisnis dan database
  tidak diekspos ke browser.
- Route cuaca dan pencarian bersifat publik; route favorit, langganan,
  notifikasi, profil, dan preferensi wajib JWT, diverifikasi di Gateway
  dan diverifikasi ulang di Subscription Service.
- Menyembunyikan menu sebelum login hanyalah UX; keamanan asli ada di JWT
  pada Gateway dan service.
- Identitas lokasi konsisten di kedua service dengan kunci
  `geo:<lat 3 desimal>,<lon 3 desimal>`, sehingga lokasi yang sama dari
  sumber geocoding berbeda tetap berbagi snapshot, favorit, dan event.

## Struktur repository

```text
.
|-- frontend/               React + Vite (halaman Cuaca, Favorit,
|                           Notifikasi, Profil, Login, Register)
|-- gateway/                API Gateway Express
|-- weather-service/        Weather Service Laravel + MySQL
|-- subscription-service/   Subscription Service Express + PostgreSQL
|-- docs/                   Arsitektur, API, pengujian, simulasi kegagalan
|-- docker-compose.yml      Seluruh stack dalam satu perintah
`-- .env.example            Contoh konfigurasi Compose (tanpa secret asli)
```

## Konfigurasi

Seluruh konfigurasi Compose dibaca dari file `.env` di root repository.
Salin `.env.example` menjadi `.env`, lalu ganti semua nilai rahasia dengan
nilai acak milik sendiri. Jangan commit `.env`.

| Variabel | Keterangan |
|---|---|
| `FRONTEND_PORT` | Port host frontend (default 5173) |
| `GATEWAY_PORT` | Port host API Gateway (default 8080) |
| `APP_KEY` | Application key Laravel Weather Service |
| `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_ROOT_PASSWORD` | Database Weather Service |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Database Subscription Service |
| `JWT_SECRET` | Secret penandatangan JWT, sama di Gateway dan Subscription Service |
| `JWT_EXPIRES_IN` | Masa berlaku JWT (default 7 hari) |
| `CORS_ORIGIN` | Origin frontend yang diizinkan Gateway, pisahkan dengan koma |
| `UPSTREAM_TIMEOUT_MS`, `UPSTREAM_RETRIES`, `RETRY_BASE_MS` | Timeout dan retry Gateway ke downstream |
| `BREAKER_THRESHOLD`, `BREAKER_RESET_MS` | Ambang dan masa half-open circuit breaker |
| `OPEN_METEO_TIMEOUT`, `OPEN_METEO_RETRY` | Timeout dan retry Weather Service ke Open-Meteo |

Setiap service juga mempunyai `.env.example` sendiri untuk menjalankan
service secara lokal di luar Docker.

## Menjalankan dengan Docker Compose

Prasyarat: Docker Engine dan Docker Compose v2.

1. Salin `.env.example` menjadi `.env` dan ganti `APP_KEY`, password
   database, serta `JWT_SECRET` dengan nilai acak milik sendiri.
2. Jalankan seluruh stack:

   ```bash
   docker compose up -d --build --wait
   ```

3. Buka `http://127.0.0.1:5173`. API Gateway juga tersedia di
   `http://127.0.0.1:8080`, sedangkan Weather Service, Subscription
   Service, MySQL, PostgreSQL, dan Redis hanya berkomunikasi lewat network
   internal Compose.
4. Periksa status dan log:

   ```bash
   docker compose ps
   docker compose logs -f
   ```

5. Hentikan stack tanpa menghapus data:

   ```bash
   docker compose down
   ```

Data MySQL, PostgreSQL, Redis Streams, dan storage Laravel disimpan di
named volume Compose, sehingga akun, favorit, langganan, notifikasi,
snapshot cuaca, dan event tetap ada setelah `docker compose down` lalu
`up` lagi. Perintah `docker compose down -v` menghapus volume dan hanya
dipakai untuk pengujian dari kondisi bersih.

Frontend memakai base API relatif `/api`; Vite Preview di container
frontend mem-proxy permintaan tersebut ke API Gateway. Pola penyajiannya
mengikuti project microservice sebelumnya: React di-build lalu dijalankan
dengan `vite preview`, sedangkan Weather Service Laravel memakai PHP 8.2
dan `php artisan serve`. Browser tetap hanya berbicara ke API Gateway untuk
seluruh akses service. Migrasi database berjalan otomatis saat container
service start, dan setiap service mempunyai healthcheck yang dipakai
`depends_on: condition: service_healthy`.

## Menjalankan untuk pengembangan lokal

Setiap komponen dapat dijalankan terpisah untuk pengembangan, dengan MySQL,
PostgreSQL, dan Redis lokal yang sudah menyala. Salin `.env.example` di
masing-masing folder service menjadi `.env` dan sesuaikan.

```bash
# Weather Service (Laravel, port 8000)
cd weather-service
composer install
php artisan migrate
php artisan serve --port=8000

# Subscription Service (Express, port 3001)
cd subscription-service
npm install
npm start

# API Gateway (Express, port 8080)
cd gateway
npm install
npm start

# Frontend (React + Vite, port 5173)
cd frontend
npm install
npm run dev
```

Di Windows PowerShell, gunakan `npm.cmd` bila `npm` terblokir execution
policy.

## Menguji

Test otomatis per komponen:

```bash
cd gateway && npm test              # routing, JWT, request-id, metrics, circuit breaker
cd subscription-service && npm test # auth, favorit, langganan, notifikasi, preferensi
cd weather-service && php artisan test
cd frontend && npm run build
```

Dokumentasi pengujian end-to-end (API dan browser langsung) ada di
[docs/testing.md](docs/testing.md). Simulasi kegagalan satu service
terhadap stack Docker Compose, termasuk hasil status/waktu dan tampilan
browser, ada di [docs/failure-simulation.md](docs/failure-simulation.md).

## Resilience dan observability

- **Timeout** di Gateway (default 12 detik) dan di Weather Service ke
  Open-Meteo (default 4 detik).
- **Retry** satu kali hanya untuk GET idempoten, dengan jeda dasar 150 ms.
- **Circuit breaker** per downstream di Gateway: 3 kegagalan beruntun
  membuka sirkuit, permintaan berikutnya langsung ditolak 503, dan setelah
  30 detik probe half-open boleh lewat untuk memulihkan jalur.
- **Snapshot fallback** cuaca terakhir dengan penanda `stale`.
- **Degradasi per kota** pada agregasi favorit: kegagalan cuaca satu kota
  tidak menggagalkan seluruh daftar.
- **Structured logging** JSON satu baris per event di ketiga service,
  dengan `X-Request-Id` yang diteruskan antar-service untuk menelusuri
  aktivitas dan kegagalan.
- **Health dan metrics**: `GET /health` melaporkan status kedua downstream,
  `GET /health/circuits` dan `GET /metrics` (format Prometheus) tersedia
  untuk pengguna login.

## Keterbatasan yang disadari

- Belum ada outbox pattern: bila Redis mati tepat setelah snapshot cuaca
  tersimpan, event bisa hilang. Consumer belum mengambil alih event pending
  dari consumer yang mati di tengah pemrosesan (belum ada XAUTOCLAIM dan
  dead letter).
- JWT berlaku 7 hari tanpa refresh token dan blacklist; logout bersifat
  stateless di sisi klien, dan token lama tetap berlaku setelah ganti
  password sampai kedaluwarsa.
- Belum ada lupa password dan verifikasi email karena membutuhkan layanan
  email dan berada di luar kebutuhan soal.
- Respons 502 pertama saat downstream mati masih lambat (sekitar 10-15
  detik) sebelum circuit breaker membuka; setelah terbuka, penolakan 503
  hanya beberapa milidetik.

## Keamanan repository

Repository ini tidak berisi API key, password, token, atau kredensial asli.
Semua contoh konfigurasi memakai placeholder di `.env.example`, dan file
`.env` diabaikan Git.
