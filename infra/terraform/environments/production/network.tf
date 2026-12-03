resource "aws_vpc" "this" {
  cidr_block           = var.vpc_cidr
  enable_dns_hostnames = true
  enable_dns_support   = true

  tags = { Name = "${var.name_prefix}-vpc" }
}

resource "aws_internet_gateway" "this" {
  vpc_id = aws_vpc.this.id
  tags   = { Name = "${var.name_prefix}-igw" }
}

resource "aws_subnet" "public" {
  for_each = { for index, az in local.availability_zones : az => index }

  vpc_id                  = aws_vpc.this.id
  availability_zone       = each.key
  cidr_block              = cidrsubnet(var.vpc_cidr, 4, each.value)
  map_public_ip_on_launch = false

  tags = {
    Name = "${var.name_prefix}-public-${each.value + 1}"
    Tier = "public"
  }
}

resource "aws_subnet" "private" {
  for_each = { for index, az in local.availability_zones : az => index }

  vpc_id            = aws_vpc.this.id
  availability_zone = each.key
  cidr_block        = cidrsubnet(var.vpc_cidr, 4, each.value + 8)

  tags = {
    Name = "${var.name_prefix}-private-${each.value + 1}"
    Tier = "private"
  }
}

resource "aws_route_table" "public" {
  vpc_id = aws_vpc.this.id
  tags   = { Name = "${var.name_prefix}-public" }
}

resource "aws_route" "public_internet" {
  route_table_id         = aws_route_table.public.id
  destination_cidr_block = "0.0.0.0/0"
  gateway_id             = aws_internet_gateway.this.id
}

resource "aws_route_table_association" "public" {
  for_each = aws_subnet.public

  subnet_id      = each.value.id
  route_table_id = aws_route_table.public.id
}

data "aws_ami" "nat" {
  count       = 1
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-arm64"]
  }

  filter {
    name   = "architecture"
    values = ["arm64"]
  }

  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
}

resource "aws_security_group" "nat" {
  count       = 1
  name_prefix = "${var.name_prefix}-nat-"
  description = "Egress-only NAT instance; no inbound management ports"
  vpc_id      = aws_vpc.this.id

  ingress {
    description = "Forward traffic from VPC private ranges"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = [var.vpc_cidr]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_iam_role" "nat" {
  count = 1
  name  = "${var.name_prefix}-nat"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect    = "Allow"
      Principal = { Service = "ec2.amazonaws.com" }
      Action    = "sts:AssumeRole"
    }]
  })
}

resource "aws_iam_role_policy_attachment" "nat_ssm" {
  count      = 1
  role       = aws_iam_role.nat[0].name
  policy_arn = "arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore"
}

resource "aws_iam_instance_profile" "nat" {
  count = 1
  name  = "${var.name_prefix}-nat"
  role  = aws_iam_role.nat[0].name
}

resource "aws_instance" "nat" {
  count = 1

  ami                    = data.aws_ami.nat[0].id
  instance_type          = "t4g.nano"
  subnet_id              = aws_subnet.public[local.availability_zones[0]].id
  vpc_security_group_ids = [aws_security_group.nat[0].id]
  iam_instance_profile   = aws_iam_instance_profile.nat[0].name
  source_dest_check      = false
  monitoring             = false

  metadata_options {
    http_endpoint               = "enabled"
    http_tokens                 = "required"
    http_put_response_hop_limit = 1
  }

  root_block_device {
    encrypted   = true
    volume_type = "gp3"
    volume_size = 8
  }

  user_data = <<-EOT
    set -euo pipefail
    cat >/etc/sysctl.d/99-nat.conf <<'SYSCTL'
    net.ipv4.ip_forward=1
    SYSCTL
    sysctl --system
    dnf install -y iptables-services
    iptables -t nat -A POSTROUTING -o ens5 -j MASQUERADE
    iptables -A FORWARD -m conntrack --ctstate RELATED,ESTABLISHED -j ACCEPT
    iptables -A FORWARD -s ${var.vpc_cidr} -j ACCEPT
    service iptables save
    systemctl enable --now iptables
  EOT

  tags = { Name = "${var.name_prefix}-nat" }

  lifecycle { ignore_changes = [ami] }

  depends_on = [aws_internet_gateway.this]
}

resource "aws_eip" "nat" {
  count    = 1
  domain   = "vpc"
  instance = aws_instance.nat[0].id
  tags     = { Name = "${var.name_prefix}-nat" }
}

resource "aws_route_table" "private_az1" {
  vpc_id = aws_vpc.this.id
  tags   = { Name = "${var.name_prefix}-private-az1" }
}

resource "aws_route" "private_az1_egress" {
  count = 1

  route_table_id         = aws_route_table.private_az1.id
  destination_cidr_block = "0.0.0.0/0"
  network_interface_id   = aws_instance.nat[0].primary_network_interface_id
}

resource "aws_route_table_association" "private_az1" {
  subnet_id      = aws_subnet.private[local.availability_zones[0]].id
  route_table_id = aws_route_table.private_az1.id
}

resource "aws_route_table" "private_az2" {
  vpc_id = aws_vpc.this.id
  tags   = { Name = "${var.name_prefix}-private-az2" }
}

resource "aws_route_table_association" "private_az2" {
  subnet_id      = aws_subnet.private[local.availability_zones[1]].id
  route_table_id = aws_route_table.private_az2.id
}
