#!/usr/bin/env node
/**
 * D1 Read-Only MCP Server
 *
 * Exposes a single tool: query_d1(sql) that runs SELECT queries against
 * the agency-db D1 database via wrangler CLI. Rejects all write operations.
 *
 * Usage in .claude/settings.local.json:
 * "mcpServers": {
 *   "d1-readonly": {
 *     "command": "node",
 *     "args": ["mcp/d1-readonly/server.js"]
 *   }
 * }
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { execSync } from 'child_process'

const DB_NAME = process.env.D1_DATABASE || 'agency-db'

// Strict write rejection — check before passing to wrangler
const WRITE_PATTERNS = /^\s*(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|TRUNCATE|MERGE|UPSERT|PRAGMA|ATTACH|DETACH|REINDEX|VACUUM|BEGIN|COMMIT|ROLLBACK)/i

function isReadOnly(sql) {
  return !WRITE_PATTERNS.test(sql.trim())
}

const server = new McpServer({
  name: 'd1-readonly',
  version: '1.0.0',
})

server.tool(
  'query_d1',
  'Run a read-only SQL query against the UWC agency D1 database. Only SELECT statements are allowed. Returns the query results as JSON.',
  { sql: z.string().describe('SQL SELECT query to execute against agency-db') },
  async ({ sql }) => {
    if (!isReadOnly(sql)) {
      return {
        content: [{ type: 'text', text: 'REJECTED: Only SELECT queries are allowed. This is a read-only connection.' }],
        isError: true,
      }
    }

    try {
      const result = execSync(
        `npx wrangler d1 execute ${DB_NAME} --remote --command="${sql.replace(/"/g, '\\"')}" --json`,
        { encoding: 'utf-8', timeout: 30000, cwd: process.env.CLAUDE_PROJECT_DIR || process.cwd() }
      )

      // wrangler d1 execute --json returns an array of result objects
      const parsed = JSON.parse(result)
      const rows = parsed?.[0]?.results || []
      const meta = parsed?.[0]?.meta || {}

      return {
        content: [{
          type: 'text',
          text: `Query returned ${rows.length} row(s).\n\n${JSON.stringify(rows, null, 2)}\n\nMeta: ${JSON.stringify(meta)}`,
        }],
      }
    } catch (err) {
      return {
        content: [{ type: 'text', text: `Query failed: ${err.message?.slice(0, 500) || 'Unknown error'}` }],
        isError: true,
      }
    }
  }
)

server.tool(
  'list_tables',
  'List all tables in the UWC agency D1 database.',
  {},
  async () => {
    try {
      const result = execSync(
        `npx wrangler d1 execute ${DB_NAME} --remote --command="SELECT name FROM sqlite_master WHERE type='table' ORDER BY name" --json`,
        { encoding: 'utf-8', timeout: 15000, cwd: process.env.CLAUDE_PROJECT_DIR || process.cwd() }
      )
      const parsed = JSON.parse(result)
      const tables = parsed?.[0]?.results?.map(r => r.name) || []
      return { content: [{ type: 'text', text: `Tables: ${tables.join(', ')}` }] }
    } catch (err) {
      return { content: [{ type: 'text', text: `Failed: ${err.message?.slice(0, 300)}` }], isError: true }
    }
  }
)

const transport = new StdioServerTransport()
await server.connect(transport)
