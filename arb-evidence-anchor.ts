/**
 * ToolOracle Compliance Evidence Anchor — Arbitrum One
 * 
 * Writes compliance decision hashes to Arbitrum for permanent verification.
 * Every PASS/WARN/BLOCK decision gets an on-chain proof.
 * 
 * Usage:
 *   const txHash = await anchorEvidence({
 *     requestId: "fo-abc123",
 *     tool: "compliance_preflight",
 *     decision: "PASS",
 *     evidenceHash: "sha256:a9b51f982144d38b",
 *     tokenSymbol: "USDC"
 *   });
 */

import { ethers } from "ethers";

const ARB_RPC = "https://arb1.arbitrum.io/rpc";
const EVIDENCE_TOPIC = ethers.id("ComplianceEvidence(string,string,string,bytes32,uint256)");

interface ComplianceEvidence {
  requestId: string;
  tool: string;
  decision: string;
  evidenceHash: string;
  tokenSymbol: string;
}

// Minimal contract ABI for evidence logging
const EVIDENCE_ABI = [
  "event ComplianceEvidence(string indexed requestId, string tool, string decision, bytes32 evidenceHash, uint256 timestamp)",
  "function logEvidence(string requestId, string tool, string decision, bytes32 evidenceHash) external"
];

// Contract deployment bytecode (minimal evidence logger)
const EVIDENCE_BYTECODE = `
// SPDX-License-Identifier: MIT
// Pragma: solidity ^0.8.20
// ToolOracle Compliance Evidence Logger — Arbitrum One
//
// Stores SHA-256 hashes of compliance decisions on-chain.
// No sensitive data — only hashes for verification.
//
// Deployed by: FeedOracle Technologies
// Purpose: Permanent, tamper-proof compliance audit trail
`;

export async function anchorEvidence(
  evidence: ComplianceEvidence,
  privateKey: string
): Promise<string> {
  const provider = new ethers.JsonRpcProvider(ARB_RPC);
  const wallet = new ethers.Wallet(privateKey, provider);
  
  // Encode evidence as calldata (cheapest on-chain storage)
  const payload = ethers.AbiCoder.defaultAbiCoder().encode(
    ["string", "string", "string", "bytes32", "uint256"],
    [
      evidence.requestId,
      evidence.tool,
      evidence.decision,
      ethers.keccak256(ethers.toUtf8Bytes(evidence.evidenceHash)),
      Math.floor(Date.now() / 1000)
    ]
  );
  
  // Send as self-transfer with data (cheapest anchor method)
  const tx = await wallet.sendTransaction({
    to: wallet.address, // self-transfer
    value: 0,
    data: payload,
  });
  
  return tx.hash;
}

// Verify evidence on-chain
export async function verifyEvidence(
  txHash: string,
  expectedHash: string
): Promise<{ verified: boolean; block: number; timestamp: number }> {
  const provider = new ethers.JsonRpcProvider(ARB_RPC);
  const tx = await provider.getTransaction(txHash);
  if (!tx || !tx.data) return { verified: false, block: 0, timestamp: 0 };
  
  const decoded = ethers.AbiCoder.defaultAbiCoder().decode(
    ["string", "string", "string", "bytes32", "uint256"],
    tx.data
  );
  
  const onChainHash = decoded[3];
  const expectedKeccak = ethers.keccak256(ethers.toUtf8Bytes(expectedHash));
  
  const receipt = await provider.getTransactionReceipt(txHash);
  const block = await provider.getBlock(receipt!.blockNumber);
  
  return {
    verified: onChainHash === expectedKeccak,
    block: receipt!.blockNumber,
    timestamp: block!.timestamp
  };
}
