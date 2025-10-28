#!/bin/sh
set -e

echo "🔍 Checking for dependencies..."

# Check if vite binary exists
if [ ! -f "node_modules/.bin/vite" ]; then
    echo "📦 Installing dependencies (vite not found)..."
    npm install
else
    echo "✅ Dependencies already installed"
fi

echo "🚀 Starting Vite dev server..."
exec npm run dev -- --host 0.0.0.0 --port 5173
