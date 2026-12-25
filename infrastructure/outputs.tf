output "vpc_id" {
  description = "Existing VPC ID in use, if any"
  value       = local.vpc_id
}

output "cognito_region" {
  description = "Region of the Cognito pools (use as VITE_COGNITO_REGION)"
  value       = var.aws_region
}

output "cognito_user_pool_id" {
  description = "Cognito user pool ID (VITE_COGNITO_USER_POOL_ID)"
  value       = aws_cognito_user_pool.this.id
}

output "cognito_user_pool_client_id" {
  description = "Cognito SPA app client ID (VITE_COGNITO_USER_POOL_CLIENT_ID)"
  value       = aws_cognito_user_pool_client.this.id
}

output "cognito_identity_pool_id" {
  description = "Cognito identity pool ID (VITE_COGNITO_IDENTITY_POOL_ID)"
  value       = aws_cognito_identity_pool.this.id
}

output "api_ecr_repository_url" {
  description = "ECR repo for the API Lambda image"
  value       = aws_ecr_repository.api.repository_url
}

output "api_ecr_repository_name" {
  description = "ECR repository name (LAMBDA_API_ECR_REPOSITORY secret)"
  value       = aws_ecr_repository.api.name
}

output "api_lambda_function_name" {
  description = "API Lambda function name (LAMBDA_API_FUNCTION_NAME secret)"
  value       = local.api_lambda_name
}

output "api_function_url" {
  description = "Streaming Function URL for the SPA (VITE_API_BASE_URL)"
  value       = var.create_api_lambda ? aws_lambda_function_url.api[0].function_url : null
}
