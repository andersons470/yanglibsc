import { ethers } from "https://cdn.jsdelivr.net/npm/ethers@6.13.4/+esm";

const CONFIG = {
  chainId: 97n,
  readRpc: "https://rpc.ankr.com/bsc_testnet_chapel/79933c434b129746bce3bab41e14839cdf840acbf4c1db40b2a3db882cc243c7",
  vault: "0xdE6d68eFada95007FC6BC6D56122ceE22538af6b",
  manager: "0x5cef55D4Fa075A477DBD073c2fECA045fFc99cb5",
  token: "0xeebe7ada626d858d794dcc7e265bbd7d400b7777"
};

const VAULT_ABI = [
  "function playerStatus(address) view returns (uint16 level,uint16 nextLevel,uint256 nextPrice,address referrer,uint256 positionId,uint256 parentPositionId,address parent,address leftChild,address rightChild)",
  "function rewardBalances(address) view returns (uint256 directClaimable,uint256 matrixClaimable)",
  "function claimDirectAndMatrixRewards() returns (uint256 amount)",
  "function claimTeamRewards() returns (uint256 amount)",
  "function settleWorldEpochs(uint256 maxEpochs) returns (uint256 processed)",
  "function prizePool() view returns (address)",
  "function rewardDistributor() view returns (address)",
  "function totalPendingTax() view returns (uint256)",
  "function pendingTaxByFounderDay(uint256,uint256) view returns (uint256)",
  "function processTaxRevenue(uint256 epoch,uint256 founderDay) returns (uint256 amount)",
  "function claimWorldPrize(uint256 poolId,uint256 epoch) returns (uint256 amount)",
  "function claimWorldPrizeToken(uint256 poolId,uint256 epoch) returns (uint256 amount)",
  "function claimWorldPrizes((uint8 poolId,uint256 epoch)[] claims) returns (uint256 totalAmount)",
  "function globalDividendBalance(address) view returns (uint256)",
  "function claimGlobalDividend() returns (uint256 amount)",
  "function claimFounderReward(uint256 day) returns (uint256 amount)",
  "function teamRewardBalance(address) view returns (uint256)",
  "function inviteCode(address) view returns (uint32)",
  "function purchaseNextLevel(uint32 referrerCode) payable returns (uint256 orderId)",
  "function purchaseReinvest() payable returns (uint256 orderId)",
  "function buybackOrderStatus(uint256 orderId) view returns (address user,uint16 status,uint256 bnbAmount,uint256 tokenAmount,uint256 boughtAt,uint256 claimedAmount,uint256 claimableAmount)",
  "function claimVestedTokens(uint256 orderId) returns (uint256 amount)",
  "function founderStatus(address,uint256) view returns (uint256 lv5Directs,uint256 teamVolume,bool qualified,uint256 poolBalance,bool settled,uint256 eligibleCount,uint256 claimable,bool claimed)",
  "function reinvestStatus(address) view returns (uint256 round,uint16 currentLevel,uint256 virtualPosition,uint16 nextLevel,uint256 nextPrice,bool canStartRound)",
  "function worldPoolStatus(address,uint256,uint256) view returns (uint256 unallocated,uint256 outstanding,uint256 eligibleCount,bool settled,uint256 released,uint256 perUser,uint256 userClaimable)",
  "function worldPoolTokenStatus(address,uint256,uint256) view returns (uint256 unallocated,uint256 outstanding,uint256 totalLiabilities,bool settled,uint256 eligibleCount,uint256 available,uint256 released,uint256 perUser,uint256 allocated,uint256 carryForward,uint256 userClaimable)"
];

const SETTLEMENT_POOL_ABI = [
  "function nextEpochToSettle() view returns (uint256)",
  "function nextTokenEpochToSettle() view returns (uint256)"
];
const SETTLEMENT_REWARDS_ABI = [
  "function nextFounderDayToSettle() view returns (uint256)"
];
const BUYBACK_ABI = [
  "function pendingUserBuybackBNB() view returns (uint256)",
  "function USER_BUYBACK_TRIGGER_THRESHOLD() view returns (uint256)",
  "function USER_BUYBACK_PUBLIC_FALLBACK_DELAY() view returns (uint256)",
  "function nextUserBuybackIndex() view returns (uint256)",
  "function userBuybackQueue(uint256) view returns (uint256)",
  "function userBuybackFundedAt(uint256) view returns (uint256)",
  "function immediateUserBuybackTriggerPending() view returns (bool)",
  "function fallbackUserBuybackTriggerPending() view returns (bool)",
  "function triggerFeeTankInitialized() view returns (bool)",
  "function triggerFeeTankRefillMode() view returns (bool)"
];

const MANAGER_ABI = [
  "function buybackExecutor() view returns (address)",
  "function userOrderPage(address user,uint256 offset,uint256 limit) view returns (uint256 total,uint256[] orderIds)",
  "function rewardRound(address) view returns (uint256)",
  "function roundPaidBNB(address,uint256) view returns (uint256)",
  "function roundRewardEquivalentBNB(address,uint256) view returns (uint256)",
  "function isRoundCapReached(address,uint256) view returns (bool)",
  "function directLv3PlusCount(address) view returns (uint256)",
  "function userByInviteCode(uint32) view returns (address)",
  "function levelOf(address) view returns (uint8)"
];

const TOKEN_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)"
];

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const FEES = [0.01, 0.02, 0.04, 0.08, 0.16, 0.32, 0.64];
const LEVEL_NAMES = ["初礼", "启礼", "聚礼", "进礼", "丰礼", "盛礼", "尊礼"];
const POOLS = [
  { id: 5, name: "丰礼", share: 50 },
  { id: 6, name: "盛礼", share: 30 },
  { id: 7, name: "尊礼", share: 20 }
];
const LOCK_PAGE_SIZE = 8;
const LOCK_DURATION_SECONDS = 15 * 24 * 60 * 60;
const RELEASE_DURATION_SECONDS = 20 * 24 * 60 * 60;
const TITLES = {
  overview: "礼遇总览",
  levels: "七阶开礼",
  matrix: "全球公排",
  rewards: "奖励中心",
  pools: "三羊礼池",
  invite: "我的邀请"
};

