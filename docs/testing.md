# Dokumentasi Pengujian

Pengujian dilakukan dalam empat lapis: test otomatis per service, pengujian
end-to-end lewat API Gateway, QC langsung di browser sebagai pengguna biasa,
dan simulasi kegagalan terhadap stack Docker Compose. Simulasi kegagalan
didokumentasikan terpisah di [failure-simulation.md](failure-simulation.md).

## Test otomatis

| Komponen | Perintah | Cakupan |
|---|---|---|
| API Gateway | `cd gateway && npm test` | Route publik tanpa token, route privat tanpa token ditolak tanpa memanggil downstream, token sah diteruskan beserta header, token tidak sah 401, `X-Request-Id` diteruskan, metrics wajib login dan berformat Prometheus, route preferensi kota, circuit breaker membuka setelah ambang kegagalan, probe half-open sukses menutup breaker, probe half-open gagal membuka lagi. Total 10 test. |
| Subscription Service | `cd subscription-service && npm test` | Register, email dobel 409, login salah 401, route privat tanpa token, favorit dan langganan, notifikasi dibaca, event yang sama diproses dua kali tetap satu notifikasi (idempotency), ganti password, isolasi preferensi kota antar-akun. Total 9 test. |
| Weather Service | `cd weather-service && php artisan test` | Pencarian lokasi, cuaca saat ini dengan snapshot cache, snapshot stale dikembalikan saat upstream gagal, 502 bila upstream gagal tanpa snapshot, pencarian 502 saat upstream gagal. Total 12 test terhadap database test. |
| Frontend | `cd frontend && npm run build` | Build production React/Vite berhasil; `npm run lint` tanpa error. |

Test Gateway memakai stub downstream sehingga tidak membutuhkan service lain
menyala. Test Subscription dan Weather memakai database test terpisah
(`subscription_db_test` dan `weather_db_test`) agar data pengembangan tidak
terganggu.

## Pengujian end-to-end lewat API

Alur lengkap dijalankan lewat API Gateway terhadap ketiga service dan Redis
yang menyala, 13 dari 13 langkah lulus:

1. Health gabungan Gateway `ok`.
2. Pencarian "Padang Panjang" menemukan Padang Panjang, Kota Padang Panjang,
   Sumatera Barat.
3. Cuaca publik tanpa login tampil dari cache snapshot.
4. Register akun sementara berhasil.
5. Login menghasilkan JWT.
6. Simpan lokasi favorit berhasil.
7. Nyalakan langganan notifikasi berhasil.
8. Refresh cuaca mengambil data live dari Open-Meteo.
9. Notifikasi "Cuaca Padang Panjang diperbarui" muncul lewat event Redis
   Streams.
10. Tandai notifikasi dibaca berhasil.
11. Agregasi favorit beserta cuaca berhasil.
12. Route privat tanpa token ditolak 401.
13. Favorit dan akun sementara dibersihkan setelah pengujian.

## QC langsung di browser

Selain API, aplikasi diuji langsung di browser sebagai pengguna biasa/QC,
bukan hanya lewat request. Pemeriksaan mencakup alur tamu dan login,
refresh semua route utama, perbandingan fakta antarhalaman (badge
notifikasi, statistik profil, tema), dialog, loading/empty/error state, dan
ketepatan nama serta wilayah hasil pencarian.

Temuan penting yang ditemukan dan diperbaiki dari QC browser:

- Pencarian "Padang Panjang" awalnya hanya menemukan desa di Aceh dan
  "Tanah Datar" tidak menemukan kabupatennya; geocoding diperbaiki menjadi
  hybrid Open-Meteo + Nominatim dengan daftar kurasi Sumatera Barat.
- Tombol "Tandai semua dibaca" awalnya mati karena policy Gateway belum
  mengenal route tersebut.
- Niat tamu yang mengklik bintang/lonceng awalnya hilang setelah login;
  sekarang aksi tertunda dijalankan otomatis setelah kembali.
- Prakiraan per jam awalnya melompat dari tengah malam; sekarang 24 jam
  kronologis dari jam berjalan, dan nama hari ditulis penuh.
- Badge notifikasi navbar awalnya basi dibanding halaman Notifikasi;
  sekarang disinkronkan saat pindah halaman, berkala, dan saat tab kembali
  fokus.
- Dialog konfirmasi hapus favorit awalnya berada di bawah viewport dan
  bergeser dari tengah; sekarang terverifikasi tepat di tengah viewport
  dengan tombol yang seragam.
- Warna tema awalnya berubah setelah refresh di Favorit/Notifikasi/Profil;
  tema sekarang global mengikuti kota preferensi/default.
- Kota pembuka awalnya selalu Kota Padang; sekarang preferensi hybrid per
  akun untuk pengguna login dan per browser untuk tamu, terverifikasi
  dengan dua akun berbeda di browser yang sama.
- Sesi awalnya terlihat logout saat Subscription Service mati; sekarang
  token hanya dibuang pada 401 dan halaman akun menampilkan keadaan layanan
  tidak tersedia dengan tombol Coba lagi.

Setiap perubahan website diverifikasi ulang langsung di browser sebelum
dianggap selesai; build yang lulus saja tidak dianggap bukti. Akun
sementara dipakai untuk alur privat dan dibersihkan setelah pengujian, data
asli tidak diubah.

## Pengujian Docker Compose

- Stack dibangun dari volume bersih: empat image aplikasi terbangun dan
  ketujuh container berstatus `healthy`; hanya frontend dan Gateway yang
  dipublish ke host.
- Smoke check: frontend menjawab 200, proxy `/api/health` berstatus `ok`,
  dan pencarian Padang lewat proxy mengembalikan Kota Padang, Sumatera
  Barat.
- E2E browser terhadap stack Docker: tamu melihat cuaca tanpa login,
  pencarian dan pemilihan kota, klik bintang sebagai tamu diarahkan masuk
  lalu kembali, register, favorit tersimpan, langganan dinyalakan, Perbarui
  menghasilkan notifikasi dengan badge yang sama dengan halaman Notifikasi,
  refresh Favorit/Notifikasi/Profil, logout, dan login lagi dengan data
  tetap ada.
- Restart dan persistensi: setelah `docker compose down` lalu `up` lagi,
  akun, favorit, langganan, dan notifikasi tetap ada; Redis Stream
  mempertahankan event dengan pending 0.
- Kegagalan pertama yang ditemukan dan diperbaiki: healthcheck MySQL
  awalnya hijau saat MySQL masih inisialisasi sehingga migrasi Weather
  Service menabrak koneksi yang belum siap. Healthcheck diganti query TCP
  nyata, dan Compose menunggu MySQL `healthy` sebelum Weather Service
  start menjalankan migrasi lalu server, mengikuti pola service Laravel
  project microservice sebelumnya.

## Simulasi kegagalan

Tiga skenario dijalankan terhadap stack Docker Compose dan diperiksa dari
sisi API maupun browser: Subscription Service dimatikan, Weather Service
dimatikan, dan event Redis Streams diterbitkan saat consumer mati. Hasil
status, waktu respons, health, circuit breaker, dan pemulihannya dicatat di
[failure-simulation.md](failure-simulation.md).

## Yang belum teruji

- Responsivitas mobile sekitar 390 px dan tablet sekitar 768 px belum
  diperiksa secara nyata dengan perubahan viewport; QC browser yang
  dilakukan memakai viewport desktop.
- Belum ada test end-to-end otomatis lintas service yang tersimpan di
  repository; E2E API dan browser di atas dijalankan manual dan hasilnya
  dicatat di dokumen ini.
