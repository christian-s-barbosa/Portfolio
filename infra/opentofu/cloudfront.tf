locals {
  # Extrai somente o hostname da Lambda Function URL (remove https:// e barra final)
  lambda_origin_domain = trimsuffix(trimprefix(aws_lambda_function_url.app.function_url, "https://"), "/")
}

data "aws_cloudfront_cache_policy" "caching_optimized" {
  name = "Managed-CachingOptimized"
}

data "aws_cloudfront_cache_policy" "caching_disabled" {
  name = "Managed-CachingDisabled"
}

# CloudFront Function: redirect www -> apex, normaliza /projetos/ e higieniza query strings
resource "aws_cloudfront_function" "public_edge_sanitizer" {
  name    = "${var.project_name}-public-edge-sanitizer"
  runtime = "cloudfront-js-2.0"
  comment = "Redirect www->apex (301), normaliza /projetos/ e higieniza query strings antes da Cache Key"
  publish = true
  code    = file("${path.module}/cloudfront-function.js")
}

# Cache Policy do Default Behavior (*): respeita Cache-Control da origem (min=0, default=0, max=86400),
# sem Cookie na Cache Key, aceitando apenas query string `area` (higienizada pela CF Function)
resource "aws_cloudfront_cache_policy" "public_ssr" {
  name        = "${var.project_name}-public-ssr-cache"
  comment     = "Cache público SSR: respeita s-maxage=60 / swr=180 e s-maxage=86400 em public/*"
  min_ttl     = 0
  default_ttl = 0
  max_ttl     = 86400

  parameters_in_cache_key_and_forwarded_to_origin {
    enable_accept_encoding_brotli = true
    enable_accept_encoding_gzip   = true

    cookies_config {
      cookie_behavior = "none"
    }

    headers_config {
      header_behavior = "none"
    }

    query_strings_config {
      query_string_behavior = "whitelist"
      query_strings {
        items = ["area"]
      }
    }
  }
}

# Origin Request Policy do Default Behavior (*): omite Host e Cookie (compatível com Lambda Function URL)
resource "aws_cloudfront_origin_request_policy" "public_minimal" {
  name    = "${var.project_name}-public-minimal-origin"
  comment = "Encaminha apenas query string area sem Host nem Cookie"

  cookies_config {
    cookie_behavior = "none"
  }

  headers_config {
    header_behavior = "none"
  }

  query_strings_config {
    query_string_behavior = "whitelist"
    query_strings {
      items = ["area"]
    }
  }
}

# Custom Origin Request Policy para /admin, /admin/*, /api/* e /cv:
# Encaminha Origin, Referer, Content-Type, Accept, Accept-Language, User-Agent e CloudFront-Viewer-Address
# OMITINDO Host (evita 403 na Lambda Function URL)
resource "aws_cloudfront_origin_request_policy" "dynamic_api_admin" {
  name    = "${var.project_name}-dynamic-api-admin-origin"
  comment = "Encaminha headers CSRF/IP/Cookie sem Host para /admin, /api e /cv"

  cookies_config {
    cookie_behavior = "all"
  }

  headers_config {
    header_behavior = "whitelist"
    headers {
      items = [
        "Origin",
        "Referer",
        "Content-Type",
        "Accept",
        "Accept-Language",
        "User-Agent",
        "CloudFront-Viewer-Address",
      ]
    }
  }

  query_strings_config {
    query_string_behavior = "all"
  }
}

resource "aws_cloudfront_distribution" "site" {
  enabled             = true
  is_ipv6_enabled     = true
  http_version        = "http2and3"
  price_class         = "PriceClass_100"
  comment             = "Portfolio SSR (Always Free)"
  aliases             = [var.domain_name, "www.${var.domain_name}"]
  wait_for_deployment = false

  origin {
    domain_name = local.lambda_origin_domain
    origin_id   = "lambda-ssr-origin"

    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
    }

    # Protege contra bypass direto da Lambda Function URL (verificado em src/server/server.ts)
    custom_header {
      name  = "X-Origin-Verify"
      value = var.origin_verify_header_value
    }
  }

  # Behavior 1: Assets estáticos versionados imutáveis (/_astro/*)
  ordered_cache_behavior {
    path_pattern           = "/_astro/*"
    target_origin_id       = "lambda-ssr-origin"
    viewer_protocol_policy = "redirect-to-https"
    allowed_methods        = ["GET", "HEAD"]
    cached_methods         = ["GET", "HEAD"]
    compress               = true
    cache_policy_id        = data.aws_cloudfront_cache_policy.caching_optimized.id
  }

  # Behaviors 2..5: Rotas dinâmicas/privadas sem cache (/admin, /admin/*, /api/*, /cv)
  dynamic "ordered_cache_behavior" {
    for_each = toset(["/admin", "/admin/*", "/api/*", "/cv"])
    content {
      path_pattern             = ordered_cache_behavior.value
      target_origin_id         = "lambda-ssr-origin"
      viewer_protocol_policy   = "redirect-to-https"
      allowed_methods          = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]
      cached_methods           = ["GET", "HEAD"]
      compress                 = true
      cache_policy_id          = data.aws_cloudfront_cache_policy.caching_disabled.id
      origin_request_policy_id = aws_cloudfront_origin_request_policy.dynamic_api_admin.id
    }
  }

  # Default Behavior (*): páginas públicas SSR, /sitemap.xml, /robots.txt, /favicon.svg
  default_cache_behavior {
    target_origin_id         = "lambda-ssr-origin"
    viewer_protocol_policy   = "redirect-to-https"
    allowed_methods          = ["GET", "HEAD"]
    cached_methods           = ["GET", "HEAD"]
    compress                 = true
    cache_policy_id          = aws_cloudfront_cache_policy.public_ssr.id
    origin_request_policy_id = aws_cloudfront_origin_request_policy.public_minimal.id

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.public_edge_sanitizer.arn
    }
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.site.certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }
}
