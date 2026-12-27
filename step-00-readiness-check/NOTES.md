# Step 00 notes: Readiness check

## Tool versions

Checked on December 25, 2026, on Windows 11.

| Tool | Version |
| --- | --- |
| Node.js | v24.24.0 |
| npm | 11.21.3 |
| Git | 2.56.1.windows.2 |
| Cloudflare CLI (`cf`) | 1.4.0 |

## The seven checks

| Check | Passed? | What I read |
| --- | --- | --- |
| 1. Git and GitHub | In progress: fork, clone and diff reading done; commit, tag and push still to do | None |
| 2. The terminal | Yes | None |
| 3. Reading TypeScript | Yes, after a line-by-line explanation and a second exercise | What is a schema?; What does await do? |
| 4. HTTP, JSON and APIs | Yes | What are the parts of a request?; Where does the key go? |
| 5. SQL basics | Yes | None |
| 6. Keeping secrets safe | Yes | Field guide on `.dev.vars` (The words you will meet); the bootcamp's Cloudflare CLI guide (The rule) |
| 7. Working with Claude in a Claude project | Yes | None |

## Skill self-tests: not passed on Windows

Run on December 24, 2026, and again on December 28 after syncing the fork, with Python 3.13.14. The results were the same. We did not edit the skill scripts.

- **work-checker:** 35 of 38 tests passed. The failed tests were "--run reports a passing typecheck", "a saved report carries a valid seal" and "a review below the seal doesn't count as an edit".
- **practice-questions:** the self-test crashed with a `FileNotFoundError` before it printed any results.

These failures don't change Check 7, because its pass conditions in the README don't include the self-tests. Passing both is a separate item in the submission checklist, and that item is still open.

## Reflection

- **What I learned:** I learned how environment variables stay scoped to one terminal session, how to read TypeScript schemas and async/await functions, how HTTP requests/responses and Bearer tokens work, how to trace SQL queries with joins and filters, how `.gitignore` and `.dev.vars` protect secrets, and how real app permissions (disabling auto mode) enforce boundaries instead of relying only on chat instructions.
- **What was hard, and how I got past it:** Reading the TypeScript function with Zod validation and async/await in Check 3 was tough at first, but breaking it down line by line and reading the linked lessons helped me trace how inputs are checked and how await waits for network replies. Switching Claude out of Auto mode in Settings also took a bit of searching. Finding Disable auto mode showed me how permission prompts actually work.
- **What I will learn next on my own:** I will read the Step 01 lessons on building a minimal remote MCP server on Cloudflare Workers and learn how to configure `.claude/settings.json` to block sensitive Git and deployment commands.