function formatLockCountdown(totalSeconds) {
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const clock = [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
  return days > 0 ? `${days}天 ${clock}` : clock;
}

function updateLockVestingCountdowns() {
  const now = Math.floor(Date.now() / 1000);
  document.querySelectorAll("[data-lock-release-start][data-lock-release-end]").forEach((element) => {
    const releaseStart = Number(element.dataset.lockReleaseStart);
    const releaseEnd = Number(element.dataset.lockReleaseEnd);
    if (now < releaseStart) {
      element.textContent = `锁仓中 · ${formatLockCountdown(releaseStart - now)}后释放`;
    } else if (now < releaseEnd) {
      element.textContent = `释放中 · ${formatLockCountdown(releaseEnd - now)}后完成`;
    } else {
      element.textContent = "释放完成";
    }
  });
}

function updatePoolCountdown() {
  updateLockVestingCountdowns();
  const countdowns = document.querySelectorAll("#pool-countdown, #pool-page-countdown");
  if (!countdowns.length) return;

  const beijingNow = Date.now() + 8 * 60 * 60 * 1000;
  const periodMs = 12 * 60 * 60 * 1000;
  const elapsed = beijingNow % periodMs;
  const remainingSeconds = Math.ceil((periodMs - elapsed) / 1000);
  const hours = Math.floor(remainingSeconds / 3600);
  const minutes = Math.floor((remainingSeconds % 3600) / 60);
  const seconds = remainingSeconds % 60;
  const value = [hours, minutes, seconds]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
  countdowns.forEach((countdown) => {
    countdown.textContent = value;
  });
}


let provider = null;
const readProvider = new ethers.JsonRpcProvider(CONFIG.readRpc, undefined, { batchMaxCount: 1 });
let account = "";
let chainData = null;
let readRequestId = 0;
let selectedTier = 1;
let rewardFilter = "all";
let purchaseInProgress = false;
let reinvestInProgress = false;
let claimInProgress = false;
let teamClaimInProgress = false;
let globalClaimInProgress = false;
let refundClaimInProgress = false;
let founderClaimInProgress = false;
let selectedFounderClaimDay = null;
let poolClaimInProgress = false;
let settlementInProgress = false;
let taxProcessInProgress = false;
let lockPage = 0;
let lockOrderTotal = null;
let lockOrderIds = [];
let lockLoadInProgress = false;
let lockClaimInProgress = false;
let toastTimer;

function text(selector, value) {
  const element = $(selector);
  if (element) element.textContent = value;
}

function referralCodeFromLink() {
  const code = new URLSearchParams(window.location.search).get("ref") || "";
  return /^\d{1,6}$/.test(code) && Number(code) > 0 ? code : "";
}

function buildInviteUrl(code) {
  const url = new URL(window.location.href);
  url.searchParams.set("ref", String(code));
  url.hash = "#overview";
  return url.toString();
}

function shortAddress(address) {
  if (!address || address === ethers.ZeroAddress) return "未绑定";
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

function formatBNB(value) {
  return `${Number(ethers.formatEther(value)).toLocaleString("zh-CN", {
    maximumFractionDigits: 4
  })} BNB`;
}

function formatToken(value, decimals, symbol) {
  const amount = BigInt(value);
  const tokenDecimals = Number(decimals);
  const dustThreshold = tokenDecimals >= 4 ? 10n ** BigInt(tokenDecimals - 4) : 0n;
  if (amount > 0n && dustThreshold > 0n && amount < dustThreshold) {
    return `<0.0001 ${symbol}`;
  }

  const numericAmount = Number(ethers.formatUnits(amount, tokenDecimals));
  return `${numericAmount.toLocaleString("zh-CN", {
    maximumFractionDigits: numericAmount >= 1 ? 2 : 4
  })} ${symbol}`;
}

function notify(message) {
  const element = $("#toast");
  if (!element) {
    setStatus(message);
    return;
  }
  element.textContent = message;
  element.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove("visible"), 3200);
}

function setStatus(message, error = false) {
  text("#chain-status", message);
  text("#account-status", message);
  text("#network-mode", error ? "网络或读取异常" : "BSC 测试网 · 钱包确认交易");
}

function setWalletButton() {
  text("#wallet-label", account ? shortAddress(account) : "连接钱包");
  const refreshButton = $("#refresh-chain");
  if (refreshButton) refreshButton.disabled = !account;
}

function clearWalletData() {
  chainData = null;
  renderMatrix(null);
  text("#account-status", "连接钱包后读取链上数据");
  text("#level-metric", "未连接");
  text("#level-desc", "连接钱包后读取");
  text("#claim-metric", "—");
  text("#token-claim-label", "—");
  text("#remaining-cap-metric", "—");
  text("#cap-accounted", "—");
  text("#cap-reference", "—");
  text("#remaining-cap-status", "BNB 等值 · 非可领取余额");
  text("#next-level-label", "首次开通 · LV1");
  text("#next-level-cost", "—");
  text("#my-position", "—");
  text("#my-coverage", "—");
  text("#invite-code", "连接钱包后读取邀请码");
  text("#invite-direct-lv3", "—");
  text("#invite-founder-status", "连接钱包查看");
  text("#invite-founder-progress", "5 名 LV5 直推 · 团队业绩 10 BNB");
  text("#invite-team-claimable", "—");
  text("#founder-direct", "— / 5");
  text("#founder-volume", "— / 10 BNB");
  text("#rewards-bnb", "—");
  text("#rewards-token", "—");
  text("#pool-data-status", "连接钱包后读取礼池状态");
  text("#tax-pending-balance", "未处理税收：连接钱包后读取");
  const taxProcessButton = $("[data-action='process-tax']");
  if (taxProcessButton) {
    taxProcessButton.disabled = true;
    taxProcessButton.textContent = "连接钱包后读取";
  }

  resetLockOrderState();
  const records = $("#reward-records");
  if (records) records.textContent = "连接钱包后读取奖励余额。";
  const poolCards = $("#pool-cards");
  if (poolCards) poolCards.textContent = "连接钱包后读取礼池状态。";
  text("#reinvest-next-label", "连接钱包后读取复投状态");
  text("#reinvest-next-cost", "—");
  const reinvestButton = $("#reinvest-button");
  if (reinvestButton) {
    reinvestButton.disabled = true;
    reinvestButton.textContent = "连接钱包后查看资格";
  }
  const batchPoolButton = $("#claim-pool-bnb-batch");
  if (batchPoolButton) {
    batchPoolButton.disabled = true;
    batchPoolButton.textContent = "连接钱包后查看可领金额";
  }
  const settlementButton = $("#settle-world-epoch");
  if (settlementButton) {
    settlementButton.disabled = true;
    settlementButton.textContent = "连接钱包后查看待推进";
  }
  text("#settlement-queue-status", "连接钱包后读取结算游标");

  renderLevels();
}

function renderTaxPoolBalances(treasury) {
  const processButton = $("[data-action='process-tax']");
  if (!treasury?.readable) {
    const message = treasury?.error ? "链上读取失败" : "连接钱包后读取";
    text("#tax-pending-balance", `未处理税收：${message}`);
    if (processButton) {
      processButton.disabled = true;
      processButton.textContent = treasury?.error ? "链上读取失败" : "连接钱包后读取";
    }
    return;
  }

  const batch = treasury.processableTaxBatch;
  const hasBatch = Boolean(batch && batch.amount > 0n);
  const scanFailed = Boolean(treasury.taxScanError);
  text("#tax-pending-balance", treasury.pendingTax === 0n
    ? "未处理税收：0 BNB"
    : scanFailed
      ? `未处理税收：${formatBNB(treasury.pendingTax)} · 批次扫描失败，请刷新重试`
      : hasBatch
        ? `未处理税收：${formatBNB(treasury.pendingTax)} · 可分配批次 ${formatBNB(batch.amount)}`
        : `未处理税收：${formatBNB(treasury.pendingTax)} · 当前未找到可处理批次${treasury.scanLimited ? "（已扫描前 64 期）" : ""}`);
  if (processButton) {
    processButton.disabled = !hasBatch || taxProcessInProgress;
    processButton.textContent = taxProcessInProgress ? "分配处理中…" : hasBatch ? "立即分配" : scanFailed ? "扫描失败，请刷新" : treasury.pendingTax === 0n ? "暂无待分配税收" : "暂无可处理批次";
  }
  const scanButton = $(`[data-action="scan-tax"]`);
  if (scanButton) {
    scanButton.hidden = (!treasury.scanLimited && !scanFailed) || hasBatch;
    scanButton.disabled = false;
    scanButton.textContent = scanFailed ? "重试扫描" : "继续扫描后续周期";
  }
}

async function findProcessableTaxBatch(vault, prize, rewardsContract, currentEpoch, currentFounderDay, scanFromEpoch = 0n) {
  const [nextBNBEpoch, nextTokenEpoch, nextFounderDay] = await Promise.all([
    prize.nextEpochToSettle(), prize.nextTokenEpochToSettle(), rewardsContract.nextFounderDayToSettle()
  ]);
  const contractFirstEpoch = nextBNBEpoch > nextTokenEpoch ? nextBNBEpoch : nextTokenEpoch;
  const firstEpoch = contractFirstEpoch > scanFromEpoch ? contractFirstEpoch : scanFromEpoch;
  if (firstEpoch > currentEpoch || nextFounderDay > currentFounderDay) {
    return { batch: null, scanLimited: false, nextEpoch: firstEpoch };
  }

  const lastEpoch = currentEpoch < firstEpoch + 63n ? currentEpoch : firstEpoch + 63n;
  const candidates = [];
  for (let epoch = firstEpoch; epoch <= lastEpoch; epoch++) {
    let periodStart = epoch * 12n * 60n * 60n - 8n * 60n * 60n;
    if (periodStart < 0n) periodStart = 0n;
    const periodEnd = epoch * 12n * 60n * 60n + 4n * 60n * 60n;
    const firstDay = periodStart / 86400n;
    const lastDay = (periodEnd - 1n) / 86400n;
    for (let day = firstDay; day <= lastDay; day++) {
      if (day >= nextFounderDay && day <= currentFounderDay) candidates.push({ epoch, day });
    }
  }

  for (let offset = 0; offset < candidates.length; offset += 16) {
    const results = await Promise.all(candidates.slice(offset, offset + 16).map(async (candidate) => ({
      ...candidate,
      amount: await vault.pendingTaxByFounderDay(candidate.epoch, candidate.day)
    })));
    const match = results.find((item) => item.amount > 0n);
    if (match) return { batch: match, scanLimited: lastEpoch < currentEpoch, nextEpoch: match.epoch };
  }
  return {
    batch: null,
    scanLimited: lastEpoch < currentEpoch,
    nextEpoch: lastEpoch < currentEpoch ? lastEpoch + 1n : lastEpoch
  };
}

function totalClaimableBNB(data) {
  return data.rewards.directClaimable +
    data.rewards.matrixClaimable +
    data.teamBNB +
    data.pools.reduce((sum, pool) => sum + pool.bnb.userClaimable, 0n);
}

function totalClaimableTokens(data) {
  return data.globalTokens +
    data.pools.reduce((sum, pool) => sum + pool.token.userClaimable, 0n);
}

function settlementProgress(data) {
  const settlement = data?.settlement;
  if (!settlement?.readable) return { readable: false, canAdvance: false, label: "结算游标读取失败，请刷新" };
  if (!settlement.cursorsAligned) return { readable: true, canAdvance: false, label: "结算游标不同步，暂不可推进" };

  const pendingEpochs = settlement.currentEpoch > settlement.nextTokenEpoch
    ? settlement.currentEpoch - settlement.nextTokenEpoch : 0n;
  const pendingFounderDays = settlement.currentFounderDay > settlement.nextFounderDay
    ? settlement.currentFounderDay - settlement.nextFounderDay : 0n;
  const founderCanAdvance = pendingEpochs === 0n && pendingFounderDays > 0n &&
    settlement.nextBNBEpoch === settlement.currentEpoch && settlement.nextTokenEpoch === settlement.currentEpoch;
  const canAdvance = pendingEpochs > 0n || founderCanAdvance;
  const details = [];
  if (pendingEpochs > 0n) details.push(`${pendingEpochs} 个周期`);
  if (pendingFounderDays > 0n) details.push(`${pendingFounderDays} 个联创日`);
  return {
    readable: true, canAdvance, pendingEpochs, pendingFounderDays,
    label: canAdvance ? `待推进 ${details.join(" · ")}` : "当前无待推进结算"
  };
}

function hasPendingWorldSettlement(data) {
  return settlementProgress(data).canAdvance;
}

function renderChainData() {
  if (!chainData) return;

  const data = chainData;
  const level = Number(data.player.level);
  const nextLevel = Number(data.player.nextLevel);
  text("#wallet-label", shortAddress(account));
  text("#account-status", `${shortAddress(account)} · 区块 ${data.blockNumber}`);
  const settlementButton = $("#settle-world-epoch");
  const settlementState = settlementProgress(data);
  text("#settlement-queue-status", settlementState.label);
  if (settlementButton) {
    settlementButton.disabled = !account || !settlementState.readable || !settlementState.canAdvance || settlementInProgress;
    settlementButton.textContent = settlementInProgress ? "正在推进…" : settlementState.canAdvance ? "推进结算" : "暂无待推进";
  }
  text("#level-metric", level ? `LV${level}` : "未开通");
  text("#level-desc", level
    ? `本轮累计投入 ${formatBNB(data.roundPaid)}`
    : "从 LV1 开始，逐级解锁");
  const cap = data.roundPaid * 3n;
  const remainingCap = data.roundCapReached || data.roundEquivalent >= cap
    ? 0n : cap - data.roundEquivalent;
  text("#remaining-cap-metric", data.roundCapReached === null ? "读取失败" : formatBNB(remainingCap));
  text("#cap-accounted", formatBNB(data.roundEquivalent));
  text("#cap-reference", formatBNB(cap));
  text("#remaining-cap-status", data.roundCapReached === null
    ? "封顶状态读取失败，请刷新"
    : data.roundCapReached ? "本轮已封顶 · 非可领取余额" : "BNB 等值 · 非可领取余额");
  text("#claim-metric", formatBNB(totalClaimableBNB(data)));
  text("#token-claim-label",
    formatToken(totalClaimableTokens(data), data.tokenDecimals, data.tokenSymbol));
  text("#next-level-label", nextLevel
    ? `${level ? "下一阶" : "首次开通"} · LV${nextLevel}`
    : "真实等级已满");
  text("#next-level-cost",
    nextLevel ? ethers.formatEther(data.player.nextPrice) : "—");
  const nextLevelButton = $("#next-level-button");
  if (nextLevelButton) {
    nextLevelButton.textContent = nextLevel ? `开通 LV${nextLevel}` : "已满级";
    nextLevelButton.disabled = !nextLevel;
  }
  const reinvestLevel = Number(data.reinvest.nextLevel);
  const canStartReinvest = level === 7 && reinvestLevel > 0 &&
    (reinvestLevel !== 1 || data.reinvest.canStartRound);
  const reinvestLabel = level < 7
    ? "真实等级达到 LV7 后开放"
    : reinvestLevel === 1 && !data.reinvest.canStartRound
      ? "上一轮矩阵额度未用完，暂不能开新轮"
      : reinvestLevel > 0
        ? `下一复投等级 · LV${reinvestLevel}`
        : "当前不可复投";
  text("#reinvest-next-label", reinvestLabel);
  text("#reinvest-next-cost", canStartReinvest ? `${ethers.formatEther(data.reinvest.nextPrice)} BNB` : "—");
  const reinvestButton = $("#reinvest-button");
  if (reinvestButton) {
    reinvestButton.disabled = !canStartReinvest || reinvestInProgress;
    reinvestButton.textContent = reinvestInProgress
      ? "复投处理中…"
      : canStartReinvest
        ? reinvestLevel === 1 ? "开启复投新一轮" : `复投 LV${reinvestLevel}`
        : "暂不可复投";
  }
  text("#my-position", data.player.positionId
    ? `# ${data.player.positionId}`
    : "未排位");
  text("#my-coverage", level ? `第 1–${level} 层` : "尚未排位");
  text("#invite-code", data.inviteCode
    ? buildInviteUrl(data.inviteCode)
    : "尚无邀请码");
  text("#invite-direct-lv3", `${data.directLv3Plus} 人`);
  text("#invite-founder-status", data.founder.qualified ? "已达标" : "进行中");
  text("#invite-founder-progress", "详细进度见下方");
  text("#invite-team-claimable", formatBNB(data.teamBNB));
  text("#founder-direct", `${data.founder.lv5Directs} / 5`);
  text("#founder-volume", `${formatBNB(data.founder.teamVolume)} / 10 BNB`);
  text("#rewards-bnb", formatBNB(totalClaimableBNB(data)));
  text("#rewards-token",
    formatToken(totalClaimableTokens(data), data.tokenDecimals, data.tokenSymbol));
  text("#pool-data-status", "最近已结束周期 · 链上读取");

  renderTaxPoolBalances(data.treasury);
  renderMatrix(data);

  renderLevels(data);
  renderRewards(data);
  renderPools(data);
  renderInviteUnlocks(Number(data.directLv3Plus));
}

function renderMatrix(data = chainData) {
  const container = $("#matrix-local-tree");
  if (!container) return;
  if (!account || !data) {
    container.textContent = "连接钱包后读取你的链上排位关系。";
    return;
  }
  const position = BigInt(data.player.positionId);
  if (position === 0n) {
    container.textContent = "开通 LV1 后生成链上排位。";
    return;
  }

  const nodeCard = (label, nodePosition, address, nodeLevel, current = false) => {
    const occupied = Boolean(address && address.toLowerCase() !== ethers.ZeroAddress.toLowerCase());
    const positionLabel = occupied ? `# ${nodePosition}` : nodePosition ? `# ${nodePosition} · 空位` : "空位";
    const detail = occupied
      ? nodeLevel === null ? "等级读取失败" : `LV${nodeLevel} · ${shortAddress(address)}`
      : "尚无用户";
    return `<article class="matrix-local-node ${current ? "is-current" : ""} ${occupied ? "" : "is-empty"}">
      <span class="matrix-local-label">${label}</span><strong>${positionLabel}</strong><small>${detail}</small>
    </article>`;
  };
  const nodes = data.matrixNodes;
  container.innerHTML = `<div class="matrix-local-parent">${nodeCard("直属上级", data.player.parentPositionId, data.player.parent, nodes.parentLevel)}</div>
    <div class="matrix-local-arrow" aria-hidden="true">↓</div>
    <div class="matrix-local-self">${nodeCard("我的位置", position, account, Number(data.player.level), true)}</div>
    <div class="matrix-local-branches" aria-hidden="true"><span>↙</span><span>↘</span></div>
    <div class="matrix-local-children">${nodeCard("左子位", position * 2n, data.player.leftChild, nodes.leftLevel)}${nodeCard("右子位", position * 2n + 1n, data.player.rightChild, nodes.rightLevel)}</div>`;
}

function renderLevels(data = chainData) {
  const level = data ? Number(data.player.level) : 0;
  const nextLevel = data ? Number(data.player.nextLevel) : 1;

  const homeStrip = $("#home-level-strip");
  if (homeStrip) {
    homeStrip.innerHTML = FEES.map((fee, index) => {
      const tier = index + 1;
      return `<button class="level-mini ${tier <= level ? "owned" : ""} ${tier === nextLevel ? "active" : ""}" data-tier="${tier}" aria-label="查看 LV${tier}">
        <b>LV${tier}</b><small>${fee.toFixed(2)}</small>
      </button>`;
    }).join("");
  }

  const tabs = $("#tier-tabs");
  if (tabs) {
    tabs.innerHTML = FEES.map((fee, index) => {
      const tier = index + 1;
      return `<button role="tab" aria-selected="${selectedTier === tier}" data-select-tier="${tier}" class="tier-tab ${selectedTier === tier ? "active" : ""}">
        <strong>LV${tier}</strong><small>${tier <= level ? "已开通" : `${fee.toFixed(2)} BNB`}</small>
      </button>`;
    }).join("");
  }

  const levelsTable = $("#levels-table");
  if (levelsTable) {
    let cumulative = 0n;
    levelsTable.innerHTML = FEES.map((fee, index) => {
      const tier = index + 1;
      const feeWei = ethers.parseEther(fee.toFixed(2));
      cumulative += feeWei;
      const pools = tier >= 7 ? "丰 · 盛 · 尊" : tier === 6 ? "丰 · 盛" : tier === 5 ? "丰" : "—";
      const stateClass = tier <= level ? "level-table-owned" : tier === nextLevel ? "level-table-next" : "";
      const stateLabel = tier <= level ? "已开通" : tier === nextLevel ? "下一等级" : "";
      return `<tr class="${stateClass}"><td><strong>LV${tier}</strong><small>${stateLabel}</small></td><td>${formatBNB(feeWei)}</td><td>${formatBNB(cumulative)}</td><td>第 ${tier} 层</td><td>${pools}</td></tr>`;
    }).join("");
  }

  const detail = $("#tier-detail");
  if (!detail) return;

  const tier = selectedTier;
  const owned = tier <= level;
  const isNext = Boolean(data && nextLevel && tier === nextLevel);
  const price = isNext
    ? ethers.formatEther(data.player.nextPrice)
    : FEES[tier - 1].toFixed(2);

  detail.innerHTML = `<div class="tier-medal">LV${tier}</div>
    <div class="tier-info">
      <span class="section-kicker">等级状态</span>
      <h2>LV${tier} · ${LEVEL_NAMES[tier - 1]}</h2>
      <p>${isNext ? "开通交易由钱包确认；推荐关系只在首次开通时绑定。" : "需按等级顺序逐级开通，费用以链上数据为准。"}</p>
      <div class="tier-benefits">
        <span>${owned ? "已开通" : isNext ? "下一可开通等级" : "需要逐级开通"}</span>
        <span>${tier >= 7 ? "丰礼池、盛礼池、尊礼池" : tier === 6 ? "丰礼池、盛礼池" : tier === 5 ? "丰礼池" : "未达到礼池等级"}</span>
      </div>
    </div>
    <div class="tier-cost">
      <strong>${price}<small> BNB</small></strong>
      <p>${isNext ? "下一档价格来自链上查询" : "协议等级费用"}</p>
      <button class="button ${isNext ? "button-gold" : "button-ghost"}" data-action="activate" ${isNext ? "" : "disabled"}>${owned ? "已开通" : isNext ? `开通 LV${tier}` : "需要逐级开通"}</button>
    </div>`;
}

function resetLockOrderState() {
  lockPage = 0;
  lockOrderTotal = null;
  lockOrderIds = [];
  lockLoadInProgress = false;
}

function formatWaitTime(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.ceil((seconds % 3600) / 60);
  return hours > 0 ? `${hours}小时${minutes}分` : `${Math.max(minutes, 1)}分钟`;
}

async function renderLockBuybackProgress(manager, renderAccount) {
  const card = $("#lock-buyback-progress");
  if (!card) return;
  card.textContent = "正在读取全网回购进度…";
  try {
    const buybackAddress = await manager.buybackExecutor();
    const buyback = new ethers.Contract(buybackAddress, BUYBACK_ABI, readProvider);
    const [pending, threshold, fallbackDelay, queueIndex, immediatePending, fallbackPending, feeTankReady, feeTankRefilling] = await Promise.all([
      buyback.pendingUserBuybackBNB(),
      buyback.USER_BUYBACK_TRIGGER_THRESHOLD(),
      buyback.USER_BUYBACK_PUBLIC_FALLBACK_DELAY(),
      buyback.nextUserBuybackIndex(),
      buyback.immediateUserBuybackTriggerPending(),
      buyback.fallbackUserBuybackTriggerPending(),
      buyback.triggerFeeTankInitialized(),
      buyback.triggerFeeTankRefillMode()
    ]);
    if (renderAccount !== account) return;

    const percent = pending === 0n ? 0 : Number((pending * 10000n) / threshold) / 100;
    let autoStatus = pending >= threshold
      ? immediatePending ? "待自动回购" : "等待触发"
      : fallbackPending ? "小额回购已排期" : "队列累计中";
    if (pending > 0n && (!feeTankReady || feeTankRefilling)) autoStatus = "自动服务准备中";

    card.replaceChildren();
    const top = document.createElement("div");
    top.className = "lock-buyback-top";
    const title = document.createElement("span");
    title.textContent = "全网回购进度";
    const value = document.createElement("strong");
    value.textContent = `${formatBNB(pending)} / ${formatBNB(threshold)}`;
    top.append(title, value);

    const track = document.createElement("div");
    track.className = "lock-buyback-track";
    const fill = document.createElement("span");
    fill.style.width = `${Math.min(percent, 100)}%`;
    track.append(fill);

    const detail = document.createElement("div");
    detail.className = "lock-buyback-detail";
    const state = document.createElement("span");
    state.textContent = autoStatus;
    const reserve = document.createElement("span");
    reserve.textContent = !feeTankReady || feeTankRefilling ? "自动服务准备中" : "自动服务就绪";
    detail.append(state, reserve);

    const rule = document.createElement("small");
    rule.textContent = "全网共用队列 · 达到门槛自动回购 · 小额队列满 24 小时排期。";
    card.append(top, track, detail, rule);

    if (pending > 0n) {
      const firstOrder = await buyback.userBuybackQueue(queueIndex);
      const fundedAt = await buyback.userBuybackFundedAt(firstOrder);
      const block = await readProvider.getBlock("latest");
      if (renderAccount !== account || !block) return;
      const availableAt = Number(fundedAt + fallbackDelay);
      const remaining = availableAt - block.timestamp;
      const fallback = document.createElement("small");
      fallback.className = "lock-buyback-fallback";
      fallback.textContent = remaining > 0
        ? `备用通道 · ${formatWaitTime(remaining)}后开放`
        : "备用通道 · 已开放";
      card.append(fallback);
    }
  } catch (error) {
    if (renderAccount === account) card.textContent = "全网回购进度读取失败，可刷新重试。";
  }
}

async function loadLockOrderPage(forceRefresh = false) {
  if (!provider || !account || !chainData || lockLoadInProgress) return;
  lockLoadInProgress = true;
  const requestedAccount = account;
  const list = $("#lock-batch-list");
  const refreshButton = $("[data-action='lock-refresh']");
  const statusElement = $("#lock-scan-status");
  if (refreshButton) refreshButton.disabled = true;
  if (list) list.textContent = "正在读取链上订单索引…";
  if (statusElement) statusElement.textContent = "正在读取我的批次…";

  try {
    const manager = new ethers.Contract(CONFIG.manager, MANAGER_ABI, readProvider);
    await renderLockBuybackProgress(manager, requestedAccount);
    if (forceRefresh || lockOrderTotal === null) {
      const summary = await manager.userOrderPage(requestedAccount, 0, 1);
      lockOrderTotal = summary.total;
    }
    if (requestedAccount !== account) return;

    const total = lockOrderTotal;
    const pageCount = Math.max(1, Math.ceil(Number(total) / LOCK_PAGE_SIZE));
    lockPage = Math.min(lockPage, pageCount - 1);
    const end = total - BigInt(lockPage * LOCK_PAGE_SIZE);
    const pageSize = end > BigInt(LOCK_PAGE_SIZE) ? BigInt(LOCK_PAGE_SIZE) : end;
    const offset = end - pageSize;
    const result = pageSize > 0n
      ? await manager.userOrderPage(requestedAccount, offset, pageSize)
      : { orderIds: [] };
    if (requestedAccount !== account) return;

    lockOrderIds = Array.from(result.orderIds, (id) => id.toString()).reverse();
    if (statusElement) statusElement.textContent = `共 ${total} 笔 · 第 ${lockPage + 1} / ${pageCount} 页`;
    await renderLockOrderPage();
  } catch (error) {
    const detail = error?.shortMessage || error?.reason || error?.message || "未知错误";
    if (statusElement) statusElement.textContent = `订单索引读取失败：${detail}。请确认 Manager 已部署新版分页接口；本次失败不代表没有订单。`;
    if (list) list.textContent = "链上订单查询失败，请刷新重试。";
  } finally {
    lockLoadInProgress = false;
    if (requestedAccount === account) {
      const pageCount = Math.max(1, Math.ceil(Number(lockOrderTotal || 0n) / LOCK_PAGE_SIZE));
      const pageLabel = $("#lock-page-label");
      if (pageLabel) pageLabel.textContent = `第 ${lockPage + 1} / ${pageCount} 页 · ${lockOrderTotal ?? 0n} 笔订单`;
      const previous = $("[data-action='lock-page-prev']");
      const next = $("[data-action='lock-page-next']");
      if (previous) previous.disabled = lockLoadInProgress || lockPage === 0;
      if (next) next.disabled = lockLoadInProgress || lockPage >= pageCount - 1;
      if (refreshButton) refreshButton.disabled = false;
    }
  }
}

function renderLockRewards() {
  const container = $("#reward-records");
  if (!container) return;
  if (!account || !provider) {
    container.textContent = "连接钱包后读取链上锁仓批次。";
    return;
  }
  container.innerHTML = `<div class="lock-scan-toolbar">
      <p class="dialog-text">我的批次 · 可领取金额以链上实时状态为准。</p>
      <div class="lock-scan-buttons"><button class="button button-ghost" type="button" data-action="lock-refresh">刷新订单</button></div>
    </div>
    <div id="lock-buyback-progress" class="lock-buyback-progress"></div>
    <small id="lock-scan-status" class="lock-scan-status">准备读取链上订单索引…</small>
    <div id="lock-batch-list"></div>
    <div class="lock-pagination"><button class="button button-ghost" type="button" data-action="lock-page-prev" disabled>更新批次</button><span id="lock-page-label">正在读取…</span><button class="button button-ghost" type="button" data-action="lock-page-next" disabled>更早批次</button></div>`;
  loadLockOrderPage();
}

async function renderLockOrderPage() {
  const list = $("#lock-batch-list");
  if (!list || !provider || !account) return;
  const renderAccount = account;
  const ids = lockOrderIds;
  if (!ids.length) {
    list.textContent = "暂无锁仓批次。";
    return;
  }
  list.textContent = "正在读取本页锁仓状态…";
  const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, readProvider);
  const rows = await Promise.all(ids.map(async (orderId) => {
    try {
      const status = await vault.buybackOrderStatus(orderId);
      return status.user.toLowerCase() === renderAccount.toLowerCase() ? { orderId, status } : null;
    } catch (error) {
      return { orderId, error };
    }
  }));
  if (renderAccount !== account || $("#lock-batch-list") !== list) return;
  list.replaceChildren();
  for (const item of rows) {
    if (!item) continue;
    const row = document.createElement("div");
    row.className = "reward-record lock-batch-row";
    const info = document.createElement("div");
    info.className = "lock-batch-info";
    const title = document.createElement("span");
    title.className = "record-title";
    title.textContent = `订单 #${item.orderId} · 锁仓批次`;
    const note = document.createElement("small");
    note.className = "record-sub";
    const amount = document.createElement("div");
    amount.className = "record-amount";
    if (item.error) {
      note.textContent = "状态读取失败，可刷新重试";
      amount.textContent = "—";
    } else {
      const status = item.status;
      const state = Number(status.status);
      const boughtAt = Number(status.boughtAt);
      const boughtDate = boughtAt ? new Date(boughtAt * 1000).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" }) : "等待回购执行";
      note.textContent = `投入 ${formatBNB(status.bnbAmount)} · ${boughtDate} · 已领 ${formatToken(status.claimedAmount, chainData.tokenDecimals, chainData.tokenSymbol)}`;
      amount.textContent = formatToken(status.claimableAmount, chainData.tokenDecimals, chainData.tokenSymbol);
      const stateNote = document.createElement("small");
      if (state === 2 && boughtAt > 0) {
        stateNote.dataset.lockReleaseStart = String(boughtAt + LOCK_DURATION_SECONDS + 1);
        stateNote.dataset.lockReleaseEnd = String(boughtAt + LOCK_DURATION_SECONDS + RELEASE_DURATION_SECONDS);
        stateNote.className = "lock-vesting-countdown";
      } else {
        stateNote.textContent = state === 1 ? "待回购" : "待处理";
      }
      amount.append(stateNote);
      const claim = document.createElement("button");
      claim.className = "button button-ghost record-claim-button";
      claim.type = "button";
      claim.dataset.action = "claim-lock-order";
      claim.dataset.orderId = item.orderId;
      claim.disabled = status.claimableAmount === 0n || lockClaimInProgress;
      claim.textContent = status.claimableAmount > 0n ? "领取" : "暂不可领";
      amount.append(claim);
    }
    info.append(title, note);
    row.append(info, amount);
    list.append(row);
  }
  if (!list.children.length) list.textContent = "本页没有属于当前钱包的有效锁仓批次。";
}

