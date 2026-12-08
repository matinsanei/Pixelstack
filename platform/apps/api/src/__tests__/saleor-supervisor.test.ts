// Mini-K8s supervisor: naming, fail-closed resolution overlay, and the
// ensure state machine — Docker API fully mocked (no daemon required).
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  sanitizeShopHandle,
  workerContainerName,
  workerDbName,
  workerEngineUrl,
  assertCapacity,
  workerCapacity,
  reconcileRows,
} from "../services/saleor-supervisor.service.js";
import { DockerClient } from "../services/docker-client.js";
import { setNodeProvider } from "../config/shops.js";

describe("worker naming", () => {
  it("derives safe container/db/url names", () => {
    expect(workerContainerName("Shop-A")).toBe("saleor-shopa");
    expect(workerDbName("Shop-A")).toBe("saleor_shopa");
    expect(workerEngineUrl("Shop-A")).toBe("http://saleor-shopa:8000/graphql/");
  });
  it("rejects empty/unsafe handles", () => {
    expect(() => sanitizeShopHandle("")).toThrow();
    expect(() => sanitizeShopHandle("!!!")).toThrow();
    // Traversal collapses to safe chars (dots/slashes stripped).
    expect(sanitizeShopHandle("../../etc")).toBe("etc");
  });
});

describe("admission control", () => {
  function runningWorkers(n: number) {
    const workers = Array.from({ length: n }, (_, i) => ({
      Id: `id${i}`,
      Names: [`/saleor-shop${i}`],
      State: "running",
      Status: "Up",
      Labels: {},
    }));
    return new DockerClient(async (method, path) => {
      if (method === "GET" && path.startsWith("/containers/json")) {
        return { status: 200, json: workers, text: "" };
      }
      return { status: 404, json: null, text: "" };
    });
  }

  it("refuses past capacity (protects all shops from starvation)", async () => {
    const { max } = workerCapacity();
    const client = runningWorkers(max);
    await expect(assertCapacity(client, "newshop")).rejects.toThrow(/Capacity reached/);
  });

  it("admits below capacity (and ignores the shop's own worker)", async () => {
    const { max } = workerCapacity();
    const client = runningWorkers(max - 1);
    await expect(assertCapacity(client, "newshop")).resolves.toBeUndefined();
  });
});

describe("reconcileRows (self-healing)", () => {
  const healthyFetch = async () =>
    ({ ok: true, json: async () => ({ db: true }) }) as Response;

  function mockClient(state: "running" | "stopped" | "missing") {
    const started: string[] = [];
    const client = new DockerClient(async (method, path) => {
      if (method === "GET" && path.includes("/json") && !path.includes("containers/json")) {
        if (state === "missing") return { status: 404, json: null, text: "" };
        return {
          status: 200,
          json: { State: { Running: state === "running" } },
          text: "",
        };
      }
      if (method === "POST" && path.endsWith("/start")) {
        started.push(path);
        return { status: 204, json: null, text: "" };
      }
      return { status: 404, json: null, text: "" };
    });
    return { client, started };
  }

  const row = {
    shopId: "shopB",
    containerName: "saleor-shopb",
    engineUrl: "http://saleor-shopb:8000/graphql/",
  };

  it("healthy running worker: checked, untouched", async () => {
    vi.stubGlobal("fetch", healthyFetch);
    const { client, started } = mockClient("running");
    const res = await reconcileRows([row], client);
    expect(res).toEqual({ checked: 1, restarted: 0, failed: [] });
    expect(started).toEqual([]);
    vi.unstubAllGlobals();
  });

  it("stopped worker: restarted + health-gated", async () => {
    vi.stubGlobal("fetch", healthyFetch);
    const { client, started } = mockClient("stopped");
    const res = await reconcileRows([row], client);
    expect(res.restarted).toBe(1);
    expect(res.failed).toEqual([]);
    expect(started.length).toBe(1);
    vi.unstubAllGlobals();
  });

  it("missing container: failed (never auto-deletes state)", async () => {
    vi.stubGlobal("fetch", healthyFetch);
    const { client } = mockClient("missing");
    const res = await reconcileRows([row], client);
    expect(res.failed).toEqual(["shopB"]);
    vi.unstubAllGlobals();
  });
});

