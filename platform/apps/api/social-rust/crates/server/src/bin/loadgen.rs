//! Real gRPC load generator — uses the actual tonic client against a live
//! SocialRead server. Debug builds are 10-50x slower; ALWAYS run this from a
//! release build or the numbers are meaningless.
//!
//! Usage:
//!   social-loadgen --target http://127.0.0.1:50051 --concurrency 500 --duration 20
//!
//! Each virtual user loops: GetFeed (the hot path) with a mix of GetProfile
//! and GetPost. We report throughput + latency percentiles per RPC.

use std::sync::Arc;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, Instant};

use clap::Parser;
use tokio::time::sleep;
use tonic::transport::Channel;

use social_proto::v1::social_read_client::SocialReadClient;
use social_proto::v1::{GetFeedRequest, GetPostRequest, GetProfileRequest, Page};

#[derive(Parser, Debug)]
#[command(name = "social-loadgen")]
struct Args {
    /// gRPC target, e.g. http://127.0.0.1:50051
    #[arg(long, default_value = "http://127.0.0.1:50051")]
    target: String,

    /// Concurrent virtual users
    #[arg(long, default_value_t = 200)]
    concurrency: u32,

    /// Test duration in seconds
    #[arg(long, default_value_t = 15)]
    duration: u64,

    /// Feed page size
    #[arg(long, default_value_t = 20)]
    page_size: i32,

    /// Shared HTTP/2 channels (real clients pool connections; one-per-user
    /// floods the server with connection churn and is not representative).
    #[arg(long, default_value_t = 16)]
    channels: u32,
}

/// Lock-free accumulator for one RPC kind.
#[derive(Default)]
struct Acc {
    count: AtomicU64,
    errors: AtomicU64,
    /// Sorted-ish latency samples in microseconds (capped reservoir).
    micros: std::sync::Mutex<Vec<u64>>,
}

impl Acc {
    fn record(&self, micros: u64, ok: bool) {
        if ok {
            self.count.fetch_add(1, Ordering::Relaxed);
        } else {
            self.errors.fetch_add(1, Ordering::Relaxed);
        }
        // Reservoir: keep up to 200k samples to bound memory.
        let mut v = self.micros.lock().unwrap();
        if v.len() < 200_000 {
            v.push(micros);
        }
    }

    fn report(&self, label: &str, secs: f64) {
        let n = self.count.load(Ordering::Relaxed);
        let errs = self.errors.load(Ordering::Relaxed);
        let mut samples = std::mem::take(&mut *self.micros.lock().unwrap());
        samples.sort_unstable();
        let p = |q: f64| -> u64 {
            if samples.is_empty() {
                return 0;
            }
            let idx = ((samples.len() as f64 - 1.0) * q) as usize;
            samples[idx]
        };
        println!(
            "{label:12}  reqs={n:9}  err={errs:7}  rps={:9.0}  p50={:6}us  p95={:7}us  p99={:7}us",
            n as f64 / secs,
            p(0.50),
            p(0.95),
            p(0.99),
        );
    }
}

