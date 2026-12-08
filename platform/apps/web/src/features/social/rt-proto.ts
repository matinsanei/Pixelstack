/**
 * Minimal protobuf reader for rt.v1 ServerFrame decoding.
 * The realtime server always sends BINARY frames (prost encode_to_vec),
 * even on WS — so the web client must decode protobuf. Only the wire
 * types the protocol uses are implemented (varint + length-delimited);
 * unknown fields are skipped, so the decoder survives schema additions.
 * Field numbers mirror crates/proto/proto/realtime.proto exactly.
 */

export interface RtMsg {
  id: string;
  from: string;
  to: string;
  body: string;
  url: string;
  thumbUrl: string;
  spoiler: boolean;
  edited: boolean;
  createdAtMs: number;
  clientId: string;
  durationMs: number;
  /** "" = DM pair. "g:{slug}" / "c:{slug}" = room thread. */
  room: string;
}

export type RtFrame =
  | { type: "connected"; serverTimeMs: number; missed: RtMsg[]; resumed: boolean; unreadTotal: number }
  | { type: "msg"; msg: RtMsg }
  | { type: "typing"; from: string; room: string; action: number }
  | { type: "presence"; user: string; online: boolean }
  | { type: "read"; by: string; upToId: string }
  | { type: "reaction"; messageId: string; from: string; reactions: { emoji: string; count: number; chosen: boolean }[]; room: string }
  | { type: "sendAck"; reqId: string; clientId: string; msg: RtMsg | null; deduped: boolean }
  | { type: "error"; code: number; message: string; retryable: boolean; reqId: string }
  | { type: "pong"; serverTimeMs: number }
  | { type: "unknown"; field: number };

class Reader {
  private pos = 0;
  constructor(private readonly buf: Uint8Array) {}

  eof(): boolean {
    return this.pos >= this.buf.length;
  }

  /** varint → Number (exact to 2^53; protocol values are ms/small). */
  varint(): number {
    let result = 0;
    let shift = 0;
    for (;;) {
      if (this.pos >= this.buf.length) throw new Error("truncated varint");
      const b = this.buf[this.pos++]!;
      result += (b & 0x7f) * 2 ** shift;
      if ((b & 0x80) === 0) return result;
      shift += 7;
      if (shift > 63) throw new Error("varint overflow");
    }
  }

  bytes(): Uint8Array {
    const n = this.varint();
    if (this.pos + n > this.buf.length) throw new Error("truncated bytes");
    const out = this.buf.subarray(this.pos, this.pos + n);
    this.pos += n;
    return out;
  }

  str(): string {
    return new TextDecoder().decode(this.bytes());
  }

  bool(): boolean {
    return this.varint() !== 0;
  }

  skip(wire: number): void {
    if (wire === 0) void this.varint();
    else if (wire === 1) this.pos += 8;
    else if (wire === 2) void this.bytes();
    else if (wire === 5) this.pos += 4;
    else throw new Error(`unsupported wire type ${wire}`);
  }
}

function readMsg(r: Reader): RtMsg {
  const m: RtMsg = {
    id: "", from: "", to: "", body: "", url: "", thumbUrl: "",
    spoiler: false, edited: false, createdAtMs: 0, clientId: "", durationMs: 0, room: "",
  };
  while (!r.eof()) {
    const tag = r.varint();
    const field = tag >>> 3;
    const wire = tag & 7;
    switch (field) {
      case 1: m.id = r.str(); break;
      case 2: m.from = r.str(); break;
      case 3: m.to = r.str(); break;
      case 4: m.body = r.str(); break;
      case 5: m.url = r.str(); break;
      case 6: m.thumbUrl = r.str(); break;
      case 7: m.spoiler = r.bool(); break;
      case 8: m.edited = r.bool(); break;
      case 9: m.createdAtMs = r.varint(); break;
      case 10: m.clientId = r.str(); break;
      case 11: m.durationMs = r.varint(); break;
      case 13: m.room = r.str(); break;
      default: r.skip(wire); break; // 12 reactions[] — thread refetch brings them
    }
  }
  return m;
}

