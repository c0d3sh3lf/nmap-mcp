// src/index.ts
import { createServer, IncomingMessage, ServerResponse } from "http";
import { randomUUID } from "node:crypto";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { isInitializeRequest } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { RunNmapInput, RunNmapOutput } from "./schema.js";
import { runNmapRaw } from "./nmap.js";

/** Build a fresh MCP server with tools registered */
function buildServer() {
  const server = new McpServer({ name: "mcp-nmap", version: "0.1.0" });

  // ✅ registerTool (current API)
  server.registerTool(
  "ping",
  {
    title: "Ping",
    description: "Simple health check tool.",
    inputSchema: z.object({}), // no args
  },
  async () => ({ content: [{ type: "text", text: "pong" }] })
);

  return server;
}

const MODE = (process.env.MCP_TRANSPORT ?? "http").toLowerCase();
const PORT = Number(process.env.PORT ?? 8080);

/** Minimal body reader → parsed JSON (for HTTP path) */
async function readJsonBody(req: IncomingMessage): Promise<any> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as any));
  const text = Buffer.concat(chunks).toString("utf8") || "{}";
  try {
    return JSON.parse(text);
  } catch {
    return undefined; // let the transport reject malformed JSON-RPC
  }
}

if (MODE === "stdio") {
  // STDIO mode (Claude Desktop, etc.)
  console.error("[BOOT] Starting MCP stdio server…");
  const server = buildServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
} else {
  // Streamable HTTP with session management (recommended for remote servers)
  console.error(`[BOOT] Starting MCP HTTP server on :${PORT} …`);

  // One transport/server per session
  const transports: Record<string, StreamableHTTPServerTransport> = {};
  const servers: Record<string, McpServer> = {};

  const httpServer = createServer(async (req: IncomingMessage, res: ServerResponse) => {
    const id = Math.random().toString(36).slice(2, 8);
    const method = req.method || "";
    const url = req.url || "";
    console.error(`[REQ ${id}] ${method} ${url}`);

    const setCors = () => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader(
        "Access-Control-Allow-Headers",
        "Accept, Content-Type, MCP-Protocol-Version, Mcp-Session-Id"
      );
      res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id");
      res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS, DELETE");
    };

    // Health
    if (method === "GET" && url === "/healthz") {
      setCors();
      res.writeHead(200, { "content-type": "text/plain" });
      res.end("ok");
      return;
    }

    // Reset all sessions (handy for testing)
    if (method === "POST" && url === "/reset") {
      setCors();
      for (const sid of Object.keys(transports)) {
        try { transports[sid].close(); } catch {}
        delete transports[sid];
        delete servers[sid];
      }
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ reset: true }));
      return;
    }

    // CORS preflight
    if (method === "OPTIONS" && url === "/mcp") {
      setCors();
      res.writeHead(204);
      res.end();
      return;
    }

    // MCP endpoint (Streamable HTTP)
    if ((method === "POST" || method === "GET" || method === "DELETE") && url === "/mcp") {
      setCors();

      // Clients MUST accept both JSON and event-stream (the transport checks this)
      // We also help simple clients flush promptly:
      res.setHeader("Connection", "close");

      const sessionIdHeader = (req.headers["mcp-session-id"] as string | undefined) || undefined;

      // For POST we may need the parsed body (to detect initialize)
      const body = method === "POST" ? await readJsonBody(req) : undefined;

      let transport: StreamableHTTPServerTransport | undefined;

      if (sessionIdHeader && transports[sessionIdHeader]) {
        // Existing session → reuse its transport
        transport = transports[sessionIdHeader];
      } else if (!sessionIdHeader && method === "POST" && isInitializeRequest(body)) {
        // New session: create transport + server, store them on session init
        transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: () => randomUUID(),
          onsessioninitialized: (sid: string) => {
            transports[sid] = transport!;
            servers[sid] = server;
            console.error(`[REQ ${id}] initialized session ${sid}`);
          },
        });

        const server = buildServer(); // fresh server per session
        await server.connect(transport);
      } else {
        // No session & not an initialize → error (matches SDK example)
        res.writeHead(400, { "content-type": "application/json" });
        res.end(
          JSON.stringify({
            jsonrpc: "2.0",
            error: { code: -32000, message: "Bad Request: No valid session ID provided" },
            id: null,
          })
        );
        return;
      }

      // Now let the transport handle it (pass parsed body when we have it)
      try {
        await transport.handleRequest(req as any, res as any, body);
      } catch (e: any) {
        console.error(`[REQ ${id}] ERROR: ${e?.stack || e}`);
        if (!res.headersSent) res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ jsonrpc: "2.0", error: { code: -32603, message: "Internal error" }, id: null }));
      }
      return;
    }

    // Fallback
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("Not Found");
  });

  httpServer.listen(PORT, () => {
    console.error(`[BOOT] mcp-nmap HTTP server listening on :${PORT} (path /mcp)`);
  });

  const shutdown = () => {
    console.error("[BOOT] Shutting down mcp-nmap…");
    httpServer.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
