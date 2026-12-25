# Container Lambda (FastAPI + Lambda Web Adapter) + public Function URL.
# Image is pushed by CI (`.github/workflows/push-lambda-api.yml`); Terraform
# ignores image_uri drift after create.
#
# First-time bootstrap (image must exist before Lambda create):
#   terraform apply   # create_api_lambda=false creates ECR + IAM
#   push image to ECR
#   terraform apply   # create_api_lambda=true

locals {
  api_lambda_name  = "${local.cognito_prefix}-api"
  api_cors_origins = join(",", var.user_private_cors_allowed_origins)
}

resource "aws_ecr_repository" "api" {
  name                 = local.api_lambda_name
  image_tag_mutability = "MUTABLE"
  force_delete         = true

  image_scanning_configuration {
    scan_on_push = true
  }
}

resource "aws_ecr_lifecycle_policy" "api" {
  repository = aws_ecr_repository.api.name

  policy = jsonencode({
    rules = [
      {
        rulePriority = 1
        description  = "Keep last 10 images"
        selection = {
          tagStatus   = "any"
          countType   = "imageCountMoreThan"
          countNumber = 10
        }
        action = {
          type = "expire"
        }
      },
    ]
  })
}

resource "aws_cloudwatch_log_group" "api" {
  name              = "/aws/lambda/${local.api_lambda_name}"
  retention_in_days = var.api_lambda_log_retention_days
}

resource "aws_security_group" "api_lambda" {
  count = local.use_vpc ? 1 : 0

  name        = "${local.api_lambda_name}-sg"
  description = "API Lambda in the existing VPC"
  vpc_id      = local.vpc_id

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

resource "aws_iam_role" "api_lambda" {
  name = "${local.api_lambda_name}-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Effect = "Allow"
        Principal = {
          Service = "lambda.amazonaws.com"
        }
        Action = "sts:AssumeRole"
      },
    ]
  })
}

resource "aws_iam_role_policy_attachment" "api_lambda_basic" {
  count = local.use_vpc ? 0 : 1

  role       = aws_iam_role.api_lambda.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

resource "aws_iam_role_policy_attachment" "api_lambda_vpc" {
  count = local.use_vpc ? 1 : 0

  role       = aws_iam_role.api_lambda.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole"
}

resource "aws_lambda_function" "api" {
  count = var.create_api_lambda ? 1 : 0

  function_name = local.api_lambda_name
  role          = aws_iam_role.api_lambda.arn
  package_type  = "Image"
  image_uri     = "${aws_ecr_repository.api.repository_url}:${var.api_lambda_image_tag}"
  timeout       = var.api_lambda_timeout
  memory_size   = var.api_lambda_memory_size

  dynamic "vpc_config" {
    for_each = local.use_vpc ? [1] : []
    content {
      subnet_ids         = local.private_subnet_ids
      security_group_ids = [aws_security_group.api_lambda[0].id]
    }
  }

  environment {
    variables = {
      CORS_ALLOW_ORIGINS          = local.api_cors_origins
      COGNITO_USER_POOL_ID        = aws_cognito_user_pool.this.id
      COGNITO_USER_POOL_CLIENT_ID = aws_cognito_user_pool_client.this.id
    }
  }

  depends_on = [
    aws_cloudwatch_log_group.api,
    aws_iam_role_policy_attachment.api_lambda_basic,
    aws_iam_role_policy_attachment.api_lambda_vpc,
  ]

  lifecycle {
    ignore_changes = [image_uri]
  }
}

resource "aws_lambda_function_url" "api" {
  count = var.create_api_lambda ? 1 : 0

  function_name      = aws_lambda_function.api[0].function_name
  authorization_type = "NONE"
  invoke_mode        = "RESPONSE_STREAM"
}

resource "aws_lambda_permission" "api_function_url" {
  count = var.create_api_lambda ? 1 : 0

  statement_id           = "AllowPublicInvokeFunctionUrl"
  action                 = "lambda:InvokeFunctionUrl"
  function_name          = aws_lambda_function.api[0].function_name
  principal              = "*"
  function_url_auth_type = "NONE"
}

resource "aws_lambda_permission" "api_function_url_invoke" {
  count = var.create_api_lambda ? 1 : 0

  statement_id  = "AllowPublicInvokeViaFunctionUrl"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.api[0].function_name
  principal     = "*"
}
