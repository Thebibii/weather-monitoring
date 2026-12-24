# Resep image Weather Service: Laravel dijalankan php artisan serve seperti
# service Laravel pada project microservice lama. Versi PHP mengikuti PHP
# Laragon yang dipakai saat ini, yaitu PHP 8.2.
FROM composer:2 AS vendor
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install \
    --no-dev \
    --no-interaction \
    --no-progress \
    --prefer-dist \
    --optimize-autoloader \
    --no-scripts

FROM php:8.2-cli
RUN apt-get update \
    && apt-get install -y --no-install-recommends libzip-dev unzip \
    && docker-php-ext-install pdo_mysql bcmath zip \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY . .
COPY --from=vendor /app/vendor ./vendor
RUN mkdir -p storage/framework/cache storage/framework/sessions storage/framework/views storage/logs bootstrap/cache
EXPOSE 8000

# Jalankan migration terlebih dahulu, kemudian nyalakan Laravel
# development server, mengikuti pola service Laravel project lama.
# Compose menunggu MySQL healthy sebelum container ini start.
CMD ["sh", "-c", "php artisan migrate --force && php artisan serve --host=0.0.0.0 --port=8000 --no-reload"]