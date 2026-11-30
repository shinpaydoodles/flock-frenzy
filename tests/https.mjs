// Serve the production artifact under an HTTPS subdirectory and exercise it in Chrome.
import fs from "node:fs";
import https from "node:https";
import path from "node:path";
import os from "node:os";
import { spawn, execFileSync } from "node:child_process";
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "flock-tls-")),
  key = path.join(temp, "key.pem"),
  cert = path.join(temp, "cert.pem");
const openssl =
  process.env.OPENSSL ||
  (process.platform === "win32" &&
  fs.existsSync("C:/Program Files/Git/usr/bin/openssl.exe")
    ? "C:/Program Files/Git/usr/bin/openssl.exe"
    : "openssl");
const root = path.resolve(process.argv[2] ?? "dist"),
  prefix = "/play/flock/",
  mime = {
    ".wav": "audio/wav",
    ".html": "text/html",
    ".mjs": "text/javascript",
    ".js": "text/javascript",
    ".css": "text/css",
    ".ttf": "font/ttf",
    ".svg": "image/svg+xml",
    ".json": "application/json",
    ".wasm": "application/wasm",
    ".task": "application/octet-stream",
  };
fs.mkdirSync("docs/qa", { recursive: true });
let server;
try {
  execFileSync(
    openssl,
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-days",
      "1",
      "-subj",
      "/CN=localhost",
      "-keyout",
      key,
      "-out",
      cert,
    ],
    { stdio: "ignore" },
  );
  server = https.createServer(
    { key: fs.readFileSync(key), cert: fs.readFileSync(cert) },
    (req, res) => {
      const pathname = new URL(req.url, "https://localhost").pathname;
      if (pathname === prefix.slice(0, -1)) {
        res.writeHead(302, { location: prefix }).end();
        return;
      }
      if (!pathname.startsWith(prefix)) {
        res.writeHead(404).end();
        return;
      }
      const file = path.resolve(
        root,
        decodeURIComponent(pathname.slice(prefix.length)) || "index.html",
      );
      if (
        !file.startsWith(root + path.sep) ||
        !fs.existsSync(file) ||
        !fs.statSync(file).isFile()
      ) {
        res.writeHead(404).end();
        return;
      }
      res.setHeader(
        "content-type",
        mime[path.extname(file)] || "application/octet-stream",
      );
      fs.createReadStream(file).pipe(res);
    },
  );
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base =
    "https://127.0.0.1:" + server.address().port + prefix.slice(0, -1);
  for (const test of [
    "opening",
    "session-flow",
    "ranking-flow",
    "draw-flow",
    "browser",
    "camera",
    "camera-flow",
    "host-flow",
    "interactions",
  ]) {
    await new Promise((ok, fail) => {
      const child = spawn(process.execPath, ["tests/" + test + ".mjs"], {
        stdio: "inherit",
        env: { ...process.env, BASE_URL: base, TEST_TLS: "1" },
      });
      child.on("exit", (code) =>
        code === 0 ? ok() : fail(Error(test + " failed: " + code)),
      );
      child.on("error", fail);
    });
  }
  console.log("Production HTTPS subdirectory suite passed.");
} finally {
  server?.close();
  for (const file of [key, cert]) if (fs.existsSync(file)) fs.unlinkSync(file);
  fs.rmdirSync(temp);
}
