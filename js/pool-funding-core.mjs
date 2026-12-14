export const FUNDING_CHAIN_ID = 56n;
export const FUNDING_VAULT = "0xb5bac0346fabf2ceeda3317fd302b240c1af126f";
export const FUNDING_POOL = "0xbd16dd5dd8e1ea65d14b2ee0a6c2b18b2f3e045d";
export const FUNDING_TOKEN = "0x4cc3ce00cfe15e160258008f09f42a647c317777";
export const TOKEN_CLONE_CODE = "0x363d3d373d3d3d363d73024f18294970b5c76c0691b87f138a03171564225af43d82803e903d91602b57fd5bf3";
export const TOKEN_IMPLEMENTATION = "0x024f18294970b5c76c0691b87f138a0317156422";
export const TOKEN_IMPLEMENTATION_HASH = "0xb530a7e0ff0d6ab435a5ec71f2b04092937735e23a0fb3a0746724ce9b875b4a";
export const POOL_IMPLEMENTATION = "0x0579b52b58bcedc4eaaae77472a4b0cb802ed7b7";
export const POOL_IMPLEMENTATION_HASH = "0xeff8a7404185c60b62a06b512d363ff0bb45452550cdd947edba8ba76061d796";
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
