import { defineConfig } from "vite";
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

function listFiles(dir, root = dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full, root) : [relative(root, full).replace(/\\/g, "/")];
  });
}

// Writes sw.js at build time with every built file in its precache list, so the whole game
// (code, font, icons) is stored on the first visit and then runs with no internet.
function offline() {
  return {
    name: "pebble-offline",
    apply: "build",
    generateBundle(_, bundle) {
      const built = Object.keys(bundle).filter((f) => !f.endsWith(".map"));
      const pub = listFiles("public").filter((f) => !/^(og\.jpg|robots\.txt|screenshot-)/.test(f));
      const assets = ["/", ...new Set([...built, ...pub])].map((f) => (f === "/" ? f : `/${f}`));
      const version = Date.now().toString(36);
      const source = `// Generated at build time. Cache-first for game files, network-first for the page.
const CACHE = "pebble-run-${version}";
const ASSETS = ${JSON.stringify(assets)};
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("/", copy));
          return res;
        })
        .catch(() => caches.match("/")),
    );
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
`;
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}

// The CrazyGames build loads their SDK first (their docs ask for it in the head, before game code).
function crazySdk() {
  return {
    name: "crazygames-sdk",
    transformIndexHtml: {
      order: "pre",
      handler: (html) => ({
        html: html.replace('src="/src/main.js"', 'src="/src/crazy-entry.js"'),
        tags: [{ tag: "script", attrs: { src: "https://sdk.crazygames.com/crazygames-sdk-v3.js" }, injectTo: "head-prepend" }],
      }),
    },
  };
}

// `vite build --mode itch` and `--mode crazygames` make versions for those sites: relative paths and no
// service worker (both serve games inside their own iframe, where an offline worker does not belong).
export default defineConfig(({ mode }) => ({
  base: mode === "production" || mode === "development" ? "/" : "./",
  plugins: mode === "production" ? [offline()] : mode === "crazygames" ? [crazySdk()] : [],
  build: { target: "es2020", assetsInlineLimit: 0, chunkSizeWarningLimit: 800, outDir: { production: "dist", itch: "dist-itch", crazygames: "dist-crazy" }[mode] || "dist" },
}));
