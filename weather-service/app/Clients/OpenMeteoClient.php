<?php
namespace App\Clients;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Throwable;
/**
 * Klien tipis untuk Open-Meteo.
 *
 * Semua panggilan keluar memakai timeout dan retry terbatas supaya
 * kegagalan API eksternal tidak menggantung request pengguna.
 * Ini resilience pattern pertama service ini.
 */
class OpenMeteoClient
{
    /**
     * Cari lokasi berdasarkan nama lewat Geocoding API Open-Meteo.
     *
     * Database GeoNames menulis sebagian kota Indonesia tanpa spasi
     * (misalnya Padangpanjang), sehingga query "Padang Panjang" hanya
     * menemukan desa bernama sama di Aceh. Karena itu pencarian mencoba
     * beberapa varian ejaan, menggabungkan hasilnya, lalu mengurutkan
     * berdasarkan kecocokan nama dan populasi.
     *
     * @return array<int, array<string, mixed>>
     *
     * @throws ConnectionException|RuntimeException
     */
    public function searchLocations(string $query): array
    {
        $results = [];
        $lastError = null;

        foreach ($this->queryVariants($query) as $variant) {
            try {
                $response = Http::timeout((int) config('services.open_meteo.timeout', 5))
                    ->retry((int) config('services.open_meteo.retry', 2), 200)
                    ->acceptJson()
                    ->get(config('services.open_meteo.geocoding_url').'/search', [
                        'name' => $variant,
                        'count' => 10,
                        'language' => 'id',
                        'format' => 'json',
                    ]);

                if ($response->failed()) {
                    throw new RuntimeException(
                        'Open-Meteo geocoding gagal dengan status '.$response->status()
                    );
                }

                foreach ((array) $response->json('results', []) as $item) {
                    if (is_array($item) && isset($item['id'])) {
                        $results[$this->dedupeKey($item)] ??= $item;
                    }
                }
            } catch (Throwable $e) {
                $lastError = $e;
            }
        }

        // Nominatim (OpenStreetMap) mengindeks wilayah administratif
        // Indonesia seperti kabupaten, yang tidak ditemukan GeoNames.
        try {
            foreach ($this->searchNominatim($query) as $item) {
                $key = $this->dedupeKey($item);
                $results[$key] ??= $item;
            }
        } catch (Throwable $e) {
            $lastError ??= $e;
        }

        foreach (($results === [] ? [] : $this->curatedLocations($query)) as $item) {
            $key = $this->dedupeKey($item);
            $results[$key] ??= $item;
        }

        if ($results === [] && $lastError !== null) {
            throw $lastError;
        }

        $normalizedQuery = $this->normalizeName($query);

        return collect($this->filterRelevant($results, $normalizedQuery))
            ->sortByDesc(fn (array $item): int => $this->rank($item, $normalizedQuery))
            ->take(5)
            ->map(fn (array $item): array => [
                'id' => $item['id'] ?? null,
                'name' => $this->displayName($item),
                'admin1' => $this->cleanAdmin($item['admin1'] ?? null),
                'admin2' => $this->cleanAdmin($item['admin2'] ?? null),
                'country' => $item['country'] ?? null,
                'latitude' => (float) ($item['latitude'] ?? 0),
                'longitude' => (float) ($item['longitude'] ?? 0),
                'timezone' => $item['timezone'] ?? null,
            ])
            ->values()
            ->all();
    }

    /** @return array<int, string> */
    private function queryVariants(string $query): array
    {
        $trimmed = trim(preg_replace('/\s+/', ' ', $query));
        $withoutPrefix = preg_replace('/^(kota|kabupaten)\s+/i', '', $trimmed);
        $variants = [
            $trimmed,
            str_replace(' ', '', $trimmed),
            $withoutPrefix,
            str_replace(' ', '', $withoutPrefix),
        ];

        return array_values(array_unique(array_filter($variants)));
    }

    private function normalizeName(string $name): string
    {
        $name = preg_replace('/^(kota|kabupaten)\s+/i', '', trim($name));

        return strtolower(preg_replace('/[^a-z0-9]/i', '', $name));
    }

