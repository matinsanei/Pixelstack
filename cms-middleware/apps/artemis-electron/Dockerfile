############################################
# Stage 1: Builder
############################################
FROM node:20-alpine AS builder
ARG APK_MIRROR=https://dl-cdn.alpinelinux.org

WORKDIR /app

# --- Fix Electron Install Inside Docker ---
# Prevent Electron from downloading binaries during installation
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1

# 🔥 حذف کامل ArvanCloud و تنظیم Nexus registry برای npm و pnpm
ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org/
ENV NPM_CONFIG_REGISTRY=${NPM_CONFIG_REGISTRY}

# Install git (required by electron-builder dependencies)
RUN sed -i "s|https://dl-cdn.alpinelinux.org|${APK_MIRROR}|g" /etc/apk/repositories && apk add --no-cache git

# Install PNPM
RUN npm install -g pnpm@9
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN pnpm config set store-dir /pnpm/store

# 🔥 اجباری کردن registry در pnpm (تأیید اضافی)
RUN pnpm config set registry $NPM_CONFIG_REGISTRY

# Workspace files
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json tsconfig.json ./

# Copy monorepo packages
COPY packages ./packages

# Copy Electron app source
COPY apps/artemis-electron ./apps/artemis-electron

# Install Dependencies (with Cache, no frozen lockfile to avoid config mismatch)
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --no-frozen-lockfile --filter artemis...

# Build Electron Frontend (SPA for Nginx)
WORKDIR /app/apps/artemis-electron
ARG VITE_CUSTOM_API_URL=https://api.pixelstack.cloud
RUN pnpm build



############################################
# Stage 2: Runner (Nginx)
############################################
FROM nginx:alpine

# 🔥 حذف کامل ArvanCloud (استفاده از آینه پیش‌فرض alpine)
# نیازی به دستکاری apk repositories نیست.

# Clear default nginx assets
RUN rm -rf /usr/share/nginx/html/*

# Copy built frontend
COPY --from=builder /app/apps/artemis-electron/dist /usr/share/nginx/html

# Custom nginx config
COPY apps/artemis-electron/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]