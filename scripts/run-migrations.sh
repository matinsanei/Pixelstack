#!/bin/bash
set -e

echo "=== Running Database Migrations ==="

# Check if we're inside the container
if [ -f /.dockerenv ]; then
    echo "Running inside Docker container..."
    cd /app
    if [ -f dist/db/migrate.js ]; then
        echo "Running migrations via migrate.js..."
        node dist/db/migrate.js
    elif [ -f dist/db/init.js ]; then
        echo "Running migrations via init.js..."
        node dist/db/init.js
    else
        echo "Error: No migration scripts found in /app/dist/db/"
        exit 1
    fi
else
    echo "Running from host machine..."
    
    # Check if custom-api container is running
    if docker compose ps custom-api | grep -q "Up"; then
        echo "Running migrations inside custom-api container..."
        docker compose exec custom-api node /app/dist/db/migrate.js || {
            echo "Migration failed, trying init..."
            docker compose exec custom-api node /app/dist/db/init.js || {
                echo "Both migration methods failed!"
                exit 1
            }
        }
    else
        echo "Error: custom-api container is not running!"
        echo "Start the container first with: docker compose up -d custom-api"
        exit 1
    fi
fi

echo "=== Migrations Completed Successfully ==="