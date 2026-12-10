# ToolOracle Compliance MCP Server for Vibekit

> **Status (2026-12-10):** `compliance_preflight` and most compliance tools are on hold (they answer `tool_unavailable`; not sold). Tool classes (FREE / PAID / HOLD) are listed in https://tooloracle.io/.well-known/x402.json; paid endpoints (x402-v2, USDC on Base) are listed at https://tooloracle.io/.well-known/x402

> **The missing compliance layer for Arbitrum DeFi agents.**  
> Every Vibekit agent can trade — now they can prove they traded compliantly.

## Why This Matters

MiCA regulation takes effect July 2026. After that date, any agent executing stablecoin transactions in the EU must verify:
- Is this token MiCA-authorized? (Art. 16–20)
- Is the peg stable? (Art. 35)
- Is the issuer significant? (Art. 45/58)
- Are reserves adequate? (Art. 24/25/53)

No Vibekit agent currently checks any of this. This MCP server adds that capability.

## What It Does

**Pre-Trade Compliance** — Before any swap/transfer, check if the token passes regulatory screening:
```
compliance_preflight("USDT") → BLOCK (not MiCA-authorized)
compliance_preflight("USDC") → PASS (verified, Circle, BNY Mellon)
```

**Risk Intelligence** — 7-signal risk scoring for any stablecoin:
```
risk_assessment("USDC") → SAFE (score: 87/100)
risk_assessment("USDT") → CAUTION (score: 62/100, MiCA missing)
```

**Macro Awareness** — Is now a good time to execute?
```
recession_risk() → LOW_RISK (expansion phase)
yield_curve() → NORMAL (no inversion)
```

**On-Chain Evidence** — compliance responses carry an ES256K-signed receipt (its output hash does not currently bind the returned output). Historical anchor references (Polygon block 84,921,488; XRPL) were not re-verified on 2026-12-10.

## Tools (4 servers)

### ComplianceOracle
| Tool | Description |
|------|-------------|
| `compliance_preflight` | PASS/WARN/BLOCK pre-trade check |
| `mica_status` | MiCA authorization status (ESMA cross-referenced) |
| `peg_deviation` | Real-time peg deviation (Art. 35) |
| `significant_issuer` | €5B threshold check (Art. 45/58) |
| `interest_check` | Yield prohibition scan (Art. 23/52) |
| `reserve_quality` | Reserve composition analysis (Art. 24/25/53) |
| `document_compliance` | Recovery/redemption plan status |
| `evidence_bundle` | Multi-framework signed evidence pack |
| `ai_query` | Natural language compliance question |
| ... | + 16 more (custody, liquidity, KYA, audit trail) |

### RiskOracle (13 tools)
| Tool | Description |
|------|-------------|
| `risk_assessment` | 7-signal stablecoin risk score (0-100) |
| `peg_status` | Current peg deviation + stability |
| `supply_flow` | Minting/burning trends |
| `holder_data` | Whale concentration analysis |
| `compare` | Head-to-head stablecoin comparison |
| ... | + 8 more |

### MacroOracle
| Tool | Description |
|------|-------------|
| `recession_risk` | (live name: `recession_risk_v1`) US recession probability (Federal Reserve Board, NY Fed and BLS primary sources; FRED-only series unavailable) |
| `fed_watch` | (not in the live `tools/list` 2026-12-10; nearest: `fed_rates`) Federal funds rate + forward guidance |
| `yield_curve` | 2Y/10Y spread, inversion detection |
| `defi_rates` | (not in the live `tools/list` 2026-12-10) DeFi vs TradFi rate comparison |
| ... | + 9 more |

### SupportOracle
| Tool | Description |
|------|-------------|
| `support_health_check` | System-wide health (10 services) |
| `support_diagnose` | Auto-diagnosis of any error |
| `support_onboarding` | Step-by-step agent setup guide |
| ... | + 5 more |

## Quick Start

Add to your Vibekit agent config:

```json
{
  "mcpServers": {
    "tooloracle-compliance": {
      "url": "https://mcp.tooloracle.io/compliance/mcp/",
      "transport": "streamable-http"
    },
    "tooloracle-risk": {
      "url": "https://mcp.tooloracle.io/risk/mcp/",
      "transport": "streamable-http"
    },
    "tooloracle-macro": {
      "url": "https://tooloracle.io/macro/mcp/",
      "transport": "streamable-http"
    },
    "tooloracle-support": {
      "url": "https://mcp.tooloracle.io/support/mcp/",
      "transport": "streamable-http"
    }
  }
}
```

## Example: Pre-Trade Compliance Agent

```typescript
// Before executing any DeFi trade on Arbitrum:
const preflight = await mcpClient.callTool("compliance_preflight", {
  token_symbol: "USDC",
  action: "swap",
  jurisdiction: "EU"
});

if (preflight.decision === "BLOCK") {
  console.log("Trade blocked:", preflight.reason_codes);
  return; // Do not execute
}

if (preflight.decision === "WARN") {
  // Log warning but allow trade
  await mcpClient.callTool("audit_log", {
    decision: "WARN",
    reasoning: preflight.reason_codes.join(", "),
    evidence_request_ids: [preflight.request_id]
  });
}

// Safe to execute trade
await ember.swap({ from: "USDC", to: "ARB", amount: 1000 });
```

## Architecture

```
Vibekit Agent
    │
    ├── Ember MCP (DeFi execution)     ← existing
    ├── ToolOracle Compliance MCP       ← this contribution
    │   ├── ComplianceOracle            — MiCA/DORA checks
    │   ├── RiskOracle (13 tools)       — stablecoin risk scoring
    │   ├── MacroOracle                 — economic intelligence
    │   └── SupportOracle               — self-healing diagnostics
    │
    └── On-chain evidence anchoring
        ├── Polygon (proof-of-prior-art)
        ├── XRPL (beacon pulse)
        └── Arbitrum (new: compliance evidence)
```

## On-Chain Verification on Arbitrum

Every `compliance_preflight` result includes:
- `evidence_hash`: SHA-256 hash of the decision data
- `signature`: ES256K cryptographic signature
- `request_id`: Unique correlation ID

On-chain anchoring of these records is not currently verified.

## Pricing

**Free tier**: free tools need no API key; tools on hold are not available.  
**x402 micropayments**: x402-v2 (USDC on Base) only for the six endpoints listed at https://tooloracle.io/.well-known/x402; no per-call x402 pricing for the tools above.

## Infrastructure

- **4 live MCP servers** on ToolOracle Whitelabel Platform
- **OracleNet integration**: Every response includes trust metadata
- **ES256K signing**: tool-call receipts are ES256K-signed (the receipt does not bind the returned output)

## About ToolOracle

ToolOracle (tooloracle.io) is the MCP distribution platform by FeedOracle Technologies.  
MCP servers serving AI agents across compliance, finance, and blockchain.

**Links:**
- MCP Endpoint: https://mcp.tooloracle.io/compliance/mcp/
- Documentation: https://feedoracle.io/docs.html
- Agent Card: https://tooloracle.io/.well-known/agent.json
- OracleNet Signal: https://tooloracle.io/.well-known/oraclenet.json
