#!/bin/sh
set -e

echo "🔍 Checking for dependencies..."

# Always remove and reinstall to ensure fresh dependencies
if [ -d "node_modules" ]; then
    echo "🗑️  Removing old node_modules..."
    rm -rf node_modules
fi

echo "📦 Installing dependencies..."
npm install --include=dev

echo "🚀 Starting Vite dev server..."
exec npm run dev -- --host 0.0.0.0 --port 5173
