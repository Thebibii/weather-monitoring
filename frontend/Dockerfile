# Resep image frontend: React + Vite di-build menjadi file statis, lalu
# disajikan vite preview seperti ecommerce-ui pada project microservice lama.
FROM node:22-alpine
WORKDIR /app

# package*.json dulu supaya layer npm ci bisa di-cache.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

EXPOSE 5173
HEALTHCHECK --interval=10s --timeout=5s --retries=6 \
  CMD wget -q -O /dev/null http://127.0.0.1:5173/ || exit 1
# vite preview menangani fallback SPA dan proxy /api ke API Gateway.
CMD ["npx", "vite", "preview", "--host", "0.0.0.0", "--port", "5173", "--strictPort"]