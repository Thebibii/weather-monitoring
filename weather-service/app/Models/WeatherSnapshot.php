<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WeatherSnapshot extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'temperature' => 'float',
            'humidity' => 'integer',
            'apparent_temperature' => 'float',
            'weather_code' => 'integer',
            'wind_speed' => 'float',
            'payload' => 'array',
            'observed_at' => 'datetime',
            'fetched_at' => 'datetime',
        ];
    }

    public function isFresh(int $minutes = 15): bool
    {
        return $this->fetched_at !== null
            && $this->fetched_at->gt(now()->subMinutes($minutes));
    }
}