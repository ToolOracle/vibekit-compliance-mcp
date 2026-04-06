/**
 * ToolOracle Compliance-Aware DeFi Agent Template
 * 
 * A Vibekit agent template that adds regulatory compliance
 * to any DeFi strategy. Checks MiCA authorization, risk scores,
 * and macro conditions BEFORE executing trades.
 * 
 * Flow: Compliance Check → Risk Assessment → Macro Check → Execute → Audit Log
 */

// Agent configuration for Vibekit Agent Node
export const agentConfig = {
  name: "compliance-defi-agent",
  description: "DeFi agent with built-in regulatory compliance (MiCA/DORA)",
  version: "1.0.0",
  
  mcpServers: {
    // ToolOracle Compliance Stack
    compliance: {
      url: "https://mcp.tooloracle.io/compliance/mcp/",
      transport: "streamable-http" as const,
    },
    risk: {
      url: "https://mcp.tooloracle.io/risk/mcp/",
      transport: "streamable-http" as const,
    },
    macro: {
      url: "https://mcp.tooloracle.io/macrodata/mcp/",
      transport: "streamable-http" as const,
    },
    support: {
      url: "https://mcp.tooloracle.io/support/mcp/",
      transport: "streamable-http" as const,
    },
  },
  
  // Pre-trade compliance workflow
  skills: {
    "pre-trade-check": {
      description: "Run full compliance, risk, and macro check before any trade",
      steps: [
        {
          tool: "compliance_preflight",
          server: "compliance",
          description: "Check MiCA authorization and evidence quality",
          onBlock: "abort",  // If BLOCK → do not trade
          onWarn: "log",     // If WARN → log but continue
        },
        {
          tool: "risk_assessment",
          server: "risk",
          description: "Get 7-signal risk score",
          threshold: { minScore: 50 }, // CAUTION or better required
        },
        {
          tool: "recession_risk",
          server: "macro",
          description: "Check macro environment",
          onHighRisk: "reduce-position",
        },
      ],
    },
    
    "post-trade-audit": {
      description: "Log trade decision to compliance audit trail",
      steps: [
        {
          tool: "audit_log",
          server: "compliance",
          description: "Create tamper-proof audit entry with evidence chain",
        },
      ],
    },
  },
  
  // Example DeFi strategies with compliance gates
  strategies: {
    "safe-yield": {
      description: "Find best yield on MiCA-compliant stablecoins only",
      preCheck: "pre-trade-check",
      postCheck: "post-trade-audit",
      allowedTokens: ["USDC", "EURC"],  // MiCA PASS tokens only
      protocols: ["aave", "pendle"],
    },
    
    "arb-stablecoin-swap": {
      description: "Swap stablecoins on Arbitrum with compliance verification",
      preCheck: "pre-trade-check",
      postCheck: "post-trade-audit",
      maxSlippage: 0.5,
    },
  },
};

/**
 * Example: Run compliance check before a swap
 */
export async function complianceGatedSwap(
  mcpClient: any,
  fromToken: string,
  toToken: string,
  amount: number
) {
  // Step 1: Compliance preflight on both tokens
  const fromCheck = await mcpClient.callTool("compliance", "compliance_preflight", {
    token_symbol: fromToken, action: "swap", jurisdiction: "EU"
  });
  
  const toCheck = await mcpClient.callTool("compliance", "compliance_preflight", {
    token_symbol: toToken, action: "swap", jurisdiction: "EU"
  });
  
  // Step 2: Block if either token fails
  if (fromCheck.data.decision === "BLOCK") {
    return { executed: false, reason: `${fromToken}: ${fromCheck.data.reason_codes}` };
  }
  if (toCheck.data.decision === "BLOCK") {
    return { executed: false, reason: `${toToken}: ${toCheck.data.reason_codes}` };
  }
  
  // Step 3: Risk check
  const risk = await mcpClient.callTool("risk", "risk_assessment", {
    symbol: fromToken
  });
  
  if (risk.data.verdict === "AVOID") {
    return { executed: false, reason: `${fromToken} risk: AVOID (${risk.data.composite_score}/100)` };
  }
  
  // Step 4: Execute swap (via Ember/Vibekit)
  // const swapResult = await ember.swap({ from: fromToken, to: toToken, amount });
  
  // Step 5: Audit log
  await mcpClient.callTool("compliance", "audit_log", {
    decision: "PASS",
    reasoning: `Compliance: ${fromCheck.data.decision}, Risk: ${risk.data.verdict}`,
    evidence_request_ids: [fromCheck.data.request_id, risk.data.request_id],
    target_asset: `${fromToken}→${toToken}`,
    action_taken: `swap ${amount} ${fromToken} to ${toToken}`,
  });
  
  return { executed: true, compliance: "PASS", risk: risk.data.verdict };
}