    private function rank(array $item, string $normalizedQuery): int
    {
        $score = (int) ($item['population'] ?? 0);
        if ($this->normalizeName((string) ($item['name'] ?? '')) === $normalizedQuery) {
            $score += 10_000_000;
        }
        if (str_starts_with((string) ($item['feature_code'] ?? ''), 'PPLA')) {
            $score += 5_000_000;
        }
        if (($item['country_code'] ?? null) === 'ID'
            || ($item['country'] ?? null) === 'Indonesia') {
            $score += 20_000_000;
        }
        if (($item['type'] ?? null) === 'administrative') {
            $score += 8_000_000;
        }
        $score += (int) round(((float) ($item['importance'] ?? 0)) * 1_000_000);

        return $score;
    }
    /**
     * Ambil cuaca saat ini + prakiraan per jam dan harian.
     *
     * @return array{current: array<string, mixed>, hourly: array<string, mixed>, daily: array<string, mixed>}
     *
     * @throws ConnectionException|RuntimeException
     */
    public function currentWeather(float $latitude, float $longitude, ?string $timezone = null): array
    {
        $response = Http::timeout((int) config('services.open_meteo.timeout', 5))
            ->retry((int) config('services.open_meteo.retry', 2), 200)
            ->acceptJson()
            ->get(config('services.open_meteo.base_url').'/forecast', [
                'latitude' => $latitude,
                'longitude' => $longitude,
                'current' => 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m',
                'hourly' => 'temperature_2m,weather_code,precipitation_probability,visibility,uv_index',
                'daily' => 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max',
                'forecast_days' => 7,
                'timezone' => $timezone ?: 'auto',
            ]);

        if ($response->failed()) {
            throw new RuntimeException('Open-Meteo forecast gagal dengan status '.$response->status());
        }

        $current = $response->json('current', []);
        $code = isset($current['weather_code']) ? (int) $current['weather_code'] : null;

        return [
            'current' => [
                'temperature' => $current['temperature_2m'] ?? null,
                'humidity' => $current['relative_humidity_2m'] ?? null,
                'apparent_temperature' => $current['apparent_temperature'] ?? null,
                'weather_code' => $code,
                'condition' => self::conditionLabel($code),
                'wind_speed' => $current['wind_speed_10m'] ?? null,
                'wind_direction' => $current['wind_direction_10m'] ?? null,
                'pressure' => $current['surface_pressure'] ?? null,
                'precipitation' => $current['precipitation'] ?? null,
                'is_day' => isset($current['is_day']) ? (bool) $current['is_day'] : null,
                // Waktu Open-Meteo adalah waktu lokal lokasi tanpa offset;
                // tempelkan timezone lokasi agar instant-nya benar.
                'observed_at' => isset($current['time'])
                    ? (new \DateTimeImmutable($current['time'], new \DateTimeZone($response->json('timezone') ?: ($timezone ?: 'UTC'))))->setTimezone(new \DateTimeZone('UTC'))->format(DATE_ATOM)
                    : null,
            ],
            'hourly' => $response->json('hourly', []),
            'daily' => $response->json('daily', []),
            'timezone' => $response->json('timezone'),
        ];
    }

    /** Terjemahkan kode cuaca WMO Open-Meteo ke label Bahasa Indonesia. */
    public static function conditionLabel(?int $code): string
    {
        return match ($code) {
            0 => 'Cerah',
            1 => 'Cerah berawan',
            2 => 'Berawan sebagian',
            3 => 'Mendung',
            45, 48 => 'Kabut',
            51, 53, 55 => 'Gerimis',
            56, 57 => 'Gerimis beku',
            61, 63, 65 => 'Hujan',
            66, 67 => 'Hujan beku',
            71, 73, 75 => 'Salju',
            77 => 'Butiran salju',
            80, 81, 82 => 'Hujan deras',
            85, 86 => 'Hujan salju',
            95 => 'Badai petir',
            96, 99 => 'Badai petir dengan es',
            default => 'Tidak diketahui',
        };
    }

    /**
     * Buang hasil yang tidak relevan: desa kecil bernama sama dan lokasi
     * luar negeri tidak perlu tampil bila kota Indonesia yang dicari ada.
     *
     * @param  array<int|string, array<string, mixed>>  $results
     * @return array<int, array<string, mixed>>
     */
    private function filterRelevant(array $results, string $normalizedQuery): array
    {
        $items = array_values($results);

        $indonesian = array_filter($items, fn (array $item): bool => ($item['country_code'] ?? null) === 'ID'
            || ($item['country'] ?? null) === 'Indonesia');
        if ($indonesian !== []) {
            $items = array_values($indonesian);
        }

        $significant = array_filter($items, fn (array $item): bool => str_starts_with((string) ($item['feature_code'] ?? ''), 'PPLA')
            || ($item['type'] ?? null) === 'administrative'
            || (int) ($item['population'] ?? 0) >= 10000);
        if ($significant !== []) {
            $items = array_values($significant);
        }

        // Kecocokan persis diurutkan pertama oleh rank(), tetapi kandidat
        // berawalan sama (Padang -> Padang Panjang, Padang Pariaman)
        // tetap ditampilkan agar pengguna kota tetangga tidak bingung.
        $relevant = array_filter($items, function (array $item) use ($normalizedQuery): bool {
            $name = $this->normalizeName((string) ($item['name'] ?? ''));
            $admin2 = $this->normalizeName((string) ($item['admin2'] ?? ''));

            return str_starts_with($name, $normalizedQuery)
                || str_starts_with($admin2, $normalizedQuery);
        });
        if ($relevant !== []) {
            $items = array_values($relevant);
        }

        return $items;
    }

