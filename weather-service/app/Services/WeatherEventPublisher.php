<?php

namespace App\Services;

use App\Models\WeatherSnapshot;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Predis\Client;
use Throwable;

/**
 * Menerbitkan event weather.updated ke Redis Streams.
 *
 * Stream adalah log yang tersimpan: event tidak hilang bila consumer
 * sedang mati, dan consumer group bisa memproses ulang event yang
 * belum di-acknowledge. Ini alasan memilih Streams, bukan Pub/Sub.
 */
class WeatherEventPublisher
{
    public function publish(WeatherSnapshot $snapshot): bool
    {
        try {
            $redis = new Client([
                'scheme' => 'tcp',
                'host' => env('REDIS_HOST', '127.0.0.1'),
                'port' => (int) env('REDIS_PORT', 6379),
                'timeout' => 2.0,
                'read_write_timeout' => 2.0,
            ]);

            $fields = [
                'event_id' => (string) Str::uuid(),
                'event_type' => 'weather.updated',
                'location_key' => $snapshot->location_key,
                'provider_location_id' => (string) ($snapshot->provider_location_id ?? ''),
                'name' => $snapshot->name,
                'admin1' => (string) ($snapshot->admin1 ?? ''),
                'country' => (string) ($snapshot->country ?? ''),
                'latitude' => (string) $snapshot->latitude,
                'longitude' => (string) $snapshot->longitude,
                'temperature' => (string) ($snapshot->temperature ?? ''),
                'humidity' => (string) ($snapshot->humidity ?? ''),
                'condition' => (string) ($snapshot->condition ?? ''),
                'observed_at' => $snapshot->observed_at?->toIso8601String() ?? '',
                'fetched_at' => $snapshot->fetched_at?->toIso8601String() ?? '',
            ];

            $args = ['XADD', env('WEATHER_EVENT_STREAM', 'weather.updated'), '*'];
            foreach ($fields as $key => $value) {
                $args[] = $key;
                $args[] = $value;
            }
            $redis->executeRaw($args);

            Log::channel('json')->info('weather.event_published', [
                'location_key' => $snapshot->location_key,
            ]);

            return true;
        } catch (Throwable $e) {
            // Kegagalan publish tidak menggagalkan respons cuaca, tetapi
            // dicatat supaya terlihat. Trade-off ini disadari: tanpa
            // outbox pattern, event bisa hilang bila Redis mati.
            Log::channel('json')->warning('weather.event_publish_failed', [
                'location_key' => $snapshot->location_key,
                'error' => $e->getMessage(),
            ]);

            return false;
        }
    }
}