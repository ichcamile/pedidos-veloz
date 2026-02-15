# =============================================================================
# API Gateway - Dockerfile Multi-stage
# =============================================================================
# Stage 1: Build
# Stage 2: Production (imagem enxuta)
# =============================================================================

# -----------------------------------------------------------------------------
# Stage 1: Build
# -----------------------------------------------------------------------------
FROM node:20-alpine AS builder

# Instalar dependências de build
RUN apk add --no-cache python3 make g++

WORKDIR /app

# Copiar arquivos de dependência primeiro (cache de layers)
COPY package*.json ./

# Instalar dependências de produção
RUN npm install --omit=dev && npm cache clean --force

# Copiar código fonte
COPY . .

# -----------------------------------------------------------------------------
# Stage 2: Production
# -----------------------------------------------------------------------------
FROM node:20-alpine AS production

# Labels para metadados da imagem
LABEL maintainer="Camile Pereira <camilesantana21@gmail.com>"
LABEL description="API Gateway - Pedidos Veloz"
LABEL version="1.0.0"

# Criar usuário não-root para segurança
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001

# Instalar apenas curl para healthcheck
RUN apk add --no-cache curl

WORKDIR /app

# Copiar arquivos do stage de build
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --from=builder --chown=nodejs:nodejs /app/package*.json ./
COPY --from=builder --chown=nodejs:nodejs /app/src ./src

# Usar usuário não-root
USER nodejs

# Expor porta
EXPOSE 3000

# Variáveis de ambiente padrão
ENV NODE_ENV=production
ENV PORT=3000

# Healthcheck
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:3000/health || exit 1

# Comando de inicialização
CMD ["node", "src/index.js"]
