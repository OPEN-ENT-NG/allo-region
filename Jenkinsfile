#!/usr/bin/env groovy

pipeline {
  agent any

  environment {
    NPM_TOKEN = credentials('npm-token')
    TIPTAP_PRO_TOKEN = credentials('tiptap-pro-token')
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
    // Fetches the CLI from its Docker image at each build instead of using the edifice binary
    // installed on the Jenkins host, which is not kept up to date. EDIFICE_CLI_VERSION picks a
    // version (latest when unset or empty).
    stage('Fetch CLI') {
      steps {
        sh '''cli_container=$(docker create --pull always opendigitaleducation/edifice-cli:${EDIFICE_CLI_VERSION:-latest})
          trap 'docker rm -v "$cli_container" > /dev/null' EXIT
          docker cp "$cli_container:/root/edifice" ./edifice
          chmod +x edifice
          ./edifice version'''
      }
    }
    stage('Build image') {
      steps {
        sh './edifice image --archs=linux/amd64 --force'
      }
    }
    // Builds and versions what Publish Nexus publishes, as the former npmjs publish script did,
    // minus npm publish: edifice-update-rn-version writes the version (skipped on main) and
    // package.json.rn goes into dist/react-native.
    stage('Prepare client') {
      steps {
        script {
          def prepareCmd = "docker compose run -e GIT_BRANCH=$GIT_BRANCH --rm -u \"$USER_UID:$GROUP_GID\" node sh -c 'pnpm build:client-rest && pnpm --filter *-client-rest run sync:rn-version && cp client/rest/package.json.rn client/rest/dist/react-native/package.json'"
          echo "Prepare client with command: ${prepareCmd}"
          sh prepareCmd
        }
      }
    }
    // Publishes on Nexus the two client folders prepared above, as they are: same versions,
    // dist-tag from the branch (latest on main), no rebuild.
    stage('Publish Nexus') {
      steps {
        withCredentials([usernamePassword(credentialsId: 'nexus-npm-publish', usernameVariable: 'NEXUS_NPM_USR', passwordVariable: 'NEXUS_NPM_PSW')]) {
          configFileProvider([configFile(fileId: '.npmrc-infra-front-nexus', variable: 'NPMRC')]) {
            script {
              def localBranch = env.GIT_BRANCH.replace('origin/', '')
              def tagBranch = localBranch == 'main' ? 'latest' : localBranch
              def dryRun = env.DRY_RUN ?: 'false'
              try {
                // Project .npmrc files win over --userconfig and carry the npmjs auth:
                // replace them for this stage only, then restore them
                sh 'cp "$NPMRC" client/rest/.npmrc && cp "$NPMRC" client/rest/dist/react-native/.npmrc'
                // Nexus uses basic auth: NPM_TOKEN carries base64(user:password) for _auth;
                // set +x keeps it out of the log (Jenkins only masks the raw password):
                // never trace this step nor publish:nexus (no set -x, no echo of NPM_TOKEN).
                // -e NPM_TOKEN without a value: passed from the environment, never on the command line
                sh """set +x; export NPM_TOKEN=\$(printf "%s:%s" "\$NEXUS_NPM_USR" "\$NEXUS_NPM_PSW" | base64 | tr -d "\\n")
                  docker compose run -e NPM_TOKEN -e PUBLISH_TAG=${tagBranch} -e DRY_RUN=${dryRun} --rm -u "\$USER_UID:\$GROUP_GID" node sh -c 'pnpm publish:nexus'"""
              } finally {
                sh 'git checkout -- client/rest/.npmrc && if [ -d client/rest/dist/react-native ]; then cp client/rest/.npmrc client/rest/dist/react-native/.npmrc; fi'
              }
            }
          }
        }
      }
    }
  }
}

