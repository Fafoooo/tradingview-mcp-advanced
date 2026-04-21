# tradingview-mcp-advanced

Advanced MCP and CLI bridge for a locally running TradingView Desktop instance. It connects to TradingView Desktop over Chrome DevTools Protocol (CDP), keeps the robust base from the upstream project, adds a morning-session workflow, and extends drawing support for strategy work.

> [!WARNING]
> This project is unofficial. It is not affiliated with, endorsed by, or associated with TradingView Inc.

> [!IMPORTANT]
> TradingView Desktop must be running locally and must expose a remote debugging port such as `9222`.

## Attribution

Based on tradesdontlie/tradingview-mcp

Includes ideas and/or code adapted from LewisWJackson/tradingview-mcp-jackson

Both upstream repositories are MIT-licensed. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for exact attribution and source references.

## What This Project Is

- A local MCP server for reading and controlling a live TradingView Desktop chart.
- A CLI (`tv`) for health checks, chart changes, screenshots, UI automation, Pine workflows, and drawings.
- A personal workflow layer with `morning_brief`, `session_save`, and `session_get`.
- An extended drawing system that validates `points: [{ time, price }, ...]` per supported shape.

## What Was Kept And Why

- `tradesdontlie/tradingview-mcp` is the technical base because it already includes stronger CDP sanitization, finite-number validation, and wider test coverage.
- `LewisWJackson/tradingview-mcp-jackson` is used selectively for the morning-brief workflow, session persistence, and rules-driven daily process.
- We do not blindly merge Jackson changes that weaken sanitization or interpolate raw values into evaluated page scripts.

## Supported Drawing Tools

The generic `draw_shape` tool accepts `points` and supports these shapes:

- `horizontal_line`
- `vertical_line`
- `trend_line`
- `rectangle`
- `text`
- `fib_retracement`
- `elliott_impulse_wave`
- `elliott_correction`
- `long_position`
- `short_position`

Dedicated advanced tools are also exposed:

- `draw_fibonacci_retracement`
- `draw_elliott_impulse_wave`
- `draw_elliott_correction`
- `draw_long_position`
- `draw_short_position`

## Local Setup

```bash
git clone git@github.com:Fafoooo/tradingview-mcp-advanced.git
cd tradingview-mcp-advanced
npm install
cp rules.example.json rules.json
```

Start the MCP server directly:

```bash
node src/server.js
```

Or use the CLI:

```bash
tv status
tv state
tv screenshot --region chart
```

## Connect TradingView Desktop

If TradingView Desktop is not already running in debug mode, start it with:

```bash
/Applications/TradingView.app/Contents/MacOS/TradingView --remote-debugging-port=9222
```

Or let the project try to launch it:

```bash
tv launch
```

Then verify the connection:

```bash
tv status
tv discover
tv ui-state
```

## Morning Workflow

1. Copy `rules.example.json` to `rules.json`.
2. Fill in your watchlist, bias criteria, and risk rules.
3. Run:

```bash
tv brief
```

Persist the resulting session note:

```bash
tv session save --brief "BTC bullish above VWAP; wait for NY open pullback."
tv session get
```

## Advanced Drawing Examples

CLI examples:

```bash
tv draw fib --points '[{"time":1713690000,"price":94400},{"time":1713700800,"price":95850}]'
tv draw elliott-impulse --points '[{"time":1713690000,"price":94400},{"time":1713693600,"price":94950},{"time":1713697200,"price":94780},{"time":1713700800,"price":95620},{"time":1713704400,"price":95360},{"time":1713708000,"price":96240}]'
tv draw elliott-correction --points '[{"time":1713708000,"price":96240},{"time":1713711600,"price":95710},{"time":1713715200,"price":96030},{"time":1713718800,"price":95280}]'
tv draw long-position --points '[{"time":1713690000,"price":95000},{"time":1713700800,"price":95750}]'
tv draw short-position --points '[{"time":1713690000,"price":95000},{"time":1713700800,"price":94200}]'
```

MCP tool payload examples:

```json
{
  "tool": "draw_fibonacci_retracement",
  "arguments": {
    "points": [
      { "time": 1713690000, "price": 94400 },
      { "time": 1713700800, "price": 95850 }
    ]
  }
}
```

```json
{
  "tool": "draw_elliott_impulse_wave",
  "arguments": {
    "points": [
      { "time": 1713690000, "price": 94400 },
      { "time": 1713693600, "price": 94950 },
      { "time": 1713697200, "price": 94780 },
      { "time": 1713700800, "price": 95620 },
      { "time": 1713704400, "price": 95360 },
      { "time": 1713708000, "price": 96240 }
    ]
  }
}
```

```json
{
  "tool": "draw_long_position",
  "arguments": {
    "points": [
      { "time": 1713690000, "price": 95000 },
      { "time": 1713700800, "price": 95750 }
    ]
  }
}
```

## Test And Smoke-Check Workflow

Offline unit tests:

```bash
npm test
```

Live desktop checks:

```bash
npm run smoke:desktop
tv status
tv symbol AAPL
tv timeframe 60
tv screenshot --region chart --output smoke-chart
tv draw shape --type horizontal_line --points '[{"time":1713690000,"price":95000}]'
tv ui-state
```

## Risks And Disclaimers

- This project depends on undocumented internal TradingView Desktop APIs and DOM structure that may change without notice.
- Use only against your own locally running TradingView Desktop instance.
- The source code in this repository is MIT-licensed, but that does not grant rights to TradingView software, market data, trademarks, or services.
