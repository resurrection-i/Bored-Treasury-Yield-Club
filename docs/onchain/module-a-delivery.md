# Fullstack A Delivery Plan

This document defines the delivery scope for the onchain execution owner.

## Mission

Own the chain-level execution loop from `proposal intent` to `Safe-executable calldata`.

## Scope

- Safe setup and signer path
- LI.FI quote extraction
- Safe transaction proposal flow
- oSnap + UMA demo runbook
- Hackathon fallback for manual approvals

## Core statement

The module proves that the project is not only able to describe a treasury action, but also able to convert that action into a Safe-governed transaction payload.

## Deliverables

### D1. LI.FI calldata extraction

- produce one valid `GET /v1/quote` response
- extract `to`, `data`, and `value`
- confirm the payload matches a Safe call transaction

### D2. Safe proposal flow

- initialize a testnet Safe owner signer
- create a Safe transaction from the LI.FI payload
- propose the transaction to the Safe Transaction Service
- record the resulting `safeTxHash`

### D3. Governance demo path

- run one small oSnap + UMA testnet proposal
- demonstrate the waiting and execution path
- replace the dummy payload with the LI.FI payload if the environment allows it

### D4. Hackathon resilience

- pre-approve tokens manually when needed
- prefer same-chain flows before cross-chain flows
- avoid blocking the whole demo on approval automation

## Acceptance criteria

- `npm run quote` returns a quote and Safe payload
- `npm run safe:propose` creates a Safe proposal
- `npm run demo` prints the full quote-to-Safe path
- one manual or replayed oSnap/UMA testnet demo is documented

## Suggested demo script

1. Show the user action that triggers the treasury intent.
2. Show the LI.FI quote output and extracted Safe payload.
3. Show the Safe transaction proposal and hash.
4. Show the governance layer that authorizes execution.
5. Explain any manual token approval used as the hackathon shortcut.

## Key risks

- Safe transaction service credentials missing
- testnet Safe not indexed yet
- token allowance missing
- oSnap hosted flow partially deprecated

## Fallback line for presentation

We optimized for a reliable end-to-end execution path first. Where automation created demo risk, we used controlled manual approval so the governance-to-execution loop stayed intact.
