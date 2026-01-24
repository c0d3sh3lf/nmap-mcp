pipeline {
    environment {
        dockerimagename = "invad3rsam/nmap-mcp"
        dockerImage = ""
        recepientEmail = "sumit.shrivastava65@gmail.com"
        img_tag = ""
    }
    agent any
    stages {
        stage('Checkout Source'){
            steps {
                checkout scm: [$class: 'GitSCM', 
                branches: [[name: '*/development']], 
                userRemoteConfigs: [[credentialsId: 'github-fa-token', 
                url: 'https://github.com/c0d3sh3lf/nmap-mcp']]]
            }
        }

        stage ('Build NodeJS App') {
            steps {
                script {
                    echo "[BUILD] Starting NodeJS build..."
                    try {
                        sh "npm install"
                        sg "npm install --save-dev @types/node"
                        sh "npm run build"
                        echo "[BUILD] NodeJS build completed successfully"
                    } catch (Exception e) {
                        echo "[BUILD ERROR] Failed to build NodeJS app: ${e.message}"
                        error("NodeJS build failed: ${e.message}")
                    }
                }
            }
        }

        stage ('Build Docker Image') {
            steps {
                script {
                    echo "[BUILD] Starting Docker build for ${dockerimagename}..."
                    try {
                        // Build with verbose output using shell command
                        sh "docker build --no-cache --progress=plain -t ${dockerimagename} ."
                        // Get the image reference for pushing
                        echo "[BUILD] Docker image built successfully: ${dockerimagename}"
                    } catch (Exception e) {
                        dockerImage = docker.image(dockerimagename)
                        echo "[BUILD ERROR] Failed to build Docker image: ${e.message}"
                        error("Docker build failed: ${e.message}")
                    }
                }
            }
        }

        stage ("Push Image to Docker Hub") {
            steps {
                container('docker') {
                    script {
                        def now = new Date()
                        img_tag = now.format("yyyyMMdd.HHmm", TimeZone.getTimeZone('UTC'))
                        echo "[PUSH] Pushing image with tag: ${img_tag}"
                        
                        withCredentials([usernamePassword(credentialsId: 'docker-hub', usernameVariable: 'DOCKER_USER', passwordVariable: 'DOCKER_PASS')]) {
                            sh "docker login -u \$DOCKER_USER -p \$DOCKER_PASS"
                            sh "docker tag ${dockerimagename} ${dockerimagename}:${img_tag}"
                            sh "docker tag ${dockerimagename} ${dockerimagename}:latest"
                            sh "docker push ${dockerimagename}:${img_tag}"
                            sh "docker push ${dockerimagename}:latest"
                        }
                        echo "[PUSH] Image pushed successfully: ${dockerimagename}:${img_tag}"
                }
            }
        }

        stage ("Deploying Nmap MCP on Cluster") {
            steps{
                container('kubectl') {
                    script {
                        echo "[DEPLOY] Updating Kubernetes deployment with image tag: ${img_tag}"
                        
                        // First, ensure deployment and service exist
                        def deploymentExists = sh(
                            script: 'kubectl get deployment nmap-mcp --ignore-not-found',
                            returnStdout: true
                        ).trim()
                        
                        if (!deploymentExists) {
                            echo "[DEPLOY] Deployment doesn't exist, creating it..."
                            sh 'kubectl apply -f kubeconfig/deployment.yaml'
                            sh 'kubectl apply -f kubeconfig/service.yaml'
                        }
                        
                        // Update the deployment with the new image tag
                        sh "kubectl set image deployment/nmap-mcp nmap-mcp=${dockerimagename}:${img_tag}"
                        
                        // Wait for rollout to complete
                        sh 'kubectl rollout status deployment/nmap-mcp --timeout=5m'
                        
                        // Verify the deployment
                        sh 'kubectl get deployment nmap-mcp'
                        sh 'kubectl get pods -l app=nmap-mcp'
                        
                        echo "[DEPLOY] Deployment completed successfully with image: ${dockerimagename}:${img_tag}"
                    }
                }
            }
        }
    }

    post {
        always {
            emailext to: "sumit.shrivastava65@gmail.com",
            from: "Jenkins (noreply.jenkins.sam@gmail.com)",
            subject: "Jenkins Build ${currentBuild.currentResult}: ${env.JOB_NAME}",
            body: "${currentBuild.currentResult}: Job ${env.JOB_NAME}\nMore Info can be found here: ${env.BUILD_URL}",
            mimeType: 'text/html',
            attachLog: true // Attach the build log to the email
        }

        success {
            script {
                sh "curl -H \"Title: ${currentBuild.currentResult} - ${env.JOB_NAME} #${currentBuild.number}\" -H \"Tags: green_circle\" -d \"${currentBuild.currentResult} for jenkins job ${env.JOB_NAME} for build number ${currentBuild.number}. More info at ${env.BUILD_URL}.\" -k https://ntfy.invadersam.cloud/sam_alerts"
            }
        }

        failure {
            script {
                sh "curl -H \"Title: ${currentBuild.currentResult} - ${env.JOB_NAME} #${currentBuild.number}\" -H \"Tags: red_circle\" -d \"${currentBuild.currentResult} for jenkins job ${env.JOB_NAME} for build number ${currentBuild.number}. More info at ${env.BUILD_URL}.\" -k https://ntfy.invadersam.cloud/sam_alerts"
            }
        }
    }
}
}
}