async fn connect(target: &str) -> Result<SocialReadClient<Channel>, String> {
    let channel = Channel::from_shared(target.to_string())
        .map_err(|e| format!("invalid target URI: {e}"))?
        .connect_timeout(Duration::from_secs(10))
        .connect()
        .await
        .map_err(|e| format!("connect failed: {e}"))?;
    Ok(SocialReadClient::new(channel))
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args = Args::parse();

    let feed_acc = Arc::new(Acc::default());
    let profile_acc = Arc::new(Acc::default());
    let post_acc = Arc::new(Acc::default());

    let deadline = Instant::now() + Duration::from_secs(args.duration);

    // Build a small pool of shared HTTP/2 channels up front. Tonic clients
    // are Clone and multiplex every in-flight request over the same
    // connection, so this mirrors how Custom API / a browser actually talks
    // to us — NOT one TCP connection per virtual user (which just measures
    // connection-churn, not the server).
    let pool_size = args.channels.max(1).min(args.concurrency.max(1));
    let mut pool: Vec<SocialReadClient<Channel>> = Vec::with_capacity(pool_size as usize);
    for i in 0..pool_size {
        match connect(&args.target).await {
            Ok(c) => pool.push(c),
            Err(e) => {
                eprintln!("channel {i}: connect failed: {e}");
            }
        }
    }
    if pool.is_empty() {
        return Err("no channels could be established".into());
    }
    println!(
        "target={} concurrency={} duration={}s page_size={} channels={}",
        args.target, args.concurrency, args.duration, args.page_size, pool.len()
    );

    let mut handles = Vec::with_capacity(args.concurrency as usize);
    for uid in 0..args.concurrency {
        // Round-robin a cloned client (shares the pooled connection).
        let mut client = pool[(uid as usize) % pool.len()].clone();
        let feed_acc = feed_acc.clone();
        let profile_acc = profile_acc.clone();
        let post_acc = post_acc.clone();
        let page_size = args.page_size;
        let deadline = deadline;

        handles.push(tokio::spawn(async move {
            let mut cursor = String::new();
            let mut iter: u64 = 0;

            while Instant::now() < deadline {
                iter += 1;
                // Mix: mostly feed (the hot path), sprinkle profile + post.
                match iter % 10 {
                    0 | 1 => {
                        // GetProfile
                        let username = format!("user_{}", (iter as u32).wrapping_mul(2654435761) % 50000);
                        let now = Instant::now();
                        let ok = client
                            .get_profile(GetProfileRequest { username, viewer_username: String::new() })
                            .await
                            .is_ok();
                        profile_acc.record(now.elapsed().as_micros() as u64, ok);
                    }
                    2 => {
                        // GetPost — sample a real-ish id space by feeding first
                        // is expensive; just hit GetFeed's id via a fresh feed read.
                        let now = Instant::now();
                        let res = client
                            .get_feed(GetFeedRequest {
                                page: Some(Page { cursor: String::new(), limit: 1 }),
                                sort: 0,
                                viewer_username: String::new(),
                                author_username: String::new(),
                                group_slug: String::new(),
                                channel_slug: String::new(),
                            })
                            .await;
                        let ok = match res {
                            Ok(r) => {
                                // Now fetch the first post id for a real GetPost.
                                if let Some(p) = r.into_inner().posts.first() {
                                    let post_id = p.id.clone();
                                    client
                                        .get_post(GetPostRequest { id: post_id, viewer_username: String::new() })
                                        .await
                                        .is_ok()
                                } else {
                                    true
                                }
                            }
                            Err(_) => false,
                        };
                        post_acc.record(now.elapsed().as_micros() as u64, ok);
                    }
                    _ => {
                        // GetFeed — the page-1 hot path (cache-friendly) and
                        // a paginated deep read alternating, to exercise cursors.
                        let use_cursor = iter % 20 == 3 && !cursor.is_empty();
                        let page = Page {
                            cursor: if use_cursor { cursor.clone() } else { String::new() },
                            limit: page_size,
                        };
                        let now = Instant::now();
                        match client
                            .get_feed(GetFeedRequest {
                                page: Some(page),
                                sort: 1,
                                viewer_username: String::new(),
                                author_username: String::new(),
                                group_slug: String::new(),
                                channel_slug: String::new(),
                            })
                            .await
                        {
                            Ok(resp) => {
                                let inner = resp.into_inner();
                                if !inner.next_cursor.is_empty() {
                                    cursor = inner.next_cursor;
                                }
                                feed_acc.record(now.elapsed().as_micros() as u64, true);
                            }
                            Err(_) => feed_acc.record(now.elapsed().as_micros() as u64, false),
                        }
                    }
                }
                // Tiny pause so we model users, not a tight CPU spin. 1ms.
                sleep(Duration::from_millis(1)).await;
            }
        }));
    }

    for h in handles {
        let _ = h.await;
    }

    let secs = args.duration as f64;
    println!("\n=== RESULTS ({secs:.0}s) ===");
    feed_acc.report("GetFeed", secs);
    profile_acc.report("GetProfile", secs);
    post_acc.report("GetPost+Feed", secs);

    let total: u64 = feed_acc.count.load(Ordering::Relaxed)
        + profile_acc.count.load(Ordering::Relaxed)
        + post_acc.count.load(Ordering::Relaxed);
    let total_err: u64 = feed_acc.errors.load(Ordering::Relaxed)
        + profile_acc.errors.load(Ordering::Relaxed)
        + post_acc.errors.load(Ordering::Relaxed);
    println!(
        "\nTOTAL        reqs={total}  err={total_err}  aggregate_rps={:.0}",
        total as f64 / secs
    );

    Ok(())
}
