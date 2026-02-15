-- =============================================================================
-- Script de Inicialização do Banco de Dados - Pedidos Veloz
-- =============================================================================

-- Criar extensão para UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================================================
-- Tabela de Pedidos
-- =============================================================================
CREATE TABLE IF NOT EXISTS pedidos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cliente VARCHAR(255) NOT NULL,
    itens JSONB NOT NULL,
    valor_total DECIMAL(10, 2) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDENTE',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para pedidos
CREATE INDEX IF NOT EXISTS idx_pedidos_status ON pedidos(status);
CREATE INDEX IF NOT EXISTS idx_pedidos_cliente ON pedidos(cliente);
CREATE INDEX IF NOT EXISTS idx_pedidos_created_at ON pedidos(created_at DESC);

-- =============================================================================
-- Tabela de Pagamentos
-- =============================================================================
CREATE TABLE IF NOT EXISTS pagamentos (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    pedido_id UUID REFERENCES pedidos(id),
    valor DECIMAL(10, 2) NOT NULL,
    metodo VARCHAR(50) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDENTE',
    gateway_id VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para pagamentos
CREATE INDEX IF NOT EXISTS idx_pagamentos_pedido_id ON pagamentos(pedido_id);
CREATE INDEX IF NOT EXISTS idx_pagamentos_status ON pagamentos(status);

-- =============================================================================
-- Tabela de Estoque
-- =============================================================================
CREATE TABLE IF NOT EXISTS estoque (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    produto_id VARCHAR(100) UNIQUE NOT NULL,
    produto_nome VARCHAR(255) NOT NULL,
    quantidade INTEGER NOT NULL DEFAULT 0,
    reservado INTEGER NOT NULL DEFAULT 0,
    preco_unitario DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para estoque
CREATE INDEX IF NOT EXISTS idx_estoque_produto_id ON estoque(produto_id);

-- =============================================================================
-- Tabela de Reservas de Estoque
-- =============================================================================
CREATE TABLE IF NOT EXISTS reservas_estoque (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    produto_id VARCHAR(100) REFERENCES estoque(produto_id),
    pedido_id UUID REFERENCES pedidos(id),
    quantidade INTEGER NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'RESERVADO',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Índices para reservas
CREATE INDEX IF NOT EXISTS idx_reservas_pedido_id ON reservas_estoque(pedido_id);
CREATE INDEX IF NOT EXISTS idx_reservas_status ON reservas_estoque(status);

-- =============================================================================
-- Dados Iniciais de Estoque
-- =============================================================================
INSERT INTO estoque (produto_id, produto_nome, quantidade, reservado, preco_unitario) VALUES
    ('PROD-001', 'Notebook Dell Inspiron', 50, 0, 3500.00),
    ('PROD-002', 'Mouse Logitech MX Master', 200, 0, 450.00),
    ('PROD-003', 'Teclado Mecânico Keychron', 100, 0, 650.00),
    ('PROD-004', 'Monitor LG 27" 4K', 30, 0, 2200.00),
    ('PROD-005', 'Headset HyperX Cloud', 150, 0, 380.00),
    ('PROD-006', 'Webcam Logitech C920', 80, 0, 520.00),
    ('PROD-007', 'SSD Samsung 1TB', 120, 0, 650.00),
    ('PROD-008', 'Cadeira Ergonômica', 25, 0, 1800.00)
ON CONFLICT (produto_id) DO NOTHING;

-- =============================================================================
-- Função para atualizar updated_at automaticamente
-- =============================================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers para atualizar updated_at
DROP TRIGGER IF EXISTS update_pedidos_updated_at ON pedidos;
CREATE TRIGGER update_pedidos_updated_at
    BEFORE UPDATE ON pedidos
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_estoque_updated_at ON estoque;
CREATE TRIGGER update_estoque_updated_at
    BEFORE UPDATE ON estoque
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
