<?php
namespace App\Services;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;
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
     * Cari lokasi berdasarkan nama melalui Geocoding API Open-Meteo.
     *
     * @return array<int, array{
     *     id: int|null, name: string, admin1: string|null,
     *     country: string|null, latitude: float, longitude: float,
     *     timezone: string|null
     * }>
     *
     * @throws ConnectionException|RuntimeException
     */
    public function searchLocations(string $query): array
    {
        $response = Http::timeout((int) config('services.open_meteo.timeout', 5))
            ->retry((int) config('services.open_meteo.retry', 2), 200)
            ->acceptJson()
            ->get(config('services.open_meteo.geocoding_url').'/search', [
                'name' => $query,
                'count' => 10,
                'language' => 'id',
                'format' => 'json',
            ]);
        if ($response->failed()) {
            throw new RuntimeException('Open-Meteo geocoding gagal dengan status '.$response->status());
        }
        $results = $response->json('results', []);
        return collect(is_array($results) ? $results : [])
            ->map(fn (array $item): array => [
                'id' => $item['id'] ?? null,
                'name' => $item['name'] ?? '',
                'admin1' => $item['admin1'] ?? null,
                'country' => $item['country'] ?? null,
                'latitude' => (float) ($item['latitude'] ?? 0),
                'longitude' => (float) ($item['longitude'] ?? 0),
                'timezone' => $item['timezone'] ?? null,
            ])
            ->values()
            ->all();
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
}
