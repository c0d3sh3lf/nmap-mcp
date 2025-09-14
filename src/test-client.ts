import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

async function main() {
  const url = new URL(process.env.MCP_URL || "http://localhost:8082/mcp");
  const client = new Client({ name: "test-client", version: "0.0.1" });
  const transport = new StreamableHTTPClientTransport(url);

  await client.connect(transport); // does initialize for you

  const result = await client.request({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/run",
    params: {
      name: "run_nmap",
      arguments: { target: "scanme.nmap.org", topPorts: 5 }
    }
  });

  console.log(JSON.stringify(result, null, 2));
}
main().catch((e) => { console.error("Client error:", e); process.exit(1); });
