import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vitest";

const PROTOCOL_VERSION = "2026-07-28";

interface ToolResult {
	content: { type: string; text: string }[];
	structuredContent?: Record<string, string>;
	isError?: boolean;
}

interface ListedTool {
	name: string;
	description: string;
	inputSchema: { properties: Record<string, unknown>; required?: string[] };
}

/** Sends one MCP request through the real Worker, as a client would. */
async function send<Result>(method: string, params: Record<string, unknown>): Promise<Result> {
	const headers = new Headers({
		Accept: "application/json, text/event-stream",
		"Content-Type": "application/json",
		Host: "localhost",
		"MCP-Protocol-Version": PROTOCOL_VERSION,
		"Mcp-Method": method,
	});
	if (typeof params.name === "string") headers.set("Mcp-Name", params.name);

	const response = await exports.default.fetch("http://localhost/mcp", {
		method: "POST",
		headers,
		body: JSON.stringify({
			jsonrpc: "2.0",
			id: 1,
			method,
			params: {
				...params,
				_meta: {
					"io.modelcontextprotocol/protocolVersion": PROTOCOL_VERSION,
					"io.modelcontextprotocol/clientInfo": { name: "test", version: "1.0.0" },
					"io.modelcontextprotocol/clientCapabilities": {},
				},
			},
		}),
	});
	const body = await response.json<{ result?: Result; error?: unknown }>();
	if (!body.result) throw new Error(`No result: ${JSON.stringify(body)}`);
	return body.result;
}

function callTool(name: string, args: Record<string, unknown>): Promise<ToolResult> {
	return send<ToolResult>("tools/call", { name, arguments: args });
}

/** Calls a tool the way clients on the older MCP protocol do. The answer arrives as an event stream. */
async function callToolOlderProtocol(name: string, args: Record<string, unknown>): Promise<ToolResult> {
	const response = await exports.default.fetch("http://localhost/mcp", {
		method: "POST",
		headers: {
			Accept: "application/json, text/event-stream",
			"Content-Type": "application/json",
			Host: "localhost",
			"MCP-Protocol-Version": "2025-11-25",
		},
		body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
	});
	const text = await response.text();
	const data = text.split("\n").find((line) => line.startsWith("data: "));
	if (!data) throw new Error(`No result: ${response.status} ${text}`);
	return (JSON.parse(data.slice("data: ".length)) as { result: ToolResult }).result;
}

function errorText(result: ToolResult): string {
	expect(result.isError).toBe(true);
	expect(result.structuredContent).toBeUndefined();
	return result.content[0]?.text ?? "";
}

it("lists both tools with their inputs", async () => {
	const { tools } = await send<{ tools: ListedTool[] }>("tools/list", {});
	expect(tools.map((tool) => tool.name).sort()).toEqual(["get_time", "greet"]);

	const greet = tools.find((tool) => tool.name === "greet");
	expect(greet?.inputSchema.required).toEqual(["name"]);

	const getTime = tools.find((tool) => tool.name === "get_time");
	expect(getTime?.inputSchema.properties).toHaveProperty("timezone");
	expect(getTime?.inputSchema.required ?? []).not.toContain("timezone");
	expect(getTime?.description).toContain("supply the matching IANA timezone");
});

describe("greet", () => {
	it.each([
		["a simple name", "Hawamah"],
		["a space between words", "Mary Ann"],
		["Urdu letters", "حوامہ فیاض"],
		["Urdu letters with vowel marks", "مُحَمَّد"],
		["a Persian name with a zero-width non-joiner", "علی\u200Cرضا"],
		["Hindi letters with vowel signs", "अमित"],
		["an accent stored as a separate mark", "Jose\u0301"],
		["Chinese characters", "李小龙"],
		["a hyphen", "Jean-Luc"],
		["a straight apostrophe", "O'Brien"],
		["a curly apostrophe", "O’Brien"],
		["exactly 100 characters", "a".repeat(100)],
	])("accepts %s", async (_label, name) => {
		const result = await callTool("greet", { name });
		expect(result.isError).not.toBe(true);
		expect(result.structuredContent?.greeting).toContain(`Hello, ${name}!`);
		expect(result.content[0]?.text).toBe(result.structuredContent?.greeting);
	});

	it("trims whitespace at both ends", async () => {
		const result = await callTool("greet", { name: " \t Mary Ann \n " });
		expect(result.structuredContent?.greeting).toContain("Hello, Mary Ann!");
	});

	it("measures the length after trimming", async () => {
		const result = await callTool("greet", { name: `  ${"a".repeat(100)}  ` });
		expect(result.isError).not.toBe(true);
	});

	it.each([
		["an empty name", "", "empty"],
		["only whitespace", "   ", "empty"],
		["digits", "Ali2", "Numbers and other symbols"],
		["digits from another script", "علی۲", "Numbers and other symbols"],
		["a symbol", "Ali@home", "Numbers and other symbols"],
		["an emoji", "Ali 😀", "Numbers and other symbols"],
		["markup", "<b>Ali</b>", "Numbers and other symbols"],
		["a line break inside the name", "Ali\nKhan", "Numbers and other symbols"],
		["punctuation with no letters", "-'-", "must contain letters"],
		["a zero-width non-joiner with no letters", "\u200C", "must contain letters"],
		["101 characters", "a".repeat(101), "100 characters or fewer"],
	])("refuses %s", async (_label, name, message) => {
		expect(errorText(await callTool("greet", { name }))).toContain(message);
	});

	it("refuses a missing name", async () => {
		expect(errorText(await callTool("greet", {}))).toContain("name");
	});
});

