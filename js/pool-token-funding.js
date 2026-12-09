import { ethers } from "https://cdn.jsdelivr.net/npm/ethers@6.13.4/+esm";
import {
  FUNDING_CHAIN_ID, FUNDING_VAULT, FUNDING_POOL, FUNDING_TOKEN,
  TOKEN_IMPLEMENTATION, IMPLEMENTATION_SLOT, parseFundingAmount, poolEpoch,
  validateFundingContext
} from "./pool-funding-core.mjs?v=20261210-pool-token-funding-v1";

const TOKEN_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function allowance(address,address) view returns (uint256)",
  "function approve(address,uint256) returns (bool)",
  "function decimals() view returns (uint8)",
  "function pools(address) view returns (bool)",
  "event Transfer(address indexed from,address indexed to,uint256 value)"
];
const VAULT_ABI = [
  "function businessReady() view returns (bool)",
  "function projectToken() view returns (address)",
  "function prizePool() view returns (address)"
];
const POOL_ABI = [
  "function vault() view returns (address)",
  "function projectToken() view returns (address)",
  "function nextTokenEpochToSettle() view returns (uint256)",
  "function tokenEpochPrepared(uint256) view returns (bool)",
  "function fundTokenForEpoch(uint256,uint256)",
  "event WorldPoolTokenFunded(uint256 indexed epoch,address indexed funder,uint256 amount,uint256 lv5Amount,uint256 lv6Amount,uint256 lv7Amount)"
];

const labels = {
  open: ["增加三羊奖池（代币）", "Add Tokens to Gift Pools"],
  title: ["增加三羊奖池（代币）", "Add Tokens to Gift Pools"],
  intro: ["注入项目代币，按 50% / 30% / 20% 分入三个子池。", "Fund the three pools with project tokens, split 50% / 30% / 20%."],
  amount: ["注入数量", "Amount"],
  token: ["项目代币", "Project token"],
  presets: ["快捷选择", "Quick select"],
  preset1: ["1万", "10K"], preset2: ["10万", "100K"], preset3: ["100万", "1M"],
  preset4: ["500万", "5M"], preset5: ["1000万", "10M"],
  pool5: ["丰礼池", "LV5"], pool6: ["盛礼池", "LV6"], pool7: ["尊礼池", "LV7"],
  notice: [
    "代币从你的钱包转入礼池，不能撤回。提交时选择当前周期；跨周期确认可能进入上一周期或交易失败。授权及注入可能需要两次钱包确认，Gas 另计。",
    "Tokens are transferred from your wallet to the pool and cannot be withdrawn. The current period is selected when submitted; a boundary crossing may credit the prior period or revert. Approval and funding may require two wallet confirmations. Gas applies."
  ],
  ready: ["请输入数量并检查后继续。", "Enter and review an amount to continue."],
  cancel: ["取消", "Cancel"], confirm: ["继续并打开钱包", "Continue in Wallet"],
  transaction: ["查看链上交易", "View Transaction"],
  invalid_amount: ["请输入大于零的有效数量，不支持科学计数法。", "Enter a positive amount without scientific notation."],
  invalid_precision: ["代币数量最多支持 18 位小数。", "The amount supports at most 18 decimal places."],
  no_wallet: ["未检测到钱包，请先安装或连接钱包。", "No wallet detected. Install or connect a wallet first."],
  wrong_network: ["请在钱包中切换到 BSC 主网。", "Switch your wallet to BSC Mainnet."],
  account_changed: ["钱包账户或网络已变化，请重新确认。", "Wallet account or network changed. Please retry."],
  contract_mismatch: ["奖池、金库或代币地址不匹配，已停止。", "Pool, vault, or token address mismatch. Stopped."],
  implementation_mismatch: ["链上合约代码与已核验版本不一致，已停止。", "On-chain contract code differs from the verified version. Stopped."],
  decimals_mismatch: ["代币精度与已核验配置不一致，已停止。", "Token decimals differ from the verified configuration. Stopped."],
  tax_risk: ["钱包或奖池被标记为交易池，转账可能扣税，已停止。", "The wallet or prize pool is marked as a trading pool. Funding is blocked."],
  not_ready: ["业务合约尚未初始化，已停止。", "The business contracts are not initialized. Stopped."],
  insufficient_balance: ["项目代币余额不足。", "Insufficient project token balance."],
  approval_not_indexed: ["钱包节点尚未读到已确认的授权区块，请稍后重试。", "The wallet node has not indexed the confirmed approval block. Try again shortly."],
  epoch_closed: ["当前礼池周期不可注入，请稍后重试。", "The current pool period cannot be funded. Try again later."],
  storage_unavailable: ["无法保存待确认交易状态，请允许浏览器存储后重试。", "Transaction tracking storage is unavailable. Enable browser storage first."],
  pending_unknown: ["前一笔交易仍未确认，请先核对链上状态，不要重复提交。", "A previous transaction is still pending. Check its status before retrying."],
  pending_review: ["检测到前一笔交易已结束。请核对交易记录，再点击继续。", "A previous transaction has completed. Review it before continuing."],
  checking: ["正在核对钱包、合约、余额和转账条件…", "Checking wallet, contracts, balance, and transfer conditions..."],
  approval_wallet: ["请在钱包确认精确数量的代币授权。", "Confirm exact token approval in your wallet."],
  approval_pending: ["授权交易已提交，等待链上确认；请勿重复操作。", "Approval submitted. Waiting for confirmation; do not retry."],
  funding_check: ["授权已就绪，正在重新核对条件并模拟注入…", "Approval is ready. Rechecking conditions and simulating funding..."],
  funding_wallet: ["请在钱包确认奖池注入交易。", "Confirm the pool funding transaction in your wallet."],
  funding_pending: ["注入交易已提交，等待链上确认；请勿重复操作。", "Funding submitted. Waiting for confirmation; do not retry."],
  success: ["注入交易已确认，并核对了转账和入账事件。", "Funding confirmed; transfer and pool accounting events verified."],
  event_mismatch: ["交易已确认，但转账或入账事件异常，请立即核对奖池账目，不要重复提交。", "Transaction confirmed, but events do not match. Inspect pool accounting before any retry."],
  uncertain: ["交易状态不明，请先检查交易哈希和钱包记录，不要重复提交。", "Transaction status is uncertain. Check the hash and wallet history before retrying."],
  rejected: ["你已在钱包中取消操作。", "You cancelled the wallet request."],
  failed: ["操作失败，请核对网络、授权和钱包余额后重试。", "Operation failed. Check the network, approval, and wallet balance."],
  placeholder: ["请输入代币数量", "Enter token amount"]
};

