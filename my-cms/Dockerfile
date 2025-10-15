# ===================================================================
# Dockerfile for Strapi (my-cms) - FINAL Production Version
# ===================================================================

# --- STAGE 1: Build Stage ---
FROM node:18-alpine AS build

# Update package index and install build dependencies with retry
RUN apk update && \
    apk add --no-cache python3 make g++ || \
    (sleep 5 && apk update && apk add --no-cache python3 make g++) 

# Declare build-time arguments that will be passed from docker-compose
ARG URL
ARG ADMIN_URL
ARG STRAPI_ADMIN_BACKEND_URL
ARG SERVE_ADMIN
ARG APP_KEYS

# Set environment variables FOR THIS STAGE from the build arguments
ENV NODE_ENV=production
ENV URL=$URL
ENV ADMIN_URL=$ADMIN_URL
ENV STRAPI_ADMIN_BACKEND_URL=$STRAPI_ADMIN_BACKEND_URL
ENV SERVE_ADMIN=$SERVE_ADMIN
ENV APP_KEYS=$APP_KEYS

WORKDIR /opt/app

# Copy package files
COPY my-cms/package.json ./package.json
COPY my-cms/package-lock.json* ./package-lock.json

# Install all dependencies for building
RUN npm install

# Copy the rest of the Strapi source code
COPY ./my-cms ./

# Build the admin panel for production
RUN npm run build

# حذف node_modules dev و فقط نگه داشتن production
RUN npm prune --production

# --- STAGE 2: Production Stage ---
FROM node:18-alpine

WORKDIR /opt/app

# فقط node_modules production را کپی کن
COPY --from=build /opt/app/node_modules ./node_modules
COPY --from=build /opt/app/package.json ./package.json
COPY --from=build /opt/app/package-lock.json* ./package-lock.json
COPY --from=build /opt/app ./

CMD ["npm", "run", "start"]