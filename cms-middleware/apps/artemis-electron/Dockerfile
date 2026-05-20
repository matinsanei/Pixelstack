############################################
# Stage 1: Builder
############################################
FROM node:20-alpine AS builder

WORKDIR /app

# --- Fix Electron Install Inside Docker ---
# Prevent Electron from downloading binaries during installation
ENV ELECTRON_SKIP_BINARY_DOWNLOAD=1

# --- Improve Alpine Mirror for Iran (ArvanCloud) ---
RUN ALPINE_VERSION=$(cat /etc/alpine-release | cut -d'.' -f1-2) && \
    echo "# Default repositories disabled" > /etc/apk/repositories && \
    echo "# https://dl-cdn.alpinelinux.org/alpine/v${ALPINE_VERSION}/main" >> /etc/apk/repositories && \
    echo "# https://dl-cdn.alpinelinux.org/alpine/v${ALPINE_VERSION}/community" >> /etc/apk/repositories && \
    echo "https://mirror.arvancloud.ir/alpine/v${ALPINE_VERSION}/main" >> /etc/apk/repositories && \
    echo "https://mirror.arvancloud.ir/alpine/v${ALPINE_VERSION}/community" >> /etc/apk/repositories && \
    apk update || ( \
      echo 'Mirror failed → fallback to 3.15' && \
      echo "https://mirror.arvancloud.ir/alpine/v3.15/main" > /etc/apk/repositories && \
      echo "https://mirror.arvancloud.ir/alpine/v3.15/community" >> /etc/apk/repositories && \
      apk update \
    )

# Install git (required by electron-builder dependencies)
RUN apk add --no-cache git

# Install PNPM
RUN npm install -g pnpm@9
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN pnpm config set store-dir /pnpm/store

# Workspace root files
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
RUN pnpm build



############################################
# Stage 2: Runner (Nginx)
############################################
FROM nginx:alpine

# --- Improve Alpine Mirror Again (ArvanCloud) ---
RUN ALPINE_VERSION=$(cat /etc/alpine-release | cut -d'.' -f1-2) && \
    echo "# Default repositories disabled" > /etc/apk/repositories && \
    echo "https://mirror.arvancloud.ir/alpine/v${ALPINE_VERSION}/main" >> /etc/apk/repositories && \
    echo "https://mirror.arvancloud.ir/alpine/v${ALPINE_VERSION}/community" >> /etc/apk/repositories && \
    apk update || ( \
      echo 'Mirror failed → fallback to 3.15' && \
      echo "https://mirror.arvancloud.ir/alpine/v3.15/main" > /etc/apk/repositories && \
      echo "https://mirror.arvancloud.ir/alpine/v3.15/community" >> /etc/apk/repositories && \
      apk update \
    )

# Clear default nginx assets
RUN rm -rf /usr/share/nginx/html/*

# Copy built frontend
COPY --from=builder /app/apps/artemis-electron/dist /usr/share/nginx/html

# Custom nginx config
COPY apps/artemis-electron/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]