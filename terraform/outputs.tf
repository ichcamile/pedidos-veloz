# =============================================================================
# Outputs do Terraform
# =============================================================================

# VPC Outputs
output "vpc_id" {
  description = "ID da VPC"
  value       = module.vpc.vpc_id
}

output "private_subnets" {
  description = "IDs das subnets privadas"
  value       = module.vpc.private_subnets
}

output "public_subnets" {
  description = "IDs das subnets públicas"
  value       = module.vpc.public_subnets
}

# EKS Outputs
output "eks_cluster_name" {
  description = "Nome do cluster EKS"
  value       = module.eks.cluster_name
}

output "eks_cluster_endpoint" {
  description = "Endpoint do cluster EKS"
  value       = module.eks.cluster_endpoint
}

output "eks_cluster_security_group_id" {
  description = "Security group ID do cluster EKS"
  value       = module.eks.cluster_security_group_id
}

output "eks_config_command" {
  description = "Comando para configurar kubectl"
  value       = "aws eks update-kubeconfig --region ${var.aws_region} --name ${module.eks.cluster_name}"
}

# RDS Outputs
output "rds_endpoint" {
  description = "Endpoint do RDS PostgreSQL"
  value       = module.rds.db_instance_endpoint
}

output "rds_database_name" {
  description = "Nome do banco de dados"
  value       = module.rds.db_instance_name
}

# Amazon MQ Outputs
output "mq_broker_endpoint" {
  description = "Endpoint do Amazon MQ (RabbitMQ)"
  value       = aws_mq_broker.rabbitmq.instances[0].endpoints
}

output "mq_broker_console_url" {
  description = "URL do console do RabbitMQ"
  value       = aws_mq_broker.rabbitmq.instances[0].console_url
}

# ECR Outputs
output "ecr_repositories" {
  description = "URLs dos repositórios ECR"
  value = {
    for k, v in aws_ecr_repository.services : k => v.repository_url
  }
}

# Summary
output "connection_summary" {
  description = "Resumo de conexões"
  value = <<-EOT
    
    ==================== PEDIDOS VELOZ - INFRAESTRUTURA ====================
    
    EKS Cluster: ${module.eks.cluster_name}
    Região: ${var.aws_region}
    
    Para conectar ao cluster:
    $ aws eks update-kubeconfig --region ${var.aws_region} --name ${module.eks.cluster_name}
    
    Database:
    - Endpoint: ${module.rds.db_instance_endpoint}
    - Database: ${var.db_name}
    
    RabbitMQ Console: ${aws_mq_broker.rabbitmq.instances[0].console_url}
    
    =========================================================================
  EOT
}
