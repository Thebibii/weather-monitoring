# Arsitektur Sistem

Dokumen ini menjelaskan arsitektur Weather Monitoring & Subscription System
(Group C), alur request dan event, serta alasan keputusan teknisnya.

## Diagram arsitektur

```mermaid
flowchart LR
    subgraph Client
        Browser["Browser<br/>React + Vite :5173"]
    end

    subgraph Compose["Docker Compose network (internal)"]
        Gateway["API Gateway<br/>Express :8080"]
        Weather["Weather Service<br/>Laravel PHP 8.2 :8000"]
        Subscription["Subscription Service<br/>Express :3001"]
        MySQL[("MySQL 8.0<br/>weather_db")]
        Postgres[("PostgreSQL 16<br/>subscription_db")]
        Redis[("Redis 7 Streams<br/>weather.updated")]
    end

    OpenMeteo["Open-Meteo<br/>Forecast + Geocoding"]
    Nominatim["Nominatim<br/>OpenStreetMap"]

    Browser -->|"REST /api"| Gateway
    Gateway -->|"REST, JWT diverifikasi"| Weather
    Gateway -->|"REST, JWT diteruskan"| Subscription
    Weather --> MySQL
    Subscription --> Postgres
    Weather -->|"XADD weather.updated"| Redis
    Redis -->|"XREADGROUP, XACK"| Subscription
    Weather -->|HTTPS timeout/retry| OpenMeteo
    Weather -->|HTTPS| Nominatim
```

Hanya frontend (5173) dan API Gateway (8080) yang dipublish ke host.
Weather Service, Subscription Service, kedua database, dan Redis hanya
dapat dijangkau lewat network internal Compose.

## Komponen dan tanggung jawab

### Frontend (React + Vite)

- Halaman Cuaca (publik), Favorit, Notifikasi, Profil, Login, dan Register
  dipisah dengan React Router. Menu aplikasi hanya muncul setelah login;
  tamu hanya melihat tombol Masuk dan Daftar.
- Seluruh pengambilan data melewati API Gateway. Client API dipisah per
  resource (`weather`, `auth`, `favorites`, `notifications`,
  `preferences`) dengan pembungkus fetch bersama yang menangani token,
  timeout, error, dan `X-Request-Id`.
- Lokasi eksplisit hidup di URL query parameter agar refresh, Back/Forward,
  berbagi link, dan kembali setelah login mempertahankan kota yang sama.
- Preferensi kota terakhir bersifat hybrid: akun login menyimpannya di
  backend per akun, tamu menyimpannya di `localStorage` browser, dan Kota
  Padang hanya fallback pertama.

### API Gateway (Express)

- Single entry point untuk seluruh akses frontend ke service.
- Policy akses dibaca dari atas ke bawah: cuaca dan pencarian publik,
  register/login publik, sisanya wajib JWT. Permintaan privat tanpa token
  sah ditolak 401 di Gateway dan downstream tidak dipanggil.
- Header `Authorization` dan `X-Request-Id` diteruskan ke downstream.
- Resilience: timeout upstream, retry satu kali untuk GET idempoten, dan
  circuit breaker per downstream (ambang 3 kegagalan, half-open setelah 30
  detik).
- Agregasi `GET /api/favorites/weather`: mengambil favorit dari Subscription
  Service lalu cuaca tiap kota dari Weather Service secara paralel.
  Kegagalan cuaca satu kota menghasilkan `weather: null` dan
  `weather_error` untuk kota itu saja.
- Observability: access log dan log proxy terstruktur JSON, `GET /health`
  gabungan, `GET /health/circuits`, dan `GET /metrics` format Prometheus.
- Rate limit untuk endpoint login dan register.

### Weather Service (Laravel + MySQL)

- Mengonsumsi Open-Meteo Forecast API dan menyimpan cuaca terakhir sebagai
  snapshot di MySQL (`weather_snapshots`).
- Snapshot berumur di bawah 15 menit disajikan dari cache; `refresh=1` atau
  snapshot basi memicu pengambilan data baru. Bila Open-Meteo gagal tetapi
  snapshot lama ada, data terakhir dikembalikan dengan `meta.stale: true`;
  502 hanya bila belum ada snapshot sama sekali.
- Pencarian lokasi menggabungkan Open-Meteo Geocoding, Nominatim khusus
  Indonesia, dan daftar kurasi kota/kabupaten Sumatera Barat, lalu
  mengurutkan hasil berdasarkan kecocokan nama, status administratif, dan
  populasi. Hasil pencarian di-cache 10 menit.
- Setelah data baru tersimpan, service meng-append event `weather.updated`
  ke Redis Streams. Kegagalan publish dicatat di log dan tidak menggagalkan
  respons cuaca.
- Layering mengikuti pola project microservice sebelumnya: client eksternal,
  service, form request, exception domain, dan middleware request-id.

### Subscription Service (Express + PostgreSQL)

- Register, login, profil, ubah nama, dan ganti password. Password disimpan
  sebagai hash bcrypt; JWT diterbitkan di service ini dan diverifikasi di
  Gateway maupun di service sendiri.
- Mengelola lokasi favorit, langganan notifikasi per favorit, notifikasi,
  dan preferensi kota terakhir per akun.
- Consumer Redis Streams dengan consumer group: membaca event
  `weather.updated`, membuat notifikasi untuk langganan aktif pada lokasi
  yang sama, lalu `XACK`. Notifikasi idempoten lewat unique
  `(event_id, user_id)` dan dilindungi anti-duplikat 5 menit.
- Layering route-controller-service-repository dengan envelope respons
  `{message, data, meta}` dan structured logging JSON.

### Redis Streams (message broker)

