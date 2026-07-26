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
    id: 'README.md',
    name: 'README.md',
    type: 'file',
    language: 'markdown',
    content: `# IaC & Server Configuration Automation

Welcome to my CV portfolio project showcasing Infrastructure as Code (IaC) and Server Configuration Automation.

## Architecture Breakdown

1. **VPC & Networking**: A custom VPC with 1 public subnet and an Internet Gateway for external access.
2. **Security**: A Security Group strictly opening ports 22, 80, and 443. SSH access should be restricted by CIDR.
3. **Compute**: An EC2 instance running Ubuntu 22.04 LTS (t3.micro).
4. **Storage**: An S3 bucket with versioning enabled for remote state or backup storage.
5. **Integration**: A dynamic \`outputs.tf\` file automatically generates an Ansible inventory file (\`inventory.ini\`) using the newly provisioned EC2 public IP.

## Best Practices Implemented

- **Modularity**: Code is split across \`main.tf\`, \`variables.tf\`, \`outputs.tf\`, and \`providers.tf\`.
- **Security**: 
  - SSH keys are not hardcoded. We use \`aws_key_pair\` pointing to a local file.
  - S3 bucket versioning is enabled for safety.
- **Automation**: The \`local_file\` resource dynamically connects Terraform's output to Ansible's input.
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
