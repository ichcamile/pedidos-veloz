# Relatório Teórico - Entrega Contínua de Plataforma de Pedidos em Microsserviços

**Disciplina:** Cloud DevOps  
**Aluno:** Camile Santana  
**Data:** Fevereiro de 2026

---

## 1. Introdução

Este relatório apresenta a fundamentação teórica para o projeto de modernização da aplicação "Pedidos Veloz", uma plataforma de e-commerce que necessita migrar de um ambiente tradicional para uma arquitetura cloud-native. O objetivo é estabelecer as bases conceituais que sustentam as decisões arquiteturais do projeto.

---

## 2. Arquitetura de Microsserviços e DevOps Cloud-Native

### 2.1 Conceito de Microsserviços

A arquitetura de microsserviços é um estilo arquitetural que estrutura uma aplicação como uma coleção de serviços independentes, cada um executando em seu próprio processo e comunicando-se através de mecanismos leves, geralmente APIs HTTP/REST ou mensageria assíncrona (Newman, 2015).

**Características principais:**
- **Independência de deploy:** Cada serviço pode ser implantado independentemente
- **Descentralização:** Cada equipe é responsável por seu serviço de ponta a ponta
- **Resiliência:** Falhas são isoladas, não afetando todo o sistema
- **Escalabilidade granular:** Serviços podem escalar individualmente conforme demanda

No contexto do projeto Pedidos Veloz, a aplicação foi decomposta em: API Gateway, Serviço de Pedidos, Serviço de Pagamentos, Serviço de Estoque e infraestrutura de suporte (PostgreSQL e RabbitMQ).

### 2.2 O Papel do DevOps em Ambientes Cloud-Native

DevOps representa a convergência entre desenvolvimento (Dev) e operações (Ops), promovendo colaboração, automação e entrega contínua. Em ambientes cloud-native, DevOps se materializa através de:

- **Infrastructure as Code (IaC):** Toda infraestrutura é definida em código versionado (Terraform)
- **CI/CD:** Pipelines automatizados garantem builds, testes e deploys consistentes
- **Observabilidade:** Métricas, logs e traces fornecem visibilidade total do sistema
- **GitOps:** O estado desejado do sistema é declarado em repositórios Git

---

## 3. Conteinerização: Docker vs Kubernetes

### 3.1 Docker e Conteinerização

Docker é uma plataforma de conteinerização que empacota aplicações e suas dependências em unidades padronizadas chamadas containers. Diferentemente de máquinas virtuais, containers compartilham o kernel do host, tornando-os mais leves e eficientes.

**Componentes Docker utilizados no projeto:**
- **Dockerfile:** Define como construir a imagem do container
- **Docker Compose:** Orquestra múltiplos containers localmente
- **Multi-stage builds:** Otimiza tamanho das imagens separando build de runtime

### 3.2 Kubernetes e Orquestração

Kubernetes (K8s) é uma plataforma de orquestração de containers que automatiza deploy, scaling e gerenciamento de aplicações containerizadas. Enquanto Docker foca em containers individuais, Kubernetes gerencia clusters de containers em produção.

| Aspecto | Docker/Compose | Kubernetes |
|---------|----------------|------------|
| **Escopo** | Desenvolvimento local | Produção em escala |
| **Scaling** | Manual | Automático (HPA/VPA) |
| **Self-healing** | Limitado | Nativo |
| **Service Discovery** | DNS simples | DNS + Services |
| **Configuração** | Variáveis de ambiente | ConfigMaps/Secrets |

**Quando usar cada um:**
- **Docker Compose:** Ambiente de desenvolvimento local, testes de integração
- **Kubernetes:** Produção, staging, ambientes que requerem alta disponibilidade

---

## 4. Orquestração de Containers em Kubernetes

### 4.1 Objetos Fundamentais

- **Pod:** Menor unidade deployável, encapsula um ou mais containers
- **Deployment:** Gerencia réplicas de Pods com estratégias de rollout
- **Service:** Expõe Pods através de um endpoint estável
- **ConfigMap/Secret:** Externaliza configurações e credenciais
- **HPA (Horizontal Pod Autoscaler):** Escala Pods baseado em métricas

