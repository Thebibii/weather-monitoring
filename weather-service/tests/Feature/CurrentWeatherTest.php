<?php

namespace Tests\Feature;

use App\Models\WeatherSnapshot;
use App\Services\WeatherEventPublisher;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class CurrentWeatherTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->app->instance(WeatherEventPublisher::class, new class extends WeatherEventPublisher
        {
            public function publish(WeatherSnapshot $snapshot): bool
            {
                return true;
            }
        });
    }

    private function fakeForecast(): void
    {
        Http::fake([
            'api.open-meteo.com/*' => Http::response([
                'timezone' => 'Asia/Jakarta',
                'current' => [
                    'time' => '2026-12-23T16:30',
                    'temperature_2m' => 29.4,
                    'relative_humidity_2m' => 78,
                    'apparent_temperature' => 33.1,
                    'weather_code' => 2,
                    'wind_speed_10m' => 11.5,
                ],
                'hourly' => ['time' => ['2026-12-23T17:00'], 'temperature_2m' => [29.0]],
                'daily' => ['time' => ['2026-12-23'], 'temperature_2m_max' => [31.0]],
            ]),
        ]);
    }

    private function url(array $extra = []): string
    {
        $params = array_merge([
            'latitude' => -0.94924,
            'longitude' => 100.35427,
            'name' => 'Kota Padang',
            'admin1' => 'Sumatera Barat',
            'country' => 'Indonesia',
            'location_id' => 1633419,
            'timezone' => 'Asia/Jakarta',
        ], $extra);

        return '/api/weather/current?'.http_build_query($params);
    }

    public function test_current_weather_is_fetched_and_cached(): void
    {
        $this->fakeForecast();

        $this->getJson($this->url(['refresh' => 1]))
            ->assertOk()
            ->assertJsonPath('data.location.name', 'Kota Padang')
            ->assertJsonPath('data.current.condition', 'Berawan sebagian')
            ->assertJsonPath('data.meta.source', 'live')
            ->assertJsonPath('data.meta.stale', false);

        $this->assertDatabaseHas('weather_snapshots', [
            'location_key' => 'geo:-0.949,100.354',
            'name' => 'Kota Padang',
        ]);
    }

    public function test_fresh_snapshot_is_served_from_cache(): void
    {
        WeatherSnapshot::create([
            'location_key' => 'geo:-0.949,100.354',
            'provider_location_id' => 1633419,
            'name' => 'Kota Padang',
            'latitude' => -0.94924,
            'longitude' => 100.35427,
            'temperature' => 28.0,
            'condition' => 'Cerah',
            'payload' => ['hourly' => [], 'daily' => []],
            'fetched_at' => now(),
        ]);
        Http::fake();

        $this->getJson($this->url())
            ->assertOk()
            ->assertJsonPath('data.meta.source', 'cache')
            ->assertJsonPath('data.current.temperature', 28);

        Http::assertNothingSent();
    }

    public function test_stale_snapshot_is_returned_when_upstream_fails(): void
    {
        WeatherSnapshot::create([
            'location_key' => 'geo:-0.949,100.354',
            'provider_location_id' => 1633419,
            'name' => 'Kota Padang',
            'latitude' => -0.94924,
            'longitude' => 100.35427,
            'temperature' => 27.5,
            'condition' => 'Mendung',
            'payload' => ['hourly' => [], 'daily' => []],
            'fetched_at' => now()->subHour(),
        ]);
        Http::fake(['api.open-meteo.com/*' => Http::response([], 500)]);

        $this->getJson($this->url(['refresh' => 1]))
            ->assertOk()
            ->assertJsonPath('data.meta.source', 'cache')
            ->assertJsonPath('data.meta.stale', true)
            ->assertJsonPath('data.current.temperature', 27.5);
    }

    public function test_502_when_upstream_fails_without_snapshot(): void
    {
        Http::fake(['api.open-meteo.com/*' => Http::response([], 500)]);

        $this->getJson($this->url(['refresh' => 1]))->assertStatus(502);
    }
}