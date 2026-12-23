<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

// Menetapkan X-Request-Id untuk setiap request: diteruskan dari gateway
// bila ada, dibuat baru bila service dipanggil langsung. Semua log dalam
// request ini membawa requestId yang sama.
class AssignRequestId
{
    public function handle(Request $request, Closure $next): Response
    {
        $incoming = (string) $request->header('X-Request-Id', '');
        $requestId = preg_match('/^[A-Za-z0-9._-]{8,64}\z/', $incoming) === 1
            ? $incoming
            : (string) Str::uuid();

        $request->attributes->set('request_id', $requestId);
        Log::withContext(['requestId' => $requestId]);

        $started = microtime(true);
        $response = $next($request);
        $response->headers->set('X-Request-Id', $requestId);
        Log::channel('json')->info('weather.access', [
            'service' => 'weather-service',
            'method' => $request->method(),
            'path' => $request->path(),
            'status' => $response->getStatusCode(),
            'duration_ms' => (int) round((microtime(true) - $started) * 1000),
        ]);

        return $response;
    }
}