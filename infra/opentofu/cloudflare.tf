# 1. DNS autoritativo Cloudflare (plano Free) — modo DNS-only (nuvem cinza) para preservar CloudFront-Viewer-Address e ACM
resource "cloudflare_record" "apex_cloudfront" {
  zone_id         = var.cloudflare_zone_id
  name            = "@"
  type            = "CNAME"
  content         = aws_cloudfront_distribution.site.domain_name
  ttl             = 300
  proxied         = false
  allow_overwrite = true
}

resource "cloudflare_record" "www_cloudfront" {
  zone_id         = var.cloudflare_zone_id
  name            = "www"
  type            = "CNAME"
  content         = aws_cloudfront_distribution.site.domain_name
  ttl             = 300
  proxied         = false
  allow_overwrite = true
}

# 2. Buckets Cloudflare R2 segregados (Always Free: 10 GB armazenamento, egress US$ 0,00)
# - portfolio-media: público via domínio customizado media.<dominio> (somente arquivos validados por magic bytes)
# - portfolio-staging: privado, Lifecycle 24h em tmp/ e verified/ + CORS restrito à origem https://<dominio>
# (Nota: portfolio-iac-state é criado antes do `tofu init` para guardar o remote state.)
resource "cloudflare_r2_bucket" "media" {
  account_id = var.cloudflare_account_id
  name       = var.r2_media_bucket_name
  location   = "WNAM"
}

resource "cloudflare_r2_bucket" "staging" {
  account_id = var.cloudflare_account_id
  name       = var.r2_staging_bucket_name
  location   = "WNAM"
}
