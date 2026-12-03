variable "project_id" {
  type    = string
  default = "home-management-516617"
}

variable "region" {
  type    = string
  default = "me-west1"
}

variable "billing_account_id" {
  type    = string
  default = "017FF2-E2C850-B6F90D"
}

variable "github_repo" {
  description = "owner/name allowed to deploy via Workload Identity Federation"
  type        = string
  default     = "edoukr/home-app"
}

variable "allowed_emails" {
  description = "Comma-separated Google accounts allowed to sign in"
  type        = string
}

variable "monthly_budget_usd" {
  description = "Billing is disabled when spend reaches this amount"
  type        = number
  default     = 20
}
