import { createMcpHandler } from "agents/mcp/server";
import { createServer } from "./server.ts";

// Created once, when the Worker starts. It is safe to share because it holds no
// request data: it only keeps the factory, which it calls for each request.
const handler = createMcpHandler(createServer, { route: "/mcp" });

export default {
	fetch(request, env, ctx): Promise<Response> {
		return handler(request, env, ctx);
	},
} satisfies ExportedHandler;