async function claimLockOrder(orderId) {
  if (lockClaimInProgress) return;
  lockClaimInProgress = true;
  try {
    if (!provider || !account) throw new Error("请先连接钱包。");
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中切换到 BSC 测试网。");
    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) throw new Error("钱包账户已变化，请重新连接。");
    const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, signer);
    const status = await vault.buybackOrderStatus(orderId);
    if (status.user.toLowerCase() !== account.toLowerCase() || status.claimableAmount === 0n) {
      throw new Error("该批次当前无可领取金额或不属于当前钱包。");
    }
    notify(`请在钱包确认订单 #${orderId} 领取 ${formatToken(status.claimableAmount, chainData.tokenDecimals, chainData.tokenSymbol)}，并核对 Gas。`);
    const transaction = await vault.claimVestedTokens(orderId);
    await transaction.wait();
    notify(`订单 #${orderId} 锁仓代币领取成功。`);
  } catch (error) {
    notify(error?.shortMessage || error?.reason || error?.message || "锁仓领取失败。");
  } finally {
    lockClaimInProgress = false;
    if (rewardFilter === "lock") await renderLockOrderPage();
  }
}

function renderRewards(data) {
  const container = $("#reward-records");
  if (!container) return;
  if (rewardFilter === "lock") {
    renderLockRewards(data);
    return;
  }

  const directMatrixTotal = data.rewards.directClaimable + data.rewards.matrixClaimable;
  const entries = [
    ["bnb", "people", "直推 + 矩阵奖励", `直推 ${formatBNB(data.rewards.directClaimable)} · 矩阵 ${formatBNB(data.rewards.matrixClaimable)}`, formatBNB(directMatrixTotal)],
    ["bnb", "people", "团队奖励", "团队 BNB", formatBNB(data.teamBNB)],
    ["bnb", "gift", "联创奖励", "按北京时间08:00切分日期查询", "按日查看"],
    ["token", "gift", "全球分红", "项目代币", formatToken(data.globalTokens, data.tokenDecimals, data.tokenSymbol)],
    ...data.pools.map((pool) => [
      "token",
      "pool",
      `LV${pool.id} 世界奖池`,
      `最近结束期 · ${pool.token.settled ? "已结算" : "未结算"}`,
      formatToken(pool.token.userClaimable, data.tokenDecimals, data.tokenSymbol),
      pool.id
    ])
  ].filter((entry) => rewardFilter === "all" || entry[0] === rewardFilter);

  container.replaceChildren();
  if (!entries.length) {
    container.textContent = "当前筛选没有对应奖励。";
    return;
  }

  for (const [, iconName, name, description, amount, poolId] of entries) {
    const isWorldPoolEntry = name.endsWith("世界奖池");
    const claimConfig = isWorldPoolEntry
      ? { action: "go-world-pool", enabled: true, label: "去三羊礼池领取", status: "前往三羊礼池查看本期领取", poolId }
      : name === "直推 + 矩阵奖励"
      ? { action: "claim-direct-matrix", enabled: directMatrixTotal > 0n }
      : name === "团队奖励"
        ? { action: "claim-team", enabled: data.teamBNB > 0n }
        : name === "全球分红"
          ? { action: "claim-global", enabled: data.globalTokens > 0n }
          : name === "联创奖励"
            ? { action: "founder-day", enabled: true, label: "按日查询", status: "选择日期查询可领金额" }
            : null;
    const row = document.createElement("div");
    row.className = "reward-record";

    const leading = document.createElement("div");
    leading.className = "record-leading";

    const icon = document.createElement("span");
    icon.className = "record-icon";
    icon.innerHTML = `<svg aria-hidden="true"><use href="#i-${iconName}"></use></svg>`;

    const info = document.createElement("div");
    const title = document.createElement("span");
    title.className = "record-title";
    title.textContent = name;

    const note = document.createElement("small");
    note.className = "record-sub";
    note.textContent = description;
    info.append(title, note);
    leading.append(icon, info);

    const value = document.createElement("div");
    value.className = "record-amount";
    value.textContent = amount;

    const status = document.createElement("small");
    status.textContent = claimConfig?.status || (claimConfig ? "链上可领取余额" : "链上余额");
    value.append(status);

    if (claimConfig) {
      const claimButton = document.createElement("button");
      claimButton.className = "button button-ghost record-claim-button";
      claimButton.type = "button";
      claimButton.dataset.action = claimConfig.action;
      if (claimConfig.poolId) claimButton.dataset.poolTarget = String(claimConfig.poolId);
      claimButton.disabled = !claimConfig.enabled;
      claimButton.textContent = claimConfig.enabled ? (claimConfig.label || "领取") : "暂无可领";
      value.append(claimButton);
    }

    row.append(leading, value);
    container.append(row);
  }
}

