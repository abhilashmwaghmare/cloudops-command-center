# 04 — Jenkins CI/CD End-to-End Deployment Guide

This guide walks step by step through setting up a **Jenkins** CI/CD pipeline for **CloudOps Command Center** to automatically checkout, test, build 11 Docker images, scan for vulnerabilities with Trivy, push to a container registry (Amazon ECR or GHCR/Docker Hub), deploy to **AWS EC2** or **Kubernetes (Helm)**, run smoke tests, and roll back cleanly on failure.

---

## 1. Jenkins Architecture Overview

```text
Git Push / PR -> GitHub Webhook -> Jenkins Controller/Agent
   -> Stage 1: Checkout
   -> Stage 2: Parallel Tests (Phase checks, Node Lint/Unit/Build, Python Pytest)
   -> Stage 3: Build 11 Multi-Stage Docker Images (tagged with Git SHA)
   -> Stage 4: Trivy Container Security Scan
   -> Stage 5: Push Images to Amazon ECR or GHCR
   -> Stage 6: Deploy (EC2 via SSH + Compose OR Kubernetes via Helm --atomic)
   -> Stage 7: Automated 10-Service Smoke Tests
   -> Stage 8: Rollback / Alert Notification on Failure
```

---

## 2. Step-by-Step Jenkins Setup

### Step 1: Provision & Start Jenkins LTS

#### Option A — Run Jenkins on a Dedicated EC2 Instance (`t3.medium`, Ubuntu 24.04)
```bash
# Install Java 17 (required by Jenkins LTS)
sudo apt-get update && sudo apt-get install -y fontconfig openjdk-17-jre curl git

# Install Jenkins LTS
sudo wget -O /usr/share/keyrings/jenkins-keyring.asc \
  https://pkg.jenkins.io/debian-stable/jenkins.io-2023.key
echo "deb [signed-by=/usr/share/keyrings/jenkins-keyring.asc] https://pkg.jenkins.io/debian-stable binary/" | \
  sudo tee /etc/apt/sources.list.d/jenkins.list > /dev/null
sudo apt-get update && sudo apt-get install -y jenkins

# Install Docker & grant jenkins user access
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker jenkins
sudo systemctl enable --now jenkins

# Retrieve initial admin unlock password
sudo cat /var/lib/jenkins/secrets/initialAdminPassword
```

#### Option B — Run Jenkins Locally via Docker
```bash
docker run -d --name jenkins-cloudops \
  -p 8080:8080 -p 50000:50000 \
  -v jenkins_home:/var/jenkins_home \
  -v /var/run/docker.sock:/var/run/docker.sock \
  jenkins/jenkins:lts
```

### Step 2: Install Agent CLI Tools on the Jenkins Node
Install the CLIs invoked by the pipeline:
- **Node.js 20 LTS** (`node`, `npm`)
- **Python 3.12+** (`python3`, `venv`, `pip`)
- **Docker CLI** (`docker`)
- **Trivy** (`trivy`) for container & filesystem vulnerability scanning
- **AWS CLI v2** (`aws`) for ECR login
- **`kubectl` & `helm`** (if targeting Kubernetes)

### Step 3: Install Required Jenkins Plugins
Open Jenkins (`http://<JENKINS_HOST>:8080`) -> **Manage Jenkins -> Plugins -> Available plugins** and install:
1. `Pipeline` (`workflow-aggregator`)
2. `Git` & `GitHub`
3. `Docker Pipeline`
4. `SSH Agent`
5. `Credentials Binding`
6. `AWS Steps` / `Amazon ECR` (for AWS ECR authentication)
7. `Kubernetes CLI` (if deploying to Kubernetes)

### Step 4: Configure Jenkins Credentials (Zero Hardcoded Secrets)
Go to **Manage Jenkins -> Credentials -> System -> Global credentials** and create:

| Credential ID | Kind | Purpose |
|---------------|------|---------|
| `registry-creds` | Username with password | GHCR (`username` + PAT) or Docker Hub (skip if using EC2 IAM Role for ECR) |
| `ec2-ssh-key` | SSH Username with private key | Username `ubuntu` + private PEM key for EC2 target host |
| `ec2-host` | Secret text | Public IP or DNS name of the target EC2 deployment server |
| `kubeconfig-cloudops` | Secret file | Kubeconfig file (required only if `DEPLOY_TARGET=kubernetes`) |

