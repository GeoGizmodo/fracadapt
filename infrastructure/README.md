# AWS ECS Fargate Deployment

## Prerequisites

1. AWS CLI configured with appropriate credentials
2. Docker installed
3. Terraform (optional, for infrastructure as code)
4. VPC with public and private subnets

## Quick Start

### 1. Create ECR Repository
```bash
aws ecr create-repository --repository-name fracadapt-backend --region us-east-1
```

### 2. Setup Secrets
```bash
cd infrastructure
chmod +x setup-secrets.sh
./setup-secrets.sh
```

### 3. Deploy with Terraform (Recommended)
```bash
cd infrastructure/terraform

# Initialize Terraform
terraform init

# Create terraform.tfvars with your values
cat > terraform.tfvars <<EOF
aws_region = "us-east-1"
vpc_id = "vpc-xxxxx"
public_subnet_ids = ["subnet-xxxxx", "subnet-yyyyy"]
private_subnet_ids = ["subnet-zzzzz", "subnet-aaaaa"]
desired_count = 2
opentopography_secret_arn = "arn:aws:secretsmanager:us-east-1:ACCOUNT:secret:fracadapt/opentopography-key"
planet_secret_arn = "arn:aws:secretsmanager:us-east-1:ACCOUNT:secret:fracadapt/planet-key"
api_key_secret_arn = "arn:aws:secretsmanager:us-east-1:ACCOUNT:secret:fracadapt/api-key"
EOF

# Plan and apply
terraform plan
terraform apply
```

### 4. Deploy Application
```bash
cd infrastructure
chmod +x deploy.sh
./deploy.sh
```

## Manual Deployment Steps

If not using Terraform, follow these steps:

1. Create ECS cluster
2. Create task definition
3. Create ALB and target group
4. Create ECS service
5. Deploy container

See `ecs-task-definition.json` for task definition template.

## CI/CD with GitHub Actions

The `.github/workflows/deploy-ecs.yml` workflow automatically deploys on push to main.

Required GitHub secrets:
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`

## Monitoring

View logs:
```bash
aws logs tail /ecs/fracadapt-backend --follow
```

Check service status:
```bash
aws ecs describe-services --cluster fracadapt-cluster --services fracadapt-backend-service
```
