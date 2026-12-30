import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

// \p{L} is any letter in any language. \p{M} is a combining mark, such as an
// Urdu vowel sign or an accent stored separately from its letter. \u200C is the
// invisible zero-width non-joiner, which some Urdu and Persian names contain.
const ALLOWED_NAME_CHARACTERS = /^[\p{L}\p{M}\u200C '’-]+$/u;
const CONTAINS_A_LETTER = /\p{L}/u;

const greetInput = z.object({
	name: z
		.string()
		.trim() // Runs first, so every check below sees the trimmed name.
		.min(1, "The name is empty. Provide a name that contains letters.")
		.max(100, "The name is too long. Use 100 characters or fewer.")
		// refine() rather than regex(): regex() would also publish the pattern to
		// clients, and a strict client could then refuse a name we would have trimmed.
		.refine((name) => ALLOWED_NAME_CHARACTERS.test(name) && CONTAINS_A_LETTER.test(name), {
			error:
				"The name must contain letters, and may also contain spaces, hyphens and apostrophes. Numbers and other symbols are not allowed.",
		})
		.describe(
			"The person's name, in any language, such as \"Mary Ann\", \"O'Brien\" or \"حوامہ\". Letters, spaces, hyphens and apostrophes only, up to 100 characters.",
		),
});

const greetOutput = z.object({
	greeting: z.string().describe("The friendly greeting."),
});

function isIanaTimezone(timezone: string): boolean {
	// Intl also accepts offsets such as "+05:00", which are not IANA names.
	if (/^[+-]/.test(timezone)) return false;
	try {
		new Intl.DateTimeFormat("en-US", { timeZone: timezone });
		return true;
	} catch {
		return false; // Intl throws a RangeError for a timezone it doesn't know.
	}
}

const getTimeInput = z.object({
	timezone: z
		.string()
		.max(64, "The timezone is too long to be an IANA timezone name.")
		.refine(isIanaTimezone, {
			error: (issue) =>
				`${JSON.stringify(issue.input)} is not a valid IANA timezone. Use a name such as "Asia/Karachi" or "Europe/London", or leave timezone out to get UTC.`,
		})
		.optional()
		.describe(
			'IANA timezone name, such as "Asia/Karachi" or "America/New_York". Not a city alone ("Lahore") and not an offset ("+05:00"). Defaults to UTC when left out.',
		),
});

const getTimeOutput = z.object({
	local_time: z.string().describe("The current date and time in the timezone used."),
	utc_time: z.string().describe("The same moment in UTC, in ISO 8601 format."),
	timezone: z.string().describe("The timezone used for local_time."),
	timezone_source: z
		.enum(["requested", "default"])
		.describe('"requested" if the caller supplied the timezone, "default" if UTC was used because none was supplied.'),
});

/** Adds this server's tools to a newly built MCP server. */
export function registerTools(server: McpServer): void {
	server.registerTool(
		"greet",
		{
			title: "Greet a person",
			description:
				"Return a friendly greeting for one person. Use it when the user asks to greet, welcome or say hello to someone by name.",
			inputSchema: greetInput,
			outputSchema: greetOutput,
			annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
		},
		async ({ name }) => {
			const greeting = `Hello, ${name}! It's lovely to meet you.`;
			return {
				content: [{ type: "text", text: greeting }],
				structuredContent: { greeting },
			};
		},
	);

	server.registerTool(
		"get_time",
		{
			title: "Get the current time",
			description:
				"Return the current date and time in one timezone. Use it when the user asks what time or date it is. If you know the user's timezone, or they name a place, supply the matching IANA timezone, because this server cannot detect where the user is. If timezone is left out, the result is in UTC and is marked as the default, so do not present it as the user's local time.",
			inputSchema: getTimeInput,
			outputSchema: getTimeOutput,
			annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
		},
		async ({ timezone }) => {
			const now = new Date();
			const timezoneUsed = timezone ?? "UTC";
			const localTime = new Intl.DateTimeFormat("en-US", {
				dateStyle: "full",
				timeStyle: "long",
				timeZone: timezoneUsed,
			}).format(now);
			const note =
				timezone === undefined ? " No timezone was supplied, so UTC was used as the default." : "";

			return {
				content: [{ type: "text", text: `Current time in ${timezoneUsed}: ${localTime}.${note}` }],
				structuredContent: {
					local_time: localTime,
					utc_time: now.toISOString(),
					timezone: timezoneUsed,
					timezone_source: timezone === undefined ? ("default" as const) : ("requested" as const),
				},
			};
		},
	);
}
