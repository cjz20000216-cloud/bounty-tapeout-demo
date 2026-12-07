import { SAMPLE, XLAYER } from "./constants.js";
import { verifyDeliveryRole } from "./verify.js";

const receiver = await verifyDeliveryRole(SAMPLE.txHash, SAMPLE.tokenAddress, SAMPLE.recipient);
const sender = await verifyDeliveryRole(SAMPLE.txHash, SAMPLE.tokenAddress, SAMPLE.sender);

console.log(JSON.stringify({
  source: `${XLAYER.explorerUrl}/tx/${SAMPLE.txHash}`,
  expectedBlock: SAMPLE.blockNumber.toString(),
  receiver,
  sender,
}, null, 2));
