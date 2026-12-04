# 07 — Enterprise Cloud Orchestration: AWS ECS (Fargate) & ArgoCD GitOps

This guide provides step-by-step instructions for two enterprise-grade production deployment architectures beyond standalone EC2 and imperative Helm:
1. **AWS ECS on Fargate** (Serverless AWS containers without managing Kubernetes control planes or EC2 patching).
2. **ArgoCD GitOps** (Declarative continuous delivery for Kubernetes with automated drift detection and self-healing).

---

## Part A — Deploying via AWS ECS (Fargate)

### Architecture Mapping
```text
Internet -> Application Load Balancer (HTTPS 443)
              |-- /           -> ECS Service: frontend (:80)
              |-- /api/v1/*   -> ECS Service: api-gateway (:8000)
              |-- /socket.io  -> ECS Service: api-gateway (:8000, sticky sessions enabled)
                                     |
              AWS Cloud Map Service Discovery (*.cloudops.local)
                                     |
        9 Private ECS Fargate Microservices (auth, user, monitoring, alert,
        deployment, incident, log, analytics, notification)
                                     |
        Amazon RDS PostgreSQL 16 + Amazon ElastiCache Redis 7 + AWS Secrets Manager
```

### Step 1: Create ECR Repositories & Push Images
```bash
AWS_REGION="us-east-1"
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
ECR="${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
TAG=$(git rev-parse --short HEAD)

aws ecr get-login-password --region ${AWS_REGION} | docker login --username AWS --password-stdin ${ECR}

for svc in frontend api-gateway auth-service user-service monitoring-service alert-service deployment-service incident-service log-service analytics-service notification-service; do
  aws ecr create-repository --repository-name "cloudops-${svc}" --region ${AWS_REGION} || true
  if [ "$svc" = "frontend" ]; then
    docker build -t "${ECR}/cloudops-${svc}:${TAG}" frontend
  elif [ "$svc" = "analytics-service" ]; then
    docker build -t "${ECR}/cloudops-${svc}:${TAG}" services/analytics-service
  else
    docker build -f "services/${svc}/Dockerfile" -t "${ECR}/cloudops-${svc}:${TAG}" .
  fi
  docker push "${ECR}/cloudops-${svc}:${TAG}"
done
```

### Step 2: Store Secrets in AWS Secrets Manager
Store `DATABASE_URL`, `REDIS_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `INTERNAL_SERVICE_TOKEN` in Secrets Manager (`cloudops/prod/app-secrets`) and reference them in ECS Task Definitions via `secrets[].valueFrom` (never plaintext environment variables).

### Step 3: Create ECS Cluster & Cloud Map Private Namespace
```bash
aws ecs create-cluster --cluster-name cloudops-prod --capacity-providers FARGATE FARGATE_SPOT
aws servicediscovery create-private-dns-namespace \
  --name cloudops.local \
  --vpc <YOUR_VPC_ID>
```
This allows `api-gateway` to resolve internal URLs such as `http://auth-service.cloudops.local:8001` automatically.

### Step 4: Register Task Definitions & Create ECS Services
1. Create an **ECS Task Execution Role** (ECR pull, CloudWatch Logs write, Secrets Manager read) and a **Task Role** (CloudWatch read + optional S3 bucket write).
2. Configure each Task Definition with:
   - Container port matching `shared/service-catalog.json` (`8000`–`8009`)
   - `awslogs` log driver shipping JSON logs directly to CloudWatch Logs
   - Container `healthCheck` hitting `/health`
3. Create ECS Services in private subnets with ALB target groups attached to `frontend` and `api-gateway` (enable ALB stickiness for Socket.IO connections).
4. Configure ECS Service Auto Scaling based on CPU/Memory utilization (target tracking at 70%).

### Step 5: Verify & Roll Back
- ECS Deployment Circuit Breaker (`enable: true`, `rollback: true`) automatically rolls back any failed task deployment whose health checks fail.

---

## Part B — Deploying via ArgoCD (GitOps on Kubernetes)

### Architecture Mapping
```text
Developer Git Push -> CI (GitHub Actions / Jenkins) builds & pushes image tag
                   -> Updates global.imageTag in Git (Helm values)
                   -> ArgoCD detects Git drift -> Auto-syncs Kubernetes cluster
```

### Step 1: Install ArgoCD on Your Kubernetes Cluster (Minikube, kind, EKS, AKS, or GKE)
```bash
kubectl create namespace argocd
kubectl apply -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
kubectl wait --for=condition=available --timeout=300s deployment/argocd-server -n argocd
```

### Step 2: Retrieve Initial Admin Password & Access ArgoCD UI
```bash
kubectl -n argocd get secret argocd-initial-admin-secret -o jsonpath="{.data.password}" | base64 -d; echo
kubectl port-forward svc/argocd-server -n argocd 8443:443
# Open https://localhost:8443 (username: admin)
```

### Step 3: Create the ArgoCD `Application` Manifest
Apply the following declarative GitOps manifest (`argocd-cloudops-app.yaml`):

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: cloudops-command-center
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://github.com/<YOUR_ORG>/cloudops-command-center.git
    targetRevision: main
    path: infrastructure/helm/cloudops-command-center
    helm:
      valueFiles:
        - values-prod.yaml
  destination:
    server: https://kubernetes.default.svc
    namespace: cloudops
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
    syncOptions:
      - CreateNamespace=true
```
Apply it:
```bash
kubectl apply -f argocd-cloudops-app.yaml
```

### Step 4: Verify GitOps Sync & Self-Healing
```bash
# Watch ArgoCD sync all 10 microservices + Frontend + DB
kubectl get application cloudops-command-center -n argocd
kubectl get pods -n cloudops
```
- **Self-Healing Demo**: Manually delete a Deployment or edit a replica count (`kubectl scale deployment api-gateway --replicas=0 -n cloudops`) and watch ArgoCD automatically restore the desired Git state within seconds.
- **GitOps Rollback**: Run `git revert <BAD_COMMIT>` and push to `main`—ArgoCD automatically rolls the cluster back cleanly with full Git audit history.
