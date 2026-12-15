import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach, vi } from "vitest";
import http from "http";
import path from "path";
import fs from "fs-extra";
import { createSanityLoader } from "../lib/index.js";

const testRoot = path.resolve("./tests/.assets-test");
const assetsDir = path.join(testRoot, "assets");
const cacheDir = path.join(testRoot, "cache");

let server;
let baseUrl;
let requestCounts;
let routes;

function createMockClient(fetchImpl = () => Promise.resolve([ { _id: "1" } ])) {
  return {
    fetch: vi.fn(fetchImpl),
    config: () => ({ projectId: "test-project", dataset: "test-dataset" })
  };
}

beforeAll(async () => {
  requestCounts = new Map();
  routes = new Map();

  server = http.createServer((req, res) => {
    const reqPath = new URL(req.url, "http://127.0.0.1").pathname;
    requestCounts.set(reqPath, (requestCounts.get(reqPath) || 0) + 1);

    const handler = routes.get(reqPath);
    if (handler) {
      handler(req, res);
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not Found");
  });

  await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });

  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${ port }`;
});

afterAll(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await fs.remove(testRoot);
});

beforeEach(async () => {
  requestCounts.clear();
  routes.clear();
  await fs.remove(testRoot);
  await fs.ensureDir(assetsDir);
});

afterEach(async () => {
  await fs.remove(testRoot);
});

describe("utils.clearAssets()", () => {
  it("should remove files and subdirectories while preserving .gitkeep by default", async () => {
    await fs.writeFile(path.join(assetsDir, ".gitkeep"), "");
    await fs.writeFile(path.join(assetsDir, "stale.png"), "old");
    await fs.ensureDir(path.join(assetsDir, "nested"));
    await fs.writeFile(path.join(assetsDir, "nested", "old.pdf"), "old-pdf");

    const loader = createSanityLoader({
      client: createMockClient(),
      paths: { assets: assetsDir, assetsPublic: "/assets", cache: cacheDir }
    });

    const removedCount = await loader.utils.clearAssets();

    expect(removedCount).toBe(2);
    expect(await fs.pathExists(path.join(assetsDir, ".gitkeep"))).toBe(true);
    expect(await fs.pathExists(path.join(assetsDir, "stale.png"))).toBe(false);
    expect(await fs.pathExists(path.join(assetsDir, "nested"))).toBe(false);
  });

  it("should respect configured preserveAssetFiles and per-call preserve overrides", async () => {
    await fs.writeFile(path.join(assetsDir, ".gitkeep"), "");
    await fs.writeFile(path.join(assetsDir, "README.md"), "keep me");
    await fs.writeFile(path.join(assetsDir, "stale.jpg"), "delete me");

    const loader = createSanityLoader({
      client: createMockClient(),
      paths: { assets: assetsDir, assetsPublic: "/assets", cache: cacheDir },
      preserveAssetFiles: [ ".gitkeep", "README.md" ]
    });

    const removed1 = await loader.utils.clearAssets();
    expect(removed1).toBe(1);
    expect(await fs.pathExists(path.join(assetsDir, ".gitkeep"))).toBe(true);
    expect(await fs.pathExists(path.join(assetsDir, "README.md"))).toBe(true);
    expect(await fs.pathExists(path.join(assetsDir, "stale.jpg"))).toBe(false);

    // Per-call override can preserve a different set (including empty array)
    const removed2 = await loader.utils.clearAssets({ preserve: [ ".gitkeep" ] });
    expect(removed2).toBe(1);
    expect(await fs.pathExists(path.join(assetsDir, ".gitkeep"))).toBe(true);
    expect(await fs.pathExists(path.join(assetsDir, "README.md"))).toBe(false);
  });

  it("should return 0 cleanly when paths.assets is missing or does not exist", async () => {
    const missingDirLoader = createSanityLoader({
      client: createMockClient(),
      paths: { assets: path.join(testRoot, "does-not-exist"), assetsPublic: "/assets" }
    });
    expect(await missingDirLoader.utils.clearAssets()).toBe(0);

    const noPathLoader = createSanityLoader({
      client: createMockClient(),
      paths: { cache: cacheDir }
    });
    expect(await noPathLoader.utils.clearAssets()).toBe(0);
  });
});

describe("clearAssetsOnStart option", () => {
  it("should not clear assets by default (clearAssetsOnStart: false)", async () => {
    await fs.writeFile(path.join(assetsDir, "existing.txt"), "keep");

    const loader = createSanityLoader({
      client: createMockClient(),
      paths: { assets: assetsDir, assetsPublic: "/assets", cache: cacheDir },
      cacheEnabled: false
    });

    const run = loader.defineLoader({ query: "*[_type == 'post']" });
    await run();

    expect(await fs.pathExists(path.join(assetsDir, "existing.txt"))).toBe(true);
  });

  it("should clear assets only once across concurrent loaders and preserve configured files", async () => {
    await fs.writeFile(path.join(assetsDir, ".gitkeep"), "");
    await fs.writeFile(path.join(assetsDir, "keep-custom.txt"), "keep");
    await fs.writeFile(path.join(assetsDir, "stale-old.zip"), "stale");

    const client = createMockClient(async (query) => {
      // Stagger query completion to test concurrent cleanup synchronization
      await new Promise((resolve) => setTimeout(resolve, query === "q1" ? 10 : 30));
      return { query };
    });

    const loader = createSanityLoader({
      client,
      paths: { assets: assetsDir, assetsPublic: "/assets", cache: cacheDir },
      cacheEnabled: false,
      clearAssetsOnStart: true,
      preserveAssetFiles: [ ".gitkeep", "keep-custom.txt" ]
    });

    const loader1 = loader.defineLoader({
      query: "q1",
      async transform(res) {
        await fs.writeFile(path.join(assetsDir, "generated-1.zip"), "zip-1");
        return res;
      }
    });

    const loader2 = loader.defineLoader({
      query: "q2",
      async transform(res) {
        await fs.writeFile(path.join(assetsDir, "generated-2.zip"), "zip-2");
        return res;
      }
    });

    await Promise.all([ loader1(), loader2() ]);

    expect(await fs.pathExists(path.join(assetsDir, ".gitkeep"))).toBe(true);
    expect(await fs.pathExists(path.join(assetsDir, "keep-custom.txt"))).toBe(true);
    expect(await fs.pathExists(path.join(assetsDir, "stale-old.zip"))).toBe(false);
    expect(await fs.pathExists(path.join(assetsDir, "generated-1.zip"))).toBe(true);
    expect(await fs.pathExists(path.join(assetsDir, "generated-2.zip"))).toBe(true);
  });

  it("should not clear paths.assets when Sanity fetch rejects (offline/DNS safety)", async () => {
    await fs.writeFile(path.join(assetsDir, "existing.pdf"), "important-local-asset");

    const client = createMockClient(async () => {
      throw new Error("getaddrinfo ENOTFOUND example.api.sanity.io");
    });

    const loader = createSanityLoader({
      client,
      paths: { assets: assetsDir, assetsPublic: "/assets", cache: cacheDir },
      cacheEnabled: false,
      clearAssetsOnStart: true
    });

    const run = loader.defineLoader({ query: "*[_type == 'post']" });

    await expect(run()).rejects.toThrow("ENOTFOUND");
    expect(await fs.pathExists(path.join(assetsDir, "existing.pdf"))).toBe(true);
  });
});

describe("utils.saveAsset() and utils.getSavedAssets()", () => {
  it("should skip existing files when cacheEnabled is true and overwrite when explicitly requested", async () => {
    routes.set("/doc.txt", (_req, res) => {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end("fresh-content");
    });

    await fs.writeFile(path.join(assetsDir, "doc.txt"), "cached-content");

    const loader = createSanityLoader({
      client: createMockClient(),
      paths: { assets: assetsDir, assetsPublic: "/assets", cache: cacheDir },
      cacheEnabled: true
    });

    const publicPath1 = await loader.utils.saveAsset(`${ baseUrl }/doc.txt`);
    expect(publicPath1).toBe("/assets/doc.txt");
    expect(await fs.readFile(path.join(assetsDir, "doc.txt"), "utf-8")).toBe("cached-content");
    expect(requestCounts.get("/doc.txt")).toBeUndefined();

    const publicPath2 = await loader.utils.saveAsset(`${ baseUrl }/doc.txt`, { overwrite: true });
    expect(publicPath2).toBe("/assets/doc.txt");
    expect(await fs.readFile(path.join(assetsDir, "doc.txt"), "utf-8")).toBe("fresh-content");
    expect(requestCounts.get("/doc.txt")).toBe(1);
  });

  it("should overwrite pre-existing files by default when cacheEnabled is false, unless overwrite: false is set", async () => {
    routes.set("/report.txt", (_req, res) => {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end("updated-report");
    });

    await fs.writeFile(path.join(assetsDir, "report.txt"), "stale-report");

    const loader = createSanityLoader({
      client: createMockClient(),
      paths: { assets: assetsDir, assetsPublic: "/assets", cache: cacheDir },
      cacheEnabled: false
    });

    // Explicit overwrite: false should skip even when cacheEnabled is false
    const skippedPath = await loader.utils.saveAsset(`${ baseUrl }/report.txt`, { overwrite: false });
    expect(skippedPath).toBe("/assets/report.txt");
    expect(await fs.readFile(path.join(assetsDir, "report.txt"), "utf-8")).toBe("stale-report");
    expect(requestCounts.get("/report.txt")).toBeUndefined();

    // Default overwrite (!cacheEnabled === true) should re-download stale file
    const freshPath = await loader.utils.saveAsset(`${ baseUrl }/report.txt`);
    expect(freshPath).toBe("/assets/report.txt");
    expect(await fs.readFile(path.join(assetsDir, "report.txt"), "utf-8")).toBe("updated-report");
    expect(requestCounts.get("/report.txt")).toBe(1);
  });

  it("should deduplicate concurrent and same-run calls for the same URL while re-downloading if the URL changes", async () => {
    routes.set("/v1/avatar.txt", (_req, res) => {
      setTimeout(() => {
        res.writeHead(200, { "Content-Type": "text/plain" });
        res.end("avatar-v1");
      }, 25);
    });
    routes.set("/v2/avatar.txt", (_req, res) => {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end("avatar-v2");
    });

    const loader = createSanityLoader({
      client: createMockClient(),
      paths: { assets: assetsDir, assetsPublic: "/assets", cache: cacheDir },
      cacheEnabled: false
    });

    // 5 concurrent calls for the same URL & filename -> 1 HTTP request
    const results = await Promise.all([
      loader.utils.saveAsset(`${ baseUrl }/v1/avatar.txt`, { filename: "avatar.txt" }),
      loader.utils.saveAsset(`${ baseUrl }/v1/avatar.txt`, { filename: "avatar.txt" }),
      loader.utils.saveAsset(`${ baseUrl }/v1/avatar.txt`, { filename: "avatar.txt" }),
      loader.utils.saveAsset(`${ baseUrl }/v1/avatar.txt`, { filename: "avatar.txt" }),
      loader.utils.saveAsset(`${ baseUrl }/v1/avatar.txt`, { filename: "avatar.txt" })
    ]);

    expect(results).toEqual(Array(5).fill("/assets/avatar.txt"));
    expect(requestCounts.get("/v1/avatar.txt")).toBe(1);
    expect(await fs.readFile(path.join(assetsDir, "avatar.txt"), "utf-8")).toBe("avatar-v1");

    // Subsequent sequential call for the same URL in the same run -> reused without re-downloading
    await loader.utils.saveAsset(`${ baseUrl }/v1/avatar.txt`, { filename: "avatar.txt" });
    expect(requestCounts.get("/v1/avatar.txt")).toBe(1);

    // Different URL targeting the same filename -> downloads new version
    await loader.utils.saveAsset(`${ baseUrl }/v2/avatar.txt`, { filename: "avatar.txt" });
    expect(requestCounts.get("/v2/avatar.txt")).toBe(1);
    expect(await fs.readFile(path.join(assetsDir, "avatar.txt"), "utf-8")).toBe("avatar-v2");
  });

  it("should not leave a 0-byte file on non-200 HTTP responses and should preserve existing files on failed overwrite", async () => {
    routes.set("/missing.png", (_req, res) => {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not Found");
    });

    const loader = createSanityLoader({
      client: createMockClient(),
      paths: { assets: assetsDir, assetsPublic: "/assets", cache: cacheDir },
      cacheEnabled: false
    });

    await expect(
      loader.utils.saveAsset(`${ baseUrl }/missing.png`)
    ).rejects.toThrow("Failed to download missing.png: HTTP Status 404");

    expect(await fs.pathExists(path.join(assetsDir, "missing.png"))).toBe(false);

    // Existing file should remain intact when an overwrite attempt gets a non-200 status
    await fs.writeFile(path.join(assetsDir, "existing.png"), "valid-bytes");
    await expect(
      loader.utils.saveAsset(`${ baseUrl }/missing.png`, { filename: "existing.png", overwrite: true })
    ).rejects.toThrow("HTTP Status 404");

    expect(await fs.readFile(path.join(assetsDir, "existing.png"), "utf-8")).toBe("valid-bytes");
  });

  it("should follow HTTP redirects and support nested filenames", async () => {
    routes.set("/redirect", (_req, res) => {
      res.writeHead(302, { Location: `${ baseUrl }/target.txt` });
      res.end();
    });
    routes.set("/target.txt", (_req, res) => {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end("redirected-content");
    });

    const loader = createSanityLoader({
      client: createMockClient(),
      paths: { assets: assetsDir, assetsPublic: "/assets", cache: cacheDir }
    });

    const publicPath = await loader.utils.saveAsset(`${ baseUrl }/redirect`, {
      filename: "nested/dir/target.txt"
    });

    expect(publicPath).toBe("/assets/nested/dir/target.txt");
    expect(await fs.readFile(path.join(assetsDir, "nested/dir/target.txt"), "utf-8")).toBe("redirected-content");
  });

  it("should track saved and reused public paths in getSavedAssets() and reset on clearAssets()", async () => {
    routes.set("/a.txt", (_req, res) => {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end("a");
    });

    await fs.writeFile(path.join(assetsDir, "cached.txt"), "cached");

    const loader = createSanityLoader({
      client: createMockClient(),
      paths: { assets: assetsDir, assetsPublic: "/assets", cache: cacheDir },
      cacheEnabled: true
    });

    expect(await loader.utils.saveAsset(null)).toBeNull();
    await loader.utils.saveAsset(`${ baseUrl }/a.txt`);
    await loader.utils.saveAsset(`${ baseUrl }/cached.txt`);

    const saved = loader.utils.getSavedAssets();
    expect(saved).toEqual([ "/assets/a.txt", "/assets/cached.txt" ]);

    // Returned array should be a copy (mutating it does not affect internal state)
    saved.push("/assets/fake.txt");
    expect(loader.utils.getSavedAssets()).toEqual([ "/assets/a.txt", "/assets/cached.txt" ]);

    await loader.utils.clearAssets();
    expect(loader.utils.getSavedAssets()).toEqual([]);
  });
});
