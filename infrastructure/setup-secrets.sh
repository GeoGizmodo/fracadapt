#!/bin/bash
set -e

AWS_REGION="${AWS_REGION:-us-east-1}"

echo "🔐 Setting up AWS Secrets Manager secrets"
echo "=========================================="

# Create secrets (replace with your actual values)
aws secretsmanager create-secret \
  --name fracadapt/opentopography-key \
  --secret-string "YOUR_OPENTOPOGRAPHY_API_KEY" \
  --region $AWS_REGION || echo "Secret already exists"

aws secretsmanager create-secret \
  --name fracadapt/planet-key \
  --secret-string "YOUR_PLANET_API_KEY" \
  --region $AWS_REGION || echo "Secret already exists"

aws secretsmanager create-secret \
  --name fracadapt/api-key \
  --secret-string "YOUR_API_KEY" \
  --region $AWS_REGION || echo "Secret already exists"

echo "✅ Secrets configured"
