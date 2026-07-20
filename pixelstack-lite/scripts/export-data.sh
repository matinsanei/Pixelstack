#!/bin/bash
# ============================================================
# PixelStack Lite — Data Export
# Usage: ./export-data.sh <format> <output_dir>
# ============================================================
set -euo pipefail

PG_USER="${POSTGRES_USER:-pixelstack}"
PG_PASS="${POSTGRES_PASSWORD:-pixelstack}"
DB_NAME="${POSTGRES_DB:-pixelstack_db}"
STRAPI_DB="${STRAPI_DB_NAME:-strapi_core_db}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" >&2; }

usage() {
    echo "Usage: $0 <format> [output_dir]"
    echo ""
    echo "Formats:"
    echo "  sql        SQL dump (pg_dumpall)"
    echo "  csv        CSV export of all tables"
    echo "  json       JSON export of all tables"
    echo "  custom     PostgreSQL custom format (pg_dump -Fc)"
    echo "  all        All formats"
    echo ""
    echo "Examples:"
    echo "  $0 sql /app/data/exports"
    echo "  $0 csv /app/data/exports"
    echo "  $0 all /app/data/exports"
    exit 1
}

# ── SQL export ────────────────────────────────────────
export_sql() {
    local dir="$1"
    local file="$dir/full_export_${TIMESTAMP}.sql.gz"

    log "Exporting SQL dump → $file"
    PGPASSWORD="$PG_PASS" su postgres -c "PGPASSWORD='$PG_PASS' /usr/lib/postgresql/16/bin/pg_dumpall -U $PG_USER" | gzip -9 > "$file"
    log "  Size: $(du -h "$file" | cut -f1)"

    # Individual databases
    for db in "$DB_NAME" "$STRAPI_DB"; do
        local db_file="$dir/${db}_${TIMESTAMP}.sql.gz"
        PGPASSWORD="$PG_PASS" su postgres -c "PGPASSWORD='$PG_PASS' /usr/lib/postgresql/16/bin/pg_dump -U $PG_USER -Fc $db" | gzip -9 > "$db_file"
        log "  $db: $(du -h "$db_file" | cut -f1)"
    done
}

# ── CSV export ────────────────────────────────────────
export_csv() {
    local dir="$1/csv_${TIMESTAMP}"
    mkdir -p "$dir"

    log "Exporting CSV → $dir"

    for db in "$DB_NAME" "$STRAPI_DB"; do
        local db_dir="$dir/$db"
        mkdir -p "$db_dir"

        local tables=$(PGPASSWORD="$PG_PASS" su postgres -c "PGPASSWORD='$PG_PASS' psql -U $PG_USER -d $db -t -c \"SELECT tablename FROM pg_tables WHERE schemaname='public';\"" 2>/dev/null | tr -d ' ')

        for table in $tables; do
            if [ -n "$table" ]; then
                local csv_file="$db_dir/${table}.csv"
                PGPASSWORD="$PG_PASS" su postgres -c "PGPASSWORD='$PG_PASS' psql -U $PG_USER -d $db -c \"COPY (SELECT * FROM \\\"$table\\\") TO STDOUT WITH CSV HEADER\"" > "$csv_file" 2>/dev/null || true
                local rows=$(wc -l < "$csv_file" 2>/dev/null || echo "0")
                log "  $db.$table: $rows rows"
            fi
        done
    done
}

# ── JSON export ───────────────────────────────────────
export_json() {
    local dir="$1/json_${TIMESTAMP}"
    mkdir -p "$dir"

    log "Exporting JSON → $dir"

    for db in "$DB_NAME" "$STRAPI_DB"; do
        local db_file="$dir/${db}.json"

        local tables=$(PGPASSWORD="$PG_PASS" su postgres -c "PGPASSWORD='$PG_PASS' psql -U $PG_USER -d $db -t -c \"SELECT tablename FROM pg_tables WHERE schemaname='public';\"" 2>/dev/null | tr -d ' ')

        echo "{" > "$db_file"
        local first=true
        for table in $tables; do
            if [ -n "$table" ]; then
                if [ "$first" = true ]; then
                    first=false
                else
                    echo "," >> "$db_file"
                fi
                local json_data=$(PGPASSWORD="$PG_PASS" su postgres -c "PGPASSWORD='$PG_PASS' psql -U $PG_USER -d $db -t -c \"SELECT json_agg(t) FROM (SELECT * FROM \\\"$table\\\") t;\"" 2>/dev/null || echo "null")
                echo "  \"$table\": $json_data" >> "$db_file"
                log "  $db.$table exported"
            fi
        done
        echo "}" >> "$db_file"
    done
}

# ── Custom format export ──────────────────────────────
export_custom() {
    local dir="$1"
    log "Exporting PostgreSQL custom format → $dir"

    for db in "$DB_NAME" "$STRAPI_DB"; do
        local file="$dir/${db}_${TIMESTAMP}.dump"
        PGPASSWORD="$PG_PASS" su postgres -c "PGPASSWORD='$PG_PASS' /usr/lib/postgresql/16/bin/pg_dump -U $PG_USER -Fc -f $file $db"
        log "  $db: $(du -h "$file" | cut -f1)"
    done
}

# ── Main ──────────────────────────────────────────────
FORMAT="${1:-}"
OUTPUT_DIR="${2:-/app/data/exports}"

if [ -z "$FORMAT" ]; then
    usage
fi

mkdir -p "$OUTPUT_DIR"

log "=========================================="
log "  PixelStack Lite — Data Export"
log "  Format: $FORMAT"
log "  Output: $OUTPUT_DIR"
log "=========================================="

case "$FORMAT" in
    sql)
        export_sql "$OUTPUT_DIR"
        ;;
    csv)
        export_csv "$OUTPUT_DIR"
        ;;
    json)
        export_json "$OUTPUT_DIR"
        ;;
    custom)
        export_custom "$OUTPUT_DIR"
        ;;
    all)
        export_sql "$OUTPUT_DIR"
        export_csv "$OUTPUT_DIR"
        export_json "$OUTPUT_DIR"
        export_custom "$OUTPUT_DIR"
        ;;
    *)
        echo "Unknown format: $FORMAT"
        usage
        ;;
esac

log "Export complete!"
log "Files in: $OUTPUT_DIR"
ls -lhR "$OUTPUT_DIR" | head -30
