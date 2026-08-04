# Terraform Infrastructure Project

This repository contains pure Terraform Infrastructure-as-Code (IaC).

## Structure
- \`modules/\`: Reusable Terraform modules.
- \`environments/\`: Environment-specific configurations (dev, staging, prod).
- Root files contain the core definitions.

## Usage
1. Copy \`terraform.tfvars.example\` to \`terraform.tfvars\` and update variables.
2. Run \`terraform init\`
3. Run \`terraform plan\`
4. Run \`terraform apply\`
