# Single-Table Amazon DynamoDB — Always Free (Provisioned 20/20 RCU/WCU <= 25/25 permanente)
resource "aws_dynamodb_table" "main" {
  name         = "${var.project_name}_main"
  billing_mode = "PROVISIONED"

  # 10 RCU / 10 WCU na tabela base + 10 RCU / 10 WCU no GSI1 = 20/20 total (folga abaixo de 25/25 Always Free)
  read_capacity  = 10
  write_capacity = 10

  hash_key  = "PK"
  range_key = "SK"

  attribute {
    name = "PK"
    type = "S"
  }

  attribute {
    name = "SK"
    type = "S"
  }

  attribute {
    name = "GSI1PK"
    type = "S"
  }

  attribute {
    name = "GSI1SK"
    type = "S"
  }

  # Projeção INCLUDE estrita com atributos leves de vitrine/catálogo/sitemap (exclui textos Markdown longos e gallery)
  global_secondary_index {
    name            = "GSI1"
    hash_key        = "GSI1PK"
    range_key       = "GSI1SK"
    read_capacity   = 10
    write_capacity  = 10
    projection_type = "INCLUDE"
    non_key_attributes = [
      "id",
      "slug",
      "title",
      "summary",
      "areas",
      "tags",
      "coverImage",
      "projectDate",
      "featured",
      "status",
      "publishedAt",
      "updatedAt",
    ]
  }

  # Descarte automático nativo (LGPD 365 dias em INBOX, sessões, recovery tokens, rate limit, staged uploads)
  ttl {
    attribute_name = "expiresAt"
    enabled        = true
  }

  # Mantém PITR desabilitado para preservar US$ 0,00/mês (durabilidade via exportação JSON manual RF-14)
  point_in_time_recovery {
    enabled = false
  }
}
