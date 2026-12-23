<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('weather_snapshots', function (Blueprint $table) {
            $table->id();
            // Kunci stabil per lokasi: id provider bila ada, selain itu koordinat.
            $table->string('location_key')->unique();
            $table->unsignedBigInteger('provider_location_id')->nullable();
            $table->string('name');
            $table->string('admin1')->nullable();
            $table->string('country')->nullable();
            $table->decimal('latitude', 10, 6);
            $table->decimal('longitude', 10, 6);
            $table->string('timezone')->nullable();
            $table->decimal('temperature', 5, 2)->nullable();
            $table->unsignedTinyInteger('humidity')->nullable();
            $table->decimal('apparent_temperature', 5, 2)->nullable();
            $table->smallInteger('weather_code')->nullable();
            $table->string('condition')->nullable();
            $table->decimal('wind_speed', 6, 2)->nullable();
            // Prakiraan per jam & harian disimpan apa adanya sebagai JSON.
            $table->json('payload')->nullable();
            $table->timestamp('observed_at')->nullable();
            $table->timestamp('fetched_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('weather_snapshots');
    }
};