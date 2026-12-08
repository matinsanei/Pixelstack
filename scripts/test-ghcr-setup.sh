#!/bin/bash

# ════════════════════════════════════════════════════════════
# 🧪 GitHub Container Registry Test Script
# ════════════════════════════════════════════════════════════

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

echo -e "${CYAN}"
echo "════════════════════════════════════════════════════════════"
echo "   🧪 GitHub Container Registry Test"
echo "════════════════════════════════════════════════════════════"
echo -e "${NC}"
echo ""

# Test counters
passed=0
failed=0
warnings=0

# Function to test step
test_step() {
    local name=$1
    local description=$2
    
    echo -e "${BLUE}🔍 Testing: $name${NC}"
    echo -e "   $description"
}

# Function to pass
pass() {
    echo -e "${GREEN}   ✅ PASS${NC}"
    ((passed++))
    echo ""
}

# Function to fail
fail() {
    local message=$1
    echo -e "${RED}   ❌ FAIL: $message${NC}"
    ((failed++))
    echo ""
}

# Function to warn
warn() {
    local message=$1
    echo -e "${YELLOW}   ⚠️  WARNING: $message${NC}"
    ((warnings++))
    echo ""
}

# ═══════════════════════════════════════════════════════════
# Tests
# ═══════════════════════════════════════════════════════════

# Test 1: Git configuration
test_step "Git Configuration" "Checking repository setup"
if git config --get remote.origin.url > /dev/null 2>&1; then
    REPO_URL=$(git config --get remote.origin.url)
    GITHUB_OWNER=$(echo "$REPO_URL" | sed 's/.*github.com[:/]\([^/]*\).*/\1/')
    echo -e "   Repository: ${CYAN}$REPO_URL${NC}"
    echo -e "   Owner: ${CYAN}$GITHUB_OWNER${NC}"
    pass
else
    fail "No git remote configured"
fi

# Test 2: Personal Access Token
test_step "Personal Access Token" "Checking CR_PAT environment variable"
if [ -n "$CR_PAT" ]; then
    TOKEN_LENGTH=${#CR_PAT}
    echo -e "   Token length: ${CYAN}$TOKEN_LENGTH characters${NC}"
    if [ $TOKEN_LENGTH -ge 40 ]; then
        pass
    else
        fail "Token seems invalid (too short)"
    fi
else
    fail "CR_PAT environment variable not set"
    echo -e "   ${YELLOW}Set it with: export CR_PAT=your_token${NC}"
fi

# Test 3: Docker
test_step "Docker" "Checking Docker installation"
if command -v docker > /dev/null 2>&1; then
    DOCKER_VERSION=$(docker --version | cut -d ' ' -f3 | tr -d ',')
    echo -e "   Version: ${CYAN}$DOCKER_VERSION${NC}"
    pass
else
    fail "Docker not found"
fi

# Test 4: Docker Login
test_step "Docker Authentication" "Checking GHCR login status"
# Get the authenticated GitHub user
if command -v gh > /dev/null 2>&1 && gh auth status > /dev/null 2>&1; then
    GITHUB_USER=$(gh api user --jq .login 2>/dev/null || echo "$GITHUB_OWNER")
else
    GITHUB_USER="$GITHUB_OWNER"
fi
if echo "$CR_PAT" | docker login ghcr.io -u "$GITHUB_USER" --password-stdin > /dev/null 2>&1; then
    pass
else
    fail "Not authenticated with ghcr.io"
    echo -e "   ${YELLOW}Run: echo \$CR_PAT | docker login ghcr.io -u $GITHUB_USER --password-stdin${NC}"
fi

# Test 5: GitHub CLI (optional)
test_step "GitHub CLI" "Checking gh installation (optional)"
if command -v gh > /dev/null 2>&1; then
    GH_VERSION=$(gh --version | head -n1 | cut -d ' ' -f3)
    echo -e "   Version: ${CYAN}$GH_VERSION${NC}"
    
    if gh auth status > /dev/null 2>&1; then
        pass
    else
        warn "GitHub CLI installed but not authenticated"
    fi
else
    warn "GitHub CLI not installed (optional)"
fi

# Test 6: Kubectl (optional for K8s)
test_step "Kubernetes CLI" "Checking kubectl (optional)"
if command -v kubectl > /dev/null 2>&1; then
    KUBECTL_VERSION=$(kubectl version --client --short 2>/dev/null | cut -d ' ' -f3)
    echo -e "   Version: ${CYAN}$KUBECTL_VERSION${NC}"
    
    if kubectl cluster-info > /dev/null 2>&1; then
        pass
    else
        warn "kubectl installed but no cluster connected"
    fi
else
    warn "kubectl not installed (needed for Kubernetes deployment)"
fi

# Test 7: Check if GitHub Actions workflow exists
test_step "GitHub Actions Workflow" "Checking workflow file"
WORKFLOW_FILE=".github/workflows/build-push-ghcr.yml"
if [ -f "$WORKFLOW_FILE" ]; then
    echo -e "   File: ${CYAN}$WORKFLOW_FILE${NC}"
    pass
else
    fail "Workflow file not found"
fi

# Test 8: Check scripts
test_step "Helper Scripts" "Checking script files"
SCRIPTS=(
    "scripts/ghcr-pull.sh"
    "scripts/update-k8s-ghcr.sh"
)

all_scripts_ok=true
for script in "${SCRIPTS[@]}"; do
    if [ -f "$script" ] && [ -x "$script" ]; then
        echo -e "   ${GREEN}✓${NC} $script"
    else
        echo -e "   ${RED}✗${NC} $script (not found or not executable)"
        all_scripts_ok=false
    fi
done

if [ "$all_scripts_ok" = true ]; then
    pass
else
    fail "Some scripts are missing or not executable"
fi

# Test 9: Test package pull (if authenticated)
if [ $failed -eq 0 ]; then
    test_step "Package Pull Test" "Trying to pull a test image"
    
    # Try to pull a small alpine image to test registry access
    if docker pull ghcr.io/alpine/alpine:latest > /dev/null 2>&1; then
        pass
        docker rmi ghcr.io/alpine/alpine:latest > /dev/null 2>&1
    else
        warn "Could not pull test image (your packages might not be published yet)"
    fi
fi

# ═══════════════════════════════════════════════════════════
# Summary
# ═══════════════════════════════════════════════════════════

echo ""
echo "════════════════════════════════════════════════════════════"
echo -e "${CYAN}   📊 Test Summary${NC}"
echo "════════════════════════════════════════════════════════════"
echo ""
echo -e "${GREEN}✅ Passed:   $passed${NC}"
echo -e "${RED}❌ Failed:   $failed${NC}"
echo -e "${YELLOW}⚠️  Warnings: $warnings${NC}"
echo ""

if [ $failed -eq 0 ]; then
    echo -e "${GREEN}"
    echo "🎉 All critical tests passed!"
    echo ""
    echo "You are ready to:"
    echo "  1. Push code to trigger GitHub Actions"
    echo "  2. Use ./scripts/ghcr-pull.sh to pull images"
    echo "  3. Deploy to Kubernetes with updated manifests"
    echo -e "${NC}"
    exit 0
else
    echo -e "${RED}"
    echo "❌ Some tests failed!"
    echo ""
    echo "Please fix the issues above before proceeding."
    echo "Check the setup guide: .github/GHCR-SETUP.md"
    echo -e "${NC}"
    exit 1
fi
