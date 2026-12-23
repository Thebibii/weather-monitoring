<?php
namespace App\Http\Controllers\Api;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Throwable;
class HealthController extends Controller
{
    public function __invoke(): JsonResponse
    {
        try {
            DB::selectOne('select 1 as ok');
            $database = 'ok';
        } catch (Throwable) {
            $database = 'unavailable';
        }
        return response()->json([
            'status' => $database === 'ok' ? 'ok' : 'degraded',
            'service' => 'weather-service',
            'database' => $database,
            'timestamp' => now()->toIso8601String(),
        ], $database === 'ok' ? 200 : 503);
    }
}
