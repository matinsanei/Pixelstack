#!/bin/sh

# Build is done during Docker build (multi-stage).
# This entrypoint only starts the appropriate mode.

if [ "$STRAPI_PRODUCTION_MODE" = "production" ] || [ "$STRAPI_PRODUCTION_MODE" = "true" ]; then
  echo "🚀 Starting Strapi in PRODUCTION mode..."
  exec pnpm run start
else
  echo "🔧 Starting Strapi in DEVELOPMENT mode..."
  export NODE_ENV=development
  exec pnpm run develop
fi
