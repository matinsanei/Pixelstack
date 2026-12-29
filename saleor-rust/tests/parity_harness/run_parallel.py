#!/usr/bin/env python3
"""Parallel multi-worker runner for the local Saleor -> saleor-rust parity harness.

Builds nothing — it reuses the single compiled `saleor-rustify` binary across
N isolated worker stacks (each with its own cloned Postgres DB and ports),
cutting wall-clock runtime by ~N× with only 1 Rust build.

Usage:
  python3 saleor-rust/tests/parity_harness/run_parallel.py \
    --workers 5 \
    saleor/graphql/checkout/tests/mutations/ \
    saleor/graphql/order/tests/mutations/
"""

from __future__ import annotations

import argparse
import collections
import os
import pathlib
import queue
import re
import signal
import subprocess
import sys
import threading
import time
import urllib.request
import xml.etree.ElementTree as ET

REPO_ROOT = pathlib.Path(os.environ.get("PARITY_REPO_ROOT", pathlib.Path(__file__).resolve().parents[3]))
SALEOR_RUST_DIR = REPO_ROOT / "saleor-rust"
UPSTREAM_DIR = pathlib.Path(os.environ.get("PARITY_UPSTREAM_DIR", "/home/matin/Desktop/dev/saleor-upstream-3.23-latest"))
BIN_PATH = pathlib.Path(os.environ.get("PARITY_BIN_PATH", SALEOR_RUST_DIR / "target" / "debug" / "saleor-rustify"))
HARNESS_PYTHONPATH = str(SALEOR_RUST_DIR / "tests")
OUT_DIR = pathlib.Path(os.environ.get("PARITY_OUT_DIR", "/tmp/parity_runs")).resolve()

PG_HOST = os.environ.get("PARITY_PG_HOST", "127.0.0.1")
PG_PORT = int(os.environ.get("PARITY_PG_PORT", "5432"))
PG_USER = os.environ.get("PARITY_PG_USER", "pixelstack")
PG_PASS = os.environ.get("PARITY_PG_PASS", "changeme_postgres_password")
TEMPLATE_DB = os.environ.get("PARITY_TEMPLATE_DB", "saleor_parity")

RSA_PRIV_PATH = pathlib.Path(os.environ.get("PARITY_RSA_PRIV", "/tmp/test_jwt_key_pkcs8.pem"))
RSA_PUB_PATH = pathlib.Path(os.environ.get("PARITY_RSA_PUB", "/tmp/test_jwt_pub.pem"))


def pg_exec(sql: str, dbname: str = "postgres") -> None:
    """Execute a DDL statement against Postgres using psycopg (from upstream venv)."""
    py = UPSTREAM_DIR / ".venv" / "bin" / "python"
    code = f"""
import psycopg
with psycopg.connect(host={PG_HOST!r}, port={PG_PORT}, user={PG_USER!r}, password={PG_PASS!r}, dbname={dbname!r}, autocommit=True) as conn:
    conn.execute({sql!r})
"""
    subprocess.run([str(py), "-c", code], check=True)


def truncate_worker_db(db_name: str) -> None:
    """Fast per-file DB reset: truncate every table except the 4 template-seeded tables."""
    sql = """
DO $$
DECLARE tbls text;
BEGIN
  SELECT string_agg(format('%I.%I', schemaname, tablename), ', ')
    INTO tbls
    FROM pg_tables
   WHERE schemaname = 'public'
     AND tablename NOT IN (
       'django_content_type',
       'django_migrations',
       'django_site',
       'permission_permission'
     );
  IF tbls IS NOT NULL THEN
    EXECUTE 'TRUNCATE TABLE ' || tbls || ' RESTART IDENTITY CASCADE';
  END IF;
END $$;
"""
    pg_exec(sql, dbname=db_name)


