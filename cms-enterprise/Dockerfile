# استفاده از دبیان بجای آلپاین (سازگاری بهتر با نت ایران)
FROM node:18-slim

# نصب ملزومات با سرورهای دبیان (که معمولا باز هستند)
RUN apt-get update && apt-get install -y \
    libvips-dev \
    git \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /opt/app

# تنظیم دقیق تایم‌اوت برای مقابله با نوسان سرعت
RUN npm config set fetch-retry-maxtimeout 600000 \
    && npm config set fetch-retry-mintimeout 10000 \
    && npm config set fetch-retries 5 \
    && npm config set registry https://registry.npmmirror.com/

# کپی پکیج‌ها
COPY package.json ./
COPY config ./config

# این متغیر جلوی دانلود اضافی Sharp رو میگیره (حیاتی)
ENV SHARP_IGNORE_GLOBAL_LIBVIPS=1

# نصب بدون دردسر
RUN npm install 

COPY . .

ENV PATH /opt/app/node_modules/.bin:$PATH
RUN npm run build

EXPOSE 1337
CMD ["npm", "run", "develop"]