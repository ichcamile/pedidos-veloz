# 🚀 Pedidos Veloz - Plataforma de E-commerce em Microsserviços

[![CI/CD Pipeline](https://github.com/ichcamile/pedidos-veloz/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/ichcamile/pedidos-veloz/actions)

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

## 📋 Sumário

- [Visão Geral](#-visão-geral)
- [Arquitetura](#-arquitetura)
- [Pré-requisitos](#-pré-requisitos)
- [Quick Start - Ambiente Local](#-quick-start---ambiente-local)
- [Estrutura do Projeto](#-estrutura-do-projeto)
- [Kubernetes - Produção](#-kubernetes---produção)
- [CI/CD Pipeline](#-cicd-pipeline)
- [Observabilidade](#-observabilidade)
- [Estratégias de Deploy e Escala](#-estratégias-de-deploy-e-escala)
- [Vídeo Pitch](#-vídeo-pitch)

---

## 🎯 Visão Geral

O **Pedidos Veloz** é uma plataforma de e-commerce desenvolvida em arquitetura de microsserviços, projetada para demonstrar práticas modernas de DevOps, incluindo:

- ✅ Ambiente local automatizado com Docker Compose
- ✅ Conteinerização otimizada com multi-stage builds
- ✅ Orquestração em Kubernetes para produção
- ✅ Pipeline CI/CD automatizado com GitHub Actions
- ✅ Observabilidade completa (métricas, logs, traces)
- ✅ Estratégias de deploy seguras (Rolling Update, Blue-Green)
- ✅ Escalabilidade automática com HPA

---

## 🏗 Arquitetura

```
                                    ┌─────────────────┐
                                    │   Load Balancer │
                                    └────────┬────────┘
                                             │
                                    ┌────────▼────────┐
                                    │   API Gateway   │
                                    │    (Port 3000)  │
                                    └────────┬────────┘
                                             │
                    ┌────────────────────────┼────────────────────────┐
                    │                        │                        │
           ┌────────▼────────┐     ┌────────▼────────┐     ┌────────▼────────┐
           │  Serviço de     │     │  Serviço de     │     │  Serviço de     │
           │    Pedidos      │     │   Pagamentos    │     │    Estoque      │
           │  (Port 3001)    │     │  (Port 3002)    │     │  (Port 3003)    │
           └────────┬────────┘     └────────┬────────┘     └────────┬────────┘
                    │                        │                        │
                    └────────────────────────┼────────────────────────┘
                                             │
                              ┌──────────────┴──────────────┐
                              │                             │
                    ┌─────────▼─────────┐       ┌──────────▼──────────┐
                    │    PostgreSQL     │       │      RabbitMQ       │
                    │   (Port 5432)     │       │    (Port 5672)      │
                    └───────────────────┘       └─────────────────────┘
```

### Serviços

| Serviço | Descrição | Porta |
|---------|-----------|-------|
| **API Gateway** | Ponto de entrada, roteamento e autenticação | 3000 |
| **Pedidos** | Criação e consulta de pedidos | 3001 |
| **Pagamentos** | Processamento e integração de pagamentos | 3002 |
| **Estoque** | Reserva e baixa de itens | 3003 |
| **PostgreSQL** | Banco de dados relacional | 5432 |
| **RabbitMQ** | Mensageria para eventos assíncronos | 5672/15672 |

---

## 📦 Pré-requisitos

- **Docker** >= 24.0
- **Docker Compose** >= 2.20
- **kubectl** >= 1.28
- **Node.js** >= 20 (para desenvolvimento local)
- **Minikube** ou **Kind** (para Kubernetes local)

---

## 🚀 Quick Start - Ambiente Local

### 1. Clone o repositório

```bash
git clone https://github.com/ichcamile/pedidos-veloz.git
cd pedidos-veloz
```

### 2. Suba todos os serviços com um único comando

```bash
docker-compose up -d
```

### 3. Verifique se todos os serviços estão rodando

```bash
docker-compose ps
```

### 4. Acesse a aplicação

- **API Gateway:** http://localhost:3000
- **RabbitMQ Management:** http://localhost:15672 (guest/guest)
- **Prometheus:** http://localhost:9090
- **Grafana:** http://localhost:3001 (admin/admin)
- **Jaeger:** http://localhost:16686

### 5. Teste a API

```bash
# Health check
curl http://localhost:3000/health

# Criar pedido
curl -X POST http://localhost:3000/api/pedidos \
  -H "Content-Type: application/json" \
  -d '{"produto": "Notebook", "quantidade": 1, "valor": 2500.00}'

# Listar pedidos
curl http://localhost:3000/api/pedidos

# Verificar estoque
curl http://localhost:3000/api/estoque/1
```

### 6. Para parar os serviços

```bash
docker-compose down
```

---

## 📁 Estrutura do Projeto

```
pedidos-veloz/
├── services/                    # Código fonte dos microsserviços
│   ├── api-gateway/
│   ├── pedidos/
│   ├── pagamentos/
│   └── estoque/
├── k8s/                         # Manifests Kubernetes
│   ├── base/                    # Recursos base
│   ├── overlays/                # Customizações por ambiente
│   └── observability/           # Stack de observabilidade
├── terraform/                   # Infraestrutura como código
├── .github/workflows/           # Pipelines CI/CD
├── docs/                        # Documentação
├── docker-compose.yml           # Ambiente local
└── README.md
```

---

## ☸️ Kubernetes - Produção

### Deploy no cluster

```bash
# Criar namespace
kubectl create namespace pedidos-veloz

# Aplicar ConfigMaps e Secrets
kubectl apply -f k8s/base/configmaps/
kubectl apply -f k8s/base/secrets/

# Deploy dos serviços
kubectl apply -f k8s/base/deployments/
kubectl apply -f k8s/base/services/

# Configurar HPA
kubectl apply -f k8s/base/hpa/
```

### Verificar status

```bash
kubectl get pods -n pedidos-veloz
kubectl get services -n pedidos-veloz
kubectl get hpa -n pedidos-veloz
```

### Acessar via port-forward (desenvolvimento)

```bash
kubectl port-forward svc/api-gateway 3000:3000 -n pedidos-veloz
```

---

## 🔄 CI/CD Pipeline

O pipeline GitHub Actions executa automaticamente:

```
┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
│   Lint   │───▶│   Test   │───▶│  Build   │───▶│   Scan   │───▶│  Deploy  │
└──────────┘    └──────────┘    └──────────┘    └──────────┘    └──────────┘
```

### Estágios:

1. **Lint:** Análise estática de código (ESLint)
2. **Test:** Testes unitários e de integração
3. **Build:** Construção de imagens Docker
4. **Scan:** Análise de vulnerabilidades (Trivy)
5. **Deploy:** Push para registry e deploy no cluster

### Secrets necessários no GitHub:

- `DOCKER_USERNAME`: Usuário do Docker Hub
- `DOCKER_PASSWORD`: Token do Docker Hub
- `KUBE_CONFIG`: Configuração do cluster Kubernetes

---

## 📊 Observabilidade

### Métricas (Prometheus + Grafana)

- Latência de requisições (p50, p95, p99)
- Taxa de erros por serviço
- Throughput (requests/segundo)
- Uso de recursos (CPU, memória)

### Logs

- Formato JSON estruturado
- Correlação via trace-id
- Agregação centralizada

### Traces (Jaeger)

- Rastreamento distribuído
- Visualização de dependências
- Análise de latência

### Dashboards Disponíveis

- **Overview:** Visão geral do sistema
- **Por Serviço:** Métricas detalhadas de cada microsserviço
- **Infraestrutura:** Recursos do cluster

---

## 📈 Estratégias de Deploy e Escala

### Deploy Strategy: Rolling Update

```yaml
strategy:
  type: RollingUpdate
  rollingUpdate:
    maxSurge: 1
    maxUnavailable: 0
```

**Justificativa:** Zero downtime durante deploys, rollback automático em caso de falha nas probes.

### Horizontal Pod Autoscaler (HPA)

```yaml
minReplicas: 2
maxReplicas: 10
targetCPUUtilizationPercentage: 70
```

**Justificativa:** Escalabilidade automática para absorver picos de tráfego durante campanhas promocionais.


---

## 👥 Contribuidores

- **Camile Pereira**

---

## 📄 Licença

Este projeto está sob a licença MIT. Veja o arquivo [LICENSE](LICENSE) para mais detalhes.
