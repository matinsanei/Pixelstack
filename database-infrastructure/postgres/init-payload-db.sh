#!/bin/bash
# Init script to create Strapi + Payload databases if they don't exist

set -e

# Connect to postgres and create database if not exists
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "template1" <<-EOSQL
    SELECT 'CREATE DATABASE strapi_core_db'
    WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'strapi_core_db')\gexec
    SELECT 'CREATE DATABASE payload_cms_db'
    WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'payload_cms_db')\gexec
EOSQL

echo "✓ Strapi database ready"
echo "✓ Payload database ready"
