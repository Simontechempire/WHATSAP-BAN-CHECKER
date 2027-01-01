"use strict";
require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const app = express();
const PORT = Number(process.env.PORT || 3000);
const VERIFY_TOKEN = process.env.META_WEBHOOK_VERIFY_TOKEN || "";
const APP_SECRET = process.env.META_APP_SECRET || "";
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "account-events.json");
fs.mkdirSync(DATA_DIR, { recursive: true });
function normalizePhone(value) { return String(value || "").replace(/\D/g, ""); }
function loadEvents() { try { return JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); } catch { return {}; } }
let events = loadEvents();
function persist() {
  const tmp = DATA_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(events, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, DATA_FILE);
}
app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: { directives: {
  defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'"],
  imgSrc: ["'self'", "data:"], connectSrc: ["'self'"], objectSrc: ["'none'"],
  frameAncestors: ["'none'"], upgradeInsecureRequests: []
} } }));
app.use(express.json({ limit: "1mb", verify: (req, res, buf) => { req.rawBody = Buffer.from(buf); } }));
app.use("/api", rateLimit({ windowMs: 60000, limit: 45, standardHeaders: "draft-7", legacyHeaders: false }));
app.use(express.static(path.join(__dirname, "public"), { extensions: ["html"] }));
function validMetaSignature(req) {
  if (!APP_SECRET) return false;
  const header = req.get("x-hub-signature-256") || "";
  if (!/^sha256=[a-f0-9]{64}$/i.test(header) || !req.rawBody) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", APP_SECRET).update(req.rawBody).digest("hex");
  const a = Buffer.from(header), b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
app.get("/webhook", (req, res) => {
  if (req.query["hub.mode"] === "subscribe" && VERIFY_TOKEN && req.query["hub.verify_token"] === VERIFY_TOKEN)
    return res.status(200).send(String(req.query["hub.challenge"] || ""));
  return res.sendStatus(403);
});
app.post("/webhook", (req, res) => {
  if (!validMetaSignature(req)) return res.status(401).json({ error: "Invalid Meta webhook signature." });
  const body = req.body || {};
  if (body.object !== "whatsapp_business_account" || !Array.isArray(body.entry)) return res.sendStatus(200);
  let changed = false;
  for (const entry of body.entry) {
    const wabaId = String(entry.id || "");
    for (const change of (entry.changes || [])) {
      if (change.field !== "account_update") continue;
      const value = change.value || {};
      const state = String(value.ban_info?.waba_ban_state || "").toUpperCase();
      if (!["DISABLE", "REINSTATE", "SCHEDULE_FOR_DISABLE"].includes(state)) continue;
      const display = value.display_phone_number || value.phone_number;
      const phone = normalizePhone(display);
      if (!phone) continue;
      events[phone] = { phone: String(display), wabaId, state,
        banDate: value.ban_info?.waba_ban_date || null,
        event: value.event || "DISABLED_UPDATE",
        receivedAt: new Date().toISOString(), source: "verified_meta_webhook" };
      changed = true;
    }
  }
  if (changed) persist();
  return res.sendStatus(200);
});
app.get("/api/check", (req, res) => {
  const phone = normalizePhone(req.query.phone);
  if (phone.length < 7 || phone.length > 15)
    return res.status(400).json({ error: "Enter a valid international phone number, including country code." });
  const record = events[phone];
  if (!record) return res.json({ phone: "+" + phone, status: "NO_VERIFIED_RECORD",
    message: "No verified Meta ban-state event exists for this number in connected business-account data. This does not mean the number is active or banned." });
  const labels = {
    DISABLE: ["BANNED", "Meta reported that this WhatsApp Business Account is disabled."],
    SCHEDULE_FOR_DISABLE: ["SCHEDULED_FOR_DISABLE", "Meta reported that this account is scheduled for disablement."],
    REINSTATE: ["REINSTATED", "Meta reported that this WhatsApp Business Account has been reinstated."]
  };
  const [status, message] = labels[record.state];
  return res.json({ ...record, phone: "+" + phone, status, message });
});
app.get("/api/health", (req, res) => res.json({ ok: true, service: "FACELESS WhatsApp Business Status Monitor" }));
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, "0.0.0.0", () => console.log("FACELESS status monitor listening on " + PORT));
