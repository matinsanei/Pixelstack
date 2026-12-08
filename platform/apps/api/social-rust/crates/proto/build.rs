fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Vendored protoc — no system dependency, matches the saleor-rust build
    // so CI and the dev box compile identically.
    let protoc = protoc_bin_vendored::protoc_bin_path()?;
    std::env::set_var("PROTOC", protoc);

    tonic_build::configure()
        .build_server(true)
        .build_client(true)
        .compile_protos(&["proto/social.proto"], &["proto"])?;

    // Realtime WS/WT wire protocol. Plain prost (no tonic service) +
    // serde derives so the same structs serve binary protobuf frames and
    // JSON text frames without hand-written DTOs.
    let mut rt_config = prost_build::Config::new();
    rt_config
        .type_attribute(".", "#[derive(serde::Serialize, serde::Deserialize)]")
        .compile_protos(&["proto/realtime.proto"], &["proto"])?;

    println!("cargo:rerun-if-changed=proto/social.proto");
    println!("cargo:rerun-if-changed=proto/realtime.proto");
    Ok(())
}
