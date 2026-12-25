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
