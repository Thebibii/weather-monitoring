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
                        $results[$item['id']] = $item;
                    }
                }
            } catch (Throwable $e) {
                $lastError = $e;
            }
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
                'name' => $item['name'] ?? '',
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
                'current' => 'temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m',
                'hourly' => 'temperature_2m,weather_code,precipitation_probability',
                'daily' => 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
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

        $exact = array_filter($items, fn (array $item): bool => $this->normalizeName((string) ($item['name'] ?? '')) === $normalizedQuery);
        if ($exact !== []) {
            $items = array_values($exact);
        }

        $significant = array_filter($items, fn (array $item): bool => str_starts_with((string) ($item['feature_code'] ?? ''), 'PPLA')
            || (int) ($item['population'] ?? 0) >= 10000);
        if ($significant !== []) {
            $items = array_values($significant);
        }

        return $items;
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
}
