# Bounty × TapeOut — X Layer delivery-role verification

Minimal, public, read-only reproduction of the TapeOut-assisted verification used by the **悬赏集** bounty workflow.

The demo reads one existing public X Layer mainnet transaction, isolates the configured USDG `Transfer`, and evaluates TapeOut Circuit `#1` at the transaction's historical block. It checks only whether the wallet retained with a submission is the receiver or sender of that token transfer.

## Reproducible evidence

| Field | Value |
| --- | --- |
| Network | X Layer mainnet |
| Chain ID | `196` |
| Public transaction | [`0x7c5e…fa81`](https://www.okx.com/web3/explorer/xlayer/tx/0x7c5ed39a458a2ba69f2e1cde19949c053e5ff4b525e15899ea01a417eb29fa81) |
| Transaction block | `77910865` |
| Token | USDG `0x4ae46a509f6b1d9056937ba4500cb143933d2dc8` |
| Transfer | `199.900876 USDG` |
| TapeOut Factory | `0x1f09DAeFA827f02CBb40967cc91b259763760761` |
| TapeOut Processor | `0x839bdD6fa7A66416A609A735e11DE5411B98574e` |
| Circuit ID | `1` |

Observed results at block `77910865`:

- Bound wallet = transfer recipient → input `0x00` → output `0x00` → **match**.
- Bound wallet = transfer sender → input `0x02` → output `0x01` → **mismatch**.
- Unrelated or ambiguous wallet → **unverified**; the circuit is not called.

## Run

Requirements: Node.js 20+ and outbound HTTPS access to the public X Layer RPC.

```bash
npm ci
npm run typecheck
npm test
npm run verify
```

No wallet, private key, database, `.env`, transaction signing, or payment is required. Every operation is an `eth_call` or public receipt/block read.

## What this proves — and what it does not

This reproduction proves that the configured TapeOut circuit can classify the retained worker wallet as receiver vs. sender for the selected ERC-20 transfer at a fixed historical block.

It **does not** prove that the full bounty task was completed. It does not create a Proof ID, does not settle funds, and does not replace the poster's final manual acceptance. A local test order used to exercise this code is not a production user order.

In the platform integration, these additional guards are applied before displaying a result:

1. Only the task poster and the submitter can access the verification.
2. Only the transaction hash already stored on that submission is read.
3. The worker wallet binding retained at submission time is used.
4. Duplicate transaction ownership, missing binding evidence, pre-claim transactions, insufficient confirmations, ambiguous logs, and RPC failures return `unverified`.

## Repository scope

This repository is intentionally small. It contains only the independent public reproduction, tests, and public-chain constants. It contains no production application source, user records, databases, deployment scripts, server configuration, secrets, internal endpoints, or historical repository data.

