# ==============================================================================
#  IgniteStack - Strapi Enterprise Dockerfile (Final Floating Version)
# ==============================================================================

FROM node:18-slim

# 1. نصب ابزارهای سیستم
RUN apt-get update && apt-get install -y \
    libvips-dev \
    git \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /opt/app

# 2. تنظیمات شبکه
RUN npm config set fetch-retry-maxtimeout 60000 \
    && npm config set fetch-retry-mintimeout 10000 \
    && npm config set fetch-retries 3 \
    && npm config set registry https://registry.npmjs.org/

# 3. فقط پکیج.جیسون
COPY package.json ./

ENV SHARP_IGNORE_GLOBAL_LIBVIPS=1
ENV NODE_ENV=development

# 4. نصب (NPM خودش بهترین نسخه 5 رو پیدا میکنه)
RUN npm install --no-audit --fund

# 5. بیلد نهایی
COPY . .
RUN npm run build

ENV PATH /opt/app/node_modules/.bin:$PATH
EXPOSE 1337

CMD ["npm", "run", "develop"]