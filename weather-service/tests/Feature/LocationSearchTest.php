<?php
namespace Tests\Feature;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;
class LocationSearchTest extends TestCase
{
    public function test_search_returns_normalized_locations(): void
    {
        Http::fake([
            'geocoding-api.open-meteo.com/*' => Http::response([
                'results' => [[
                    'id' => 1633070,
                    'name' => 'Padang',
                    'admin1' => 'Sumatera Barat',
                    'country' => 'Indonesia',
                    'latitude' => -0.947083,
                    'longitude' => 100.417181,
                    'timezone' => 'Asia/Jakarta',
                ]],
            ]),
        ]);
        $this->getJson('/api/locations/search?q=Padang')
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Padang')
            ->assertJsonPath('data.0.admin1', 'Sumatera Barat')
            ->assertJsonPath('data.0.timezone', 'Asia/Jakarta');
    }
    public function test_search_requires_query(): void
    {
        $this->getJson('/api/locations/search')->assertUnprocessable();
    }
    public function test_search_returns_502_when_upstream_fails(): void
    {
        Http::fake([
            'geocoding-api.open-meteo.com/*' => Http::response([], 500),
        ]);
        $this->getJson('/api/locations/search?q=Padang')
            ->assertStatus(502)
            ->assertJsonPath('message', 'Layanan pencarian lokasi sedang tidak tersedia.');
    }
}