const FUNDING_BUTTON_ADDRESS = "0x0626d0dd2c09ad7c18813debe40ac804276c0248";
const openButton = document.getElementById("pool-fund-open");
const dialog = document.getElementById("pool-funding-dialog");
const input = document.getElementById("pool-fund-amount");
const errorNode = document.getElementById("pool-fund-error");
const statusNode = document.getElementById("pool-fund-status");
const transactionLink = document.getElementById("pool-fund-transaction");
const confirmButton = document.getElementById("pool-fund-confirm");
const closeButtons = [document.getElementById("pool-fund-close"), document.getElementById("pool-fund-cancel")];
const presets = [...document.querySelectorAll("[data-fund-preset]")];
let busy = false;
let uncertain = false;
let statusKey = "ready";
let walletChangeVersion = 0;

function updateButtonVisibility(accounts) {
  const account = Array.isArray(accounts) ? accounts[0] : null;
  openButton.hidden = typeof account !== "string" || account.toLowerCase() !== FUNDING_BUTTON_ADDRESS;
  if (openButton.hidden && dialog.open && !busy) dialog.close();
}

function initializeButtonVisibility() {
  const wallet = window.ethereum;
  if (!wallet) return;
  wallet.on?.("accountsChanged", (accounts) => {
    walletChangeVersion++;
    updateButtonVisibility(accounts);
  });
  wallet.on?.("disconnect", () => {
    walletChangeVersion++;
    updateButtonVisibility([]);
  });
  const version = walletChangeVersion;
  Promise.resolve().then(() => wallet.request({ method: "eth_accounts" }))
    .then((accounts) => {
      if (version === walletChangeVersion) updateButtonVisibility(accounts);
    })
    .catch(() => {
      if (version === walletChangeVersion) updateButtonVisibility([]);
    });
}

function text(key) {
  return labels[key]?.[document.documentElement.lang === "en" ? 1 : 0] || key;
}

function renderLanguage() {
  document.querySelectorAll("[data-funding-text]").forEach((node) => {
    node.textContent = text(node.dataset.fundingText);
  });
  input.placeholder = text("placeholder");
  document.getElementById("pool-fund-close").setAttribute("aria-label", text("cancel"));
  statusNode.textContent = text(statusKey);
  validateInput(false);
}

function status(key, hash = "") {
  statusKey = key;
  statusNode.textContent = text(key);
  if (hash && /^0x[0-9a-f]{64}$/i.test(hash)) {
    transactionLink.href = `https://bscscan.com/tx/${hash}`;
    transactionLink.hidden = false;
  }
}

function validateInput(showError = true) {
  try {
    const amount = parseFundingAmount(input.value, 18);
    errorNode.textContent = "";
    confirmButton.disabled = busy || uncertain;
    return amount;
  } catch (error) {
    errorNode.textContent = showError && input.value ? text(error.message) : "";
    confirmButton.disabled = true;
    return null;
  }
}