/** Decode one binary ServerFrame. Null on truncated/garbage input. */
export function decodeServerFrame(input: ArrayBuffer | Uint8Array): RtFrame | null {  try {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    const r = new Reader(bytes);
    while (!r.eof()) {
      const tag = r.varint();
      const field = tag >>> 3;
      const wire = tag & 7;
      if (wire !== 2) {
        r.skip(wire);
        continue;
      }
      const sub = new Reader(r.bytes());
      switch (field) {
        case 1: {
          // Connected
          let serverTimeMs = 0;
          const missed: RtMsg[] = [];
          let resumed = false;
          let unreadTotal = 0;
          while (!sub.eof()) {
            const t = sub.varint();
            const f = t >>> 3;
            const w = t & 7;
            if (f === 1 && w === 0) serverTimeMs = sub.varint();
            else if (f === 2 && w === 2) missed.push(readMsg(new Reader(sub.bytes())));
            else if (f === 3 && w === 0) resumed = sub.bool();
            else if (f === 4 && w === 0) unreadTotal = sub.varint();
            else sub.skip(w);
          }
          return { type: "connected", serverTimeMs, missed, resumed, unreadTotal };
        }
        case 2:
          return { type: "msg", msg: readMsg(sub) };
        case 6: {
          // SendAck{req_id=1, client_id=2, msg=3, deduped=4} — resolves the
          // in-flight socket send (parity with the REST POST response).
          let reqId = "";
          let clientId = "";
          let msg: RtMsg | null = null;
          let deduped = false;
          while (!sub.eof()) {
            const t = sub.varint();
            const f = t >>> 3;
            const w = t & 7;
            if (f === 1 && w === 2) reqId = sub.str();
            else if (f === 2 && w === 2) clientId = sub.str();
            else if (f === 3 && w === 2) msg = readMsg(new Reader(sub.bytes()));
            else if (f === 4 && w === 0) deduped = sub.bool();
            else sub.skip(w);
          }
          if (!msg) msg = null;
          return { type: "sendAck", reqId, clientId, msg, deduped };
        }
        case 3: {
          let from = "";
          let room = "";
          let action = 0;
          while (!sub.eof()) {
            const t = sub.varint();
            const f = t >>> 3;
            const w = t & 7;
            if (f === 1 && w === 2) from = sub.str();
            else if (f === 2 && w === 2) room = sub.str();
            else if (f === 3 && w === 0) action = sub.varint();
            else sub.skip(w);
          }
          return { type: "typing", from, room, action };
        }
        case 4: {
          let user = "";
          let online = false;
          while (!sub.eof()) {
            const t = sub.varint();
            const f = t >>> 3;
            const w = t & 7;
            if (f === 1 && w === 2) user = sub.str();
            else if (f === 2 && w === 0) online = sub.bool();
            else sub.skip(w);
          }
          return { type: "presence", user, online };
        }
        case 5: {
          let by = "";
          let upToId = "";
          while (!sub.eof()) {
            const t = sub.varint();
            const f = t >>> 3;
            const w = t & 7;
            if (f === 1 && w === 2) by = sub.str();
            else if (f === 2 && w === 2) upToId = sub.str();
            else sub.skip(w);
          }
          return { type: "read", by, upToId };
        }
        case 8: {
          let serverTimeMs = 0;
          while (!sub.eof()) {
            const t = sub.varint();
            if ((t >>> 3) === 1 && (t & 7) === 0) serverTimeMs = sub.varint();
            else sub.skip(t & 7);
          }
          return { type: "pong", serverTimeMs };
        }
        case 9: {
          let code = 0;
          let message = "";
          let retryable = false;
          let reqId = "";
          while (!sub.eof()) {
            const t = sub.varint();
            const f = t >>> 3;
            const w = t & 7;
            if (f === 1 && w === 0) code = sub.varint();
            else if (f === 2 && w === 2) message = sub.str();
            else if (f === 3 && w === 0) retryable = sub.bool();
            else if (f === 4 && w === 2) reqId = sub.str();
            else sub.skip(w);
          }
          return { type: "error", code, message, retryable, reqId };
        }
        case 14: {
          // ReactionEv: ids + (viewer-relative when the fan computed them)
          // reactions summary + room id. Room clients patch their cache
          // directly from this frame — zero refetch.
          let messageId = "";
          let from = "";
          let room = "";
          const reactions: { emoji: string; count: number; chosen: boolean }[] = [];
          while (!sub.eof()) {
            const t = sub.varint();
            const f = t >>> 3;
            const w = t & 7;
            if (f === 1 && w === 2) messageId = sub.str();
            else if (f === 2 && w === 2) from = sub.str();
            else if (f === 3 && w === 2) {
              const rr = new Reader(sub.bytes());
              let emoji = "";
              let count = 0;
              let chosen = false;
              while (!rr.eof()) {
                const t2 = rr.varint();
                const f2 = t2 >>> 3;
                const w2 = t2 & 7;
                if (f2 === 1 && w2 === 2) emoji = rr.str();
                else if (f2 === 2 && w2 === 0) count = rr.varint();
                else if (f2 === 3 && w2 === 0) chosen = rr.bool();
                else rr.skip(w2);
              }
              reactions.push({ emoji, count, chosen });
            }
            else if (f === 4 && w === 2) room = sub.str();
            else sub.skip(w);
          }
          return { type: "reaction", messageId, from, reactions, room };
        }
        default:
          // SendAck(6), HistoryRes(7), voice(10-12): never requested — ignore.
          return { type: "unknown", field };
      }
    }
    return null;
  } catch {
    return null;
  }
}

