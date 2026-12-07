// Zuzu backend: zero dependencies. Run with: npm start
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.PORT) || 3000;
const DB = path.join(__dirname, "data.json");
const ME = { name: "You", email: "you@zuzu.mail" };
const HOUR = 3600000;

function seed() {
  const now = Date.now();
  const make = (folder, name, email, subject, body, hoursAgo, read, starred, to) => ({
    f: folder,
    n: name,
    e: email,
    to: to || ME.email,
    s: subject,
    b: body,
    time: now - hoursAgo * HOUR,
    read,
    starred
  });

  return [
    make("inbox", "Maya Okafor", "maya@studio.co", "Lunch Thursday?", "Hey! Are you free Thursday around 12:30? There’s a new noodle place by the harbor I’ve been wanting to try.\n\nMaya", 0.3, false, false),
    make("inbox", "Zuzu Team", "hello@zuzu.mail", "Welcome to Zuzu", "Your inbox is ready, and now it’s saved on this computer.\n\nSend a message to you@zuzu.mail to see it arrive in your inbox.", 1, false, false),
    make("inbox", "Dev Patel", "dev@northwind.io", "Q4 roadmap draft", "First pass at the Q4 roadmap is ready. Can you review before Friday?\n\nDev", 5, false, false),
    make("inbox", "Lena Fischer", "lena@fischer.de", "Photos from the coast", "Finally sorted the photos from our trip! I’ll send a shared album link next week.\n\nLena", 50, true, true),
    make("sent", "You", ME.email, "Re: Weekend plans", "Sounds great, Saturday works for me. See you then!", 30, true, false, "maya@studio.co")
  ].map((mail, index) => ({ id: index + 1, ...mail }));
}

function loadDatabase() {
  try {
    if (fs.existsSync(DB)) {
      const value = JSON.parse(fs.readFileSync(DB, "utf8"));
      if (Array.isArray(value.mails)) {
        const highestId = value.mails.reduce((max, mail) => Math.max(max, Number(mail.id) || 0), 0);
        return { next: Math.max(Number(value.next) || 100, highestId + 1), mails: value.mails };
      }
    }
  } catch (error) {
    console.error("Could not read data.json; starting with seeded data:", error.message);
  }

  return { next: 100, mails: seed() };
}

let db = loadDatabase();

function saveDatabase() {
  const temporaryFile = DB + ".tmp";
  fs.writeFileSync(temporaryFile, JSON.stringify(db, null, 2));
  fs.renameSync(temporaryFile, DB);
}

if (!fs.existsSync(DB)) saveDatabase();

const FIELDS = ["f", "n", "e", "to", "s", "b", "time", "read", "starred", "prev"];
const pick = (value) => Object.fromEntries(FIELDS.filter((key) => key in value).map((key) => [key, value[key]]));

function send(res, status, value) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  res.end(JSON.stringify(value));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => {
      data += chunk;
      if (data.length > 1024 * 1024) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(data || "{}"));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = (req.url || "/").split("?")[0];

    if (req.method === "GET" && (url === "/" || url === "/index.html")) {
      fs.readFile(path.join(__dirname, "index.html"), (error, data) => {
        if (error) {
          res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
          res.end("index.html not found");
          return;
        }
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
        res.end(data);
      });
      return;
    }

    if (url === "/api/mails" && req.method === "GET") {
      send(res, 200, db.mails);
      return;
    }

    if (url === "/api/mails" && req.method === "POST") {
      const mail = { id: db.next++, starred: false, read: true, ...pick(await readBody(req)) };
      db.mails.push(mail);

      if (mail.f === "sent" && String(mail.to).toLowerCase() === ME.email) {
        db.mails.push({ ...mail, id: db.next++, f: "inbox", read: false });
      }

      saveDatabase();
      send(res, 201, mail);
      return;
    }

    const match = url.match(/^\/api\/mails\/(\d+)$/);
    if (match) {
      const index = db.mails.findIndex((mail) => mail.id === Number(match[1]));
      if (index < 0) {
        send(res, 404, { error: "Message not found" });
        return;
      }

      if (req.method === "PATCH") {
        Object.assign(db.mails[index], pick(await readBody(req)));
        saveDatabase();
        send(res, 200, db.mails[index]);
        return;
      }

      if (req.method === "DELETE") {
        db.mails.splice(index, 1);
        saveDatabase();
        send(res, 200, { ok: true });
        return;
      }
    }

    if (req.method !== "GET" && req.method !== "POST" && req.method !== "PATCH" && req.method !== "DELETE") {
      send(res, 405, { error: "Method not allowed" });
      return;
    }

    send(res, 404, { error: "Not found" });
  } catch (error) {
    send(res, error.message === "Request body too large" ? 413 : 400, { error: error.message });
  }
});

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log("Received " + signal + "; shutting down.");

  try {
    saveDatabase();
  } catch (error) {
    console.error("Could not save data.json:", error.message);
  }

  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

server.listen(PORT, "0.0.0.0", () => {
  console.log("Zuzu is running at http://localhost:" + PORT);
});
