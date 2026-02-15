// =============================================================================
// Serviço de Pagamentos - Processamento de pagamentos
// =============================================================================

require('dotenv').config();

const express = require('express');
const { Pool } = require('pg');
const amqp = require('amqplib');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3002;

// Logger simples
const logger = {
    info: (msg) => console.log(JSON.stringify({ level: 'info', service: 'pagamentos', timestamp: new Date().toISOString(), ...msg })),
    error: (msg) => console.error(JSON.stringify({ level: 'error', service: 'pagamentos', timestamp: new Date().toISOString(), ...msg }))
};

// Database
const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://pedidos_user:pedidos_pass@localhost:5432/pedidos_db',
    max: 20
});

// RabbitMQ
let channel = null;

async function connectRabbitMQ() {
    try {
        const connection = await amqp.connect(process.env.RABBITMQ_URL || 'amqp://localhost:5672');
        channel = await connection.createChannel();
        await channel.assertExchange('pagamentos', 'topic', { durable: true });
        
        // Consumir eventos de pedidos criados
        await channel.assertQueue('pagamentos.processar', { durable: true });
        await channel.bindQueue('pagamentos.processar', 'pedidos', 'pedido.criado');
        
        channel.consume('pagamentos.processar', async (msg) => {
            if (msg) {
                const evento = JSON.parse(msg.content.toString());
                logger.info({ type: 'evento_recebido', eventType: evento.eventType });
                channel.ack(msg);
            }
        });
        
        logger.info({ type: 'rabbitmq_connected' });
    } catch (error) {
        logger.error({ type: 'rabbitmq_error', error: error.message });
        setTimeout(connectRabbitMQ, 5000);
    }
}

connectRabbitMQ();

// Middleware
app.use(express.json());
app.use((req, res, next) => {
    req.id = req.headers['x-request-id'] || uuidv4();
    res.setHeader('x-request-id', req.id);
    next();
});

// Health Check
app.get('/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        res.json({ status: 'healthy', service: 'pagamentos', timestamp: new Date().toISOString() });
    } catch (error) {
        res.status(503).json({ status: 'unhealthy', error: error.message });
    }
});

// Processar pagamento
app.post('/pagamentos', async (req, res) => {
    const { pedido_id, valor, metodo } = req.body;
    const pagamentoId = uuidv4();

    try {
        if (!pedido_id || !valor || !metodo) {
            return res.status(400).json({ error: 'Campos obrigatórios: pedido_id, valor, metodo' });
        }

        // Simular processamento do gateway de pagamento
        const aprovado = Math.random() > 0.1; // 90% de aprovação
        const status = aprovado ? 'APROVADO' : 'RECUSADO';

        const result = await pool.query(
            `INSERT INTO pagamentos (id, pedido_id, valor, metodo, status, created_at) 
             VALUES ($1, $2, $3, $4, $5, NOW()) RETURNING *`,
            [pagamentoId, pedido_id, valor, metodo, status]
        );

        // Publicar evento
        if (channel) {
            channel.publish(
                'pagamentos',
                `pagamento.${status.toLowerCase()}`,
                Buffer.from(JSON.stringify({
                    eventId: uuidv4(),
                    eventType: `PAGAMENTO_${status}`,
                    timestamp: new Date().toISOString(),
                    data: result.rows[0]
                })),
                { persistent: true }
            );
        }

        logger.info({ type: 'pagamento_processado', pagamentoId, status, valor, requestId: req.id });
        res.status(201).json(result.rows[0]);
    } catch (error) {
        logger.error({ type: 'pagamento_error', error: error.message, requestId: req.id });
        res.status(500).json({ error: 'Erro ao processar pagamento' });
    }
});

// Consultar pagamento
app.get('/pagamentos/:id', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM pagamentos WHERE id = $1', [req.params.id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Pagamento não encontrado' });
        }
        res.json(result.rows[0]);
    } catch (error) {
        logger.error({ type: 'pagamento_get_error', error: error.message, requestId: req.id });
        res.status(500).json({ error: 'Erro ao buscar pagamento' });
    }
});

// Listar pagamentos por pedido
app.get('/pagamentos/pedido/:pedidoId', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM pagamentos WHERE pedido_id = $1 ORDER BY created_at DESC',
            [req.params.pedidoId]
        );
        res.json(result.rows);
    } catch (error) {
        logger.error({ type: 'pagamentos_list_error', error: error.message, requestId: req.id });
        res.status(500).json({ error: 'Erro ao listar pagamentos' });
    }
});

// Start Server
app.listen(PORT, () => {
    logger.info({ type: 'server_start', message: `Serviço de Pagamentos running on port ${PORT}` });
});

module.exports = app;
