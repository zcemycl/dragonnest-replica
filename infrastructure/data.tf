# Lookup existing VPC and subnets — nothing networking-related is created here.

locals {
  use_vpc = length(var.private_subnet_ids) > 0
}

data "aws_vpc" "existing" {
  count = var.vpc_id != "" ? 1 : 0
  id    = var.vpc_id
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
  vpc_id             = var.vpc_id != "" ? data.aws_vpc.existing[0].id : null
  public_subnet_ids  = [for s in data.aws_subnet.public : s.id]
  private_subnet_ids = [for s in data.aws_subnet.private : s.id]
}