function renderPools(data) {
  const container = $("#pool-cards");
  if (!container) return;

  const batchTotal = data.pools.reduce((sum, pool) => sum + pool.bnb.userClaimable, 0n);
  const batchButton = $("#claim-pool-bnb-batch");
  if (batchButton) {
    batchButton.disabled = batchTotal === 0n;
    batchButton.textContent = batchTotal === 0n
      ? "暂无本期 BNB 可批量领取"
      : `领取本期全部 BNB · ${formatBNB(batchTotal)}`;
  }

  container.innerHTML = data.pools.map((pool) => {
    const levelMet = Number(data.player.level) >= pool.id;
    const epoch = pool.epoch.toString();
    return `<article class="pool-card" id="world-pool-${pool.id}">
      <div class="pool-card-top"><div class="pool-medal">LV${pool.id}</div><span>分池比例 ${pool.share}%</span></div>
      <h2 class="pool-name">${pool.name}池</h2>
      <span class="micro">BNB 未分配余额</span>
      <strong class="pool-total">${formatBNB(pool.bnb.unallocated)}</strong>
      <div class="pool-details">
        <div><span>代币未分配余额</span><b>${formatToken(pool.token.unallocated, data.tokenDecimals, data.tokenSymbol)}</b></div>
        <div><span>最近期资格人数</span><b>${pool.token.eligibleCount}</b></div>
        <div><span>我的 BNB 可领</span><b>${formatBNB(pool.bnb.userClaimable)}</b></div>
        <div><span>我的代币可领（本期）</span><b>${formatToken(pool.token.userClaimable, data.tokenDecimals, data.tokenSymbol)}</b></div>
        <div><span>等级门槛</span><b class="${levelMet ? "pool-level-met" : ""}">${levelMet ? "✓ 已达标" : `需要 LV${pool.id}`}</b></div>
      </div>
      <div class="pool-claim-actions">
        <button class="button button-ghost record-claim-button" data-action="claim-pool-bnb" data-pool-id="${pool.id}" data-epoch="${epoch}" ${pool.bnb.userClaimable === 0n ? "disabled" : ""}>${pool.bnb.userClaimable === 0n ? "暂无 BNB 可领" : "领取本期 BNB"}</button>
        <button class="button button-ghost record-claim-button" data-action="claim-pool-token" data-pool-id="${pool.id}" data-epoch="${epoch}" ${pool.token.userClaimable === 0n ? "disabled" : ""}>${pool.token.userClaimable === 0n ? "暂无代币可领" : "领取本期代币"}</button>
      </div>
    </article>`;
  }).join("");
}

function showWorldSettlementDialog() {
  if (!account || !chainData) {
    notify("请先连接钱包并读取测试网数据。");
    return;
  }
  const progress = settlementProgress(chainData);
  if (!progress.readable) return notify("结算游标暂不可读，请刷新链上数据后重试。");
  if (!progress.canAdvance) return notify(progress.label);
  text("#dialog-title", "推进链上结算");
  const content = $("#dialog-content");
  if (!content) return notify("无法打开结算确认窗口。");
  content.innerHTML = `<p class="dialog-text">${progress.label}。按顺序推进已结束的 12 小时礼池周期；每笔最多推进 1 期，积压时需再次提交。</p>
    <p class="dialog-text">周期队列追平后，合约也会结算到期联创日（北京时间 08:00 切日）。若换币或全球分红队列仍在处理中，交易可能确认但推进 0 期，可稍后刷新再试。倒计时到点不代表结算已完成。</p>
    <p class="dialog-text" id="settlement-status" role="status">任何钱包均可提交，Gas 由提交者承担；请在钱包核对并确认。</p>
    <button class="button button-gold" id="settlement-confirm" type="button" data-action="settlement-confirm"><span class="button-spinner" aria-hidden="true" hidden></span><span id="settlement-button-label">确认推进</span></button>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

async function triggerWorldSettlement() {
  if (settlementInProgress) return;
  settlementInProgress = true;
  const button = $("#settlement-confirm");
  const spinner = button?.querySelector(".button-spinner");
  const label = $("#settlement-button-label");
  const setLoading = (loading, value) => {
    if (button) button.disabled = loading;
    if (spinner) spinner.hidden = !loading;
    if (label) label.textContent = value;
    const pageButton = $("#settle-world-epoch");
    if (pageButton) {
      pageButton.disabled = loading || !hasPendingWorldSettlement(chainData);
      pageButton.textContent = loading ? "正在推进结算…" : hasPendingWorldSettlement(chainData) ? "推进结算" : "暂无待推进结算";
    }
  };
  setLoading(true, "核对网络与钱包…");
  try {
    if (!provider || !account) throw new Error("请先连接钱包。");
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 测试网。");
    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error("钱包账户已变化，请重新连接并刷新数据。");
    }
    const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, signer);
    text("#settlement-status", "请在钱包中核对合约地址和 Gas，并手动确认结算交易。");
    setLoading(true, "等待钱包确认…");
    const transaction = await vault.settleWorldEpochs(1);
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    text("#settlement-status", `交易已提交，等待 BSC 确认：${shortHash}`);
    $("#settlement-status")?.setAttribute("title", transaction.hash);
    setLoading(true, "等待链上确认…");
    await transaction.wait();

    await refreshChainData();
    const pending = hasPendingWorldSettlement(chainData);
    const message = pending
      ? "交易已确认，但仍有结算待处理；可能存在队列积压，可稍后刷新并再次触发。"
      : "交易已确认，当前检查到的礼池周期和联创日均已结算。";
    text("#settlement-status", message);
    notify(message);
  } catch (error) {
    const message = error?.code === 4001 || error?.code === "ACTION_REJECTED"
      ? "你已在钱包中取消本次结算。"
      : error?.shortMessage || error?.reason || error?.message || "结算交易失败，请刷新后重试。";
    text("#settlement-status", message);
    notify(message);
  } finally {
    settlementInProgress = false;
    setLoading(false, "确认推进");
  }
}

function showTaxProcessDialog() {
  const batch = chainData?.treasury?.processableTaxBatch;
  if (!account || !batch || batch.amount === 0n) {
    notify("当前没有已确认可处理的税收批次，请刷新链上数据后重试。");
    return;
  }
  const date = new Date(Number(batch.day) * 86400000).toISOString().slice(0, 10);
  text("#dialog-title", "分配待处理税收");
  const content = $("#dialog-content");
  if (!content) return notify("无法打开税收分配确认窗口。");
  content.innerHTML = `<p class="dialog-text">本次处理一个链上税收批次，不会一次性分配全部未处理税收。</p>
    <p class="dialog-text">批次金额：<strong>${formatBNB(batch.amount)}</strong><br>12 小时周期：${batch.epoch}<br>联创日：${date}（北京时间 08:00 起）</p>
    <p class="dialog-text">合约先补手续费储备，再按 50% / 20% / 20% / 10% 分配。任何人均可提交，Gas 由提交者承担。</p>
    <p class="dialog-text" id="tax-process-status" role="status">提交前会重新核对批次金额，请在钱包中手动确认。</p>
    <button class="button button-gold" id="tax-process-confirm" type="button" data-action="tax-process-confirm"><span class="button-spinner" aria-hidden="true" hidden></span><span id="tax-process-label">确认分配</span></button>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

async function processPendingTaxRevenue() {
  if (taxProcessInProgress) return;
  const batch = chainData?.treasury?.processableTaxBatch;
  if (!batch || batch.amount === 0n) return notify("当前没有可处理税收，请刷新后重试。");
  taxProcessInProgress = true;
  const button = $("#tax-process-confirm");
  const spinner = button?.querySelector(".button-spinner");
  const label = $("#tax-process-label");
  const setLoading = (loading, value) => {
    if (button) button.disabled = loading;
    if (spinner) spinner.hidden = !loading;
    if (label) label.textContent = value;
    renderTaxPoolBalances(chainData?.treasury);
  };
  setLoading(true, "核对链上批次…");
  try {
    if (!provider || !account) throw new Error("请先连接钱包。");
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 测试网。");
    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) throw new Error("钱包账户已变化，请重新连接。");
    const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, signer);
    const currentAmount = await vault.pendingTaxByFounderDay(batch.epoch, batch.day);
    if (currentAmount === 0n || currentAmount !== batch.amount) {
      await refreshChainData();
      throw new Error("该税收批次金额已变化，已刷新数据，请重新确认。");
    }
    text("#tax-process-status", `将处理 ${formatBNB(currentAmount)}。请在钱包中核对合约与 Gas，并手动确认。`);
    setLoading(true, "等待钱包确认…");
    const transaction = await vault.processTaxRevenue(batch.epoch, batch.day);
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    text("#tax-process-status", `交易已提交，等待 BSC 确认：${shortHash}`);
    $("#tax-process-status")?.setAttribute("title", transaction.hash);
    setLoading(true, "等待链上确认…");
    await transaction.wait();
    $("#app-dialog")?.close();
    notify("税收分配已确认，正在刷新链上余额。");
    await refreshChainData();
  } catch (error) {
    const message = error?.code === 4001 || error?.code === "ACTION_REJECTED"
      ? "你已在钱包中取消本次分配。"
      : error?.shortMessage || error?.reason || error?.message || "税收分配失败，请刷新后重试。";
    text("#tax-process-status", message);
    notify(message);
  } finally {
    taxProcessInProgress = false;
    setLoading(false, "确认分配");
    if (chainData) renderChainData();
  }
}

