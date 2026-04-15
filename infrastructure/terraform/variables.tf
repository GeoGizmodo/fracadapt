variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "us-east-1"
}

variable "vpc_id" {
  description = "VPC ID where ECS will run"
  type        = string
}

variable "public_subnet_ids" {
  description = "Public subnet IDs for ALB"
  type        = list(string)
}

variable "private_subnet_ids" {
  description = "Private subnet IDs for ECS tasks"
  type        = list(string)
}

variable "desired_count" {
  description = "Desired number of ECS tasks"
  type        = number
  default     = 2
}

variable "opentopography_secret_arn" {
  description = "ARN of OpenTopography API key in Secrets Manager"
  type        = string
}

variable "planet_secret_arn" {
  description = "ARN of Planet API key in Secrets Manager"
  type        = string
}

variable "api_key_secret_arn" {
  description = "ARN of API key in Secrets Manager"
  type        = string
}
