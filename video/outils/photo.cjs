// Photographie le film à des instants donnés, sans rendu : node outils/photo.cjs planche.png 0,0.5,1.2 [largeur=360] [colonnes=8]
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path"), http = require("http"), { execFileSync } = require("child_process");
const [sortie, temps, largeur = 360, colonnes = 8] = process.argv.slice(2), VIDEO = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".woff2": "font/woff2" };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(VIDEO, decodeURIComponent(new URL(q.url, "http://x").pathname)); if (!f.startsWith(VIDEO) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); }).listen(0);
  const port = await new Promise(ok => srv.on("listening", () => ok(srv.address().port)));
  const nav = await chromium.launch(), page = await nav.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: largeur / 1080 });
  page.on("pageerror", e => console.log("ERREUR", e.stack || e)); page.on("console", m => { if (m.type() === "error") console.log("console:", m.text()); }); page.on("requestfailed", r => console.log("manque", r.url()));
  await page.goto(`http://127.0.0.1:${port}/index.html`); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(200);
  const dossier = fs.mkdtempSync(path.join(require("os").tmpdir(), "photo-")), liste = temps.split(",").map(Number);
  for (const [i, t] of liste.entries()) { await page.evaluate(t => { window.__timelines.main.seek(t); }, t); await page.screenshot({ path: path.join(dossier, String(i).padStart(3, "0") + ".png") }); }
  await nav.close(); srv.close();
  if (liste.length === 1) fs.copyFileSync(path.join(dossier, "000.png"), sortie);
  else execFileSync("ffmpeg", ["-v", "error", "-y", "-i", path.join(dossier, "%03d.png"), "-vf", `tile=${colonnes}x${Math.ceil(liste.length / colonnes)}:padding=6:color=white`, "-frames:v", "1", sortie]);
  fs.rmSync(dossier, { recursive: true });
})();
