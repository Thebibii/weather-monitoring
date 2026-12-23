# Weather Monitoring & Subscription System
UAS Microservices Architecture (RPL-MSA01) - Group C.
> Status: skeleton dev. Fitur belum diimplementasikan; README ini akan
> dilengkapi seiring pengerjaan (studi kasus, fitur, stack, arsitektur,
> konfigurasi, cara menjalankan dan menguji).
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
- PostgreSQL lokal berjalan di port 5433.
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
