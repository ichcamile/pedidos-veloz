// =============================================================================
// Metrics - Prometheus metrics for observability
// =============================================================================

const client = require('prom-client');

// Registrar métricas padrão do Node.js
const register = new client.Registry();
client.collectDefaultMetrics({ register });

// Contador de requisições
const httpRequestsTotal = new client.Counter({
    name: 'http_requests_total',
    help: 'Total number of HTTP requests',
    labelNames: ['method', 'path', 'status'],
    registers: [register]
});

// Histograma de duração das requisições
const httpRequestDurationSeconds = new client.Histogram({
    name: 'http_request_duration_seconds',
    help: 'Duration of HTTP requests in seconds',
    labelNames: ['method', 'path', 'status'],
    buckets: [0.001, 0.005, 0.015, 0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 1],
    registers: [register]
});

// Middleware para contar requisições
const requestCounter = (req, res, next) => {
    res.on('finish', () => {
        const path = req.route ? req.route.path : req.path;
        httpRequestsTotal.labels(req.method, path, res.statusCode).inc();
    });
    next();
};

// Middleware para medir duração das requisições
const requestDuration = (req, res, next) => {
    const start = Date.now();
    
    res.on('finish', () => {
        const duration = (Date.now() - start) / 1000;
        const path = req.route ? req.route.path : req.path;
        httpRequestDurationSeconds.labels(req.method, path, res.statusCode).observe(duration);
    });
    
    next();
};

module.exports = {
    register,
    httpRequestsTotal,
    httpRequestDurationSeconds,
    requestCounter,
    requestDuration
};
