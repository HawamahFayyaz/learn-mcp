# Step 01 notes: Hello World MCP server

Live server: https://learn-mcp-step-01.stockroom-mcp-lab.workers.dev/mcp
Route:  On my own 
Hours:  at home 10+ · total 10+

## What I built and how to run it

A small remote MCP server on Cloudflare Workers. It has two read-only tools and no sign-in, so anyone with the URL can call them:

- `greet` takes a person's name and returns a friendly greeting.
- `get_time` returns the current time in the timezone you ask for, or in UTC if you leave it out.

Run every command below from this folder, `step-01-hello-world/`.

### Run it on your computer

```bash
npm install
npm run dev
```

The local MCP endpoint is `http://localhost:5173/mcp`. If that port is busy, use the address the command prints. Stop the server with Ctrl+C.

### Test it

```bash
npm run typecheck
npm test
```

To try the tools by hand, keep `npm run dev` running and open the MCP Inspector in a second terminal:

```bash
npx @modelcontextprotocol/inspector@latest
```

Choose Streamable HTTP, enter the local endpoint above, connect, and call each tool.

### Deploy it

Sign in once. In PowerShell, the first line makes `cf` refuse to save the sign-in as plain text. On Windows it needs `npm install -g @napi-rs/keyring@1.3.0` first.

```powershell
$env:CLOUDFLARE_AUTH_USE_KEYRING='true'
npx cf auth login --use-keyring
npx cf auth whoami
```

Check that `whoami` shows the bootcamp account, then deploy:

```bash
npx cf deploy --no-provision
```

This publishes `learn-mcp-step-01` at the live URL above. `--no-provision` stops `cf` from creating extra resources, and this step needs none.

## My decisions

1. I chose UTC as the default timezone for `get_time` because it is a clear, consistent default when the caller does not provide a timezone. I also allowed the model to provide a valid IANA timezone, such as `Asia/Karachi`.

2. I chose to accept international names in `greet`, including spaces, hyphens, apostrophes. Names should not be restricted to English letters because people use different writing systems.

3. I chose secure credential storage with the Windows keyring instead of plain-text storage for my Cloudflare login. I also used a fresh McpServer for each request so that requests do not share server-specific state.

## Practice

Practice: 1 C, 2 C, 3 B, 4 A, 5 A, 6 A, 7 B, 8 A, 9 B, 10 D, 11 A, 12 C, 13 B, 14 B, 15 D.

## Reflection

- What I learned: I learned how to create a simple MCP server with a greeting tool and deploy it to Cloudflare.
- What was hard, and how I got past it: The hard part was connecting my laptop to Cloudflare and deploying the server. I got past it with Claude's help.
- What I will learn next on my own: I will explore Cloudflare's other options, and next time I will try to do it without Claude's help.
