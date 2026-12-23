<?php
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\LocationController;
use App\Http\Controllers\Api\WeatherController;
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
Route::get('/weather/current', [WeatherController::class, 'current']);
