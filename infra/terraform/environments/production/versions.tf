terraform {

  required_version = ">= 1.10.0"
  required_providers {
    aws = {
      source = "hashicorp/aws", version = "~> 5.100"
    }
  }
  backend "s3" {

  }

}
provider "aws" {

  region              = var.aws_region
  allowed_account_ids = [var.aws_account_id]
  default_tags {
    tags = {
      Project = "OpenMind", Environment = "production", ManagedBy = "Terraform"
    }
  }

}
provider "aws" {

  alias               = "cloudfront"
  region              = "us-east-1"
  allowed_account_ids = [var.aws_account_id]

}
data "aws_availability_zones" "available" {
  state = "available"
}
locals {

  availability_zones = slice(data.aws_availability_zones.available.names, 0, 2)
  services = {
    bff-service = 3103, auth-service = 3101, main-api = 3100, agent-service = 3113
  }
  private_services = {
    auth-service = "auth", main-api = "api", agent-service = "agent"
  }

}