describe("get_time", () => {
	it("uses UTC and says that it is the default", async () => {
		const before = Date.now();
		const result = await callTool("get_time", {});
		expect(result.structuredContent).toMatchObject({ timezone: "UTC", timezone_source: "default" });
		expect(result.content[0]?.text).toContain("UTC was used as the default");

		const returned = Date.parse(result.structuredContent?.utc_time ?? "");
		expect(Math.abs(returned - before)).toBeLessThan(30_000);
	});

	it.each([
		["Asia/Karachi", 5 * 60],
		["Asia/Kathmandu", 5 * 60 + 45],
		["UTC", 0],
	])("returns the time in %s", async (timezone, offsetMinutes) => {
		const result = await callTool("get_time", { timezone });
		expect(result.structuredContent).toMatchObject({ timezone, timezone_source: "requested" });
		expect(result.content[0]?.text).not.toContain("default");

		// These zones have no daylight saving, so the expected clock is UTC plus a
		// fixed offset, worked out without asking Intl for the timezone again.
		const utc = Date.parse(result.structuredContent?.utc_time ?? "");
		const shifted = new Date(utc + offsetMinutes * 60_000);
		const minutes = String(shifted.getUTCMinutes()).padStart(2, "0");
		const seconds = String(shifted.getUTCSeconds()).padStart(2, "0");
		const clock = `${shifted.getUTCHours() % 12 || 12}:${minutes}:${seconds}`;
		expect(result.structuredContent?.local_time).toContain(`${shifted.getUTCDate()}, ${shifted.getUTCFullYear()}`);
		expect(result.structuredContent?.local_time).toContain(` ${clock}`);
	});

	it.each(["Lahore", "Asia/Lahore", "+05:00", "UTC+5", "", "x".repeat(65)])(
		"refuses %j and does not guess",
		async (timezone) => {
			expect(errorText(await callTool("get_time", { timezone }))).toContain("IANA timezone");
		},
	);

	it("suggests a valid format in the error", async () => {
		const text = errorText(await callTool("get_time", { timezone: "Lahore" }));
		expect(text).toContain('"Lahore" is not a valid IANA timezone');
		expect(text).toContain("Asia/Karachi");
	});
});

describe("concurrent requests", () => {
	// Every name is unique, and none is part of another name or of the greeting's
	// own words, so finding one in the wrong response always means a mix-up.
	const names = [
		"Aisha", "Bilal", "Chen", "Dmitri", "Elena", "Fatima", "Gustavo", "Hana", "Ibrahim", "Jamal",
		"Kavya", "Leila", "Mateo", "Nadia", "Oluwaseun", "Priya", "Quentin", "Rashid", "Sofia", "Tariq",
	];

	// Both protocols matter. A call on the newer one finishes too quickly to overlap
	// with the others here, so only the older one catches a McpServer that is shared.
	it.each([
		["the 2026-07-28 protocol", callTool],
		["the older protocol", callToolOlderProtocol],
	])("gives each of 20 simultaneous greet calls its own name on %s", async (_label, call) => {
		expect(new Set(names).size).toBe(20);

		// map() starts all 20 calls before Promise.all waits for any of them.
		const results = await Promise.all(names.map((name) => call("greet", { name })));

		expect(results).toHaveLength(20);
		for (const [index, result] of results.entries()) {
			const ownName = names[index];
			expect(result.isError).not.toBe(true);
			expect(result.structuredContent?.greeting).toBe(`Hello, ${ownName}! It's lovely to meet you.`);

			const wholeResponse = JSON.stringify(result);
			const namesFound = names.filter((name) => wholeResponse.includes(name));
			expect(namesFound).toEqual([ownName]);
		}
	});
});
