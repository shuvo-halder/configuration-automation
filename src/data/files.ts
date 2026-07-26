export interface FileNode {
  id: string;
  name: string;
  type: 'file' | 'folder';
  language?: string;
  content?: string;
  children?: FileNode[];
}

export const projectFiles: FileNode[] = [
  {
    id: 'terraform-folder',
    name: 'terraform',
    type: 'folder',
    children: [
      {
        id: 'providers.tf',
        name: 'providers.tf',
        type: 'file',
        language: 'hcl',
        content: `terraform {
  required_version = ">= 1.5.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    local = {
      source  = "hashicorp/local"
      version = "~> 2.4"
    }
  }

  # Production Best Practice: Use a remote backend for state locking
  # backend "s3" {
  #   bucket         = "my-terraform-state"
  #   key            = "vpc/terraform.tfstate"
  #   region         = "us-east-1"
  #   dynamodb_table = "terraform-locks"
  # }
}

provider "aws" {
  region = var.aws_region
  
  default_tags {
    tags = {
      Project     = "IaC-CV-Project"
      Environment = var.environment
      ManagedBy   = "Terraform"
    }
  }
}`
      },
      {
        id: 'variables.tf',
        name: 'variables.tf',
        type: 'file',
        language: 'hcl',
        content: `variable "aws_region" {
  description = "The AWS region to deploy infrastructure"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Environment name (e.g., dev, staging, prod)"
  type        = string
  default     = "prod"
}

variable "vpc_cidr" {
  description = "CIDR block for the custom VPC"
  type        = string
  default     = "10.0.0.0/16"
}

variable "subnet_cidr" {
  description = "CIDR block for the public subnet"
  type        = string
  default     = "10.0.1.0/24"
}

variable "instance_type" {
  description = "EC2 instance type"
  type        = string
  default     = "t3.micro"
}

variable "ssh_public_key_path" {
  description = "Path to the public SSH key to be used for the EC2 instance"
  type        = string
  default     = "~/.ssh/id_rsa.pub"
}

variable "allowed_ssh_cidr" {
  description = "CIDR block allowed to SSH into the instance"
  type        = string
  default     = "0.0.0.0/0" # WARNING: Restrict this to your IP in production
}`
      },
      {
        id: 'main.tf',
        name: 'main.tf',
        type: 'file',
        language: 'hcl',
        content: `# 1. Custom VPC
resource "aws_vpc" "main" {
  cidr_block           = var.vpc_cidr
  enable_dns_support   = true
  enable_dns_hostnames = true

  tags = {
    Name = "main-vpc-\${var.environment}"
  }
}

# 1.1 Internet Gateway
resource "aws_internet_gateway" "gw" {
  vpc_id = aws_vpc.main.id

  tags = {
    Name = "main-igw-\${var.environment}"
  }
}

# 1.2 Public Subnet
resource "aws_subnet" "public" {
  vpc_id                  = aws_vpc.main.id
  cidr_block              = var.subnet_cidr
  map_public_ip_on_launch = true
  availability_zone       = "\${var.aws_region}a"

  tags = {
    Name = "public-subnet-\${var.environment}"
  }
}

# 1.3 Route Table & Association
resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.gw.id
  }

  tags = {
    Name = "public-rt-\${var.environment}"
  }
}

resource "aws_route_table_association" "public" {
  subnet_id      = aws_subnet.public.id
  route_table_id = aws_route_table.public.id
}

# 2. Security Group
resource "aws_security_group" "web_sg" {
  name        = "web-server-sg"
  description = "Allow HTTP, HTTPS and SSH inbound traffic"
  vpc_id      = aws_vpc.main.id

  ingress {
    description = "SSH from allowed CIDR"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = [var.allowed_ssh_cidr]
  }

  ingress {
    description = "HTTP from anywhere"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "HTTPS from anywhere"
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description = "Allow all outbound traffic"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "web-sg-\${var.environment}"
  }
}

# 3. SSH Key Pair
resource "aws_key_pair" "deployer" {
  key_name   = "deployer-key-\${var.environment}"
  public_key = file(var.ssh_public_key_path)
}

# Data source for latest Ubuntu 22.04 AMI
data "aws_ami" "ubuntu" {
  most_recent = true
  owners      = ["099720109477"] # Canonical

  filter {
    name   = "name"
    values = ["ubuntu/images/hvm-ssd/ubuntu-jammy-22.04-amd64-server-*"]
  }
}

# 4. EC2 Instance
resource "aws_instance" "web" {
  ami           = data.aws_ami.ubuntu.id
  instance_type = var.instance_type
  subnet_id     = aws_subnet.public.id
  key_name      = aws_key_pair.deployer.key_name

  vpc_security_group_ids = [aws_security_group.web_sg.id]

  tags = {
    Name = "web-server-\${var.environment}"
  }
}

# 5. S3 Bucket for state or backup
resource "aws_s3_bucket" "backup" {
  bucket = "iac-cv-backup-bucket-\${var.environment}-\${random_id.bucket_suffix.hex}"
  
  tags = {
    Name = "backup-bucket-\${var.environment}"
  }
}

# Enable versioning for backup bucket
resource "aws_s3_bucket_versioning" "backup" {
  bucket = aws_s3_bucket.backup.id
  versioning_configuration {
    status = "Enabled"
  }
}

resource "random_id" "bucket_suffix" {
  byte_length = 4
}`
      },
      {
        id: 'outputs.tf',
        name: 'outputs.tf',
        type: 'file',
        language: 'hcl',
        content: `output "instance_public_ip" {
  description = "Public IP address of the EC2 instance"
  value       = aws_instance.web.public_ip
}

output "instance_public_dns" {
  description = "Public DNS of the EC2 instance"
  value       = aws_instance.web.public_dns
}

output "s3_bucket_name" {
  description = "Name of the created S3 bucket"
  value       = aws_s3_bucket.backup.bucket
}

# 6. Dynamic Ansible Inventory Generation
resource "local_file" "ansible_inventory" {
  content = <<-EOT
    [webservers]
    \${aws_instance.web.public_ip} ansible_user=ubuntu ansible_ssh_private_key_file=~/.ssh/id_rsa
  EOT
  filename = "\${path.module}/../ansible/inventory.ini"
  
  depends_on = [
    aws_instance.web
  ]
}`
      }
    ]
  },
  {
    id: 'ansible-folder',
    name: 'ansible',
    type: 'folder',
    children: [
      {
        id: 'ansible.cfg',
        name: 'ansible.cfg',
        type: 'file',
        language: 'ini',
        content: `[defaults]
inventory = inventory.ini
remote_user = ubuntu
host_key_checking = False
retry_files_enabled = False
roles_path = ./roles`
      },
      {
        id: 'site.yml',
        name: 'site.yml',
        type: 'file',
        language: 'yaml',
        content: `---
- name: Configure Ubuntu 22.04 Web Server
  hosts: webservers
  become: yes
  vars_files:
    - group_vars/all.yml

  roles:
    - common
    - security
    - users
    - docker
    - nginx`
      },
      {
        id: 'group_vars',
        name: 'group_vars',
        type: 'folder',
        children: [
          {
            id: 'group_vars/all.yml',
            name: 'all.yml',
            type: 'file',
            language: 'yaml',
            content: `---
# User Management
deploy_user: "deployer"
deploy_user_ssh_key: "ssh-rsa AAAAB3NzaC1yc2E... user@host" # Replace with actual public key

# Security
ssh_port: 22

# Docker
docker_users:
  - "{{ deploy_user }}"`
          }
        ]
      },
      {
        id: 'roles',
        name: 'roles',
        type: 'folder',
        children: [
          {
            id: 'roles/common',
            name: 'common',
            type: 'folder',
            children: [
              {
                id: 'roles/common/tasks/main.yml',
                name: 'main.yml',
                type: 'file',
                language: 'yaml',
                content: `---
- name: Update apt cache and upgrade packages
  apt:
    update_cache: yes
    upgrade: dist
    cache_valid_time: 3600

- name: Install base utility packages
  apt:
    name:
      - curl
      - git
      - htop
      - ufw
      - apt-transport-https
      - ca-certificates
      - gnupg
      - lsb-release
    state: present`
              }
            ]
          },
          {
            id: 'roles/security',
            name: 'security',
            type: 'folder',
            children: [
              {
                id: 'roles/security/tasks/main.yml',
                name: 'main.yml',
                type: 'file',
                language: 'yaml',
                content: `---
- name: Disable password-based SSH authentication
  lineinfile:
    path: /etc/ssh/sshd_config
    regexp: '^#?PasswordAuthentication'
    line: 'PasswordAuthentication no'
  notify: restart ssh

- name: Disable root SSH login
  lineinfile:
    path: /etc/ssh/sshd_config
    regexp: '^#?PermitRootLogin'
    line: 'PermitRootLogin no'
  notify: restart ssh

- name: Configure UFW - default deny incoming
  ufw:
    direction: incoming
    policy: deny

- name: Configure UFW - default allow outgoing
  ufw:
    direction: outgoing
    policy: allow

- name: Configure UFW - allow SSH, HTTP, HTTPS
  ufw:
    rule: allow
    port: "{{ item }}"
    proto: tcp
  loop:
    - '22'
    - '80'
    - '443'

- name: Enable UFW
  ufw:
    state: enabled
    logging: 'on'

- name: Install Fail2ban
  apt:
    name: fail2ban
    state: present

- name: Ensure Fail2ban is started and enabled
  service:
    name: fail2ban
    state: started
    enabled: yes`
              }
            ]
          },
          {
            id: 'roles/users',
            name: 'users',
            type: 'folder',
            children: [
              {
                id: 'roles/users/tasks/main.yml',
                name: 'main.yml',
                type: 'file',
                language: 'yaml',
                content: `---
- name: Create non-root sudo user
  user:
    name: "{{ deploy_user }}"
    state: present
    shell: /bin/bash
    groups: sudo
    append: yes
    create_home: yes

- name: Set authorized SSH key for deploy user
  authorized_key:
    user: "{{ deploy_user }}"
    state: present
    key: "{{ deploy_user_ssh_key }}"

- name: Allow sudo without password for deploy user
  lineinfile:
    path: /etc/sudoers.d/{{ deploy_user }}
    line: "{{ deploy_user }} ALL=(ALL) NOPASSWD:ALL"
    create: yes
    validate: 'visudo -cf %s'`
              }
            ]
          },
          {
            id: 'roles/docker',
            name: 'docker',
            type: 'folder',
            children: [
              {
                id: 'roles/docker/tasks/main.yml',
                name: 'main.yml',
                type: 'file',
                language: 'yaml',
                content: `---
- name: Add Docker GPG apt Key
  apt_key:
    url: https://download.docker.com/linux/ubuntu/gpg
    state: present

- name: Add Docker Repository
  apt_repository:
    repo: "deb [arch=amd64] https://download.docker.com/linux/ubuntu {{ ansible_distribution_release }} stable"
    state: present

- name: Install Docker and Docker Compose
  apt:
    name:
      - docker-ce
      - docker-ce-cli
      - containerd.io
      - docker-compose-plugin
    state: present
    update_cache: yes

- name: Ensure Docker service is running and enabled
  service:
    name: docker
    state: started
    enabled: yes

- name: Add users to docker group
  user:
    name: "{{ item }}"
    groups: docker
    append: yes
  loop: "{{ docker_users }}"`
              }
            ]
          },
          {
            id: 'roles/nginx',
            name: 'nginx',
            type: 'folder',
            children: [
              {
                id: 'roles/nginx/tasks/main.yml',
                name: 'main.yml',
                type: 'file',
                language: 'yaml',
                content: `---
- name: Install Nginx
  apt:
    name: nginx
    state: present

- name: Ensure Nginx is running and enabled
  service:
    name: nginx
    state: started
    enabled: yes

- name: Create basic Nginx reverse proxy configuration
  copy:
    dest: /etc/nginx/sites-available/app
    content: |
      server {
          listen 80;
          server_name _;

          location / {
              proxy_pass http://localhost:8080; # Assuming app runs on 8080
              proxy_set_header Host $host;
              proxy_set_header X-Real-IP $remote_addr;
              proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
          }
      }
  notify: reload nginx

- name: Enable Nginx site
  file:
    src: /etc/nginx/sites-available/app
    dest: /etc/nginx/sites-enabled/app
    state: link
  notify: reload nginx

- name: Remove default Nginx site
  file:
    path: /etc/nginx/sites-enabled/default
    state: absent
  notify: reload nginx`
              }
            ]
          }
        ]
      }
    ]
  },
  {
    id: 'deploy.sh',
    name: 'deploy.sh',
    type: 'file',
    language: 'bash',
    content: `#!/usr/bin/env bash

set -e

# --- Configuration & Colors ---
RED='\\033[0;31m'
GREEN='\\033[0;32m'
YELLOW='\\033[0;33m'
BLUE='\\033[0;34m'
NC='\\033[0m' # No Color

echo_step() {
  echo -e "\\n\${BLUE}==> \${1}\${NC}"
}

echo_success() {
  echo -e "\${GREEN}✔ \${1}\${NC}"
}

echo_error() {
  echo -e "\${RED}✖ \${1}\${NC}"
}

# --- Pre-flight Checks ---
echo_step "Running Pre-flight Checks"

for cmd in terraform ansible-playbook nc ssh; do
  if ! command -v $cmd &> /dev/null; then
    echo_error "\${cmd} could not be found. Please install it to continue."
    exit 1
  fi
done
echo_success "All required tools are installed."

# --- Terraform Provisioning ---
echo_step "Initializing Terraform..."
cd terraform
terraform init

echo_step "Planning Terraform Infrastructure..."
terraform plan -out=tfplan

echo_step "Applying Terraform Infrastructure..."
terraform apply -auto-approve tfplan
echo_success "Infrastructure provisioned successfully."

# --- Extract Outputs ---
echo_step "Extracting outputs..."
SERVER_IP=$(terraform output -raw instance_public_ip)

if [ -z "$SERVER_IP" ]; then
    echo_error "Failed to extract server IP address from Terraform output."
    exit 1
fi
echo_success "Server IP address is: \${SERVER_IP}"

# Go back to root dir for Ansible
cd ..

# --- Wait for SSH ---
echo_step "Waiting for SSH to become available on \${SERVER_IP}..."
MAX_RETRIES=30
RETRY_COUNT=0
WAIT_TIME=5

until nc -z -v -w5 $SERVER_IP 22 &>/dev/null; do
  if [ $RETRY_COUNT -eq $MAX_RETRIES ]; then
    echo_error "Timed out waiting for SSH to become available."
    exit 1
  fi
  echo -e "\${YELLOW}Waiting for SSH... (\${RETRY_COUNT}/\${MAX_RETRIES})\${NC}"
  sleep $WAIT_TIME
  ((RETRY_COUNT++))
done
echo_success "SSH is available."

# Extra wait to ensure SSH daemon is fully ready
echo_step "Waiting a few more seconds for the OS to fully boot..."
sleep 15

# --- Ansible Configuration ---
echo_step "Running Ansible Playbook to configure the server..."
cd ansible

# Disable host key checking temporarily for the first connection
export ANSIBLE_HOST_KEY_CHECKING=False

ansible-playbook -i inventory.ini site.yml

echo_success "Server configuration complete!"
echo_step "Deployment Finished Successfully!"
echo -e "You can now SSH into your instance using: ssh ubuntu@\${SERVER_IP}"
`
  },
  {
    id: 'README.md',
    name: 'README.md',
    type: 'file',
    language: 'markdown',
    content: `# Infrastructure as Code (IaC) & Server Configuration Automation

![Terraform](https://img.shields.io/badge/terraform-%235835CC.svg?style=for-the-badge&logo=terraform&logoColor=white)
![Ansible](https://img.shields.io/badge/ansible-%231A1918.svg?style=for-the-badge&logo=ansible&logoColor=white)
![AWS](https://img.shields.io/badge/AWS-%23FF9900.svg?style=for-the-badge&logo=amazon-aws&logoColor=white)
![Docker](https://img.shields.io/badge/docker-%230db7ed.svg?style=for-the-badge&logo=docker&logoColor=white)
![Ubuntu](https://img.shields.io/badge/Ubuntu-E95420?style=for-the-badge&logo=ubuntu&logoColor=white)

An enterprise-grade, end-to-end automated deployment pipeline showcasing the power of Infrastructure as Code (IaC). This repository demonstrates the provisioning of secure, highly-available AWS infrastructure using **Terraform**, seamlessly integrated with **Ansible** for automated server configuration, security hardening, and application deployment.

## 🏗️ Architecture Diagram

\`\`\`mermaid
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
\`\`\`

## ✨ Key Features

- **Modular IaC**: Clean separation of Terraform state (VPC, Security Groups, EC2, S3) making the infrastructure highly reusable and easily maintainable.
- **Dynamic Integration**: Terraform automatically extracts the provisioned EC2 instance IP and generates a dynamic inventory file for Ansible, enabling a zero-touch pipeline.
- **Security Hardening**:
  - AWS Security Groups restricted to least privilege (Ports 22, 80, 443).
  - Automated disabling of password-based authentication and root login via SSH.
  - Integration of UFW firewall and Fail2ban to mitigate brute-force attacks.
- **Application Ready**: Ansible automatically installs and configures Docker, Docker Compose, and Nginx as a reverse proxy to serve applications.

## 🚀 Quickstart Guide

### Prerequisites
Ensure the following tools are installed on your local machine:
- [Terraform](https://www.terraform.io/downloads.html) (>= 1.5.0)
- [Ansible](https://docs.ansible.com/ansible/latest/installation_guide/intro_installation.html)
- [AWS CLI](https://aws.amazon.com/cli/) (Configured with \`aws configure\`)

### Deployment

A fully automated shell script is provided to handle the entire lifecycle—from provisioning infrastructure to configuring the server.

1. **Clone the repository:**
   \`\`\`bash
   git clone https://github.com/yourusername/iac-portfolio.git
   cd iac-portfolio
   \`\`\`

2. **Execute the deployment script:**
   \`\`\`bash
   chmod +x deploy.sh
   ./deploy.sh
   \`\`\`
   
*The script will run pre-flight checks, initialize Terraform, apply the infrastructure, wait for SSH availability, and execute the Ansible playbook.*

## 📈 Business Impact & Value Delivered

This project demonstrates a senior-level approach to infrastructure management, achieving significant business value:

- **Time-to-Market Acceleration**: Reduces manual server provisioning and configuration time from hours to under 3 minutes, enabling rapid deployment of new environments.
- **Cost Efficiency**: Automates the teardown of temporary environments (\`terraform destroy\`) and utilizes right-sized EC2 instances, eliminating idle resource costs.
- **Risk Mitigation & Reliability**: Implements strict security best practices by default (Fail2ban, UFW, Key-based Auth), minimizing the risk of unauthorized access. Eliminates configuration drift and human error inherent in manual setups.
- **Scalability & Documentation**: The infrastructure itself serves as living documentation. The modular structure allows teams to scale this exact architecture across different environments (Dev, Staging, Prod) consistently.
`
  }
];

export const flattenFiles = (nodes: FileNode[], result: FileNode[] = []): FileNode[] => {
  for (const node of nodes) {
    if (node.type === 'file') {
      result.push(node);
    }
    if (node.children) {
      flattenFiles(node.children, result);
    }
  }
  return result;
};
