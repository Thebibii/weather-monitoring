# Dokumentasi API

Seluruh API diakses melalui API Gateway. Base URL lokal:

```text
http://127.0.0.1:8080
```

Frontend di Docker memakai base relatif `/api` yang di-proxy ke Gateway,
sehingga path yang sama berlaku dari browser.

## Konvensi

- Format respons JSON dengan envelope:

  ```json
  {
    "message": "Cuaca saat ini.",
    "data": {},
    "meta": {}
  }
  ```

  `meta` hanya muncul bila relevan, misalnya pagination notifikasi atau
  sumber data cuaca.
- Route privat membutuhkan header:

  ```http
  Authorization: Bearer <JWT>
  ```

  JWT diterbitkan Subscription Service saat register/login dan diverifikasi
  di Gateway serta di Subscription Service.
- Setiap respons membawa header `X-Request-Id`. Nilai yang dikirim klien
  diteruskan antar-service dan muncul di structured log, sehingga satu
  permintaan dapat ditelusuri lintas service.
- Kode status yang dipakai: 200 berhasil, 201 data dibuat, 401 belum login
  atau token tidak sah, 404 route/data tidak ditemukan, 409 email sudah
  terdaftar, 422 validasi gagal, 429 terlalu banyak percobaan login/register,
  502 layanan di belakang Gateway tidak merespons, 503 layanan sedang tidak
  tersedia karena circuit breaker terbuka.

## Endpoint publik

### GET /api/health

Status gabungan Gateway dan kedua downstream. Juga tersedia sebagai
`GET /health`.

```json
{
  "status": "ok",
  "service": "api-gateway",
  "downstream": {
    "weather": "ok",
    "subscription": "ok"
  },
  "timestamp": "2026-12-24T07:26:34.843Z"
}
```

Bila salah satu downstream tidak menjawab, status menjadi `degraded`,
downstream tersebut bernilai `unavailable`, dan HTTP status 503.

### GET /api/locations/search?q=Padang

Mencari lokasi. Hasil menggabungkan Open-Meteo Geocoding, Nominatim khusus
Indonesia, dan daftar kurasi Sumatera Barat, maksimal lima hasil terurut
relevansi.

```json
{
  "message": "Hasil pencarian lokasi.",
  "data": [
    {
      "id": 1633518,
      "name": "Kota Padang",
      "admin1": "Sumatera Barat",
      "admin2": "Kota Padang",
      "country": "Indonesia",
      "latitude": -0.94924,
      "longitude": 100.35427,
      "timezone": "Asia/Jakarta"
    }
  ]
}
```

Bila layanan geocoding eksternal gagal dan tidak ada hasil, respons 502.

### GET /api/weather/current

Mengambil cuaca saat ini dan prakiraan untuk satu lokasi.

Parameter query:

| Parameter | Wajib | Keterangan |
|---|---|---|
| `latitude` | ya | Lintang lokasi |
| `longitude` | ya | Bujur lokasi |
| `name` | ya | Nama lokasi untuk ditampilkan dan disimpan |
| `admin1` | tidak | Provinsi |
| `admin2` | tidak | Kota/kabupaten |
| `country` | tidak | Negara |
| `location_id` | tidak | ID lokasi dari provider geocoding |
| `timezone` | tidak | Zona waktu lokasi, misalnya `Asia/Jakarta` |
| `refresh` | tidak | `1` memaksa ambil data baru dari Open-Meteo |

Contoh:

```bash
curl "http://127.0.0.1:8080/api/weather/current?latitude=-0.94924&longitude=100.35427&name=Kota%20Padang&admin1=Sumatera%20Barat&country=Indonesia&timezone=Asia/Jakarta"
```

Respons `data` berisi `location`, `current` (suhu, terasa seperti,
kelembapan, kode dan label kondisi, angin, tekanan, presipitasi, siang/malam),
`forecast.hourly`, dan `forecast.daily` (termasuk matahari terbit/terbenam,
indeks UV, dan jumlah presipitasi). `meta` berisi `source`
(`live`/`cache`/`stale`), `stale`, dan `fetched_at`.

Snapshot berumur di bawah 15 menit disajikan dari cache MySQL. Bila
Open-Meteo gagal tetapi snapshot lama ada, data terakhir dikembalikan
dengan `meta.stale: true`. Bila belum ada snapshot sama sekali, respons 502.
Setelah data baru tersimpan, event `weather.updated` diterbitkan ke Redis
Streams.

## Autentikasi

### POST /api/auth/register

```json
{
  "name": "Nama Pengguna",
  "email": "pengguna@example.com",
  "password": "minimal-8-karakter"
}
```

