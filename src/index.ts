// src/index.ts
import { createServer, IncomingMessage, ServerResponse } from "http";
import { randomUUID } from "node:crypto";
import { createRequire } from "module";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { runNmapRaw } from "./nmap.js";

/* -------------------------- Runtime debug: Zod version -------------------------- */
const require = createRequire(import.meta.url);
try {
  const zpkg = require("zod/package.json");
  console.error(`[DEBUG] zod version at runtime (root): ${zpkg.version}`);
} catch {
  console.error("[DEBUG] zod not resolvable at app root");
}
try {
  const sdkPkgPath = require.resolve("@modelcontextprotocol/sdk/package.json");
  const sdkRequire = createRequire(sdkPkgPath);
  const zpkgSdk = sdkRequire("zod/package.json");
  console.error(`[DEBUG] zod version as seen by SDK: ${zpkgSdk.version}`);
} catch {
  console.error("[DEBUG] could not resolve zod from SDK context");
}

/* ------------------------------- JSON Schemas ---------------------------------- */
const PingInputSchema = {
  type: "object",
  additionalProperties: false,
  properties: {},
  required: [],
} as const;

const RunNmapInputSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    target: { type: "string", minLength: 1, description: "IPv4 or hostname" },
    topPorts: { type: "integer", minimum: 1, maximum: 1000, default: 100 },
    timing: {
      type: "string",
      enum: ["T0", "T1", "T2", "T3", "T4", "T5"],
      default: "T3",
    },
    udp: { type: "boolean", default: false },
  },
  required: ["target"],
} as const;

/* ----------------------------- MCP server factory ------------------------------ */
function buildServer() {
  const server = new McpServer({ name: "mcp-nmap", version: "0.1.0" });

  server.registerTool(
    "ping",
    {
      title: "Ping",
      description: "Simple health check tool.",
      inputSchema: PingInputSchema as any,
    },
    async (_args: any) => {
      console.error("[TOOL] ping called");
      return {
        content: [{ type: "text" as const, text: "pong" }],
      };
    },
  );

  server.registerTool(
    "run_nmap",
    {
      title: "Run Nmap",
      description:
        "Conservative nmap scan on a single host/IP. Defaults: TCP connect (-sT), top 100 ports, -T3.",
      inputSchema: RunNmapInputSchema as any,
    },
    (async (args: {
      target: string;
      topPorts?: number;
      timing?: "T0" | "T1" | "T2" | "T3" | "T4" | "T5";
      udp?: boolean;
    }) => {
      const banner =
        "Authorized use only. Defaults avoid raw-socket requirements (TCP connect scan).";
      try {
        const result = await runNmapRaw({
          target: args.target,
          topPorts: args.topPorts ?? 100,
          timing: args.timing ?? "T3",
          udp: !!args.udp,
        });
        return {
          content: [
            { type: "text" as const, text: banner },
            { type: "json" as const, json: result },
          ],
        };
      } catch (e: any) {
        return {
          content: [
            {
              type: "text" as const,
              text: `${banner}\nError: ${e?.message ?? String(e)}`,
            },
          ],
          isError: true,
        };
      }
    }) as any,
  );

  return server;
}

/* --------------------------------- Boot mode ---------------------------------- */
const MODE = (process.env.MCP_TRANSPORT ?? "http").toLowerCase();
const PORT = Number(process.env.PORT ?? 8080);

if (MODE === "stdio") {
  console.error("[BOOT] Starting MCP stdio server…");
  const server = buildServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
} else {
  console.error(`[BOOT] Starting MCP HTTP server on :${PORT} …`);

  const transports = new Map<string, StreamableHTTPServerTransport>();
  const servers = new Map<string, McpServer>();

  const httpServer = createServer(
    async (req: IncomingMessage, res: ServerResponse) => {
      const id = Math.random().toString(36).slice(2, 8);
      const method = req.method || "";
      const url = req.url || "";
      console.error(`[REQ ${id}] ${method} ${url}`);

      const setCors = () => {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader(
          "Access-Control-Allow-Headers",
          "Accept, Content-Type, MCP-Protocol-Version, Mcp-Session-Id",
        );
        res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id");
        res.setHeader(
          "Access-Control-Allow-Methods",
          "POST, GET, OPTIONS, DELETE",
        );
      };

      if (method === "GET" && url === "/healthz") {
        setCors();
        res.writeHead(200, { "content-type": "text/plain" });
        res.end("ok");
        return;
      }

      if (method === "GET" && url === "/sessions") {
        setCors();
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ sessions: Array.from(transports.keys()) }));
        return;
      }

      if (method === "POST" && url === "/reset") {
        setCors();
        for (const sid of transports.keys()) {
          try {
            transports.get(sid)?.close();
          } catch {}
        }
        transports.clear();
        servers.clear();
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ reset: true }));
        return;
      }

      if (method === "OPTIONS" && url === "/mcp") {
        setCors();
        res.writeHead(204);
        res.end();
        return;
      }

      if (
        (method === "POST" || method === "GET" || method === "DELETE") &&
        url === "/mcp"
      ) {
        try {
          setCors();
          res.setHeader("Connection", "close");

          const sessionId =
            (req.headers["mcp-session-id"] as string | undefined) || undefined;
          const existing = sessionId ? transports.get(sessionId) : undefined;

          if (existing) {
            console.error(`[REQ ${id}] using existing session ${sessionId}`);
            await existing.handleRequest(req as any, res as any);
            console.error(`[REQ ${id}] done; ended=${res.writableEnded}`);
            return;
          }

          if (method !== "POST") {
            res.writeHead(400, { "content-type": "application/json" });
            res.end(
              JSON.stringify({
                jsonrpc: "2.0",
                error: {
                  code: -32000,
                  message: "Bad Request: No valid session ID provided",
                },
                id: null,
              }),
            );
            return;
          }

          const transport = new StreamableHTTPServerTransport({
            sessionIdGenerator: () => randomUUID(),
            onsessioninitialized: (sid: string) => {
              transports.set(sid, transport);
              servers.set(sid, server);
              console.error(`[REQ ${id}] initialized session ${sid}`);
            },
          });

          const server = buildServer();
          await server.connect(transport);
          await transport.handleRequest(req as any, res as any);
          console.error(`[REQ ${id}] init handled; ended=${res.writableEnded}`);
          return;
        } catch (e: any) {
          console.error(`[REQ ${id}] ERROR: ${e?.stack || e}`);
          if (!res.headersSent) {
            res.writeHead(500, { "content-type": "application/json" });
          }
          res.end(
            JSON.stringify({
              jsonrpc: "2.0",
              error: { code: -32603, message: e?.message ?? "Internal error" },
              id: null,
            }),
          );
          return;
        }
      }

      res.writeHead(404, { "content-type": "text/plain" });
      res.end("Not Found");
    },
  );

  httpServer.listen(PORT, () => {
    console.error(`[BOOT] MCP HTTP server listening on :${PORT} (path /mcp)`);
  });

  const shutdown = () => {
    console.error("[BOOT] Shutting down…");
    httpServer.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
