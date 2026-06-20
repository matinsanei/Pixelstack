#!/bin/sh

# Check STRAPI_PRODUCTION_MODE and run appropriate command
if [ "$STRAPI_PRODUCTION_MODE" = "production" ] || [ "$STRAPI_PRODUCTION_MODE" = "true" ]; then
  echo "🚀 Starting Strapi in PRODUCTION mode..."
  export NODE_ENV=production
  # Build admin panel with enough heap for Vite
  export NODE_OPTIONS="--max-old-space-size=1536"
  if pnpm run build; then
    echo "✅ Build successful, starting production server..."
    exec pnpm run start
  else
    echo "❌ Build failed. Falling back to development mode..."
    export NODE_ENV=development
    exec pnpm run develop
  fi
else
  echo "🔧 Starting Strapi in DEVELOPMENT mode..."
  export NODE_ENV=development
  exec pnpm run develop
fi
