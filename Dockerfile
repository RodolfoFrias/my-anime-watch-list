# Build stage for frontend
FROM node:20-alpine AS frontend-builder
WORKDIR /app/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Build stage for Rust backend
FROM rust:1.75-alpine AS backend-builder
RUN apk add --no-cache musl-dev openssl-dev openssl-libs-static pkgconf
WORKDIR /app
COPY server/ ./
# Build with static OpenSSL
ENV OPENSSL_STATIC=1
ENV OPENSSL_LIB_DIR=/usr/lib
ENV OPENSSL_INCLUDE_DIR=/usr/include
RUN cargo build --release

# Production stage
FROM alpine:3.19
RUN apk add --no-cache ca-certificates
WORKDIR /app

# Copy built artifacts
COPY --from=backend-builder /app/target/release/anime-watchlist-server ./server
COPY --from=frontend-builder /app/client/dist ./client/dist
COPY --from=backend-builder /app/migrations ./migrations

# Set environment variables
ENV RUST_LOG=info
ENV PORT=3000

EXPOSE 3000

CMD ["./server"]
