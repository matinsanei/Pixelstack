#!/bin/bash

# Quick prerequisites check
echo "🔍 Checking prerequisites..."
echo ""

# Check kubectl
if command -v kubectl &> /dev/null; then
    echo "✅ kubectl is installed ($(kubectl version --client --short 2>/dev/null || echo 'version unknown'))"
else
    echo "❌ kubectl is not installed"
    echo "   Install: https://kubernetes.io/docs/tasks/tools/"
fi

# Check Docker
if command -v docker &> /dev/null; then
    echo "✅ Docker is installed ($(docker --version))"
    if groups | grep -q docker; then
        echo "   ✅ User is in docker group"
    else
        echo "   ⚠️  User is not in docker group. Run: sudo usermod -aG docker $USER"
    fi
else
    echo "❌ Docker is not installed"
    echo "   Install: curl -fsSL https://get.docker.com | sh"
fi

# Check Minikube
if command -v minikube &> /dev/null; then
    echo "✅ Minikube is installed ($(minikube version --short 2>/dev/null || echo 'version unknown'))"
    if minikube status &> /dev/null; then
        echo "   ℹ️  Status: Running"
    else
        echo "   ℹ️  Status: Stopped"
    fi
else
    echo "❌ Minikube is not installed"
    echo "   Install with: make install-minikube"
fi

# Check Kind
if command -v kind &> /dev/null; then
    echo "✅ Kind is installed ($(kind --version 2>/dev/null || echo 'version unknown'))"
    CLUSTERS=$(kind get clusters 2>/dev/null | wc -l)
    if [ "$CLUSTERS" -gt 0 ]; then
        echo "   ℹ️  Existing clusters: $CLUSTERS"
    fi
else
    echo "⚠️  Kind is not installed (optional)"
    echo "   Install with: make install-kind"
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Recommendations
if ! command -v kubectl &> /dev/null || ! command -v docker &> /dev/null; then
    echo "❗ To get started, please install kubectl and Docker first"
    echo ""
    echo "Quick install on Ubuntu/Debian:"
    echo "  # Docker"
    echo "  curl -fsSL https://get.docker.com | sh"
    echo "  sudo usermod -aG docker \$USER"
    echo "  newgrp docker"
    echo ""
    echo "  # kubectl"
    echo "  curl -LO https://dl.k8s.io/release/\$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
    echo "  sudo install -o root -g root -m 0755 kubectl /usr/local/bin/kubectl"
    echo ""
elif ! command -v minikube &> /dev/null && ! command -v kind &> /dev/null; then
    echo "💡 Next step: Install Minikube or Kind"
    echo ""
    echo "Option 1 - Minikube (recommended):"
    echo "  cd k8s"
    echo "  make install-minikube"
    echo ""
    echo "Option 2 - Kind (faster):"
    echo "  cd k8s"
    echo "  make install-kind"
    echo ""
else
    echo "✨ Everything is ready! You can start now:"
    echo ""
    echo "  cd k8s"
    echo "  ./local-setup.sh    # Setup cluster"
    echo "  ./deploy.sh         # Deploy project"
    echo "  ./health-check.sh   # Check health"
    echo ""
    echo "Or using Makefile:"
    echo "  cd k8s"
    echo "  make local-setup"
    echo "  make deploy"
    echo "  make status"
    echo ""
fi

echo "📚 For complete guide: cat k8s/QUICKSTART.md"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