// ── minimal protobuf ENCODER (client → server) ──────────────────────────
// Outbound used to be JSON text, but prost's serde JSON shape (enum tag
// casing, required scalars) caused two silent-close incidents — the server
// closes without a word when the first frame isn't a decodable Connect.
// Binary frames carry field NUMBERS straight from realtime.proto, so there
// is nothing to guess: ClientFrame.connect = 1, heartbeat = 4;
// Connect.ticket = 1, device_id = 2, after_id = 3, link = 4.

function encVarint(n: number, out: number[]): void {
  let v = Math.floor(n);
  for (;;) {
    const b = v % 128;
    v = Math.floor(v / 128);
    if (v === 0) {
      out.push(b);
      return;
    }
    out.push(b | 0x80);
  }
}

function encBytes(field: number, data: Uint8Array, out: number[]): void {
  out.push((field << 3) | 2);
  encVarint(data.length, out);
  for (const b of data) out.push(b);
}

function encStr(field: number, s: string, out: number[]): void {
  encBytes(field, new TextEncoder().encode(s), out);
}

/** Binary ClientFrame{connect} — send as the FIRST frame, thenHeartbeat. */
export function encodeConnect(ticket: string, deviceId: string, afterId: string, link = 1): Uint8Array<ArrayBuffer> {
  const inner: number[] = [];
  encStr(1, ticket, inner);
  encStr(2, deviceId, inner);
  encStr(3, afterId, inner);
  inner.push((4 << 3) | 0);
  encVarint(link, inner);
  const out: number[] = [];
  encBytes(1, new Uint8Array(inner), out);
  return new Uint8Array(out);
}

/** Binary ClientFrame{heartbeat} (empty submessage). */
export function encodeHeartbeat(): Uint8Array<ArrayBuffer> {
  return new Uint8Array([(4 << 3) | 2, 0]);
}

/** Binary ClientFrame{send_msg} — text over the socket: no HTTP round-trip,
 * no REST rate budget, millisecond ack via SendAck{req_id}. `target` is a
 * DM username OR a room id ("g:{slug}" | "c:{slug}"). */
export function encodeSendMsg(target: string, body: string, clientId: string, reqId: string): Uint8Array<ArrayBuffer> {
  const inner: number[] = [];
  encStr(1, clientId, inner);
  const isRoom = /^(g|c):[a-z0-9-]{1,60}$/.test(target);
  // DM: `to` carries the username; rooms: `room` carries the id (to forgoes).
  if (isRoom) encStr(6, target, inner);
  else encStr(2, target, inner);
  encStr(3, body, inner);
  encStr(4, reqId, inner);
  const out: number[] = [];
  encBytes(2, new Uint8Array(inner), out);
  return new Uint8Array(out);
}

/** Binary ClientFrame{typing} — DM or room typing over the socket.
 * action (Telegram SendAction parity): 0 typing, 1 recording a voice note,
 * 2 uploading a photo, 3 uploading audio, 4 uploading a file. */
export const TYPING_ACTION = { TYPING: 0, RECORDING: 1, UPLOAD_PHOTO: 2, UPLOAD_AUDIO: 3, UPLOAD_FILE: 4 } as const;
export function encodeTyping(target: string, action = 0): Uint8Array<ArrayBuffer> {
  const inner: number[] = [];
  const isRoom = /^(g|c):[a-z0-9-]{1,60}$/.test(target);
  if (isRoom) encStr(2, target, inner);
  else encStr(1, target, inner);
  if (action) {
    // varint field 3 — typed actions are small ints.
    encVarint(3 << 3, inner);
    encVarint(action, inner);
  }
  const out: number[] = [];
  encBytes(3, new Uint8Array(inner), out);
  return new Uint8Array(out);
}
