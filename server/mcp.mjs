// Thin client for the hirist MCP (streamable HTTP JSON-RPC).
const MCP_URL = process.env.HIRIST_MCP_URL || "https://www.hirist.com/hiristTechground/mcp";
const KEY = process.env.HIRIST_KEY || "";

if (!KEY) console.error("[prove-it] HIRIST_KEY is not set — hirist MCP calls will fail.");

let nextId = 1;

export async function mcpCall(tool, args = {}) {
  const res = await fetch(MCP_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method: "tools/call", params: { name: tool, arguments: args } }),
  });
  if (!res.ok) throw new Error(`hirist MCP HTTP ${res.status}`);
  const text = await res.text();
  // Parse SSE data frames
  const dataLines = text.split("\n").filter((l) => l.startsWith("data: ")).map((l) => l.slice(6));
  const payload = dataLines.length ? dataLines.join("") : text;
  const msg = JSON.parse(payload);
  if (msg.error) throw new Error(`hirist MCP error: ${JSON.stringify(msg.error)}`);
  if (msg.result?.isError) {
    const errText = msg.result.content?.find((c) => c.type === "text")?.text || "unknown MCP error";
    throw new Error(errText);
  }
  const block = msg.result?.content?.find((c) => c.type === "text");
  if (!block) return msg.result;
  try {
    return JSON.parse(block.text);
  } catch {
    return block.text;
  }
}
