// =============================================================================
// Serviço de Estoque - Gestão de inventário
// =============================================================================

require('dotenv').config();

const express = require('express');
const { Pool } = require('pg');
const amqp = require('amqplib');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3003;

// Logger
const logger = {
    info: (msg) => console.log(JSON.stringify({ level: 'info', service: 'estoque', timestamp: new Date().toISOString(), ...msg })),
    error: (msg) => console.error(JSON.stringify({ level: 'error', service: 'estoque', timestamp: new Date().toISOString(), ...msg }))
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
        await channel.assertExchange('estoque', 'topic', { durable: true });
        
        // Consumir eventos de pedidos para reservar estoque
        await channel.assertQueue('estoque.reservar', { durable: true });
        await channel.bindQueue('estoque.reservar', 'pedidos', 'pedido.criado');
        
        channel.consume('estoque.reservar', async (msg) => {
            if (msg) {
                const evento = JSON.parse(msg.content.toString());
                logger.info({ type: 'evento_recebido', eventType: evento.eventType });
                // Aqui processaria a reserva automática de estoque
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
        res.json({ status: 'healthy', service: 'estoque', timestamp: new Date().toISOString() });
    } catch (error) {
        res.status(503).json({ status: 'unhealthy', error: error.message });
    }
});

// Consultar estoque de produto
app.get('/estoque/:produtoId', async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT * FROM estoque WHERE produto_id = $1',
            [req.params.produtoId]
        );
        
        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Produto não encontrado no estoque' });
        }
        
        res.json(result.rows[0]);
    } catch (error) {
        logger.error({ type: 'estoque_get_error', error: error.message, requestId: req.id });
        res.status(500).json({ error: 'Erro ao consultar estoque' });
    }
});

// Listar todos os itens do estoque
app.get('/estoque', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM estoque ORDER BY produto_nome');
        res.json(result.rows);
    } catch (error) {
        logger.error({ type: 'estoque_list_error', error: error.message, requestId: req.id });
        res.status(500).json({ error: 'Erro ao listar estoque' });
    }
});

// Reservar estoque
app.post('/estoque/reservar', async (req, res) => {
    const { produto_id, quantidade, pedido_id } = req.body;
    const reservaId = uuidv4();

    try {
        if (!produto_id || !quantidade || !pedido_id) {
            return res.status(400).json({ error: 'Campos obrigatórios: produto_id, quantidade, pedido_id' });
        }

        // Verificar disponibilidade
        const estoqueResult = await pool.query(
            'SELECT * FROM estoque WHERE produto_id = $1 FOR UPDATE',
            [produto_id]
        );

        if (estoqueResult.rows.length === 0) {
            return res.status(404).json({ error: 'Produto não encontrado' });
        }

        const estoque = estoqueResult.rows[0];
        const disponivel = estoque.quantidade - estoque.reservado;

        if (disponivel < quantidade) {
            return res.status(400).json({ 
                error: 'Estoque insuficiente',
                disponivel,
                solicitado: quantidade 
            });
        }

        // Atualizar reserva
        await pool.query(
            'UPDATE estoque SET reservado = reservado + $1, updated_at = NOW() WHERE produto_id = $2',
            [quantidade, produto_id]
        );

        // Registrar reserva
        const reservaResult = await pool.query(
            `INSERT INTO reservas_estoque (id, produto_id, pedido_id, quantidade, status, created_at) 
             VALUES ($1, $2, $3, $4, 'RESERVADO', NOW()) RETURNING *`,
            [reservaId, produto_id, pedido_id, quantidade]
        );

        // Publicar evento
        if (channel) {
            channel.publish(
                'estoque',
                'estoque.reservado',
                Buffer.from(JSON.stringify({
                    eventId: uuidv4(),
                    eventType: 'ESTOQUE_RESERVADO',
                    timestamp: new Date().toISOString(),
                    data: reservaResult.rows[0]
                })),
                { persistent: true }
            );
        }

        logger.info({ type: 'estoque_reservado', reservaId, produto_id, quantidade, requestId: req.id });
        res.status(201).json(reservaResult.rows[0]);
    } catch (error) {
        logger.error({ type: 'estoque_reserva_error', error: error.message, requestId: req.id });
        res.status(500).json({ error: 'Erro ao reservar estoque' });
    }
});

// Baixar estoque (confirmar reserva)
app.post('/estoque/baixar', async (req, res) => {
    const { reserva_id } = req.body;

    try {
        if (!reserva_id) {
            return res.status(400).json({ error: 'Campo obrigatório: reserva_id' });
        }

        // Buscar reserva
        const reservaResult = await pool.query(
            'SELECT * FROM reservas_estoque WHERE id = $1 AND status = $2',
            [reserva_id, 'RESERVADO']
        );

        if (reservaResult.rows.length === 0) {
            return res.status(404).json({ error: 'Reserva não encontrada ou já processada' });
        }

        const reserva = reservaResult.rows[0];

        // Baixar do estoque
        await pool.query(
            `UPDATE estoque SET 
                quantidade = quantidade - $1, 
                reservado = reservado - $1,
                updated_at = NOW() 
             WHERE produto_id = $2`,
            [reserva.quantidade, reserva.produto_id]
        );

        // Atualizar status da reserva
        await pool.query(
            'UPDATE reservas_estoque SET status = $1 WHERE id = $2',
            ['CONFIRMADO', reserva_id]
        );

        logger.info({ type: 'estoque_baixado', reserva_id, requestId: req.id });
        res.json({ message: 'Estoque baixado com sucesso', reserva_id });
    } catch (error) {
        logger.error({ type: 'estoque_baixa_error', error: error.message, requestId: req.id });
        res.status(500).json({ error: 'Erro ao baixar estoque' });
    }
});

// Cancelar reserva
app.post('/estoque/cancelar-reserva', async (req, res) => {
    const { reserva_id } = req.body;

    try {
        const reservaResult = await pool.query(
            'SELECT * FROM reservas_estoque WHERE id = $1 AND status = $2',
            [reserva_id, 'RESERVADO']
        );

        if (reservaResult.rows.length === 0) {
            return res.status(404).json({ error: 'Reserva não encontrada' });
        }

        const reserva = reservaResult.rows[0];

        // Liberar reserva
        await pool.query(
            'UPDATE estoque SET reservado = reservado - $1, updated_at = NOW() WHERE produto_id = $2',
            [reserva.quantidade, reserva.produto_id]
        );

        await pool.query(
            'UPDATE reservas_estoque SET status = $1 WHERE id = $2',
            ['CANCELADO', reserva_id]
        );

        logger.info({ type: 'reserva_cancelada', reserva_id, requestId: req.id });
        res.json({ message: 'Reserva cancelada com sucesso' });
    } catch (error) {
        logger.error({ type: 'estoque_cancelar_error', error: error.message, requestId: req.id });
        res.status(500).json({ error: 'Erro ao cancelar reserva' });
    }
});

// Start Server
app.listen(PORT, () => {
    logger.info({ type: 'server_start', message: `Serviço de Estoque running on port ${PORT}` });
});

module.exports = app;
