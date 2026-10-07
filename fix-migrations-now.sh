#!/bin/bash
set -e

echo "=== فیکس سریع migration ها در سرور ==="
echo "تاریخ: $(date)"
echo ""

# 1. توقف سرویس custom-api
echo "1. توقف سرویس custom-api..."
docker compose stop custom-api 2>/dev/null || true
docker compose rm -f custom-api 2>/dev/null || true

# 2. حذف container های init اگر وجود دارن
echo "2. حذف container های init..."
docker rm -f pixelstack_custom_api_init 2>/dev/null || true

# 3. پاکسازی جداول مشکل‌ساز
echo "3. پاکسازی جداول مشکل‌ساز در دیتابیس..."
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db << EOF
-- Drop problematic tables
DROP TABLE IF EXISTS app_settings CASCADE;
DROP TABLE IF EXISTS __drizzle_migrations CASCADE;

-- لیست جداول فعلی
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
ORDER BY table_name;
EOF

# 4. ایجاد فایل migrate.js بهتر در صورت نیاز
echo "4. بررسی فایل های migration..."
if [ -f "platform/apps/api/dist/db/migrate.js" ]; then
    echo "   ✓ فایل migrate.js وجود دارد"
else
    echo "   ✗ فایل migrate.js وجود ندارد، ایجاد فایل جایگزین..."
    
    # ایجاد فایل migrate ساده
    cat > /tmp/migrate-simple.js << 'EOF'
const { execSync } = require('child_process');
const { readFileSync } = require('fs');
const { resolve } = require('path');

console.log('Running simple migration script...');

try {
    // Read environment
    const env = {};
    try {
        const envContent = readFileSync('/app/.env', 'utf8');
        envContent.split('\n').forEach(line => {
            const [key, ...value] = line.split('=');
            if (key && value.length > 0) {
                env[key.trim()] = value.join('=').trim();
            }
        });
    } catch (e) {
        console.log('Using process.env instead...');
    }

    const dbUrl = `postgres://${env.POSTGRES_USER || process.env.POSTGRES_USER || 'pixelstack'}:${env.POSTGRES_PASSWORD || process.env.POSTGRES_PASSWORD}@${env.DB_HOST || process.env.DB_HOST || 'postgres-primary'}:${env.DB_PORT || process.env.DB_PORT || '5432'}/${env.POSTGRES_DB || process.env.POSTGRES_DB || 'pixelstack_db'}`;
    
    console.log(`Connecting to: ${dbUrl.replace(/:([^:]+)@/, ':****@')}`);
    
    // Run migrations using drizzle-kit if available
    try {
        console.log('Trying drizzle-kit migrate...');
        execSync('npx drizzle-kit migrate 2>&1', { stdio: 'inherit', cwd: '/app' });
    } catch (e) {
        console.log('drizzle-kit failed, trying manual SQL...');
        
        // Manual SQL execution
        const migrationsDir = resolve('/app/drizzle');
        const files = execSync(`ls ${migrationsDir}/*.sql | sort`).toString().split('\n').filter(f => f);
        
        for (const file of files) {
            if (!file) continue;
            console.log(`Running migration: ${file}`);
            const sql = readFileSync(file, 'utf8');
            
            // Split by statement-breakpoint
            const statements = sql.split('--> statement-breakpoint').map(s => s.trim()).filter(s => s);
            
            for (const stmt of statements) {
                try {
                    execSync(`psql "${dbUrl}" -c "${stmt.replace(/"/g, '\\"')}" 2>&1`, { stdio: 'inherit' });
                } catch (stmtErr) {
                    console.log(`Warning: Statement failed, continuing...`);
                }
            }
        }
    }
    
    console.log('Migration attempt completed.');
} catch (error) {
    console.error('Migration failed:', error.message);
    process.exit(1);
}
EOF
    
    # کپی فایل به container اگر لازم بود
    echo "   فایل migrate ساده ایجاد شد"
fi

# 5. اجرای migration با روش‌های مختلف
echo "5. اجرای migration ها..."

# روش ۱: اجرای مستقیم با node
echo "   روش ۱: اجرای مستقیم..."
if docker compose run --rm -T custom-api node -e "console.log('Node is available')" 2>/dev/null; then
    echo "   ✓ Node در دسترس است"
    
    # اجرای migration
    docker compose run --rm -T custom-api node /app/dist/db/migrate.js 2>&1 | tee /tmp/migration-output.log
    MIGRATION_EXIT_CODE=${PIPESTATUS[0]}
    
    if [ $MIGRATION_EXIT_CODE -eq 0 ]; then
        echo "   ✓ Migration با node موفق بود"
    else
        echo "   ✗ Migration با node شکست خورد"
    fi
else
    echo "   ✗ Node در دسترس نیست"
fi

# روش ۲: اجرای init
echo "   روش ۲: اجرای init.js..."
docker compose run --rm -T custom-api node /app/dist/db/init.js 2>&1 | tee /tmp/init-output.log
INIT_EXIT_CODE=${PIPESTATUS[0]}

if [ $INIT_EXIT_CODE -eq 0 ]; then
    echo "   ✓ Init.js موفق بود"
else
    echo "   ✗ Init.js شکست خورد"
fi

# روش ۳: اجرای مستقیم SQL
echo "   روش ۳: اجرای مستقیم SQL migrations..."
cd /home/matin/PixelStack-Enterprise
if [ -d "platform/apps/api/drizzle" ]; then
    echo "   ✓ دایرکتوری drizzle وجود دارد"
    
    # لیست فایل‌های migration
    SQL_FILES=$(ls platform/apps/api/drizzle/*.sql 2>/dev/null | sort)
    
    for sql_file in $SQL_FILES; do
        echo "   اجرای: $(basename $sql_file)"
        docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -f /host_mount/$(echo $sql_file | sed 's|^\./||') 2>&1 | grep -v "NOTICE" | grep -v "already exists" || true
    done
else
    echo "   ✗ دایرکتوری drizzle یافت نشد"
fi

# 6. بررسی نتایج
echo "6. بررسی نتایج migration..."
echo ""
echo "=== جداول ایجاد شده ==="
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;"

echo ""
echo "=== جدول __drizzle_migrations ==="
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "SELECT * FROM __drizzle_migrations;" 2>/dev/null || echo "   جدول وجود ندارد یا خطا"

echo ""
echo "=== نمونه از جدول users ==="
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "SELECT COUNT(*) as user_count FROM users;" 2>/dev/null || echo "   جدول users وجود ندارد"

# 7. راه‌اندازی مجدد سرویس
echo "7. راه‌اندازی مجدد سرویس‌ها..."
docker compose up -d custom-api

echo ""
echo "8. بررسی وضعیت سرویس..."
sleep 10
docker compose ps custom-api

echo ""
echo "9. بررسی لاگ‌ها..."
docker compose logs custom-api --tail=20 2>/dev/null | grep -i -E "(error|migrate|init|database|failed|success)" || echo "   لاگ خاصی یافت نشد"

echo ""
echo "=== پایان فیکس ==="
echo ""
echo "اگر مشکلات باقی ماند، این مراحل را دنبال کنید:"
echo "1. docker compose logs custom-api --tail=100"
echo "2. docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c '\\dt'"
echo "3. فایل‌های migration را بررسی کنید: ls platform/apps/api/drizzle/*.sql"
echo ""
echo "ب��ای تست API:"
echo "curl http://localhost:3000/health 2>/dev/null || curl http://api.artemify.cloud/health"