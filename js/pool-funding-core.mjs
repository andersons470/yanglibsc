export const FUNDING_CHAIN_ID = 56n;
export const FUNDING_VAULT = "0x19eb339235b4966faeeae36fb2e1409a6b1aa7c4";
export const FUNDING_POOL = "0x896772a916f45f24d7834875956e5f0064b08548";
export const FUNDING_TOKEN = "0xe8ef58e6a2259b5cc3a544b5cb4a64b5ee4d7777";
export const TOKEN_CLONE_CODE = "0x363d3d373d3d3d363d73024f18294970b5c76c0691b87f138a03171564225af43d82803e903d91602b57fd5bf3";
export const TOKEN_IMPLEMENTATION = "0x024f18294970b5c76c0691b87f138a0317156422";
export const TOKEN_IMPLEMENTATION_HASH = "0xb530a7e0ff0d6ab435a5ec71f2b04092937735e23a0fb3a0746724ce9b875b4a";
export const POOL_IMPLEMENTATION = "0xf6498a0082ff41142c5035d703a3ff066671504e";
export const POOL_IMPLEMENTATION_HASH = "0x4c19260c1311c04309a46d3d83686e24066f572c55a830193fb5852524533a07";
export const IMPLEMENTATION_SLOT = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";

export function parseFundingAmount(value, decimals = 18) {
  const input = String(value).trim();
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36 ||
      input.length > 80 || !/^\d+(\.\d+)?$/.test(input)) {
    throw new Error("invalid_amount");
  }
  const [whole, fractional = ""] = input.split(".");
  if (fractional.length > decimals) throw new Error("invalid_precision");
  const amount = BigInt(whole) * 10n ** BigInt(decimals) +
    BigInt((fractional + "0".repeat(decimals)).slice(0, decimals) || "0");
  if (amount === 0n || amount > (1n << 256n) - 1n) throw new Error("invalid_amount");
  return amount;
}

export function poolEpoch(timestamp) {
  return (BigInt(timestamp) + 28800n) / 43200n;
}

export function validateFundingContext(context) {
  const equal = (a, b) => String(a || "").toLowerCase() === b.toLowerCase();
  if (context.chainId !== FUNDING_CHAIN_ID) throw new Error("wrong_network");
  if (!equal(context.vaultToken, FUNDING_TOKEN) || !equal(context.vaultPool, FUNDING_POOL) ||
      !equal(context.poolToken, FUNDING_TOKEN) || !equal(context.poolVault, FUNDING_VAULT)) {
    throw new Error("contract_mismatch");
  }
  if (!equal(context.tokenCode, TOKEN_CLONE_CODE) ||
      !equal(context.tokenImplementationHash, TOKEN_IMPLEMENTATION_HASH) ||
      !equal(context.poolImplementation, POOL_IMPLEMENTATION) ||
      !equal(context.poolImplementationHash, POOL_IMPLEMENTATION_HASH)) {
    throw new Error("implementation_mismatch");
  }
  if (context.tokenDecimals !== 18n) throw new Error("decimals_mismatch");
  if (context.senderIsDexPool || context.prizeIsDexPool) throw new Error("tax_risk");
}
