variable "aws_region" {
  type = string
}
variable "aws_account_id" {

  type = string
  validation {
    condition     = can(regex("^[0-9]{12}$", var.aws_account_id))
    error_message = "Supply the dedicated OpenMind AWS account ID."
  }

}
variable "name_prefix" {

  type    = string
  default = "openmind-production"
  validation {
    condition     = can(regex("^openmind-[a-z0-9-]+$", var.name_prefix))
    error_message = "Resource names must use an OpenMind prefix."
  }

}
variable "vpc_cidr" {
  type    = string
  default = "10.80.0.0/16"
}
variable "domain" {
  type = string
}
variable "zone_id" {
  type = string
}
variable "llm_provider" {

  type = string
  validation {
    condition     = contains(["openai", "gemini"], var.llm_provider)
    error_message = "Use openai or gemini."
  }

}
variable "llm_model" {
  type = string
}
variable "service_image_digests" {

  type = map(string)
  validation {

    condition     = alltrue([for service in ["bff-service", "auth-service", "main-api", "agent-service"] : can(regex("^sha256:[a-f0-9]{64}$", lookup(var.service_image_digests, service, "")))])
    error_message = "Supply immutable image digests for all four backend services."

  }

}
variable "additional_service_secret_arns" {
  type = map(map(string))
  default = {

  }
}
variable "service_environment" {
  type = map(map(string))
  default = {

  }
}
variable "enable_services" {
  type    = bool
  default = false
}
variable "origin_verify_secret" {
  type      = string
  sensitive = true
  validation {
    condition     = length(var.origin_verify_secret) >= 32
    error_message = "Use a random origin verification secret of at least 32 characters."
  }

}
variable "alert_email" {
  type = string
}
variable "monthly_budget_usd" {
  type    = number
  default = 100
}
variable "github_repository" {
  type = string
}

variable "state_bucket_arn" { type = string }
