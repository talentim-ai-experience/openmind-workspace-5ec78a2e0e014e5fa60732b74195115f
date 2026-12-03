resource "aws_security_group" "public_lb" {

  name_prefix = "${var.name_prefix}-edge-"
  vpc_id      = aws_vpc.this.id
  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = [var.vpc_cidr]
  }

}
resource "aws_security_group" "private_lb" {
  name_prefix = "${var.name_prefix}-private-edge-"
  vpc_id      = aws_vpc.this.id
  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = [var.vpc_cidr]
  }

}
resource "aws_lb" "public" {
  name                       = "${var.name_prefix}-public"
  load_balancer_type         = "application"
  security_groups            = [aws_security_group.public_lb.id]
  subnets                    = [for s in aws_subnet.public : s.id]
  enable_deletion_protection = true
}
resource "aws_lb" "private" {
  name               = "${var.name_prefix}-private"
  internal           = true
  load_balancer_type = "application"
  security_groups    = [aws_security_group.private_lb.id]
  subnets            = [for s in aws_subnet.private : s.id]
}
resource "aws_acm_certificate" "regional" {
  domain_name               = "origin.${var.domain}"
  subject_alternative_names = ["*.internal.${var.domain}"]
  validation_method         = "DNS"
  lifecycle {
    create_before_destroy = true
  }
}
resource "aws_route53_record" "regional_validation" {

  for_each = {
    for d in aws_acm_certificate.regional.domain_validation_options : d.domain_name => {
      name = d.resource_record_name, type = d.resource_record_type, value = d.resource_record_value
    }
  }
  zone_id = var.zone_id
  name    = each.value.name
  type    = each.value.type
  ttl     = 60
  records = [each.value.value]

}
resource "aws_acm_certificate_validation" "regional" {
  certificate_arn         = aws_acm_certificate.regional.arn
  validation_record_fqdns = [for r in aws_route53_record.regional_validation : r.fqdn]
}
resource "aws_lb_target_group" "application" {

  for_each    = local.services
  name        = "${var.name_prefix}-${replace(each.key, "-service", "")}"
  port        = each.value
  protocol    = "HTTP"
  vpc_id      = aws_vpc.this.id
  target_type = "ip"
  health_check {
    path    = "/api/health"
    matcher = "200"
  }

}
resource "aws_lb_listener" "public" {

  load_balancer_arn = aws_lb.public.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = aws_acm_certificate_validation.regional.certificate_arn
  default_action {
    type = "fixed-response"
    fixed_response {
      content_type = "text/plain"
      status_code  = "403"
      message_body = "Forbidden"
    }
  }

}
resource "aws_lb_listener_rule" "bff" {

  listener_arn = aws_lb_listener.public.arn
  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.application["bff-service"].arn
  }
  condition {
    path_pattern {
      values = ["/api/*"]
    }
  }
  condition {
    http_header {
      http_header_name = "x-openmind-origin"
      values           = [var.origin_verify_secret]
    }
  }

}
resource "aws_lb_listener" "private" {

  load_balancer_arn = aws_lb.private.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = aws_acm_certificate_validation.regional.certificate_arn
  default_action {
    type = "fixed-response"
    fixed_response {
      content_type = "text/plain"
      status_code  = "403"
    }
  }

}
resource "aws_lb_listener_rule" "private" {

  for_each     = local.private_services
  listener_arn = aws_lb_listener.private.arn
  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.application[each.key].arn
  }
  condition {
    host_header {
      values = ["${each.value}.internal.${var.domain}"]
    }
  }

}
resource "aws_route53_zone" "private" {
  name = "internal.${var.domain}"
  vpc {
    vpc_id = aws_vpc.this.id
  }
}
resource "aws_route53_record" "private" {
  for_each = local.private_services
  zone_id  = aws_route53_zone.private.zone_id
  name     = "${each.value}.internal.${var.domain}"
  type     = "A"
  alias {
    name                   = aws_lb.private.dns_name
    zone_id                = aws_lb.private.zone_id
    evaluate_target_health = true
  }

}
resource "aws_route53_record" "origin" {
  zone_id = var.zone_id
  name    = "origin.${var.domain}"
  type    = "A"
  alias {
    name                   = aws_lb.public.dns_name
    zone_id                = aws_lb.public.zone_id
    evaluate_target_health = true
  }
}
resource "aws_s3_bucket" "web" {
  bucket = "${var.name_prefix}-${var.aws_account_id}-web"
}
resource "aws_s3_bucket_public_access_block" "web" {
  bucket                  = aws_s3_bucket.web.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}
