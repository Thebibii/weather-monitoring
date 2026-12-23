<?php

namespace App\Services;

use App\Clients\OpenMeteoClient;
use App\Exceptions\UpstreamUnavailableException;
use App\Models\WeatherSnapshot;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Throwable;

// Service layer cuaca: orkestrasi cache snapshot, pengambilan data
// Open-Meteo, fallback data terakhir, dan penerbitan event.
class WeatherService
{
    public function __construct(
        private readonly OpenMeteoClient $client,
        private readonly WeatherEventPublisher $publisher,
    ) {}

    public function searchLocations(string $query): array
    {
        $cacheKey = 'location-search:'.md5(strtolower(trim($query)));

        return Cache::remember($cacheKey, now()->addMinutes(10), function () use ($query) {
            return $this->searchLocationsUncached($query);
        });
    }

    private function searchLocationsUncached(string $query): array
    {
        try {
            return $this->client->searchLocations($query);
        } catch (Throwable $e) {
            Log::channel('json')->warning('weather.location_search_failed', [
                'query' => $query,
                'error' => $e->getMessage(),
            ]);
            throw new UpstreamUnavailableException(
                'Layanan pencarian lokasi sedang tidak tersedia.'
            );
        }
    }

    public function current(array $validated, bool $refresh): array
    {
        // Kunci lokasi selalu berbasis koordinat agar lokasi yang sama
        // dari Open-Meteo dan Nominatim berbagi snapshot dan event yang
        // sama dengan favorit di Subscription Service.
        $locationKey = sprintf(
            'geo:%.3f,%.3f',
            $validated['latitude'],
            $validated['longitude']
        );

        $snapshot = WeatherSnapshot::query()->where('location_key', $locationKey)->first();

        if ($snapshot && ! $refresh && $snapshot->isFresh()) {
            return $this->present($snapshot, 'cache', false);
        }

        try {
            $weather = $this->client->currentWeather(
                (float) $validated['latitude'],
                (float) $validated['longitude'],
                $validated['timezone'] ?? null,
            );
        } catch (Throwable $e) {
            Log::channel('json')->warning('weather.current_fetch_failed', [
                'location_key' => $locationKey,
                'error' => $e->getMessage(),
            ]);

            if ($snapshot) {
                return $this->present($snapshot, 'cache', true);
            }

            throw new UpstreamUnavailableException(
                'Layanan cuaca sedang tidak tersedia dan belum ada data tersimpan untuk lokasi ini.'
            );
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
                    'extra' => [
                        'wind_direction' => $current['wind_direction'] ?? null,
                        'pressure' => $current['pressure'] ?? null,
                        'precipitation' => $current['precipitation'] ?? null,
                        'is_day' => $current['is_day'] ?? null,
                    ],
                ],
                'observed_at' => $current['observed_at'],
                'fetched_at' => now(),
            ]
        );

        $this->publisher->publish($snapshot);

        return $this->present($snapshot, 'live', false);
    }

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
                'wind_direction' => $snapshot->payload['extra']['wind_direction'] ?? null,
                'pressure' => $snapshot->payload['extra']['pressure'] ?? null,
                'precipitation' => $snapshot->payload['extra']['precipitation'] ?? null,
                'is_day' => $snapshot->payload['extra']['is_day'] ?? null,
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