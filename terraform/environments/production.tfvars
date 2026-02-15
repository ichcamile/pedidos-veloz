# =============================================================================
# Terraform Variables - Ambiente de Produção
# =============================================================================

aws_region          = "us-east-1"
environment         = "production"
project_name        = "pedidos-veloz"

# VPC
vpc_cidr            = "10.0.0.0/16"
availability_zones  = ["us-east-1a", "us-east-1b", "us-east-1c"]

# EKS
eks_cluster_version     = "1.28"
eks_node_instance_types = ["t3.medium", "t3.large"]
eks_node_min_size       = 2
eks_node_max_size       = 10
eks_node_desired_size   = 3

# RDS
db_instance_class    = "db.t3.medium"
db_allocated_storage = 20
db_name              = "pedidos_db"
db_username          = "pedidos_user"
# db_password deve ser passada via variável de ambiente ou secrets manager
# export TF_VAR_db_password="sua_senha_segura"

# Monitoramento
enable_monitoring = true
