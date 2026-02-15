# Relatório Técnico - Parte Prática

**Projeto:** Pedidos Veloz - Plataforma de E-commerce em Microsserviços  
**Disciplina:** Cloud DevOps  
**Aluno:** Camile Pereira  
**Data:** Fevereiro de 2026

---

## 1. Visão Geral do Projeto

Este relatório documenta a implementação prática de uma plataforma de e-commerce em arquitetura de microsserviços, demonstrando conceitos modernos de DevOps, containerização, orquestração e observabilidade.

### 1.1 Objetivos

- Ambiente local automatizado e reproduzível com Docker Compose
- Conteinerização padronizada com boas práticas de segurança
- Orquestração em Kubernetes com configuração de produção
- Pipeline CI/CD completo com GitHub Actions
- Observabilidade com métricas, logs e tracing distribuído
- Infraestrutura como código com Terraform

---

## 2. Ambiente Local com Docker Compose

### 2.1 Arquitetura Multi-Serviço

O ambiente local foi projetado para replicar fielmente o ambiente de produção, permitindo que desenvolvedores testem suas alterações de forma consistente.

**Serviços implementados:**
- **API Gateway** (porta 3000): Ponto de entrada, roteamento e rate limiting
- **Serviço de Pedidos** (porta 3001): Criação e gestão de pedidos
- **Serviço de Pagamentos** (porta 3002): Processamento de transações
- **Serviço de Estoque** (porta 3003): Controle de inventário
- **PostgreSQL** (porta 5432): Banco de dados relacional
- **RabbitMQ** (porta 5672): Mensageria para eventos assíncronos
- **Prometheus** (porta 9090): Coleta de métricas
- **Grafana** (porta 3030): Visualização de dashboards
- **Jaeger** (porta 16686): Tracing distribuído

### 2.2 Redes e Volumes

```yaml
networks:
  pedidos-veloz-network:
    driver: bridge
    
volumes:
  postgres_data:     # Persistência do banco de dados
  rabbitmq_data:     # Persistência de filas
  prometheus_data:   # Histórico de métricas
  grafana_data:      # Dashboards e configurações
```

### 2.3 Comando de Execução

```bash
# Subir todos os serviços
docker-compose up -d

# Verificar status
docker-compose ps

# Ver logs de um serviço específico
docker-compose logs -f api-gateway
```

---

## 3. Conteinerização e Versionamento

### 3.1 Dockerfiles com Multi-Stage Build

Todos os serviços utilizam Dockerfiles otimizados com multi-stage build, separando o ambiente de build do ambiente de runtime:

```dockerfile
# Stage 1: Build
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

# Stage 2: Production
FROM node:20-alpine AS production
RUN addgroup -g 1001 -S nodejs && adduser -S nodejs -u 1001
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
USER nodejs
```

### 3.2 Boas Práticas de Segurança Implementadas

| Prática | Implementação |
|---------|---------------|
| Usuário não-root | `USER nodejs` com UID 1001 |
| Imagem base enxuta | `node:20-alpine` (apenas 50MB) |
| Healthcheck | Endpoint `/health` com validação periódica |
| Camadas otimizadas | COPY de `package*.json` antes do código |
| Secrets externalizados | Variáveis de ambiente via ConfigMaps/Secrets |

### 3.3 Versionamento de Imagens

O pipeline CI/CD gera tags automáticas baseadas em:
- Branch: `pedidosveloz/api-gateway:develop`
- Tag semântica: `pedidosveloz/api-gateway:v1.2.3`
- SHA do commit: `pedidosveloz/api-gateway:sha-abc1234`

---

## 4. Kubernetes - Produção

### 4.1 Manifests Organizados

A estrutura de manifests segue organização por tipo de recurso:

```
k8s/
├── base/
│   ├── namespace.yaml
│   ├── configmaps/
│   │   └── app-config.yaml
│   ├── secrets/
│   │   └── credentials.yaml
│   ├── deployments/
│   │   ├── api-gateway.yaml
│   │   ├── pedidos.yaml
│   │   ├── pagamentos.yaml
│   │   └── estoque.yaml
│   ├── services/
│   │   └── services.yaml
│   ├── hpa/
│   │   └── hpa.yaml
│   └── network-policies/
│       └── network-policies.yaml
```

### 4.2 ConfigMaps e Secrets

**ConfigMaps** para configurações não-sensíveis:
- URLs de serviços internos
- Nível de log
- Endpoints de observabilidade

**Secrets** para credenciais:
- DATABASE_URL
- PAYMENT_GATEWAY_KEY
- RABBITMQ_PASSWORD

### 4.3 Readiness e Liveness Probes

Todos os deployments incluem probes para garantir resiliência:

```yaml
readinessProbe:
  httpGet:
    path: /health
    port: 3000
  initialDelaySeconds: 10
  periodSeconds: 5
  
livenessProbe:
  httpGet:
    path: /health
    port: 3000
  initialDelaySeconds: 15
  periodSeconds: 10
```

### 4.4 Considerações de Segurança

**Pod Security Context:**
```yaml
securityContext:
  runAsNonRoot: true
  runAsUser: 1001
  allowPrivilegeEscalation: false
  readOnlyRootFilesystem: true
  capabilities:
    drop: ["ALL"]
```

**Network Policies** implementadas:
- Deny all ingress por padrão
- Permitir tráfego externo apenas para API Gateway
- Backend acessível apenas pelo Gateway
- Database acessível apenas pelos backends

---

