#!/bin/sh
set -e
mkdir -p storage/framework/cache storage/framework/sessions storage/framework/views storage/logs bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache
attempt=1
until php artisan migrate --force --no-interaction; do
  if [ "$attempt" -ge 30 ]; then
    echo "Migrasi Weather Service gagal setelah $attempt percobaan" >&2
    exit 1
  fi
  echo "Database belum siap, migrasi diulang dalam 2 detik ($attempt/30)"
  attempt=$((attempt + 1))
  sleep 2
done
exec "$@"