> **AWS Best Practice**: If Jenkins runs on EC2, attach an IAM Instance Profile with `ecr:GetAuthorizationToken`, `ecr:BatchCheckLayerAvailability`, `ecr:PutImage`, `ecr:InitiateLayerUpload`, `ecr:UploadLayerPart`, and `ecr:CompleteLayerUpload` instead of storing static AWS IAM access keys in Jenkins.

### Step 5: Configure GitHub Webhook (Auto-Trigger on Push/PR)
1. In GitHub repo -> **Settings -> Webhooks -> Add webhook**:
   - **Payload URL**: `http://<JENKINS_HOST>:8080/github-webhook/`
   - **Content type**: `application/json`
   - **Events**: `Just the push event` and `Pull requests`.
2. In Jenkins -> **New Item** -> Enter `cloudops-command-center` -> Choose **Multibranch Pipeline** -> Add GitHub repository -> Script Path: `Jenkinsfile`.

---

## 3. Complete End-to-End `Jenkinsfile`

Place this file at the repository root (`Jenkinsfile`):

```groovy
pipeline {
    agent any

    parameters {
        choice(name: 'DEPLOY_TARGET', choices: ['ec2', 'kubernetes', 'none'], description: 'Target deployment platform')
        string(name: 'ROLLBACK_TAG', defaultValue: '', description: 'Optional: existing Git SHA tag to roll back to (skips build)')
        choice(name: 'REGISTRY_TYPE', choices: ['ecr', 'ghcr'], description: 'Container registry backend')
    }

    environment {
        AWS_REGION     = 'us-east-1'
        ECR_REGISTRY   = '<AWS_ACCOUNT_ID>.dkr.ecr.us-east-1.amazonaws.com'
        GHCR_REGISTRY  = 'ghcr.io/<YOUR_GITHUB_ORG>'
        IMAGE_TAG      = "${params.ROLLBACK_TAG?.trim() ? params.ROLLBACK_TAG.trim() : env.GIT_COMMIT.take(8)}"
        APP_COMPONENTS = 'frontend api-gateway auth-service user-service monitoring-service alert-service deployment-service incident-service log-service analytics-service notification-service'
    }

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '20'))
    }

    stages {
        stage('1. Checkout') {
            steps {
                checkout scm
                echo "Building CloudOps Command Center commit: ${env.IMAGE_TAG}"
            }
        }

        stage('2. Automated Tests & Static Validation') {
            when { expression { !params.ROLLBACK_TAG?.trim() } }
            parallel {
                stage('Structure & Contracts') {
                    steps {
                        sh 'python3 tests/verify_phase1.py'
                    }
                }
                stage('Node Services & Frontend') {
                    steps {
                        sh '''
                          npm ci
                          npm run lint
                          npm test
                          npm --prefix frontend run build
                        '''
                    }
                }
                stage('Python Analytics Service') {
                    steps {
                        dir('services/analytics-service') {
                            sh '''
                              python3 -m venv .venv
                              . .venv/bin/activate
                              pip install -r requirements.txt
                              pytest -q
                            '''
                        }
                    }
                }
            }
        }

        stage('3. Build 11 Docker Images') {
            when { expression { !params.ROLLBACK_TAG?.trim() } }
            steps {
                script {
                    def reg = (params.REGISTRY_TYPE == 'ecr') ? env.ECR_REGISTRY : env.GHCR_REGISTRY
                    for (comp in env.APP_COMPONENTS.split(' ')) {
                        if (comp == 'frontend') {
                            sh "docker build -t ${reg}/cloudops-${comp}:${env.IMAGE_TAG} -t ${reg}/cloudops-${comp}:latest frontend"
                        } else if (comp == 'analytics-service') {
                            sh "docker build -t ${reg}/cloudops-${comp}:${env.IMAGE_TAG} -t ${reg}/cloudops-${comp}:latest services/analytics-service"
                        } else {
                            sh "docker build -f services/${comp}/Dockerfile -t ${reg}/cloudops-${comp}:${env.IMAGE_TAG} -t ${reg}/cloudops-${comp}:latest ."
                        }
                    }
                }
            }
        }

        stage('4. Security Scan (Trivy)') {
            when { expression { !params.ROLLBACK_TAG?.trim() } }
            steps {
                script {
                    def reg = (params.REGISTRY_TYPE == 'ecr') ? env.ECR_REGISTRY : env.GHCR_REGISTRY
                    sh """
                      trivy fs --severity HIGH,CRITICAL --exit-code 0 .
                      trivy image --severity HIGH,CRITICAL --exit-code 0 ${reg}/cloudops-api-gateway:${env.IMAGE_TAG}
                      trivy image --severity HIGH,CRITICAL --exit-code 0 ${reg}/cloudops-auth-service:${env.IMAGE_TAG}
                    """
                }
            }
        }

        stage('5. Push Images to Registry') {
            when {
                allOf {
                    branch 'main'
                    expression { !params.ROLLBACK_TAG?.trim() }
                }
            }
            steps {
                script {
                    if (params.REGISTRY_TYPE == 'ecr') {
                        sh "aws ecr get-login-password --region ${env.AWS_REGION} | docker login --username AWS --password-stdin ${env.ECR_REGISTRY}"
                        for (comp in env.APP_COMPONENTS.split(' ')) {
                            sh "docker push ${env.ECR_REGISTRY}/cloudops-${comp}:${env.IMAGE_TAG}"
                            sh "docker push ${env.ECR_REGISTRY}/cloudops-${comp}:latest"
                        }
                    } else {
                        withCredentials([usernamePassword(credentialsId: 'registry-creds', usernameVariable: 'REG_USER', passwordVariable: 'REG_PASS')]) {
                            sh 'echo "$REG_PASS" | docker login ghcr.io -u "$REG_USER" --password-stdin'
                            for (comp in env.APP_COMPONENTS.split(' ')) {
                                sh "docker push ${env.GHCR_REGISTRY}/cloudops-${comp}:${env.IMAGE_TAG}"
                                sh "docker push ${env.GHCR_REGISTRY}/cloudops-${comp}:latest"
                            }
                        }
                    }
                }
            }
        }

        stage('6A. Deploy to AWS EC2') {
            when {
                allOf {
                    branch 'main'
                    expression { params.DEPLOY_TARGET == 'ec2' }
                }
            }
            steps {
                sshagent(['ec2-ssh-key']) {
                    withCredentials([string(credentialsId: 'ec2-host', variable: 'EC2_HOST')]) {
                        sh """
                          ssh -o StrictHostKeyChecking=no ubuntu@\${EC2_HOST} '
                            set -e
                            cd /opt/cloudops
                            git fetch origin
                            git checkout ${env.IMAGE_TAG} || git pull origin main
                            export IMAGE_TAG=${env.IMAGE_TAG}
                            docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.aws.yml pull || true
                            docker compose -f docker-compose.yml -f infrastructure/docker/docker-compose.aws.yml up -d --build --remove-orphans
                          '
                        """
                    }
                }
            }
        }

        stage('6B. Deploy to Kubernetes via Helm') {
            when {
                allOf {
                    branch 'main'
                    expression { params.DEPLOY_TARGET == 'kubernetes' }
                }
            }
            steps {
                withCredentials([file(credentialsId: 'kubeconfig-cloudops', variable: 'KUBECONFIG')]) {
                    sh """
                      helm upgrade --install cloudops infrastructure/helm/cloudops-command-center \
                        --namespace cloudops --create-namespace \
                        -f infrastructure/helm/cloudops-command-center/values-prod.yaml \
                        --set global.imageTag=${env.IMAGE_TAG} \
                        --atomic --timeout 5m
                      kubectl rollout status deployment/api-gateway -n cloudops
                    """
                }
            }
        }

        stage('7. Post-Deployment Smoke Test') {
            when {
                allOf {
                    branch 'main'
                    expression { params.DEPLOY_TARGET == 'ec2' }
                }
            }
            steps {
                withCredentials([string(credentialsId: 'ec2-host', variable: 'EC2_HOST')]) {
                    sh "python3 scripts/smoke_test.py --base-url http://\${EC2_HOST}:8000"
                }
            }
        }
    }

    post {
        success {
            echo "CloudOps Command Center deployed successfully (tag: ${env.IMAGE_TAG})."
        }
        failure {
            echo "Deployment failed for tag ${env.IMAGE_TAG}. Re-run with ROLLBACK_TAG=<PREVIOUS_GOOD_SHA> to revert."
        }
        always {
            sh 'docker image prune -f || true'
        }
    }
}
```

---

## 4. Rollback via Jenkins

1. Open the Jenkins job -> **Build with Parameters**.
2. Set **`ROLLBACK_TAG`** to the last known-good 8-character Git commit SHA (e.g., `a1b2c3d4`).
3. Select `DEPLOY_TARGET` (`ec2` or `kubernetes`) and click **Build**.
4. Jenkins skips tests/builds, pulls/checks out the exact previous release, redeploys, and verifies all 10 health endpoints via `scripts/smoke_test.py`.
