import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const url = new URL(process.env.MCP_URL || "http://localhost:8082/mcp");
const client = new Client({ name: "test-client", version: "0.0.1" });
const transport = new StreamableHTTPClientTransport(url);

await client.connect(transport); // does initialize + manages session
const resp = await client.request({
  jsonrpc: "2.0",
  id: 1,
  method: "tools/call",
  params: { name: "run_nmap", arguments: { target: "scanme.nmap.org", topPorts: 5 } }
});
console.log(JSON.stringify(resp, null, 2));
