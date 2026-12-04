# 05 — GitHub Actions CI/CD Deployment Guide

This guide explains how to configure and run automated **Continuous Integration (CI)** and **Continuous Deployment (CD)** using **GitHub Actions**, supporting both **zero-AWS local/PR CI** and **OIDC-authenticated AWS ECR + EC2 / Kubernetes CD**.

---

## 1. Workflow Architecture

| Workflow File | Trigger | AWS Credentials Required? | Responsibilities |
|---------------|---------|---------------------------|------------------|
| `.github/workflows/ci.yml` | Every `push` and `pull_request` | **No** | Checkout, install deps, lint, unit tests, integration tests, frontend production build, Dockerfile linting (`hadolint`), dependency & Trivy security scans |
| `.github/workflows/cd.yml` | Push to `main` or manual `workflow_dispatch` (including rollback) | Only when AWS deployment is enabled | Build 11 Docker images, tag with Git commit SHA, push to ECR (optional), deploy to EC2, verify health & smoke tests, support SHA rollback |

---

## 2. Step-by-Step Setup

### Step 1: Push Code to GitHub
```bash
git init
git add .
git commit -m "Initialize CloudOps Command Center"
git branch -M main
git remote add origin https://github.com/<YOUR_ORG>/cloudops-command-center.git
git push -u origin main
```
Immediately inspect the **Actions** tab: `ci.yml` runs cleanly without configuring a single AWS secret.

### Step 2: Configure GitHub OIDC for AWS (Recommended — Zero Static IAM Keys)
1. In **AWS IAM -> Identity providers**, add OpenID Connect provider:
   - **Provider URL**: `https://token.actions.githubusercontent.com`
   - **Audience**: `sts.amazonaws.com`
2. Create an IAM Role (`cloudops-github-actions-cd`) trusting only your repository (`repo:<YOUR_ORG>/cloudops-command-center:ref:refs/heads/main`) with least-privilege permissions for ECR push (and SSM SendCommand if deploying without SSH).

### Step 3: Configure Repository Secrets & Variables
In GitHub -> **Settings -> Secrets and variables -> Actions**:

**Repository Variables (non-sensitive feature toggles)**:
- `ENABLE_AWS_DEPLOY` = `false` (set to `true` only when ready to deploy to AWS)
- `ENABLE_ECR_PUSH` = `false` (set to `true` if ECR repositories exist)
- `AWS_REGION` = `us-east-1`

**Repository Secrets (sensitive values — NEVER commit to Git)**:
- `AWS_ROLE_TO_ASSUME` — ARN of the GitHub OIDC IAM Role
- `ECR_REGISTRY` — `<AWS_ACCOUNT_ID>.dkr.ecr.us-east-1.amazonaws.com`
- `EC2_HOST` — Target EC2 public IP or hostname
- `EC2_USER` — `ubuntu`
- `EC2_SSH_PRIVATE_KEY` — Private key for EC2 deployment (or omit if using AWS SSM Run Command)

### Step 4: Trigger Automated Deployment
Push or merge a PR to `main`:
1. GitHub Actions tags all 11 images with `${{ github.sha }}` (short 8-char SHA).
2. Pushes images to ECR (when `ENABLE_ECR_PUSH == 'true'`).
3. Connects to EC2 and runs `docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.aws.yml up -d --remove-orphans`.
4. Executes `python3 scripts/smoke_test.py --base-url http://$EC2_HOST:8000` to confirm all 10 microservices respond `200 OK`.

---

## 3. Performing a Rollback via GitHub Actions

1. Go to **GitHub -> Actions -> CD Pipeline -> Run workflow**.
2. Enter `rollback_sha` = `<PREVIOUS_WORKING_COMMIT_SHA>`.
3. Click **Run workflow**.
4. The workflow pulls the previously tagged images / checks out the commit on EC2, restarts services, and re-runs the 10-service smoke test.

---

## 4. Testing GitHub Actions Locally (Optional)

You can dry-run the CI workflow locally using [`act`](https://github.com/nektos/act) before pushing:
```bash
act pull_request -W .github/workflows/ci.yml
```
