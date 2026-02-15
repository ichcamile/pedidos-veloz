# =============================================================================
# Serviço de Pedidos - Dockerfile Multi-stage
# =============================================================================

FROM node:20-alpine AS builder
RUN apk add --no-cache python3 make g++
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force
COPY . .

FROM node:20-alpine AS production
LABEL maintainer="Camile Pereira <camilesantana21@gmail.com>"
LABEL description="Serviço de Pedidos - Pedidos Veloz"
LABEL version="1.0.0"

RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001
RUN apk add --no-cache curl

WORKDIR /app
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nodejs:nodejs /app/package*.json ./
COPY --from=builder --chown=nodejs:nodejs /app/src ./src

USER nodejs
EXPOSE 3001

ENV NODE_ENV=production
ENV PORT=3001

HEALTHCHECK --interval=30s --timeout=10s --start-period=15s --retries=3 \
    CMD curl -f http://localhost:3001/health || exit 1

CMD ["node", "src/index.js"]
