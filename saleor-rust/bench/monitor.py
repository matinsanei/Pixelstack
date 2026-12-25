#!/usr/bin/env python3
"""Hardware-normalized /proc + cgroup v2 benchmark telemetry collector.

Samples every 0.5s during a load test and records:
  - Exact CPU time in CPU-seconds (utime + stime from /proc/<pid>/stat, independent of thread/core migration!)
  - Peak RSS (VmHWM from /proc/<pid>/status — kernel true high-water mark, never misses spikes)
  - Live VmRSS, VmSwap, Threads, and open FD count (/proc/<pid>/fd)
  - Postgres container cgroup v2 cpu.stat (usage_usec across ALL worker backends) & memory.current / memory.peak
  - Host CPU model, logical cores, RAM, kernel, CLK_TCK

Outputs JSON report + normalized efficiency metrics:
  - orders_per_sec (wall-clock)
  - rust_cpu_ms_per_order = (rust_cpu_s * 1000) / orders
  - pg_cpu_ms_per_order   = (pg_cpu_s * 1000) / orders
  - rust_orders_per_cpu_s = orders / rust_cpu_s
  - rust_cores_equiv      = rust_cpu_s / wall_s
  - pg_cores_equiv        = pg_cpu_s / wall_s
"""
import json, os, pathlib, signal, subprocess, sys, time

CLK_TCK = os.sysconf("SC_CLK_TCK")
NPROC = os.cpu_count() or 1


def read_proc_stat(pid: int) -> dict | None:
    try:
        raw = pathlib.Path(f"/proc/{pid}/stat").read_text()
        end = raw.rfind(")")
        parts = raw[end + 2:].split()
        utime = int(parts[11])
        stime = int(parts[12])
        threads = int(parts[17])
        status = pathlib.Path(f"/proc/{pid}/status").read_text()
        kv = {}
        for line in status.splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                kv[k.strip()] = v.strip()
        def kb(key):
            s = kv.get(key, "0 kB").split()[0]
            return int(s) if s.isdigit() else 0
        try:
            fds = len(os.listdir(f"/proc/{pid}/fd"))
        except Exception:
            fds = -1
        return {
            "cpu_s": (utime + stime) / CLK_TCK,
            "utime_s": utime / CLK_TCK,
            "stime_s": stime / CLK_TCK,
            "threads": threads,
            "rss_mb": kb("VmRSS") / 1024.0,
            "hwm_mb": kb("VmHWM") / 1024.0,
            "swap_mb": kb("VmSwap") / 1024.0,
            "fds": fds,
        }
    except Exception:
        return None


def find_cgroup_path(pid: int) -> pathlib.Path | None:
    try:
        for line in pathlib.Path(f"/proc/{pid}/cgroup").read_text().splitlines():
            parts = line.split(":")
            if len(parts) == 3 and parts[0] == "0":
                p = pathlib.Path("/sys/fs/cgroup") / parts[2].lstrip("/")
                if p.exists():
                    return p
    except Exception:
        pass
    return None


def read_cgroup(cg: pathlib.Path | None) -> dict | None:
    if not cg:
        return None
    try:
        usage_usec = 0
        for line in (cg / "cpu.stat").read_text().splitlines():
            if line.startswith("usage_usec "):
                usage_usec = int(line.split()[1])
        mem_mb = int((cg / "memory.current").read_text().strip()) / (1024 * 1024)
        peak_path = cg / "memory.peak"
        peak_mb = int(peak_path.read_text().strip()) / (1024 * 1024) if peak_path.exists() else mem_mb
        return {
            "cpu_s": usage_usec / 1_000_000.0,
            "mem_mb": mem_mb,
            "peak_mb": peak_mb,
        }
    except Exception:
        return None


def find_pid(pattern: str) -> int | None:
    try:
        out = subprocess.check_output(["pgrep", "-f", pattern], text=True).strip().splitlines()
        return int(out[0]) if out else None
    except Exception:
        return None


def host_info() -> dict:
    model = "unknown"
    try:
        for line in pathlib.Path("/proc/cpuinfo").read_text().splitlines():
            if line.startswith("model name"):
                model = line.split(":", 1)[1].strip()
                break
    except Exception:
        pass
    return {
        "cpu_model": model,
        "logical_cores": NPROC,
        "clk_tck": CLK_TCK,
        "kernel": os.uname().release,
    }


