import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
	plugins: [cloudflareTest({ config: true })],
	test: {
		// The first request loads the whole MCP SDK, which can take longer than the 5 second default.
		testTimeout: 30_000,
	},
});
