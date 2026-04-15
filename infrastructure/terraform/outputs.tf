output "ecr_repository_url" {
  description = "ECR repository URL"
  value       = aws_ecr_repository.fracadapt_backend.repository_url
}

output "alb_dns_name" {
  description = "ALB DNS name"
  value       = aws_lb.fracadapt.dns_name
}

output "ecs_cluster_name" {
  description = "ECS cluster name"
  value       = aws_ecs_cluster.fracadapt.name
}

output "ecs_service_name" {
  description = "ECS service name"
  value       = aws_ecs_service.fracadapt_backend.name
}
