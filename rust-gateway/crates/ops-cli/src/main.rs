use clap::{Parser, Subcommand};
use ops_core::hardware;

#[derive(Parser)]
#[command(name = "ignite-ops")]
#[command(about = "PixelStack Enterprise Operations CLI", long_about = None)]
struct Cli {
    #[command(subcommand)]
    command: Commands,
}

#[derive(Subcommand)]
enum Commands {
    /// Check health of the whole system
    Health,
    /// Monitor real-time logs and metrics
    Monitor {
        #[arg(short, long)]
        follow: bool,
    },
    /// Run diagnostic tests on a specific service
    Diagnose {
        service: String,
    },
    /// Attempt to auto-repair common issues
    Heal,
    /// Generate unique hardware ID
    HardwareId,
    /// Validate license with Supabase
    ValidateLicense {
        license_key: String,
        supabase_url: String,
    },
}

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt::init();
    let cli = Cli::parse();
    let api_url = std::env::var("OPS_API_URL").unwrap_or_else(|_| "http://ops-center:10101".to_string());
    let client = reqwest::Client::new();

    match cli.command {
        Commands::Health => {
            println!("🔍 Checking PixelStack Enterprise Health...");
            let res = client.get(format!("{}/status", api_url)).send().await?;
            let status: serde_json::Value = res.json().await?;
            println!("System Status: {}", status["status"]);
            println!("Monitor: {}", status["name"]);
            println!("ID: {}", status["id"]);
        }
        Commands::Monitor { follow } => {
            println!("📊 Monitoring system... (follow: {})", follow);
            // logic for streaming metrics
        }
        Commands::Diagnose { service } => {
            println!("🩺 Running diagnostic on service: {}", service);
        }
        Commands::Heal => {
            println!("🩹 Attempting automated healing operations...");
        }
        Commands::HardwareId => {
            println!("🔐 Generating Hardware ID...");
            match hardware::generate_hardware_id() {
                Ok(id) => println!("Hardware ID: {}", id),
                Err(e) => println!("Error generating hardware ID: {}", e),
            }
        }
        Commands::ValidateLicense { license_key, supabase_url } => {
            println!("🔐 Validating License and Revealing Secret Key...");
            let secret_key = hardware::verify_license(&license_key, &supabase_url).await;
            println!("✅ License Valid! Secret Key: {}", secret_key.key);
        }
    }

    Ok(())
}