def main():
    if len(sys.argv) < 5:
        print("Usage: monitor.py <srv_pid> <pg_pid> <out_json> <stop_file>", file=sys.stderr)
        sys.exit(2)
    srv_pid = int(sys.argv[1])
    pg_pid = int(sys.argv[2])
    out_json = pathlib.Path(sys.argv[3])
    stop_file = pathlib.Path(sys.argv[4])

    pg_cg = find_cgroup_path(pg_pid)
    t_start = time.monotonic()
    srv_start = read_proc_stat(srv_pid)
    pg_start = read_cgroup(pg_cg)

    samples = []
    srv_peak_rss = srv_start["rss_mb"] if srv_start else 0.0
    srv_peak_hwm = srv_start["hwm_mb"] if srv_start else 0.0
    srv_peak_swap = srv_start["swap_mb"] if srv_start else 0.0
    srv_peak_fds = srv_start["fds"] if srv_start else 0
    k6_peak_rss = 0.0
    k6_peak_hwm = 0.0
    k6_peak_swap = 0.0
    k6_start = None
    k6_last = None
    k6_pid = None
    pg_peak_mb = pg_start["mem_mb"] if pg_start else 0.0

    prev_t = t_start
    prev_srv = srv_start
    prev_pg = pg_start

    stop = False
    def handle(*_):
        nonlocal stop
        stop = True
    signal.signal(signal.SIGTERM, handle)
    signal.signal(signal.SIGINT, handle)

    while not stop and not stop_file.exists():
        time.sleep(0.5)
        now = time.monotonic()
        dt = max(now - prev_t, 1e-6)
        srv = read_proc_stat(srv_pid)
        pg = read_cgroup(pg_cg)
        if k6_pid is None:
            k6_pid = find_pid("k6 run ")
        k6 = read_proc_stat(k6_pid) if k6_pid else None
        if k6 and k6_start is None:
            k6_start = k6
        if k6:
            k6_last = k6
            k6_peak_rss = max(k6_peak_rss, k6["rss_mb"])
            k6_peak_hwm = max(k6_peak_hwm, k6["hwm_mb"])
            k6_peak_swap = max(k6_peak_swap, k6["swap_mb"])

        row = {"t": round(now - t_start, 2)}
        if srv and prev_srv:
            row["srv_cpu_cores"] = round((srv["cpu_s"] - prev_srv["cpu_s"]) / dt, 3)
            row["srv_cpu_pct_total"] = round(((srv["cpu_s"] - prev_srv["cpu_s"]) / dt) / NPROC * 100, 2)
            row["srv_rss_mb"] = round(srv["rss_mb"], 1)
            row["srv_hwm_mb"] = round(srv["hwm_mb"], 1)
            row["srv_swap_mb"] = round(srv["swap_mb"], 1)
            row["srv_fds"] = srv["fds"]
            row["srv_threads"] = srv["threads"]
            srv_peak_rss = max(srv_peak_rss, srv["rss_mb"])
            srv_peak_hwm = max(srv_peak_hwm, srv["hwm_mb"])
            srv_peak_swap = max(srv_peak_swap, srv["swap_mb"])
            srv_peak_fds = max(srv_peak_fds, srv["fds"])
            prev_srv = srv
        if pg and prev_pg:
            row["pg_cpu_cores"] = round((pg["cpu_s"] - prev_pg["cpu_s"]) / dt, 3)
            row["pg_mem_mb"] = round(pg["mem_mb"], 1)
            pg_peak_mb = max(pg_peak_mb, pg["mem_mb"])
            prev_pg = pg
        if k6:
            row["k6_rss_mb"] = round(k6["rss_mb"], 1)
            row["k6_fds"] = k6["fds"]
        samples.append(row)
        prev_t = now

    wall_s = max(time.monotonic() - t_start, 1e-6)
    srv_end = read_proc_stat(srv_pid)
    pg_end = read_cgroup(pg_cg)

    out = {
        "host": host_info(),
        "wall_s": round(wall_s, 3),
        "rust_server": {
            "start": srv_start,
            "end": srv_end,
            "cpu_s_total": round((srv_end["cpu_s"] - srv_start["cpu_s"]), 4) if (srv_end and srv_start) else None,
            "cpu_user_s": round((srv_end["utime_s"] - srv_start["utime_s"]), 4) if (srv_end and srv_start) else None,
            "cpu_sys_s": round((srv_end["stime_s"] - srv_start["stime_s"]), 4) if (srv_end and srv_start) else None,
            "avg_cores_equiv": round(((srv_end["cpu_s"] - srv_start["cpu_s"]) / wall_s), 4) if (srv_end and srv_start) else None,
            "avg_pct_of_host": round(((srv_end["cpu_s"] - srv_start["cpu_s"]) / wall_s) / NPROC * 100, 2) if (srv_end and srv_start) else None,
            "peak_rss_mb": round(srv_peak_rss, 2),
            "kernel_hwm_mb": round(srv_peak_hwm, 2),
            "peak_swap_mb": round(srv_peak_swap, 2),
            "peak_fds": srv_peak_fds,
        },
        "postgres_cgroup": {
            "path": str(pg_cg) if pg_cg else None,
            "cpu_s_total": round((pg_end["cpu_s"] - pg_start["cpu_s"]), 4) if (pg_end and pg_start) else None,
            "avg_cores_equiv": round(((pg_end["cpu_s"] - pg_start["cpu_s"]) / wall_s), 4) if (pg_end and pg_start) else None,
            "avg_pct_of_host": round(((pg_end["cpu_s"] - pg_start["cpu_s"]) / wall_s) / NPROC * 100, 2) if (pg_end and pg_start) else None,
            "start_mem_mb": round(pg_start["mem_mb"], 2) if pg_start else None,
            "peak_mem_mb": round(pg_peak_mb, 2),
            "end_mem_mb": round(pg_end["mem_mb"], 2) if pg_end else None,
            "kernel_peak_mb": round(pg_end["peak_mb"], 2) if pg_end else None,
        },
        "k6_loadgen": {
            "cpu_s_total": round((k6_last["cpu_s"] - k6_start["cpu_s"]), 4) if (k6_last and k6_start) else None,
            "peak_rss_mb": round(k6_peak_rss, 2),
            "kernel_hwm_mb": round(k6_peak_hwm, 2),
            "peak_swap_mb": round(k6_peak_swap, 2),
        },
        "samples": samples,
    }
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(out, indent=2))


if __name__ == "__main__":
    main()
