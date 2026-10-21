#!/usr/bin/env groovy

pipeline {
  agent any

  environment {
    NPM_TOKEN = credentials('npm-token')
    TIPTAP_PRO_TOKEN = credentials('tiptap-pro-token')
    NPM_PUBLIC_TOKEN = credentials('npm-public-token')
  }

  stages {
    stage("Initialization") {
      when {
        environment name: 'RENAME_BUILDS', value: 'true'
      }
      steps {
        script {
          def version = sh(returnStdout: true, script: 'cat backend/package.json | grep version | cut -d\'"\' -f4')
          buildName "${env.GIT_BRANCH.replace("origin/", "")}@${version}"
        }
      }
    }
    /*
    stage('Init') {
      steps {
        sh 'edifice init && true'
      }
    }*/
    stage('Build image') {
      steps {
        sh 'edifice image --archs=linux/amd64 --force'
      }
    }
    stage('Publish client') {
      steps {
        script {
          def localBranch = env.GIT_BRANCH.replace('origin/', '')
          def tagBranch = localBranch == 'main' ? 'latest' : localBranch
          def dryRun = env.DRY_RUN ?: 'false'
          def publishCmd = "docker compose run -e GIT_BRANCH=$GIT_BRANCH -e NPM_TOKEN=$NPM_PUBLIC_TOKEN -e PUBLISH_TAG=${tagBranch} -e DRY_RUN=${dryRun} --rm -u \"$USER_UID:$GROUP_GID\" node sh -c 'pnpm build:client-rest && pnpm publish:client-rest'"
          echo "Publish client with command: ${publishCmd}"
          sh publishCmd
        }
      }
    }
  }
}