    /**
     * Kota/kabupaten Sumatera Barat yang tidak selalu muncul sebagai
     * kandidat awalan dari GeoNames/Nominatim (mis. cari "Padang" tidak
     * mengembalikan Padang Panjang dan Padang Pariaman).
     *
     * @return array<int, array<string, mixed>>
     */
    private function curatedLocations(string $query): array
    {
        $normalizedQuery = $this->normalizeName($query);
        $places = [
            ['name' => 'Padang Panjang', 'admin2' => 'Kota Padang Panjang', 'latitude' => -0.45602, 'longitude' => 100.40521],
            ['name' => 'Padang Pariaman', 'admin2' => 'Kabupaten Padang Pariaman', 'latitude' => -0.62, 'longitude' => 100.32],
            ['name' => 'Bukittinggi', 'admin2' => 'Kota Bukittinggi', 'latitude' => -0.30545, 'longitude' => 100.36947],
            ['name' => 'Batusangkar', 'admin2' => 'Kabupaten Tanah Datar', 'latitude' => -0.45565, 'longitude' => 100.59194],
            ['name' => 'Payakumbuh', 'admin2' => 'Kota Payakumbuh', 'latitude' => -0.22851, 'longitude' => 100.63252],
            ['name' => 'Solok', 'admin2' => 'Kota Solok', 'latitude' => -0.79024, 'longitude' => 100.65998],
            ['name' => 'Pariaman', 'admin2' => 'Kota Pariaman', 'latitude' => -0.62671, 'longitude' => 100.11997],
        ];

        return array_values(array_filter(array_map(
            fn (array $place): array => $place + [
                'id' => null,
                'admin1' => 'Sumatera Barat',
                'country' => 'Indonesia',
                'country_code' => 'ID',
                'timezone' => 'Asia/Jakarta',
                'type' => 'administrative',
                'population' => 10000,
                'importance' => 0.3,
            ],
            array_filter($places, fn (array $place): bool => str_starts_with(
                $this->normalizeName($place['name']),
                $normalizedQuery
            ))
        )));
    }

    private function displayName(array $item): string
    {
        $name = (string) ($item['name'] ?? '');
        $admin2 = $this->cleanAdmin($item['admin2'] ?? null);
        // GeoNames menulis Padangpanjang menyatu, sedangkan admin2-nya
        // "Kota Padang Panjang". Pakai ejaan admin2 tanpa awalan Kota.
        if ($admin2 !== null
            && $this->normalizeName($admin2) === $this->normalizeName($name)
            && ! str_contains($name, ' ')
            && preg_match('/^Kota\s+(.+)$/i', $admin2, $matches)
            && str_contains($matches[1], ' ')) {
            return trim($matches[1]);
        }

        return $name;
    }

    private function cleanAdmin(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $value = preg_replace('/^Kotamadya\s+/i', 'Kota ', $value);
        $value = preg_replace('/^Daerah Tingkat I\s+/i', '', $value);
        $value = preg_replace('/^Propinsi\s+/i', '', $value);

        return trim($value);
    }

    /**
     * Cari wilayah Indonesia lewat Nominatim OpenStreetMap.
     *
     * @return array<int, array<string, mixed>>
     */
    private function searchNominatim(string $query): array
    {
        $response = Http::timeout((int) config('services.open_meteo.timeout', 5))
            ->withHeaders(['User-Agent' => config('services.nominatim.user_agent')])
            ->acceptJson()
            ->get(config('services.nominatim.base_url').'/search', [
                'q' => $query,
                'format' => 'jsonv2',
                'limit' => 8,
                'countrycodes' => 'id',
                'addressdetails' => 1,
            ]);

        if ($response->failed()) {
            throw new RuntimeException(
                'Nominatim gagal dengan status '.$response->status()
            );
        }

        return collect((array) $response->json())
            ->filter(fn ($item): bool => is_array($item) && isset($item['lat'], $item['lon']))
            ->map(function (array $item): array {
                $address = (array) ($item['address'] ?? []);
                $name = $item['name'] ?? ($address['city'] ?? $address['county'] ?? '');
                $admin2 = $address['county'] ?? $address['city'] ?? null;
                if ($admin2 !== null
                    && $this->normalizeName((string) $admin2) === $this->normalizeName((string) $name)
                    && ($item['type'] ?? null) === 'administrative') {
                    $admin2 = 'Kabupaten '.$name;
                }

                return [
                    'id' => null,
                    'name' => $name,
                    'admin1' => $address['state'] ?? null,
                    'admin2' => $admin2,
                    'country' => $address['country'] ?? 'Indonesia',
                    'country_code' => strtoupper((string) ($address['country_code'] ?? 'ID')),
                    'latitude' => (float) $item['lat'],
                    'longitude' => (float) $item['lon'],
                    'timezone' => null,
                    'type' => $item['type'] ?? null,
                    'importance' => $item['importance'] ?? 0,
                ];
            })
            ->values()
            ->all();
    }

    private function dedupeKey(array $item): string
    {
        return $this->normalizeName((string) ($item['name'] ?? ''))
            .'|'.round((float) ($item['latitude'] ?? $item['lat'] ?? 0), 1)
            .'|'.round((float) ($item['longitude'] ?? $item['lon'] ?? 0), 1);
    }
}
