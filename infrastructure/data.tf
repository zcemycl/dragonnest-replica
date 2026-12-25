# Lookup existing VPC and subnets — nothing networking-related is created here.

data "aws_vpc" "existing" {
  id = var.vpc_id
}

data "aws_subnet" "public" {
  for_each = toset(var.public_subnet_ids)
  id       = each.value
}

data "aws_subnet" "private" {
  for_each = toset(var.private_subnet_ids)
  id       = each.value
}

locals {
  vpc_id             = data.aws_vpc.existing.id
  public_subnet_ids  = [for s in data.aws_subnet.public : s.id]
  private_subnet_ids = [for s in data.aws_subnet.private : s.id]
}
