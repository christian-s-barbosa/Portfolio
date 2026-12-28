output "site_url" {
  description = "URL canônica pública do portfólio."
  value       = "https://${var.domain_name}"
}

output "cloudfront_distribution_id" {
  description = "ID da distribuição CloudFront (usar no secret/variable do GitHub Actions)."
  value       = aws_cloudfront_distribution.site.id
}

output "cloudfront_domain_name" {
  description = "Hostname da distribuição CloudFront."
  value       = aws_cloudfront_distribution.site.domain_name
}

output "lambda_function_name" {
  description = "Nome da função AWS Lambda SSR (usar no variable do GitHub Actions)."
  value       = aws_lambda_function.app.function_name
}

output "lambda_function_url" {
  description = "Lambda Function URL (protegida por X-Origin-Verify; apenas diagnóstico)."
  value       = aws_lambda_function_url.app.function_url
}

output "dynamodb_table_name" {
  description = "Nome da tabela Single-Table DynamoDB."
  value       = aws_dynamodb_table.main.name
}

output "ssm_secrets_parameter_name" {
  description = "Nome do parâmetro SSM SecureString que armazena o JSON consolidado de segredos."
  value       = aws_ssm_parameter.app_secrets.name
}

output "github_deploy_role_arn" {
  description = "ARN da IAM Role OIDC para configurar em AWS_DEPLOY_ROLE_ARN no GitHub Actions."
  value       = aws_iam_role.github_deploy.arn
}
