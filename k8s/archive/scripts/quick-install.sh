#!/bin/bash
# Automatic installation of kubectl and Minikube

set -e

echo "🚀 Auto-installing kubectl and Minikube"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Install kubectl
echo "📦 Installing kubectl..."
if command -v kubectl &> /dev/null; then
    echo "✅ kubectl is already installed"
else
    curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
    chmod +x kubectl
    sudo mv kubectl /usr/local/bin/
    echo "✅ kubectl installed successfully"
fi

# Install Minikube
echo ""
echo "📦 Installing Minikube..."
if command -v minikube &> /dev/null; then
    echo "✅ Minikube is already installed"
else
    curl -LO https://storage.googleapis.com/minikube/releases/latest/minikube-linux-amd64
    chmod +x minikube-linux-amd64
    sudo mv minikube-linux-amd64 /usr/local/bin/minikube
    echo "✅ Minikube installed successfully"
fi

echo ""
echo "✨ Installation complete!"
echo ""
echo "Next steps:"
echo "  1️⃣  Setup cluster: ./local-setup.sh"
echo "  2️⃣  Deploy project: ./deploy.sh"
echo "  3️⃣  Check status: ./health-check.sh"
echo ""