function setBusy(value) {
  busy = value;
  input.disabled = value;
  presets.forEach((button) => { button.disabled = value; });
  closeButtons.forEach((button) => { button.disabled = value; });
  validateInput(false);
  if (!value && openButton.hidden && dialog.open) dialog.close();
}

function pendingKey(address) {
  return `world-gift-pool-funding-56-${address.toLowerCase()}`;
}

function ensureStorage() {
  try {
    const key = "world-gift-pool-funding-storage-check";
    localStorage.setItem(key, "1");
    localStorage.removeItem(key);
  } catch {
    throw new Error("storage_unavailable");
  }
}

async function assertWallet(address) {
  const [chain, accounts] = await Promise.all([
    window.ethereum.request({ method: "eth_chainId" }),
    window.ethereum.request({ method: "eth_accounts" })
  ]);
  if (BigInt(chain) !== FUNDING_CHAIN_ID) throw new Error("wrong_network");
  if (!accounts?.[0] || accounts[0].toLowerCase() !== address.toLowerCase()) {
    throw new Error("account_changed");
  }
}

async function checkPending(provider, address) {
  const saved = localStorage.getItem(pendingKey(address));
  if (!saved) return;
  const previous = JSON.parse(saved);
  if (!/^0x[0-9a-f]{64}$/i.test(previous.hash || "")) throw new Error("pending_unknown");
  status("pending_unknown", previous.hash);
  const receipt = await provider.getTransactionReceipt(previous.hash);
  if (!receipt) throw new Error("pending_unknown");
  localStorage.removeItem(pendingKey(address));
  throw new Error("pending_review");
}

async function readContext(provider, address, minimumBlock = 0) {
  const latest = await provider.send("eth_getBlockByNumber", ["latest", false]);
  if (!latest?.number || !latest?.timestamp) throw new Error("failed");
  const block = { number: Number(BigInt(latest.number)), timestamp: Number(BigInt(latest.timestamp)) };
  if (block.number < minimumBlock) throw new Error("approval_not_indexed");
  const opts = { blockTag: block.number };
  const vault = new ethers.Contract(FUNDING_VAULT, VAULT_ABI, provider);
  const pool = new ethers.Contract(FUNDING_POOL, POOL_ABI, provider);
  const token = new ethers.Contract(FUNDING_TOKEN, TOKEN_ABI, provider);
  const [ready, vaultToken, vaultPool, poolToken, poolVault, tokenCode, tokenCodeImpl, poolStorage,
    decimals, senderIsDexPool, prizeIsDexPool, balance, allowance] = await Promise.all([
    vault.businessReady(opts), vault.projectToken(opts), vault.prizePool(opts),
    pool.projectToken(opts), pool.vault(opts), provider.getCode(FUNDING_TOKEN, block.number),
    provider.getCode(TOKEN_IMPLEMENTATION, block.number), provider.getStorage(FUNDING_POOL, IMPLEMENTATION_SLOT, block.number),
    token.decimals(opts), token.pools(address, opts), token.pools(FUNDING_POOL, opts),
    token.balanceOf(address, opts), token.allowance(address, FUNDING_POOL, opts)
  ]);
  if (!ready) throw new Error("not_ready");
  const poolImplementation = `0x${poolStorage.slice(-40)}`;
  const implementationCode = await provider.getCode(poolImplementation, block.number);
  validateFundingContext({
    chainId: (await provider.getNetwork()).chainId, vaultToken, vaultPool, poolToken, poolVault,
    tokenCode, tokenImplementationHash: ethers.keccak256(tokenCodeImpl), poolImplementation,
    poolImplementationHash: ethers.keccak256(implementationCode), tokenDecimals: decimals,
    senderIsDexPool, prizeIsDexPool
  });
  return { block, balance, allowance };
}

async function waitForReceipt(provider, tx, address, stage) {
  try {
    localStorage.setItem(pendingKey(address), JSON.stringify({ hash: tx.hash, stage }));
  } catch {
    uncertain = true;
    status("uncertain", tx.hash);
    throw new Error("uncertain");
  }
  status(stage === "approval" ? "approval_pending" : "funding_pending", tx.hash);
  let timer;
  try {
    const receipt = await Promise.race([
      tx.wait(1),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("uncertain")), 180000); })
    ]);
    if (!receipt || receipt.status !== 1) throw new Error("uncertain");
    localStorage.removeItem(pendingKey(address));
    return receipt;
  } catch {
    uncertain = true;
    throw new Error("uncertain");
  } finally {
    clearTimeout(timer);
  }
}

