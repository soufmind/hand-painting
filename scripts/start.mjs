// Open de gebouwde site op een lokaal adres
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const map = fileURLToPath(new URL("../dist", import.meta.url));
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".wasm": "application/wasm",
  ".task": "application/octet-stream",
  ".txt": "text/plain; charset=utf-8",
};

if (!(await stat(resolve(map, "index.html")).catch(() => null))) {
  console.error("Voer eerst npm run bouwen uit.");
  process.exit(1);
}

createServer(async (verzoek, antwoord) => {
  try {
    if (!["GET", "HEAD"].includes(verzoek.method)) {
      antwoord.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    const url = new URL(verzoek.url, "http://localhost:8010");
    const naam = decodeURIComponent(url.pathname);
    const bestand = resolve(map, "." + (naam === "/" ? "/index.html" : naam));
    if (!bestand.startsWith(map + sep)) {
      antwoord.writeHead(404).end();
      return;
    }
    const info = await stat(bestand);
    if (!info.isFile()) {
      antwoord.writeHead(404).end();
      return;
    }
    antwoord.writeHead(200, {
      "Content-Type": types[extname(bestand)] || "application/octet-stream",
      "Content-Length": info.size,
    });
    if (verzoek.method === "HEAD") antwoord.end();
    else
      createReadStream(bestand)
        .on("error", () => antwoord.destroy())
        .pipe(antwoord);
  } catch {
    antwoord.writeHead(404).end();
  }
}).listen(8010, "localhost", () => console.log("Open http://localhost:8010"));
