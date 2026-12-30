import { exports } from "cloudflare:workers";
import { expect, it } from "vitest";

const PROTOCOL_VERSION = "2026-07-28";

it("answers server/discover at /mcp", async () => {
	const response = await exports.default.fetch("http://localhost/mcp", {
		method: "POST",
		headers: {
			Accept: "application/json, text/event-stream",
			"Content-Type": "application/json",
			// Real clients always send Host, and the handler refuses a request without it.
			Host: "localhost",
			"MCP-Protocol-Version": PROTOCOL_VERSION,
			"Mcp-Method": "server/discover",
		},
		body: JSON.stringify({
			jsonrpc: "2.0",
			id: 1,
			method: "server/discover",
			params: {
				_meta: {
					"io.modelcontextprotocol/protocolVersion": PROTOCOL_VERSION,
					"io.modelcontextprotocol/clientInfo": { name: "test", version: "1.0.0" },
					"io.modelcontextprotocol/clientCapabilities": {},
				},
			},
		}),
	});

	expect(response.status).toBe(200);
	expect(await response.text()).toContain(PROTOCOL_VERSION);
});

it("answers 404 anywhere else", async () => {
	const response = await exports.default.fetch("http://localhost/");
	expect(response.status).toBe(404);
});
