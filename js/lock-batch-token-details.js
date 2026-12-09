import { ethers } from "https://cdn.jsdelivr.net/npm/ethers@6.13.4/+esm";

const RPC_URL = "https://rpc.ankr.com/bsc_testnet_chapel/79933c434b129746bce3bab41e14839cdf840acbf4c1db40b2a3db882cc243c7";
const VAULT_ADDRESS = "0x0f59CC43CD74eA4D4B83aF276D1B64f7290d7cd4";
const VAULT_ABI = [
  "function buybackOrderStatus(uint256 orderId) view returns (address user,uint16 status,uint256 bnbAmount,uint256 tokenAmount,uint256 boughtAt,uint256 claimedAmount,uint256 claimableAmount)"
];
const TOKEN_ABI = [
  "function decimals() view returns (uint8)",
  "function symbol() view returns (string)"
];

const provider = new ethers.JsonRpcProvider(RPC_URL, 97);
const vault = new ethers.Contract(VAULT_ADDRESS, VAULT_ABI, provider);
const statusCache = new WeakMap();
let tokenDecimals = 18;
let tokenSymbol = "新测试";
let refreshTimer;

function formatToken(amount) {
  const scale = 10n ** BigInt(tokenDecimals);
  const roundedHundredths = (amount * 100n + scale / 2n) / scale;
  const integerPart = (roundedHundredths / 100n).toLocaleString("zh-CN");
  const fractionPart = String(roundedHundredths % 100n).padStart(2, "0");
  return `${integerPart}.${fractionPart} ${tokenSymbol}`;
}

function labels() {
  const isEnglish = document.documentElement.lang.toLowerCase().startsWith("en");
  return isEnglish
    ? {
        bought: "Bought",
        claimed: "Claimed",
        claimable: "Currently claimable",
        waiting: "Buyback pending · tokens not purchased yet",
        failed: "Could not read token details"
      }
    : {
        bought: "已回购",
        claimed: "已领取",
        claimable: "当前可领取",
        waiting: "等待回购 · 尚未买入代币",
        failed: "代币明细读取失败"
      };
}

function makeDetail(className, text) {
  const element = document.createElement("span");
  element.className = className;
  element.textContent = text;
  return element;
}

function getOrderId(row) {
  const title = row.querySelector(".record-title")?.textContent || "";
  const match = title.match(/#\s*(\d+)/);
  return match ? BigInt(match[1]) : null;
}

async function updateRow(row) {
  const orderId = getOrderId(row);
  if (orderId === null) return;

  const info = row.querySelector(".lock-batch-info");
  const amount = row.querySelector(".record-amount");
  if (!info || !amount) return;

  const t = labels();
  let status;
  try {
    status = await vault.buybackOrderStatus(orderId);
  } catch {
    status = null;
  }

  const fingerprint = status
    ? [
        status.status,
        status.tokenAmount,
        status.claimedAmount,
        status.claimableAmount,
        document.documentElement.lang
      ].join(":")
    : `error:${document.documentElement.lang}`;

  if (statusCache.get(row) === fingerprint) return;
  statusCache.set(row, fingerprint);

  info.querySelector(".lock-batch-token-details")?.remove();

  const details = document.createElement("div");
  details.className = "lock-batch-token-details";

  if (!status) {
    details.append(makeDetail("", t.failed));
  } else if (Number(status.status) !== 2) {
    details.append(
      makeDetail("lock-batch-pending-note", t.waiting),
      makeDetail("", `${t.claimed} ${formatToken(status.claimedAmount)}`)
    );
  } else {
    details.append(
      makeDetail("", `${t.bought} ${formatToken(status.tokenAmount)}`),
      makeDetail("", `${t.claimed} ${formatToken(status.claimedAmount)}`)
    );
  }
  info.append(details);

  const claimButton = amount.querySelector('[data-action="claim-lock-order"]');
  const countdown = amount.querySelector(".lock-vesting-countdown, small:not(.lock-claimable-label)");
  const oldValue = amount.querySelector(".lock-claimable-value")?.textContent
    || amount.firstChild?.textContent
    || "0";

  amount.replaceChildren();

  const label = document.createElement("small");
  label.className = "lock-claimable-label";
  label.textContent = t.claimable;

  const value = document.createElement("strong");
  value.className = "lock-claimable-value";
  value.textContent = status ? formatToken(status.claimableAmount) : oldValue;

  amount.append(label, value);
  if (countdown) amount.append(countdown);
  if (claimButton) amount.append(claimButton);
}

async function refreshVisibleRows() {
  const list = document.querySelector("#lock-batch-list");
  if (!list) return;
  const rows = [...list.querySelectorAll(".lock-batch-row")];
  await Promise.all(rows.map(updateRow));
}

function scheduleRefresh() {
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => void refreshVisibleRows(), 80);
}

async function initialize() {
  try {
    const tokenAddress = "0x5a4c7b90af897350eb8ddce5a6f75c0a23a97777";
    const token = new ethers.Contract(tokenAddress, TOKEN_ABI, provider);
    [tokenDecimals, tokenSymbol] = await Promise.all([
      token.decimals(),
      token.symbol()
    ]);
  } catch {
    tokenDecimals = 18;
    tokenSymbol = "测试币";
  }

  const observer = new MutationObserver(scheduleRefresh);
  observer.observe(document.body, { childList: true, subtree: true });
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["lang"]
  });

  await refreshVisibleRows();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => void initialize(), { once: true });
} else {
  void initialize();
}
