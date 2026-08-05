#!/bin/bash
set -e

echo "=== Database Cleanup and Migration ==="

# Step 1: Drop the problematic app_settings table
echo "1. Dropping existing app_settings table..."
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "DROP TABLE IF EXISTS app_settings CASCADE;" || {
    echo "Warning: Could not drop app_settings table"
}

# Step 2: Check and drop __drizzle_migrations table if exists
echo "2. Checking for existing drizzle migrations table..."
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "DROP TABLE IF EXISTS __drizzle_migrations CASCADE;" || {
    echo "Info: No __drizzle_migrations table to drop"
}

# Step 3: List current tables
echo "3. Current tables in database:"
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;"

# Step 4: Restart custom-api to trigger new migrations
echo "4. Restarting custom-api service..."
docker compose restart custom-api || {
    echo "Warning: Could not restart custom-api"
}

# Step 5: Wait for service to start
echo "5. Waiting for custom-api to start..."
sleep 10

# Step 6: Run migrations manually if needed
echo "6. Running migrations manually..."
docker compose exec custom-api node /app/dist/db/migrate.js 2>/dev/null || {
    echo "Migration script not found or failed, trying init..."
    docker compose exec custom-api node /app/dist/db/init.js 2>/dev/null || {
        echo "Both migration methods failed!"
        echo "Trying alternative approach..."
        
        # Alternative: Run migrations from host
        echo "Running migrations directly via tsx..."
        cd /home/matin/PixelStack-Enterprise
        if [ -f "platform/apps/api/package.json" ]; then
            cd platform/apps/api
            npm run db:migrate 2>/dev/null || npm run db:init 2>/dev/null || {
                echo "All migration attempts failed!"
                exit 1
            }
        fi
    }
}

# Step 7: Verify migrations
echo "7. Verifying migrations..."
docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;"

echo "=== Cleanup and Migration Complete ==="
echo ""
echo "To verify all tables were created:"
echo "  docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c '\dt'"
echo ""
echo "To check drizzle migrations:"
echo "  docker compose exec postgres-primary psql -U pixelstack -d pixelstack_db -c 'SELECT * FROM __drizzle_migrations;'"