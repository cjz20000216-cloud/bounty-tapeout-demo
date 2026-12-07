import {
  createPublicClient,
  decodeEventLog,
  getAddress,
  http,
  isAddress,
  isHash,
  parseAbi,
  type Address,
  type Hash,
  type Hex,
} from "viem";
import { defineChain } from "viem";
import { TAPEOUT, XLAYER } from "./constants.js";

const xLayer = defineChain({
  id: XLAYER.chainId,
  name: "X Layer",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: [XLAYER.rpcUrl] } },
});

const client = createPublicClient({
  chain: xLayer,
  transport: http(XLAYER.rpcUrl, { timeout: 10_000, retryCount: 1 }),
});

const transferAbi = parseAbi(["event Transfer(address indexed from,address indexed to,uint256 value)"]);
const processorAbi = parseAbi(["function eval(uint256 id,bytes data) view returns (bytes)"]);
const factoryAbi = parseAbi(["function isCPU(address cpu) view returns (bool)"]);

export type VerificationStatus = "match" | "mismatch" | "unverified";

export type VerificationResult = {
  status: VerificationStatus;
  message: string;
  chainId: number;
  txHash: string;
  blockNumber: string;
  tokenAddress: string;
  boundAddress: string;
  direction: "receiver" | "sender" | "ambiguous";
  input: Hex | null;
  output: Hex | null;
  processorAddress: string;
  circuitId: string;
  scope: "erc20_transfer_direction";
};

function unverified(txHash: string, blockNumber: bigint, tokenAddress: Address, boundAddress: Address, message: string): VerificationResult {
  return {
    status: "unverified",
    message,
    chainId: XLAYER.chainId,
    txHash,
    blockNumber: blockNumber.toString(),
    tokenAddress,
    boundAddress,
    direction: "ambiguous",
    input: null,
    output: null,
    processorAddress: TAPEOUT.processor,
    circuitId: TAPEOUT.circuitId.toString(),
    scope: "erc20_transfer_direction",
  };
}
export async function verifyDeliveryRole(txHash: string, token: string, boundWallet: string): Promise<VerificationResult> {
  if (!isHash(txHash)) throw new Error("Invalid transaction hash");
  if (!isAddress(token) || !isAddress(boundWallet)) throw new Error("Invalid address");
  if (await client.getChainId() !== XLAYER.chainId) throw new Error("RPC is not X Layer mainnet");

  const hash = txHash.toLowerCase() as Hash;
  const tokenAddress = getAddress(token);
  const boundAddress = getAddress(boundWallet);
  const receipt = await client.getTransactionReceipt({ hash });
  if (receipt.status !== "success") {
    return unverified(hash, receipt.blockNumber, tokenAddress, boundAddress, "Transaction reverted");
  }

  const transfers: Array<{ from: Address; to: Address; value: bigint }> = [];
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== tokenAddress.toLowerCase()) continue;
    try {
      const decoded = decodeEventLog({ abi: transferAbi, eventName: "Transfer", topics: log.topics, data: log.data });
      if (decoded.args.value > 0n) transfers.push(decoded.args);
    } catch {
      // Ignore non-Transfer logs emitted by the token contract.
    }
  }

  const account = boundAddress.toLowerCase();
  const incoming = transfers.some((transfer) => transfer.to.toLowerCase() === account);
  const outgoing = transfers.some((transfer) => transfer.from.toLowerCase() === account);
  if (incoming === outgoing) {
    return unverified(hash, receipt.blockNumber, tokenAddress, boundAddress, "Transfer direction is missing or ambiguous");
  }

  const registered = await client.readContract({
    address: TAPEOUT.factory,
    abi: factoryAbi,
    functionName: "isCPU",
    args: [TAPEOUT.processor],
    blockNumber: receipt.blockNumber,
  });
  if (!registered) {
    return unverified(hash, receipt.blockNumber, tokenAddress, boundAddress, "TapeOut processor was not registered at the transaction block");
  }

  const input: Hex = incoming ? "0x00" : "0x02";
  const output = await client.readContract({
    address: TAPEOUT.processor,
    abi: processorAbi,
    functionName: "eval",
    args: [TAPEOUT.circuitId, input],
    blockNumber: receipt.blockNumber,
  });
  if (output !== "0x00" && output !== "0x01") {
    return unverified(hash, receipt.blockNumber, tokenAddress, boundAddress, "TapeOut returned an unknown output");
  }

  const status = output === "0x00" ? "match" : "mismatch";
  return {
    status,
    message: status === "match" ? "Bound worker is the token receiver" : "Bound worker is the token sender",
    chainId: XLAYER.chainId,
    txHash: hash,
    blockNumber: receipt.blockNumber.toString(),
    tokenAddress,
    boundAddress,
    direction: incoming ? "receiver" : "sender",
    input,
    output,
    processorAddress: TAPEOUT.processor,
    circuitId: TAPEOUT.circuitId.toString(),
    scope: "erc20_transfer_direction",
  };
}

