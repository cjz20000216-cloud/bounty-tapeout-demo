import assert from "node:assert/strict";
import test from "node:test";
import { SAMPLE } from "../src/constants.js";
import { verifyDeliveryRole } from "../src/verify.js";

test("receiver is accepted by the TapeOut role circuit at the transaction block", async () => {
  const result = await verifyDeliveryRole(SAMPLE.txHash, SAMPLE.tokenAddress, SAMPLE.recipient);
  assert.equal(result.blockNumber, SAMPLE.blockNumber.toString());
  assert.equal(result.direction, "receiver");
  assert.equal(result.input, "0x00");
  assert.equal(result.output, "0x00");
  assert.equal(result.status, "match");
});
test("sender is rejected by the same circuit", async () => {
  const result = await verifyDeliveryRole(SAMPLE.txHash, SAMPLE.tokenAddress, SAMPLE.sender);
  assert.equal(result.blockNumber, SAMPLE.blockNumber.toString());
  assert.equal(result.direction, "sender");
  assert.equal(result.input, "0x02");
  assert.equal(result.output, "0x01");
  assert.equal(result.status, "mismatch");
});

test("unrelated wallet is not given a fabricated verdict", async () => {
  const result = await verifyDeliveryRole(SAMPLE.txHash, SAMPLE.tokenAddress, "0x0000000000000000000000000000000000000001");
  assert.equal(result.status, "unverified");
  assert.equal(result.direction, "ambiguous");
  assert.equal(result.input, null);
  assert.equal(result.output, null);
});