function verifyFundingReceipt(receipt, address, amount, epoch) {
  const tokenEvents = new ethers.Interface(TOKEN_ABI);
  const poolEvents = new ethers.Interface(POOL_ABI);
  let transferred = 0n;
  let matchingFundingEvents = 0;
  for (const log of receipt.logs) {
    try {
      if (log.address.toLowerCase() === FUNDING_TOKEN) {
        const event = tokenEvents.parseLog(log);
        if (event?.name === "Transfer" && event.args.from.toLowerCase() === address.toLowerCase() &&
            event.args.to.toLowerCase() === FUNDING_POOL) transferred += event.args.value;
      } else if (log.address.toLowerCase() === FUNDING_POOL) {
        const event = poolEvents.parseLog(log);
        if (event?.name === "WorldPoolTokenFunded" && event.args.epoch === epoch &&
            event.args.funder.toLowerCase() === address.toLowerCase() && event.args.amount === amount) {
          matchingFundingEvents++;
        }
      }
    } catch {}
  }
  if (transferred !== amount || matchingFundingEvents !== 1) throw new Error("event_mismatch");
}

async function confirmFunding() {
  if (busy || uncertain) return;
  const amount = validateInput();
  if (amount === null) return;
  setBusy(true);
  transactionLink.hidden = true;
  status("checking");
  let submitted = false;
  try {
    if (!window.ethereum) throw new Error("no_wallet");
    ensureStorage();
    const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
    if (!accounts?.[0]) throw new Error("no_wallet");
    const address = accounts[0];
    await assertWallet(address);
    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner(address);
    if ((await signer.getAddress()).toLowerCase() !== address.toLowerCase()) throw new Error("account_changed");
    await checkPending(provider, address);
    let context = await readContext(provider, address);
    if (context.balance < amount) throw new Error("insufficient_balance");
    const token = new ethers.Contract(FUNDING_TOKEN, TOKEN_ABI, signer);
    let approvalBlock = 0;
    if (context.allowance < amount) {
      await assertWallet(address);
      status("approval_wallet");
      submitted = true;
      const approval = await token.approve(FUNDING_POOL, amount);
      const approvalReceipt = await waitForReceipt(provider, approval, address, "approval");
      approvalBlock = approvalReceipt.blockNumber;
      submitted = false;
    }
    status("funding_check");
    await assertWallet(address);
    context = await readContext(provider, address, approvalBlock);
    if (context.balance < amount) throw new Error("insufficient_balance");
    if (context.allowance < amount) throw new Error("failed");
    const pool = new ethers.Contract(FUNDING_POOL, POOL_ABI, signer);
    const epoch = poolEpoch(context.block.timestamp);
    const [nextEpoch, prepared] = await Promise.all([
      pool.nextTokenEpochToSettle(), pool.tokenEpochPrepared(epoch)
    ]);
    if (epoch < nextEpoch || prepared) throw new Error("epoch_closed");
    await pool.fundTokenForEpoch.staticCall(epoch, amount);
    await assertWallet(address);
    status("funding_wallet");
    submitted = true;
    const tx = await pool.fundTokenForEpoch(epoch, amount);
    const receipt = await waitForReceipt(provider, tx, address, "funding");
    submitted = false;
    verifyFundingReceipt(receipt, address, amount, epoch);
    status("success", tx.hash);
  } catch (error) {
    const rejected = error?.code === 4001 || error?.code === "ACTION_REJECTED";
    const key = rejected ? "rejected" : labels[error?.message] ? error.message : submitted ? "uncertain" : "failed";
    if (key === "uncertain" || key === "event_mismatch") uncertain = true;
    status(key);
  } finally {
    setBusy(false);
  }
}

openButton.addEventListener("click", () => {
  if (openButton.hidden || dialog.open) return;
  input.value = "";
  errorNode.textContent = "";
  transactionLink.hidden = true;
  presets.forEach((button) => button.setAttribute("aria-pressed", "false"));
  status(uncertain ? "uncertain" : "ready");
  validateInput(false);
  dialog.showModal();
});
closeButtons.forEach((button) => button.addEventListener("click", () => { if (!busy) dialog.close(); }));
dialog.addEventListener("cancel", (event) => { if (busy) event.preventDefault(); });
input.addEventListener("input", () => {
  presets.forEach((button) => button.setAttribute("aria-pressed", button.dataset.fundPreset === input.value ? "true" : "false"));
  validateInput();
});
presets.forEach((button) => button.addEventListener("click", () => {
  input.value = button.dataset.fundPreset;
  presets.forEach((item) => item.setAttribute("aria-pressed", item === button ? "true" : "false"));
  validateInput();
}));
confirmButton.addEventListener("click", confirmFunding);
new MutationObserver(renderLanguage).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
renderLanguage();
initializeButtonVisibility();
