// Zuzu backend: zero dependencies. Run with: node server.js
const http = require("http"), fs = require("fs"), path = require("path");
const PORT = process.env.PORT || 3000;
const DB = path.join(__dirname, "data.json");
const ME = { name: "You", email: "you@zuzu.mail" };
const H = 3600000;

function seed() {
  const n = Date.now();
  const m = (f, name, e, s, b, h, read, st, to) => ({ f, n: name, e, to: to || ME.email, s, b, time: n - h * H, read, starred: st });
  return [
    m("inbox", "Maya Okafor", "maya@studio.co", "Lunch Thursday?", "Hey! Are you free Thursday around 12:30? There’s a new noodle place by the harbor I’ve been wanting to try.\n\nMaya", 0.3, false, true),
    m("inbox", "Zuzu Team", "hello@zuzu.mail", "Welcome to Zuzu", "Your inbox is ready, and now it’s saved on this computer.\n\nSend a message to you@zuzu.mail to see it arrive in your inbox.\n\nThe Zuzu team", 1, false, false),
    m("inbox", "Dev Patel", "dev@northwind.io", "Q4 roadmap draft", "First pass at the Q4 roadmap is ready. Can you review before Friday?\n\nDev", 5, false, false),
    m("inbox", "Lena Fischer", "lena@fischer.de", "Photos from the coast", "Finally sorted the photos from our trip! I’ll send a shared album link next week.\n\nLena", 50, true, true),
    m("sent", "You", ME.email, "Re: Weekend plans", "Sounds great, Saturday works for me. See you then!", 30, true, false, "maya@studio.co"),
  ].map((x, i) => ({ id: i + 1, ...x }));
}

let db = fs.existsSync(DB) ? JSON.parse(fs.readFileSync(DB, "utf8")) : { next: 100, mails: seed() };
const save = () => fs.writeFileSync(DB, JSON.stringify(db, null, 2));
if (!fs.existsSync(DB)) save();

const FIELDS = ["f", "n", "e", "to", "s", "b", "time", "read", "starred", "prev"];
const pick = (o) => Object.fromEntries(FIELDS.filter((k) => k in o).map((k) => [k, o[k]]));
const send = (res, code, obj) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(obj)); };
const body = (req) => new Promise((ok) => { let d = ""; req.on("data", (c) => (d += c)); req.on("end", () => { try { ok(JSON.parse(d || "{}")); } catch { ok({}); } }); });

http.createServer(async (req, res) => {
  const url = req.url.split("?")[0];
  if (req.method === "GET" && (url === "/" || url === "/index.html")) {
    return fs.readFile(path.join(__dirname, "index.html"), (e, d) => {
      if (e) { res.writeHead(404); return res.end("index.html not found next to server.js"); }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); res.end(d);
    });
  }
  if (url === "/api/mails" && req.method === "GET") return send(res, 200, db.mails);
  if (url === "/api/mails" && req.method === "POST") {
    const m = { id: db.next++, starred: false, read: true, ...pick(await body(req)) };
    db.mails.push(m);
    // Delivering to yourself puts a copy in your inbox
    if (m.f === "sent" && String(m.to).toLowerCase() === ME.email)
      db.mails.push({ ...m, id: db.next++, f: "inbox", read: false });
    save(); return send(res, 201, m);
  }
  const hit = url.match(/^\/api\/mails\/(\d+)$/);
  if (hit) {
    const i = db.mails.findIndex((x) => x.id === +hit[1]);
    if (i < 0) return send(res, 404, { error: "Message not found" });
    if (req.method === "PATCH") { Object.assign(db.mails[i], pick(await body(req))); save(); return send(res, 200, db.mails[i]); }
    if (req.method === "DELETE") { db.mails.splice(i, 1); save(); return send(res, 200, { ok: true }); }
  }
  send(res, 404, { error: "Not found" });
}).listen(PORT, () => console.log("Zuzu is running at http://localhost:" + PORT));