def clone_worker_db(worker_id: int) -> str:
    db_name = f"{TEMPLATE_DB}_w{worker_id}"
    pg_exec(
        f"SELECT pg_terminate_backend(pid) FROM pg_stat_activity "
        f"WHERE datname = '{db_name}' AND pid <> pg_backend_pid();"
    )
    pg_exec(f'DROP DATABASE IF EXISTS "{db_name}";')
    pg_exec(f'CREATE DATABASE "{db_name}" TEMPLATE "{TEMPLATE_DB}";')
    return db_name


def wait_for_graphql(port: int, timeout: float = 30.0) -> bool:
    deadline = time.time() + timeout
    url = f"http://127.0.0.1:{port}/graphql/"
    payload = b'{"query":"{ shop { name } }"}'
    while time.time() < deadline:
        try:
            req = urllib.request.Request(
                url, data=payload, headers={"Content-Type": "application/json"}, method="POST"
            )
            with urllib.request.urlopen(req, timeout=3) as resp:
                if resp.status == 200:
                    return True
        except Exception:
            time.sleep(0.4)
    return False


def start_worker_server(worker_id: int, db_name: str, rsa_priv: str, rsa_pub: str) -> tuple[subprocess.Popen, int, pathlib.Path]:
    gql_port = 18010 + worker_id
    grpc_port = 21010 + worker_id
    metrics_port = 19010 + worker_id
    log_path = OUT_DIR / f"worker_{worker_id}_server.log"
    env = os.environ.copy()
    env.update(
        {
            "RUSTIFY_DATABASE_URL": f"postgres://{PG_USER}:{PG_PASS}@{PG_HOST}:{PG_PORT}/{db_name}",
            "RUSTIFY_GRAPHQL_ADDR": f"127.0.0.1:{gql_port}",
            "RUSTIFY_ADDR": f"127.0.0.1:{grpc_port}",
            "RUSTIFY_METRICS_ADDR": f"127.0.0.1:{metrics_port}",
            "RSA_PRIVATE_KEY": rsa_priv,
            "RSA_PUBLIC_KEY": rsa_pub,
            "RUST_LOG": "warn",
            "RUST_PARITY_ALLOW_TEST_HEADERS": "1",
            # Dual-track parity: enable Saleor's built-in dummy payment plugin
            # in test harness runs only (fail-closed in production).
            "ENABLE_DUMMY_PAYMENT_PLUGIN": env.get("ENABLE_DUMMY_PAYMENT_PLUGIN", "1"),
            # Debug builds of the large checkout resolvers need more than the
            # default 2 MiB thread stack when polling nested async futures.
            "RUST_MIN_STACK": env.get("RUST_MIN_STACK", str(32 * 1024 * 1024)),
        }
    )
    log_f = open(log_path, "w")
    proc = subprocess.Popen([str(BIN_PATH)], cwd=str(SALEOR_RUST_DIR), env=env, stdout=log_f, stderr=subprocess.STDOUT)
    if not wait_for_graphql(gql_port):
        proc.terminate()
        raise RuntimeError(f"Worker {worker_id} failed to listen on port {gql_port}. See {log_path}")
    return proc, gql_port, log_path


def collect_test_files(targets: list[str]) -> list[str]:
    files: list[str] = []
    for t in targets:
        p = UPSTREAM_DIR / t
        if p.is_file() and p.name.startswith("test_") and p.name.endswith(".py"):
            files.append(str(p.relative_to(UPSTREAM_DIR)))
        elif p.is_dir():
            for f in sorted(p.rglob("test_*.py")):
                files.append(str(f.relative_to(UPSTREAM_DIR)))
        else:
            print(f"[WARN] target not found: {t}", file=sys.stderr)
    return list(dict.fromkeys(files))


