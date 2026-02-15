# =============================================================================
# Variáveis do Terraform
# =============================================================================

variable "aws_region" {
  description = "Região AWS para deploy da infraestrutura"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Ambiente de deployment (dev, staging, production)"
  type        = string
  default     = "production"
}

variable "project_name" {
  description = "Nome do projeto"
  type        = string
  default     = "pedidos-veloz"
}

variable "vpc_cidr" {
  description = "CIDR block para a VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "availability_zones" {
  description = "Zonas de disponibilidade"
  type        = list(string)
  default     = ["us-east-1a", "us-east-1b", "us-east-1c"]
}

variable "eks_cluster_version" {
  description = "Versão do Kubernetes no EKS"
  type        = string
  default     = "1.28"
}

variable "eks_node_instance_types" {
  description = "Tipos de instância para os worker nodes"
  type        = list(string)
  default     = ["t3.medium", "t3.large"]
}

variable "eks_node_min_size" {
  description = "Número mínimo de worker nodes"
  type        = number
  default     = 2
}

variable "eks_node_max_size" {
  description = "Número máximo de worker nodes"
  type        = number
  default     = 10
}

variable "eks_node_desired_size" {
  description = "Número desejado de worker nodes"
  type        = number
  default     = 3
}

variable "db_instance_class" {
  description = "Classe de instância do RDS"
  type        = string
  default     = "db.t3.medium"
}

variable "db_allocated_storage" {
  description = "Armazenamento alocado para o RDS (GB)"
  type        = number
  default     = 20
}

variable "db_name" {
  description = "Nome do banco de dados"
  type        = string
  default     = "pedidos_db"
}

variable "db_username" {
  description = "Usuário do banco de dados"
  type        = string
  default     = "pedidos_user"
  sensitive   = true
}

variable "db_password" {
  description = "Senha do banco de dados"
  type        = string
  sensitive   = true
}

variable "enable_monitoring" {
  description = "Habilitar stack de monitoramento (Prometheus/Grafana)"
  type        = bool
  default     = true
}