resource "aws_s3_bucket_versioning" "web" {
  bucket = aws_s3_bucket.web.id
  versioning_configuration {
    status = "Enabled"
  }
}
resource "aws_s3_bucket_server_side_encryption_configuration" "web" {
  bucket = aws_s3_bucket.web.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm = "AES256"
    }
  }
}
resource "aws_cloudfront_origin_access_control" "web" {
  name                              = var.name_prefix
  origin_access_control_origin_type = "s3"
  signing_behavior                  = "always"
  signing_protocol                  = "sigv4"
}
resource "aws_acm_certificate" "web" {
  provider          = aws.cloudfront
  domain_name       = var.domain
  validation_method = "DNS"
  lifecycle {
    create_before_destroy = true
  }
}
resource "aws_route53_record" "web_validation" {

  for_each = {
    for d in aws_acm_certificate.web.domain_validation_options : d.domain_name => d
  }
  zone_id = var.zone_id
  name    = each.value.resource_record_name
  type    = each.value.resource_record_type
  ttl     = 60
  records = [each.value.resource_record_value]

}
resource "aws_acm_certificate_validation" "web" {
  provider                = aws.cloudfront
  certificate_arn         = aws_acm_certificate.web.arn
  validation_record_fqdns = [for r in aws_route53_record.web_validation : r.fqdn]
}
resource "aws_cloudfront_cache_policy" "api" {
  name        = "${var.name_prefix}-no-cache"
  default_ttl = 0
  max_ttl     = 0
  min_ttl     = 0
  parameters_in_cache_key_and_forwarded_to_origin {
    cookies_config {
      cookie_behavior = "none"
    }
    headers_config {
      header_behavior = "none"
    }
    query_strings_config {
      query_string_behavior = "none"
    }
  }

}
resource "aws_cloudfront_origin_request_policy" "api" {

  name = "${var.name_prefix}-api"
  cookies_config {
    cookie_behavior = "all"
  }
  headers_config {
    header_behavior = "whitelist"
    headers {
      items = ["Origin", "Content-Type", "User-Agent", "CloudFront-Viewer-Address"]
    }
  }
  query_strings_config {
    query_string_behavior = "all"
  }

}
resource "aws_cloudfront_distribution" "web" {

  enabled             = true
  aliases             = [var.domain]
  default_root_object = "index.html"
  price_class         = "PriceClass_100"
  origin {
    domain_name              = aws_s3_bucket.web.bucket_regional_domain_name
    origin_id                = "web"
    origin_access_control_id = aws_cloudfront_origin_access_control.web.id
  }
  origin {
    domain_name = "origin.${var.domain}"
    origin_id   = "bff"
    custom_header {
      name  = "x-openmind-origin"
      value = var.origin_verify_secret
    }
    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
      origin_read_timeout    = 60
    }

  }
  default_cache_behavior {
    response_headers_policy_id = aws_cloudfront_response_headers_policy.security.id
    target_origin_id           = "web"
    viewer_protocol_policy     = "redirect-to-https"
    allowed_methods            = ["GET", "HEAD"]
    cached_methods             = ["GET", "HEAD"]
    compress                   = true
    forwarded_values {
      query_string = false
      cookies {
        forward = "none"
      }
    }
    min_ttl     = 0
    default_ttl = 300
    max_ttl     = 86400

  }
  ordered_cache_behavior {
    response_headers_policy_id = aws_cloudfront_response_headers_policy.security.id
    path_pattern               = "/api/*"
    target_origin_id           = "bff"
    viewer_protocol_policy     = "https-only"
    allowed_methods            = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
    cached_methods             = ["GET", "HEAD"]
    cache_policy_id            = aws_cloudfront_cache_policy.api.id
    origin_request_policy_id   = aws_cloudfront_origin_request_policy.api.id
  }
  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }
  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.web.certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }

}
resource "aws_s3_bucket_policy" "web" {
  bucket = aws_s3_bucket.web.id
  policy = jsonencode({
    Version = "2012-10-17", Statement = [{
      Effect = "Allow", Principal = {
        Service = "cloudfront.amazonaws.com"
        }, Action = "s3:GetObject", Resource = "${aws_s3_bucket.web.arn}/*", Condition = {
        StringEquals = {
          "AWS:SourceArn" = aws_cloudfront_distribution.web.arn
        }
      }
    }]
  })

}
resource "aws_route53_record" "web" {
  zone_id = var.zone_id
  name    = var.domain
  type    = "A"
  alias {
    name                   = aws_cloudfront_distribution.web.domain_name
    zone_id                = aws_cloudfront_distribution.web.hosted_zone_id
    evaluate_target_health = false
  }
}

resource "aws_cloudfront_response_headers_policy" "security" {

  name = "${var.name_prefix}-security"
  security_headers_config {

    content_security_policy {
      content_security_policy = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
      override                = true
    }
    content_type_options {
      override = true
    }
    frame_options {
      frame_option = "DENY"
      override     = true
    }
    referrer_policy {
      referrer_policy = "no-referrer"
      override        = true
    }
    strict_transport_security {
      access_control_max_age_sec = 31536000
      override                   = true
    }

  }

}
