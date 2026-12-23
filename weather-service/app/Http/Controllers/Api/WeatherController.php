<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CurrentWeatherRequest;
use App\Services\WeatherService;
use Illuminate\Http\JsonResponse;

class WeatherController extends Controller
{
    public function current(CurrentWeatherRequest $request, WeatherService $service): JsonResponse
    {
        $data = $service->current($request->validated(), $request->boolean('refresh'));

        return response()->json([
            'message' => 'Cuaca saat ini.',
            'data' => $data,
        ]);
    }
}