- Stream `weather.updated` menyimpan log event secara persisten
  (`--appendonly yes` dan named volume).
- Consumer group `subscription-service` memastikan event yang diterbitkan
  saat consumer mati tetap terkirim setelah consumer hidup lagi, berbeda
  dari Pub/Sub yang fire-and-forget.
- Redis Streams dipilih karena selaras dengan materi kuliah; ketentuan soal
  hanya mewajibkan REST plus minimal satu event asynchronous melalui message
  broker.

## Alur request cuaca publik

1. Browser membuka halaman utama dan meminta cuaca ke
   `GET /api/weather/current` lewat Gateway, tanpa token.
2. Policy Gateway mengizinkan route publik dan meneruskannya ke Weather
   Service dengan `X-Request-Id`.
3. Weather Service memeriksa snapshot MySQL. Snapshot segar langsung
   dikembalikan; snapshot basi atau `refresh=1` memicu panggilan Open-Meteo
   dengan timeout dan retry.
4. Data baru disimpan sebagai snapshot, lalu event `weather.updated`
   di-append ke Redis Streams.
5. Respons berisi lokasi, cuaca saat ini, prakiraan per jam dan harian,
   serta `meta.source`, `meta.stale`, dan `meta.fetched_at`.

## Alur event notifikasi

1. Refresh cuaca menyimpan snapshot baru di Weather Service.
2. Weather Service `XADD` event `weather.updated` berisi `event_id`,
   `location_key`, nama lokasi, koordinat, suhu, kelembapan, kondisi,
   `observed_at`, dan `fetched_at`.
3. Subscription Service membaca event lewat `XREADGROUP`.
4. Untuk setiap langganan aktif pada `location_key` yang sama, service
   membuat notifikasi di PostgreSQL secara idempoten.
5. Setelah notifikasi tersimpan, consumer `XACK`. Bila consumer mati sebelum
   `XACK`, event tetap pending dan dapat diproses lagi; bila consumer mati
   sebelum event diterbitkan, event menunggu di stream (lag) dan diproses
   setelah consumer hidup.

Bukti alur ini saat consumer dimatikan ada di
[failure-simulation.md](failure-simulation.md) skenario 3.

## Alur autentikasi

1. Register/login diteruskan Gateway ke Subscription Service.
2. Subscription Service memverifikasi password terhadap hash bcrypt dan
   menerbitkan JWT berlaku 7 hari.
3. Frontend menyimpan token dan mengirimkannya sebagai
   `Authorization: Bearer <token>` untuk route privat.
4. Gateway memverifikasi JWT sebelum meneruskan permintaan; Subscription
   Service memverifikasi ulang di middleware-nya sendiri.
5. Logout bersifat stateless: klien membuang token.

Kegagalan layanan akun (502/503) tidak dianggap logout oleh frontend; token
hanya dibuang bila server menjawab 401. Lihat skenario 1 di
[failure-simulation.md](failure-simulation.md).

## Identitas lokasi

Kunci lokasi selalu `geo:<lat 3 desimal>,<lon 3 desimal>` di Weather Service
dan Subscription Service. Dengan begitu lokasi yang sama dari Open-Meteo
dan Nominatim berbagi snapshot, favorit, langganan, preferensi, dan event
yang sama, walaupun ID provider-nya berbeda.

## Deployment

Seluruh komponen dijalankan dengan Docker Compose: tujuh service
(frontend, gateway, weather-service, subscription-service, mysql, postgres,
redis), healthcheck per service, `depends_on: condition: service_healthy`,
dan named volume untuk MySQL, PostgreSQL, Redis, dan storage Laravel.
Migrasi database berjalan otomatis saat container service start.

Pola penyajian mengikuti project microservice sebelumnya: frontend React
di-build lalu dijalankan dengan `vite preview` yang mem-proxy `/api` ke
Gateway, dan Weather Service Laravel memakai PHP 8.2 (sesuai PHP
pengembangan) dengan `php artisan serve`. Tidak ada Nginx atau Apache
karena tidak diwajibkan soal dan tidak dipakai pola sebelumnya; browser
tetap hanya berbicara ke API Gateway.

## Keputusan teknis dan trade-off

| Keputusan | Alasan | Trade-off |
|---|---|---|
| Gateway sebagai satu-satunya jalur frontend | Service internal tidak diekspos, autentikasi dan resilience terpusat, kontrak API stabil saat service berubah | Gateway menjadi titik yang harus selalu hidup; dimitigasi healthcheck dan restart policy |
| JWT diterbitkan Subscription Service, diverifikasi Gateway | Kepemilikan data user ada di Subscription Service; Gateway cukup memverifikasi | Secret harus sama di dua tempat; token tidak bisa dicabut sebelum kedaluwarsa |
| Redis Streams, bukan Pub/Sub atau RabbitMQ | Selaras materi kuliah; event tersimpan dengan consumer group dan ack | Belum ada dead letter dan XAUTOCLAIM |
| Snapshot cuaca 15 menit | Cuaca tidak berubah tiap detik; menghemat panggilan API eksternal dan menjadi fallback saat API gagal | Data dapat tertinggal sampai 15 menit tanpa refresh manual |
| Geocoding hybrid Open-Meteo + Nominatim | Nama kota/kabupaten Indonesia ditemukan dengan wilayah yang benar | Dua sumber eksternal yang harus dinormalisasi dan dideduplikasi |
| Agregasi favorit di Gateway | Satu permintaan frontend untuk daftar favorit beserta cuacanya, degradasi per kota | Jalur agregasi tidak melewati circuit breaker proxy |
| Vite Preview dan `php artisan serve` di Docker | Mengikuti pola project sebelumnya dan mudah dijelaskan | Bukan web server production kelas Nginx/Apache |
