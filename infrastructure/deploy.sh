#!/bin/bash
set -e

# Configuration
AWS_REGION="${AWS_REGION:-us-east-1}"
AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
ECR_REPO="${AWS_ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/fracadapt-backend"
IMAGE_TAG="${IMAGE_TAG:-latest}"

echo "🚀 Deploying FracAdapt Backend to ECS Fargate"
echo "================================================"
echo "Region: $AWS_REGION"
echo "Account: $AWS_ACCOUNT_ID"
echo "ECR Repo: $ECR_REPO"
echo "Image Tag: $IMAGE_TAG"
echo ""

# Step 1: Build Docker image
echo "📦 Building Docker image..."
docker build -t fracadapt-backend:$IMAGE_TAG .

# Step 2: Tag image for ECR
echo "🏷️  Tagging image for ECR..."
docker tag fracadapt-backend:$IMAGE_TAG $ECR_REPO:$IMAGE_TAG

# Step 3: Login to ECR
echo "🔐 Logging in to ECR..."
aws ecr get-login-password --region $AWS_REGION | docker login --username AWS --password-stdin $ECR_REPO

# Step 4: Push to ECR
echo "⬆️  Pushing image to ECR..."
docker push $ECR_REPO:$IMAGE_TAG

# Step 5: Update ECS service
echo "🔄 Updating ECS service..."
aws ecs update-service \
  --cluster fracadapt-cluster \
  --service fracadapt-backend-service \
  --force-new-deployment \
  --region $AWS_REGION

echo ""
echo "✅ Deployment initiated successfully!"
echo "Monitor deployment: aws ecs describe-services --cluster fracadapt-cluster --services fracadapt-backend-service --region $AWS_REGION"
