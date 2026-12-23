<?php
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\LocationController;
use Illuminate\Support\Facades\Route;
/*
|--------------------------------------------------------------------------
| Weather Service API
|--------------------------------------------------------------------------
|
| Route cuaca bersifat publik: pengunjung boleh melihat dan mencari
| cuaca tanpa login. Autentikasi JWT hanya untuk fitur favorit dan
| langganan di Subscription Service, diverifikasi di API Gateway.
|
*/
Route::get('/health', HealthController::class);
Route::get('/locations/search', [LocationController::class, 'search']);
