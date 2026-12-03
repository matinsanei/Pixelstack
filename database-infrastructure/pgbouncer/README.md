# Hardened PgBouncer Configuration Notes

- **Transaction Pooling (`pool_mode = transaction`)**: Clients must disable server-side prepared statements (or use PgBouncer `max_prepared_statements`), avoid session-level `SET` commands, and avoid session advisory locks.
- **TLS & SCRAM-SHA-256**: Uncomment the `client_tls_*` and `server_tls_*` directives in `pgbouncer.hardened.ini` once runtime certificates are mounted, and remove `local all all trust` from `postgres/config/pg_hba.conf`.
- **Activation**: Generate `/etc/pgbouncer/userlist.txt` from runtime secrets, mount both `pgbouncer.hardened.ini` and `userlist.txt`, and route all services (including Artemify) through PgBouncer.
