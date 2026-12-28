# 1 único parâmetro SSM Standard SecureString em JSON (<= 4 KB) = 1 GetParameter + 1 KMS Decrypt por cold start
resource "aws_ssm_parameter" "app_secrets" {
  name        = "/${var.project_name}/prod/secrets"
  description = "JSON consolidado de segredos da aplicação Portfolio (preenchido fora do Git/state via AWS CLI)."
  type        = "SecureString"
  tier        = "Standard"
  value       = "REPLACE_VIA_AWS_CLI_OUT_OF_BAND"

  lifecycle {
    # Garante que os segredos reais gravados fora de banda via AWS CLI jamais sejam sobrescritos pelo OpenTofu
    ignore_changes = [value]
  }
}
