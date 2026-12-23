<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SearchLocationRequest;
use App\Services\WeatherService;
use Illuminate\Http\JsonResponse;

// Controller tipis: validasi lewat FormRequest, logika di service layer.
class LocationController extends Controller
{
    public function search(SearchLocationRequest $request, WeatherService $service): JsonResponse
    {
        $data = $service->searchLocations($request->validated()['q']);

        return response()->json([
            'message' => 'Hasil pencarian lokasi.',
            'data' => $data,
        ]);
    }
}