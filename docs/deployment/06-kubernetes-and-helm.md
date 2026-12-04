# 06 — Kubernetes & Helm End-to-End Deployment Guide

This guide covers deploying **CloudOps Command Center** to **Kubernetes** using both **raw manifests** and **Helm charts**—starting on a **free local cluster (Minikube or `kind`)** without requiring Amazon EKS, and concluding with the **production cloud path (EKS / AKS / GKE)**.

---

## 1. Kubernetes Architecture Layout

All resources live inside the isolated `cloudops` namespace:
- **Stateful Data**: PostgreSQL 16 (StatefulSet/Deployment + PVC), Redis 7 (Deployment + Service)
- **Stateless Microservices**: Deployments + ClusterIP Services for Frontend + all 10 microservices (`api-gateway`, `auth-service`, `user-service`, `monitoring-service`, `alert-service`, `deployment-service`, `incident-service`, `log-service`, `analytics-service`, `notification-service`)
- **Configuration**: `ConfigMap` (`cloudops-config`) + `Secret` (`cloudops-secrets`, created from template—never committed)
- **Routing**: `Ingress` routing `/` -> `frontend` and `/api/v1` + `/socket.io` -> `api-gateway`
- **Resilience & Scaling**: Readiness probes (`/ready`), Liveness probes (`/health`), CPU/memory `requests` & `limits`, and `HorizontalPodAutoscaler` (HPA) on high-traffic services (`api-gateway`, `monitoring-service`, `notification-service`)

---

## 2. Step-by-Step Local Kubernetes Deployment (Minikube or `kind`)

### Step 1: Start a Local Kubernetes Cluster

#### Option A — Minikube
```bash
minikube start --cpus=4 --memory=8192 --driver=docker
minikube addons enable ingress
minikube addons enable metrics-server
kubectl cluster-info
```

#### Option B — `kind` (Kubernetes in Docker)
```bash
kind create cluster --name cloudops
kubectl cluster-info --context kind-cloudops
```

### Step 2: Load Local Docker Images into the Cluster (Skip if Pulling from Registry)
```bash
# Minikube: build directly against Minikube's Docker daemon
eval $(minikube docker-env)
docker compose build

# OR for kind: load locally built images
kind load docker-image cloudops/api-gateway:latest --name cloudops
kind load docker-image cloudops/frontend:latest --name cloudops
# (Repeat for all 10 services via scripts/load_kind_images.sh)
```

### Step 3A: Deploy Using Raw Kubernetes Manifests
```bash
# 1. Create namespace
kubectl apply -f infrastructure/kubernetes/namespace.yaml

# 2. Apply ConfigMaps
kubectl apply -f infrastructure/kubernetes/configmaps/

# 3. Create Secrets securely via CLI (DO NOT commit populated Secret YAML)
kubectl create secret generic cloudops-secrets \
  --namespace cloudops \
  --from-literal=POSTGRES_PASSWORD='cloudops_k8s_dev_pw' \
  --from-literal=JWT_ACCESS_SECRET='k8s-dev-jwt-access-secret-min-32-chars-01' \
  --from-literal=JWT_REFRESH_SECRET='k8s-dev-jwt-refresh-secret-min-32-chars-02' \
  --from-literal=INTERNAL_SERVICE_TOKEN='k8s-dev-internal-service-token-32-chars-03' \
  --dry-run=client -o yaml | kubectl apply -f -

# 4. Deploy data tier (PostgreSQL & Redis) and wait until ready
kubectl apply -f infrastructure/kubernetes/data/
kubectl rollout status deployment/postgres -n cloudops
kubectl rollout status deployment/redis -n cloudops

# 5. Deploy all 10 microservices & Frontend
kubectl apply -f infrastructure/kubernetes/services/

# 6. Deploy Ingress, HPA & optional Monitoring stack
kubectl apply -f infrastructure/kubernetes/ingress/
kubectl apply -f infrastructure/kubernetes/hpa/
```

### Step 3B: Deploy Using Helm Chart (Recommended)
```bash
# Lint & dry-run template rendering first
helm lint infrastructure/helm/cloudops-command-center
helm template cloudops infrastructure/helm/cloudops-command-center \
  -f infrastructure/helm/cloudops-command-center/values-dev.yaml > /dev/null

# Install / upgrade on local dev cluster
helm upgrade --install cloudops infrastructure/helm/cloudops-command-center \
  --namespace cloudops --create-namespace \
  -f infrastructure/helm/cloudops-command-center/values-dev.yaml \
  --wait --timeout 5m
```

### Step 4: Verify Pods, Services, Probes & HPA
```bash
kubectl get all,ingress,hpa -n cloudops
kubectl get pods -n cloudops -w
```
Every pod should show `1/1 Running` (readiness probe passing).

### Step 5: Access the Application Locally
```bash
# Port-forward Frontend & API Gateway
kubectl port-forward svc/frontend 3000:80 -n cloudops &
kubectl port-forward svc/api-gateway 8000:8000 -n cloudops &

# Run smoke tests against Kubernetes gateway
python3 scripts/smoke_test.py --base-url http://localhost:8000
```
Or via Ingress: map `<MINIKUBE_IP> cloudops.local` in `/etc/hosts` (or `C:\Windows\System32\drivers\etc\hosts`) and browse to `http://cloudops.local`.

---

## 3. Production Managed Kubernetes (Amazon EKS, Azure AKS, Google GKE)

The exact same Helm chart deploys to any managed Kubernetes service with `values-prod.yaml`:

### Amazon EKS Example
```bash
# 1. Authenticate kubectl to your EKS cluster
aws eks update-kubeconfig --region us-east-1 --name cloudops-eks

# 2. Deploy production Helm release with atomic auto-rollback
helm upgrade --install cloudops infrastructure/helm/cloudops-command-center \
  --namespace cloudops --create-namespace \
  -f infrastructure/helm/cloudops-command-center/values-prod.yaml \
  --set global.imageRegistry=<AWS_ACCOUNT_ID>.dkr.ecr.us-east-1.amazonaws.com \
  --set global.imageTag=<GIT_COMMIT_SHA> \
  --atomic --timeout 8m
```
- **Azure AKS**: Replace step 1 with `az aks get-credentials --resource-group <RG> --name <CLUSTER>`.
- **Google GKE**: Replace step 1 with `gcloud container clusters get-credentials <CLUSTER> --region <REGION>`.

---

## 4. Day-2 Operations, Debugging & Rollbacks

```bash
# Inspect failing pod events and container logs
kubectl describe pod <POD_NAME> -n cloudops
kubectl logs -f deployment/monitoring-service -n cloudops

# Check live CPU/Memory metrics driving HPA
kubectl top pods -n cloudops
kubectl get hpa -n cloudops

# Scale a microservice manually
kubectl scale deployment api-gateway --replicas=3 -n cloudops

# View Helm release history and roll back immediately
helm history cloudops -n cloudops
helm rollback cloudops <REVISION_NUMBER> -n cloudops

# Uninstall cleanly
helm uninstall cloudops -n cloudops
kubectl delete namespace cloudops
```
