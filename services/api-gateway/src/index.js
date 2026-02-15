// =============================================================================
// API Gateway - Ponto de entrada da aplicação Pedidos Veloz
// =============================================================================

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const logger = require('./logger');
const metrics = require('./metrics');

const app = express();
const PORT = process.env.PORT || 3000;

// =============================================================================
// Middleware Configuration
// =============================================================================

// Segurança
app.use(helmet());

// CORS
app.use(cors());

// Body parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request ID para tracing
app.use((req, res, next) => {
    req.id = req.headers['x-request-id'] || uuidv4();
    res.setHeader('x-request-id', req.id);
    next();
});

// Logging
app.use(morgan('combined', {
    stream: { write: message => logger.info(message.trim()) }
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    max: 100, // limite de 100 requests por janela
    message: { error: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

// Métricas Prometheus
app.use(metrics.requestCounter);
app.use(metrics.requestDuration);

// =============================================================================
// Service URLs
// =============================================================================

const SERVICES = {
    pedidos: process.env.PEDIDOS_SERVICE_URL || 'http://localhost:3001',
    pagamentos: process.env.PAGAMENTOS_SERVICE_URL || 'http://localhost:3002',
    estoque: process.env.ESTOQUE_SERVICE_URL || 'http://localhost:3003'
};

// =============================================================================
// Helper: Proxy para microsserviços
// =============================================================================

async function proxyRequest(service, path, method, data, headers) {
    const url = `${SERVICES[service]}${path}`;
    const startTime = Date.now();

    try {
        const response = await axios({
            method,
            url,
            data,
            headers: {
                'x-request-id': headers['x-request-id'],
                'Content-Type': 'application/json'
            },
            timeout: 5000
        });

        logger.info({
            type: 'proxy_success',
            service,
            path,
            method,
            statusCode: response.status,
            duration: Date.now() - startTime
        });

        return response.data;
    } catch (error) {
        logger.error({
            type: 'proxy_error',
            service,
            path,
            method,
            error: error.message,
            duration: Date.now() - startTime
        });
        throw error;
    }
}

// =============================================================================
// Health Check
// =============================================================================

app.get('/health', (req, res) => {
    res.status(200).json({
        status: 'healthy',
        service: 'api-gateway',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

app.get('/ready', async (req, res) => {
    const checks = {};
    
    for (const [service, url] of Object.entries(SERVICES)) {
        try {
            await axios.get(`${url}/health`, { timeout: 2000 });
            checks[service] = 'healthy';
        } catch {
            checks[service] = 'unhealthy';
        }
    }
    
    const allHealthy = Object.values(checks).every(s => s === 'healthy');
    res.status(allHealthy ? 200 : 503).json({
        status: allHealthy ? 'ready' : 'degraded',
        services: checks
    });
});

// =============================================================================
// Metrics endpoint
// =============================================================================

app.get('/metrics', async (req, res) => {
    res.set('Content-Type', metrics.register.contentType);
    res.end(await metrics.register.metrics());
});

// =============================================================================
// API Routes - Pedidos
// =============================================================================

// Criar pedido
app.post('/api/pedidos', async (req, res) => {
    try {
        const result = await proxyRequest('pedidos', '/pedidos', 'POST', req.body, { 'x-request-id': req.id });
        res.status(201).json(result);
    } catch (error) {
        res.status(error.response?.status || 500).json({
            error: 'Erro ao criar pedido',
            message: error.message,
            requestId: req.id
        });
    }
});

// Listar pedidos
app.get('/api/pedidos', async (req, res) => {
    try {
        const result = await proxyRequest('pedidos', '/pedidos', 'GET', null, { 'x-request-id': req.id });
        res.json(result);
    } catch (error) {
        res.status(error.response?.status || 500).json({
            error: 'Erro ao listar pedidos',
            message: error.message,
            requestId: req.id
        });
    }
});

// Buscar pedido por ID
app.get('/api/pedidos/:id', async (req, res) => {
    try {
        const result = await proxyRequest('pedidos', `/pedidos/${req.params.id}`, 'GET', null, { 'x-request-id': req.id });
        res.json(result);
    } catch (error) {
        res.status(error.response?.status || 500).json({
            error: 'Erro ao buscar pedido',
            message: error.message,
            requestId: req.id
        });
    }
});

// =============================================================================
// API Routes - Pagamentos
// =============================================================================

// Processar pagamento
app.post('/api/pagamentos', async (req, res) => {
    try {
        const result = await proxyRequest('pagamentos', '/pagamentos', 'POST', req.body, { 'x-request-id': req.id });
        res.status(201).json(result);
    } catch (error) {
        res.status(error.response?.status || 500).json({
            error: 'Erro ao processar pagamento',
            message: error.message,
            requestId: req.id
        });
    }
});

// Consultar status do pagamento
app.get('/api/pagamentos/:id', async (req, res) => {
    try {
        const result = await proxyRequest('pagamentos', `/pagamentos/${req.params.id}`, 'GET', null, { 'x-request-id': req.id });
        res.json(result);
    } catch (error) {
        res.status(error.response?.status || 500).json({
            error: 'Erro ao consultar pagamento',
            message: error.message,
            requestId: req.id
        });
    }
});

// =============================================================================
// API Routes - Estoque
// =============================================================================

// Consultar estoque
app.get('/api/estoque/:produtoId', async (req, res) => {
    try {
        const result = await proxyRequest('estoque', `/estoque/${req.params.produtoId}`, 'GET', null, { 'x-request-id': req.id });
        res.json(result);
    } catch (error) {
        res.status(error.response?.status || 500).json({
            error: 'Erro ao consultar estoque',
            message: error.message,
            requestId: req.id
        });
    }
});

// Reservar estoque
app.post('/api/estoque/reservar', async (req, res) => {
    try {
        const result = await proxyRequest('estoque', '/estoque/reservar', 'POST', req.body, { 'x-request-id': req.id });
        res.status(201).json(result);
    } catch (error) {
        res.status(error.response?.status || 500).json({
            error: 'Erro ao reservar estoque',
            message: error.message,
            requestId: req.id
        });
    }
});

// =============================================================================
// Error Handler
// =============================================================================

app.use((err, req, res, next) => {
    logger.error({
        type: 'unhandled_error',
        error: err.message,
        stack: err.stack,
        requestId: req.id
    });

    res.status(500).json({
        error: 'Internal Server Error',
        requestId: req.id
    });
});

// 404 Handler
app.use((req, res) => {
    res.status(404).json({
        error: 'Not Found',
        path: req.path,
        requestId: req.id
    });
});

// =============================================================================
// Start Server
// =============================================================================

app.listen(PORT, () => {
    logger.info({
        type: 'server_start',
        message: `API Gateway running on port ${PORT}`,
        environment: process.env.NODE_ENV || 'development'
    });
});

module.exports = app;
