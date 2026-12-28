resource "aws_cloudwatch_log_group" "lambda" {
  name              = "/aws/lambda/${var.project_name}-ssr"
  retention_in_days = 30
}

resource "aws_lambda_function" "app" {
  function_name = "${var.project_name}-ssr"
  role          = aws_iam_role.lambda_exec.arn
  runtime       = "nodejs22.x"
  architectures = ["arm64"]
  handler       = "run.sh"
  memory_size   = 512
  timeout       = 15

  filename         = var.lambda_zip_path
  source_code_hash = filebase64sha256(var.lambda_zip_path)

  # AWS Lambda Web Adapter (arm64) inicia run.sh na porta 8080 e checa /healthz
  layers = [var.lwa_layer_arn]

  environment {
    variables = {
      AWS_LAMBDA_EXEC_WRAPPER      = "/opt/bootstrap"
      AWS_LWA_PORT                 = "8080"
      AWS_LWA_READINESS_CHECK_PATH = "/healthz"
      NODE_ENV                     = "production"
      HOST                         = "127.0.0.1"
      PORT                         = "8080"
      PUBLIC_SITE_URL              = "https://${var.domain_name}"
      MEDIA_PUBLIC_URL             = "https://media.${var.domain_name}"
      R2_ACCOUNT_ID                = var.cloudflare_account_id
      R2_MEDIA_BUCKET              = var.r2_media_bucket_name
      R2_STAGING_BUCKET            = var.r2_staging_bucket_name
      RESEND_FROM_EMAIL            = var.resend_from_email
      TURNSTILE_SITE_KEY           = var.turnstile_site_key
      DYNAMODB_TABLE_NAME          = aws_dynamodb_table.main.name
      SSM_SECRETS_PARAM_NAME       = aws_ssm_parameter.app_secrets.name
      CLOUDFRONT_DISTRIBUTION_ID   = var.cloudfront_distribution_id
    }
  }

  depends_on = [
    aws_cloudwatch_log_group.lambda,
  ]

  lifecycle {
    # Deploys contínuos via GitHub Actions (aws lambda update-function-code) não causam drift no OpenTofu
    ignore_changes = [filename, source_code_hash]
  }
}

resource "aws_lambda_function_url" "app" {
  function_name      = aws_lambda_function.app.function_name
  authorization_type = "NONE"
  invoke_mode        = "BUFFERED"
}
