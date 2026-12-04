.PHONY: help env up up-full down ps logs restart smoke test verify tf-plan tf-apply tf-destroy k8s-dev

help:
	@echo "CloudOps Command Center - Enterprise Developer & SRE Commands"
	@echo "  make env        - Copy .env.local.example to .env if missing"
	@echo "  make up         - Start lightweight LOCAL_MODE stack (10 services + UI + PG + Redis)"
	@echo "  make up-full    - Start complete stack (+ Kafka + Prometheus + Grafana + Loki + Alertmanager)"
	@echo "  make down       - Stop all containers cleanly"
	@echo "  make ps         - Show container health status"
	@echo "  make logs       - Tail logs across all services"
	@echo "  make smoke      - Run automated 10-service smoke tests"
	@echo "  make verify     - Run repository structure, contract & syntax checks"
	@echo "  make tf-plan    - Run Terraform init/validate/plan for AWS dev environment"
	@echo "  make k8s-dev    - Deploy to local Kubernetes cluster via Helm values-dev.yaml"

env:
	@test -f .env || cp .env.local.example .env

up: env
	docker compose up -d --build

up-full: env
	docker compose --profile kafka --profile observability up -d --build

down:
	docker compose --profile kafka --profile observability down

ps:
	docker compose ps

logs:
	docker compose logs -f --tail=100

smoke:
	python3 scripts/smoke_test.py --base-url http://localhost:8000

verify:
	python3 tests/verify_phase1.py
	python3 tests/verify_enterprise_structure.py

tf-plan:
	cd infrastructure/terraform/environments/dev && terraform init && terraform validate && terraform plan -out=tfplan

k8s-dev:
	helm upgrade --install cloudops infrastructure/helm/cloudops-command-center \
		--namespace cloudops --create-namespace \
		-f infrastructure/helm/cloudops-command-center/values-dev.yaml
