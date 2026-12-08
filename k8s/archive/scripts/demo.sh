#!/bin/bash
# PixelStack Kubernetes - Demo Script
# نمایش سریع قابلیت‌های CLI

set -e

echo "════════════════════════════════════════════════════════"
echo "  PixelStack Kubernetes CLI - Enterprise Deployment"
echo "  Version: 2.0.0"
echo "════════════════════════════════════════════════════════"
echo ""

# رنگ‌ها
GREEN='\033[0;32m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
NC='\033[0m'

run_command() {
    echo -e "${CYAN}❯ $1${NC}"
    echo ""
    eval "$1"
    echo ""
    read -p "$(echo -e ${YELLOW}Press Enter to continue...${NC})" 
    echo ""
}

echo -e "${GREEN}این اسکریپت قابلیت‌های اصلی CLI را نمایش می‌دهد${NC}"
echo ""

# 1. بررسی پیش‌نیازها
echo "══════════════════════════════════════"
echo "1. بررسی پیش‌نیازها"
echo "══════════════════════════════════════"
run_command "./pixelstack-k8s.sh check"

# 2. مشاهده راهنما
echo "══════════════════════════════════════"
echo "2. راهنمای دستورات"
echo "══════════════════════════════════════"
run_command "./pixelstack-k8s.sh help"

# 3. بررسی ایمیج‌ها
echo "══════════════════════════════════════"
echo "3. بررسی تصاویر Docker"
echo "══════════════════════════════════════"
run_command "AUTO_BUILD_IMAGES=false ./pixelstack-k8s.sh validate"

# 4. ساخت تنظیمات development
echo "══════════════════════════════════════"
echo "4. ساخت فایل تنظیمات"
echo "══════════════════════════════════════"
run_command "./lib/config-manager.sh create development"

# 5. اعتبارسنجی تنظیمات
echo "══════════════════════════════════════"
echo "5. اعتبارسنجی تنظیمات"
echo "══════════════════════════════════════"
run_command "./lib/config-manager.sh validate development"

# 6. تست دیپلوی (Dry Run)
echo "══════════════════════════════════════"
echo "6. تست دیپلوی (بدون تغییر واقعی)"
echo "══════════════════════════════════════"
run_command "DRY_RUN=true ENVIRONMENT=development ./pixelstack-k8s.sh deploy"

echo ""
echo -e "${GREEN}════════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}  Demo تکمیل شد!${NC}"
echo -e "${GREEN}════════════════════════════════════════════════════════${NC}"
echo ""
echo "برای دیپلوی واقعی:"
echo "  ./pixelstack-k8s.sh deploy"
echo ""
echo "مستندات کامل:"
echo "  cat PIXELSTACK-CLI-GUIDE.md"
echo ""
