// =============================================================================
// Serviço de Pedidos - Criação e consulta de pedidos
// =============================================================================

require('dotenv').config();

const express = require('express');
const { Pool } = require('pg');
const amqp = require('amqplib');
const { v4: uuidv4 } = require('uuid');
const logger = require('./logger');
const metrics = require('./metrics');

const app = express();
const PORT = process.env.PORT || 3001;

// =============================================================================
// Database Connection
// =============================================================================

const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://pedidos_user:pedidos_pass@localhost:5432/pedidos_db',
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
});

// =============================================================================
// RabbitMQ Connection
// =============================================================================

let channel = null;

async function connectRabbitMQ() {
    try {
        const connection = await amqp.connect(process.env.RABBITMQ_URL || 'amqp://localhost:5672');
        channel = await connection.createChannel();
        await channel.assertExchange('pedidos', 'topic', { durable: true });
        await channel.assertQueue('pedidos.criados', { durable: true });
        await channel.bindQueue('pedidos.criados', 'pedidos', 'pedido.criado');
        logger.info({ type: 'rabbitmq_connected', message: 'Connected to RabbitMQ' });
    } catch (error) {
        logger.error({ type: 'rabbitmq_error', error: error.message });
        setTimeout(connectRabbitMQ, 5000);
    }
}

connectRabbitMQ();

// =============================================================================
// Middleware
// =============================================================================

app.use(express.json());

app.use((req, res, next) => {
    req.id = req.headers['x-request-id'] || uuidv4();
    res.setHeader('x-request-id', req.id);
    next();
});

app.use(metrics.requestCounter);
app.use(metrics.requestDuration);

// =============================================================================
// Health Check
// =============================================================================

app.get('/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        res.status(200).json({
            status: 'healthy',
            service: 'pedidos',
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(503).json({
            status: 'unhealthy',
            error: error.message
        });
    }
});

// =============================================================================
// Metrics
// =============================================================================

app.get('/metrics', async (req, res) => {
    res.set('Content-Type', metrics.register.contentType);
    res.end(await metrics.register.metrics());
});

// =============================================================================
// API Routes
// =============================================================================

// Criar pedido
app.post('/pedidos', async (req, res) => {
    const { cliente, itens, valor_total } = req.body;
    const pedidoId = uuidv4();
    const startTime = Date.now();

    try {
        // Validação
        if (!cliente || !itens || !valor_total) {
            return res.status(400).json({ 
                error: 'Campos obrigatórios: cliente, itens, valor_total' 
            });
        }

        // Inserir no banco
        const result = await pool.query(
            `INSERT INTO pedidos (id, cliente, itens, valor_total, status, created_at, updated_at) 
             VALUES ($1, $2, $3, $4, $5, NOW(), NOW()) 
             RETURNING *`,
            [pedidoId, cliente, JSON.stringify(itens), valor_total, 'PENDENTE']
        );

        const pedido = result.rows[0];

        // Publicar evento
        if (channel) {
            channel.publish(
                'pedidos',
                'pedido.criado',
                Buffer.from(JSON.stringify({
                    eventId: uuidv4(),
                    eventType: 'PEDIDO_CRIADO',
                    timestamp: new Date().toISOString(),
                    data: pedido
                })),
                { persistent: true }
            );
        }

        logger.info({
            type: 'pedido_criado',
            pedidoId,
            cliente,
            valor_total,
            duration: Date.now() - startTime,
            requestId: req.id
        });

        res.status(201).json(pedido);
    } catch (error) {
        logger.error({
            type: 'pedido_error',
            error: error.message,
            requestId: req.id
        });
        res.status(500).json({ error: 'Erro ao criar pedido' });
    }
});

// Listar pedidos
app.get('/pedidos', async (req, res) => {
    try {
        const { page = 1, limit = 10 } = req.query;
        const offset = (page - 1) * limit;

        const result = await pool.query(
            'SELECT * FROM pedidos ORDER BY created_at DESC LIMIT $1 OFFSET $2',
            [limit, offset]
        );

        const countResult = await pool.query('SELECT COUNT(*) FROM pedidos');
        const total = parseInt(countResult.rows[0].count);

        res.json({
            data: result.rows,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        logger.error({
            type: 'pedidos_list_error',
            error: error.message,
            requestId: req.id
        });
        res.status(500).json({ error: 'Erro ao listar pedidos' });
    }
});

// Buscar pedido por ID
app.get('/pedidos/:id', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM pedidos WHERE id = $1',
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Pedido não encontrado' });
        }

        res.json(result.rows[0]);
    } catch (error) {
        logger.error({
            type: 'pedido_get_error',
            error: error.message,
            requestId: req.id
        });
        res.status(500).json({ error: 'Erro ao buscar pedido' });
    }
});

// Atualizar status do pedido
app.patch('/pedidos/:id/status', async (req, res) => {
    const { status } = req.body;
    const validStatuses = ['PENDENTE', 'CONFIRMADO', 'PAGO', 'ENVIADO', 'ENTREGUE', 'CANCELADO'];

    try {
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ 
                error: `Status inválido. Valores permitidos: ${validStatuses.join(', ')}` 
            });
        }

        const result = await pool.query(
            'UPDATE pedidos SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
            [status, req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Pedido não encontrado' });
        }

        // Publicar evento de atualização
        if (channel) {
            channel.publish(
                'pedidos',
                'pedido.atualizado',
                Buffer.from(JSON.stringify({
                    eventId: uuidv4(),
                    eventType: 'PEDIDO_ATUALIZADO',
                    timestamp: new Date().toISOString(),
                    data: result.rows[0]
                })),
                { persistent: true }
            );
        }

        res.json(result.rows[0]);
    } catch (error) {
        logger.error({
            type: 'pedido_update_error',
            error: error.message,
            requestId: req.id
        });
        res.status(500).json({ error: 'Erro ao atualizar pedido' });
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
    res.status(500).json({ error: 'Internal Server Error' });
});

// =============================================================================
// Start Server
// =============================================================================

app.listen(PORT, () => {
    logger.info({
        type: 'server_start',
        message: `Serviço de Pedidos running on port ${PORT}`,
        environment: process.env.NODE_ENV || 'development'
    });
});

module.exports = app;
