#!/bin/sh
set -e

# Runtime directories are pre-created in the image with correct ownership (node:node).
# Named volumes inherit that ownership on first mount, so no chown is needed here.

if [ "$STRAPI_PRODUCTION_MODE" = "production" ] || [ "$STRAPI_PRODUCTION_MODE" = "true" ]; then
  echo "🚀 Starting Strapi in PRODUCTION mode..."
  exec pnpm run start
else
  echo "🔧 Starting Strapi in DEVELOPMENT mode..."
  export NODE_ENV=development
  exec pnpm run develop
fi
