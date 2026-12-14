export const FOUNDER_BENEFIT_ABI = [
  "function token() view returns (address)",
  "function registry() view returns (address)",
  "function migrationManager() view returns (address)",
  "function REWARD_AMOUNT() view returns (uint256)",
  "function MAX_CLAIMS() view returns (uint256)",
  "function FUNDING_CAP() view returns (uint256)",
  "function totalFunded() view returns (uint256)",
  "function fundedBalance() view returns (uint256)",
  "function claimsPaid() view returns (uint256)",
  "function claimed(address) view returns (bool)",
  "function isEligible(address) view returns (bool)",
  "function claim()",
  "function fund(uint256 amount) returns (uint256 received)",
  "event Funded(address indexed funder,uint256 requested,uint256 received,uint256 totalFunded)",
  "event Claimed(address indexed founder,uint256 amount,uint256 claimNumber)"
];

export const FOUNDER_FUND_TOKEN_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "event Transfer(address indexed from,address indexed to,uint256 value)"
];

const VAULT_ABI = [
  "function businessReady() view returns (bool)",
  "function projectToken() view returns (address)",
  "function rewardDistributor() view returns (address)",
  "function manager() view returns (address)"
];
const REGISTRY_ABI = [
  "function manager() view returns (address)",
  "function founderEligibleAtDay(address,uint256) view returns (bool)"
];
const MANAGER_ABI = ["function migrationActive() view returns (bool)"];
const TOKEN_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)"
];
const EXPECTED_REWARD = 500000n * 10n ** 18n;
const EXPECTED_SHARES = 88n;
const sameAddress = (a, b) => a.toLowerCase() === b.toLowerCase();

export function founderBenefitStatus(snapshot) {
  if (snapshot.claimed) return "claimed";
  if (snapshot.claimsPaid >= snapshot.maxClaims) return "soldOut";
  if (snapshot.migrationActive) return "migration";
  if (!snapshot.qualified || !snapshot.eligible) return "notFounder";
  if (snapshot.fundedBalance < snapshot.rewardAmount || snapshot.tokenBalance < snapshot.rewardAmount) {
    return "insufficient";
  }
  return "ready";
}

export async function readFounderBenefit(ethers, provider, config, account) {
  if (!config.mainnetContractsConfigured || !config.founderTokenPool) throw new Error("notConfigured");
  for (const address of [config.vault, config.manager, config.token, config.founderTokenPool, account]) {
    if (!ethers.isAddress(address) || sameAddress(address, ethers.ZeroAddress)) throw new Error("invalidConfig");
  }
  if ((await provider.getNetwork()).chainId !== config.chainId) throw new Error("wrongNetwork");
  const block = await provider.getBlock("latest");
  if (!block) throw new Error("readFailed");
  const options = { blockTag: block.number };
  const code = await Promise.all([config.vault, config.founderTokenPool].map(
    address => provider.getCode(address, block.number)
  ));
  if (code.some(value => value === "0x")) throw new Error("invalidConfig");

  const vault = new ethers.Contract(config.vault, VAULT_ABI, provider);
  const pool = new ethers.Contract(config.founderTokenPool, FOUNDER_BENEFIT_ABI, provider);
  const [ready, vaultToken, registryAddress, vaultManager, poolToken, poolRegistry, poolManager,
    rewardAmount, maxClaims, fundedBalance, claimsPaid, claimed, eligible] = await Promise.all([
    vault.businessReady(options), vault.projectToken(options), vault.rewardDistributor(options),
    vault.manager(options), pool.token(options), pool.registry(options), pool.migrationManager(options),
    pool.REWARD_AMOUNT(options), pool.MAX_CLAIMS(options), pool.fundedBalance(options),
    pool.claimsPaid(options), pool.claimed(account, options), pool.isEligible(account, options)
  ]);
  if (!ready) throw new Error("businessNotReady");
  if (!sameAddress(vaultToken, config.token) || !sameAddress(vaultManager, config.manager) ||
      !sameAddress(poolToken, vaultToken) || !sameAddress(poolRegistry, registryAddress) ||
      !sameAddress(poolManager, vaultManager) ||
      rewardAmount !== EXPECTED_REWARD || maxClaims !== EXPECTED_SHARES || claimsPaid > maxClaims) {
    throw new Error("bindingMismatch");
  }

  const registry = new ethers.Contract(registryAddress, REGISTRY_ABI, provider);
  const manager = new ethers.Contract(vaultManager, MANAGER_ABI, provider);
  const token = new ethers.Contract(vaultToken, TOKEN_ABI, provider);
  const day = BigInt(Math.floor(block.timestamp / 86400));
  const [registryManager, qualified, migrationActive, tokenBalance, decimals, symbol] = await Promise.all([
    registry.manager(options), registry.founderEligibleAtDay(account, day, options),
    manager.migrationActive(options), token.balanceOf(config.founderTokenPool, options),
    token.decimals(options), token.symbol(options)
  ]);
  if (!sameAddress(registryManager, vaultManager) || decimals !== 18n ||
      eligible !== (qualified && !migrationActive)) throw new Error("bindingMismatch");

  const snapshot = {
    blockNumber: block.number, rewardAmount, maxClaims, claimsPaid, fundedBalance,
    tokenBalance, claimed, eligible, qualified, migrationActive, decimals, symbol
  };
  snapshot.status = founderBenefitStatus(snapshot);
  return snapshot;
}

