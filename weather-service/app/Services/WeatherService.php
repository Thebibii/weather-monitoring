<?php

namespace App\Services;

use App\Clients\OpenMeteoClient;
use App\Exceptions\UpstreamUnavailableException;
use App\Models\WeatherSnapshot;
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
        try {
            return $this->client->searchLocations($query);
        } catch (Throwable $e) {
            Log::warning('weather.location_search_failed', [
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
        $locationKey = ! empty($validated['location_id'])
            ? 'om:'.$validated['location_id']
            : sprintf('geo:%.4f,%.4f', $validated['latitude'], $validated['longitude']);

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
            Log::warning('weather.current_fetch_failed', [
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