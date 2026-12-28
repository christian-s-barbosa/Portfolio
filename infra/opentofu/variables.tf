variable "project_name" {
  description = "Identificador curto do projeto usado em nomes e tags de recursos."
  type        = string
  default     = "portfolio"
}

variable "aws_region" {
  description = "Região AWS principal para Lambda, DynamoDB e SSM (recomendado: us-east-1 para menor latência com CloudFront/ACM)."
  type        = string
  default     = "us-east-1"
}

variable "domain_name" {
  description = "Domínio próprio raiz registrado (PQ-04), ex.: seunome.dev ou seunome.com.br (sem https:// nem barra final)."
  type        = string
}

variable "github_repository" {
  description = "Repositório GitHub autorizado via OIDC para deploy da Lambda (formato owner/repo)."
  type        = string
  default     = "christian-s-barbosa/Portfolio"
}

variable "alert_email" {
  description = "E-mail que receberá alertas do AWS Budgets (teto US$ 0,01/mês)."
  type        = string
}

variable "resend_from_email" {
  description = "Remetente verificado no Resend (ex.: Portfolio <noreply@seunome.dev>)."
  type        = string
}

variable "turnstile_site_key" {
  description = "Chave pública (Site Key) do widget Cloudflare Turnstile."
  type        = string
}

variable "cloudflare_account_id" {
  description = "Account ID da Cloudflare (usado no R2 e na CSP de /admin/**)."
  type        = string
}

variable "cloudflare_zone_id" {
  description = "Zone ID do domínio na Cloudflare DNS."
  type        = string
}

variable "cloudflare_api_token" {
  description = "API Token da Cloudflare com permissão em DNS e R2 (passe via TF_VAR_cloudflare_api_token; nunca versione)."
  type        = string
  sensitive   = true
}

variable "origin_verify_header_value" {
  description = "Segredo compartilhado enviado pelo CloudFront em X-Origin-Verify (deve coincidir com originVerifyCurrent no JSON SSM; passe via TF_VAR_origin_verify_header_value)."
  type        = string
  sensitive   = true
}

variable "lwa_layer_arn" {
  description = "ARN oficial do layer AWS Lambda Web Adapter (arm64) na região aws_region."
  type        = string
  default     = "arn:aws:lambda:us-east-1:753240598075:layer:LambdaAdapterLayerArm64:25"
}

variable "lambda_zip_path" {
  description = "Caminho local do pacote ZIP gerado por npm run build:lambda (usado no provisionamento inicial)."
  type        = string
  default     = "../../dist/lambda-package.zip"
}

variable "r2_media_bucket_name" {
  description = "Nome do bucket público Cloudflare R2 para mídias e CV validados."
  type        = string
  default     = "portfolio-media"
}

variable "r2_staging_bucket_name" {
  description = "Nome do bucket privado Cloudflare R2 para staging temporário (Lifecycle 24h)."
  type        = string
  default     = "portfolio-staging"
}

variable "cloudfront_distribution_id" {
  description = "ID da distribuição CloudFront (evita ciclo Lambda <-> CloudFront; preencha com o output do 1º apply e rode tofu apply novamente)."
  type        = string
  default     = "PENDING_FIRST_APPLY"
}