function showWorldPoolBNBBatchDialog() {
  if (!account || !chainData) {
    notify("请先连接钱包并读取测试网数据。");
    return;
  }
  const claimable = chainData.pools.filter((pool) => pool.bnb.settled && pool.bnb.userClaimable > 0n);
  if (!claimable.length) {
    notify("最近已结束周期没有可批量领取的 BNB 礼池奖励。");
    return;
  }
  const total = claimable.reduce((sum, pool) => sum + pool.bnb.userClaimable, 0n);
  text("#dialog-title", "批量领取礼池 BNB");
  const content = $("#dialog-content");
  if (!content) return notify("无法打开批量领取确认窗口。");
  const lines = claimable.map((pool) => `LV${pool.id} ${pool.name}池：${formatBNB(pool.bnb.userClaimable)}`).join("<br>");
  content.innerHTML = `<p class="dialog-text">本次一笔交易领取最近已结束周期中所有有余额的礼池 BNB；不包含代币奖励或更早周期。</p>
    <p class="dialog-text">${lines}<br><strong>合计：${formatBNB(total)}</strong></p>
    <p class="dialog-text" id="pool-bnb-batch-status" role="status">提交前会重新核对各池金额和周期；Gas 费另计。</p>
    <button class="button button-gold" id="pool-bnb-batch-confirm" type="button" data-action="pool-bnb-batch-confirm"><span class="button-spinner" aria-hidden="true" hidden></span><span id="pool-bnb-batch-label">确认批量领取</span></button>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

async function claimWorldPoolBNBBatch() {
  if (poolClaimInProgress) return;
  poolClaimInProgress = true;
  const button = $("#pool-bnb-batch-confirm");
  const spinner = button?.querySelector(".button-spinner");
  const label = $("#pool-bnb-batch-label");
  const setLoading = (loading, value) => {
    if (button) button.disabled = loading;
    if (spinner) spinner.hidden = !loading;
    if (label) label.textContent = value;
  };
  setLoading(true, "核对中…");
  try {
    if (!provider || !account) throw new Error("请先连接钱包。");
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 测试网。");
    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error("钱包账户已变化，请重新连接并刷新数据。");
    }

    const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, signer);
    const block = await readProvider.getBlock("latest");
    const currentEpoch = BigInt(Math.floor((block.timestamp + 8 * 60 * 60) / (12 * 60 * 60)));
    const latestClosedEpoch = currentEpoch > 0n ? currentEpoch - 1n : currentEpoch;
    if (chainData.pools.some((pool) => pool.epoch !== latestClosedEpoch)) {
      await refreshChainData();
      throw new Error("礼池周期已切换，已刷新数据，请重新打开批量领取。");
    }

    const current = await Promise.all(POOLS.map(async (pool) => {
      const status = await vault.worldPoolStatus(account, pool.id, latestClosedEpoch);
      return { pool, status };
    }));
    const claimable = current.filter(({ status }) => status.settled && status.userClaimable > 0n);
    if (!claimable.length) throw new Error("各池在最近已结束周期均没有可领取的 BNB。");

    const claims = claimable.map(({ pool }) => [pool.id, latestClosedEpoch]);
    const total = claimable.reduce((sum, { status }) => sum + status.userClaimable, 0n);
    const details = claimable.map(({ pool, status }) => `LV${pool.id} ${pool.name}池 ${formatBNB(status.userClaimable)}`).join("；");
    text("#pool-bnb-batch-status", `将领取：${details}。合计 ${formatBNB(total)}。请在钱包中手动确认，Gas 费另计。`);
    setLoading(true, "等待钱包确认…");
    const transaction = await vault.claimWorldPrizes(claims);
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    text("#pool-bnb-batch-status", `交易已提交，等待 BSC 确认：${shortHash}`);
    $("#pool-bnb-batch-status")?.setAttribute("title", transaction.hash);
    setLoading(true, "等待链上确认…");
    await transaction.wait();

    $("#app-dialog")?.close();
    notify("批量领取礼池 BNB 成功，正在刷新链上状态。");
    await refreshChainData();
  } catch (error) {
    const message = error?.code === 4001 || error?.code === "ACTION_REJECTED"
      ? "你已在钱包中取消本次批量领取。"
      : error?.shortMessage || error?.reason || error?.message || "批量领取失败，请刷新后重试。";
    text("#pool-bnb-batch-status", message);
    notify(message);
  } finally {
    poolClaimInProgress = false;
    setLoading(false, "确认批量领取");
  }
}

function showWorldPoolClaimDialog(poolId, epoch, kind) {
  if (!account || !chainData) {
    notify("请先连接钱包并读取测试网数据。");
    return;
  }
  const pool = chainData.pools.find((item) => item.id === poolId);
  if (!pool || pool.epoch !== epoch) {
    notify("礼池周期数据已变化，请刷新后重试。");
    return;
  }
  const isToken = kind === "token";
  const amount = isToken ? pool.token.userClaimable : pool.bnb.userClaimable;
  if (amount === 0n) {
    notify("该池本周期没有可领取奖励。");
    return;
  }

  text("#dialog-title", `领取 LV${poolId} ${pool.name}池${isToken ? "代币" : "BNB"}`);
  const content = $("#dialog-content");
  if (!content) return notify("无法打开礼池领取确认窗口。");
  content.innerHTML = `<p class="dialog-text">本次仅领取最近已结束周期的 LV${poolId} ${pool.name}池${isToken ? "项目代币" : "BNB"}，更早周期不包含在内。</p>
    <p class="dialog-text">周期编号：${epoch}<br>可领取：<strong>${isToken ? formatToken(amount, chainData.tokenDecimals, chainData.tokenSymbol) : formatBNB(amount)}</strong></p>
    <p class="dialog-text" id="pool-claim-status" role="status">提交前会重新读取该池本周期余额；Gas 费另计。</p>
    <button class="button button-gold" id="pool-claim-confirm" type="button" data-action="pool-claim-confirm" data-pool-id="${poolId}" data-epoch="${epoch}" data-kind="${kind}"><span class="button-spinner" aria-hidden="true" hidden></span><span id="pool-claim-button-label">确认领取</span></button>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

async function claimWorldPoolReward() {
  if (poolClaimInProgress) return;
  const button = $("#pool-claim-confirm");
  const poolId = Number(button?.dataset.poolId);
  const epoch = BigInt(button?.dataset.epoch || "0");
  const kind = button?.dataset.kind;
  const isToken = kind === "token";
  poolClaimInProgress = true;
  const spinner = button?.querySelector(".button-spinner");
  const buttonLabel = $("#pool-claim-button-label");
  const setLoading = (loading, label) => {
    if (button) button.disabled = loading;
    if (spinner) spinner.hidden = !loading;
    if (buttonLabel) buttonLabel.textContent = label;
  };
  setLoading(true, "核对中…");
  try {
    if (!provider || !account || ![5, 6, 7].includes(poolId)) throw new Error("钱包或礼池参数无效，请刷新后重试。");
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 测试网。");
    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error("钱包账户已变化，请重新连接并刷新数据。");
    }

    const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, signer);
    const status = isToken
      ? await vault.worldPoolTokenStatus(account, poolId, epoch)
      : await vault.worldPoolStatus(account, poolId, epoch);
    const amount = isToken ? status.userClaimable : status.userClaimable;
    if (!status.settled || amount === 0n) throw new Error("该池该周期尚未结算或没有可领取余额，请刷新后重试。");

    const formatted = isToken
      ? formatToken(amount, chainData.tokenDecimals, chainData.tokenSymbol)
      : formatBNB(amount);
    text("#pool-claim-status", `将领取 ${formatted}。请在钱包中核对并手动确认，Gas 费另计。`);
    setLoading(true, "等待钱包确认…");
    const transaction = isToken
      ? await vault.claimWorldPrizeToken(poolId, epoch)
      : await vault.claimWorldPrize(poolId, epoch);
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    text("#pool-claim-status", `交易已提交，等待 BSC 确认：${shortHash}`);
    $("#pool-claim-status")?.setAttribute("title", transaction.hash);
    setLoading(true, "等待链上确认…");
    await transaction.wait();

    $("#app-dialog")?.close();
    notify("礼池奖励领取成功，正在刷新链上状态。");
    await refreshChainData();
  } catch (error) {
    const message = error?.code === 4001 || error?.code === "ACTION_REJECTED"
      ? "你已在钱包中取消本次领取。"
      : error?.shortMessage || error?.reason || error?.message || "领取失败，请刷新后重试。";
    text("#pool-claim-status", message);
    notify(message);
  } finally {
    poolClaimInProgress = false;
    setLoading(false, "确认领取");
  }
}

function renderInviteUnlocks(directCount) {
  const container = $("#invite-unlocks");
  if (!container) return;

  const percentages = [2, 2, 1, 1, 1, 1, 2];
  container.innerHTML = percentages.map((percent, index) => {
    const required = index + 1;
    const met = directCount >= required;
    return `<div class="unlock-row ${met ? "open" : ""}">
      <strong>第 ${index + 2} 层 · ${percent}%</strong>
      <span>需 ${required} 名直推达到 LV3+</span>
      <small>${met ? "人数门槛满足" : `还差 ${required - directCount} 名`}</small>
    </div>`;
  }).join("");
}

function navigate(view, updateHash = true) {
  if (!TITLES[view]) view = "overview";

  $$(".view").forEach((element) => {
    element.hidden = element.id !== `view-${view}`;
  });
  $$("[data-view]").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === view);
    if (button.closest("nav")) {
      button.setAttribute("aria-current", button.dataset.view === view ? "page" : "false");
    }
  });

  text("#current-page", TITLES[view]);
  if (updateHash) history.replaceState(null, "", `#${view}`);
  window.scrollTo({ top: 0, behavior: "instant" });
}