## 5. Pipeline CI/CD

### 5.1 Workflow GitHub Actions

O pipeline implementa os seguintes estágios:

```
┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
│   Lint   │───▶│   Test   │───▶│  Build   │───▶│   Scan   │───▶│  Deploy  │
└──────────┘    └──────────┘    └──────────┘    └──────────┘    └──────────┘
```

### 5.2 Estágios Detalhados

| Estágio | Ferramenta | Descrição |
|---------|------------|-----------|
| Lint | ESLint | Análise estática de código |
| Test | Jest | Testes unitários com cobertura |
| Build | Docker Buildx | Build multi-plataforma (amd64/arm64) |
| Scan | Trivy | Vulnerabilidades CRITICAL/HIGH |
| Deploy | kubectl | Aplicação de manifests |

### 5.3 Secrets do Pipeline

- `DOCKER_USERNAME` / `DOCKER_PASSWORD`: Autenticação no registry
- `KUBE_CONFIG_STAGING`: Kubeconfig do cluster staging
- `KUBE_CONFIG_PRODUCTION`: Kubeconfig do cluster produção

---

## 6. Observabilidade

### 6.1 Métricas (Prometheus + Grafana)

**Métricas customizadas expostas:**
- `http_requests_total`: Contador de requisições por método/status
- `http_request_duration_seconds`: Histograma de latência
- `pedidos_created_total`: Contador de pedidos criados

**Dashboards implementados:**
- Overview: Visão geral do sistema
- Por Serviço: Métricas detalhadas de cada microsserviço
- Infraestrutura: Recursos do cluster (CPU, memória)

### 6.2 Logs Estruturados

Todos os serviços emitem logs em formato JSON:

```json
{
  "level": "info",
  "service": "pedidos",
  "timestamp": "2026-02-15T10:30:00.000Z",
  "type": "pedido_criado",
  "pedidoId": "uuid-xxx",
  "requestId": "req-xxx"
}
```

### 6.3 Tracing Distribuído (Jaeger)

Implementação via OpenTelemetry com propagação de contexto:
- Trace ID propagado entre serviços via headers
- Spans criados automaticamente para HTTP requests
- Visualização de dependências entre serviços

---

## 7. Deploy e Escalabilidade

### 7.1 Estratégia de Deploy: Rolling Update

**Configuração:**
```yaml
strategy:
  type: RollingUpdate
  rollingUpdate:
    maxSurge: 1        # Criar 1 pod novo antes de remover antigos
    maxUnavailable: 0  # Zero downtime
```

**Justificativa:** 
- Zero downtime durante deploys
- Rollback automático se probes falharem
- Transição gradual de versões

### 7.2 Horizontal Pod Autoscaler (HPA)

**Configuração para Pedidos (serviço crítico):**
```yaml
minReplicas: 2
maxReplicas: 15
metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
```

**Comportamento de Scale-up:**
- Estabilização: 0 segundos (imediato)
- Incremento: até 100% ou 4 pods por vez
- Período: 15 segundos

**Comportamento de Scale-down:**
- Estabilização: 300 segundos (5 minutos)
- Decremento: 10% por vez
- Evita flapping

**Justificativa:** A configuração permite absorver picos rápidos de tráfego durante campanhas promocionais, enquanto o cooldown de 5 minutos para scale-down evita oscilações desnecessárias.

---

## 8. Infraestrutura como Código (Terraform)

### 8.1 Recursos Provisionados

O módulo Terraform provisiona:
- **VPC**: Rede isolada com subnets públicas/privadas
- **EKS**: Cluster Kubernetes gerenciado
- **RDS**: PostgreSQL com Multi-AZ em produção
- **Amazon MQ**: RabbitMQ gerenciado
- **ECR**: Registry privado para imagens

### 8.2 Exemplo de Uso

```bash
# Inicializar Terraform
terraform init

# Planejar mudanças
terraform plan -var-file=environments/production.tfvars

# Aplicar infraestrutura
terraform apply -var-file=environments/production.tfvars
```

---

## 9. Conclusão

O projeto Pedidos Veloz demonstra uma implementação completa de práticas DevOps modernas, desde o ambiente de desenvolvimento até a produção. As principais conquistas incluem:

✅ **Reprodutibilidade:** Ambiente local idêntico à produção  
✅ **Automação:** Pipeline CI/CD completo com validações  
✅ **Segurança:** Containers não-root, Network Policies, Secrets  
✅ **Resiliência:** Probes, HPA, Rolling Update  
✅ **Observabilidade:** Métricas, logs e traces integrados  
✅ **Escalabilidade:** HPA configurado para picos de tráfego

---

## Anexos

### A. Comandos Úteis

```bash
# Ambiente local
docker-compose up -d
docker-compose logs -f
docker-compose down

# Kubernetes
kubectl apply -f k8s/base/
kubectl get pods -n pedidos-veloz
kubectl logs -f deployment/api-gateway -n pedidos-veloz
kubectl port-forward svc/api-gateway 3000:80 -n pedidos-veloz

# Terraform
terraform init
terraform plan
terraform apply
terraform destroy
```

### B. Endpoints da API

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | /health | Health check |
| GET | /metrics | Métricas Prometheus |
| POST | /api/pedidos | Criar pedido |
| GET | /api/pedidos | Listar pedidos |
| GET | /api/pedidos/:id | Buscar pedido |
| POST | /api/pagamentos | Processar pagamento |
| GET | /api/estoque/:produtoId | Consultar estoque |
