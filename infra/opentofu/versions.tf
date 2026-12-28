terraform {
  required_version = ">= 1.10.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.80"
    }
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 4.49"
    }
  }

  # Backend remoto gratuito no Cloudflare R2 (bucket privado portfolio-iac-state)
  # Inicialize com: tofu init -backend-config=backend.hcl (nunca versione backend.hcl)
  backend "s3" {
    bucket                      = "portfolio-iac-state"
    key                         = "portfolio/prod/terraform.tfstate"
    region                      = "auto"
    skip_credentials_validation = true
    skip_metadata_api_check     = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_s3_checksum            = true
    use_path_style              = true
    use_lockfile                = true
  }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project   = var.project_name
      ManagedBy = "OpenTofu"
      CostTier  = "AlwaysFree"
    }
  }
}

# ACM para CloudFront exige obrigatoriamente a região us-east-1
provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"

  default_tags {
    tags = {
      Project   = var.project_name
      ManagedBy = "OpenTofu"
      CostTier  = "AlwaysFree"
    }
  }
}

provider "cloudflare" {
  api_token = var.cloudflare_api_token
}
