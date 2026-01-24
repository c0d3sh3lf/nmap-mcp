pipeline {
    environment {
        dockerimagename = "invad3rsam/nmap-mcp"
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

        stage ('Build Docker Image') {
            steps {
                container('docker') {
                    script {
                        echo "[BUILD] Starting Docker build for ${dockerimagename}..."
                        sh "docker build -t ${dockerimagename} ."
                        echo "[BUILD] Docker image built successfully: ${dockerimagename}"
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
        }

        stage ("Deploying Nmap MCP on Cluster") {
            steps{
                script {
                    sh 'kubectl apply -f kubeconfig/deployment.yaml'
                    sh 'kubectl apply -f kubeconfig/service.yaml'
                }
            }
        }
    }

    post {
        always {
            emailext to: "sumit.shrivastava65@gmail.com",
            from: "Jenkins (noreply.jenkins.sam@gmail.com)",
            subject: "Jenkins Build ${currentBuild.currentResult}: ${env.JOB_NAME}",
            body: "${currentBuild.currentResult}: Job ${env.JOB_NAME}\\nMore Info can be found here: ${env.BUILD_URL}",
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
