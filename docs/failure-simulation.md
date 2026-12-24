# Simulasi Kegagalan (Failure Simulation)

Dokumen ini mencatat simulasi kegagalan satu service pada stack Docker
Compose Weather Monitoring & Subscription System. Simulasi dijalankan pada
24 Desember 2026 terhadap stack yang berjalan penuh (frontend, API Gateway,
Weather Service, Subscription Service, MySQL, PostgreSQL, Redis), memakai
akun sementara yang dibuat khusus untuk pengujian lalu dihapus setelahnya.
Setiap skenario diperiksa dari dua sisi: respons API lewat API Gateway dan
tampilan langsung di browser sebagai pengguna biasa.

Tujuannya membuktikan tiga hal:

1. Kegagalan satu service tidak menjatuhkan seluruh aplikasi
   (graceful degradation).
2. Circuit breaker di API Gateway menghentikan permintaan ke service yang
   mati dan menolak dengan cepat, lalu membuka jalan pemulihan lewat
   half-open probe.
3. Event `weather.updated` di Redis Streams tidak hilang ketika consumer
   (Subscription Service) sedang mati.

## Prasyarat dan baseline

Stack dijalankan dari kondisi bersih:

```bash
docker compose up -d --build --wait
docker compose ps
```

Ketujuh container berstatus `healthy`. Hanya frontend (5173) dan API
Gateway (8080) yang dipublish ke host; service lain hanya lewat network
internal Compose.

Baseline sebelum simulasi, dengan akun sementara yang mempunyai favorit dan
langganan aktif untuk Padang Panjang dan Kota Bukittinggi:

| Pemeriksaan | Hasil |
|---|---|
| Refresh cuaca Padang Panjang lewat Gateway | 200, 1.444 ms |
| Daftar notifikasi | 200, 1 belum dibaca |
| `GET /health` Gateway | 200, `ok`, Weather `ok`, Subscription `ok` |
| Redis Stream `weather.updated` | panjang 4, pending 0, lag 0 |
| Circuit breaker kedua downstream | `closed`, kegagalan 0, ambang 3, reset 30.000 ms |
| Browser | Favorit, Notifikasi, dan Profil tampil normal |

## Skenario 1: Subscription Service dimatikan

Perintah:

```bash
docker compose stop subscription-service
```

Hasil API lewat Gateway:

| Permintaan | Status | Waktu | Keterangan |
|---|---:|---:|---|
| Cuaca publik Padang Panjang | 200 | 101 ms | Weather Service tidak terdampak |
| Pencarian lokasi "Padang Panjang" | 200 | 22 ms | Tetap jalan tanpa login |
| `GET /favorites` ke-1 | 502 | 15.091 ms | Downstream tidak merespons, GET di-retry sekali |
| `GET /favorites` ke-2 | 502 | 15.086 ms | Kegagalan mencapai ambang breaker |
| `GET /favorites` ke-3 | 503 | 4 ms | Circuit breaker terbuka, ditolak cepat |
| `GET /favorites` ke-4 | 503 | 3 ms | Tetap ditolak cepat |
| `GET /health` | 503 | 4.018 ms | `degraded`, Weather `ok`, Subscription `unavailable` |

Circuit breaker Subscription berstatus `open`; circuit Weather tetap
`closed`. Polling badge notifikasi dari browser ikut menambah hitungan
kegagalan, sehingga breaker membuka lebih cepat daripada urutan permintaan
API terkendali saja.

Hasil di browser: cuaca publik Padang Panjang tetap tampil normal dan menu
Cuaca/Favorit/Notifikasi/Profil tetap ada. Halaman Favorit, Notifikasi, dan
Profil menampilkan pesan "Layanan akun sedang tidak tersedia - Sesi Anda
tidak dihapus" dengan tombol Coba lagi, bukan mengarahkan pengguna ke
halaman Masuk.

Pemulihan:

```bash
docker compose start subscription-service
```

