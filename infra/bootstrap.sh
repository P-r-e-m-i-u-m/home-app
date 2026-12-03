#!/usr/bin/env bash
# One-time setup: Terraform state bucket + APIs Terraform needs to start.
# Run once by a human with Owner on the project. Everything else is in Terraform.
set -euo pipefail

PROJECT_ID="${PROJECT_ID:-home-management-516617}"
REGION="${REGION:-me-west1}"
BUCKET="${PROJECT_ID}-tfstate"

gcloud services enable cloudresourcemanager.googleapis.com serviceusage.googleapis.com \
  iam.googleapis.com cloudbilling.googleapis.com billingbudgets.googleapis.com \
  --project "$PROJECT_ID"

if ! gcloud storage buckets describe "gs://$BUCKET" --project "$PROJECT_ID" >/dev/null 2>&1; then
  gcloud storage buckets create "gs://$BUCKET" --project "$PROJECT_ID" --location "$REGION" \
    --uniform-bucket-level-access --public-access-prevention
  gcloud storage buckets update "gs://$BUCKET" --versioning
fi

echo "State bucket ready: gs://$BUCKET"
