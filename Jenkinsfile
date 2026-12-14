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
            choices: ['local', 'skip'],
            description: 'local: deploy on this EC2 Jenkins host | skip: CI checks only'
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
        booleanParam(
            name: 'RESET_CLEAN_DB',
            defaultValue: false,
            description: 'ONE-TIME ONLY: Wipe all demo/existing records and keep only Admin login + 9 Classrooms'
        )
    }

    environment {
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
                    if (params.RESET_CLEAN_DB == true) {
                        sh 'docker exec playschool-backend python -m app.reset_db'
                    }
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
