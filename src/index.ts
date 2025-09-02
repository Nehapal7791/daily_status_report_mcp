
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import express from "express";
import { server } from "./server";

async function main() {
  const args = process.argv.slice(2);
  const type = args.at(0) || "stdio";
  if (type === "sse") {
    const app = express();
    let transport: SSEServerTransport;
    app.get("/sse", async (req, res) => {
      transport = new SSEServerTransport("/messages", res);
      await server.connect(transport);
    });
    app.post("/messages", async (req, res) => {
      await transport.handlePostMessage(req, res);
    });
    app.listen(process.env.PORT || 3001);
    console.error("MCP Server running on sse");
  } else if (type === "stdio") {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    console.error("MCP Server running on stdio");
  } else {
    throw new Error(`Unknown transport type: ${type}`);
  }
}

main().catch((error) => {
  console.error("Fatal error in main():", error);
  process.exit(1);
});