#!/bin/bash

# Script to clear all caches and rebuild the Next.js application
# Use this when you suspect cache issues

echo "🧹 Starting cache clearing process..."

# Step 1: Clear Next.js cache
echo "📦 Clearing Next.js cache..."
rm -rf .next
echo "✅ Next.js cache cleared"

# Step 2: Clear node_modules/.cache
echo "📦 Clearing node_modules cache..."
rm -rf node_modules/.cache
echo "✅ node_modules cache cleared"

# Step 3: Clear pnpm cache (if using pnpm)
if command -v pnpm &> /dev/null; then
    echo "📦 Clearing pnpm cache..."
    pnpm store prune
    echo "✅ pnpm cache cleared"
fi

# Step 4: Clear Docker builder cache
if command -v docker &> /dev/null; then
    echo "🐳 Clearing Docker builder cache..."
    docker builder prune -f
    echo "✅ Docker builder cache cleared"
fi

echo ""
echo "✨ All caches cleared successfully!"
echo ""
echo "Next steps:"
echo "1. Rebuild: docker compose build web-frontend"
echo "2. Restart: docker compose up -d web-frontend"
echo "3. Clear browser cache: Ctrl+Shift+Delete or Ctrl+Shift+R"
echo ""
