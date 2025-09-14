// manual-test.mjs
import { request } from "node:http";

const URL = process.env.MCP_URL || "http://localhost:8082/mcp";

// helper to POST JSON and capture headers + body as text
function postJson(url, body, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const { hostname, port, pathname } = new URL(url);
    const req = request(
      {
        hostname,
        port,
        path: pathname,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // IMPORTANT: server requires BOTH types in a single Accept header
          Accept: "application/json;q=1, text/event-stream;q=0.1",
          "MCP-Protocol-Version": "2025-06-18",
          Connection: "close",
          ...extraHeaders,
        },
      },
      (res) => {
        const chunks = [];
        res.on("data", (d) => chunks.push(d));
        res.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          resolve({ status: res.statusCode, headers: res.headers, text });
        });
      }
    );
    req.on("error", reject);
    req.end(JSON.stringify(body));
  });
}

function pretty(label, obj) {
  console.log(`\n=== ${label} ===`);
  console.log(typeof obj === "string" ? obj : JSON.stringify(obj, null, 2));
}

(async () => {
  // 1) initialize
  const initBody = {
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: {
      protocolVersion: "2025-06-18",
      clientInfo: { name: "manual-test", version: "0.1" },
      capabilities: { tools: {} },
    },
  };

  const init = await postJson(URL, initBody);
  pretty("INIT STATUS", init.status);
  pretty("INIT HEADERS", init.headers);
  pretty("INIT BODY", init.text);

  // Grab session id if present
  const sessionId =
    init.headers["mcp-session-id"] || init.headers["Mcp-Session-Id"] || "";
  if (!sessionId) {
    console.error(
      "\nNo Mcp-Session-Id header returned. The server should return one on initialize."
    );
