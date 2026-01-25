def dockerImage

pipeline {
    environment {
        dockerimagename = "invad3rsam/nmap-mcp"
        dockerImage = ""
        registryCredential = 'docker-hub'
        recepientEmail = "sumit.shrivastava65@gmail.com"
        img_tag = ""
    }
    agent any

    stages {
        stage('Checkout Source'){
            steps {
                checkout scm
                // checkout scm: [$class: 'GitSCM', 
                // branches: [[name: '*/development']], 
                // userRemoteConfigs: [[credentialsId: 'github-fa-token', 
                // url: 'https://github.com/c0d3sh3lf/nmap-mcp']]]
            }
        }

        stage ('Build Docker Image') {
            steps {
                // script {
                //     echo "[BUILD] Building image: ${env.dockerimagename}"
                //     dockerImage = docker.build("${env.dockerimagename}")
                // }
                script {
                    echo "[BUILD] Building image: ${env.dockerimagename}"
                    dockerImage = docker.build dockerimagename
                    // def shortSha = sh(script: "git rev-parse --short HEAD", returnStdout: true).trim()
                    // def tag = "${env.BRANCH_NAME}-${env.BUILD_NUMBER}-${shortSha}".replaceAll('[^a-zA-Z0-9_.-]', '-')
                    // def IMAGE_NAME = env.dockerimagename
                    // sh """
                    //     docker version
                    //     docker build -t ${IMAGE_NAME}:${tag} .
                    //     docker tag ${IMAGE_NAME}:${tag} ${IMAGE_NAME}:latest
                    // """
                    // echo "[BUILD] Image Built: ${IMAGE_NAME}:${tag} ${IMAGE_NAME}:latest"
                }
            }
        }

        stage ("Push Image to Docker Hub") {
            steps {
                script {
                    def now = new Date()
                    img_tag = now.format("yyMMdd.HHmm", TimeZone.getTimeZone('UTC'))
                    docker.withRegistry( 'https://registry.hub.docker.com', registryCredential ) {
                        dockerImage.push("${img_tag}")
                        dockerImage.push("latest")
                    }
                    // def now = new Date()
                    // img_tag = now.format("yyyyMMdd.HHmm", TimeZone.getTimeZone('UTC'))
                    // echo "[PUSH] Pushing image with tag: ${img_tag}"
                    
                    // docker.withRegistry('', 'docker-hub') {
                    //     dockerImage.push("${img_tag}")
                    //     dockerImage.push("latest")
                    // }
                    // echo "[PUSH] Image pushed successfully: ${env.dockerimagename}:${img_tag}"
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
