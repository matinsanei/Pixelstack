#!/bin/bash

set -e

echo ""
echo "════════════════════════════════════════════════════"
echo "   🚀 PixelStack CI/CD Setup Wizard"
echo "════════════════════════════════════════════════════"
echo ""

# Check if SSH key exists
if [ ! -f ~/.ssh/id_rsa ]; then
    echo "🔑 No SSH key found. Creating new SSH key pair..."
    ssh-keygen -t rsa -b 4096 -C "github-actions@pixelstack" -f ~/.ssh/id_rsa -N ""
    echo "✅ SSH key created!"
else
    echo "✅ SSH key already exists"
fi

echo ""
echo "════════════════════════════════════════════════════"
echo "   📋 GitHub Secrets Configuration"
echo "════════════════════════════════════════════════════"
echo ""
echo "Copy the following values to GitHub Secrets:"
echo "(Settings → Secrets and variables → Actions → New repository secret)"
echo ""

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Secret Name: SSH_PRIVATE_KEY"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
cat ~/.ssh/id_rsa
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Secret Name: SSH_USER"
echo "Value: $USER"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Add public key to authorized_keys
echo "🔐 Adding public key to authorized_keys..."
mkdir -p ~/.ssh
chmod 700 ~/.ssh
touch ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys

if ! grep -q "$(cat ~/.ssh/id_rsa.pub)" ~/.ssh/authorized_keys 2>/dev/null; then
    cat ~/.ssh/id_rsa.pub >> ~/.ssh/authorized_keys
    echo "✅ Public key added to authorized_keys"
else
    echo "ℹ️  Public key already in authorized_keys"
fi

# Test SSH connection
echo ""
echo "🧪 Testing SSH connection..."
if ssh -o StrictHostKeyChecking=no $USER@localhost "echo '✅ SSH connection successful!'"; then
    echo "✅ SSH setup completed successfully!"
else
    echo "⚠️  SSH test failed. Please check your configuration."
fi

echo ""
echo "════════════════════════════════════════════════════"
echo "   📝 Next Steps"
echo "════════════════════════════════════════════════════"
echo ""
echo "1. Go to: https://github.com/$(git config remote.origin.url | sed 's/.*github.com[:/]\(.*\)\.git/\1/')/settings/secrets/actions"
echo ""
echo "2. Add these secrets:"
echo "   • SSH_PRIVATE_KEY (shown above)"
echo "   • SSH_USER = $USER"
echo "   • SSH_KNOWN_HOSTS (verified host key; run \`ssh-keyscan -H <SERVER_HOST>\` and verify its fingerprints against \`for k in /etc/ssh/ssh_host_*.pub; do ssh-keygen -lf \"\$k\"; done\` on the server)"
echo ""
echo "3. (Optional) Add Slack webhook:"
echo "   • SLACK_WEBHOOK = your_webhook_url"
echo ""
echo "4. Push your code:"
echo "   git add .github/"
echo "   git commit -m '🚀 Add CI/CD pipeline'"
echo "   git push origin Reddy-Production"
echo ""
echo "5. Watch the magic happen at:"
echo "   https://github.com/$(git config remote.origin.url | sed 's/.*github.com[:/]\(.*\)\.git/\1/')/actions"
echo ""
echo "════════════════════════════════════════════════════"
echo "   🎉 Setup Complete!"
echo "════════════════════════════════════════════════════"
echo ""
