pipeline {
    agent any

    options {
        timestamps()
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '10'))
    }

    parameters {
        choice(
            name: 'DEPLOY_TARGET',
            choices: ['local', 'ssh-ec2', 'skip'],
            description: 'local: deploy on this EC2 Jenkins host | ssh-ec2: deploy via SSH to a remote EC2 host | skip: CI checks only'
        )
        string(
            name: 'EC2_HOST',
            defaultValue: '',
            description: 'Public IP or DNS of target AWS EC2 instance (required when DEPLOY_TARGET=ssh-ec2)'
        )
        string(
            name: 'EC2_USER',
            defaultValue: 'ubuntu',
            description: 'SSH user on EC2 (ubuntu for Ubuntu AMI, ec2-user for Amazon Linux)'
        )
        string(
            name: 'DEPLOY_DIR',
            defaultValue: '/opt/playschool-management-system',
            description: 'Target directory on EC2 where the repository is deployed'
        )
        string(
            name: 'GIT_BRANCH_NAME',
            defaultValue: 'main',
            description: 'Git branch to pull on EC2 during deployment'
        )
        booleanParam(
            name: 'RUN_SECURITY_SCAN',
            defaultValue: true,
            description: 'Run Trivy container vulnerability scan on built Docker images'
        )
        booleanParam(
            name: 'STRICT_TRIVY_SCAN',
            defaultValue: false,
            description: 'Fail the pipeline if Trivy detects HIGH/CRITICAL OS or package CVEs'
        )
        booleanParam(
            name: 'ENABLE_HTTPS',
            defaultValue: true,
            description: 'Start Caddy HTTPS container on ports 80/443 (requires ports 80 and 443 open in EC2 Security Group)'
        )
    }

    environment {
        SSH_CREDENTIAL_ID = 'ec2-ssh-key'
        COMPOSE_PROJECT_NAME = 'playschool'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                sh 'git rev-parse --short HEAD'
            }
        }

        stage('Validate Docker Compose') {
            steps {
                sh 'docker compose config -q'
            }
        }

        stage('Build & Test Backend (FastAPI)') {
            steps {
                sh '''
                    docker build -t playschool-backend:${BUILD_NUMBER} ./backend
                    docker run --rm \
                        -v "${WORKSPACE}/backend/tests:/app/tests:ro" \
                        playschool-backend:${BUILD_NUMBER} \
                        sh -c "ruff check app tests && pytest -v"
                '''
            }
        }

        stage('Build Frontend (React + TypeScript)') {
            steps {
                sh 'docker build -t playschool-frontend:${BUILD_NUMBER} ./frontend'
            }
        }

        stage('Container Vulnerability Scan (Trivy)') {
            when {
                expression { return params.RUN_SECURITY_SCAN == true }
            }
            steps {
                script {
                    def exitCode = (params.STRICT_TRIVY_SCAN == true) ? '1' : '0'
                    sh """
                        docker run --rm -v /var/run/docker.sock:/var/run/docker.sock \
                            aquasec/trivy:latest image --severity HIGH,CRITICAL --ignore-unfixed --exit-code ${exitCode} --no-progress \
                            playschool-backend:${BUILD_NUMBER}
                        docker run --rm -v /var/run/docker.sock:/var/run/docker.sock \
                            aquasec/trivy:latest image --severity HIGH,CRITICAL --ignore-unfixed --exit-code ${exitCode} --no-progress \
                            playschool-frontend:${BUILD_NUMBER}
                    """
                }
            }
        }

        stage('Deploy to AWS EC2') {
            when {
                expression { return params.DEPLOY_TARGET == 'ssh-ec2' }
            }
            steps {
                script {
                    if (!params.EC2_HOST?.trim()) {
                        error('EC2_HOST parameter is required when DEPLOY_TARGET=ssh-ec2')
                    }
                    def repoUrl = sh(script: 'git config --get remote.origin.url', returnStdout: true).trim()
                    if (!repoUrl) {
                        error('Could not determine Git remote.origin.url for EC2 deployment')
                    }

                    sshagent(credentials: [env.SSH_CREDENTIAL_ID]) {
                        sh """
                            ssh -o StrictHostKeyChecking=accept-new ${params.EC2_USER}@${params.EC2_HOST} \
                                "REPO_URL='${repoUrl}' BRANCH='${params.GIT_BRANCH_NAME}' DEPLOY_DIR='${params.DEPLOY_DIR}' bash -s" \
                                < jenkins/deploy-ec2.sh
                        """
                    }
                }
            }
        }

        stage('Deploy Locally on Jenkins Host') {
            when {
                expression { return params.DEPLOY_TARGET == 'local' }
            }
            steps {
                script {
                    def composeProfile = (params.ENABLE_HTTPS == true) ? '--profile https' : ''
                    sh """
                        if [ ! -f .env ]; then
                            cp .env.example .env
                        fi
                        docker compose ${composeProfile} up --build -d --remove-orphans
                        for i in \$(seq 1 12); do
                            if curl -fsS http://localhost:3000/health; then
                                echo ""
                                echo "Local deployment is healthy!"
                                exit 0
                            fi
                            echo "Waiting for services (\$i/12)..."
                            sleep 5
                        done
                        docker compose logs --tail=50
                        exit 1
                    """
                }
            }
        }
    }

    post {
        always {
            sh '''
                docker rmi -f playschool-backend:${BUILD_NUMBER} playschool-frontend:${BUILD_NUMBER} || true
                docker image prune -f || true
            '''
        }
        success {
            echo "Pipeline succeeded for build #${BUILD_NUMBER}."
        }
        failure {
            echo "Pipeline failed for build #${BUILD_NUMBER}. Check stage logs for details."
        }
    }
}
