# BTYC — Bored Treasury Yield Club

**BTYC turns treasury intent into governance-approved execution.**

Most DAO treasury tools stop at visibility:

- they show balances,
- they show APY,
- they show dashboards.

But real treasury operations break in the gaps between **discovery**, **governance**, **execution**, and **verification**.

BTYC is our answer to that gap.

We built a treasury workflow that starts from a live Safe balance, discovers a better yield opportunity with **LI.FI Earn**, packages that opportunity into a **Snapshot proposal**, bridges the approved result into a **Safe multisig action**, and finally traces where the funds are supposed to go.

This is not just a dashboard.
It is a demo of how DAO treasury movement can become **observable, governable, executable, and explainable**.

---

## Why This Matters

DAO treasury teams usually face three painful disconnects:

1. **They can see treasury assets, but cannot confidently decide the next move.**
2. **They can discuss strategy, but that strategy does not naturally become a governance action.**
3. **They can pass governance, but execution and verification still happen in fragmented tools.**

BTYC connects those layers into one experience:

1. Read the current treasury state.
2. Screen policy-qualified vaults.
3. Select the best vault candidate.
4. Generate a governance payload.
5. Submit and approve through Snapshot.
6. Hand off the approved action into Safe.
7. Inspect the final execution path and fund destination.

---

## What We Built

BTYC is a React + Vite frontend with an Express middleware layer and onchain helper scripts.

### Core product flow

- **Dashboard**
  - Reads live treasury positions.
  - Separates idle reserves from currently yielding capital.
  - Shows the real treasury state before any move is proposed.

- **Strategy**
  - Uses **LI.FI Earn** vault discovery data.
  - Filters candidates through treasury policy rules.
  - Lets the user choose a vault instead of silently accepting a default.
  - Generates a proposal payload from the selected vault.

- **Governance Bridge**
  - Reads Snapshot voting status.
  - Detects when governance has passed.
  - Creates a pending Safe proposal for the approved action.
  - Syncs live Safe queue status.

- **Execution Result**
  - Shows the latest Safe proposal context.
  - Probes LI.FI execution state when a transaction hash exists.
  - Helps explain where treasury funds are going and what the final asset should be.

---

## How We Use LI.FI Earn

LI.FI Earn is the decision layer behind the strategy flow.

We use it to:

- fetch live vault candidates on the target chain,
- read APY / TVL / protocol / underlying token information,
- apply treasury policy filters,
- rank matched candidates,
- and bind the selected vault into the governance proposal flow.

### Current demo execution scope

To keep the execution path believable and stable, the current demo is intentionally scoped to:

- **Asset:** USDC
- **Treasury chain:** Base
- **Target chain:** Arbitrum
- **Execution protocol scope:** Morpho
- **Vault filters:** minimum APY, minimum TVL, redeemable only

This means the demo is focused enough to be understandable, while still showing a realistic treasury workflow.

---

## Why The Story Matters

A treasury dashboard tells you what exists.

BTYC tries to answer a harder question:

> If the treasury should move, who decides, what is the destination, how is that decision approved, and how do we know where the funds are going?

That is the product story we are telling.

Not “here is another analytics UI.”

But:

> “Here is a treasury action that can be discovered, proposed, approved, handed to Safe, and tracked.”

---

## Product Highlights

### 1. Live treasury visibility

The dashboard reads real positions and distinguishes:

- idle capital,
- yielding capital,
- chain distribution,
- and current treasury yield baseline.

### 2. Policy-based vault screening

Strategy does not just display vaults.
It filters them through treasury logic:

- USDC-compatible
- Morpho-only execution scope
- minimum APY
- minimum TVL
- redeemable only

### 3. Human choice before governance

Instead of silently using the first result, BTYC lets the operator select the vault that will be used for the proposal.

### 4. Governance-aware execution

A selected treasury action becomes:

- a Snapshot proposal,
- then a governance result,
- then a Safe proposal,
- then an execution object that can be reviewed and signed.

