terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.26"
    }
  }

  # Configured at init time (local backend.hcl or CI -backend-config).
  backend "s3" {}
}
