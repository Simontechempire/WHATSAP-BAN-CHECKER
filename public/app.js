"use strict";
const form = document.getElementById("lookup-form");
const input = document.getElementById("phone");
const button = document.getElementById("check-btn");
const result = document.getElementById("result");
const statusEl = document.getElementById("result-status");
const messageEl = document.getElementById("result-message");
const metaEl = document.getElementById("result-meta");
const timeEl = document.getElementById("result-time");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const phone = input.value.trim();
  if (!phone) return;
  button.disabled = true;
  button.innerHTML = "CHECKING <b>…</b>";
  result.classList.remove("hidden");
  statusEl.className = "result-status";
  statusEl.textContent = "VERIFYING RECORD";
  messageEl.textContent = "Searching verified Meta webhook records…";
  metaEl.textContent = "";
  timeEl.textContent = "";
  try {
    const response = await fetch("/api/check?phone=" + encodeURIComponent(phone), { headers: { Accept: "application/json" } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Lookup failed.");
    statusEl.textContent = data.status.replaceAll("_", " ");
    statusEl.classList.toggle("banned", data.status === "BANNED" || data.status === "SCHEDULED_FOR_DISABLE");
    statusEl.classList.toggle("good", data.status === "REINSTATED");
    messageEl.textContent = data.message;
    const details = [];
    if (data.wabaId) details.push("WABA ID: " + data.wabaId);
    if (data.banDate) details.push("EVENT DATE: " + data.banDate);
    if (data.receivedAt) details.push("RECEIVED: " + new Date(data.receivedAt).toLocaleString());
    metaEl.textContent = details.join("  ·  ");
    timeEl.textContent = new Date().toLocaleString();
  } catch (error) {
    statusEl.textContent = "LOOKUP ERROR";
    messageEl.textContent = error.message;
  } finally {
    button.disabled = false;
    button.innerHTML = "CHECK <b>↗</b>";
  }
});
