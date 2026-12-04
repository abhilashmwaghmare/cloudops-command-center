// =============================================================================
// CloudOps Command Center - Enterprise Declarative Jenkinsfile
// Full documentation: docs/deployment/04-jenkins-cicd-deployment.md
// =============================================================================
pipeline {
    agent any

    parameters {
        choice(name: 'DEPLOY_TARGET', choices: ['none', 'ec2', 'kubernetes'], description: 'Deployment target environment')
        choice(name: 'REGISTRY_TYPE', choices: ['ghcr', 'ecr'], description: 'Container registry backend')
        string(name: 'ROLLBACK_TAG', defaultValue: '', description: 'Optional 8-char Git SHA to roll back to (skips build)')
    }

    environment {
        AWS_REGION     = 'us-east-1'
        ECR_REGISTRY   = "${env.ECR_REGISTRY_URL ?: 'ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com'}"
        GHCR_REGISTRY  = "${env.GHCR_REGISTRY_URL ?: 'ghcr.io/cloudops-org'}"
        IMAGE_TAG      = "${params.ROLLBACK_TAG?.trim() ? params.ROLLBACK_TAG.trim() : env.GIT_COMMIT.take(8)}"
        APP_COMPONENTS = 'frontend api-gateway auth-service user-service monitoring-service alert-service deployment-service incident-service log-service analytics-service notification-service'
    }

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '20'))
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                echo "Target Commit/Tag: ${env.IMAGE_TAG}"
            }
        }

        stage('Static Validation & Unit Tests') {
            when { expression { !params.ROLLBACK_TAG?.trim() } }
            parallel {
                stage('Enterprise Repo & Contract Checks') {
                    steps {
                        sh 'python3 tests/verify_phase1.py && python3 tests/verify_enterprise_structure.py'
                    }
                }
                stage('Node Services & Frontend') {
                    steps {
                        sh 'npm ci && npm run typecheck && npm test && npm --workspace frontend run build'
                    }
                }
                stage('Python Analytics Service') {
                    steps {
                        dir('services/analytics-service') {
                            sh 'python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt && pytest -q'
                        }
                    }
                }
            }
        }

        stage('Build Docker Images') {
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

        stage('Container Security Scan') {
            when { expression { !params.ROLLBACK_TAG?.trim() } }
            steps {
                script {
                    def reg = (params.REGISTRY_TYPE == 'ecr') ? env.ECR_REGISTRY : env.GHCR_REGISTRY
                    sh "trivy fs --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 ."
                    for (comp in env.APP_COMPONENTS.split(' ')) {
                        sh "trivy image --severity CRITICAL --ignore-unfixed --exit-code 1 ${reg}/cloudops-${comp}:${env.IMAGE_TAG}"
                    }
                }
            }
        }

        stage('Push to Registry') {
            when {
                allOf {
                    branch 'main'
                    expression { params.DEPLOY_TARGET != 'none' && !params.ROLLBACK_TAG?.trim() }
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

        stage('Deploy to EC2') {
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
                            ./scripts/deploy_ec2.sh ${env.IMAGE_TAG}
                          '
                        """
                    }
                }
            }
        }

        stage('Deploy to Kubernetes (Helm)') {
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
                    """
                }
            }
        }

        stage('Post-Deploy Smoke Tests') {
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
        failure {
            echo "Build/Deployment failed for ${env.IMAGE_TAG}. Trigger rollback via ROLLBACK_TAG parameter."
        }
        always {
            sh 'docker image prune -f || true'
        }
    }
}
