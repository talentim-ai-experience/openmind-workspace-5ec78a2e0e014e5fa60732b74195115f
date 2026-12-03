resource "aws_ecr_repository" "workload" {
  for_each             = local.services
  name                 = "${var.name_prefix}/${each.key}"
  image_tag_mutability = "IMMUTABLE"
  image_scanning_configuration {
    scan_on_push = true
  }
}
resource "aws_ecs_cluster" "this" {
  name = var.name_prefix
  setting {
    name  = "containerInsights"
    value = "enabled"
  }
}
resource "aws_service_discovery_private_dns_namespace" "this" {
  name = "${var.name_prefix}.local"
  vpc  = aws_vpc.this.id
}
resource "aws_service_discovery_service" "application" {
  for_each = local.services
  name     = each.key
  dns_config {
    namespace_id = aws_service_discovery_private_dns_namespace.this.id
    dns_records {
      type = "A"
      ttl  = 10
    }
    routing_policy = "MULTIVALUE"
  }
  health_check_custom_config {
    failure_threshold = 1
  }

}
resource "aws_security_group" "workload" {
  for_each    = local.services
  name_prefix = "${var.name_prefix}-${each.key}-"
  vpc_id      = aws_vpc.this.id
  egress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
  egress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [aws_security_group.database.id]
  }
  egress {
    from_port   = 53
    to_port     = 53
    protocol    = "udp"
    cidr_blocks = [var.vpc_cidr]
  }
  egress {
    from_port   = 53
    to_port     = 53
    protocol    = "tcp"
    cidr_blocks = [var.vpc_cidr]
  }

}
resource "aws_security_group_rule" "from_load_balancer" {
  for_each                 = local.services
  type                     = "ingress"
  from_port                = each.value
  to_port                  = each.value
  protocol                 = "tcp"
  source_security_group_id = each.key == "bff-service" ? aws_security_group.public_lb.id : aws_security_group.private_lb.id
  security_group_id        = aws_security_group.workload[each.key].id
}
resource "aws_security_group_rule" "private_from_bff" {
  type                     = "ingress"
  from_port                = 443
  to_port                  = 443
  protocol                 = "tcp"
  source_security_group_id = aws_security_group.workload["bff-service"].id
  security_group_id        = aws_security_group.private_lb.id
}
resource "aws_security_group_rule" "database_from_application" {
  for_each = {
    for k, v in local.services : k => v if k != "agent-service"
  }
  type                     = "ingress"
  from_port                = 5432
  to_port                  = 5432
  protocol                 = "tcp"
  source_security_group_id = aws_security_group.workload[each.key].id
  security_group_id        = aws_security_group.database.id
}
resource "aws_iam_role" "execution" {
  for_each = local.services
  name     = "${var.name_prefix}-${each.key}-execution"
  assume_role_policy = jsonencode({
    Version = "2012-10-17", Statement = [{
      Effect = "Allow", Principal = {
        Service = "ecs-tasks.amazonaws.com"
      }, Action = "sts:AssumeRole"
    }]
  })

}
resource "aws_iam_role_policy_attachment" "execution" {
  for_each   = local.services
  role       = aws_iam_role.execution[each.key].name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}
