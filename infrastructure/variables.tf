variable "aws_region" {
  description = "AWS region for resources"
  type        = string
  default     = "eu-west-2"
}

variable "project_name" {
  description = "Project name used for tagging and resource naming"
  type        = string
  default     = "dragonnest-replica"
}

variable "environment" {
  description = "Deployment environment (e.g. dev, staging, prod)"
  type        = string
  default     = "dev"
}

variable "additional_tags" {
  description = "Extra tags applied to all resources"
  type        = map(string)
  default     = {}
}

variable "vpc_id" {
  description = "ID of the existing VPC to reuse (required when private_subnet_ids is non-empty)"
  type        = string
  default     = ""
}

variable "public_subnet_ids" {
  description = "IDs of existing public subnets in the VPC"
  type        = list(string)
  default     = []
}

variable "private_subnet_ids" {
  description = "IDs of existing subnets for the API Lambda. Empty runs the Lambda outside the VPC."
  type        = list(string)
  default     = []
}

variable "user_private_cors_allowed_origins" {
  description = "CORS AllowedOrigins for the API Lambda (SPA + GH Pages)"
  type        = list(string)
  default = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "https://zcemycl.github.io",
  ]
}

variable "create_api_lambda" {
  description = "Create the API Lambda + Function URL (requires an image already in ECR)"
  type        = bool
  default     = false
}

variable "api_lambda_image_tag" {
  description = "ECR image tag used on first Lambda create (CI updates image afterward)"
  type        = string
  default     = "latest"
}

variable "api_lambda_timeout" {
  description = "API Lambda timeout in seconds"
  type        = number
  default     = 30
}

variable "api_lambda_memory_size" {
  description = "API Lambda memory in MB"
  type        = number
  default     = 512
}

variable "api_lambda_log_retention_days" {
  description = "CloudWatch log retention for the API Lambda"
  type        = number
  default     = 14
}