function showRewardCapDialog() {
  if (!chainData) {
    showReadOnlyNotice("额度说明", "连接钱包后查看当前轮的实时额度。");
    return;
  }
  let cumulativeLevelInvestment = 0n;
  const levelCapRows = FEES.map((fee, index) => {
    cumulativeLevelInvestment += ethers.parseEther(fee.toFixed(2));
    return `<tr><th scope="row">LV${index + 1}</th><td>${formatBNB(cumulativeLevelInvestment)}</td><td>${formatBNB(cumulativeLevelInvestment * 3n)}</td></tr>`;
  }).join("");

  text("#dialog-title", "奖励额度规则");
  const content = $("#dialog-content");
  if (!content) return notify("无法打开额度说明。");
  content.innerHTML = `<div class="quota-dialog">
    <p class="dialog-text">本轮封顶按累计投入 × 3 计算；当前进度见总览卡。下表为标准等级参考，金额均为 BNB。</p>
    <section class="quota-level-section">
      <div class="quota-section-heading"><h3>等级额度参考</h3><small>累计投入 × 3</small></div>
      <div class="quota-table-wrap"><table class="quota-table"><thead><tr><th>等级</th><th>累计投入</th><th>3 倍参考上限</th></tr></thead><tbody>${levelCapRows}</tbody></table></div>
      <small class="quota-table-note">按 LV1 起逐级购买计算；复投新轮同阶梯。不是每级独立额度，实际以本轮链上累计投入为准。</small>
    </section>
    <section class="quota-rule"><h3>计入封顶</h3><p>公排矩阵奖励、全球分红的 BNB 等值、三羊礼池奖励的 BNB 等值。</p></section>
    <section class="quota-rule"><h3>不计入封顶</h3><p>直推 BNB、团队 BNB、个人回购锁仓代币及销毁部分。</p></section>
    <div class="dialog-alert">每轮独立计算。合约按奖励对应订单或结算时的投入快照判断资格；触发封顶的该笔奖励可能使累计值略超 3 倍，之后的相关奖励不再计入。代币奖励仅按 BNB 等值计入额度，实际发放资产不变。</div>
  </div>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

function showGameplayGuideDialog() {
  text("#dialog-title", "羊礼玩法总览");
  const content = $("#dialog-content");
  if (!content) return notify("无法打开玩法说明。");
  content.innerHTML = `<div class="gameplay-guide">
    <p class="dialog-text">从逐级开通开始，了解奖励如何分配、在哪里查看。</p>
    <div class="gameplay-steps">
      <article><span>01</span><div><strong>连接并开通</strong><p>连接钱包，可选填写推荐人；从 LV1 起逐级开通，价格以链上显示为准。</p></div></article>
      <article><span>02</span><div><strong>奖励按规则分配</strong><p>每笔订单分配至不同奖励路线，按对应资格、周期及本轮额度规则计算。</p></div></article>
      <article><span>03</span><div><strong>查看并领取</strong><p>奖励中心查看个人奖励；礼池奖励在“三羊礼池”领取，锁仓奖励按批次释放。</p></div></article>
    </div>
    <section class="gameplay-allocation">
      <div class="quota-section-heading"><h3>一笔订单 · 七路分配</h3><small>合计 100%</small></div>
      <div class="gameplay-allocation-grid">
        <span><b>40%</b>公排矩阵</span><span><b>10%</b>全球分红</span>
        <span><b>15%</b>三羊礼池</span><span><b>10%</b>直推奖励</span>
        <span><b>10%</b>团队奖励</span><span><b>10%</b>个人回购锁仓</span>
        <span><b>5%</b>回购销毁</span>
      </div>
    </section>
    <section class="gameplay-allocation gameplay-tax-allocation">
      <div class="quota-section-heading"><h3>交易税 · 税收净额分配</h3><small>分配前先补手续费储备</small></div>
      <div class="gameplay-allocation-grid">
        <span><b>50%</b>世界礼池</span><span><b>20%</b>联创奖励</span>
        <span><b>20%</b>税收回购</span><span><b>10%</b>营销</span>
      </div>
      <small class="quota-table-note">比例按补足手续费储备后的剩余税收计算；此处不是代币买卖税率。</small>
    </section>
    <div class="dialog-alert">奖励不保证固定收益，实际受资格与结算周期影响。礼池需链上手动结算；购买、复投和领取均由你在钱包确认，Gas 另计。</div>
  </div>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

function showReadOnlyNotice(title, message) {
  text("#dialog-title", title);
  const content = $("#dialog-content");
  if (!content) return notify(message);

  content.replaceChildren();
  const paragraph = document.createElement("p");
  paragraph.className = "dialog-text";
  paragraph.textContent = message;
  content.append(paragraph);

  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

function showReinvestRulesDialog() {
  text("#dialog-title", "复投规则与奖励权重");
  const content = $("#dialog-content");
  if (!content) return notify("无法打开复投规则窗口。");
  content.innerHTML = `<div class="reinvest-rules">
    <section class="reinvest-rule-flow">
      <div class="reinvest-rule-heading"><span class="section-kicker">REINVEST JOURNEY</span><strong>完成真实 LV7 后，开启虚拟等级循环</strong></div>
      <div class="reinvest-steps" aria-label="复投等级 LV1 至 LV7">
        ${Array.from({ length: 7 }, (_, index) => `<span class="reinvest-step ${index >= 4 ? "pool-step" : ""}"><b>LV${index + 1}</b>${index < 6 ? "<i aria-hidden=\"true\">›</i>" : ""}</span>`).join("")}
      </div>
      <p>按 LV1 → LV7 顺序逐级复投。虚拟等级和位置用于复投奖励计算，不改变你的真实等级。</p>
    </section>

    <div class="reinvest-rule-grid">
      <article class="reinvest-rule-card">
        <span class="reinvest-rule-icon">01</span>
        <div><strong>复投资格</strong><p>真实等级达到 LV7 后开放。完成 LV7 后，下一步可开启新一轮 LV1。</p></div>
      </article>
      <article class="reinvest-rule-card">
        <span class="reinvest-rule-icon">02</span>
        <div><strong>每级单独支付</strong><p>每次按链上显示的等级价格另付 BNB，并由钱包确认；不会自动抵扣任何奖励，Gas 另计。</p></div>
      </article>
      <article class="reinvest-rule-card reinvest-weight-card">
        <span class="reinvest-rule-icon">+1</span>
        <div><strong>完成一整轮的额外权重</strong>
          <div class="reinvest-weight-lines"><span>全局分红 <b>+1</b></span><span>LV5 奖池 <b>+1</b></span><span>LV6 奖池 <b>+1</b></span><span>LV7 奖池 <b>+1</b></span></div>
          <p>完成复投 LV7 后生效；全局分红从后续订单起计算，奖池权重计入对应未封账周期。</p>
        </div>
      </article>
    </div>

    <div class="reinvest-round-gate"><span class="reinvest-gate-mark">↻</span><div><strong>开启下一轮前</strong><p>上一轮矩阵奖励额度必须全部用完，才能支付并开启新一轮 LV1。</p></div></div>
    <div class="reinvest-risk-note"><strong>收益提示</strong><span>额外权重不保证获得奖励。实际结果受后续订单、参与资格、池内资金和结算影响；达到本轮 3 倍封顶后，不再增加本轮完成奖励。</span></div>
  </div>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

function showReinvestDialog() {
  if (!account || !chainData) {
    notify("请先连接钱包并读取测试网数据。");
    return;
  }
  const realLevel = Number(chainData.player.level);
  const status = chainData.reinvest;
  const nextLevel = Number(status.nextLevel);
  if (realLevel !== 7 || !nextLevel || (nextLevel === 1 && !status.canStartRound)) {
    notify("当前未满足复投条件；新一轮还需上一轮矩阵额度用完。");
    return;
  }
  const startsRound = nextLevel === 1;
  text("#dialog-title", startsRound ? "开启复投新一轮" : `确认复投 LV${nextLevel}`);
  const content = $("#dialog-content");
  if (!content) return notify("无法打开复投确认窗口。");
  content.innerHTML = `<p class="dialog-text">${startsRound ? "上一轮矩阵奖励额度已用完，可以开始新一轮。" : "复投将按链上顺序购买下一虚拟等级。"}</p>
    <p class="dialog-text">真实等级需保持 LV7。此次由你通过钱包另行支付，不会自动扣除任何待领取奖励。</p>
    <p class="dialog-text">复投等级：<strong>LV${nextLevel}</strong><br>需支付：<strong>${ethers.formatEther(status.nextPrice)} BNB</strong>（Gas 另计）</p>
    <p class="dialog-text" id="reinvest-status" role="status">提交前会重新核对链上资格和金额。</p>
    <button class="button button-gold" id="reinvest-confirm" type="button" data-action="reinvest-confirm"><span class="button-spinner" aria-hidden="true" hidden></span><span id="reinvest-button-label">继续并打开钱包</span></button>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

async function purchaseReinvest() {
  if (reinvestInProgress) return;
  reinvestInProgress = true;
  const button = $("#reinvest-confirm");
  const spinner = button?.querySelector(".button-spinner");
  const label = $("#reinvest-button-label");
  const setLoading = (loading, value) => {
    if (button) button.disabled = loading;
    if (spinner) spinner.hidden = !loading;
    if (label) label.textContent = value;
    const pageButton = $("#reinvest-button");
    if (pageButton) {
      pageButton.disabled = loading || Number(chainData?.player.level) !== 7;
      if (loading) pageButton.textContent = "复投处理中…";
    }
  };
  setLoading(true, "核对中…");
  text("#reinvest-status", "正在核对网络、等级、复投轮次和应付金额…");
  try {
    if (!provider || !account) throw new Error("请先连接钱包。");
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 测试网。");
    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error("钱包账户已变化，请重新连接并刷新数据。");
    }
    const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, signer);
    const [player, reinvest] = await Promise.all([
      vault.playerStatus(account),
      vault.reinvestStatus(account)
    ]);
    const nextLevel = Number(reinvest.nextLevel);
    if (Number(player.level) !== 7 || !nextLevel ||
        (nextLevel === 1 && !reinvest.canStartRound) ||
        nextLevel !== Number(chainData?.reinvest.nextLevel) ||
        reinvest.nextPrice !== chainData?.reinvest.nextPrice) {
      await refreshChainData();
      throw new Error("链上复投资格或价格已变化，请刷新后重新确认。");
    }

    text("#reinvest-status", `请在钱包中核对另行支付 ${ethers.formatEther(reinvest.nextPrice)} BNB 及 Gas，并手动确认；不会抵扣奖励。`);
    setLoading(true, "等待钱包确认…");
    const transaction = await vault.purchaseReinvest({ value: reinvest.nextPrice });
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    text("#reinvest-status", `交易已提交，等待 BSC 确认：${shortHash}`);
    $("#reinvest-status")?.setAttribute("title", transaction.hash);
    setLoading(true, "等待链上确认…");
    await transaction.wait();
    $("#app-dialog")?.close();
    notify(`复投 LV${nextLevel} 已确认，正在刷新链上状态。`);
    await refreshChainData();
  } catch (error) {
    const message = error?.code === 4001 || error?.code === "ACTION_REJECTED"
      ? "你已在钱包中取消本次复投。"
      : error?.shortMessage || error?.reason || error?.message || "复投失败，请刷新后重试。";
    text("#reinvest-status", message);
    notify(message);
  } finally {
    reinvestInProgress = false;
    setLoading(false, "继续并打开钱包");
    if (chainData) renderChainData();
  }
}

function showNextLevelPurchaseDialog() {
  if (!account || !chainData) {
    notify("请先连接钱包并读取测试网数据。");
    return;
  }
  const currentLevel = Number(chainData.player.level);
  const nextLevel = Number(chainData.player.nextLevel);
  if (!nextLevel || nextLevel !== currentLevel + 1) {
    notify("当前已达到最高等级，或链上等级数据需要刷新。");
    return;
  }

  text("#dialog-title", `确认开通 LV${nextLevel}`);
  const content = $("#dialog-content");
  if (!content) return notify("无法打开开通确认窗口。");
  const firstPurchase = currentLevel === 0;
  const linkedReferrerCode = firstPurchase ? referralCodeFromLink() : "";
  content.innerHTML = `<p class="dialog-text">本次将通过钱包提交链上交易。Gas 费另计。</p>
    ${firstPurchase ? `<label class="dialog-text" for="referrer-code">推荐人邀请码（选填，可修改）</label>
    <input id="referrer-code" type="text" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="留空则不绑定推荐人" value="${linkedReferrerCode}">
    ${linkedReferrerCode ? `<small class="dialog-text">已从邀请链接填入邀请码 ${linkedReferrerCode}。</small>` : ""}` : `<p class="dialog-text">推荐关系已在首次开通时绑定，本次升级会自动保留，不需要再填邀请码。</p>`}
    <p class="dialog-text">LV${nextLevel} 金额：<strong>${ethers.formatEther(chainData.player.nextPrice)} BNB</strong></p>
    <p class="dialog-text" id="purchase-status" role="status">提交前会重新核对链上等级和金额，再由钱包请求你确认。</p>
    <button class="button button-gold" id="purchase-confirm" type="button" data-action="purchase-confirm"><span class="button-spinner" aria-hidden="true" hidden></span><span id="purchase-button-label">继续并打开钱包</span></button>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

function showDirectMatrixClaimDialog() {
  if (!account || !chainData) {
    notify("请先连接钱包并读取测试网数据。");
    return;
  }

  const direct = chainData.rewards.directClaimable;
  const matrix = chainData.rewards.matrixClaimable;
  if (direct + matrix === 0n) {
    notify("当前没有可领取的直推或矩阵 BNB。");
    return;
  }

  text("#dialog-title", "领取直推与矩阵奖励");
  const content = $("#dialog-content");
  if (!content) return notify("无法打开领取确认窗口。");
  content.innerHTML = `<p class="dialog-text">本次只领取直推与矩阵 BNB，不包含团队、联创、全球分红、礼池或锁仓奖励。</p>
    <p class="dialog-text">直推奖励：<strong>${formatBNB(direct)}</strong><br>矩阵奖励：<strong>${formatBNB(matrix)}</strong><br>合计：<strong>${formatBNB(direct + matrix)}</strong></p>
    <p class="dialog-text" id="claim-status" role="status">提交前会重新读取可领取金额；Gas 费另计。</p>
    <button class="button button-gold" id="claim-confirm" type="button" data-action="claim-confirm"><span class="button-spinner" aria-hidden="true" hidden></span><span id="claim-button-label">确认领取</span></button>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

function showGlobalClaimDialog() {
  if (!account || !chainData) {
    notify("请先连接钱包并读取测试网数据。");
    return;
  }
  if (chainData.globalTokens === 0n) {
    notify("当前没有可领取的全球分红代币。");
    return;
  }

  text("#dialog-title", "领取全球分红代币");
  const content = $("#dialog-content");
  if (!content) return notify("无法打开领取确认窗口。");
  content.innerHTML = `<p class="dialog-text">本次只领取全球分红项目代币，不包含世界礼池代币、BNB 奖励或锁仓释放。</p>
    <p class="dialog-text">当前全球分红可领取：<strong>${formatToken(chainData.globalTokens, chainData.tokenDecimals, chainData.tokenSymbol)}</strong></p>
    <p class="dialog-text" id="global-claim-status" role="status">提交前会重新读取全球分红余额；Gas 费另计。</p>
    <button class="button button-gold" id="global-claim-confirm" type="button" data-action="global-claim-confirm"><span class="button-spinner" aria-hidden="true" hidden></span><span id="global-claim-button-label">确认领取</span></button>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

async function claimGlobalDividendTokens() {
  if (globalClaimInProgress) return;
  globalClaimInProgress = true;
  const button = $("#global-claim-confirm");
  const spinner = button?.querySelector(".button-spinner");
  const buttonLabel = $("#global-claim-button-label");
  const setLoading = (loading, label) => {
    if (button) button.disabled = loading;
    if (spinner) spinner.hidden = !loading;
    if (buttonLabel) buttonLabel.textContent = label;
  };
  setLoading(true, "核对中…");
  text("#global-claim-status", "正在核对网络、钱包和全球分红余额…");

  try {
    if (!provider || !account) throw new Error("请先连接钱包。");
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 测试网。");

    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error("钱包账户已变化，请重新连接并刷新数据。");
    }

    const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, signer);
    const amount = await vault.globalDividendBalance(account);
    if (amount === 0n) throw new Error("链上当前没有可领取的全球分红代币。");

    text("#global-claim-status", `将领取 ${formatToken(amount, chainData.tokenDecimals, chainData.tokenSymbol)}。请在钱包中核对并手动确认，Gas 费另计。`);
    setLoading(true, "等待钱包确认…");
    const transaction = await vault.claimGlobalDividend();
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    text("#global-claim-status", `交易已提交，等待 BSC 确认：${shortHash}`);
    $("#global-claim-status")?.setAttribute("title", transaction.hash);
    setLoading(true, "等待链上确认…");
    await transaction.wait();

    $("#app-dialog")?.close();
    notify("全球分红代币领取成功，正在刷新链上状态。");
    await refreshChainData();
  } catch (error) {
    const message = error?.code === 4001 || error?.code === "ACTION_REJECTED"
      ? "你已在钱包中取消本次领取。"
      : error?.shortMessage || error?.reason || error?.message || "领取失败，请刷新后重试。";
    text("#global-claim-status", message);
    notify(message);
  } finally {
    globalClaimInProgress = false;
    setLoading(false, "确认领取");
  }
}

function beijingFounderPeriod(dateValue) {
  const startTimestamp = Date.parse(`${dateValue}T00:00:00Z`);
  const nextDate = new Date(startTimestamp + 86400000).toISOString().slice(0, 10);
  return `北京时间 ${dateValue} 08:00 至 ${nextDate} 08:00`;
}

function showFounderDayDialog() {
  if (!account || !chainData) {
    notify("请先连接钱包并读取测试网数据。");
    return;
  }

  const latestClosedDay = chainData.founderDay - 1n;
  if (latestClosedDay < 0n) {
    notify("目前还没有已结束的联创日。");
    return;
  }
  const latestClosedDate = new Date(Number(latestClosedDay) * 86400000).toISOString().slice(0, 10);
  selectedFounderClaimDay = null;
  text("#dialog-title", "按日查看联创奖励");
  const content = $("#dialog-content");
  if (!content) return notify("无法打开联创奖励查询窗口。");
  content.innerHTML = `<p class="dialog-text">联创日按北京时间 08:00 切分。打开后自动扫描最近 30 个已结束日期；奖励仍需按日分别确认领取。</p>
    <button class="button button-ghost" type="button" data-action="founder-scan">重新扫描最近30天</button>
    <p class="dialog-text" id="founder-scan-status" role="status">准备扫描…</p>
    <div id="founder-scan-results"></div>
    <p class="dialog-text">查询更早日期</p>
    <label class="dialog-text" for="founder-day-input">联创日期（北京时间，按每日 08:00 起算）</label>
    <input id="founder-day-input" type="date" max="${latestClosedDate}" value="${latestClosedDate}">
    <button class="button button-ghost" type="button" data-action="founder-day-lookup">查询所选日期</button>
    <p class="dialog-text" id="founder-day-status" role="status">选择日期后查询结算状态和可领金额。</p>
    <button class="button button-gold" id="founder-claim-confirm" type="button" data-action="founder-claim-confirm" hidden><span class="button-spinner" aria-hidden="true" hidden></span><span id="founder-claim-button-label">确认领取该日奖励</span></button>`;
  $("#founder-day-input")?.addEventListener("change", () => {
    selectedFounderClaimDay = null;
    const claimButton = $("#founder-claim-confirm");
    if (claimButton) claimButton.hidden = true;
    text("#founder-day-status", "日期已更改，请重新查询该日链上状态。");
  });
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
  scanRecentFounderDays();
}

async function scanRecentFounderDays() {
  if (!provider || !account || !chainData) return;
  const scanAccount = account;
  const latestDay = chainData.founderDay - 1n;
  const days = Array.from({ length: 30 }, (_, index) => latestDay - BigInt(index))
    .filter((day) => day >= 0n);
  const results = $("#founder-scan-results");
  const scanButton = $("[data-action='founder-scan']");
  const claimButton = $("#founder-claim-confirm");
  selectedFounderClaimDay = null;
  if (claimButton) {
    claimButton.hidden = true;
    claimButton.disabled = false;
  }
  if (scanButton) scanButton.disabled = true;
  if (results) results.replaceChildren();
  text("#founder-scan-status", `正在扫描最近 ${days.length} 个已结束日期…`);
  const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, readProvider);
  const claimableDays = [];
  let failed = 0;
  let completed = 0;

  for (let offset = 0; offset < days.length; offset += 5) {
    const batch = await Promise.all(days.slice(offset, offset + 5).map(async (day) => {
      try {
        const status = await vault.founderStatus(scanAccount, day);
        return { day, status };
      } catch {
        failed++;
        return null;
      }
    }));
    if (scanAccount !== account) return;
    for (const result of batch) {
      completed++;
      if (result?.status.settled && result.status.claimable > 0n) claimableDays.push(result);
    }
    text("#founder-scan-status", `扫描进度 ${completed}/${days.length}…发现 ${claimableDays.length} 天有可领奖励`);
  }

  if (scanButton) scanButton.disabled = false;
  const total = claimableDays.reduce((sum, item) => sum + item.status.claimable, 0n);
  text("#founder-scan-status", `扫描完成：${claimableDays.length} 天可领，合计 ${formatBNB(total)}${failed ? `；${failed} 天查询失败` : ""}。`);
  if (!results) return;
  if (!claimableDays.length) {
    results.textContent = failed === days.length ? "链上查询暂不可用，请稍后重试。" : "最近30个已结束日期暂无可领取的联创奖励。";
    return;
  }

  for (const { day, status } of claimableDays) {
    const dateValue = new Date(Number(day) * 86400000).toISOString().slice(0, 10);
    const row = document.createElement("div");
    row.className = "reward-record";
    const details = document.createElement("div");
    details.textContent = `${beijingFounderPeriod(dateValue)} · ${formatBNB(status.claimable)}`;
    const button = document.createElement("button");
    button.className = "button button-ghost record-claim-button";
    button.type = "button";
    button.dataset.action = "founder-select-day";
    button.dataset.founderDay = day.toString();
    button.dataset.founderAmount = status.claimable.toString();
    button.textContent = "选择领取";
    row.append(details, button);
    results.append(row);
  }
}

async function lookupFounderDay() {
  const input = $("#founder-day-input");
  const dateValue = input?.value;
  const timestamp = dateValue ? Date.parse(`${dateValue}T00:00:00Z`) : NaN;
  const dayNumber = Math.floor(timestamp / 86400000);
  if (!Number.isSafeInteger(dayNumber) || BigInt(dayNumber) >= chainData.founderDay) {
    selectedFounderClaimDay = null;
    text("#founder-day-status", "请选择一个已结束的北京时间联创日期。");
    return;
  }

  const day = BigInt(dayNumber);
  selectedFounderClaimDay = null;
  const claimButton = $("#founder-claim-confirm");
  if (claimButton) claimButton.hidden = true;
  text("#founder-day-status", "正在读取该日链上结算状态…");
  try {
    const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, readProvider);
    const status = await vault.founderStatus(account, day);
    if (!status.settled) {
      text("#founder-day-status", `${beijingFounderPeriod(dateValue)}：该日尚未完成链上结算，暂不可领取。`);
      return;
    }
    if (status.claimable === 0n) {
      text("#founder-day-status", `${beijingFounderPeriod(dateValue)}：已结算，你当前可领金额为 0 BNB（可能未达资格或已领取）。`);
      return;
    }

    selectedFounderClaimDay = day;
    text("#founder-day-status", `${beijingFounderPeriod(dateValue)}：已结算，资格人数 ${status.eligibleCount}，你可领取 ${formatBNB(status.claimable)}。`);
    if (claimButton) claimButton.hidden = false;
  } catch (error) {
    text("#founder-day-status", error?.shortMessage || error?.message || "查询失败，请重试。");
  }
}

async function claimFounderDay() {
  if (founderClaimInProgress) return;
  const input = $("#founder-day-input");
  const dateValue = input?.value;
  const timestamp = dateValue ? Date.parse(`${dateValue}T00:00:00Z`) : NaN;
  const dayNumber = Math.floor(timestamp / 86400000);
  if (!Number.isSafeInteger(dayNumber) || selectedFounderClaimDay !== BigInt(dayNumber)) {
    text("#founder-day-status", "请先查询当前选择日期的链上状态。");
    return;
  }

  founderClaimInProgress = true;
  const button = $("#founder-claim-confirm");
  const spinner = button?.querySelector(".button-spinner");
  const buttonLabel = $("#founder-claim-button-label");
  const setLoading = (loading, label) => {
    if (button) button.disabled = loading;
    if (spinner) spinner.hidden = !loading;
    if (buttonLabel) buttonLabel.textContent = label;
  };
  setLoading(true, "核对中…");
  try {
    if (!provider || !account) throw new Error("请先连接钱包。");
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 测试网。");
    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error("钱包账户已变化，请重新连接并刷新数据。");
    }

    const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, signer);
    const status = await vault.founderStatus(account, selectedFounderClaimDay);
    if (!status.settled || status.claimable === 0n) {
      throw new Error("该日期当前没有已结算且可领取的联创奖励，请重新查询。");
    }
    text("#founder-day-status", `请在钱包弹窗中核对 ${beijingFounderPeriod(dateValue)} 的 ${formatBNB(status.claimable)} 及 Gas，并手动确认。`);
    setLoading(true, "等待钱包确认…");
    const transaction = await vault.claimFounderReward(selectedFounderClaimDay);
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    text("#founder-day-status", `交易已提交，等待 BSC 确认：${shortHash}`);
    $("#founder-day-status")?.setAttribute("title", transaction.hash);
    setLoading(true, "等待链上确认…");
    await transaction.wait();

    selectedFounderClaimDay = null;
    if (button) button.hidden = true;
    notify("联创奖励领取成功，正在刷新链上状态。");
    await refreshChainData();
    await scanRecentFounderDays();
  } catch (error) {
    const message = error?.code === 4001 || error?.code === "ACTION_REJECTED"
      ? "你已在钱包中取消本次领取。"
      : error?.shortMessage || error?.reason || error?.message || "领取失败，请刷新后重试。";
    text("#founder-day-status", message);
    notify(message);
  } finally {
    founderClaimInProgress = false;
    setLoading(false, "确认领取该日奖励");
  }
}

function showTeamClaimDialog() {
  if (!account || !chainData) {
    notify("请先连接钱包并读取测试网数据。");
    return;
  }
  if (chainData.teamBNB === 0n) {
    notify("当前没有可领取的团队 BNB。");
    return;
  }

  text("#dialog-title", "领取团队奖励");
  const content = $("#dialog-content");
  if (!content) return notify("无法打开领取确认窗口。");
  content.innerHTML = `<p class="dialog-text">本次只领取团队 BNB，不包含直推、矩阵、联创、全球分红、礼池或锁仓奖励。</p>
    <p class="dialog-text">当前团队可领取：<strong>${formatBNB(chainData.teamBNB)}</strong></p>
    <p class="dialog-text" id="team-claim-status" role="status">提交前会重新读取团队可领取金额；Gas 费另计。</p>
    <button class="button button-gold" id="team-claim-confirm" type="button" data-action="team-claim-confirm"><span class="button-spinner" aria-hidden="true" hidden></span><span id="team-claim-button-label">确认领取</span></button>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

async function claimTeamReward() {
  if (teamClaimInProgress) return;
  teamClaimInProgress = true;
  const button = $("#team-claim-confirm");
  const spinner = button?.querySelector(".button-spinner");
  const buttonLabel = $("#team-claim-button-label");
  const setLoading = (loading, label) => {
    if (button) button.disabled = loading;
    if (spinner) spinner.hidden = !loading;
    if (buttonLabel) buttonLabel.textContent = label;
  };
  setLoading(true, "核对中…");
  text("#team-claim-status", "正在核对网络、钱包和团队可领取余额…");

  try {
    if (!provider || !account) throw new Error("请先连接钱包。");
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 测试网。");

    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error("钱包账户已变化，请重新连接并刷新数据。");
    }

    const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, signer);
    const amount = await vault.teamRewardBalance(account);
    if (amount === 0n) throw new Error("链上当前没有可领取的团队 BNB。");

    text("#team-claim-status", `将领取团队奖励 ${formatBNB(amount)}。请在钱包中核对并手动确认，Gas 费另计。`);
    setLoading(true, "等待钱包确认…");
    const transaction = await vault.claimTeamRewards();
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    text("#team-claim-status", `交易已提交，等待 BSC 确认：${shortHash}`);
    $("#team-claim-status")?.setAttribute("title", transaction.hash);
    setLoading(true, "等待链上确认…");
    await transaction.wait();

    $("#app-dialog")?.close();
    notify("团队奖励领取成功，正在刷新链上状态。");
    await refreshChainData();
  } catch (error) {
    const message = error?.code === 4001 || error?.code === "ACTION_REJECTED"
      ? "你已在钱包中取消本次领取。"
      : error?.shortMessage || error?.reason || error?.message || "领取失败，请刷新后重试。";
    text("#team-claim-status", message);
    notify(message);
  } finally {
    teamClaimInProgress = false;
    setLoading(false, "确认领取");
  }
}

async function claimDirectMatrixRewards() {
  if (claimInProgress) return;
  claimInProgress = true;
  const button = $("#claim-confirm");
  const spinner = button?.querySelector(".button-spinner");
  const buttonLabel = $("#claim-button-label");
  const setLoading = (loading, label) => {
    if (button) button.disabled = loading;
    if (spinner) spinner.hidden = !loading;
    if (buttonLabel) buttonLabel.textContent = label;
  };
  setLoading(true, "核对中…");
  text("#claim-status", "正在核对网络、钱包和可领取余额…");

  try {
    if (!provider || !account) throw new Error("请先连接钱包。");
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 测试网。");

    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error("钱包账户已变化，请重新连接并刷新数据。");
    }

    const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, signer);
    const [player, rewards] = await Promise.all([
      vault.playerStatus(account),
      vault.rewardBalances(account)
    ]);
    if (Number(player.level) !== Number(chainData?.player.level)) {
      await refreshChainData();
      throw new Error("钱包等级状态已变化，请刷新后重试。");
    }
    const total = rewards.directClaimable + rewards.matrixClaimable;
    if (total === 0n) throw new Error("链上当前没有可领取的直推或矩阵 BNB。");

    text("#claim-status", `将领取直推 ${formatBNB(rewards.directClaimable)} + 矩阵 ${formatBNB(rewards.matrixClaimable)}。请在钱包中核对并手动确认，Gas 费另计。`);
    setLoading(true, "等待钱包确认…");
    const transaction = await vault.claimDirectAndMatrixRewards();
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    text("#claim-status", `交易已提交，等待 BSC 确认：${shortHash}`);
    $("#claim-status")?.setAttribute("title", transaction.hash);
    setLoading(true, "等待链上确认…");
    await transaction.wait();

    $("#app-dialog")?.close();
    notify("直推与矩阵奖励领取成功，正在刷新链上状态。");
    await refreshChainData();
  } catch (error) {
    const message = error?.code === 4001 || error?.code === "ACTION_REJECTED"
      ? "你已在钱包中取消本次领取。"
      : error?.shortMessage || error?.reason || error?.message || "领取失败，请刷新后重试。";
    text("#claim-status", message);
    notify(message);
  } finally {
    claimInProgress = false;
    setLoading(false, "确认领取");
  }
}