Setelah container `healthy`, `GET /favorites` kembali 200 (69 ms), health
kembali `ok`, kedua circuit breaker `closed`, dan data akun, favorit,
langganan, serta notifikasi utuh. Di browser, tombol Coba lagi memulihkan
sesi dan nama akun tampil lagi tanpa login ulang.

### Bug yang ditemukan skenario ini

Percobaan pertama menemukan bug nyata di frontend: ketika Subscription
Service mati, `AuthContext` membuang token untuk semua kegagalan memeriksa
sesi, termasuk 502/503, sehingga pengguna terlihat logout dan halaman akun
teralihkan ke halaman Masuk tanpa penjelasan. Perbaikannya: token hanya
dibuang bila server menjawab 401 (token benar-benar ditolak). Kegagalan
502/503/jaringan mempertahankan token, menampilkan keadaan "layanan akun
tidak tersedia", dan menyediakan tombol Coba lagi. Skenario di atas adalah
hasil pengulangan setelah perbaikan dan rebuild frontend.

## Skenario 2: Weather Service dimatikan

Perintah:

```bash
docker compose stop weather-service
```

Hasil API lewat Gateway:

| Permintaan | Status | Waktu | Keterangan |
|---|---:|---:|---|
| `GET /favorites/weather` | 200 | 5.079 ms | Daftar favorit tetap tampil, `weather: null`, `weather_error: "Cuaca tidak tersedia."` untuk tiap kota |
| Cuaca publik ke-1 | 502 | 13.096 ms | Downstream tidak merespons |
| Cuaca publik ke-2 | 502 | 10.265 ms | Retry GET sekali |
| Cuaca publik ke-3 | 502 | 10.185 ms | Ambang breaker tercapai |
| Cuaca publik ke-4 | 503 | 4 ms | Circuit breaker terbuka, ditolak cepat |
| `GET /health` | 503 | 4.113 ms | `degraded`, Weather `unavailable`, Subscription `ok` |

Hasil di browser: halaman Favorit tetap menampilkan kartu Padang Panjang
dengan status "Cuaca tidak tersedia" dan notifikasi tetap aktif. Halaman
cuaca menampilkan panel "Layanan cuaca sedang tidak tersedia" dengan tombol
Coba lagi. Notifikasi dan Profil tetap normal karena Subscription Service
hidup.

Pemulihan:

```bash
docker compose start weather-service
```

Permintaan cuaca pertama setelah container `healthy` masih 503 karena
circuit breaker belum masuk masa half-open. Setelah sekitar 30 detik, probe
half-open berhasil (200, 77 ms), breaker kembali `closed`, health `ok`,
agregasi favorit kembali membawa data cuaca, dan tampilan browser normal
lagi. Ini membuktikan breaker tidak langsung membanjiri service yang baru
hidup, tetapi juga tidak mengunci selamanya.

Catatan: jalur agregasi `GET /favorites/weather` memanggil Weather Service
langsung dari Gateway dan tidak melewati circuit breaker proxy, sehingga
saat Weather mati jalur ini menunggu timeout downstream sebelum menjawab
dengan degradasi per kota. Hasil akhirnya tetap 200 dengan daftar favorit.

## Skenario 3: Event tertunda saat Subscription Service mati

Skenario ini membuktikan event asynchronous tidak hilang ketika consumer
mati. Kota yang dipakai Kota Bukittinggi, yang sudah dilangganan akun
pengujian.

Kondisi awal: stream `weather.updated` panjang 9, pending 0, lag 0, jumlah
notifikasi akun pengujian 3.

Langkah dan hasil:

1. Matikan consumer:

   ```bash
   docker compose stop subscription-service
   ```

2. Refresh cuaca Bukittinggi lewat Gateway (`refresh=1`): **200** dalam
   1.436 ms. Weather Service menyimpan snapshot baru ke MySQL dan meng-append
   event `weather.updated` ke Redis Streams.
