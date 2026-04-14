# oSnap + UMA Runbook

This runbook is the manual companion to the TypeScript scaffold. The code handles `LI.FI -> Safe`, while this document helps you close the `Snapshot/oSnap/UMA -> Safe` loop during the hackathon.

## Why this split

- `LI.FI` gives you a ready-to-sign `transactionRequest`.
- `Safe` gives you the multisig execution envelope.
- `oSnap + UMA` gives you the governance gate before execution.

For the hackathon, the most reliable path is:

1. build the executable Safe payload in code
2. verify the payload off-chain
3. paste the payload into a Snapshot proposal or raw transaction builder
4. request execution through oSnap
5. wait out the UMA challenge period
6. execute from Safe

## Testnet checklist

- Deploy or reuse a Safe on the same testnet where you want to demo.
- Add the Safe to your Snapshot space treasury section.
- Install `oSnap by UMA` from the Zodiac app inside Safe.
- Set conservative test settings:
  - low bond
  - shortest acceptable liveness for demo purposes
  - voting period aligned with your space rules
- Confirm your Safe owners and threshold before creating any proposal.

## Important current constraint

`oSnap` is officially deprecated and support ended on `2025-12-15` according to Snapshot and UMA docs. If the hosted apps or bots fail in your environment, keep this repo's `LI.FI -> Safe` code path as the core demo and present the oSnap step as a tested governance design or replayed testnet flow.

## Fastest demo path

### Phase 1: prove Safe works

- Run `npm run quote`
- Run `npm run safe:propose`
- Open the Safe transaction service UI and confirm the transaction is visible
- Collect confirmations if your threshold is greater than `1`

### Phase 2: prove oSnap works with a dummy transaction

- Create a Snapshot proposal with a tiny native-token transfer
- Use oSnap transaction builder or raw calldata
- Request execution after the proposal passes
- Verify the request in UMA
- Execute after liveness expires

### Phase 3: swap in the LI.FI payload

- Run `npm run quote`
- Copy the printed `to`, `value`, and `data`
- Use that payload in your transaction batch
- Repeat the same governance flow

## Hackathon shortcuts

- Use a `1-of-1` or low-threshold Safe on testnet for the first end-to-end pass.
- Pre-approve ERC-20 tokens if approval keeps breaking the demo.
- Prefer same-chain or stablecoin flows first; add cross-chain once the base flow works.
- Record the LI.FI payload JSON and Safe tx hash for your demo.

## Deliverables for your module

- One successful `LI.FI` quote response saved in your notes
- One successful Safe proposal carrying LI.FI calldata
- One dummy oSnap/UMA proposal executed on testnet
- One final demo script showing how the pieces connect