async function purchaseNextLevel() {
  if (purchaseInProgress) return;
  const targetLevel = Number(chainData?.player.nextLevel || 0);
  const rawCode = $("#referrer-code")?.value.trim() || "0";
  if (rawCode.length > 6 || [...rawCode].some((digit) => digit < "0" || digit > "9") || Number(rawCode) > 999999) {
    text("#purchase-status", "邀请码请输入 0 到 999999 的整数。");
    return;
  }

  purchaseInProgress = true;
  const button = $("#purchase-confirm");
  const spinner = button?.querySelector(".button-spinner");
  const buttonLabel = $("#purchase-button-label");
  const setLoading = (loading, label) => {
    if (button) button.disabled = loading;
    if (spinner) spinner.hidden = !loading;
    if (buttonLabel) buttonLabel.textContent = label;
  };
  setLoading(true, "核对中…");
  text("#purchase-status", "正在核对网络、钱包、等级和金额…");

  try {
    if (!provider || !account) throw new Error("请先连接钱包。");
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 测试网。");

    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error("钱包账户已变化，请重新连接并刷新数据。");
    }

    const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, signer);
    const player = await vault.playerStatus(account);
    const currentLevel = Number(player.level);
    const nextLevel = Number(player.nextLevel);
    if (!nextLevel || nextLevel !== targetLevel || nextLevel !== currentLevel + 1 || player.nextPrice === 0n) {
      await refreshChainData();
      throw new Error("链上等级或价格已变化，请刷新后重新打开确认窗口。");
    }

    let referrerCode = 0n;
    if (currentLevel === 0) {
      referrerCode = BigInt(rawCode);
      if (referrerCode !== 0n) {
        const manager = new ethers.Contract(CONFIG.manager, MANAGER_ABI, readProvider);
        const referrer = await manager.userByInviteCode(referrerCode);
        if (referrer === ethers.ZeroAddress || referrer.toLowerCase() === account.toLowerCase()) {
          throw new Error("邀请码无效，或不能使用自己的邀请码。");
        }
        if (Number(await manager.levelOf(referrer)) === 0) {
          throw new Error("该邀请码对应的推荐人尚未开通。");
        }
      }
    }

    text("#purchase-status", `请在钱包弹窗中核对 ${ethers.formatEther(player.nextPrice)} BNB 及 Gas，并手动确认。`);
    setLoading(true, "等待钱包确认…");
    const transaction = await vault.purchaseNextLevel(referrerCode, { value: player.nextPrice });
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    text("#purchase-status", `交易已提交，等待 BSC 确认：${shortHash}`);
    $("#purchase-status")?.setAttribute("title", transaction.hash);
    setLoading(true, "等待链上确认…");
    await transaction.wait();

    $("#app-dialog")?.close();
    notify(`LV${nextLevel} 开通已确认，正在刷新链上状态。`);
    await refreshChainData();
  } catch (error) {
    const message = error?.code === 4001 || error?.code === "ACTION_REJECTED"
      ? "你已在钱包中取消本次交易。"
      : error?.shortMessage || error?.reason || error?.message || "开通失败，请刷新后重试。";
    text("#purchase-status", message);
    notify(message);
  } finally {
    purchaseInProgress = false;
    setLoading(false, "继续并打开钱包");
  }
}

