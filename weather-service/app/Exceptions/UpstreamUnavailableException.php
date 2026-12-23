<?php

namespace App\Exceptions;

use Exception;
use Illuminate\Http\JsonResponse;

// Kegagalan layanan eksternal diterjemahkan menjadi 502 dengan
// envelope yang sama seperti service lain: { message }.
class UpstreamUnavailableException extends Exception
{
    public function __construct(string $message = 'Layanan eksternal sedang tidak tersedia.')
    {
        parent::__construct($message);
    }

    public function render(): JsonResponse
    {
        return response()->json(['message' => $this->getMessage()], 502);
    }
}