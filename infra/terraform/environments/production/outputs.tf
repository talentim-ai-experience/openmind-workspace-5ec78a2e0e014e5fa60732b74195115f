output "cluster" {
  value = aws_ecs_cluster.this.name
}
output "service_task_definitions" {
  value = {
    for k, v in aws_ecs_task_definition.service_revision : k => v.arn
  }
}
output "migration_task_definition" {
  value = aws_ecs_task_definition.migration.arn
}
output "migration_network" {
  value = {
    awsvpcConfiguration = {
      subnets = [aws_subnet.private[local.availability_zones[0]].id], securityGroups = [aws_security_group.workload["main-api"].id], assignPublicIp = "DISABLED"
    }
  }
}
output "web_bucket" {
  value = aws_s3_bucket.web.id
}
output "distribution_id" {
  value = aws_cloudfront_distribution.web.id
}
output "url" {
  value = "https://${var.domain}"
}
output "repositories" {
  value = {
    for k, v in aws_ecr_repository.workload : k => v.repository_url
  }
}
output "application_secrets" {
  value = {
    for k, v in aws_secretsmanager_secret.application : k => v.arn
  }
}