export function parseFounderFundingAmount(ethers, input) {
  const value = String(input).trim();
  if (!/^(?:0|[1-9]\d*)(?:\.\d{1,18})?$/.test(value) || value.length > 80) {
    throw new Error("invalidAmount");
  }
  const amount = ethers.parseUnits(value, 18);
  if (amount <= 0n) throw new Error("invalidAmount");
  return amount;
}

export async function readFounderFunding(ethers, provider, config, account, minimumBlock = 0) {
  const benefit = await readFounderBenefit(ethers, provider, config, account);
  if (benefit.blockNumber < minimumBlock) throw new Error("nodeBehind");
  const pool = new ethers.Contract(config.founderTokenPool, FOUNDER_BENEFIT_ABI, provider);
  const token = new ethers.Contract(config.token, FOUNDER_FUND_TOKEN_ABI, provider);
  const options = { blockTag: benefit.blockNumber };
  const [fundingCap, totalFunded, walletBalance, allowance] = await Promise.all([
    pool.FUNDING_CAP(options), pool.totalFunded(options),
    token.balanceOf(account, options), token.allowance(account, config.founderTokenPool, options)
  ]);
  if (fundingCap !== benefit.rewardAmount * benefit.maxClaims || totalFunded > fundingCap ||
      totalFunded < benefit.claimsPaid * benefit.rewardAmount ||
      benefit.fundedBalance !== totalFunded - benefit.claimsPaid * benefit.rewardAmount) {
    throw new Error("bindingMismatch");
  }
  return { ...benefit, fundingCap, totalFunded, walletBalance, allowance,
    remainingFunding: fundingCap - totalFunded };
}

export function verifyFounderFundingReceipt(ethers, receipt, config, account, requested) {
  if (receipt.status !== 1 || !sameAddress(receipt.from, account) ||
      !receipt.to || !sameAddress(receipt.to, config.founderTokenPool)) throw new Error("review");
  const poolInterface = new ethers.Interface(FOUNDER_BENEFIT_ABI);
  const tokenInterface = new ethers.Interface(FOUNDER_FUND_TOKEN_ABI);
  let credited = 0n;
  let transfers = 0n;
  let matching = 0;
  for (const log of receipt.logs) {
    try {
      if (sameAddress(log.address, config.founderTokenPool)) {
        const event = poolInterface.parseLog(log);
        if (event?.name === "Funded" && sameAddress(event.args.funder, account) &&
            event.args.requested === requested && event.args.received > 0n) {
          matching++;
          credited += event.args.received;
        }
      } else if (sameAddress(log.address, config.token)) {
        const event = tokenInterface.parseLog(log);
        if (event?.name === "Transfer" && sameAddress(event.args.from, account) &&
            sameAddress(event.args.to, config.founderTokenPool)) transfers += event.args.value;
      }
    } catch {}
  }
  if (matching !== 1 || transfers !== credited) throw new Error("review");
  return credited;
}

export function verifyFounderFundingTransaction(ethers, transaction, config, account, record) {
  if (!transaction || !transaction.to || !transaction.from ||
      !sameAddress(transaction.hash, record.hash) || !sameAddress(transaction.from, account)) {
    throw new Error("review");
  }
  const approval = record.stage === "approval";
  const target = approval ? config.token : config.founderTokenPool;
  if (!sameAddress(transaction.to, target)) throw new Error("review");
  let parsed;
  try {
    parsed = new ethers.Interface(approval ? FOUNDER_FUND_TOKEN_ABI : FOUNDER_BENEFIT_ABI)
      .parseTransaction({ data: transaction.data });
  } catch {
    throw new Error("review");
  }
  const amount = BigInt(record.amount);
  if (amount <= 0n || !parsed ||
      (approval && (parsed.name !== "approve" || !sameAddress(parsed.args[0], config.founderTokenPool) || parsed.args[1] !== amount)) ||
      (!approval && (parsed.name !== "fund" || parsed.args[0] !== amount))) throw new Error("review");
}