### 4.2 Estratégias de Deploy

Para o projeto Pedidos Veloz, adotamos **Rolling Update** com suporte a **Blue-Green** para serviços críticos:

- **Rolling Update:** Atualização gradual, substituindo Pods incrementalmente
- **Blue-Green:** Dois ambientes paralelos, switch instantâneo de tráfego
- **Canary:** Liberação gradual para percentual de usuários (implementado via Istio)

---

## 5. CI/CD em Ambientes Distribuídos

### 5.1 Pipeline de Entrega Contínua

O pipeline implementado com GitHub Actions segue os estágios:

1. **Build:** Compilação e construção de imagens Docker
2. **Test:** Execução de testes unitários e de integração
3. **Security Scan:** Análise de vulnerabilidades (Trivy)
4. **Push:** Publicação de imagens no registry
5. **Deploy:** Aplicação de manifests no cluster Kubernetes

### 5.2 Boas Práticas Implementadas

- Secrets gerenciados pelo GitHub Secrets
- Cache de dependências para builds mais rápidos
- Gates de qualidade antes de deploy em produção
- Versionamento semântico de imagens

---

## 6. Observabilidade: Os Três Pilares

### 6.1 Métricas

Dados numéricos agregados que indicam o comportamento do sistema:
- **Prometheus:** Coleta e armazena métricas
- **Grafana:** Visualização e dashboards
- **Métricas customizadas:** Latência de requests, taxa de erros, throughput

### 6.2 Logs

Registros de eventos discretos do sistema:
- **Logs estruturados (JSON):** Facilita parsing e busca
- **Centralização:** Agregação em plataforma única
- **Correlação:** IDs de trace conectam logs entre serviços

### 6.3 Traces (Distributed Tracing)

Rastreamento de requisições através de múltiplos serviços:
- **OpenTelemetry:** SDK de instrumentação
- **Jaeger:** Visualização de traces
- **Context Propagation:** Headers propagam trace-id entre serviços

---

## 7. Justificativa das Decisões Arquiteturais

| Decisão | Justificativa |
|---------|--------------|
| **Node.js para serviços** | Alta performance I/O, ecossistema maduro, facilidade de containerização |
| **PostgreSQL** | ACID compliance, suporte a transações complexas de pedidos |
| **RabbitMQ** | Desacoplamento entre serviços, garantia de entrega de eventos |
| **Rolling Update** | Zero downtime, rollback automático em caso de falha |
| **HPA baseado em CPU/Memory** | Escalabilidade automática para picos de tráfego promocional |
| **Istio Service Mesh** | mTLS automático, traffic management avançado, observabilidade |

---

## 8. Case de Referência: Spotify

O Spotify é referência em arquitetura de microsserviços, operando centenas de serviços em Kubernetes. Conforme documentado em seu blog de engenharia, a empresa utiliza:

- **Backstage:** Plataforma de developer experience (open source)
- **Golden Paths:** Templates padronizados para novos serviços
- **CI/CD automatizado:** Mais de 1000 deploys por dia
- **Observabilidade:** Stack próprio baseado em métricas e traces

Esta arquitetura de referência influenciou as decisões do projeto Pedidos Veloz, especialmente na padronização de templates e automação de pipelines.

---

## 9. Conclusão

A modernização da aplicação Pedidos Veloz através de arquitetura cloud-native, containerização com Docker, orquestração com Kubernetes e automação via CI/CD representa a adoção de práticas consolidadas no mercado. A combinação de observabilidade avançada com estratégias de deploy seguras permitirá à Loja Veloz atender aos picos de demanda promocionais com confiabilidade e agilidade.

---

## Referências

- Kubernetes Documentation. Disponível em: https://kubernetes.io/docs/
- Docker Documentation. Disponível em: https://docs.docker.com/
- The Twelve-Factor App. Disponível em: https://12factor.net/
- Newman, S. (2015). Building Microservices. O'Reilly Media.
- Spotify Engineering Blog. Disponível em: https://engineering.atspotify.com/
- OpenTelemetry Documentation. Disponível em: https://opentelemetry.io/docs/