### 5. Execution traceability

We do not want treasury actions to disappear into “transaction sent.”
The execution result view is there to keep the story going after proposal creation.

---

## Architecture

### Frontend

- React 19
- Vite
- TanStack Query
- React Router
- Wagmi

### Middleware / API

- Express
- LI.FI proxy endpoints
- Snapshot proposal preview / create / status endpoints
- Treasury report endpoint
- Safe proposal creation + status sync endpoints

### Onchain support

- Safe proposal script
- Safe execution script
- LI.FI quote script
- end-to-end demo helper script

---

## Key Pages

- `/dashboard` — live treasury report
- `/strategy` — vault discovery, filtering, and proposal preparation
- `/governance-history` — Snapshot + Safe bridge state
- `/history` — execution result and LI.FI status probe
- `/assets` — full treasury position view

---

## Demo Flow

The shortest clear demo path is:

1. Open **Dashboard** to show the live treasury state.
2. Open **Strategy** and run **Find Best Yield**.
3. Select a policy-qualified vault.
4. Click **Generate Payload**.
5. Click **Submit Snapshot**.
6. Open **Governance Bridge** and show vote / Safe handoff.
7. Open **Execution Result** and explain the final path.

Supporting demo docs:

- [docs/demo-video-script-latest-zh.md](./docs/demo-video-script-latest-zh.md)
- [docs/demo-walkthrough-zh.md](./docs/demo-walkthrough-zh.md)

---

## What We Want To Build Next

BTYC already connects discovery, governance, and Safe handoff.

The next step is to make the selected vault not only the **recommended target**, but the **fully realized execution target**.

In practical terms, that means continuing the path toward:

- bridge + vault deposit completion,
- richer execution metadata,
- unwind / redeem back to treasury,
- broader protocol coverage beyond the current focused demo scope.

---

## Feedback On The API Experience

### What worked well

LI.FI Earn made vault discovery and ranking fast.
It was especially useful for:

- APY-based comparison,
- TVL-aware filtering,
- protocol metadata,
- and identifying policy-fit vault candidates quickly.

### What we would love next

When moving from “best vault recommendation” to “real vault execution,” discovery alone is not enough.

The biggest value-add for builders like us would be even stronger execution-facing metadata, such as:

- clearer vault action compatibility,
- more explicit deposit / redeem affordances,
- and easier mapping from discovered vault to executable route.

That would make the jump from **recommendation** to **action** much smoother.

---

## Quick Start

### Requirements

- Node.js 18+

### Install

```bash
npm install
```

### Run locally

Frontend only:

```bash
npm run dev
```

API only:

```bash
npm run dev:api
```

Frontend + API:

```bash
npm run dev:all
```

Build + serve demo:

```bash
npm run demo:serve
```

Default URLs:

- Frontend: `http://localhost:3000`
- API: `http://localhost:8787`

---

## Environment

Copy:

```bash
.env.example -> .env
```

Important variables include:

- `RPC_URL`
- `SAFE_ADDRESS`
- `SAFE_OWNER_PRIVATE_KEY`
- `SECOND_OWNER_PRIVATE_KEY`
- `SAFE_API_KEY`
- `SNAPSHOT_SPACE`
- `SNAPSHOT_PRIVATE_KEY`
- `LIFI_API_KEY`

---

## Useful Commands

```bash
npm run dev:all
npm run demo:serve
npm run quote
npm run safe:propose
npm run safe:execute -- <safeTxHash>
npm run demo:onchain
npm run check:onchain
npm run build:onchain
```

---

## Repository Notes

- Frontend and API live in the same repo for fast demo iteration.
- Safe proposal state is bridged through local storage plus live Safe queue sync.
- The current demo intentionally favors clarity and explainability over pretending every path is production-complete.

---

## One-Line Summary

**BTYC is a treasury workflow demo that connects live treasury data, LI.FI Earn vault discovery, Snapshot governance, Safe proposal creation, and execution traceability into one story.**