Respons berisi `data.user` dan `data.token` (JWT). Email yang sudah
terdaftar menghasilkan 409; format email dan panjang password divalidasi.

### POST /api/auth/login

```json
{
  "email": "pengguna@example.com",
  "password": "minimal-8-karakter"
}
```

Kredensial salah menghasilkan 401 dengan pesan yang tidak membocorkan
apakah email terdaftar. Endpoint ini dan register dilindungi rate limit.

### GET /api/auth/me

Mengembalikan profil pengguna dari token.

### PATCH /api/auth/me

Mengubah nama pengguna.

```json
{ "name": "Nama Baru" }
```

### PATCH /api/auth/password

Mengganti password. Password saat ini wajib benar dan password baru minimal
8 karakter serta harus berbeda dari yang lama.

```json
{
  "current_password": "password-lama",
  "password": "password-baru"
}
```

### POST /api/auth/logout

Logout stateless: klien membuang token. Token lama tetap berlaku sampai
kedaluwarsa karena belum ada blacklist.

## Preferensi kota terakhir

### GET /api/preferences/location

Mengembalikan kota pembuka terakhir pilihan eksplisit akun, atau
`data.location: null` bila akun belum punya preferensi.

### PUT /api/preferences/location

Menyimpan kota pembuka terakhir akun. Body mengikuti bentuk lokasi hasil
pencarian (`name`, `latitude`, `longitude`, dan field wilayah opsional).
Koordinat tidak valid menghasilkan 422. Preferensi tamu tidak memakai
endpoint ini; tamu menyimpannya di browser.

## Favorit dan langganan

### GET /api/favorites

Daftar lokasi favorit pengguna beserta status langganannya.

### POST /api/favorites

Menyimpan lokasi sebagai favorit. Body mengikuti bentuk lokasi hasil
pencarian. Lokasi yang sama tidak dapat disimpan dua kali untuk pengguna
yang sama.

### DELETE /api/favorites/:id

Menghapus favorit. Langganan yang menempel ikut berhenti.

### PUT /api/favorites/:id/subscription

Menyalakan atau mematikan langganan notifikasi untuk favorit tersebut.
Favorit dan langganan adalah dua hal berbeda: favorit adalah bookmark,
langganan menentukan notifikasi.

```json
{ "active": true }
```

### GET /api/favorites/weather

Agregasi di Gateway: daftar favorit dari Subscription Service digabung
cuaca tiap kota dari Weather Service secara paralel. Bila cuaca satu kota
gagal diambil, item kota tersebut berisi `weather: null` dan
`weather_error: "Cuaca tidak tersedia."` tanpa menggagalkan seluruh daftar.

## Notifikasi

### GET /api/notifications?limit=50&offset=0

Daftar notifikasi pengguna, terbaru lebih dulu. `meta` berisi `unread`,
`total`, `limit`, dan `offset`.

### PATCH /api/notifications/:id/read

Menandai satu notifikasi sudah dibaca.

### PATCH /api/notifications/read-all

Menandai semua notifikasi pengguna sudah dibaca.

Notifikasi dibuat oleh consumer Redis Streams dari event `weather.updated`
untuk langganan aktif pada lokasi yang sama. Judul berbentuk
"Cuaca {nama} diperbarui" dan pesan berisi suhu, kondisi, serta kelembapan.
Notifikasi identik untuk pengguna yang sama dalam 5 menit tidak dibuat lagi.

## Observability

### GET /health/circuits

Status circuit breaker kedua downstream (wajib login): state
`closed`/`open`, jumlah kegagalan, ambang, dan masa reset.

### GET /metrics

Metrik format teks Prometheus (wajib login), termasuk hitungan permintaan
dan status circuit breaker.

## Event weather.updated

Event asynchronous diterbitkan Weather Service ke Redis Stream
`weather.updated` setiap kali snapshot cuaca baru tersimpan:

| Field | Keterangan |
|---|---|
| `event_id` | UUID unik event, dipakai untuk idempotency notifikasi |
| `location_key` | Kunci lokasi `geo:<lat 3 desimal>,<lon 3 desimal>` |
| `name` | Nama lokasi |
| `latitude`, `longitude` | Koordinat lokasi |
| `temperature` | Suhu saat ini |
| `humidity` | Kelembapan |
| `condition` | Label kondisi cuaca |
| `observed_at` | Waktu observasi |
| `fetched_at` | Waktu data diambil |

Subscription Service membaca event lewat consumer group
`subscription-service`, membuat notifikasi untuk langganan aktif, lalu
`XACK` setelah notifikasi tersimpan.