function bindUI() {
  $(".wallet-button")?.addEventListener("click", connectWallet);
  $("#refresh-chain")?.addEventListener("click", refreshChainData);

  document.addEventListener("click", (event) => {
    const button = event.target.closest(
      "[data-view],[data-action],[data-tier],[data-select-tier],[data-filter],[data-pool]"
    );
    if (!button) return;

    if (button.dataset.view) {
      navigate(button.dataset.view);
      return;
    }

    if (button.dataset.action === "go-world-pool") {
      navigate("pools");
      requestAnimationFrame(() => {
        $(`#world-pool-${button.dataset.poolTarget}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      return;
    }

    if (button.dataset.action === "lock-refresh") {
      loadLockOrderPage(true);
      return;
    }

    if (button.dataset.action === "lock-page-prev") {
      if (!lockLoadInProgress) {
        lockPage = Math.max(0, lockPage - 1);
        loadLockOrderPage();
      }
      return;
    }

    if (button.dataset.action === "lock-page-next") {
      if (!lockLoadInProgress) {
        lockPage++;
        loadLockOrderPage();
      }
      return;
    }

    if (button.dataset.action === "claim-lock-order") {
      claimLockOrder(button.dataset.orderId);
      return;
    }

    if (button.dataset.filter) {
      rewardFilter = button.dataset.filter;
      $$("[data-filter]").forEach((item) => {
        item.classList.toggle("active", item === button);
      });
      if (chainData) renderRewards(chainData);
      return;
    }

    if (button.dataset.tier) {
      selectedTier = Number(button.dataset.tier);
      navigate("levels");
      renderLevels();
      return;
    }

    if (button.dataset.selectTier) {
      selectedTier = Number(button.dataset.selectTier);
      renderLevels();
      return;
    }

    if (button.dataset.action === "close") {
      $("#app-dialog")?.close();
      return;
    }

    if (button.dataset.action === "copy") {
      if (!chainData || chainData.inviteCode === 0n) {
        notify("当前钱包没有链上邀请码。");
        return;
      }

      const inviteUrl = buildInviteUrl(chainData.inviteCode);
      navigator.clipboard?.writeText(inviteUrl)
        .then(() => notify("邀请链接已复制，访客开通 LV1 时会自动填入邀请码。"))
        .catch(() => showReadOnlyNotice("邀请链接", inviteUrl));
      return;
    }

    if (button.dataset.action === "purchase-confirm") {
      purchaseNextLevel();
      return;
    }

    if (button.dataset.action === "reinvest-rules") {
      showReinvestRulesDialog();
      return;
    }

    if (button.dataset.action === "reinvest") {
      showReinvestDialog();
      return;
    }

    if (button.dataset.action === "reinvest-confirm") {
      purchaseReinvest();
      return;
    }

    if (button.dataset.action === "claim-direct-matrix") {
      showDirectMatrixClaimDialog();
      return;
    }

    if (button.dataset.action === "claim-confirm") {
      claimDirectMatrixRewards();
      return;
    }

    if (button.dataset.action === "claim-global") {
      showGlobalClaimDialog();
      return;
    }

    if (button.dataset.action === "founder-day") {
      showFounderDayDialog();
      return;
    }

    if (button.dataset.action === "founder-day-lookup") {
      lookupFounderDay();
      return;
    }

    if (button.dataset.action === "founder-scan") {
      scanRecentFounderDays();
      return;
    }

    if (button.dataset.action === "founder-select-day") {
      const day = BigInt(button.dataset.founderDay);
      const dateValue = new Date(Number(day) * 86400000).toISOString().slice(0, 10);
      const dateInput = $("#founder-day-input");
      if (dateInput) dateInput.value = dateValue;
      selectedFounderClaimDay = day;
      text("#founder-day-status", `${beijingFounderPeriod(dateValue)}：已结算，你可领取 ${formatBNB(BigInt(button.dataset.founderAmount))}。请在下方确认领取。`);
      const claimButton = $("#founder-claim-confirm");
      if (claimButton) claimButton.hidden = false;
      claimButton?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return;
    }

    if (button.dataset.action === "founder-claim-confirm") {
      claimFounderDay();
      return;
    }

    if (button.dataset.action === "global-claim-confirm") {
      claimGlobalDividendTokens();
      return;
    }

    if (button.dataset.action === "claim-failed-refund") {
      showFailedGlobalRefundDialog();
      return;
    }

    if (button.dataset.action === "failed-refund-confirm") {
      claimFailedGlobalDividendRefund();
      return;
    }

    if (button.dataset.action === "claim-team") {
      showTeamClaimDialog();
      return;
    }

    if (button.dataset.action === "team-claim-confirm") {
      claimTeamReward();
      return;
    }

    if (button.dataset.action === "process-tax") {
      showTaxProcessDialog();
      return;
    }

    if (button.dataset.action === "tax-process-confirm") {
      processPendingTaxRevenue();
      return;
    }

    if (button.dataset.action === "settle-world-epoch") {
      showWorldSettlementDialog();
      return;
    }

    if (button.dataset.action === "settlement-confirm") {
      triggerWorldSettlement();
      return;
    }

    if (button.dataset.action === "claim-pool-bnb-batch") {
      showWorldPoolBNBBatchDialog();
      return;
    }

    if (button.dataset.action === "pool-bnb-batch-confirm") {
      claimWorldPoolBNBBatch();
      return;
    }

    if (button.dataset.action === "claim-pool-bnb" || button.dataset.action === "claim-pool-token") {
      showWorldPoolClaimDialog(
        Number(button.dataset.poolId),
        BigInt(button.dataset.epoch),
        button.dataset.action === "claim-pool-token" ? "token" : "bnb"
      );
      return;
    }

    if (button.dataset.action === "pool-claim-confirm") {
      claimWorldPoolReward();
      return;
    }

    if (button.dataset.action === "gate") {
      showRewardCapDialog();
      return;
    }

    if (button.dataset.action === "rules") {
      showGameplayGuideDialog();
      return;
    }

    if (["allocation", "lock", "pool-rules"].includes(button.dataset.action)) {
      showReadOnlyNotice(
        "当前开放范围",
        "七阶购买、复投及奖励领取均按链上状态执行，交易由钱包确认；礼池结算需手动触发。"
      );
      return;
    }

    if (button.dataset.action === "activate") {
      showNextLevelPurchaseDialog();
      return;
    }

    if (button.dataset.action === "claim" || button.dataset.pool) {
      showReadOnlyNotice("入口暂未接入", "请前往奖励中心领取直推、矩阵、团队、联创、全球分红、礼池及锁仓奖励。");
    }
  });

  $("#app-dialog")?.addEventListener("click", (event) => {
    if (event.target === $("#app-dialog")) $("#app-dialog").close();
  });
}

async function connectWallet() {
  if (!window.ethereum) {
    notify("未检测到钱包，请安装 MetaMask 或兼容钱包。");
    return;
  }

  try {
    const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
    account = accounts[0] || "";
    provider = new ethers.BrowserProvider(window.ethereum);
    setWalletButton();

    if (account) await refreshChainData();
    else clearWalletData();
  } catch (error) {
    notify(error?.shortMessage || error?.message || "连接钱包失败。");
  }
}

async function refreshChainData() {
  if (!provider || !account) {
    setStatus("请连接钱包后读取链上信息。");
    return;
  }

  const requestId = ++readRequestId;
  const requestedAccount = account;
  const refresh = $("#refresh-chain");
  if (refresh) refresh.disabled = true;
  setStatus("正在读取 BSC 测试网数据…");

  try {
    const network = await provider.getNetwork();
    if (requestId !== readRequestId) return;
    if (network.chainId !== CONFIG.chainId) {
      clearWalletData();
      setStatus("网络不匹配，请在钱包中手动切换到 BSC 测试网。", true);
      return;
    }

    const readNetwork = await readProvider.getNetwork();
    if (readNetwork.chainId !== CONFIG.chainId) throw new Error("读取节点网络不匹配，请检查 RPC 配置。");
    const code = await Promise.all([
      readProvider.getCode(CONFIG.vault),
      readProvider.getCode(CONFIG.manager),
      readProvider.getCode(CONFIG.token)
    ]);
    if (code.some((item) => item === "0x")) {
      throw new Error("Vault、Manager 或 Token 地址没有合约代码，请核对测试网部署地址。");
    }

    const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, readProvider);
    const manager = new ethers.Contract(CONFIG.manager, MANAGER_ABI, readProvider);
    const token = new ethers.Contract(CONFIG.token, TOKEN_ABI, readProvider);

    const block = await readProvider.getBlock("latest");
    if (!block) throw new Error("读取节点未返回最新区块，请刷新重试。");
    const founderDay = BigInt(Math.floor(block.timestamp / 86400));
    const currentEpoch = BigInt(Math.floor((block.timestamp + 8 * 60 * 60) / (12 * 60 * 60)));
    const lastClosedEpoch = currentEpoch > 0n ? currentEpoch - 1n : currentEpoch;

    const [
      player,
      rewards,
      globalTokens,
      teamBNB,
      inviteCode,
      founder,
      founderPrevious,
      reinvest,
      round,
      tokenBalance,
      tokenDecimals,
      tokenSymbol,
      directLv3Plus,
      pools
    ] = await Promise.all([
      vault.playerStatus(account),
      vault.rewardBalances(account),
      vault.globalDividendBalance(account),
      vault.teamRewardBalance(account),
      vault.inviteCode(account),
      vault.founderStatus(account, founderDay),
      founderDay > 0n ? vault.founderStatus(account, founderDay - 1n) : Promise.resolve(null),
      vault.reinvestStatus(account),
      manager.rewardRound(account),
      token.balanceOf(account),
      token.decimals(),
      token.symbol(),
      manager.directLv3PlusCount(account),
      Promise.all(POOLS.map(async (pool) => {
        const [bnb, projectToken] = await Promise.all([
          vault.worldPoolStatus(account, pool.id, lastClosedEpoch),
          vault.worldPoolTokenStatus(account, pool.id, lastClosedEpoch)
        ]);
        return { ...pool, epoch: lastClosedEpoch, bnb, token: projectToken };
      }))
    ]);

    const [roundPaid, roundEquivalent] = round === 0n
      ? [0n, 0n]
      : await Promise.all([
          manager.roundPaidBNB(account, round),
          manager.roundRewardEquivalentBNB(account, round)
        ]);
    let roundCapReached = round === 0n ? false : null;
    if (round !== 0n) {
      try {
        roundCapReached = await manager.isRoundCapReached(requestedAccount, round);
      } catch (error) {
        console.warn("本轮封顶状态读取失败。", error);
      }
    }
    const matrixNodeLevels = await Promise.all([
      player.parent,
      player.leftChild,
      player.rightChild
    ].map(async (address) => {
      if (!address || address.toLowerCase() === ethers.ZeroAddress.toLowerCase()) return 0;
      try {
        return Number(await manager.levelOf(address));
      } catch {
        return null;
      }
    }));

    let settlement = { readable: false };
    let treasury = { readable: false };
    try {
      const [prizeAddress, rewardsAddress] = await Promise.all([vault.prizePool(), vault.rewardDistributor()]);
      const prize = new ethers.Contract(prizeAddress, SETTLEMENT_POOL_ABI, readProvider);
      const rewardsContract = new ethers.Contract(rewardsAddress, SETTLEMENT_REWARDS_ABI, readProvider);
      const [nextBNBEpoch, nextTokenEpoch, nextFounderDay] = await Promise.all([
        prize.nextEpochToSettle(), prize.nextTokenEpochToSettle(), rewardsContract.nextFounderDayToSettle()
      ]);
      settlement = {
        readable: true, currentEpoch, currentFounderDay: founderDay,
        nextBNBEpoch, nextTokenEpoch, nextFounderDay,
        cursorsAligned: nextBNBEpoch === nextTokenEpoch
      };
    } catch (error) {
      console.warn("结算游标读取失败，推进按钮将保持禁用。", error);
    }
    try {
      const [prizeAddress, rewardsAddress, pendingTax] = await Promise.all([
        vault.prizePool(), vault.rewardDistributor(), vault.totalPendingTax()
      ]);
      const prize = new ethers.Contract(prizeAddress, SETTLEMENT_POOL_ABI, readProvider);
      const rewardsContract = new ethers.Contract(rewardsAddress, SETTLEMENT_REWARDS_ABI, readProvider);
      let taxScan = {
        batch: null,
        scanLimited: false,
        nextEpoch: chainData?.treasury?.scanNextEpoch ?? 0n
      };
      let taxScanError = false;
      if (pendingTax > 0n) {
        try {
          taxScan = await findProcessableTaxBatch(
            vault, prize, rewardsContract, currentEpoch, founderDay, taxScan.nextEpoch
          );
        } catch (error) {
          taxScanError = true;
          console.warn("税收批次扫描失败。", error);
        }
      }
      treasury = {
        readable: true, pendingTax,
        processableTaxBatch: taxScan.batch, scanLimited: taxScan.scanLimited,
        scanNextEpoch: taxScan.nextEpoch, taxScanError
      };
    } catch (error) {
      treasury.error = true;
      console.warn("税收分配余额读取失败。", error);
    }

    if (requestId !== readRequestId || requestedAccount !== account) return;

    chainData = {
      blockNumber: block.number,
      founderDay,
      founderPrevious,
      settlement,
      treasury,
      player,
      matrixNodes: {
        parentLevel: matrixNodeLevels[0],
        leftLevel: matrixNodeLevels[1],
        rightLevel: matrixNodeLevels[2]
      },
      rewards,
      globalTokens,
      teamBNB,
      inviteCode,
      founder,
      reinvest,
      roundPaid,
      roundEquivalent,
      roundCapReached,
      tokenDecimals,
      tokenSymbol,
      directLv3Plus,
      pools
    };

    renderChainData();
    setStatus(`已连接 ${shortAddress(account)} · BSC 测试网 · 区块 ${block.number}`);
  } catch (error) {
    if (requestId === readRequestId) {
      console.error(error);
      clearWalletData();
      setStatus(error?.shortMessage || error?.message || "读取失败，请刷新重试。", true);
    }
  } finally {
    if (requestId === readRequestId && refresh) refresh.disabled = !account;
  }
}

function resetForDisconnectedWallet() {
  readRequestId++;
  account = "";
  chainData = null;
  setWalletButton();
  clearWalletData();
  setStatus("钱包未连接");
}

function onAccountsChanged(accounts) {
  account = accounts[0] || "";
  if (!account) {
    resetForDisconnectedWallet();
    return;
  }
  provider = new ethers.BrowserProvider(window.ethereum);
  setWalletButton();
  refreshChainData();
}

function initialize() {
  bindUI();
  updatePoolCountdown();
  window.setInterval(updatePoolCountdown, 1000);

  if (window.ethereum) {
    provider = new ethers.BrowserProvider(window.ethereum);
    window.ethereum.on?.("accountsChanged", onAccountsChanged);
    window.ethereum.on?.("chainChanged", () => window.location.reload());

    window.ethereum.request({ method: "eth_accounts" })
      .then((accounts) => {
        if (accounts?.length) {
          account = accounts[0];
          setWalletButton();
          refreshChainData();
        }
      })
      .catch(() => {});
  }

  window.addEventListener("hashchange", () => {
    navigate(window.location.hash.slice(1), false);
  });
  navigate(window.location.hash.slice(1) || "overview", false);
}

initialize();
