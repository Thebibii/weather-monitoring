<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\WeatherSnapshot;
use App\Services\OpenMeteoClient;
use App\Services\WeatherEventPublisher;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Throwable;

class WeatherController extends Controller
{
    /**
     * Cuaca saat ini untuk satu lokasi.
     *
     * Alur: snapshot segar di MySQL dipakai langsung; refresh manual
     * atau snapshot basi memicu ambil data baru dari Open-Meteo lalu
     * disimpan. Jika Open-Meteo gagal tetapi snapshot lama ada, data
     * terakhir tetap dikembalikan dengan penanda stale.
     */
    public function current(Request $request, OpenMeteoClient $client, WeatherEventPublisher $publisher): JsonResponse
    {
        $validated = $request->validate([
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'name' => ['required', 'string', 'max:100'],
            'admin1' => ['nullable', 'string', 'max:100'],
            'country' => ['nullable', 'string', 'max:100'],
            'location_id' => ['nullable', 'integer'],
            'timezone' => ['nullable', 'string', 'max:64'],
            'refresh' => ['nullable', 'boolean'],
        ]);

        $locationKey = ! empty($validated['location_id'])
            ? 'om:'.$validated['location_id']
            : sprintf('geo:%.4f,%.4f', $validated['latitude'], $validated['longitude']);

        $snapshot = WeatherSnapshot::query()->where('location_key', $locationKey)->first();
        $refresh = $request->boolean('refresh');

        if ($snapshot && ! $refresh && $snapshot->isFresh()) {
            return response()->json(['data' => $this->present($snapshot, 'cache', false)]);
        }

        try {
            $weather = $client->currentWeather(
                (float) $validated['latitude'],
                (float) $validated['longitude'],
                $validated['timezone'] ?? null,
            );
        } catch (Throwable $e) {
            Log::warning('weather.current_fetch_failed', [
                'location_key' => $locationKey,
                'error' => $e->getMessage(),
            ]);

            if ($snapshot) {
                return response()->json(['data' => $this->present($snapshot, 'cache', true)]);
            }

            return response()->json([
                'message' => 'Layanan cuaca sedang tidak tersedia dan belum ada data tersimpan untuk lokasi ini.',
            ], 502);
        }

        $current = $weather['current'];
        $snapshot = WeatherSnapshot::query()->updateOrCreate(
            ['location_key' => $locationKey],
            [
                'provider_location_id' => $validated['location_id'] ?? null,
                'name' => $validated['name'],
                'admin1' => $validated['admin1'] ?? null,
                'country' => $validated['country'] ?? null,
                'latitude' => $validated['latitude'],
                'longitude' => $validated['longitude'],
                'timezone' => $weather['timezone'] ?? ($validated['timezone'] ?? null),
                'temperature' => $current['temperature'],
                'humidity' => $current['humidity'],
                'apparent_temperature' => $current['apparent_temperature'],
                'weather_code' => $current['weather_code'],
                'condition' => $current['condition'],
                'wind_speed' => $current['wind_speed'],
                'payload' => [
                    'hourly' => $weather['hourly'],
                    'daily' => $weather['daily'],
                ],
                'observed_at' => $current['observed_at'],
                'fetched_at' => now(),
            ]
        );

        // Data baru tersimpan: terbitkan event async weather.updated.
        // Subscription Service mengonsumsinya untuk membuat notifikasi
        // bagi pengguna yang berlangganan lokasi ini.
        $publisher->publish($snapshot);

        return response()->json(['data' => $this->present($snapshot, 'live', false)]);
    }

    /** @return array<string, mixed> */
    private function present(WeatherSnapshot $snapshot, string $source, bool $stale): array
    {
        return [
            'location' => [
                'id' => $snapshot->provider_location_id,
                'name' => $snapshot->name,
                'admin1' => $snapshot->admin1,
                'country' => $snapshot->country,
                'latitude' => $snapshot->latitude,
                'longitude' => $snapshot->longitude,
                'timezone' => $snapshot->timezone,
            ],
            'current' => [
                'temperature' => $snapshot->temperature,
                'humidity' => $snapshot->humidity,
                'apparent_temperature' => $snapshot->apparent_temperature,
                'weather_code' => $snapshot->weather_code,
                'condition' => $snapshot->condition,
                'wind_speed' => $snapshot->wind_speed,
                'observed_at' => $snapshot->observed_at?->toIso8601String(),
            ],
            'forecast' => [
                'hourly' => $snapshot->payload['hourly'] ?? [],
                'daily' => $snapshot->payload['daily'] ?? [],
            ],
            'meta' => [
                'source' => $source,
                'stale' => $stale,
                'fetched_at' => $snapshot->fetched_at?->toIso8601String(),
            ],
        ];
    }
}