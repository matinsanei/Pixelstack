//! Generated social.v1 types + client/server stubs.
//! Everything downstream imports from here — never hand-write message structs.

pub mod v1 {
    tonic::include_proto!("social.v1");
}

pub use v1::*;

/// Realtime WS/WebTransport wire types (`rt.v1`). Same structs serve
/// binary protobuf frames and JSON text frames (serde derives).
pub mod rt {
    tonic::include_proto!("rt.v1");
}