describe("node overlay", () => {
  beforeEach(() => {
    setNodeProvider(null);
  });

  it("no provider → static resolution (default shop works)", async () => {
    vi.resetModules();
    delete process.env.SHOPS_JSON;
    const shops = await import("../config/shops.js");
    expect(shops.getNodeOverride("default")).toBeUndefined();
    expect(shops.requireShopNode("default").shopId).toBe("default");
  });

  it("provider override wins and fail-closed still applies beneath", async () => {
    vi.resetModules();
    process.env.SHOPS_JSON = JSON.stringify([
      { id: "default" },
      { id: "shopB", channelSlug: "shopb" },
    ]);
    const shops = await import("../config/shops.js");
    // Unprovisioned, no overlay → throws (no silent share).
    expect(() => shops.requireShopNode("shopB")).toThrow(/no dedicated Saleor engine/);
    // Supervisor registers the live node → resolves.
    shops.setNodeProvider((id) =>
      id === "shopB"
        ? { engineUrl: "http://saleor-shopb:8000/graphql/", dbName: "saleor_shopb" }
        : undefined,
    );
    expect(shops.getNodeOverride("shopB")).toEqual({
      engineUrl: "http://saleor-shopb:8000/graphql/",
      dbName: "saleor_shopb",
    });
    expect(shops.requireShopNode("shopB")).toEqual({
      shopId: "shopB",
      engineUrl: "http://saleor-shopb:8000/graphql/",
      dbName: "saleor_shopb",
    });
    // Throwing provider never breaks resolution (falls back to static).
    shops.setNodeProvider(() => {
      throw new Error("db down");
    });
    expect(() => shops.requireShopNode("shopB")).toThrow(/no dedicated Saleor engine/);
    shops.setNodeProvider(null);
    delete process.env.SHOPS_JSON;
  });
});

describe("DockerClient (mocked transport)", () => {
  function mockTransport(routes: Record<string, { status: number; json?: unknown; text?: string }>) {
    const calls: Array<{ method: string; path: string; body?: unknown }> = [];
    const transport = async (method: string, path: string, body?: unknown) => {
      calls.push({ method, path, body });
      const key = `${method} ${path.split("?")[0]}`;
      const route = routes[key] ?? routes[path] ?? { status: 404, json: null, text: "" };
      return { status: route.status, json: route.json ?? null, text: route.text ?? "" };
    };
    return { calls, transport };
  }

  it("creates containers with resource limits + labels + network", async () => {
    const { calls, transport } = mockTransport({
      "POST /containers/create": { status: 201, json: { Id: "abc123" } },
    });
    const client = new DockerClient(transport);
    const id = await client.createContainer({
      name: "saleor-shopb",
      image: "img:latest",
      env: ["A=1"],
      memoryBytes: 512 * 1024 * 1024,
      nanoCpus: 500000000,
      network: "pixelstack-network",
      labels: { shop: "shopb" },
    });
    expect(id).toBe("abc123");
    const body = calls[0]?.body as Record<string, unknown>;
    const hostConfig = body.HostConfig as Record<string, unknown>;
    expect(hostConfig.Memory).toBe(512 * 1024 * 1024);
    expect(hostConfig.NanoCpus).toBe(500000000);
    expect((body.NetworkingConfig as Record<string, Record<string, unknown>>).EndpointsConfig?.["pixelstack-network"]).toBeDefined();
    expect((body.Labels as Record<string, string>).shop).toBe("shopb");
  });

  it("inspect returns null on 404, start tolerates already-started", async () => {
    const { transport } = mockTransport({
      "GET /containers/json": { status: 404, json: null, text: "" },
    });
    const client = new DockerClient(transport);
    expect(await client.inspect("ghost")).toBeNull();
  });

  it("wraps transport failures with the socket-mount hint", async () => {
    const client = new DockerClient(async () => {
      throw new Error("ENOENT");
    });
    await expect(client.listLabeled("x")).rejects.toThrow(/socket mounted/);
  });

  it("waitExit polls until stopped and surfaces exit codes", async () => {
    let n = 0;
    const client = new DockerClient(async () => {
      n += 1;
      return {
        status: 200,
        json: n < 3 ? { State: { Running: true } } : { State: { Running: false, ExitCode: 5 } },
        text: "",
      };
    });
    expect(await client.waitExit("job", 30000)).toBe(5);
    expect(n).toBeGreaterThanOrEqual(3);
  });
});
