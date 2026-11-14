# ==============================================================================
# Multi-stage Dockerfile untuk Backend Cahaya Sayur AR (Golang 1.27 + Alpine)
# Sesuai standar industri: binary statis berukuran kecil, cepat, dan aman.
# ==============================================================================

# --- Stage 1: Build & Compilation ---
FROM golang:1.27-alpine AS builder

WORKDIR /app

# Install dependency sistem yang dibutuhkan untuk build
RUN apk add --no-cache git ca-certificates

# Salin seluruh source code backend
COPY . .

# Konfigurasi GOPROXY dengan fallback
ENV GOPROXY=https://proxy.golang.org,https://goproxy.io,direct
RUN go mod download || go mod tidy

# Compile binary statis tanpa CGO dengan optimasi stripping debug symbol (-w -s)
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-w -s" -o /app/server ./cmd/api

# --- Stage 2: Runtime Production Image ---
FROM alpine:3.23

WORKDIR /app

# Set zona waktu ke Waktu Indonesia Barat (WIB / Asia/Jakarta)
RUN apk --no-cache add ca-certificates tzdata
ENV TZ=Asia/Jakarta

# Salin binary executable dan data seeder dari builder
RUN addgroup -S app && adduser -S app -G app
COPY --from=builder --chown=app:app /app/server .
COPY --from=builder --chown=app:app /app/seed_data ./seed_data
USER app

# Port default REST API
EXPOSE 8080

# Jalankan server
CMD ["/app/server"]
