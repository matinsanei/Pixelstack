#!/bin/sh

# Check STRAPI_PRODUCTION_MODE and run appropriate command
if [ "$STRAPI_PRODUCTION_MODE" = "production" ] || [ "$STRAPI_PRODUCTION_MODE" = "true" ]; then
  echo "🚀 Starting Strapi in PRODUCTION mode..."
  export NODE_ENV=production
  # Build the admin panel first
  pnpm run build
  # Start in production mode
  pnpm run start
else
  echo "🔧 Starting Strapi in DEVELOPMENT mode..."
  export NODE_ENV=development
  pnpm run develop
fi
