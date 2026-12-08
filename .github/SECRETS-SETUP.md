# CI/CD Secrets Setup

No credentials or signing keys are committed to this repository. Configure the following optional secrets in GitHub Repository Settings -> Secrets and variables -> Actions:

- `ANDROID_KEYSTORE_BASE64`: Base64-encoded release keystore (optional; unsigned/debug builds succeed without it)
- `ANDROID_KEYSTORE_PASSWORD` / `ANDROID_KEY_ALIAS` / `ANDROID_KEY_PASSWORD`: Release signing credentials
- `GITHUB_TOKEN`: Automatically provided by GitHub Actions for `ghcr.io` pushes
