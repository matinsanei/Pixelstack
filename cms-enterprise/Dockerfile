# ==============================================================================
#  PixelStack - Strapi Enterprise Dockerfile (Final Floating Version)
# ==============================================================================

# استفاده از syntax جدید برای قابلیت‌های کش پیشرفته
# syntax=docker/dockerfile:1

FROM node:20-slim

# 1. نصب ابزارهای سیستم و PNPM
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

# 2. کپی فایل‌های پروژه
COPY package.json ./

ENV SHARP_IGNORE_GLOBAL_LIBVIPS=1
ENV NODE_ENV=development

# 3. نصب وابستگی‌ها با PNPM (بسیار سریع‌تر و مقاوم‌تر در برابر قطعی شبکه)
# تنظیمات timeout بالا و غیرفعال کردن strict-ssl برای شرایط شبکه ناپایدار
RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm config set store-dir /root/.local/share/pnpm/store \
    && pnpm config set registry https://registry.npmjs.org/ \
    && pnpm config set network-timeout 300000 \
    && pnpm config set fetch-retries 5 \
    && pnpm config set strict-ssl false \
    && pnpm install --no-frozen-lockfile

# 5. کپی سورس
COPY . .

ENV PATH /opt/app/node_modules/.bin:$PATH
EXPOSE 1337

# Copy and set executable permission for entrypoint
COPY docker-entrypoint.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

ENTRYPOINT ["docker-entrypoint.sh"]