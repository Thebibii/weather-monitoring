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
}
