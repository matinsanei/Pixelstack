#!/bin/bash
# اسکریپت تولید رمزهای عبور امن برای Kubernetes

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${GREEN}تولید رمزهای عبور امن...${NC}"
echo ""

# تابع تولید رمز عبور تصادفی
generate_password() {
    openssl rand -base64 32 | tr -d "=+/" | cut -c1-25
}

# تولید رمزها
POSTGRES_PASSWORD=$(generate_password)
POSTGRES_REPL_PASSWORD=$(generate_password)
REDIS_PASSWORD=$(generate_password)
MINIO_ROOT_PASSWORD=$(generate_password)
CLICKHOUSE_PASSWORD=$(generate_password)
JAEGER_PASSWORD=$(generate_password)
STRAPI_APP_KEY1=$(generate_password)
STRAPI_APP_KEY2=$(generate_password)
STRAPI_API_TOKEN_SALT=$(generate_password)
STRAPI_ADMIN_JWT=$(generate_password)
STRAPI_TRANSFER_SALT=$(generate_password)
STRAPI_JWT=$(generate_password)
SALEOR_SECRET=$(generate_password)$(generate_password)

echo "رمزهای عبور تولید شده:"
echo ""
echo -e "${YELLOW}PostgreSQL:${NC}"
echo "  POSTGRES_PASSWORD: $POSTGRES_PASSWORD"
echo "  POSTGRES_REPL_PASSWORD: $POSTGRES_REPL_PASSWORD"
echo ""
echo -e "${YELLOW}Redis:${NC}"
echo "  REDIS_PASSWORD: $REDIS_PASSWORD"
echo ""
echo -e "${YELLOW}MinIO:${NC}"
echo "  MINIO_ROOT_PASSWORD: $MINIO_ROOT_PASSWORD"
echo ""
echo -e "${YELLOW}ClickHouse:${NC}"
echo "  CLICKHOUSE_PASSWORD: $CLICKHOUSE_PASSWORD"
echo ""
echo -e "${YELLOW}Jaeger:${NC}"
echo "  JAEGER_ADMIN_PASSWORD: $JAEGER_PASSWORD"
echo ""
echo -e "${YELLOW}Strapi:${NC}"
echo "  STRAPI_APP_KEYS: $STRAPI_APP_KEY1,$STRAPI_APP_KEY2"
echo "  STRAPI_API_TOKEN_SALT: $STRAPI_API_TOKEN_SALT"
echo "  STRAPI_ADMIN_JWT_SECRET: $STRAPI_ADMIN_JWT"
echo "  STRAPI_TRANSFER_TOKEN_SALT: $STRAPI_TRANSFER_SALT"
echo "  STRAPI_JWT_SECRET: $STRAPI_JWT"
echo ""
echo -e "${YELLOW}Saleor:${NC}"
echo "  SALEOR_SECRET_KEY: $SALEOR_SECRET"
echo ""

# ذخیره در فایل
OUTPUT_FILE="k8s/.env.generated"
cat > "$OUTPUT_FILE" << EOF
# رمزهای عبور تولید شده در $(date)
# NEVER COMMIT THIS FILE TO GIT!

POSTGRES_PASSWORD=$POSTGRES_PASSWORD
POSTGRES_REPL_PASSWORD=$POSTGRES_REPL_PASSWORD
REDIS_PASSWORD=$REDIS_PASSWORD
MINIO_ROOT_PASSWORD=$MINIO_ROOT_PASSWORD
CLICKHOUSE_PASSWORD=$CLICKHOUSE_PASSWORD
JAEGER_ADMIN_PASSWORD=$JAEGER_PASSWORD
STRAPI_APP_KEYS="$STRAPI_APP_KEY1,$STRAPI_APP_KEY2"
STRAPI_API_TOKEN_SALT=$STRAPI_API_TOKEN_SALT
STRAPI_ADMIN_JWT_SECRET=$STRAPI_ADMIN_JWT
STRAPI_TRANSFER_TOKEN_SALT=$STRAPI_TRANSFER_SALT
STRAPI_JWT_SECRET=$STRAPI_JWT
SALEOR_SECRET_KEY=$SALEOR_SECRET
EOF

echo -e "${GREEN}✓ رمزها در فایل $OUTPUT_FILE ذخیره شدند${NC}"
echo -e "${RED}⚠ هرگز این فایل را در Git commit نکنید!${NC}"
echo ""
echo "برای ایجاد Secret در Kubernetes:"
echo -e "${YELLOW}kubectl create secret generic pixelstack-secrets --from-env-file=$OUTPUT_FILE -n pixelstack${NC}"
