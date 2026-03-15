# ==============================================================================
#  PixelStack - Strapi Enterprise Dockerfile (Final Floating Version)
# ==============================================================================

# Use the new syntax for advanced cache capabilities
# syntax=docker/dockerfile:1

FROM node:20-slim

# 1. Install system tools and PNPM
RUN --mount=type=cache,target=/var/cache/apt,sharing=locked \
    --mount=type=cache,target=/var/lib/apt,sharing=locked \
    apt-get update && apt-get install -y \
    libvips-dev \
    git \
    python3 \
    make \
    g++ \
    curl \
    && rm -rf /var/lib/apt/lists/* \
    && npm install -g pnpm

WORKDIR /opt/app

# 2. Copy project files
COPY package.json ./

ENV SHARP_IGNORE_GLOBAL_LIBVIPS=1
ENV NODE_ENV=development

# 3. Install dependencies with PNPM (much faster and more resilient to network interruptions)
# Configure higher timeout and disable strict-ssl for unstable network conditions
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm config set store-dir /root/.local/share/pnpm/store \
    && pnpm config set registry https://registry.npmjs.org/ \
    && pnpm config set network-timeout 300000 \
    && pnpm config set fetch-retries 5 \
    && pnpm config set strict-ssl false \
    && pnpm install --no-frozen-lockfile

# 5. Copy source code
COPY . .

ENV PATH /opt/app/node_modules/.bin:$PATH
EXPOSE 1337

# Copy and set executable permission for entrypoint
COPY docker-entrypoint.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

ENTRYPOINT ["docker-entrypoint.sh"]