def parse_junit(xml_path: pathlib.Path) -> tuple[int, int, int, list[str]]:
    if not xml_path.exists() or xml_path.stat().st_size == 0:
        return 0, 0, 0, []
    try:
        root = ET.parse(xml_path).getroot()
    except Exception:
        return 0, 0, 0, ["xml-parse-error"]
    passed = failed = skipped = 0
    err_keys: list[str] = []
    for case in root.iter("testcase"):
        tags = [c.tag for c in case]
        if "failure" in tags or "error" in tags:
            failed += 1
            for c in case:
                if c.tag in ("failure", "error"):
                    txt = (c.text or "") + "\n" + (c.get("message") or "")
                    m = re.search(r'Unknown (?:field|argument) \\?"([^"\\]+)\\?"[^\\"]*', txt)
                    if m:
                        err_keys.append(m.group(0)[:100])
                    else:
                        elines = [l.strip() for l in txt.splitlines() if l.strip().startswith("E ")]
                        err_keys.append((elines[-1] if elines else (c.get("message") or "unknown").splitlines()[0])[:100])
                    break
        elif "skipped" in tags:
            skipped += 1
        else:
            passed += 1
    return passed, failed, skipped, err_keys


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--workers", type=int, default=4, help="Number of parallel worker stacks (default: 4)")
    parser.add_argument("--reuse-dbs", action="store_true", help="Reuse existing worker DBs without re-cloning")
    parser.add_argument("--truncate-per-file", action="store_true", help="Truncate mutable tables before each test file (keeps template-seeded tables intact)")
    parser.add_argument("--file-timeout", type=int, default=900, help="Max seconds per pytest file before timing out (default: 900)")
    parser.add_argument("targets", nargs="+", help="Relative paths under upstream Saleor repo")
    args = parser.parse_args()

    if not BIN_PATH.exists():
        print(f"[ERROR] Missing compiled binary: {BIN_PATH}", file=sys.stderr)
        return 1

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    files = collect_test_files(args.targets)
    if not files:
        print("[ERROR] No test files matched.", file=sys.stderr)
        return 1

    n_workers = max(1, min(args.workers, len(files)))
    rsa_priv = RSA_PRIV_PATH.read_text()
    rsa_pub = RSA_PUB_PATH.read_text()

    print(f"Preparing {n_workers} worker stack(s) for {len(files)} test file(s)...", flush=True)
    # Terminate any active connections on template DB so CREATE DATABASE ... TEMPLATE succeeds
    if not args.reuse_dbs:
        pg_exec(
            f"SELECT pg_terminate_backend(pid) FROM pg_stat_activity "
            f"WHERE datname = '{TEMPLATE_DB}' AND pid <> pg_backend_pid();"
        )

    workers: list[tuple[int, str, int, subprocess.Popen]] = []
    stop_event = threading.Event()

    def cleanup(*_):
        stop_event.set()
        for _, _, _, proc in workers:
            if proc.poll() is None:
                proc.terminate()
        for _, _, _, proc in workers:
            try:
                proc.wait(timeout=5)
            except Exception:
                proc.kill()

    signal.signal(signal.SIGINT, lambda *a: (cleanup(), sys.exit(130)))
    signal.signal(signal.SIGTERM, lambda *a: (cleanup(), sys.exit(143)))

    try:
        offset = int(os.environ.get("PARITY_WORKER_OFFSET", "0"))
        for wid in range(1 + offset, n_workers + 1 + offset):
            db_name = f"{TEMPLATE_DB}_w{wid}" if args.reuse_dbs else clone_worker_db(wid)
            proc, port, log_path = start_worker_server(wid, db_name, rsa_priv, rsa_pub)
            workers.append((wid, db_name, port, proc))
            print(f"  [w{wid}] READY db={db_name} port={port} log={log_path.name}", flush=True)

        q: queue.Queue[str] = queue.Queue()
        for f in files:
            q.put(f)

        lock = threading.Lock()
        results: list[tuple[str, int, int, int, float]] = []
        all_errors: collections.Counter[str] = collections.Counter()
        done = 0
        t_start = time.time()

        def worker_loop(wid: int, db_name: str, port: int):
            nonlocal done
            py = str(UPSTREAM_DIR / ".venv" / "bin" / "python")
            while not stop_event.is_set():
                try:
                    rel_file = q.get_nowait()
                except queue.Empty:
                    return
                safe = rel_file.replace("/", "__").replace(".py", "")
                xml_path = OUT_DIR / f"{safe}.xml"
                log_path = OUT_DIR / f"{safe}.log"
                env = os.environ.copy()
                env.update(
                    {
                        "PYTHONPATH": HARNESS_PYTHONPATH,
                        "DATABASE_URL": f"postgres://{PG_USER}:{PG_PASS}@{PG_HOST}:{PG_PORT}/{db_name}",
                        "RUST_PARITY_URL": f"http://127.0.0.1:{port}/graphql/",
                        "RUST_PARITY_DB": db_name,
                        "CACHE_URL": "locmem://",
                    }
                )
                if args.truncate_per_file:
                    truncate_worker_db(db_name)
                t0 = time.time()
                timed_out = False
                with open(log_path, "w") as lf:
                    try:
                        subprocess.run(
                            [
                                py, "-m", "pytest",
                                "-n0", "-p", "no:randomly", "-p", "parity_harness.plugin",
                                "--reuse-db", "-q", rel_file,
                                "--tb=short", f"--junitxml={xml_path}",
                            ],
                            cwd=str(UPSTREAM_DIR),
                            env=env,
                            stdout=lf,
                            stderr=subprocess.STDOUT,
                            timeout=args.file_timeout,
                        )
                    except subprocess.TimeoutExpired:
                        timed_out = True
                        lf.write(f"\n[HARNESS] Timed out after {args.file_timeout}s\n")
                dt = time.time() - t0
                p, f_, s, errs = parse_junit(xml_path)
                if timed_out:
                    f_ = max(f_, 1)
                    errs.append(f"timeout after {args.file_timeout}s")
                with lock:
                    done += 1
                    results.append((rel_file, p, f_, s, dt))
                    for e in errs:
                        all_errors[e] += 1
                    badge = "GREEN" if f_ == 0 else "FAIL "
                    print(
                        f"[{done:3d}/{len(files)}] w{wid} {badge} {rel_file} -> "
                        f"{p}p / {f_}f / {s}s ({dt:.0f}s)",
                        flush=True,
                    )
                q.task_done()

        threads = [
            threading.Thread(target=worker_loop, args=(wid, db_name, port), daemon=True)
            for wid, db_name, port, _ in workers
        ]
        for t in threads:
            t.start()
        for t in threads:
            t.join()

        elapsed = time.time() - t_start
        tp = sum(r[1] for r in results)
        tf = sum(r[2] for r in results)
        ts = sum(r[3] for r in results)
        green = sum(1 for r in results if r[2] == 0)

        summary_lines = [
            "# Parallel Parity Run Summary",
            "",
            f"- **Workers**: {n_workers}",
            f"- **Files run**: {len(results)} ({green} green / {len(results) - green} with failures)",
            f"- **Tests**: **{tp} passed**, **{tf} failed**, **{ts} skipped**",
            f"- **Wall time**: {elapsed:.1f}s ({elapsed/60:.1f}m)",
            "",
            "## Top Root Causes",
            "",
        ]
        for k, v in all_errors.most_common(20):
            summary_lines.append(f"- `{v:3d}` × `{k}`")
        summary_lines += [
            "",
            "## Per-File Results",
            "",
            "| Status | File | Pass | Fail | Skip | Time |",
            "|---|---|---:|---:|---:|---:|",
        ]
        for rel_file, p, f_, s, dt in sorted(results, key=lambda r: (-r[2], r[0])):
            st = "✅" if f_ == 0 else "❌"
            summary_lines.append(f"| {st} | `{rel_file}` | {p} | {f_} | {s} | {dt:.0f}s |")

        summary_path = OUT_DIR / "SUMMARY.md"
        summary_path.write_text("\n".join(summary_lines), encoding="utf-8")
        print(f"\nDONE in {elapsed/60:.1f}m: {tp} passed, {tf} failed, {ts} skipped ({green}/{len(results)} files green)")
        print(f"Summary written to {summary_path}", flush=True)
        return 0
    finally:
        cleanup()


if __name__ == "__main__":
    raise SystemExit(main())
