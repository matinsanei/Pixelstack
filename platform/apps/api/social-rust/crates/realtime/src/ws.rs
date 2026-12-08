//! WebSocket transport adapter (universal fallback).
//!
//! Binary WS frames = raw protobuf ClientFrame/ServerFrame.
//! Text WS frames = same structs as JSON. The session core decides;
//! this file only moves bytes.

use async_trait::async_trait;
use axum::extract::ws::{Message, WebSocket};
use bytes::Bytes;
use futures::{SinkExt, StreamExt};

use crate::session::{Inbound, Transport};

pub struct WsTransport {
    sink: futures::stream::SplitSink<WebSocket, Message>,
    stream: futures::stream::SplitStream<WebSocket>,
}

impl WsTransport {
    pub fn new(socket: WebSocket) -> Self {
        let (sink, stream) = socket.split();
        Self { sink, stream }
    }
}

#[async_trait]
impl Transport for WsTransport {
    async fn recv(&mut self) -> Option<Inbound> {
        loop {
            match self.stream.next().await? {
                Ok(Message::Binary(b)) => return Some(Inbound::Binary(b.to_vec())),
                Ok(Message::Text(t)) => return Some(Inbound::Text(t.to_string())),
                // Ping/Pong/Close are transport housekeeping: axum replies
                // to Ping automatically; Close ends the stream (None below).
                Ok(Message::Ping(_)) | Ok(Message::Pong(_)) => continue,
                Ok(Message::Close(_)) | Err(_) => return None,
            }
        }
    }

    async fn send(&mut self, bytes: Bytes, _prefer_unreliable: bool) -> Result<(), String> {
        self.sink
            .send(Message::Binary(bytes))
            .await
            .map_err(|e| e.to_string())
    }
}