resource "aws_iam_role_policy" "secrets" {
  for_each = local.services
  role     = aws_iam_role.execution[each.key].id
  policy = jsonencode({
    Version = "2012-10-17", Statement = [{
      Effect = "Allow", Action = ["secretsmanager:GetSecretValue"], Resource = distinct(concat([aws_secretsmanager_secret.application[each.key].arn, aws_secretsmanager_secret.application["shared"].arn], each.key == "main-api" ? [aws_db_instance.postgres.master_user_secret[0].secret_arn, aws_secretsmanager_secret.application["auth-service"].arn, aws_secretsmanager_secret.application["bff-service"].arn] : [], [for arn in values(lookup(var.additional_service_secret_arns, each.key, {})) : join(":", slice(split(":", arn), 0, 7))]))
    }]
  })

}
resource "aws_iam_role" "task" {
  for_each = local.services
  name     = "${var.name_prefix}-${each.key}-task"
  assume_role_policy = jsonencode({
    Version = "2012-10-17", Statement = [{
      Effect = "Allow", Principal = {
        Service = "ecs-tasks.amazonaws.com"
      }, Action = "sts:AssumeRole"
    }]
  })

}
locals {

  shared_secret_keys = {
    bff-service = ["AUTH_SERVICE_INTERNAL_TOKEN", "AGENT_SERVICE_INTERNAL_TOKEN"], auth-service = ["AUTH_JWT_SECRET"], main-api = ["AUTH_JWT_SECRET"], agent-service = []
  }
  own_secret_keys = {
    bff-service = ["DB_PASSWORD", "DB_SSL_CA", "BFF_SESSION_ENCRYPTION_KEY"], auth-service = ["DB_PASSWORD", "DB_SSL_CA", "INTERNAL_SERVICE_TOKEN"], main-api = ["DB_PASSWORD", "DB_SSL_CA"], agent-service = ["INTERNAL_SERVICE_TOKEN", var.llm_provider == "openai" ? "OPENAI_API_KEY" : "GEMINI_API_KEY"]
  }
  service_environment = {

    bff-service = {
      WEB_BASE_URL = "https://${var.domain}", BFF_AUTH_SERVICE_BASE_URL = "https://auth.internal.${var.domain}/api", BFF_MAIN_API_BASE_URL = "https://api.internal.${var.domain}/api", BFF_AGENT_BASE_URL = "https://agent.internal.${var.domain}/api"
    }
    auth-service = {

    }
    main-api = {

    }
    agent-service = {
      LLM_PROVIDER = var.llm_provider, LLM_MODEL = var.llm_model
    }

  }
  containers = {
    for name, port in local.services : name => {

      name = name, image = "${aws_ecr_repository.workload[name].repository_url}@${var.service_image_digests[name]}", essential = true
      portMappings = [{
        containerPort = port, hostPort = port, protocol = "tcp"
      }]
      healthCheck = {
        command = ["CMD-SHELL", "node -e \"fetch('http://127.0.0.1:${port}/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))\""], interval = 15, timeout = 5, retries = 3, startPeriod = 60
      }
      environment = [for k, v in merge(lookup(var.service_environment, name, {}), {
        NODE_ENV = "production", HOST = "0.0.0.0", PORT = tostring(port), DB_HOST = aws_db_instance.postgres.address, DB_PORT = "5432", DB_NAME = "openmind", DB_USER = replace(name, "-", "_"), DB_SSL = "true"
        }, local.service_environment[name]) : {
        name = k, value = v
      }]
      secrets = concat([for k in local.own_secret_keys[name] : {
        name = k, valueFrom = "${aws_secretsmanager_secret.application[name].arn}:${k}::"
        }], [for k in local.shared_secret_keys[name] : {
        name = k, valueFrom = "${aws_secretsmanager_secret.application["shared"].arn}:${k}::"
        }], [for k, v in lookup(var.additional_service_secret_arns, name, {

        }) : {
        name = k, valueFrom = v
      }])
      readonlyRootFilesystem = true, stopTimeout = 30, linuxParameters = {
        initProcessEnabled = true
      }
      logConfiguration = {
        logDriver = "awslogs", options = {
          awslogs-group = aws_cloudwatch_log_group.workload[name].name, awslogs-region = var.aws_region, awslogs-stream-prefix = "service"
        }
      }

    }
  }

}
resource "aws_ecs_task_definition" "service_revision" {
  for_each                 = local.services
  family                   = "${var.name_prefix}-${each.key}"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = "256"
  memory                   = "512"
  execution_role_arn       = aws_iam_role.execution[each.key].arn
  task_role_arn            = aws_iam_role.task[each.key].arn
  runtime_platform {
    cpu_architecture        = "ARM64"
    operating_system_family = "LINUX"
  }
  container_definitions = jsonencode([local.containers[each.key]])

}
resource "aws_ecs_task_definition" "migration" {

  family                   = "${var.name_prefix}-migration"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = "256"
  memory                   = "512"
  execution_role_arn       = aws_iam_role.execution["main-api"].arn
  task_role_arn            = aws_iam_role.task["main-api"].arn
  runtime_platform {
    cpu_architecture        = "ARM64"
    operating_system_family = "LINUX"
  }
  container_definitions = jsonencode([merge(local.containers["main-api"], {

    healthCheck = null, portMappings = [], environment = concat([for e in local.containers["main-api"].environment : e if e.name != "DB_USER"], [{
      name = "DB_USER", value = "openmind_admin"
      }, {
      name = "MIGRATE_ONLY", value = "true"
    }]),
    secrets = concat([for s in local.containers["main-api"].secrets : s if s.name != "DB_PASSWORD"], [{
      name = "DB_PASSWORD", valueFrom = "${aws_db_instance.postgres.master_user_secret[0].secret_arn}:password::"
      }, {
      name = "DB_AUTH_PASSWORD", valueFrom = "${aws_secretsmanager_secret.application["auth-service"].arn}:DB_PASSWORD::"
      }, {
      name = "DB_BFF_PASSWORD", valueFrom = "${aws_secretsmanager_secret.application["bff-service"].arn}:DB_PASSWORD::"
      }, {
      name = "DB_MAIN_PASSWORD", valueFrom = "${aws_secretsmanager_secret.application["main-api"].arn}:DB_PASSWORD::"
    }])

  })])

}
resource "aws_ecs_service" "application" {
  for_each                           = local.services
  name                               = each.key
  cluster                            = aws_ecs_cluster.this.id
  task_definition                    = aws_ecs_task_definition.service_revision[each.key].arn
  desired_count                      = var.enable_services ? 1 : 0
  launch_type                        = "FARGATE"
  platform_version                   = "LATEST"
  deployment_minimum_healthy_percent = 100
  deployment_maximum_percent         = 200
  wait_for_steady_state              = true
  health_check_grace_period_seconds  = 60
  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }
  network_configuration {
    subnets          = [aws_subnet.private[local.availability_zones[0]].id]
    security_groups  = [aws_security_group.workload[each.key].id]
    assign_public_ip = false
  }
  service_registries {
    registry_arn = aws_service_discovery_service.application[each.key].arn
  }
  load_balancer {
    target_group_arn = aws_lb_target_group.application[each.key].arn
    container_name   = each.key
    container_port   = each.value
  }
  lifecycle {
    ignore_changes = [task_definition]
  }
  depends_on = [aws_lb_listener.public, aws_lb_listener.private]

}
