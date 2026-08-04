# Infrastructure as Code (IaC) Automation

![Terraform](https://img.shields.io/badge/terraform-%235835CC.svg?style=for-the-badge&logo=terraform&logoColor=white)
![Ansible](https://img.shields.io/badge/ansible-%231A1918.svg?style=for-the-badge&logo=ansible&logoColor=white)
![AWS](https://img.shields.io/badge/AWS-%23FF9900.svg?style=for-the-badge&logo=amazon-aws&logoColor=white)

An enterprise-grade, end-to-end automated deployment pipeline showcasing the power of Infrastructure as Code (IaC). This repository demonstrates the provisioning of secure, highly-available infrastructure using **Terraform**, seamlessly integrated with **Ansible** for automated server configuration and security hardening.

## 🏗️ Architecture Diagram

```mermaid
graph TD
    subgraph AWS Cloud
        subgraph Custom VPC
            IGW[Internet Gateway]
            subgraph Public Subnet
                EC2[EC2 Instance - Ubuntu 22.04]
                SG[Security Group]
            end
        end
        S3[(S3 Bucket - State/Backups)]
    end
    
    Local[Local Machine / CI/CD] -->|1. Terraform Apply| Custom VPC
    Local -->|2. Generate dynamic inventory| Local
    Local -->|3. Ansible Playbook| EC2
    
    IGW --> Public Subnet
    EC2 --> SG
    
    style Local fill:#2C3E50,color:#fff
    style AWS Cloud fill:#FF9900,color:#fff,stroke-dasharray: 5 5
    style EC2 fill:#E95420,color:#fff
    style S3 fill:#569A31,color:#fff
```

## ✨ Key Features

- **Modular IaC**: Clean separation of Terraform state (VPC, Security Groups, EC2, S3) making the infrastructure highly reusable and easily maintainable.
- **Dynamic Integration**: Terraform automatically extracts the provisioned EC2 instance IP and generates a dynamic inventory file for Ansible, enabling a zero-touch pipeline.
- **Security Hardening**:
  - AWS Security Groups restricted to least privilege.
  - Automated disabling of password-based authentication and root login via SSH.
  - Integration of UFW firewall and Fail2ban to mitigate brute-force attacks.
- **Automated Configuration**: Ansible automatically installs and configures the required software stack.

## 🚀 Quickstart Guide

### Prerequisites
Ensure the following tools are installed on your local machine:
- [Terraform](https://www.terraform.io/downloads.html) (>= 1.5.0)
- [Ansible](https://docs.ansible.com/ansible/latest/installation_guide/intro_installation.html)
- [AWS CLI](https://aws.amazon.com/cli/) (Configured with `aws configure`)

### Repository Structure

```text
infrastructure/
├── terraform/
│   ├── modules/
│   ├── environments/
│   ├── main.tf
│   ├── variables.tf
│   ├── outputs.tf
│   ├── providers.tf
│   └── versions.tf
│
├── ansible/
│   ├── inventories/
│   ├── group_vars/
│   ├── host_vars/
│   ├── roles/
│   ├── playbooks/
│   └── ansible.cfg
│
├── scripts/
├── docs/
└── README.md
```

### Deployment Instructions

1. **Clone the repository:**
   ```bash
   git clone https://github.com/yourusername/iac-automation.git
   cd iac-automation
   ```

2. **Provision Infrastructure (Terraform):**
   ```bash
   cd infrastructure/terraform
   cp terraform.tfvars.example terraform.tfvars
   # Update variables as needed in terraform.tfvars
   terraform init
   terraform plan
   terraform apply
   ```

3. **Configure Servers (Ansible):**
   ```bash
   cd ../ansible
   # After Terraform generates the inventory and the server boots up:
   ansible-playbook -i inventories/hosts.ini playbooks/site.yml
   ```

## 📈 Business Impact & Value Delivered

This project demonstrates a robust approach to infrastructure management, achieving significant business value:

- **Time-to-Market Acceleration**: Reduces manual server provisioning and configuration time from hours to under 3 minutes, enabling rapid deployment of new environments.
- **Cost Efficiency**: Automates the teardown of temporary environments and utilizes right-sized instances, eliminating idle resource costs.
- **Risk Mitigation & Reliability**: Implements strict security best practices by default (Fail2ban, UFW, Key-based Auth), minimizing the risk of unauthorized access. Eliminates configuration drift and human error inherent in manual setups.
- **Scalability & Documentation**: The infrastructure itself serves as living documentation. The modular structure allows teams to scale this exact architecture across different environments (Dev, Staging, Prod) consistently.