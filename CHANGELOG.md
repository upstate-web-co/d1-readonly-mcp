# Changelog

All notable changes to `@upstate-web/d1-readonly-mcp` are documented here.

## [0.1.0] — 2026-05-27

### Added
- Initial public release
- `query_d1(sql)` MCP tool — runs SELECT queries against Cloudflare D1 via wrangler CLI
- Write-blocking regex: catches 15+ SQL mutation patterns (INSERT, UPDATE, DELETE, DROP, ALTER, CREATE, REPLACE, TRUNCATE, MERGE, UPSERT, PRAGMA, ATTACH, DETACH, REINDEX, VACUUM, BEGIN, COMMIT, ROLLBACK) and returns typed errors
- `D1_DATABASE` env var configuration (defaults to `agency-db`)
- Zod schema validation on input
- stdio transport via `@modelcontextprotocol/sdk`

### Notes
- Extracted from UWC's internal d1-readonly MCP server, proven across 3+ months of daily Claude Code use.
- The write-blocking regex is defense-in-depth: wrangler's `d1 execute` would also reject writes, but this catches them before the network call.
- No npm package currently offers safe, agent-accessible D1 read-only queries.
