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
