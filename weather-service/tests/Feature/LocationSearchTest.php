<?php
namespace Tests\Feature;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;
class LocationSearchTest extends TestCase
{
    public function test_search_returns_normalized_locations(): void
    {
        Http::fake([
            'nominatim.openstreetmap.org/*' => Http::response([]),
            'geocoding-api.open-meteo.com/*' => Http::response([
                'results' => [[
                    'id' => 1633419,
                    'name' => 'Kota Padang',
                    'admin1' => 'Sumatera Barat',
                    'admin2' => 'Kota Padang',
                    'country' => 'Indonesia',
                    'country_code' => 'ID',
                    'latitude' => -0.94924,
                    'longitude' => 100.35427,
                    'timezone' => 'Asia/Jakarta',
                    'population' => 942938,
                    'feature_code' => 'PPLA',
                ]],
            ]),
        ]);
        $this->getJson('/api/locations/search?q=Padang')
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Kota Padang')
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
            'nominatim.openstreetmap.org/*' => Http::response([]),
            'nominatim.openstreetmap.org/*' => Http::response([], 500),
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
            ->assertJsonCount(1, 'data');
    }

    public function test_search_filters_irrelevant_villages_and_foreign_results(): void
    {
        Http::fake([
            'nominatim.openstreetmap.org/*' => Http::response([]),
            'geocoding-api.open-meteo.com/*' => Http::response(['results' => [
                [
                    'id' => 1633419, 'name' => 'Kota Padang',
                    'admin1' => 'Sumatera Barat', 'admin2' => 'Kotamadya Padang',
                    'country' => 'Indonesia', 'country_code' => 'ID',
                    'latitude' => -0.94924, 'longitude' => 100.35427,
                    'timezone' => 'Asia/Jakarta', 'population' => 942938,
                    'feature_code' => 'PPLA',
                ],
                [
                    'id' => 1696772, 'name' => 'Padang',
                    'admin1' => 'Bicol', 'admin2' => 'Province of Albay',
                    'country' => 'Filipina', 'country_code' => 'PH',
                    'latitude' => 13.2196, 'longitude' => 123.7655,
                    'timezone' => 'Asia/Manila', 'population' => 2187,
                    'feature_code' => 'PPL',
                ],
                [
                    'id' => 1473329, 'name' => 'Padang',
                    'admin1' => 'Aceh', 'admin2' => 'Kabupaten Gayo Lues',
                    'country' => 'Indonesia', 'country_code' => 'ID',
                    'latitude' => 4.0567, 'longitude' => 97.0697,
                    'timezone' => 'Asia/Jakarta', 'feature_code' => 'PPL',
                ],
            ]]),
        ]);

        $this->getJson('/api/locations/search?q=Padang')
            ->assertOk()
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('data.0.name', 'Kota Padang')
            ->assertJsonPath('data.0.admin2', 'Kota Padang')
            ->assertJsonPath('data.1.name', 'Padang Panjang')
            ->assertJsonPath('data.2.name', 'Padang Pariaman');
    }

    public function test_search_finds_regency_via_nominatim(): void
    {
        Http::fake([
            'nominatim.openstreetmap.org/*' => Http::response([[
                'name' => 'Tanah Datar',
                'lat' => '-0.4689960',
                'lon' => '100.6361603',
                'type' => 'administrative',
                'importance' => 0.55,
                'address' => [
                    'county' => 'Tanah Datar',
                    'state' => 'Sumatera Barat',
                    'country' => 'Indonesia',
                    'country_code' => 'id',
                ],
            ]]),
            'geocoding-api.open-meteo.com/*' => Http::response(['results' => [[
                'id' => 6722569, 'name' => 'Tanah Datar',
                'admin1' => 'Riau', 'admin2' => 'Kota Pekanbaru',
                'country' => 'Indonesia', 'country_code' => 'ID',
                'latitude' => 0.5182, 'longitude' => 101.4505,
                'timezone' => 'Asia/Jakarta', 'feature_code' => 'PPL',
            ]]]),
        ]);

        $this->getJson('/api/locations/search?q='.urlencode('Tanah Datar'))
            ->assertOk()
            ->assertJsonPath('data.0.name', 'Tanah Datar')
            ->assertJsonPath('data.0.admin1', 'Sumatera Barat')
            ->assertJsonPath('data.0.admin2', 'Kabupaten Tanah Datar');
    }
}
