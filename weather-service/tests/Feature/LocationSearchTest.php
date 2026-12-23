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

    public function test_search_merges_spelling_variants_and_ranks_city_first(): void
    {
        Http::fake(function ($request) {
            parse_str((string) parse_url($request->url(), PHP_URL_QUERY), $params);
            $name = $params['name'] ?? '';
            if (stripos($request->url(), 'name=Padangpanjang') !== false) {
                return Http::response(['results' => [[
                    'id' => 1633375,
                    'name' => 'Padangpanjang',
                    'admin1' => 'Sumatera Barat',
                    'admin2' => 'Kota Padang Panjang',
                    'country' => 'Indonesia',
                    'latitude' => -0.45602,
                    'longitude' => 100.40521,
                    'timezone' => 'Asia/Jakarta',
                    'population' => 58627,
                    'feature_code' => 'PPL',
                ]]]);
            }

            return Http::response(['results' => [[
                'id' => 6705568,
                'name' => 'Padang Panjang',
                'admin1' => 'Aceh',
                'admin2' => 'Kabupaten Nagan Rayan',
                'country' => 'Indonesia',
                'latitude' => 4.0486,
                'longitude' => 96.2723,
                'timezone' => 'Asia/Jakarta',
                'feature_code' => 'PPL',
            ]]]);
        });

        $response = $this->getJson('/api/locations/search?q='.urlencode('Padang Panjang'));

        $response->assertOk()
            ->assertJsonPath('data.0.id', 1633375)
            ->assertJsonPath('data.0.admin1', 'Sumatera Barat')
            ->assertJsonPath('data.0.admin2', 'Kota Padang Panjang')
            ->assertJsonPath('data.1.admin1', 'Aceh');
    }
}
