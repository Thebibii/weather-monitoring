# Weather Monitoring & Subscription System
UAS Microservices Architecture (RPL-MSA01) - Group C.
> Status: aplikasi dan stack Docker Compose sudah berjalan end to end.
> README ini masih akan dilengkapi (studi kasus, fitur, arsitektur,
> konfigurasi, dan dokumentasi API) sebelum pengumpulan.
## Rencana arsitektur
| Komponen | Teknologi | Port dev lokal | Tanggung jawab |
|---|---|---:|---|
| frontend | React | 5173 | Antarmuka gaya iOS; cuaca publik tanpa login |
| gateway | Express | 8080 | Single entry point; verifikasi JWT untuk route privat |
| weather-service | Laravel + MySQL | 8000 | Data Open-Meteo, cache cuaca terakhir, publish event |
| subscription-service | Express + PostgreSQL | 3001 | Auth/JWT, lokasi favorit, langganan, notifikasi |
| message broker | Redis Streams | 6379 | Event `weather.updated` (XADD, consumer group, XACK) |
Keputusan yang sudah dikunci:
- Favorit (bintang/bookmark) dipisah dari langganan notifikasi (lonceng/toggle).
- Cuaca publik tanpa login; login hanya untuk favorit dan langganan.
- Broker memakai Redis Streams, selaras dengan materi dosen.
- Fokus dev lokal di Windows dulu; Docker Compose untuk packaging/demo
  dikerjakan terakhir (Docker Engine ada di VM VirtualBox `ubuntu24-docker`).
Catatan lingkungan dev lokal:
- PostgreSQL Laragon untuk dev lokal berjalan di port 5432.
- MySQL dan Redis dari Laragon perlu dinyalakan saat mulai dipakai.
- `npm` di PowerShell terblokir execution policy; gunakan `npm.cmd`.
## Urutan pengerjaan
1. Skeleton repo (tahap ini)
2. Weather Service: endpoint cuaca Open-Meteo + simpan data terakhir
3. Subscription Service: auth/JWT, favorit, langganan
4. API Gateway: routing + JWT route privat, cuaca tetap publik
5. Event async Redis Streams: `weather.updated` -> notifikasi
6. Frontend React disambungkan ke Gateway saja
7. Resilience (timeout/retry/fallback) + structured logging
8. Testing end-to-end, simulasi kegagalan, dokumentasi, Docker Compose

## Menjalankan dengan Docker Compose

Prasyarat: Docker Engine dan Docker Compose v2.

1. Salin `.env.example` menjadi `.env`.
2. Ganti `APP_KEY`, password database, dan `JWT_SECRET` dengan nilai acak
   milik sendiri. Jangan commit `.env`.
3. Jalankan seluruh stack:

   ```bash
   docker compose up -d --build --wait
   ```

4. Buka `http://127.0.0.1:5173`. API Gateway juga tersedia di
   `http://127.0.0.1:8080`, sedangkan Weather Service, Subscription Service,
   MySQL, PostgreSQL, dan Redis hanya berkomunikasi lewat network internal
   Compose.
5. Periksa status dan log:

   ```bash
   docker compose ps
   docker compose logs -f
   ```

6. Hentikan stack tanpa menghapus data:

   ```bash
   docker compose down
   ```

Data MySQL, PostgreSQL, Redis Streams, dan storage Laravel disimpan di named
volume Compose, sehingga akun, favorit, langganan, notifikasi, snapshot cuaca,
dan event tetap ada setelah `docker compose down` lalu `up` lagi. Perintah
`docker compose down -v` menghapus volume dan hanya dipakai untuk pengujian
dari kondisi bersih.

Frontend memakai base API relatif `/api`; Vite Preview di container frontend
mem-proxy permintaan tersebut ke API Gateway. Pola penyajiannya mengikuti
project microservice sebelumnya: React di-build lalu dijalankan dengan
`vite preview`, sedangkan Weather Service Laravel memakai PHP 8.2 dan
`php artisan serve`. Browser tetap hanya berbicara ke API Gateway untuk
seluruh akses service.

## Pengujian dan simulasi kegagalan

Simulasi kegagalan satu service (Subscription Service mati, Weather Service
mati, dan event Redis Streams tertunda saat consumer mati) sudah dijalankan
terhadap stack Docker Compose dan diperiksa dari sisi API maupun browser.
Hasil, perintah reproduksi, dan keterbatasannya dicatat di
[docs/failure-simulation.md](docs/failure-simulation.md).
