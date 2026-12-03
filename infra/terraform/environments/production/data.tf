resource "aws_security_group" "database" {
  name_prefix = "${var.name_prefix}-db-"
  vpc_id      = aws_vpc.this.id
}
resource "aws_db_subnet_group" "this" {
  name       = var.name_prefix
  subnet_ids = [for s in aws_subnet.private : s.id]
}
resource "aws_db_instance" "postgres" {

  identifier                      = var.name_prefix
  engine                          = "postgres"
  engine_version                  = "17"
  instance_class                  = "db.t4g.micro"
  allocated_storage               = 20
  max_allocated_storage           = 50
  storage_encrypted               = true
  db_name                         = "openmind"
  username                        = "openmind_admin"
  manage_master_user_password     = true
  publicly_accessible             = false
  db_subnet_group_name            = aws_db_subnet_group.this.name
  vpc_security_group_ids          = [aws_security_group.database.id]
  backup_retention_period         = 7
  deletion_protection             = true
  skip_final_snapshot             = false
  final_snapshot_identifier       = "${var.name_prefix}-final"
  auto_minor_version_upgrade      = true
  enabled_cloudwatch_logs_exports = ["postgresql"]
  lifecycle {
    prevent_destroy = true
  }

}
resource "aws_secretsmanager_secret" "application" {

  for_each                = toset(["auth-service", "bff-service", "main-api", "agent-service", "shared"])
  name                    = "${var.name_prefix}/${each.key}"
  recovery_window_in_days = 30

}
resource "aws_cloudwatch_log_group" "workload" {

  for_each          = local.services
  name              = "/openmind/${var.name_prefix}/${each.key}"
  retention_in_days = 30

}
