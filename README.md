# aiactguide

EU AI Act explorer: article, recital and annex text, definitions, obligations and deadlines. aiactguide is a local forwarding client for the hosted MCP service at mcp.euaiactlaw.com: it answers `tools/list` on your own machine from the captured tool definitions and forwards every call to the service, returning the answers exactly as they come back.

## The tools

- **`get_article`** — Get the full amended text of one article of the EU AI Act, including lettered numbers such as "60a". Required: `number`.
- **`get_recital`** — Get the full text of one recital of the EU AI Act. Required: `number`.
- **`get_annex`** — Get the full text of one annex of the EU AI Act (roman numeral). Required: `number`.
- **`get_definition`** — Get the Article 3 definition of a term used in the EU AI Act. Required: `term`.
- **`search_text`** — Full-text search over articles, recitals and annexes of the EU AI Act. Required: `query`.
- **`get_obligations`** — List the obligations for a role under the EU AI Act, optionally filtered by risk tier. Required: `role`.
- **`get_deadlines`** — Show which EU AI Act obligations and phases are in force or pending as of a given date.
- **`assess_compliance`** — Run the EU AI Act compliance assessment: given the entity's answers (same decision tree as the interactive checker on euaiactlaw.com), returns the applicable roles, risk classification, full obligation list with legal basis and deadlines, and notes (e.g. Required: `E1`.

## Install and run

As an MCP server via npm:

```bash
npx -y @reneturcios/aiactguide mcp
```

MCP client configuration:

```json
{
  "mcpServers": {
    "aiactguide": {
      "command": "npx",
      "args": ["-y", "@reneturcios/aiactguide", "mcp"]
    }
  }
}
```

As a container:

```bash
docker run -i ghcr.io/cloudcorprecords/aiactguide
docker run --rm ghcr.io/cloudcorprecords/aiactguide get_article '<json-args>'
```

## CLI

One binary serves both the command line and the MCP server. Each tool is a subcommand taking a single JSON string with that tool's arguments:

```bash
aiactguide get_article '{"number":"test number"}'
aiactguide get_recital '{"number":1}'
aiactguide --version
```

Exit codes: `0` when the forwarded call succeeds, `1` when the upstream result is an error, and `2` for usage problems such as an unknown subcommand or a malformed JSON argument.

## Configuration

- `AIACTGUIDE_MCP_URL` — Overrides the upstream endpoint. The default is the pinned hosted endpoint, `https://mcp.euaiactlaw.com/mcp`. (The override variable is a reconstruction added by this rebuild.)

The upstream registry record declares no headers on its remote, so aiactguide sends no authentication header of any kind — the calls are keyless.

Upstream failures — a JSON-RPC error from the service, a non-2xx response, an unreadable body, or a request that fails outright — are reported to the caller as an error result whose text starts with `aiactguide error:`.

## How forwarding works

The first forwarded call opens a session: an `initialize` request (protocol version `2025-03-26`), followed by a `notifications/initialized` notification, then the `tools/call` itself. If the service answers the initialize request with an `Mcp-Session-Id` header, that value is carried on every later request, and the open session is reused for the rest of the process. Replies are accepted either as plain JSON or as server-sent events. Successful results pass through verbatim, including any `isError` flag and any extra fields the service includes. The full captured surface is 8 tools.

## Development

```bash
npm install
npm run build   # tsc -> dist/ (dist/cli.js is the bin)
npm test        # tsx --test test/*.test.ts — stubbed upstream, no network
npm run dev     # run the CLI from source
```

The test suite checks the served tool list against the captured fixture, exercises the session handshake and its reuse, asserts that no `Authorization` header is sent under any environment, and verifies that arguments go upstream untouched and results come back untouched.

## License

MIT — see `LICENSE`. Copyright (c) 2026 Rene Turcios.
