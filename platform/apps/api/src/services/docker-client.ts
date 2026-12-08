// src/services/docker-client.ts
//
// Minimal Docker Engine API client over the unix socket — the mini-K8s
// substrate for per-shop Saleor workers. Zero new dependencies (plain
// node:http). Requires /var/run/docker.sock mounted into custom-api
// (see docker-compose.yml; Traefik already mounts it read-only, the
// supervisor needs read-write).
//
// Test seam: every method funnels through `request()`, which accepts an
// injected transport — unit tests run fully mocked, no daemon required.

import * as http from "http";
import { logger } from "../utils/logger.js";

export interface ContainerSummary {
  Id: string;
  Names: string[];
  State: string;
  Status: string;
  Labels: Record<string, string>;
}

export interface ContainerDetails {
  Id: string;
  Name: string;
  State: { Running: boolean; Status: string; ExitCode: number; Health?: { Status: string } };
  Config: { Image: string; Env: string[]; Labels: Record<string, string> };
  NetworkSettings: { Networks: Record<string, { IPAddress: string }> };
}

export interface CreateContainerOptions {
  name: string;
  image: string;
  env: string[];
  memoryBytes: number;
  nanoCpus: number;
  network: string;
  labels: Record<string, string>;
  volumes?: string[];
  command?: string[];
  entrypoint?: string[];
}

export type DockerTransport = (
  method: string,
  path: string,
  body?: unknown,
) => Promise<{ status: number; json: unknown; text: string }>;

function socketPath(): string {
  return process.env.DOCKER_SOCKET || "/var/run/docker.sock";
}

async function httpTransport(
  method: string,
  path: string,
  body?: unknown,
): Promise<{ status: number; json: unknown; text: string }> {
  const payload = body === undefined ? undefined : JSON.stringify(body);
  const options: http.RequestOptions = {
    socketPath: socketPath(),
    path: `/v1.43${path}`,
    method,
    headers: {
      "Content-Type": "application/json",
      ...(payload ? { "Content-Length": Buffer.byteLength(payload) } : {}),
    },
    timeout: 30000,
  };
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        let json: unknown = null;
        try {
          json = text ? JSON.parse(text) : null;
        } catch {
          // Plain-text responses (logs) stay in `text`.
        }
        resolve({ status: res.statusCode ?? 0, json, text });
      });
    });
    req.on("timeout", () => req.destroy(new Error("Docker API timeout")));
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

export class DockerClient {
  constructor(private transport: DockerTransport = httpTransport) {}

  private async call(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<{ status: number; json: unknown; text: string }> {
    try {
      return await this.transport(method, path, body);
    } catch (error) {
      throw new Error(
        `Docker API unreachable (${socketPath()}): ${error instanceof Error ? error.message : String(error)}. ` +
          `Is the socket mounted into custom-api?`,
      );
    }
  }

  /** All containers carrying a label (e.g. managed workers). */
  async listLabeled(label: string, value?: string): Promise<ContainerSummary[]> {
    const filter = value === undefined ? [label] : [`${label}=${value}`];
    const { status, json } = await this.call(
      "GET",
      `/containers/json?all=1&filters=${encodeURIComponent(JSON.stringify({ label: filter }))}`,
    );
    if (status !== 200) throw new Error(`Docker list failed: HTTP ${status}`);
    return (json ?? []) as ContainerSummary[];
  }

  async inspect(nameOrId: string): Promise<ContainerDetails | null> {
    const { status, json } = await this.call(
      "GET",
      `/containers/${encodeURIComponent(nameOrId)}/json`,
    );
    if (status === 404) return null;
    if (status !== 200) throw new Error(`Docker inspect failed: HTTP ${status}`);
    return json as ContainerDetails;
  }

  async imageExists(image: string): Promise<boolean> {
    const { status } = await this.call(
      "GET",
      `/images/${encodeURIComponent(image)}/json`,
    );
    return status === 200;
  }

  async createContainer(opts: CreateContainerOptions): Promise<string> {
    const { status, json } = await this.call(
      "POST",
      `/containers/create?name=${encodeURIComponent(opts.name)}`,
      {
        Image: opts.image,
        Env: opts.env,
        Cmd: opts.command,
        Entrypoint: opts.entrypoint,
        Labels: opts.labels,
        HostConfig: {
          Memory: opts.memoryBytes,
          NanoCpus: opts.nanoCpus,
          RestartPolicy: { Name: "unless-stopped" },
          Binds: opts.volumes,
        },
        NetworkingConfig: {
          EndpointsConfig: { [opts.network]: {} },
        },
      },
    );
    if (status !== 201) {
      throw new Error(
        `Docker create '${opts.name}' failed: HTTP ${status} ${(json as { message?: string })?.message ?? ""}`,
      );
    }
    const id = (json as { Id?: string })?.Id;
    if (!id) throw new Error(`Docker create '${opts.name}' returned no Id`);
    logger.info(`[Docker] Container created: ${opts.name} (${id.slice(0, 12)})`);
    return id;
  }

  async start(nameOrId: string): Promise<void> {
    const { status } = await this.call(
      "POST",
      `/containers/${encodeURIComponent(nameOrId)}/start`,
    );
    if (status !== 204 && status !== 304) {
      throw new Error(`Docker start failed: HTTP ${status}`);
    }
  }

  async stop(nameOrId: string, timeoutSec = 15): Promise<void> {
    const { status } = await this.call(
      "POST",
      `/containers/${encodeURIComponent(nameOrId)}/stop?t=${timeoutSec}`,
    );
    if (status !== 204 && status !== 304) {
      throw new Error(`Docker stop failed: HTTP ${status}`);
    }
  }

  async remove(nameOrId: string, force = false): Promise<void> {
    const { status } = await this.call(
      "DELETE",
      `/containers/${encodeURIComponent(nameOrId)}?force=${force ? 1 : 0}`,
    );
    if (status !== 204 && status !== 404) {
      throw new Error(`Docker remove failed: HTTP ${status}`);
    }
  }

  /** Wait for a one-off container to exit; returns its exit code. */
  async waitExit(nameOrId: string, timeoutMs = 600000): Promise<number> {
    const started = Date.now();
    for (;;) {
      const info = await this.inspect(nameOrId);
      if (!info) throw new Error(`Container '${nameOrId}' vanished while waiting`);
      if (!info.State.Running) return info.State.ExitCode ?? -1;
      if (Date.now() - started > timeoutMs) {
        throw new Error(`Timed out waiting for container '${nameOrId}' to exit`);
      }
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  async logs(nameOrId: string, tail = 50): Promise<string> {
    const { status, text } = await this.call(
      "GET",
      `/containers/${encodeURIComponent(nameOrId)}/logs?stdout=1&stderr=1&tail=${tail}`,
    );
    if (status !== 200) throw new Error(`Docker logs failed: HTTP ${status}`);
    // Multiplexed stream framing (8-byte headers) — strip non-printables crudely.
    return text.replace(/[^\x09\x0a\x0d\x20-\x7e\u0080-\uffff]/g, "").slice(-4000);
  }
}

export const dockerClient = new DockerClient();