3. Stream berubah: panjang 9 menjadi **10**, **lag 0 menjadi 1** (satu event
   belum terkirim ke consumer group), pending 0. Jumlah notifikasi tetap 3,
   karena belum ada consumer yang memproses event. Health Gateway `degraded`
   dengan Weather `ok` dan Subscription `unavailable`.
4. Nyalakan lagi consumer:

   ```bash
   docker compose start subscription-service
   ```

5. Consumer membaca event tertunda lewat consumer group, membuat notifikasi
   "Cuaca Kota Bukittinggi diperbarui", lalu `XACK`. Jumlah notifikasi naik
   3 menjadi **4**, stream tetap panjang 10 dengan **lag 0 dan pending 0**,
   health kembali `ok`.

Artinya event yang diterbitkan saat Subscription Service mati tidak hilang:
event tersimpan di Redis Streams dan diproses setelah consumer hidup lagi.
Notifikasi bersifat idempoten lewat unique `(event_id, user_id)`, sehingga
event yang diproses ulang tidak membuat notifikasi ganda.

Catatan percobaan pertama: notifikasi Bukittinggi identik baru saja dibuat
beberapa menit sebelumnya, sehingga aturan anti-duplikat 5 menit menahan
notifikasi baru walaupun event terbukti dikonsumsi (lag kembali 0).
Skenario diulang setelah jendela anti-duplikat lewat dan menghasilkan
kenaikan notifikasi yang bersih seperti di atas.

## Test otomatis pendukung

Selain simulasi manual di Docker, perilaku circuit breaker dibuktikan test
unit di Gateway:

```bash
cd gateway
npm test
```

Test mencakup breaker membuka setelah ambang kegagalan, probe half-open yang
sukses menutup breaker, dan probe half-open yang gagal membuka breaker lagi,
di samping test routing, JWT, request-id, dan metrics yang sudah ada.
Total 10 test Gateway lulus.

Snapshot fallback Weather Service juga punya test otomatis: bila Open-Meteo
gagal tetapi snapshot lama ada, data terakhir dikembalikan dengan
`meta.stale: true`; 502 hanya bila belum ada snapshot sama sekali.

## Keterbatasan yang disadari

- Respons 502 pertama saat downstream mati masih lambat (sekitar 10-15
  detik) karena koneksi ke container yang dimatikan menggantung dan GET
  di-retry sekali. Setelah breaker terbuka, penolakan 503 hanya beberapa
  milidetik. Timeout/retry bisa dituning lebih agresif, tetapi harus diukur
  dampaknya ke refresh cuaca live yang memang bisa lebih lambat.
- Health Gateway pernah sesaat melaporkan Weather `unavailable` saat
  Artisan Serve sibuk dan health check melewati timeout 2 detik, padahal
  cuaca publik menjawab 200. Pengukuran berikutnya menunjukkan Weather `ok`.
- Belum ada outbox pattern: bila Redis mati tepat setelah snapshot cuaca
  tersimpan, event bisa hilang. Consumer juga belum mengambil alih event
  pending dari consumer yang mati di tengah pemrosesan (belum ada
  XAUTOCLAIM dan dead letter).
- JWT berlaku 7 hari tanpa refresh token dan blacklist; logout bersifat
  stateless di sisi klien.

## Kesimpulan

Ketiga skenario membuktikan pemisahan kegagalan antar-service: Subscription
mati tidak mengganggu cuaca publik, Weather mati tidak menghilangkan daftar
favorit dan notifikasi, dan event Redis Streams tetap sampai setelah
consumer pulih. Circuit breaker mengubah kegagalan lambat berulang menjadi
penolakan 503 cepat, lalu half-open probe memulihkan jalur secara otomatis.
Simulasi ini juga menemukan dan memperbaiki bug sesi frontend, yang
menunjukkan nilai pengujian kegagalan dari sisi pengguna, bukan hanya API.
