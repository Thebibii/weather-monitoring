<?php
namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use App\Services\OpenMeteoClient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Throwable;
class LocationController extends Controller
{
    public function search(Request $request, OpenMeteoClient $client): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['required', 'string', 'min:2', 'max:100'],
        ]);
        try {
            $locations = $client->searchLocations($validated['q']);
        } catch (Throwable $e) {
            Log::warning('weather.location_search_failed', [
                'query' => $validated['q'],
                'error' => $e->getMessage(),
            ]);
            return response()->json([
                'message' => 'Layanan pencarian lokasi sedang tidak tersedia.',
            ], 502);
        }
        return response()->json(['data' => $locations]);
    }
}
