# Deployment Guides (`docs/deployment/`)

Each deployment platform has its own dedicated, step-by-step end-to-end guide:

| # | Guide | Target Platform / Tool | AWS Account Needed? | Best Use Case |
|---|-------|------------------------|---------------------|---------------|
| 01 | [01-local-and-docker-compose.md](./01-local-and-docker-compose.md) | **Docker & Docker Compose** (`LOCAL_MODE`) | No | Everyday local dev, student laptops, full classroom stack (`kafka` + `observability` profiles) |
| 02 | [02-terraform-aws-infrastructure.md](./02-terraform-aws-infrastructure.md) | **Terraform IaC** (VPC, SG, IAM, EC2, optional S3/ECR) | Yes | Reproducible, cost-controlled AWS infrastructure provisioning & clean teardown |
| 03 | [03-aws-ec2-deployment.md](./03-aws-ec2-deployment.md) | **AWS EC2** (`AWS_MODE` + IAM Role + CloudWatch + S3) | Yes | Teaching & low-cost live cloud hosting with real CloudWatch metrics vs simulated metrics |
| 04 | [04-jenkins-cicd-deployment.md](./04-jenkins-cicd-deployment.md) | **Jenkins CI/CD** (`Jenkinsfile` + Trivy + ECR/GHCR) | Optional | Classic enterprise CI/CD deploying to EC2 or Kubernetes with parameterized SHA rollback |
| 05 | [05-github-actions-cicd.md](./05-github-actions-cicd.md) | **GitHub Actions CI/CD** (OIDC + ECR + EC2) | Optional | Zero-credential PR CI + automated `main` CD with `workflow_dispatch` rollback |
| 06 | [06-kubernetes-and-helm.md](./06-kubernetes-and-helm.md) | **Kubernetes & Helm** (Minikube, `kind`, EKS, AKS, GKE) | No (local) / Yes (cloud) | Cloud-native orchestration with probes, Ingress, HPA, Helm upgrades & atomic rollbacks |
| 07 | [07-aws-ecs-fargate-and-argocd.md](./07-aws-ecs-fargate-and-argocd.md) | **AWS ECS (Fargate) & ArgoCD GitOps** | Yes (ECS) / Optional (ArgoCD) | Serverless AWS container orchestration & declarative GitOps drift-healing on K8s |
| 08 | [08-other-cloud-and-paas-platforms.md](./08-other-cloud-and-paas-platforms.md) | **Docker Swarm, Lightsail, App Runner, Hybrid PaaS & Smoke Verification** | Varies | Alternative hosting options + universal post-deployment verification checklist |

---

## Recommended Path by Goal

- **Fastest local run (0 cost)**: Follow **01** -> verify with **08 (Section 5)**.
- **Cost-controlled AWS cloud demo**: Follow **02 (Terraform)** -> **03 (EC2)** -> **04 (Jenkins)** or **05 (GitHub Actions)**.
- **Kubernetes & GitOps mastery**: Follow **06 (Minikube/kind + Helm)** -> **07 Part B (ArgoCD)**.
- **Production AWS serverless containers**: Follow **07 Part A (ECS Fargate)**.
