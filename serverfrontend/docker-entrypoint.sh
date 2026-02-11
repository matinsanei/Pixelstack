#!/bin/sh
set -e

echo "🔍 Checking and syncing dependencies..."

# Run npm install to ensure package-lock.json is respected and missing pkgs are installed
# This is fast if everything is already installed.
npm install --include=dev --no-audit --no-fund

echo "🚀 Starting Vite dev server..."
exec npm run dev -- --host 0.0.0.0 --port 5173
