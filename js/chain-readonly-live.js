import { ethers } from "https://cdn.jsdelivr.net/npm/ethers@6.13.4/+esm";
import { displayMatrixPosition, readMatrixPositionOrdering } from "./matrix-position.mjs";
import { FOUNDER_BENEFIT_ABI, FOUNDER_FUND_TOKEN_ABI, readFounderBenefit, readFounderFunding, parseFounderFundingAmount, verifyFounderFundingReceipt, verifyFounderFundingTransaction } from "./founder-benefit-core.mjs?v=20261214-founder-funding-v2";

const CONFIG = {
  chainId: 56n,
  readRpc: "https://bsc-dataseed.bnbchain.org",
  mainnetContractsConfigured: true,
  orderPurchasesPaused: false,
  vault: "0xb5BaC0346fABF2ceeDA3317fD302b240C1Af126F",
  firstWorldEpoch: 41601n,
  manager: "0x228704781F348A9F0b500c84bBD834c66d37d023",
  token: "0x4cc3ce00cfe15e160258008f09f42a647c317777",
  founderTokenPool: "0x8c663Da4e9944Fd7DF072859B381cC56b8Ce8D07"
};

const VAULT_ABI = [
  "function playerStatus(address) view returns (uint16 level,uint16 nextLevel,uint256 nextPrice,address referrer,uint256 positionId,uint256 parentPositionId,address parent,address leftChild,address rightChild)",
  "function rewardBalances(address) view returns (uint256 directClaimable,uint256 matrixClaimable)",
  "function claimDirectAndMatrixRewards() returns (uint256 amount)",
  "function claimTeamRewards() returns (uint256 amount)",
  "function settleWorldEpochs(uint256 maxEpochs) returns (uint256 processed)",
  "function settleGlobalDividendOrders(uint256 maxUserEntries) returns (uint256 processed)",
  "function buybackExecutor() view returns (address)",
  "function prizePool() view returns (address)",
  "function rewardDistributor() view returns (address)",
  "function totalPendingTax() view returns (uint256)",
  "function pendingTaxByFounderDay(uint256,uint256) view returns (uint256)",
  "function processTaxRevenue(uint256 epoch,uint256 founderDay) returns (uint256 amount)",
  "function MAX_TAX_REVENUE_BATCH_SIZE() view returns (uint256)",
  "function processTaxRevenueBatch(uint256[] epochs,uint256[] founderDays) returns (uint256 processedCount,uint256 failedCount,uint256 totalAmount,bytes4[] failureSelectors)",
  "event TaxRevenueBatchProcessed(uint256 processedCount,uint256 failedCount,uint256 totalAmount)",
  "event TaxRevenueBatchProcessed(uint256 processedCount,uint256 failedCount,uint256 totalAmount,uint256 remainingPending)",
  "function claimWorldPrize(uint256 poolId,uint256 epoch) returns (uint256 amount)",
  "function claimWorldPrizeToken(uint256 poolId,uint256 epoch) returns (uint256 amount)",
  "function pendingWorldPrizeToken(address,uint256,uint256) view returns (uint256)",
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
  "function rewardSettlementCaughtUp() view returns (bool)",
  "function worldPoolStatus(address,uint256,uint256) view returns (uint256 unallocated,uint256 outstanding,uint256 eligibleCount,bool settled,uint256 released,uint256 perUser,uint256 userClaimable)",
  "function worldPoolTokenStatus(address,uint256,uint256) view returns (uint256 unallocated,uint256 outstanding,uint256 totalLiabilities,bool settled,uint256 eligibleCount,uint256 available,uint256 released,uint256 perUser,uint256 allocated,uint256 carryForward,uint256 userClaimable)"
];

const SETTLEMENT_POOL_ABI = [
  "function nextEpochToSettle() view returns (uint256)",
  "function nextTokenEpochToSettle() view returns (uint256)"
];
const SETTLEMENT_REWARDS_ABI = [
  "function nextFounderDayToSettle() view returns (uint256)",
  "function globalDividendQueueCaughtUpThrough(uint256 boundaryTimestamp) view returns (bool)"
];
const FOUNDER_ELIGIBILITY_ABI = [
  "function founderEligibleAtDay(address user,uint256 day) view returns (bool)"
];
const TAX_PROCESS_ERRORS = new ethers.Interface([
  "error InvalidTaxEpoch()", "error InvalidFounderFunding()", "error InvalidMarketingFunding()",
  "error FundingEpochClosed()", "error InvalidEligibility()", "error InvalidAmount()",
  "error InvalidAddress()", "error InvalidContract()", "error InvalidPool()",
  "error DuplicateFunding()", "error InvalidOutput()", "error BuybackCooldown()",
  "error BuybackBelowMinimum()", "error TriggerFeeTankInsufficient()", "error SlippageFloorNotMet()",
  "error Unauthorized()", "error ReentrancyGuardReentrantCall()"
]);
const BUYBACK_ABI = [
  "function pendingSwapRetryJobs() view returns (uint256)",
  "function pendingUserBuybackBNB() view returns (uint256)",
  "function USER_BUYBACK_TRIGGER_THRESHOLD() view returns (uint256)",
  "function USER_BUYBACK_PUBLIC_FALLBACK_DELAY() view returns (uint256)",
  "function nextUserBuybackIndex() view returns (uint256)",
  "function userBuybackQueue(uint256) view returns (uint256)",
  "function userBuybackFundedAt(uint256) view returns (uint256)",
  "function immediateUserBuybackTriggerPending() view returns (bool)",
  "function fallbackUserBuybackTriggerPending() view returns (bool)",
  "function triggerFeeTankInitialized() view returns (bool)",
  "function triggerFeeTankRefillMode() view returns (bool)",
  "function triggerFeeTankBalance() view returns (uint256)",
  "function TRIGGER_FEE_TANK_TARGET() view returns (uint256)"
];

const MANAGER_ABI = [
  "function buybackExecutor() view returns (address)",
  "function userOrderPage(address user,uint256 offset,uint256 limit) view returns (uint256 total,uint256[] orderIds)",
  "function rewardRound(address) view returns (uint256)",
  "function lifetimePaidBNB(address) view returns (uint256)",
  "function freeGrants(address) view returns (uint256 capacityBasis,uint256 startOrderId,uint256 grantedAt)",
  "function lifetimeRewardEquivalentBNB(address) view returns (uint256)",
  "function lifetimeRewardCapacity(address) view returns (uint256)",
  "function remainingRewardCapacity(address) view returns (uint256)",
  "function directLv3PlusCount(address) view returns (uint256)",
  "function userByInviteCode(uint32) view returns (address)",
  "function levelOf(address) view returns (uint8)",
  "function userAtPosition(uint256) view returns (address)",
  "function matrixPositionOrdering() view returns (uint8)"
];

const BUSINESS_ERROR_INTERFACE = new ethers.Interface([
  "error MatrixAllowanceNotExhausted()",
  "error IncorrectPayment()",
  "error ReinvestRequiresMaxLevel()",
  "error MaxLevelReached()",
  "error InvalidLevel()",
  "error InvalidReferrer()",
  "error ReferrerAlreadyBound()"
]);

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
const TITLES_EN = {
  overview: "Overview",
  levels: "Seven Levels",
  matrix: "Global Matrix",
  rewards: "Rewards",
  pools: "Gift Pools",
  invite: "Invitations"
};
const LANGUAGE_STORAGE_KEY = "worldgift-language";
const NAV_TRANSLATIONS = {
  "nav.overview": { zh: "礼遇总览", en: "Overview" },
  "nav.levels": { zh: "七阶开礼", en: "Seven Levels" },
  "nav.matrix": { zh: "全球公排", en: "Global Matrix" },
  "nav.rewards": { zh: "奖励中心", en: "Rewards" },
  "nav.pools": { zh: "三羊礼池", en: "Gift Pools" },
  "nav.invite": { zh: "我的邀请", en: "Invitations" },
  "mobile.overview": { zh: "总览", en: "Home" },
  "mobile.levels": { zh: "开礼", en: "Levels" },
  "mobile.matrix": { zh: "公排", en: "Matrix" },
  "mobile.pools": { zh: "礼池", en: "Pools" },
  "mobile.rewards": { zh: "奖励", en: "Rewards" },
  "mobile.invite": { zh: "邀请", en: "Invite" },
  "page.levels.title": { zh: "七阶开礼", en: "Seven Levels" },
  "page.levels.description": { zh: "从 LV1 开始逐级开通。升级不改变真实公排位置。", en: "Activate sequentially from LV1. Upgrades do not change your matrix position." },
  "page.matrix.title": { zh: "全球公排", en: "Global Matrix" },
  "page.matrix.description": { zh: "公排看位置，邀请看关系。两条路径，分别按资格计奖。", en: "Matrix rewards follow position; referral rewards follow relationships. Each has separate eligibility rules." },
  "page.rewards.title": { zh: "奖励中心", en: "Rewards" },
  "page.rewards.description": { zh: "BNB、代币与锁仓分开看，每一份礼遇都有记录。", en: "View BNB, tokens, and vesting separately, with a record for every reward." },
  "page.pools.title": { zh: "三羊礼池", en: "Gift Pools" },
  "page.pools.description": { zh: "等级打开参与入口，有效权重决定当期份额。", en: "Your level unlocks pool access; eligible weight determines your share for each period." },
  "page.invite.title": { zh: "我的邀请", en: "My Invitations" },
  "page.invite.description": { zh: "推荐双奖，连接有礼。不考核奖励接收人自身等级。", en: "Earn direct and team rewards through referrals. Recipients are not required to meet a personal level threshold." },
  "invite.relationship": { zh: "邀请关系 · 链上数据", en: "Referral Network · On-chain Data" },
  "invite.community.title": { zh: "把伙伴连接起来。", en: "Bring Your Community Together." },
  "invite.community.rule": { zh: "直推 20% + 第 2–8 层团队合计 10%，按各自条件计奖。", en: "20% for direct referrals + 10% across levels 2–8, subject to eligibility rules." },
  "invite.action.copy": { zh: "复制", en: "Copy" },
  "invite.link.note": { zh: "分享邀请链接；新用户开通 LV1 时自动填入邀请码，可自行修改。", en: "Share your link. The referral code is prefilled when a new user activates LV1 and can be changed." },
  "invite.stats.direct": { zh: "直推 LV3+", en: "Direct Referrals at LV3+" },
  "invite.stats.unlockCount": { zh: "团队奖解锁人数", en: "Team Reward Unlock Count" },
  "invite.stats.founder": { zh: "联创资格", en: "Founder Eligibility" },
  "invite.stats.teamClaimable": { zh: "团队 BNB 可领取", en: "Claimable Team BNB" },
  "invite.stats.liveBalance": { zh: "链上实时余额", en: "Live On-chain Balance" },
  "invite.unlocks.title": { zh: "团队奖解锁", en: "Team Reward Unlocks" },
  "invite.unlocks.note": { zh: "按直推 LV3+ 人数解锁", en: "Unlocked by the number of direct referrals at LV3+" },
  "invite.founder.title": { zh: "领头羊库", en: "Founder Pool" },
  "invite.founder.rule": { zh: "业绩资格条件：直推 5 名真实 LV5，八代团队业绩达到 10 BNB。已拥有联创资格的用户，业绩进度仅供参考。", en: "Performance qualification requires 5 active LV5 direct referrals and 10 BNB in eight-generation team volume. For existing founders, progress is for reference only." },
  "invite.founder.directLabel": { zh: "真实 LV5 直推", en: "Active LV5 Direct Referrals" },
  "invite.founder.volumeLabel": { zh: "合格团队业绩", en: "Qualified Team Volume" },
  "invite.founder.scheduleTime": { zh: "北京时间 08:00", en: "08:00 Beijing Time" },
  "invite.founder.scheduleNote": { zh: "每日可分 BNB 均分，无人达标则累计", en: "Daily distributable BNB is shared equally; if no one qualifies, it carries over." },
  "dialog.explore.title": { zh: "先看懂，再开礼", en: "Understand the Rules First" },
  "dialog.explore.intro": { zh: "七级逐级开通，公排与邀请分开计奖。", en: "Activate seven levels in sequence. Matrix and referral rewards are calculated separately." },
  "dialog.explore.q1": { zh: "怎样参与？", en: "How do I participate?" },
  "dialog.explore.a1": { zh: "连接钱包，可选填写推荐人邀请码，从 LV1 的 0.01 BNB 开始。首次开通后推荐关系不修改，升级不改变真实公排位置。", en: "Connect your wallet and optionally enter a referral code. Start at LV1 for 0.01 BNB. The referral relationship is fixed after activation, and upgrades do not change your actual matrix position." },
  "dialog.explore.q2": { zh: "有哪些奖励？", en: "What rewards are available?" },
  "dialog.explore.a2": { zh: "公排礼赏、羊群分红、三羊礼池、直推奖、团队奖和联创奖励，分别按对应资格和规则分配。付款人另有回购锁仓代币。", en: "Matrix rewards, global dividends, gift pools, direct referral rewards, team rewards, and founder rewards are distributed under their respective eligibility rules. The payer also receives separately vested buyback tokens." },
  "dialog.explore.q3": { zh: "三倍线意味着什么？", en: "What does the 3× cap mean?" },
  "dialog.explore.a3": { zh: "矩阵、全球分红和礼池奖励按 BNB 等值共用终身额度，上限为全生命周期累计投入的三倍，不代表收益承诺。升级和复投付款扩容后，旧奖励仍按原有账本记录。", en: "Matrix, global dividends, and pool rewards share a lifetime allowance in BNB equivalent, capped at 3× lifetime investment. This is not a promise of returns. Upgrade and reinvestment payments expand capacity while previously recorded rewards remain on the ledger." },
  "dialog.explore.q4": { zh: "奖励如何领取？", en: "How do I claim rewards?" },
  "dialog.explore.a4": { zh: "可领取奖励由用户自行领取并支付 Gas；礼池奖励在对应周期结算后领取，锁仓代币只能领取已释放数量。", en: "Users claim available rewards themselves and pay gas. Pool rewards can be claimed after the corresponding period is settled; vested tokens can only be claimed as they are released." },
  "dialog.explore.close": { zh: "了解了", en: "Got It" },
  "dialog.gameplay.title": { zh: "羊礼玩法总览", en: "Goat Fortunes Overview" },
  "dialog.gameplay.intro": { zh: "从逐级开通开始，了解奖励如何分配、在哪里查看。", en: "Start with sequential activation, then see how rewards are distributed and where to find them." },
  "dialog.gameplay.step1.title": { zh: "连接并开通", en: "Connect and Activate" },
  "dialog.gameplay.step1.body": { zh: "连接钱包，可选填写推荐人；从 LV1 起逐级开通，价格以链上显示为准。", en: "Connect your wallet and optionally enter a referrer. Activate sequentially from LV1; on-chain prices are final." },
  "dialog.gameplay.step2.title": { zh: "奖励按规则分配", en: "Rewards Follow the Rules" },
  "dialog.gameplay.step2.body": { zh: "每笔订单按对应资格和周期分配奖励；矩阵、全球分红、礼池共用生命周期额度。", en: "Each order is allocated by eligibility and period; matrix, global dividends, and pools share the lifetime allowance." },
  "dialog.gameplay.step3.title": { zh: "查看并领取", en: "View and Claim" },
  "dialog.gameplay.step3.body": { zh: "奖励中心查看个人奖励；礼池奖励在“三羊礼池”领取，锁仓奖励按批次释放。", en: "View personal rewards in Rewards. Claim pool rewards in Gift Pools; vested rewards are released in batches." },
  "dialog.gameplay.order.title": { zh: "一笔订单 · 七路分配", en: "One Order · Seven Routes" },
  "dialog.gameplay.order.total": { zh: "合计 100%", en: "100% Total" },
  "dialog.gameplay.order.matrix": { zh: "公排矩阵", en: "Matrix" },
  "dialog.gameplay.order.dividend": { zh: "全球分红", en: "Global Dividends" },
  "dialog.gameplay.order.pool": { zh: "三羊礼池", en: "Gift Pools" },
  "dialog.gameplay.order.direct": { zh: "直推奖励", en: "Direct Referral" },
  "dialog.gameplay.order.team": { zh: "团队奖励", en: "Team Rewards" },
  "dialog.gameplay.order.vesting": { zh: "个人回购锁仓", en: "Payer Buyback Vesting" },
  "dialog.gameplay.order.burn": { zh: "回购销毁", en: "Buyback and Burn" },
  "dialog.gameplay.tax.title": { zh: "交易税 · 整体分配", en: "Transaction Tax · Overall Allocation" },
  "dialog.gameplay.tax.reserve": { zh: "以全部交易税为基数", en: "Based on the total transaction tax" },
  "dialog.gameplay.tax.liquidity": { zh: "做市", en: "Market Making" },
  "dialog.gameplay.tax.world": { zh: "世界礼池", en: "World Gift Pool" },
  "dialog.gameplay.tax.founder": { zh: "联创奖励", en: "Founder Rewards" },
  "dialog.gameplay.tax.buyback": { zh: "税收回购", en: "Tax Buyback" },
  "dialog.gameplay.tax.marketing": { zh: "营销", en: "Marketing" },
  "dialog.gameplay.tax.robotGas": { zh: "机器人 Gas 费", en: "Robot Gas Fees" },
  "dialog.gameplay.tax.note": { zh: "50% 用于做市，另 50% 进入金库。金库按需先补手续费储备；25% / 15% / 10% 以无需补充储备为基准，实际会随补充金额变化。金库的营销部分转入营销钱包，机器人 Gas 需由钱包另行安排。此处不是代币买卖税率。", en: "50% is allocated to market making and the other 50% goes to the vault. The vault first replenishes its fee reserve as needed; 25% / 15% / 10% assume no reserve top-up and vary when a top-up is required. The vault pays its marketing portion to the marketing wallet; robot gas must be arranged separately. These are not token trading tax rates." },
  "dialog.gameplay.disclaimer": { zh: "奖励不保证固定收益，实际受资格与结算周期影响。礼池需链上手动结算；购买、复投和领取均由你在钱包确认，Gas 另计。", en: "Rewards are not guaranteed and depend on eligibility and settlement periods. Pool settlement is triggered on-chain. You confirm purchases, reinvestments, and claims in your wallet; gas is additional." },
  "dialog.allocation.title": { zh: "订单的七个去向", en: "Where Your Order Goes" },
  "dialog.allocation.intro": { zh: "以下比例以订单金额为基数，合计 100%。每条路线有不同接收对象，不是付款人可同时领取的收益率。", en: "Percentages are based on the order amount and total 100%. Each route has a different recipient; they are not combined returns payable to the purchaser." },
  "dialog.allocation.matrix": { zh: "公排礼赏", en: "Matrix Rewards" },
  "dialog.allocation.matrixNote": { zh: "BNB，给对应达标接收人", en: "BNB paid to the eligible recipient" },
  "dialog.allocation.dividend": { zh: "羊群分红", en: "Global Dividends" },
  "dialog.allocation.dividendNote": { zh: "买币后按有效权重分配", en: "Tokens are purchased and allocated by eligible weight" },
  "dialog.allocation.pool": { zh: "三羊礼池", en: "Gift Pools" },
  "dialog.allocation.poolNote": { zh: "买币后进入三个子池", en: "Tokens are purchased and added to three pools" },
  "dialog.allocation.direct": { zh: "直推奖", en: "Direct Referral Reward" },
  "dialog.allocation.directNote": { zh: "BNB，给绑定推荐人", en: "BNB paid to the bound referrer" },
  "dialog.allocation.team": { zh: "团队奖", en: "Team Reward" },
  "dialog.allocation.teamNote": { zh: "BNB，按邀请层级资格分配", en: "BNB distributed by referral-level eligibility" },
  "dialog.allocation.vesting": { zh: "回购锁仓", en: "Buyback Vesting" },
  "dialog.allocation.vestingNote": { zh: "为付款人买币，独立锁仓", en: "Tokens are purchased for the payer and vested separately" },
  "dialog.allocation.burn": { zh: "回购销毁", en: "Buyback and Burn" },
  "dialog.allocation.burnNote": { zh: "买币销毁，不作为用户奖励", en: "Tokens are purchased and burned, not paid as user rewards" },
  "dialog.allocation.close": { zh: "我知道了", en: "Got It" },
  "dialog.quota.title": { zh: "奖励额度规则", en: "Reward Allowance Rules" },
  "dialog.quota.noWallet": { zh: "连接钱包后查看生命周期共享额度。", en: "Connect your wallet to view the lifetime shared allowance." },
  "dialog.quota.intro": { zh: "共享额度按全生命周期累计投入 × 3 计算；当前进度见总览卡。下表仅为标准等级投入参考，金额均为 BNB。", en: "The shared allowance is 3× lifetime investment. See the Overview card for current progress. The table is a reference for standard level investments in BNB." },
  "dialog.quota.levelReference": { zh: "等级额度参考", en: "Level Allowance Reference" },
  "dialog.quota.cumulativeTimes": { zh: "累计投入 × 3", en: "Cumulative Investment × 3" },
  "dialog.quota.level": { zh: "等级", en: "Level" },
  "dialog.quota.cumulative": { zh: "累计投入", en: "Cumulative Investment" },
  "dialog.quota.cap": { zh: "3 倍参考上限", en: "3× Reference Cap" },
  "dialog.quota.tableNote": { zh: "真实开通、复投付款和管理员免费授予额度基数共同计算额度；免费授予不是真实付款。额度不按轮次重置。", en: "Paid activations, reinvestments and administrator-granted allowance basis count toward capacity. A free grant is not a payment. Capacity does not reset between rounds." },
  "dialog.quota.includedTitle": { zh: "计入封顶", en: "Counts Toward the Cap" },
  "dialog.quota.includedBody": { zh: "公排矩阵奖励、全球分红的 BNB 等值、三羊礼池奖励的 BNB 等值。", en: "Matrix rewards, global dividends in BNB equivalent, and gift pool rewards in BNB equivalent." },
  "dialog.quota.excludedTitle": { zh: "不计入封顶", en: "Excluded from the Cap" },
  "dialog.quota.excludedBody": { zh: "直推 BNB、团队 BNB、个人回购锁仓代币及销毁部分。", en: "Direct referral BNB, team BNB, payer buyback vesting tokens, and burned tokens." },
  "dialog.quota.alert": { zh: "矩阵、全球分红和三羊礼池按 BNB 等值共用终身额度；额度不足时按合约规则截断。升级或复投付款会扩大总额度，但不会清除已计入奖励，也不会让旧奖励追溯使用新增额度。剩余尘埃低于 0.000000000001 BNB 时按耗尽处理。直推和团队奖励不计入共享额度。", en: "Matrix, global dividends, and the three gift pools share one lifetime allowance in BNB equivalent; rewards are capped when capacity runs out. Upgrade and reinvestment payments increase total capacity, but do not erase credited rewards or let old rewards use the added capacity retroactively. Remaining dust below 0.000000000001 BNB is treated as exhausted. Direct and team rewards are excluded." },
  "dialog.reinvest.title": { zh: "复投规则与奖励权重", en: "Reinvestment Rules & Reward Weight" },
  "dialog.reinvest.flowTitle": { zh: "完成真实 LV7 后，开启虚拟等级循环", en: "Complete Real LV7 to Begin the Virtual-Level Cycle" },
  "dialog.reinvest.flowAria": { zh: "复投等级 LV1 至 LV7", en: "Reinvestment levels LV1 through LV7" },
  "dialog.reinvest.flowNote": { zh: "按 LV1 → LV7 顺序逐级复投。虚拟等级和位置用于复投奖励计算，不改变你的真实等级。", en: "Reinvest sequentially from LV1 to LV7. Virtual levels and positions are used to calculate reinvestment rewards and do not change your real level." },
  "dialog.reinvest.eligibilityTitle": { zh: "复投资格", en: "Eligibility" },
  "dialog.reinvest.eligibilityBody": { zh: "真实等级达到 LV7 后开放。完成 LV7 后，下一步可开启新一轮 LV1。", en: "Available after reaching real LV7. Once LV7 is complete, you can start a new round at LV1." },
  "dialog.reinvest.paymentTitle": { zh: "每级单独支付", en: "Pay Separately for Each Level" },
  "dialog.reinvest.paymentBody": { zh: "升级和复投均按链上显示的等级价格另付 BNB，并由钱包确认；不会自动抵扣奖励。结算队列处理中也可操作，Gas 另计。", en: "Upgrades and reinvestments are paid separately at the on-chain level price and confirmed in your wallet; rewards are never deducted. You can proceed while settlement queues are pending. Gas is additional." },
  "dialog.reinvest.weightTitle": { zh: "完成一整轮的额外权重", en: "Bonus Weight for Completing a Full Round" },
  "dialog.reinvest.weightGlobal": { zh: "全局分红", en: "Global Dividends" },
  "dialog.reinvest.weightPool5": { zh: "LV5 奖池", en: "LV5 Pool" },
  "dialog.reinvest.weightPool6": { zh: "LV6 奖池", en: "LV6 Pool" },
  "dialog.reinvest.weightPool7": { zh: "LV7 奖池", en: "LV7 Pool" },
  "dialog.reinvest.weightNote": { zh: "完成复投 LV7 后生效；全局分红从后续订单起计算，奖池权重计入对应未封账周期。", en: "Takes effect after completing reinvestment LV7. Global dividend weight applies to subsequent orders; pool weight applies to the corresponding periods that have not been finalized." },
  "dialog.reinvest.nextRoundTitle": { zh: "开启下一轮前", en: "Before Starting the Next Round" },
  "dialog.reinvest.nextRoundBody": { zh: "真实等级达到 LV7 且生命周期共享额度耗尽后，才可另行付款开启新一轮 LV1；无需等待结算队列追平。", en: "After reaching real LV7 and exhausting the lifetime shared allowance, you may pay separately to start a new LV1 round; settlement queues do not need to catch up first." },
  "dialog.reinvest.riskTitle": { zh: "收益提示", en: "Reward Disclaimer" },
  "dialog.reinvest.riskBody": { zh: "额外权重不保证获得奖励。实际结果受后续订单、参与资格、池内资金和结算影响；矩阵、全球分红与礼池共用终身额度，额度耗尽后暂停新增计奖，扩容后按规则恢复，停发期间不补发。", en: "Bonus weight does not guarantee rewards. Results depend on future orders, eligibility, pool funds, and settlement. Matrix, global dividends, and pools share a lifetime allowance; rewards pause when it is exhausted and resume under the rules after capacity expands, with no back pay for the paused period." },
  "home.hero.titleStart": { zh: "一份开礼，", en: "One gift." },
  "home.hero.titleEnd": { zh: "多重礼遇。", en: "More to explore." },
  "home.hero.line1": { zh: "公排礼赏 · 羊群分红 · 三羊礼池", en: "Matrix rewards · Dividends · Gift pools" },
  "home.hero.line2": { zh: "你的羊礼旅程，从 0.01 BNB 开始。", en: "Your journey starts with 0.01 BNB." },
  "home.hero.corner": { zh: "七阶进阶 · 七路联动", en: "Seven levels · Seven routes" },
  "home.action.activate": { zh: "开启我的礼遇", en: "Start My Journey" },
  "home.action.explore": { zh: "探索玩法", en: "Explore How It Works" },
  "home.reinvest.note": { zh: "真实等级达到 LV7 后开放；新一轮从 LV1 开始，需另行支付，不抵扣奖励", en: "Available after reaching real LV7. Each new round starts at LV1 and is paid separately; rewards are not deducted." },
  "home.reinvest.rules": { zh: "查看复投规则", en: "Reinvestment Rules" },
  "allocation.heading": { zh: "一笔订单，七路联动", en: "One Order · Seven Routes" },
  "allocation.action": { zh: "查看资金去向", en: "View Allocation" },
  "allocation.route.matrix": { zh: "公排礼赏", en: "Matrix Rewards" },
  "allocation.route.dividend": { zh: "羊群分红", en: "Global Dividends" },
  "allocation.route.pool": { zh: "三羊礼池", en: "Gift Pools" },
  "allocation.route.referralTeam": { zh: "直推与团队", en: "Direct & Team Rewards" },
  "allocation.route.vestingBurn": { zh: "锁仓与销毁", en: "Vesting & Burn" },
  "allocation.note": { zh: "以上为订单分配比例，各路线按不同接收对象与资格分配。", en: "These are order allocation percentages. Each route has its own recipients and eligibility rules." },
  "tax.heading": { zh: "交易税分配", en: "Transaction Tax Allocation" },
  "tax.route.world": { zh: "世界礼池", en: "World Gift Pool" },
  "tax.route.liquidity": { zh: "做市", en: "Market Making" },
  "tax.route.founder": { zh: "联创奖励", en: "Founder Rewards" },
  "tax.route.buyback": { zh: "税收回购", en: "Tax Buyback" },
  "tax.route.marketing": { zh: "营销", en: "Marketing" },
  "tax.route.robotGas": { zh: "机器人 Gas 费", en: "Robot Gas Fees" },
  "sidebar.tagline": { zh: "每一份礼遇，都有来处。", en: "Every gift has a story." },
  "sidebar.rules": { zh: "了解羊礼机制", en: "How Goat Fortunes Works" },
  "home.account.title": { zh: "我的礼遇", en: "My Rewards" },
  "home.metric.level": { zh: "当前等级", en: "Current Level" },
  "home.metric.remainingCap": { zh: "共享剩余额度", en: "Shared Allowance Remaining" },
  "home.metric.accounted": { zh: "已计入共享额度", en: "Counted Toward Shared Cap" },
  "home.metric.referenceCap": { zh: "终身投入 × 3", en: "Lifetime Investment × 3" },
  "home.metric.claimableBnb": { zh: "当前可领取 BNB", en: "Claimable BNB" },
  "home.metric.bnbSources": { zh: "直推、矩阵、团队及最近一期礼池", en: "Direct, matrix, team, and latest pool rewards" },
  "home.metric.claimableToken": { zh: "当前可领取项目代币", en: "Claimable Project Tokens" },
  "home.metric.tokenSources": { zh: "羊群分红及礼池各期未领代币", en: "Global dividends and unclaimed pool tokens across all periods" },
  "global.wallet.connect": { zh: "连接钱包", en: "Connect Wallet" },
  "global.wallet.noProvider": { zh: "未检测到钱包，请安装 MetaMask 或兼容钱包。", en: "No wallet detected. Install MetaMask or a compatible wallet." },
  "global.wallet.connectFailed": { zh: "连接钱包失败。", en: "Could not connect wallet." },
  "global.network.error": { zh: "网络或读取异常", en: "Network or Read Error" },
  "global.network.ready": { zh: "BSC 主网 · 钱包确认交易", en: "BSC Mainnet · Transactions Confirmed in Wallet" },
  "global.refresh.cooldown": { zh: "刷新冷却中", en: "Refresh Cooldown" },
  "global.refresh.action": { zh: "刷新链上数据 ↻", en: "Refresh On-chain Data ↻" },
  "global.status.connect": { zh: "请连接钱包后读取链上信息。", en: "Connect your wallet to load on-chain data." },
  "global.status.reading": { zh: "正在读取 BSC 主网数据…", en: "Loading BSC mainnet data…" },
  "global.status.networkMismatch": { zh: "网络不匹配，请在钱包中手动切换到 BSC 主网。", en: "Wrong network. Switch to BSC mainnet in your wallet." },
  "global.status.rpcNetworkMismatch": { zh: "读取节点网络不匹配，请检查 RPC 配置。", en: "The read RPC is connected to the wrong network. Check the RPC configuration." },
  "global.status.latestBlockUnavailable": { zh: "读取节点未返回最新区块，请刷新重试。", en: "The read RPC returned no latest block. Refresh and try again." },
  "global.status.contractCodeMissing": { zh: "Vault、Manager 或 Token 地址没有合约代码，请核对主网部署地址。", en: "No contract code was found at the Vault, Manager, or Token address. Check the mainnet deployment addresses." },
  "global.status.mainnetNotConfigured": { zh: "主网合约地址尚未配置并核验，暂不能读取或交易。", en: "Mainnet contract addresses have not been configured and verified. Reading and transactions are disabled." },
  "global.status.readFailed": { zh: "读取失败，请刷新重试。", en: "Data read failed. Refresh and try again." },
  "global.status.notConnected": { zh: "钱包未连接", en: "Wallet not connected" },
  "footer.network": { zh: "BSC 主网 · 链上交易由钱包确认", en: "BSC Mainnet · Confirm transactions in your wallet" },
  "footer.vault": { zh: "查看业务金库 ↗", en: "View Business Vault ↗" },
  "tax.refresh.action": { zh: "刷新税收", en: "Refresh Tax" },
  "tax.refresh.scanning": { zh: "扫描中…", en: "Scanning…" },
  "tax.refresh.cooldown": { zh: "刷新冷却中", en: "Refresh Cooldown" },
  "tax.pending.connect": { zh: "未处理税收：连接钱包后读取", en: "Pending tax: connect wallet to load" },
  "tax.pending.readFailed": { zh: "未处理税收：链上读取失败", en: "Pending tax: on-chain read failed" },
  "tax.pending.zero": { zh: "未处理税收：0 BNB", en: "Pending tax: 0 BNB" },
  "tax.pending.scanFailed": { zh: "未处理税收：{amount} · 批次扫描失败，请刷新重试", en: "Pending tax: {amount} · Batch scan failed. Refresh to retry." },
  "tax.pending.processable": { zh: "未处理税收：{pending} · 可分配批次 {amount}", en: "Pending tax: {pending} · Processable batch {amount}" },
  "tax.pending.refreshToFind": { zh: "未处理税收：{amount} · 点击“刷新税收”查找可分配批次", en: "Pending tax: {amount} · Refresh tax to find a processable batch" },
  "tax.pending.noneFound": { zh: "未处理税收：{amount} · 当前未找到可处理批次{limit}", en: "Pending tax: {amount} · No processable batch found{limit}" },
  "tax.pending.scanLimit": { zh: "（已扫描前 64 期）", en: " (first 64 periods scanned)" },
  "tax.button.connect": { zh: "连接钱包后读取", en: "Connect wallet to load" },
  "tax.button.readFailed": { zh: "链上读取失败", en: "On-chain read failed" },
  "tax.button.processing": { zh: "分配处理中…", en: "Processing…" },
  "tax.button.process": { zh: "立即分配", en: "Process Now" },
  "tax.button.scanFailed": { zh: "扫描失败，请刷新", en: "Scan failed. Refresh" },
  "tax.button.none": { zh: "暂无待分配税收", en: "No Pending Tax" },
  "tax.button.noBatch": { zh: "暂无可处理批次", en: "No Processable Batch" },
  "tax.button.refreshFirst": { zh: "请先刷新批次", en: "Refresh Batches First" },
  "tax.error.connectFirst": { zh: "请先连接钱包后刷新税收。", en: "Connect your wallet before refreshing tax data." },
  "tax.error.refreshFailed": { zh: "税收刷新失败，请稍后再试。", en: "Tax refresh failed. Please try again later." },
  "tax.error.noBatch": { zh: "当前没有已确认可处理的税收批次，请刷新链上数据后重试。", en: "No confirmed processable tax batch. Refresh on-chain data and try again." },
  "tax.dialog.title": { zh: "批量分配税收", en: "Process Tax Batches" },
  "tax.dialog.target": { zh: "分配合约：", en: "Distribution contract: " },
  "tax.dialog.batchLimit": { zh: "本次最多处理 {count} 批；单项失败会隔离跳过，不影响其他批次。", en: "Up to {count} batches will be processed. A failed item is isolated and will not affect the others." },
  "tax.dialog.batchLine": { zh: "周期 {epoch} · {date}：{amount}", en: "Period {epoch} · {date}: {amount}" },
  "tax.dialog.total": { zh: "本次合计：{amount}", en: "Total: {amount}" },
  "tax.dialog.split": { zh: "税收按上述目标合约的链上规则分配。任何人均可提交，Gas 由提交者承担。", en: "Tax is distributed according to the target contract's on-chain rules. Anyone may submit and pays the gas fee." },
  "tax.dialog.preflight": { zh: "提交前会逐项核对批次金额并模拟预检；请在钱包中手动确认。", en: "Batch amounts will be rechecked and simulated before submission. Confirm manually in your wallet." },
  "tax.dialog.confirm": { zh: "确认分配", en: "Confirm Distribution" },
  "tax.status.noBatch": { zh: "当前没有可处理税收，请刷新后重试。", en: "No processable tax is available. Refresh and try again." },
  "tax.status.checking": { zh: "核对链上批次…", en: "Checking on-chain batch…" },
  "tax.status.preflightBatch": { zh: "正在预检周期 {epoch}、联创日 {day} 的税收批次…", en: "Preflighting the tax batch for period {epoch}, founder day {day}…" },
  "tax.status.preflightPassed": { zh: "预检通过，将处理 {amount}。请在钱包中核对合约与 Gas，并手动确认。", en: "Preflight passed. {amount} will be processed. Review the contract and gas in your wallet, then confirm manually." },
  "tax.status.walletConfirm": { zh: "等待钱包确认…", en: "Waiting for wallet confirmation…" },
  "tax.status.submitted": { zh: "交易已提交，等待 BSC 确认：{hash}", en: "Transaction submitted. Awaiting BSC confirmation: {hash}" },
  "tax.status.waitingChain": { zh: "等待链上确认…", en: "Waiting for on-chain confirmation…" },
  "tax.status.success": { zh: "税收分配已确认，正在刷新链上余额。", en: "Tax distribution confirmed. Refreshing on-chain balances." },
  "tax.status.cancelled": { zh: "你已在钱包中取消本次分配。", en: "You cancelled this distribution in your wallet." },
  "tax.status.changed": { zh: "该税收批次金额已变化，已刷新数据，请重新确认。", en: "The batch amount changed. Data was refreshed; review and confirm again." },
  "tax.status.preflightFailed": { zh: "链上预检未通过：{detail}。尚未打开钱包，也未发送交易。", en: "On-chain preflight failed: {detail}. The wallet was not opened and no transaction was sent." },
  "global.loading.page": { zh: "正在加载{page}数据…", en: "Loading {page}…" },
  "pools.settlement.readFailed": { zh: "结算游标读取失败，请刷新", en: "Could not read settlement cursors. Refresh to retry." },
  "pools.settlement.outOfSync": { zh: "结算游标不同步，暂不可推进", en: "Settlement cursors are out of sync; unable to advance." },
  "pools.settlement.none": { zh: "当前无待推进结算", en: "No pending settlements" },
  "pools.settlement.pending": { zh: "待推进 {details}", en: "Pending: {details}" },
  "pools.settlement.periods": { zh: "{count} 个周期", en: "{count} periods" },
  "pools.settlement.founderDays": { zh: "{count} 个联创日", en: "{count} founder days" },
  "pools.settlement.connect": { zh: "连接钱包后读取结算游标", en: "Connect wallet to load settlement cursors" },
  "pools.settlement.button.connect": { zh: "连接钱包后查看待推进结算", en: "Connect wallet to check pending settlements" },
  "pools.settlement.button.processing": { zh: "正在推进…", en: "Advancing…" },
  "pools.settlement.button.advance": { zh: "推进结算", en: "Advance Settlement" },
  "pools.settlement.button.none": { zh: "暂无待推进", en: "Nothing to Advance" },
  "pools.dividend.connect": { zh: "连接钱包后查看全球分红队列", en: "Connect wallet to check global dividend queue" },
  "pools.dividend.checking": { zh: "正在读取全球分红队列…", en: "Reading global dividend queue…" },
  "pools.dividend.ready": { zh: "全球分红队列已追到当前结算边界", en: "Global dividend queue is caught up to the current settlement boundary" },
  "pools.dividend.pending": { zh: "全球分红仍有待处理记录，可再次推进", en: "Global dividend entries remain; advance again" },
  "pools.dividend.swapBlocked": { zh: "换币重试队列仍有待处理任务，分红暂未推进", en: "Swap retry jobs remain; dividend queue was not advanced" },
  "pools.dividend.readFailed": { zh: "全球分红状态读取失败，请刷新重试", en: "Could not read dividend queue status. Refresh and retry" },
  "pools.dividend.button.connect": { zh: "连接钱包后推进全球分红", en: "Connect wallet to advance dividends" },
  "pools.dividend.button.action": { zh: "推进全球分红", en: "Advance Global Dividends" },
  "pools.dividend.button.processing": { zh: "全球分红处理中…", en: "Advancing dividends…" },
  "pools.dividend.button.caughtUp": { zh: "全球分红已追平", en: "Dividends Caught Up" },
  "home.runtime.notConnected": { zh: "未连接", en: "Not Connected" },
  "home.runtime.connectRead": { zh: "连接钱包后读取", en: "Connect wallet to load" },
  "home.runtime.firstLevel": { zh: "首次开通 · LV1", en: "First activation · LV1" },
  "home.runtime.notClaimable": { zh: "非可领取余额", en: "Not claimable" },
  "home.runtime.capReadFailed": { zh: "封顶状态读取失败，请刷新", en: "Could not load cap status. Refresh to retry." },
  "home.runtime.capReached": { zh: "共享额度已耗尽 · 非可领取余额", en: "Shared allowance exhausted · Not claimable" },
  "home.runtime.levelInvested": { zh: "终身累计投入 {amount}", en: "Lifetime investment {amount}" },
  "home.runtime.levelFreeGrant": { zh: "真实累计投入 {paid} · 免费授予额度基数 {basis}", en: "Actual investment {paid} · Free-grant allowance basis {basis}" },
  "home.runtime.settlementReady": { zh: "奖励结算队列已追上", en: "Reward settlement queue is caught up" },
  "home.runtime.settlementPending": { zh: "奖励结算队列处理中，不影响升级或复投", en: "Reward settlement is pending; upgrades and reinvestments remain available" },
  "home.runtime.settlementReadFailed": { zh: "结算状态暂不可读，不影响升级或复投", en: "Settlement status is unavailable; upgrades and reinvestments remain available" },
  "home.runtime.levelStart": { zh: "从 LV1 开始，逐级解锁", en: "Start at LV1 and unlock levels in order" },
  "home.runtime.nextTier": { zh: "下一阶 · LV{level}", en: "Next · LV{level}" },
  "home.runtime.firstActivate": { zh: "首次开通 · LV{level}", en: "First activation · LV{level}" },
  "home.runtime.realMax": { zh: "真实等级已满", en: "Real level maxed" },
  "home.runtime.activate": { zh: "开通 LV{level}", en: "Activate LV{level}" },
  "home.runtime.maxLevel": { zh: "已满级", en: "Max Level" },
  "home.runtime.reinvestAvailable": { zh: "达到真实 LV7 后可复投；新一轮从 LV1 开始", en: "Reinvestment unlocks at real LV7; each new round starts at LV1" },
  "home.runtime.reinvestCapPending": { zh: "新一轮目标：LV1 · 等待生命周期共享额度耗尽", en: "New round target: LV1 · Waiting for lifetime shared allowance to be exhausted" },
  "home.runtime.reinvestNext": { zh: "本次复投目标 · LV{level}", en: "This reinvestment target · LV{level}" },
  "home.runtime.reinvestUnavailable": { zh: "当前不可复投", en: "Reinvestment unavailable" },
  "home.runtime.reinvestProgressNotStarted": { zh: "真实等级 LV7（固定） · 复投尚未开始", en: "Real level LV7 (fixed) · Reinvestment not started" },
  "home.runtime.reinvestProgressRound": { zh: "真实等级 LV7（固定） · 第 {round} 轮复投进度 LV{level}/7", en: "Real level LV7 (fixed) · Round {round} progress LV{level}/7" },
  "home.runtime.reinvestProgressComplete": { zh: "真实等级 LV7（固定） · 第 {round} 轮已完成 · 新一轮目标 LV1", en: "Real level LV7 (fixed) · Round {round} complete · New round target LV1" },
  "home.runtime.reinvesting": { zh: "复投处理中…", en: "Reinvestment in progress…" },
  "home.runtime.startRound": { zh: "新一轮 · 复投 LV1", en: "New Round · Reinvest LV1" },
  "home.runtime.reinvestLevel": { zh: "复投 LV{level}", en: "Reinvest LV{level}" },
  "home.runtime.unranked": { zh: "未排位", en: "Unranked" },
  "home.runtime.coverage": { zh: "第 1–{level} 层", en: "Levels 1–{level}" },
  "home.action.viewLevels": { zh: "查看等级", en: "View Levels" },
  "home.action.capDetails": { zh: "额度说明", en: "Allowance Details" },
  "home.action.viewRewards": { zh: "前往领取", en: "View Rewards" },
  "home.runtime.reinvestUnavailable": { zh: "当前不可复投", en: "Reinvestment unavailable" },
  "home.runtime.reinvestConnect": { zh: "连接钱包后查看资格", en: "Connect wallet to check eligibility" },
  "home.levelPreview.title": { zh: "七阶开礼", en: "Seven Levels" },
  "home.levelPreview.allLevels": { zh: "全部等级", en: "All Levels" },
  "home.levelPreview.gasNote": { zh: "本档费用，另需 Gas", en: "Tier fee; gas required" },
  "home.poolPreview.title": { zh: "三池同台，昼夜双场", en: "Three Pools · Twice Daily" },
  "home.poolPreview.nextSettlement": { zh: "距北京时间下一结算时刻", en: "Until the next settlement (Beijing time)" },
  "home.poolPreview.settlementNote": { zh: "北京时间 00:00 / 12:00 · 到点不代表链上结算已完成", en: "Beijing time 00:00 / 12:00 · Time reached does not mean on-chain settlement is complete" },
  "home.poolPreview.lv7Note": { zh: "LV7 可同时参与三个子池", en: "LV7 can participate in all three pools" },
  "home.poolPreview.explore": { zh: "探索礼池", en: "Explore Pools" },
  "levels.action.rules": { zh: "开通说明", en: "Activation Guide" },
  "levels.table.title": { zh: "全部等级，一眼看清", en: "All Levels at a Glance" },
  "levels.table.note": { zh: "费用均以 BNB 计，不含 Gas", en: "Fees are in BNB; gas is not included" },
  "levels.table.intro": { zh: "累计投入为从 LV1 开通至该级；矩阵订单对应上溯层数，接收人须满足等级条件。礼池从 LV5 起开放。", en: "Cumulative investment covers activation from LV1 to the listed level. Matrix orders map to an ancestor depth, whose recipient must meet the level requirement. Pool access starts at LV5." },
  "levels.table.level": { zh: "等级", en: "Level" },
  "levels.table.tierFee": { zh: "本档费用", en: "Tier Fee" },
  "levels.table.cumulative": { zh: "累计投入", en: "Cumulative Investment" },
  "levels.table.matrixDepth": { zh: "矩阵上溯", en: "Matrix Depth" },
  "levels.table.pools": { zh: "可参与礼池", en: "Eligible Pools" },
  "levels.runtime.viewTier": { zh: "查看 LV{tier}", en: "View LV{tier}" },
  "levels.runtime.owned": { zh: "已开通", en: "Active" },
  "levels.runtime.next": { zh: "下一等级", en: "Next Level" },
  "levels.runtime.fee": { zh: "本档费用", en: "Tier Fee" },
  "levels.runtime.depth": { zh: "第 {tier} 层", en: "Layer {tier}" },
  "levels.runtime.name.1": { zh: "初礼", en: "First Gift" },
  "levels.runtime.name.2": { zh: "启礼", en: "Opening Gift" },
  "levels.runtime.name.3": { zh: "聚礼", en: "Gathering Gift" },
  "levels.runtime.name.4": { zh: "进礼", en: "Advancing Gift" },
  "levels.runtime.name.5": { zh: "丰礼", en: "Abundance Gift" },
  "levels.runtime.name.6": { zh: "盛礼", en: "Prosperity Gift" },
  "levels.runtime.name.7": { zh: "尊礼", en: "Honor Gift" },
  "levels.runtime.pool.5": { zh: "丰礼池", en: "Abundance Pool" },
  "levels.runtime.pool.6": { zh: "盛礼池", en: "Prosperity Pool" },
  "levels.runtime.pool.7": { zh: "尊礼池", en: "Honor Pool" },
  "levels.runtime.statusTitle": { zh: "等级状态", en: "Level Status" },
  "levels.runtime.nextDescription": { zh: "开通交易由钱包确认；推荐关系只在首次开通时绑定。", en: "Confirm activation in your wallet. The referrer is bound only on first activation." },
  "levels.runtime.otherDescription": { zh: "需按等级顺序逐级开通，费用以链上数据为准。", en: "Levels must be activated in order. On-chain fees are authoritative." },
  "levels.runtime.nextAvailable": { zh: "下一可开通等级", en: "Next Available Level" },
  "levels.runtime.sequentialRequired": { zh: "需要逐级开通", en: "Sequential Activation Required" },
  "levels.runtime.poolNotEligible": { zh: "未达到礼池等级", en: "Pool Level Not Reached" },
  "levels.runtime.nextPrice": { zh: "下一档价格来自链上查询", en: "Next tier price from on-chain data" },
  "levels.runtime.protocolFee": { zh: "协议等级费用", en: "Protocol Tier Fee" },
  "levels.runtime.activate": { zh: "开通 LV{tier}", en: "Activate LV{tier}" },
  "levels.runtime.maxLevel": { zh: "已满级", en: "Max Level" },
  "purchase.title": { zh: "确认开通 LV{level}", en: "Confirm LV{level} Activation" },
  "purchase.intro": { zh: "本次将通过钱包提交链上交易。Gas 费另计。", en: "This on-chain transaction will be submitted through your wallet. Gas is additional." },
  "purchase.referrer": { zh: "推荐人邀请码", en: "Referrer Invite Code" },
  "purchase.edit": { zh: "修改", en: "Edit" },
  "purchase.referrerOptional": { zh: "推荐人邀请码（选填，可修改）", en: "Referrer invite code (optional, editable)" },
  "purchase.referrerPlaceholder": { zh: "留空则不绑定推荐人", en: "Leave blank to skip referrer binding" },
  "purchase.referrerBound": { zh: "推荐关系已在首次开通时绑定，本次升级会自动保留，不需要再填邀请码。", en: "Your referrer was bound at first activation and remains unchanged. No code is needed for this upgrade." },
  "purchase.noReferrer": { zh: "当前没有绑定推荐人，本次升级无需填写邀请码。", en: "No referrer is bound to this account. No invite code is needed for this upgrade." },
  "purchase.amount": { zh: "LV{level} 金额：{amount} BNB", en: "LV{level} amount: {amount} BNB" },
  "purchase.status.ready": { zh: "提交前会重新核对链上等级和金额，再由钱包请求你确认。", en: "On-chain level and amount will be checked again before your wallet asks for confirmation." },
  "purchase.status.invalidCode": { zh: "邀请码请输入 0 到 999999 的整数。", en: "Enter an integer invite code from 0 to 999999." },
  "purchase.status.checking": { zh: "正在核对网络、钱包、等级和金额…", en: "Checking network, wallet, level, and amount…" },
  "purchase.status.walletReview": { zh: "请在钱包弹窗中核对 {amount} BNB 及 Gas，并手动确认。", en: "Review {amount} BNB and gas in your wallet, then confirm manually." },
  "purchase.status.submitted": { zh: "交易已提交，等待 BSC 确认：{hash}", en: "Transaction submitted. Awaiting BSC confirmation: {hash}" },
  "purchase.status.waitingChain": { zh: "等待链上确认…", en: "Waiting for on-chain confirmation…" },
  "purchase.status.walletCheck": { zh: "核对中…", en: "Checking…" },
  "purchase.status.walletConfirm": { zh: "等待钱包确认…", en: "Waiting for wallet confirmation…" },
  "purchase.status.success": { zh: "LV{level} 开通已确认，正在刷新链上状态。", en: "LV{level} activation confirmed. Refreshing on-chain status." },
  "purchase.status.cancelled": { zh: "你已在钱包中取消本次交易。", en: "You cancelled this transaction in your wallet." },
  "purchase.error.invalidReferrer": { zh: "邀请码无效，或不能使用自己的邀请码。", en: "Invalid invite code, or you cannot use your own code." },
  "purchase.error.referrerInactive": { zh: "该邀请码对应的推荐人尚未开通。", en: "The referrer for this invite code has not activated a level yet." },
  "purchase.error.levelChanged": { zh: "链上等级或价格已变化，请刷新后重新打开确认窗口。", en: "The on-chain level or price changed. Refresh and reopen the confirmation dialog." },
  "purchase.button.continue": { zh: "继续并打开钱包", en: "Continue to Wallet" },
  "purchase.button.processing": { zh: "处理中…", en: "Processing…" },
  "orders.paused": { zh: "暂不可开通", en: "Temporarily Unavailable" },
  "orders.reinvestPaused": { zh: "暂不可复投", en: "Reinvestment Paused" },
  "orders.pauseNotice": { zh: "系统升级期间，首次开通、等级升级和复投暂时关闭；仍可查询及按链上规则领取。", en: "During the system upgrade, activations, level upgrades and reinvestments are paused. You can still view data and claim under on-chain rules." },
  "matrix.tag.myPosition": { zh: "我的链上位置", en: "My On-chain Position" },
  "matrix.summary.myPosition": { zh: "我的真实位置", en: "My Position" },
  "matrix.summary.depth": { zh: "矩阵上溯层数", en: "Matrix Depth" },
  "matrix.summary.allocation": { zh: "订单公排分配", en: "Order Matrix Allocation" },
  "matrix.summary.unrankedPosition": { zh: "未排位", en: "Unranked" },
  "matrix.summary.unrankedDepth": { zh: "尚未排位", en: "Not ranked yet" },
  "matrix.map.title": { zh: "我的链上排位", en: "My On-chain Matrix Position" },
  "matrix.map.description": { zh: "从我的位置展开下方七层，点击节点查询链上信息", en: "Explore seven levels below your position. Select a node to query on-chain details." },
  "matrix.map.cacheNote": { zh: "公排查询结果缓存 5 分钟，可手动更新；地址与等级点击后读取", en: "Matrix results are cached for 5 minutes and can be refreshed manually. Address and level load when selected." },
  "matrix.runtime.connect": { zh: "连接钱包后查看真实公排位置。", en: "Connect your wallet to view your on-chain matrix position." },
  "matrix.runtime.activate": { zh: "开通 LV1 后生成链上排位。", en: "Your on-chain position is assigned after activating LV1." },
  "matrix.runtime.toolbar": { zh: "从我的位置展开 · 下方七层", en: "From my position · Seven levels below" },
  "matrix.runtime.zoomOut": { zh: "缩小", en: "Zoom out" },
  "matrix.runtime.zoomIn": { zh: "放大", en: "Zoom in" },
  "matrix.runtime.fit": { zh: "全景", en: "Fit" },
  "matrix.runtime.locate": { zh: "定位我", en: "Locate Me" },
  "matrix.runtime.mapAria": { zh: "七层真实公排位置图", en: "Seven-Level On-chain Matrix Map" },
  "matrix.runtime.layersAria": { zh: "按层查询公排位置", en: "Query Matrix Positions by Layer" },
  "matrix.runtime.layerQuery": { zh: "查询第 {depth} 层", en: "Load Layer {depth}" },
  "matrix.runtime.layerUpdate": { zh: "更新第 {depth} 层", en: "Refresh Layer {depth}" },
  "matrix.runtime.layerRetry": { zh: "重试第 {depth} 层", en: "Retry Layer {depth}" },
  "matrix.runtime.layerLoading": { zh: "第 {depth} 层查询中…", en: "Loading Layer {depth}…" },
  "matrix.runtime.layerProgress": { zh: "第 {depth} 层 {progress}", en: "Layer {depth} {progress}" },
  "matrix.runtime.self": { zh: "我的位置", en: "My Position" },
  "matrix.runtime.hasData": { zh: "已查询·有人", en: "Queried · Occupied" },
  "matrix.runtime.clickQuery": { zh: "点击查询", en: "Click to Query" },
  "matrix.runtime.vacant": { zh: "空位", en: "Vacant" },
  "matrix.runtime.detailPrompt": { zh: "点击任一位置，按需读取链上地址与等级。", en: "Select a position to load its on-chain address and level." },
  "matrix.runtime.nodeAriaSelf": { zh: "我的位置 #{position}", en: "My Position #{position}" },
  "matrix.runtime.nodeAriaQuery": { zh: "公排位置 #{position}，点击查询链上信息", en: "Matrix position #{position}. Select to query on-chain details." },
  "matrix.runtime.nodeAriaOccupied": { zh: "公排位置 #{position}，已占位，点击查看等级与地址", en: "Matrix position #{position} is occupied. Select to view level and address." },
  "matrix.runtime.nodeAriaLevel": { zh: "公排位置 #{position}，LV{level}，点击查看地址", en: "Matrix position #{position}, LV{level}. Select to view address." },
  "matrix.runtime.nodeAriaVacant": { zh: "公排位置 #{position}，空位", en: "Matrix position #{position}, vacant." },
  "matrix.runtime.detailLoaded": { zh: "链上信息已读取。", en: "On-chain details loaded." },
  "matrix.runtime.layerDone": { zh: "第 {depth} 层已读取 {count} 个位置。点击金色节点查看等级与地址。", en: "Loaded {count} positions in Layer {depth}. Select a gold node to view its level and address." },
  "matrix.runtime.layerPartial": { zh: "第 {depth} 层已读取 {count} 个位置，{failed} 个失败；可点击重试。", en: "Loaded {count} positions in Layer {depth}; {failed} failed. Select retry to try again." },
  "matrix.dialog.title": { zh: "公排节点详情", en: "Matrix Node Details" },
  "matrix.dialog.data": { zh: "链上真实位置数据", en: "On-chain Position Data" },
  "matrix.dialog.position": { zh: "位置", en: "Position" },
  "matrix.dialog.chainPosition": { zh: "链上位置编号", en: "On-chain Position ID" },
  "matrix.dialog.level": { zh: "等级", en: "Level" },
  "matrix.dialog.address": { zh: "地址", en: "Address" },
  "matrix.dialog.status": { zh: "状态", en: "Status" },
  "matrix.dialog.vacant": { zh: "空位", en: "Vacant" },
  "matrix.dialog.levelLoading": { zh: "查询中…", en: "Loading…" },
  "matrix.dialog.loadingAddress": { zh: "正在读取链上地址与等级…", en: "Loading on-chain address and level…" },
  "matrix.dialog.loadingLevel": { zh: "正在读取该位置等级…", en: "Loading this position's level…" },
  "matrix.dialog.readFailed": { zh: "链上读取失败，请关闭弹窗后重新点击该位置重试。", en: "On-chain query failed. Close this dialog and select the position again to retry." },
  "matrix.rule.registration.title": { zh: "注册顺序入位", en: "Position by Registration Order" },
  "matrix.rule.registration.description": { zh: "真实开通取得公排位置，后续升级不重新排位。虚拟点位匹配时跳过。", en: "A real activation assigns a matrix position. Upgrades do not change it. Virtual positions are skipped during matching." },
  "matrix.rule.depth.title": { zh: "订单等级决定接收层", en: "Order Level Determines Recipient Depth" },
  "matrix.rule.depth.description": { zh: "LVn 订单向上寻找第 n 层，接收人须满足对应等级与奖励额度条件。", en: "An LVn order searches upward to depth n. Recipients must meet the corresponding level and reward-cap requirements." },
  "matrix.rule.routing.title": { zh: "未达标按规则分流", en: "Ineligible Rewards Follow Routing Rules" },
  "matrix.rule.routing.description": { zh: "未达到资格的矩阵奖励按规则分流，不保留等待期。", en: "Matrix rewards that do not meet eligibility are routed according to the rules, with no waiting period." },
  "rewards.action.invite": { zh: "我的邀请", en: "My Invitations" },
  "rewards.summary.claimableBnb": { zh: "可领取 BNB", en: "Claimable BNB" },
  "rewards.summary.bnbNote": { zh: "直推、矩阵、团队及最近结束礼池周期；联创奖励按北京时间日期单独查询，不计入此合计", en: "Direct, matrix, team, and latest completed pool rewards. Founder rewards are queried separately by Beijing calendar day and are excluded from this total." },
  "rewards.summary.claimableToken": { zh: "可领取项目代币", en: "Claimable Project Tokens" },
  "rewards.summary.tokenNote": { zh: "羊群分红与礼池各已结算期未领代币合计；不含独立锁仓", en: "Global dividends and unclaimed pool tokens across settled periods, excluding separate vesting." },
  "claim.direct.title": { zh: "领取直推与矩阵奖励", en: "Claim Direct & Matrix Rewards" },
  "claim.direct.intro": { zh: "本次只领取直推与矩阵 BNB，不包含团队、联创、全球分红、礼池或锁仓奖励。共享剩余额度为 0 只会停止新增的共享额度奖励，不影响已入账的可领取余额。", en: "This claims direct and matrix BNB only. Team, founder, global dividend, pool, and vesting rewards are excluded. A zero shared allowance only stops new rewards counted toward that cap; it does not block rewards already credited for claiming." },
  "claim.direct.direct": { zh: "直推奖励：", en: "Direct rewards: " },
  "claim.direct.matrix": { zh: "矩阵奖励：", en: "Matrix rewards: " },
  "claim.direct.total": { zh: "合计：", en: "Total: " },
  "claim.direct.ready": { zh: "提交前会重新读取可领取金额；Gas 费另计。", en: "Claimable amounts will be checked again before submission. Gas is additional." },
  "claim.direct.confirm": { zh: "确认领取", en: "Confirm Claim" },
  "claim.global.title": { zh: "领取全球分红代币", en: "Claim Global Dividend Tokens" },
  "claim.global.intro": { zh: "本次只领取全球分红项目代币，不包含世界礼池代币、BNB 奖励或锁仓释放。", en: "This claims global dividend tokens only. World pool tokens, BNB rewards, and vesting releases are excluded." },
  "claim.global.amount": { zh: "当前全球分红可领取：", en: "Claimable global dividends: " },
  "claim.global.ready": { zh: "提交前会重新读取全球分红余额；Gas 费另计。", en: "The global dividend balance will be checked again before submission. Gas is additional." },
  "claim.global.checking": { zh: "正在核对网络、钱包和全球分红余额…", en: "Checking network, wallet, and global dividend balance…" },
  "claim.global.walletReview": { zh: "将领取 {amount}。请在钱包中核对并手动确认，Gas 费另计。", en: "You are claiming {amount}. Review and confirm in your wallet. Gas is additional." },
  "claim.global.submitted": { zh: "交易已提交，等待 BSC 确认：{hash}", en: "Transaction submitted. Awaiting BSC confirmation: {hash}" },
  "claim.global.waiting": { zh: "等待链上确认…", en: "Waiting for on-chain confirmation…" },
  "claim.global.success": { zh: "全球分红代币领取成功，正在刷新链上状态。", en: "Global dividend tokens claimed. Refreshing on-chain status." },
  "claim.global.cancelled": { zh: "你已在钱包中取消本次领取。", en: "You cancelled this claim in your wallet." },
  "claim.global.failed": { zh: "领取失败，请刷新后重试。", en: "Claim failed. Refresh and try again." },
  "claim.shared.checking": { zh: "核对中…", en: "Checking…" },
  "claim.shared.walletConfirm": { zh: "等待钱包确认…", en: "Waiting for wallet confirmation…" },
  "claim.shared.noWallet": { zh: "请先连接钱包并读取主网数据。", en: "Connect your wallet and load mainnet data first." },
  "claim.shared.walletRequired": { zh: "请先连接钱包。", en: "Connect your wallet first." },
  "claim.shared.wrongNetwork": { zh: "请在钱包中手动切换到 BSC 主网。", en: "Switch to BSC mainnet in your wallet." },
  "claim.shared.accountChanged": { zh: "钱包账户已变化，请重新连接。", en: "The wallet account changed. Reconnect your wallet." },
  "claim.shared.noDirect": { zh: "当前没有可领取的直推或矩阵 BNB。额度耗尽不影响已入账奖励；请查看链上可领取余额。", en: "No direct or matrix BNB is currently claimable. An exhausted allowance does not affect rewards already credited; check the on-chain claimable balance." },
  "claim.shared.noGlobal": { zh: "当前没有可领取的全球分红代币。", en: "No global dividend tokens are currently claimable." },
  "claim.direct.checking": { zh: "正在核对网络、钱包和可领取余额…", en: "Checking network, wallet, and claimable balance…" },
  "claim.direct.walletReview": { zh: "将领取直推 {direct} + 矩阵 {matrix}。请在钱包中核对并手动确认，Gas 费另计。", en: "Claiming direct {direct} + matrix {matrix}. Review and confirm in your wallet. Gas is additional." },
  "claim.direct.submitted": { zh: "交易已提交，等待 BSC 确认：{hash}", en: "Transaction submitted. Awaiting BSC confirmation: {hash}" },
  "claim.direct.waiting": { zh: "等待链上确认…", en: "Waiting for on-chain confirmation…" },
  "claim.direct.success": { zh: "直推与矩阵奖励领取成功，正在刷新链上状态。", en: "Direct and matrix rewards claimed. Refreshing on-chain status." },
  "claim.direct.cancelled": { zh: "你已在钱包中取消本次领取。", en: "You cancelled this claim in your wallet." },
  "claim.direct.failed": { zh: "领取失败，请刷新后重试。", en: "Claim failed. Refresh and try again." },
  "founder.title": { zh: "按日查看联创奖励", en: "Founder Rewards by Day" },
  "founder.intro": { zh: "联创日按北京时间 08:00 切分。打开后自动扫描最近 30 个已结束日期；奖励仍需按日分别确认领取。", en: "Founder days run from 08:00 Beijing time. The latest 30 completed days are scanned automatically; rewards must be claimed separately for each day." },
  "founder.scan": { zh: "重新扫描最近30天", en: "Rescan Last 30 Days" },
  "founder.scan.ready": { zh: "准备扫描…", en: "Ready to scan…" },
  "founder.scan.running": { zh: "正在扫描最近 {count} 个已结束日期…", en: "Scanning the latest {count} completed days…" },
  "founder.scan.progress": { zh: "扫描进度 {completed}/{total}…发现 {count} 天有可领奖励", en: "Scan progress {completed}/{total}… rewards found for {count} days" },
  "founder.scan.complete": { zh: "扫描完成：{count} 天可领，合计 {amount}{failed}", en: "Scan complete: {count} claimable days, total {amount}{failed}" },
  "founder.scan.failedDays": { zh: "；{count} 天查询失败。", en: "; {count} days could not be queried." },
  "founder.results.unavailable": { zh: "链上查询暂不可用，请稍后重试。", en: "On-chain data is temporarily unavailable. Try again later." },
  "founder.results.empty": { zh: "最近30个已结束日期暂无可领取的联创奖励。", en: "No founder rewards are claimable for the latest 30 completed days." },
  "founder.period": { zh: "北京时间 {start} 08:00 至 {end} 08:00", en: "Beijing time {start} 08:00–{end} 08:00" },
  "founder.periodAmount": { zh: "北京时间 {start} 08:00 至 {end} 08:00 · {amount}", en: "Beijing time {start} 08:00–{end} 08:00 · {amount}" },
  "founder.selectDay": { zh: "选择领取", en: "Select to Claim" },
  "founder.earlier": { zh: "查询更早日期", en: "Check an Earlier Date" },
  "founder.dateLabel": { zh: "联创日期（北京时间，按每日 08:00 起算）", en: "Founder date (Beijing time, each day starts at 08:00)" },
  "founder.lookup": { zh: "查询所选日期", en: "Check Selected Date" },
  "founder.status.initial": { zh: "选择日期后查询结算状态和可领金额。", en: "Select a date to check settlement status and claimable amount." },
  "founder.status.dateChanged": { zh: "日期已更改，请重新查询该日链上状态。", en: "Date changed. Check the on-chain status for this date again." },
  "founder.status.invalidDate": { zh: "请选择一个已结束的北京时间联创日期。", en: "Select a completed founder date in Beijing time." },
  "founder.status.reading": { zh: "正在读取该日链上结算状态…", en: "Loading on-chain settlement status for this date…" },
  "founder.status.notSettled": { zh: "北京时间 {start} 08:00 至 {end} 08:00：该日尚未完成链上结算，暂不可领取。", en: "Beijing time {start} 08:00–{end} 08:00: settlement is not complete yet; rewards cannot be claimed." },
  "founder.status.zero": { zh: "北京时间 {start} 08:00 至 {end} 08:00：已结算，你当前可领金额为 0 BNB（可能未达资格或已领取）。", en: "Beijing time {start} 08:00–{end} 08:00: settled. Your claimable amount is 0 BNB (you may be ineligible or have already claimed)." },
  "founder.status.claimable": { zh: "北京时间 {start} 08:00 至 {end} 08:00：已结算，资格人数 {count}，你可领取 {amount}。", en: "Beijing time {start} 08:00–{end} 08:00: settled with {count} eligible users. You can claim {amount}." },
  "founder.status.queryFailed": { zh: "查询失败，请重试。", en: "Query failed. Try again." },
  "founder.status.checkFirst": { zh: "请先查询当前选择日期的链上状态。", en: "Check the on-chain status for the selected date first." },
  "founder.status.noClaimable": { zh: "该日期当前没有已结算且可领取的联创奖励，请重新查询。", en: "No settled, claimable founder reward for this date. Check again." },
  "founder.status.submitted": { zh: "交易已提交，等待 BSC 确认：{hash}", en: "Transaction submitted. Awaiting BSC confirmation: {hash}" },
  "founder.status.waiting": { zh: "等待链上确认…", en: "Waiting for on-chain confirmation…" },
  "founder.status.success": { zh: "联创奖励领取成功，正在刷新链上状态。", en: "Founder reward claimed. Refreshing on-chain status." },
  "founder.status.cancelled": { zh: "你已在钱包中取消本次领取。", en: "You cancelled this claim in your wallet." },
  "founder.claim.confirm": { zh: "确认领取该日奖励", en: "Confirm Claim for This Day" },
  "founder.status.selectedClaim": { zh: "北京时间 {start} 08:00 至 {end} 08:00：已结算，你可领取 {amount}。请在下方确认领取。", en: "Beijing time {start} 08:00–{end} 08:00: settled. You can claim {amount}. Confirm below." },
  "founder.status.walletReview": { zh: "请在钱包弹窗中核对北京时间 {start} 08:00 至 {end} 08:00 的 {amount} 及 Gas，并手动确认。", en: "Review {amount} for Beijing time {start} 08:00–{end} 08:00 and gas in your wallet, then confirm manually." },
  "founder.status.submitted": { zh: "交易已提交，等待 BSC 确认：{hash}", en: "Transaction submitted. Awaiting BSC confirmation: {hash}" },
  "founder.status.success": { zh: "联创奖励领取成功，正在刷新链上状态。", en: "Founder reward claimed. Refreshing on-chain status." },
  "founder.status.cancelled": { zh: "你已在钱包中取消本次领取。", en: "You cancelled this claim in your wallet." },
  "founder.status.claimFailed": { zh: "领取失败，请刷新后重试。", en: "Claim failed. Refresh and try again." },
  "founder.status.checkingWallet": { zh: "核对中…", en: "Checking…" },
  "founder.status.walletConfirm": { zh: "等待钱包确认…", en: "Waiting for wallet confirmation…" },
  "founder.status.waitingChain": { zh: "等待链上确认…", en: "Waiting for on-chain confirmation…" },
  "rewards.filter.all": { zh: "全部奖励", en: "All Rewards" },
  "rewards.filter.bnb": { zh: "BNB 奖励", en: "BNB Rewards" },
  "rewards.filter.token": { zh: "代币奖励", en: "Token Rewards" },
  "rewards.filter.lock": { zh: "锁仓释放", en: "Vesting" },
  "rewards.filter.founderBenefit": { zh: "联创福利", en: "Founder Benefit" },
  "benefit.description": { zh: "每位符合资格的联创可领取一次 50 万项目代币，限量 88 份，以链上成功领取顺序为准。", en: "Eligible founders can claim 500,000 project tokens once. Limited to 88 successful claims." },
  "benefit.balance": { zh: "福利池可用余额", en: "Available pool balance" },
  "benefit.remaining": { zh: "剩余份额", en: "Remaining shares" },
  "benefit.qualification": { zh: "我的联创资格", en: "Founder eligibility" },
  "benefit.qualified": { zh: "已具备资格", en: "Eligible founder" },
  "benefit.notQualified": { zh: "还不是联创", en: "Not a founder" },
  "benefit.connect": { zh: "请先连接钱包。", en: "Connect your wallet first." },
  "benefit.notConfigured": { zh: "福利池尚未配置或部署，暂不可领取。", en: "The benefit pool is not configured or deployed." },
  "benefit.invalidConfig": { zh: "合约地址配置无效或合约不存在，暂不可领取。", en: "The contract configuration is invalid or not deployed." },
  "benefit.bindingMismatch": { zh: "福利池与当前金库、代币或联创合约不匹配，暂不可领取。", en: "The pool does not match the configured vault, token, or founder registry." },
  "benefit.businessNotReady": { zh: "业务尚未初始化或开放，暂不可领取。", en: "Business is not initialized or open." },
  "benefit.wrongNetwork": { zh: "请切换至 BSC 主网。", en: "Switch to BSC Mainnet." },
  "benefit.readFailed": { zh: "福利池读取失败，请刷新重试；读取失败不代表余额为零。", en: "Could not read the benefit pool. A read failure does not mean a zero balance." },
  "benefit.loading": { zh: "正在读取链上福利状态…", en: "Loading benefit status…" },
  "benefit.ready": { zh: "符合领取条件，请在钱包中确认交易并核对 Gas。", en: "Eligible to claim. Review the transaction and gas in your wallet." },
  "benefit.notFounder": { zh: "你还不是联创，暂不可领取。", en: "You are not a founder and cannot claim." },
  "benefit.claimed": { zh: "你已领取过联创福利。", en: "You have already claimed this benefit." },
  "benefit.soldOut": { zh: "88 份福利已全部领完。", en: "All 88 shares have been claimed." },
  "benefit.insufficient": { zh: "福利池资金不足，暂不可领取。", en: "The pool does not have enough funded tokens." },
  "benefit.migration": { zh: "业务迁移期间暂不可领取。", en: "Claims are unavailable during migration." },
  "benefit.pending": { zh: "交易状态待确认，请刷新核对，暂不可重复领取。", en: "Transaction confirmation is pending. Refresh to check; do not retry." },
  "benefit.confirmed": { zh: "联创福利领取已确认。", en: "Founder benefit claim confirmed." },
  "benefit.failed": { zh: "领取交易失败，请刷新后重试。", en: "Claim transaction failed. Refresh before retrying." },
  "benefit.cancelled": { zh: "你已取消钱包确认。", en: "Wallet confirmation cancelled." },
  "benefit.storage": { zh: "无法保存交易状态，暂不可发起领取。", en: "Cannot save transaction tracking; claim is disabled." },
  "benefit.claim": { zh: "领取 50 万代币", en: "Claim 500,000 tokens" },
  "benefit.refresh": { zh: "刷新状态", en: "Refresh" },
  "benefitFund.title": { zh: "增加奖池（非质押）", en: "Fund Pool (Not Staking)" },
  "benefitFund.intro": { zh: "为联创福利池注入项目代币，不会获得质押收益。", en: "Fund the founder benefit pool with project tokens. This is not staking." },
  "benefitFund.amount": { zh: "注资数量", en: "Funding amount" },
  "benefitFund.token": { zh: "项目代币", en: "Project token" },
  "benefitFund.notice": { zh: "注资不可撤回，非质押。请先授权，再通过福利池 fund() 注资；直接转入不会入账。实际到账可能因代币税少于输入数量；为防超限，输入数量不可超过累计剩余额度。", en: "Funding is irreversible and is not staking. Approve, then fund the pool; direct transfers are not credited. Transfer tax may reduce the received amount. The requested amount cannot exceed the remaining cumulative cap." },
  "benefitFund.viewTx": { zh: "查看链上交易", en: "View transaction" },
  "benefitFund.close": { zh: "关闭", en: "Close" },
  "benefitFund.check": { zh: "核对状态", en: "Check status" },
  "benefitFund.next": { zh: "检查并继续", en: "Check and continue" },
  "benefitFund.confirm": { zh: "确认注资", en: "Confirm funding" },
  "benefitFund.context": { zh: "钱包余额：{balance} · 累计可注资剩余：{remaining}", en: "Wallet balance: {balance} · Remaining funding cap: {remaining}" },
  "benefitFund.invalidAmount": { zh: "请输入大于零的数量，最多 18 位小数，不支持科学计数法。", en: "Enter a positive amount with at most 18 decimal places; scientific notation is not supported." },
  "benefitFund.insufficientBalance": { zh: "钱包代币余额不足。", en: "Insufficient token balance." },
  "benefitFund.capExceeded": { zh: "输入数量超过累计剩余注资上限。", en: "Amount exceeds the remaining cumulative funding cap." },
  "benefitFund.nodeBehind": { zh: "钱包节点尚未同步授权区块，请稍后核对状态。", en: "The wallet node has not indexed the approval block. Check again later." },
  "benefitFund.checking": { zh: "正在核对钱包、合约和注资额度…", en: "Checking wallet, contracts, and funding capacity…" },
  "benefitFund.approvalWallet": { zh: "请在钱包中确认精确授权。", en: "Confirm the exact token approval in your wallet." },
  "benefitFund.approvalReady": { zh: "授权已确认。请点击“检查并继续”模拟注资。", en: "Approval confirmed. Select Check and continue to simulate funding." },
  "benefitFund.approvalInsufficient": { zh: "交易已确认，但当前授权不足；请检查代币后重新核对。", en: "Transaction confirmed, but the current allowance is insufficient. Check the token." },
  "benefitFund.preview": { zh: "模拟结果：从钱包转出 {requested}，预计入账 {received}。确认不可撤回后，再点击“确认注资”。实际到账以链上事件为准。", en: "Simulation: send {requested}, estimated credited {received}. Funding is irreversible. Select Confirm funding to proceed; actual credited amount is determined on-chain." },
  "benefitFund.previewChanged": { zh: "模拟到账数量已变化，请重新核对后确认。", en: "The simulated credited amount changed. Review and confirm again." },
  "benefitFund.fundingWallet": { zh: "请在钱包中确认福利池注资交易。", en: "Confirm the pool funding transaction in your wallet." },
  "benefitFund.pending": { zh: "交易尚未确认，请核对状态，勿重复提交。", en: "Transaction pending. Check status and do not resubmit." },
  "benefitFund.unknown": { zh: "交易状态不明，请先检查钱包记录和区块浏览器，勿重复提交。", en: "Transaction status is unknown. Check your wallet and explorer; do not resubmit." },
  "benefitFund.review": { zh: "交易已确认但入账记录未能核实，请检查链上记录，勿重复提交。", en: "Transaction confirmed but funding records could not be verified. Inspect the chain; do not resubmit." },
  "benefitFund.success": { zh: "注资已确认，实际入账 {amount}。", en: "Funding confirmed. Actual credited: {amount}." },
  "benefitFund.failed": { zh: "交易失败；若授权已成功，授权可能仍然有效，请在钱包中核对。", en: "Transaction failed. Any previous approval may remain active; check your wallet." },
  "benefitFund.cancelled": { zh: "你已取消钱包操作；若之前已授权，授权可能仍然有效。", en: "Wallet request cancelled. Any previous approval may remain active." },
  "benefitFund.storage": { zh: "无法保存交易记录，已停止操作。", en: "Transaction tracking is unavailable. Operation stopped." },
  "benefitFund.accountChanged": { zh: "钱包账户或网络已变化，请重新核对。", en: "Wallet account or network changed. Check again." },
  "benefitFund.readFailed": { zh: "读取或模拟失败，请核对合约和代币后重试。", en: "Read or simulation failed. Check the contracts and token." },
  "rewards.vesting.title": { zh: "每笔独立锁仓，按批次释放", en: "Orders Vest Separately, Released in Batches" },
  "rewards.vesting.description": { zh: "订单 10% 回购锁仓，先锁 15 天，再分 20 天释放；每天释放该批代币数量的 5%。另列 5% 回购销毁，不作为领取奖励。", en: "Ten percent of each order is used to buy tokens for the payer and vested separately: a 15-day lock, followed by 20 days of linear release at 5% of that batch per day. Another 5% is used for buyback and burn and is not a claimable reward." },
  "rewards.vesting.details": { zh: "查看释放说明", en: "View Vesting Details" },
  "pools.clock.title": { zh: "昼夜双场", en: "Twice-Daily Pools" },
  "pools.clock.releaseNote": { zh: "北京时间 · 各子池每期释放可分配余额的 5%", en: "Beijing time · 5% of each pool's distributable balance is released per period" },
  "pools.clock.countdownLabel": { zh: "距下次结算", en: "Until Next Settlement" },
  "pools.action.rules": { zh: "结算与领取说明", en: "Settlement & Claiming Guide" },
  "pools.source.title": { zh: "礼池资金，从哪里来？", en: "Where Do Pool Funds Come From?" },
  "pools.source.description": { zh: "礼池资金包括订单金额的 25%、进入金库的税收补足手续费储备后剩余部分的 50%，以及按规则分流的奖励；三个子池按 50% / 30% / 20% 分配。", en: "Pool funding includes 25% of each order, 50% of vault tax remaining after the fee reserve is replenished, and rewards routed under the rules. The three pools split 50% / 30% / 20%." },
  "pools.source.levels": { zh: "查看开通等级", en: "View Activation Levels" },
  "dialog.poolGuide.title": { zh: "当前开放范围", en: "Current Scope" },
  "dialog.poolGuide.body": { zh: "七阶购买、复投及奖励领取均按链上状态执行，交易由钱包确认；礼池结算需手动触发。", en: "Level purchases, reinvestments, and reward claims follow on-chain state and are confirmed in your wallet. Pool settlement must be triggered manually." },
  "pools.name.5": { zh: "丰礼", en: "Abundance" },
  "pools.name.6": { zh: "盛礼", en: "Prosperity" },
  "pools.name.7": { zh: "尊礼", en: "Honor" },
  "pools.card.share": { zh: "分池比例", en: "Pool Share" },
  "pools.card.bnbUnallocated": { zh: "BNB 未分配余额", en: "Unallocated BNB" },
  "pools.card.tokenUnallocated": { zh: "代币未分配余额", en: "Unallocated Tokens" },
  "pools.card.eligibleCount": { zh: "最近期资格人数", en: "Eligible Users · Latest Period" },
  "pools.card.myBnb": { zh: "我的 BNB 可领", en: "My Claimable BNB" },
  "pools.card.myToken": { zh: "我的代币可领（各期合计）", en: "My Claimable Tokens · All Periods" },
  "pools.card.tokenClaimPeriods": { zh: "按期领取代币（{count} 期）", en: "Claim Tokens by Period ({count})" },
  "pools.card.levelRequirement": { zh: "等级门槛", en: "Level Requirement" },
  "pools.card.levelMet": { zh: "✓ 已达标", en: "✓ Eligible" },
  "pools.card.levelNeeded": { zh: "需要 LV", en: "Requires LV" },
  "pools.card.noBnb": { zh: "暂无 BNB 可领", en: "No BNB to Claim" },
  "pools.card.claimBnb": { zh: "领取本期 BNB", en: "Claim This Period's BNB" },
  "pools.card.noToken": { zh: "暂无代币可领", en: "No Tokens to Claim" },
  "pools.card.claimToken": { zh: "领取本期代币", en: "Claim This Period's Tokens" },
  "pools.batch.none": { zh: "暂无本期 BNB 可批量领取", en: "No BNB Available for Batch Claim" },
  "pools.batch.claim": { zh: "领取本期全部 BNB", en: "Claim All BNB This Period" },
  "pool.claim.shared.noWallet": { zh: "请先连接钱包并读取主网数据。", en: "Connect your wallet and load mainnet data first." },
  "pool.claim.batch.none": { zh: "最近已结束周期没有可批量领取的 BNB 礼池奖励。", en: "No claimable pool BNB is available for the latest completed period." },
  "pool.claim.batch.title": { zh: "批量领取礼池 BNB", en: "Batch Claim Pool BNB" },
  "pool.claim.batch.intro": { zh: "本次一笔交易领取最近已结束周期中所有有余额的礼池 BNB；不包含代币奖励或更早周期。", en: "This transaction claims BNB from all pools with a balance in the latest completed period. Tokens and earlier periods are excluded." },
  "pool.claim.batch.total": { zh: "合计：{amount}", en: "Total: {amount}" },
  "pool.claim.batch.ready": { zh: "提交前会重新核对各池金额和周期；Gas 费另计。", en: "Pool amounts and period will be rechecked before submission. Gas is additional." },
  "pool.claim.batch.confirm": { zh: "确认批量领取", en: "Confirm Batch Claim" },
  "pool.claim.batch.checking": { zh: "正在核对网络、钱包和礼池数据…", en: "Checking network, wallet, and pool data…" },
  "pool.claim.batch.periodChanged": { zh: "礼池周期已切换，已刷新数据，请重新打开批量领取。", en: "The pool period changed. Data was refreshed; reopen the batch claim." },
  "pool.claim.batch.noBalance": { zh: "各池在最近已结束周期均没有可领取的 BNB。", en: "No BNB is claimable from any pool in the latest completed period." },
  "pool.claim.batch.review": { zh: "将领取：{details}。合计 {amount}。请在钱包中手动确认，Gas 费另计。", en: "Claiming: {details}. Total {amount}. Confirm manually in your wallet. Gas is additional." },
  "pool.claim.batch.submitted": { zh: "交易已提交，等待 BSC 确认：{hash}", en: "Transaction submitted. Awaiting BSC confirmation: {hash}" },
  "pool.claim.batch.waiting": { zh: "等待链上确认…", en: "Waiting for on-chain confirmation…" },
  "pool.claim.batch.success": { zh: "批量领取礼池 BNB 成功，正在刷新链上状态。", en: "Pool BNB batch claimed. Refreshing on-chain status." },
  "pool.claim.batch.cancelled": { zh: "你已在钱包中取消本次批量领取。", en: "You cancelled this batch claim in your wallet." },
  "pool.claim.batch.failed": { zh: "批量领取失败，请刷新后重试。", en: "Batch claim failed. Refresh and try again." },
  "pool.claim.single.title": { zh: "领取 LV{level} {pool}池{asset}", en: "Claim LV{level} {pool} Pool {asset}" },
  "pool.claim.single.assetToken": { zh: "项目代币", en: "Project Tokens" },
  "pool.claim.single.assetBnb": { zh: "BNB", en: "BNB" },
  "pool.claim.single.intro": { zh: "本次仅领取最近已结束周期的 LV{level} {pool}池{asset}，更早周期不包含在内。", en: "This claims LV{level} {pool} Pool {asset} for the latest completed period only. Earlier periods are excluded." },
  "pool.claim.single.epoch": { zh: "周期编号：", en: "Period: " },
  "pool.claim.single.amount": { zh: "可领取：", en: "Claimable: " },
  "pool.claim.single.ready": { zh: "提交前会重新读取该池本周期余额；Gas 费另计。", en: "This pool's balance for the period will be checked again before submission. Gas is additional." },
  "pool.claim.single.confirm": { zh: "确认领取", en: "Confirm Claim" },
  "pool.claim.single.periodChanged": { zh: "礼池周期数据已变化，请刷新后重试。", en: "Pool period data changed. Refresh and try again." },
  "pool.claim.single.empty": { zh: "该池本周期没有可领取奖励。", en: "No rewards are claimable from this pool for the period." },
  "pool.claim.single.invalid": { zh: "钱包或礼池参数无效，请刷新后重试。", en: "Invalid wallet or pool parameters. Refresh and try again." },
  "pool.claim.single.notSettled": { zh: "该池该周期尚未结算或没有可领取余额，请刷新后重试。", en: "This pool period is unsettled or has no claimable balance. Refresh and try again." },
  "pool.claim.batch.walletChanged": { zh: "钱包账户已变化，请重新连接并刷新数据。", en: "The wallet account changed. Reconnect and refresh the data." },
  "pool.claim.single.review": { zh: "将领取 {amount}。请在钱包中核对并手动确认，Gas 费另计。", en: "Claiming {amount}. Review and confirm in your wallet. Gas is additional." },
  "pool.claim.single.submitted": { zh: "交易已提交，等待 BSC 确认：{hash}", en: "Transaction submitted. Awaiting BSC confirmation: {hash}" },
  "pool.claim.single.waiting": { zh: "等待链上确认…", en: "Waiting for on-chain confirmation…" },
  "pool.claim.single.success": { zh: "礼池奖励领取成功，正在刷新链上状态。", en: "Pool reward claimed. Refreshing on-chain status." },
  "pool.claim.single.cancelled": { zh: "你已在钱包中取消本次领取。", en: "You cancelled this claim in your wallet." },
  "pool.claim.single.failed": { zh: "领取失败，请刷新后重试。", en: "Claim failed. Refresh and try again." },
  "pools.status.latestClosed": { zh: "最近已结束周期 · 链上读取", en: "Latest Completed Period · On-chain Data" },
  "pools.status.connect": { zh: "连接钱包后读取礼池状态", en: "Connect Wallet to Load Pool Status" },
  "pools.status.connectBody": { zh: "连接钱包后读取礼池状态。", en: "Connect your wallet to load pool status." },
  "pools.status.loading": { zh: "正在读取礼池状态…", en: "Loading pool status…" },
  "rewards.records.connect": { zh: "连接钱包后读取奖励余额。", en: "Connect your wallet to load reward balances." },
  "rewards.records.loading": { zh: "正在读取奖励数据…", en: "Loading reward data…" },
  "rewards.records.empty": { zh: "当前筛选没有对应奖励。", en: "No rewards match the selected filter." },
  "rewards.record.directMatrix": { zh: "直推 + 矩阵奖励", en: "Direct + Matrix Rewards" },
  "rewards.record.directMatrixNote": { zh: "直推 {direct} · 矩阵 {matrix}", en: "Direct {direct} · Matrix {matrix}" },
  "rewards.record.team": { zh: "团队奖励", en: "Team Rewards" },
  "rewards.record.teamNote": { zh: "团队 BNB", en: "Team BNB" },
  "claim.team.title": { zh: "领取团队奖励", en: "Claim Team Rewards" },
  "claim.team.intro": { zh: "本次只领取团队 BNB，不包含直推、矩阵、联创、全球分红、礼池或锁仓奖励。", en: "This claims team BNB only. Direct, matrix, founder, global dividend, pool, and vesting rewards are excluded." },
  "claim.team.amount": { zh: "当前团队可领取：", en: "Claimable team rewards: " },
  "claim.team.none": { zh: "当前没有可领取的团队 BNB。", en: "No team BNB is currently claimable." },
  "claim.team.ready": { zh: "提交前会重新读取团队可领取金额；Gas 费另计。", en: "The claimable team amount will be checked again before submission. Gas is additional." },
  "claim.team.checking": { zh: "正在核对网络、钱包和团队可领取余额…", en: "Checking network, wallet, and claimable team balance…" },
  "claim.team.walletReview": { zh: "将领取团队奖励 {amount}。请在钱包中核对并手动确认，Gas 费另计。", en: "Claiming team rewards of {amount}. Review and confirm in your wallet. Gas is additional." },
  "claim.team.submitted": { zh: "交易已提交，等待 BSC 确认：{hash}", en: "Transaction submitted. Awaiting BSC confirmation: {hash}" },
  "claim.team.waiting": { zh: "等待链上确认…", en: "Waiting for on-chain confirmation…" },
  "claim.team.success": { zh: "团队奖励领取成功，正在刷新链上状态。", en: "Team rewards claimed. Refreshing on-chain status." },
  "claim.team.cancelled": { zh: "你已在钱包中取消本次领取。", en: "You cancelled this claim in your wallet." },
  "claim.team.failed": { zh: "领取失败，请刷新后重试。", en: "Claim failed. Refresh and try again." },
  "rewards.record.founder": { zh: "联创奖励", en: "Founder Rewards" },
  "rewards.record.founderNote": { zh: "按北京时间 08:00 切分日期查询", en: "Query by day, split at 08:00 Beijing time" },
  "rewards.record.global": { zh: "全球分红", en: "Global Dividends" },
  "rewards.record.tokenNote": { zh: "项目代币", en: "Project Tokens" },
  "rewards.record.poolName": { zh: "LV{level} 世界奖池", en: "LV{level} World Pool" },
  "rewards.record.periodSettled": { zh: "最近结束期 · 已结算", en: "Latest Completed Period · Settled" },
  "rewards.record.poolAllPeriods": { zh: "各已结算期未领合计", en: "Unclaimed Total Across Settled Periods" },
  "rewards.record.periodPending": { zh: "最近结束期 · 未结算", en: "Latest Completed Period · Pending Settlement" },
  "rewards.record.goPool": { zh: "去三羊礼池领取", en: "Go to Gift Pools" },
  "rewards.record.goPoolStatus": { zh: "前往三羊礼池查看本期领取", en: "View this period's claim in Gift Pools" },
  "rewards.record.queryDay": { zh: "按日查看", en: "Query by Day" },
  "rewards.record.queryDayStatus": { zh: "选择日期查询可领金额", en: "Select a date to check claimable amount" },
  "rewards.record.onchainClaimable": { zh: "链上可领取余额", en: "On-chain Claimable Balance" },
  "rewards.record.onchainBalance": { zh: "链上余额", en: "On-chain Balance" },
  "rewards.record.claim": { zh: "领取", en: "Claim" },
  "rewards.record.none": { zh: "暂无可领", en: "Nothing to Claim" },
  "rewards.lock.connect": { zh: "连接钱包后读取链上锁仓批次。", en: "Connect your wallet to load on-chain vesting batches." },
  "rewards.lock.toolbar": { zh: "我的批次 · 可领取金额以链上实时状态为准。", en: "My batches · Claimable amounts reflect live on-chain status." },
  "rewards.lock.refresh": { zh: "刷新订单", en: "Refresh Orders" },
  "rewards.lock.scanReady": { zh: "准备读取链上订单索引…", en: "Preparing to load the on-chain order index…" },
  "rewards.lock.scanLoading": { zh: "正在读取我的批次…", en: "Loading my batches…" },
  "rewards.lock.scanSummary": { zh: "共 {total} 笔 · 第 {page} / {pages} 页", en: "{total} orders · Page {page} of {pages}" },
  "rewards.lock.scanFailed": { zh: "订单索引读取失败：{detail}。请确认 Manager 已部署新版分页接口；本次失败不代表没有订单。", en: "Could not load the order index: {detail}. Check that Manager has the latest paging interface; this does not mean there are no orders." },
  "rewards.lock.queryFailed": { zh: "链上订单查询失败，请刷新重试。", en: "On-chain order query failed. Refresh and try again." },
  "rewards.lock.pageLoading": { zh: "正在读取本页锁仓状态…", en: "Loading vesting status for this page…" },
  "rewards.lock.empty": { zh: "暂无锁仓批次。", en: "No vesting batches yet." },
  "rewards.lock.emptyPage": { zh: "本页没有属于当前钱包的有效锁仓批次。", en: "No valid vesting batches for this wallet on this page." },
  "rewards.lock.pageLabel": { zh: "第 {page} / {pages} 页 · {total} 笔订单", en: "Page {page} of {pages} · {total} orders" },
  "rewards.lock.previous": { zh: "更新批次", en: "Previous Batch" },
  "rewards.lock.earlier": { zh: "更早批次", en: "Earlier Batches" },
  "rewards.lock.orderTitle": { zh: "订单 #{id} · 锁仓批次", en: "Order #{id} · Vesting Batch" },
  "rewards.lock.readFailed": { zh: "状态读取失败，可刷新重试", en: "Could not load status. Refresh to retry." },
  "rewards.lock.invested": { zh: "投入", en: "Invested" },
  "rewards.lock.claimed": { zh: "已领", en: "Claimed" },
  "rewards.lock.awaitBuyback": { zh: "等待回购执行", en: "Awaiting Buyback" },
  "rewards.lock.pendingBuyback": { zh: "待回购", en: "Pending Buyback" },
  "rewards.lock.pending": { zh: "待处理", en: "Pending" },
  "rewards.lock.claim": { zh: "领取", en: "Claim" },
  "rewards.lock.claimPrompt": { zh: "请在钱包确认订单 #{id} 领取 {amount}，并核对 Gas。", en: "Confirm the claim of {amount} for order #{id} in your wallet and review the gas fee." },
  "rewards.lock.claimSuccess": { zh: "订单 #{id} 锁仓代币领取成功。", en: "Vested tokens for order #{id} claimed successfully." },
  "rewards.lock.claimFailed": { zh: "锁仓领取失败。", en: "Vesting claim failed." },
  "rewards.lock.claimCancelled": { zh: "你已在钱包中取消本次领取。", en: "You cancelled this claim in your wallet." },
  "rewards.lock.claimInvalid": { zh: "该批次当前无可领取金额或不属于当前钱包。", en: "This batch has no claimable amount or does not belong to the current wallet." },
  "rewards.lock.notClaimable": { zh: "暂不可领", en: "Not Claimable" },
  "rewards.lock.countdownLocked": { zh: "锁仓中 · {time}后释放", en: "Locked · releases in {time}" },
  "rewards.lock.countdownReleasing": { zh: "释放中 · {time}后完成", en: "Releasing · completes in {time}" },
  "rewards.lock.countdownComplete": { zh: "释放完成", en: "Vesting Complete" },
  "rewards.lock.days": { zh: "天", en: "d" },
  "lock.buyback.loading": { zh: "正在读取全网回购进度…", en: "Loading global buyback progress…" },
  "lock.buyback.title": { zh: "全网回购进度", en: "Global Buyback Progress" },
  "lock.buyback.status.pendingAuto": { zh: "待自动回购", en: "Awaiting Automatic Buyback" },
  "lock.buyback.status.waitingTrigger": { zh: "等待触发", en: "Awaiting Trigger" },
  "lock.buyback.status.smallScheduled": { zh: "小额回购已排期", en: "Small-Amount Buyback Scheduled" },
  "lock.buyback.status.accumulating": { zh: "队列累计中", en: "Queue Accumulating" },
  "lock.buyback.status.preparing": { zh: "自动服务准备中", en: "Automatic Service Preparing" },
  "lock.buyback.serviceReady": { zh: "自动服务就绪", en: "Automatic Service Ready" },
  "lock.buyback.reserveTitle": { zh: "自动回购手续费储备", en: "Automatic Buyback Fee Reserve" },
  "lock.buyback.reservePending": { zh: "储备未初始化，需补足至目标", en: "Reserve not initialized; target must be funded" },
  "lock.buyback.reserveRefilling": { zh: "储备补充中，自动排期暂停", en: "Reserve refilling; automatic scheduling paused" },
  "lock.buyback.reserveReady": { zh: "手续费储备已就绪", en: "Fee reserve ready" },
  "lock.buyback.rule": { zh: "全网共用队列 · 达到门槛自动回购 · 小额队列满 24 小时排期。", en: "Shared global queue · Buyback triggers at the threshold · Small orders are scheduled after 24 hours." },
  "lock.buyback.fallbackWait": { zh: "备用通道 · {time}后开放", en: "Fallback · Opens in {time}" },
  "lock.buyback.fallbackReady": { zh: "备用通道 · 已开放", en: "Fallback · Available" },
  "lock.buyback.failed": { zh: "全网回购进度读取失败，可刷新重试。", en: "Could not load global buyback progress. Refresh to retry." }
};
let currentLanguage = (() => {
  try { return localStorage.getItem(LANGUAGE_STORAGE_KEY) === "en" ? "en" : "zh"; }
  catch { return "zh"; }
})();
let currentGlobalStatusMessage = "";
let currentGlobalStatusError = false;

function applyLanguage(language) {
  currentLanguage = language === "en" ? "en" : "zh";
  document.documentElement.lang = currentLanguage === "en" ? "en" : "zh-CN";
$$('[data-i18n]').forEach((element) => {
    const translations = NAV_TRANSLATIONS[element.dataset.i18n];
    if (!translations) return;
    let translatedText = translations[currentLanguage];
    if (element.dataset.i18nSeconds !== undefined) translatedText = translatedText.replace("{time}", formatWaitTime(Number(element.dataset.i18nSeconds)));
    element.textContent = translatedText;
  });
  $$('[data-runtime-i18n]').forEach((element) => {
    let values = {};
    try { values = JSON.parse(element.dataset.runtimeValues || "{}"); } catch {}
    element.textContent = runtimeTranslation(element.dataset.runtimeI18n, values);
  });
  renderInviteDynamicText(chainData);
  applyOverviewDynamicLanguage(chainData);
  if (activeView === "levels") renderLevels(chainData);
  if (activeView === "overview") {
    const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
    $$("#home-level-strip [data-tier]").forEach((button) => {
      button.setAttribute("aria-label", t("levels.runtime.viewTier").replace("{tier}", button.dataset.tier));
    });
  }
  if (activeView === "matrix") applyMatrixLanguage();
  if (activeView === "pools") refreshGlobalDividendSettlementStatus();
  if (activeView === "rewards") {
    if (rewardFilter === "founder-benefit") renderFounderBenefit();
    else if (chainData && rewardFilter !== "lock") renderRewards(chainData);
    else if (chainData && rewardFilter === "lock") renderLockRewardsLanguage();
    else if (!chainData) text("#reward-records", NAV_TRANSLATIONS["rewards.records.connect"][currentLanguage]);
  }
  if ($("#founder-funding-dialog")?.open) renderFounderFunding();
  applyFounderDialogLanguage();
  if (activeHelpDialog === "explore") showExploreRulesDialog();
  if (activeHelpDialog === "gameplay") showGameplayGuideDialog();
  if (activeHelpDialog === "allocation") showAllocationDialog();
  if (activeHelpDialog === "quota") showRewardCapDialog();
  if (activeHelpDialog === "reinvest-rules") showReinvestRulesDialog();
  if (activeHelpDialog === "pool-guide") showPoolGuideDialog();
  applyPurchaseDialogLanguage();
  renderPools(chainData);
  renderTaxPoolBalances(chainData?.treasury);
  const pageTitle = $("#current-page");
  if (pageTitle) pageTitle.textContent = currentLanguage === "en" ? TITLES_EN[activeView] : TITLES[activeView];
  const button = $("#language-switch");
  if (button) {
    button.textContent = currentLanguage === "en" ? "EN / 中" : "中 / EN";
    button.setAttribute("aria-label", currentLanguage === "en" ? "Switch to Chinese" : "切换到 English");
    button.title = currentLanguage === "en" ? "Switch to Chinese" : "切换到 English";
  }
  setWalletButton();
  if (currentGlobalStatusMessage) setStatus(currentGlobalStatusMessage, currentGlobalStatusError);
  if (!$("#page-loading")?.hidden) setPageLoading(true, activeView);
  const networkMode = $("#network-mode");
  if (networkMode) {
    const isError = networkMode.textContent.includes("异常") || networkMode.textContent.includes("Error");
    networkMode.textContent = NAV_TRANSLATIONS[isError ? "global.network.error" : "global.network.ready"][currentLanguage];
  }
  applyOrderPurchasePause();
  try { localStorage.setItem(LANGUAGE_STORAGE_KEY, currentLanguage); } catch {}
}

function formatLockCountdown(totalSeconds) {
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const clock = [hours, minutes, seconds].map((part) => String(part).padStart(2, "0")).join(":");
  return days > 0
    ? `${days}${NAV_TRANSLATIONS["rewards.lock.days"][currentLanguage]} ${clock}`
    : clock;
}

function updateLockVestingCountdowns() {
  const now = Math.floor(Date.now() / 1000);
  document.querySelectorAll("[data-lock-release-start][data-lock-release-end]").forEach((element) => {
    const releaseStart = Number(element.dataset.lockReleaseStart);
    const releaseEnd = Number(element.dataset.lockReleaseEnd);
    const key = now < releaseStart
      ? "rewards.lock.countdownLocked"
      : now < releaseEnd
        ? "rewards.lock.countdownReleasing"
        : "rewards.lock.countdownComplete";
    const remaining = now < releaseStart
      ? releaseStart - now
      : now < releaseEnd
        ? releaseEnd - now
        : 0;
    element.textContent = NAV_TRANSLATIONS[key][currentLanguage]
      .replace("{time}", formatLockCountdown(remaining));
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
let matrixPositionOrdering = 0;
let chainDataAccount = "";
let readRequestId = 0;
let activeView = "overview";
let activeHelpDialog = "";
const PAGE_CACHE_TTL_MS = 30000;
const pageDataCache = new Map();
const MANUAL_REFRESH_COOLDOWN_MS = 20000;
let manualRefreshCooldownUntil = 0;
let manualRefreshTimer = null;
let pageRefreshInProgress = false;
let pageRefreshView = "";
let pendingPageRefresh = false;
let pendingPageRefreshForce = false;
let selectedTier = 1;
let rewardFilter = "all";
let founderBenefitSnapshot = null;
let founderBenefitMessage = "";
let founderBenefitLoading = false;
let founderBenefitClaiming = false;
let founderBenefitRequest = 0;
let founderBenefitPendingHash = "";
const founderBenefitPendingMemory = new Map();
let founderFundingBusy = false;
let founderFundingSnapshot = null;
let founderFundingPreview = null;
let founderFundingStatusKey = "checking";
let founderFundingStatusValues = {};
let founderFundingRequest = 0;
let founderFundingBlocked = false;
let founderFundingHash = "";
const founderFundingPendingMemory = new Map();
const matrixNodeCache = new Map();
const matrixNodeRequests = new Map();
const matrixLayerRequests = new Map();
const matrixLoadedLayers = new Set();
const matrixLayerCooldowns = new Map();
const MATRIX_CACHE_TTL_MS = 5 * 60 * 1000;
const MATRIX_LAYER_BATCH_SIZE = 8;
let matrixCacheScope = "";
let matrixLayerLoading = false;
const MATRIX_MAP = { width: 1540, height: 1500, depth: 7, scale: 1 };
let matrixMapRoot = "";
let activeMatrixDialogPosition = "";
let matrixMapSuppressClickUntil = 0;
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
let globalDividendSettlementInProgress = false;
let taxProcessInProgress = false;
let taxRefreshInProgress = false;
let taxRefreshCooldownUntil = 0;
let taxRefreshTimer = null;
let lockPage = 0;
let lockOrderTotal = null;
let lockOrderIds = [];
let lockOrderRows = [];
let lockLoadInProgress = false;
let lockClaimInProgress = false;
let toastTimer;

function text(selector, value) {
  const element = $(selector);
  if (element) element.textContent = value;
}

function applyOrderPurchasePause() {
  const notice = $("#order-pause-notice");
  if (notice) notice.hidden = !CONFIG.orderPurchasesPaused;
  if (!CONFIG.orderPurchasesPaused) {
    const heroButton = $("#hero-activate");
    if (heroButton) {
      heroButton.disabled = false;
      heroButton.textContent = NAV_TRANSLATIONS["home.action.activate"][currentLanguage];
    }
    return;
  }
  $$("[data-action='activate']").forEach((button) => {
    button.disabled = true;
    button.textContent = NAV_TRANSLATIONS["orders.paused"][currentLanguage];
  });
  const reinvest = $("#reinvest-button");
  if (reinvest) {
    reinvest.disabled = true;
    reinvest.textContent = NAV_TRANSLATIONS["orders.reinvestPaused"][currentLanguage];
  }
  const settlementStatus = $("#upgrade-settlement-status");
  if (settlementStatus) {
    settlementStatus.hidden = false;
    settlementStatus.textContent = NAV_TRANSLATIONS["orders.pauseNotice"][currentLanguage];
  }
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

function walletButtonAddress() {
  if (!account) return NAV_TRANSLATIONS["global.wallet.connect"][currentLanguage];
  return window.matchMedia("(max-width: 480px)").matches
    ? `${account.slice(0, 4)}…${account.slice(-3)}`
    : shortAddress(account);
}

function formatBNB(value) {
  return `${Number(ethers.formatEther(value)).toLocaleString("zh-CN", {
    maximumFractionDigits: 4
  })} BNB`;
}

function taxProcessErrorMessage(error) {
  const candidates = [
    error?.data,
    error?.error?.data,
    error?.info?.error?.data,
    error?.info?.error?.error?.data,
    error?.cause?.data
  ];
  const data = candidates.find((value) => typeof value === "string" && /^0x[0-9a-fA-F]{8,}$/.test(value));
  if (data) {
    try {
      const decoded = TAX_PROCESS_ERRORS.parseError(data);
      if (decoded) return `${decoded.name} (${data.slice(0, 10)})`;
    } catch {}
    return `未知自定义错误 (${data.slice(0, 10)})`;
  }
  return error?.shortMessage || error?.reason || error?.message || "未知错误";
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

function localizedGlobalStatus(message) {
  const translations = {
    "请连接钱包后读取链上信息。": "global.status.connect",
    "正在读取 BSC 主网数据…": "global.status.reading",
    "网络不匹配，请在钱包中手动切换到 BSC 主网。": "global.status.networkMismatch",
    "读取节点网络不匹配，请检查 RPC 配置。": "global.status.rpcNetworkMismatch",
    "读取节点未返回最新区块，请刷新重试。": "global.status.latestBlockUnavailable",
    "Vault、Manager 或 Token 地址没有合约代码，请核对主网部署地址。": "global.status.contractCodeMissing",
    "主网合约地址尚未配置并核验，暂不能读取或交易。": "global.status.mainnetNotConfigured",
    "读取失败，请刷新重试。": "global.status.readFailed",
    "钱包未连接": "global.status.notConnected"
  };
  const key = translations[message];
  if (key) return NAV_TRANSLATIONS[key][currentLanguage];
  const connected = message.match(/^已连接 (.+) · BSC 主网 · 区块 (\d+)$/);
  if (connected && currentLanguage === "en") return `Connected ${connected[1]} · BSC Mainnet · Block ${connected[2]}`;
  const connectedEnglish = message.match(/^Connected (.+) · BSC Mainnet · Block (\d+)$/);
  if (connectedEnglish && currentLanguage === "zh") return `已连接 ${connectedEnglish[1]} · BSC 主网 · 区块 ${connectedEnglish[2]}`;
  return message;
}

function setStatus(message, error = false) {
  currentGlobalStatusMessage = message;
  currentGlobalStatusError = error;
  const displayMessage = localizedGlobalStatus(message);
  text("#chain-status", displayMessage);
  text("#account-status", displayMessage);
  text("#network-mode", NAV_TRANSLATIONS[error ? "global.network.error" : "global.network.ready"][currentLanguage]);
}

function setPageLoading(loading, view = activeView) {
  const indicator = $("#page-loading");
  if (!indicator) return;
  indicator.hidden = !loading;
  if (loading) {
    const pageName = currentLanguage === "en" ? TITLES_EN[view] || "page" : TITLES[view] || "页面";
    text("#page-loading-label", NAV_TRANSLATIONS["global.loading.page"][currentLanguage].replace("{page}", pageName));
  }
}

function updateManualRefreshButton() {
  const refreshButton = $("#refresh-chain");
  if (!refreshButton) return;
  const coolingDown = Date.now() < manualRefreshCooldownUntil;
  refreshButton.disabled = !account || pageRefreshInProgress || coolingDown;
  refreshButton.textContent = NAV_TRANSLATIONS[coolingDown ? "global.refresh.cooldown" : "global.refresh.action"][currentLanguage];
}

function handleManualRefresh() {
  if (!account || pageRefreshInProgress || Date.now() < manualRefreshCooldownUntil) return;
  manualRefreshCooldownUntil = Date.now() + MANUAL_REFRESH_COOLDOWN_MS;
  clearTimeout(manualRefreshTimer);
  manualRefreshTimer = window.setTimeout(() => {
    manualRefreshCooldownUntil = 0;
    updateManualRefreshButton();
  }, MANUAL_REFRESH_COOLDOWN_MS);
  updateManualRefreshButton();
  refreshChainData(true);
}

function setWalletButton() {
  text("#wallet-label", walletButtonAddress());
  updateManualRefreshButton();
}

function clearWalletData() {
  chainData = null;
  founderBenefitSnapshot = null;
  founderBenefitMessage = "";
  founderBenefitPendingHash = "";
  founderBenefitLoading = false;
  founderBenefitRequest++;
  chainDataAccount = "";
  pageDataCache.clear();
  matrixCacheScope = "";
  matrixMapRoot = "";
  matrixNodeCache.clear();
  matrixLoadedLayers.clear();
  matrixLayerCooldowns.clear();
  renderMatrix(null);
  text("#account-status", currentLanguage === "en" ? "Connect wallet to load on-chain data" : "连接钱包后读取链上数据");
  text("#level-metric", NAV_TRANSLATIONS["home.runtime.notConnected"][currentLanguage]);
  text("#level-desc", NAV_TRANSLATIONS["home.runtime.connectRead"][currentLanguage]);
  text("#claim-metric", "—");
  text("#token-claim-label", "—");
  text("#remaining-cap-metric", "—");
  text("#cap-accounted", "—");
  text("#cap-reference", "—");
  text("#remaining-cap-status", NAV_TRANSLATIONS["home.runtime.notClaimable"][currentLanguage]);
  text("#next-level-label", NAV_TRANSLATIONS["home.runtime.firstLevel"][currentLanguage]);
  text("#next-level-cost", "—");
  text("#my-position", "—");
  text("#my-coverage", "—");
  renderInviteDynamicText(null);
  text("#rewards-bnb", "—");
  text("#rewards-token", "—");
  text("#pool-data-status", NAV_TRANSLATIONS["pools.status.connect"][currentLanguage]);
  text("#tax-pending-balance", NAV_TRANSLATIONS["tax.pending.connect"][currentLanguage]);
  const taxProcessButton = $("[data-action='process-tax']");
  if (taxProcessButton) {
    taxProcessButton.disabled = true;
    taxProcessButton.textContent = NAV_TRANSLATIONS["tax.button.connect"][currentLanguage];
  }

  resetLockOrderState();
  const records = $("#reward-records");
  if (records) records.textContent = NAV_TRANSLATIONS["rewards.records.connect"][currentLanguage];
  if (activeView === "rewards" && rewardFilter === "founder-benefit") renderFounderBenefit();
  renderPools(null);
  text("#reinvest-next-label", NAV_TRANSLATIONS["home.runtime.reinvestConnect"][currentLanguage]);
  text("#reinvest-next-cost", "—");
  const reinvestButton = $("#reinvest-button");
  if (reinvestButton) {
    reinvestButton.disabled = true;
    reinvestButton.textContent = NAV_TRANSLATIONS["home.runtime.reinvestConnect"][currentLanguage];
  }
  const batchPoolButton = $("#claim-pool-bnb-batch");
  if (batchPoolButton) {
    batchPoolButton.disabled = true;
    batchPoolButton.textContent = "连接钱包后查看可领金额";
  }
  const settlementButton = $("#settle-world-epoch");
  if (settlementButton) {
    settlementButton.disabled = true;
    settlementButton.textContent = settlementButtonLabel(null, false);
  }
  text("#settlement-queue-status", NAV_TRANSLATIONS["pools.settlement.connect"][currentLanguage]);
  const dividendButton = $("#settle-global-dividend");
  if (dividendButton) {
    dividendButton.disabled = true;
    dividendButton.textContent = NAV_TRANSLATIONS["pools.dividend.button.connect"][currentLanguage];
  }
  text("#global-dividend-settlement-status", NAV_TRANSLATIONS["pools.dividend.connect"][currentLanguage]);

  renderLevels();
}

function renderTaxPoolBalances(treasury) {
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  const processButton = $(`[data-action='process-tax']`);
  const refreshButton = $(`[data-action='refresh-tax']`);
  const refreshCoolingDown = Date.now() < taxRefreshCooldownUntil;
  if (refreshButton) {
    refreshButton.disabled = !account || taxRefreshInProgress || taxProcessInProgress || refreshCoolingDown;
    refreshButton.textContent = taxRefreshInProgress ? t("tax.refresh.scanning") : refreshCoolingDown ? t("tax.refresh.cooldown") : t("tax.refresh.action");
  }
  if (!treasury?.readable) {
    const key = treasury?.error ? "tax.pending.readFailed" : "tax.pending.connect";
    text("#tax-pending-balance", t(key));
    if (processButton) {
      processButton.disabled = true;
      processButton.textContent = t(treasury?.error ? "tax.button.readFailed" : "tax.button.connect");
    }
    return;
  }

  const batches = treasury.processableTaxBatches || [];
  const batchTotal = batches.reduce((sum, batch) => sum + batch.amount, 0n);
  const hasBatch = batches.length > 0 && batchTotal > 0n;
  const scanFailed = Boolean(treasury.taxScanError);
  const pending = formatBNB(treasury.pendingTax);
  text("#tax-pending-balance", treasury.pendingTax === 0n
    ? t("tax.pending.zero")
    : scanFailed
      ? t("tax.pending.scanFailed").replace("{amount}", pending)
      : hasBatch
        ? t("tax.pending.processable").replace("{pending}", pending).replace("{count}", String(batches.length)).replace("{amount}", formatBNB(batchTotal))
        : !treasury.taxScanned
          ? t("tax.pending.refreshToFind").replace("{amount}", pending)
          : t("tax.pending.noneFound").replace("{amount}", pending).replace("{limit}", treasury.scanLimited ? t("tax.pending.scanLimit") : ""));
  if (processButton) {
    processButton.disabled = !hasBatch || taxRefreshInProgress || taxProcessInProgress;
    const key = taxProcessInProgress ? "tax.button.processing"
      : hasBatch ? "tax.button.process"
        : scanFailed ? "tax.button.scanFailed"
          : treasury.pendingTax === 0n ? "tax.button.none"
            : treasury.taxScanned ? "tax.button.noBatch" : "tax.button.refreshFirst";
    processButton.textContent = hasBatch && !taxProcessInProgress
      ? t(key).replace("{count}", String(batches.length))
      : t(key);
  }
}

async function refreshTaxData() {
  if (!provider || !account) return notify(NAV_TRANSLATIONS["tax.error.connectFirst"][currentLanguage]);
  if (taxRefreshInProgress || taxProcessInProgress || Date.now() < taxRefreshCooldownUntil) return;

  taxRefreshInProgress = true;
  const requestedAccount = account;
  renderTaxPoolBalances(chainData?.treasury);
  try {
    const block = await readProvider.getBlock("latest");
    if (!block) throw new Error("读取节点未返回最新区块。");
    const currentFounderDay = BigInt(Math.floor(block.timestamp / 86400));
    const currentEpoch = BigInt(Math.floor((block.timestamp + 8 * 60 * 60) / (12 * 60 * 60)));
    const vault = configuredVault(readProvider);
    const [prizeAddress, rewardsAddress, pendingTax] = await Promise.all([
      vault.prizePool(), vault.rewardDistributor(), vault.totalPendingTax()
    ]);
    let taxScan = { batches: [], scanLimited: false, nextEpoch: 0n };
    if (pendingTax > 0n) {
      const prize = new ethers.Contract(prizeAddress, SETTLEMENT_POOL_ABI, readProvider);
      const rewardsContract = new ethers.Contract(rewardsAddress, SETTLEMENT_REWARDS_ABI, readProvider);
      const batchLimit = Number(await vault.MAX_TAX_REVENUE_BATCH_SIZE());
      taxScan = await findProcessableTaxBatch(
        vault, prize, rewardsContract, currentEpoch, currentFounderDay,
        chainData?.treasury?.scanNextEpoch ?? 0n, batchLimit
      );
    }
    if (requestedAccount !== account) return;
    chainData = {
      ...(chainData ?? {}),
      treasury: {
        readable: true, pendingTax, processableTaxBatches: taxScan.batches,
        scanLimited: taxScan.scanLimited, scanNextEpoch: taxScan.nextEpoch,
        taxScanError: false, taxScanned: true
      }
    };
    renderTaxPoolBalances(chainData.treasury);
  } catch (error) {
    console.warn("税收批次刷新失败。", error);
    if (requestedAccount === account) {
      chainData = {
        ...(chainData ?? {}),
        treasury: { ...(chainData?.treasury ?? {}), readable: false, error: true, taxScanError: true }
      };
      renderTaxPoolBalances(chainData.treasury);
    }
    notify(NAV_TRANSLATIONS["tax.error.refreshFailed"][currentLanguage]);
  } finally {
    taxRefreshInProgress = false;
    taxRefreshCooldownUntil = Date.now() + 20000;
    clearTimeout(taxRefreshTimer);
    taxRefreshTimer = window.setTimeout(() => {
      taxRefreshCooldownUntil = 0;
      renderTaxPoolBalances(chainData?.treasury);
    }, 20000);
    renderTaxPoolBalances(chainData?.treasury);
  }
}

async function findProcessableTaxBatch(vault, prize, rewardsContract, currentEpoch, currentFounderDay, scanFromEpoch = 0n, maxBatches = 5) {
  const [nextBNBEpoch, nextTokenEpoch, nextFounderDay] = await Promise.all([
    prize.nextEpochToSettle(), prize.nextTokenEpochToSettle(), rewardsContract.nextFounderDayToSettle()
  ]);
  const contractFirstEpoch = nextBNBEpoch > nextTokenEpoch ? nextBNBEpoch : nextTokenEpoch;
  const firstEpoch = contractFirstEpoch > scanFromEpoch ? contractFirstEpoch : scanFromEpoch;
  if (firstEpoch > currentEpoch || nextFounderDay > currentFounderDay) {
    return { batches: [], scanLimited: false, nextEpoch: firstEpoch };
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

  const batches = [];
  const batchLimit = Math.max(1, maxBatches);
  for (let offset = 0; offset < candidates.length && batches.length < batchLimit; offset += 16) {
    const results = await Promise.all(candidates.slice(offset, offset + 16).map(async (candidate) => ({
      ...candidate,
      amount: await vault.pendingTaxByFounderDay(candidate.epoch, candidate.day)
    })));
    for (const result of results) {
      if (result.amount > 0n) batches.push(result);
      if (batches.length === batchLimit) break;
    }
  }
  return {
    batches,
    scanLimited: lastEpoch < currentEpoch,
    nextEpoch: batches.length ? batches[0].epoch : lastEpoch < currentEpoch ? lastEpoch + 1n : lastEpoch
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
    data.pools.reduce((sum, pool) => sum + pool.tokenClaims.total, 0n);
}

function localizedSettlementLabel(state) {
  if (!state?.readable) return NAV_TRANSLATIONS["pools.settlement.readFailed"][currentLanguage];
  if (state.label === "结算游标不同步，暂不可推进") return NAV_TRANSLATIONS["pools.settlement.outOfSync"][currentLanguage];
  if (!state.canAdvance) return NAV_TRANSLATIONS["pools.settlement.none"][currentLanguage];
  const details = [];
  if (state.pendingEpochs > 0n) details.push(NAV_TRANSLATIONS["pools.settlement.periods"][currentLanguage].replace("{count}", state.pendingEpochs));
  if (state.pendingFounderDays > 0n) details.push(NAV_TRANSLATIONS["pools.settlement.founderDays"][currentLanguage].replace("{count}", state.pendingFounderDays));
  return NAV_TRANSLATIONS["pools.settlement.pending"][currentLanguage].replace("{details}", details.join(" · "));
}

function settlementButtonLabel(state, connected = Boolean(account)) {
  if (!connected) return NAV_TRANSLATIONS["pools.settlement.button.connect"][currentLanguage];
  if (settlementInProgress) return NAV_TRANSLATIONS["pools.settlement.button.processing"][currentLanguage];
  return NAV_TRANSLATIONS[state?.canAdvance ? "pools.settlement.button.advance" : "pools.settlement.button.none"][currentLanguage];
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

function renderReinvestProgress(data = chainData) {
  const container = $("#reinvest-progress");
  if (!container) return;
  const realLevel = Number(data?.player?.level ?? 0);
  const reinvest = data?.reinvest;
  if (realLevel !== 7 || !reinvest) {
    container.hidden = true;
    container.replaceChildren();
    return;
  }

  const round = Number(reinvest.round);
  const currentLevel = Math.max(0, Math.min(7, Number(reinvest.currentLevel)));
  const nextLevel = Number(reinvest.nextLevel);
  const key = currentLevel === 7
    ? "home.runtime.reinvestProgressComplete"
    : currentLevel > 0
      ? "home.runtime.reinvestProgressRound"
      : "home.runtime.reinvestProgressNotStarted";
  const heading = NAV_TRANSLATIONS[key][currentLanguage]
    .replace("{round}", round)
    .replace("{level}", currentLevel);
  const targetLevel = nextLevel >= 1 && nextLevel <= 7 ? nextLevel : 0;
  const levels = Array.from({ length: 7 }, (_, index) => {
    const level = index + 1;
    const state = level === targetLevel ? "target" : level <= currentLevel ? "complete" : "pending";
    return `<span class="reinvest-progress-level ${state}"><b>LV${level}</b></span>`;
  }).join("");
  container.innerHTML = `<strong class="reinvest-progress-heading">${heading}</strong><div class="reinvest-progress-levels" aria-label="${heading}">${levels}</div>`;
  container.hidden = false;
}

function applyOverviewDynamicLanguage(data = chainData) {
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  renderReinvestProgress(data);
  if (!data?.player || data.lifetimePaid === undefined || data.lifetimeRewardEquivalent === undefined || data.lifetimeRewardCapacity === undefined || data.remainingRewardCapacity === undefined || !data.reinvest) {
    if (!data) {
      text("#level-metric", t("home.runtime.notConnected"));
      text("#level-desc", t("home.runtime.connectRead"));
      text("#remaining-cap-status", t("home.runtime.notClaimable"));
      text("#next-level-label", t("home.runtime.firstLevel"));
      text("#my-position", "—");
      text("#my-coverage", "—");
      text("#settlement-queue-status", t("pools.settlement.connect"));
      const settlementButton = $("#settle-world-epoch");
      if (settlementButton) { settlementButton.textContent = settlementButtonLabel(null, false); settlementButton.disabled = true; }
      text("#reinvest-next-label", t("rewards.records.connect"));
      const settlementStatus = $("#upgrade-settlement-status");
      if (settlementStatus) { settlementStatus.hidden = true; settlementStatus.textContent = ""; }
      const nextButton = $("#next-level-button");
      if (nextButton) { nextButton.textContent = t("home.runtime.connectRead"); nextButton.disabled = true; }
      const reinvestButton = $("#reinvest-button");
      if (reinvestButton) { reinvestButton.textContent = currentLanguage === "en" ? "Connect wallet to check eligibility" : "连接钱包后查看资格"; reinvestButton.disabled = true; }
    }
    applyOrderPurchasePause();
    return;
  }

  const level = Number(data.player.level);
  const nextLevel = Number(data.player.nextLevel);
  const cap = data.lifetimeRewardCapacity;
  text("#level-metric", level ? `LV${level}` : t("home.runtime.notConnected"));
  text("#level-desc", level
    ? data.freeGrantBasis > 0n
      ? t("home.runtime.levelFreeGrant").replace("{paid}", formatBNB(data.lifetimePaid)).replace("{basis}", formatBNB(data.freeGrantBasis))
      : t("home.runtime.levelInvested").replace("{amount}", formatBNB(data.lifetimePaid))
    : t("home.runtime.levelStart"));
  text("#remaining-cap-status", data.remainingRewardCapacity === null
    ? t("home.runtime.capReadFailed")
    : data.remainingRewardCapacity === 0n ? t("home.runtime.capReached") : t("home.runtime.notClaimable"));
  text("#next-level-label", nextLevel
    ? (level ? t("home.runtime.nextTier") : t("home.runtime.firstActivate")).replace("{level}", nextLevel)
    : t("home.runtime.realMax"));
  const nextButton = $("#next-level-button");
  if (nextButton) {
    nextButton.textContent = nextLevel ? t("home.runtime.activate").replace("{level}", nextLevel) : t("home.runtime.maxLevel");
    nextButton.disabled = !nextLevel;
  }
  const settlementStatus = $("#upgrade-settlement-status");
  if (settlementStatus) {
    settlementStatus.hidden = level === 0;
    settlementStatus.textContent = level === 0 ? "" : t(data.settlementCaughtUp === true
      ? "home.runtime.settlementReady"
      : data.settlementCaughtUp === false ? "home.runtime.settlementPending" : "home.runtime.settlementReadFailed");
  }
  const reinvestLevel = Number(data.reinvest.nextLevel);
  const canStartReinvest = level === 7 && reinvestLevel > 0 && (reinvestLevel !== 1 || data.reinvest.canStartRound);
  const reinvestLabel = level < 7 ? t("home.runtime.reinvestAvailable")
    : reinvestLevel === 1 && !data.reinvest.canStartRound ? t("home.runtime.reinvestCapPending")
      : reinvestLevel > 0 ? t("home.runtime.reinvestNext").replace("{level}", reinvestLevel)
        : t("home.runtime.reinvestUnavailable");
  text("#reinvest-next-label", reinvestLabel);
  const reinvestButton = $("#reinvest-button");
  if (reinvestButton) {
    reinvestButton.disabled = !canStartReinvest || reinvestInProgress;
    reinvestButton.textContent = reinvestInProgress ? t("home.runtime.reinvesting")
      : canStartReinvest ? reinvestLevel === 1 ? t("home.runtime.startRound") : t("home.runtime.reinvestLevel").replace("{level}", reinvestLevel)
        : t("home.runtime.reinvestUnavailable");
  }
  text("#my-position", data.player.positionId ? `# ${displayMatrixPosition(data.player.positionId, matrixPositionOrdering)}` : t("home.runtime.unranked"));
  text("#my-coverage", level ? t("home.runtime.coverage").replace("{level}", level) : t("home.runtime.unranked"));
  applyOrderPurchasePause();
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
  text("#settlement-queue-status", localizedSettlementLabel(settlementState));
  if (settlementButton) {
    settlementButton.disabled = !account || !settlementState.readable || !settlementState.canAdvance || settlementInProgress;
    settlementButton.textContent = settlementButtonLabel(settlementState);
  }
  text("#level-metric", level ? `LV${level}` : "未开通");
  text("#level-desc", level
    ? data.freeGrantBasis > 0n
      ? `真实累计投入 ${formatBNB(data.lifetimePaid)} · 免费授予额度基数 ${formatBNB(data.freeGrantBasis)}`
      : `终身累计投入 ${formatBNB(data.lifetimePaid)}`
    : "从 LV1 开始，逐级解锁");
  const cap = data.lifetimeRewardCapacity;
  text("#remaining-cap-metric", data.remainingRewardCapacity === null ? "读取失败" : formatBNB(data.remainingRewardCapacity));
  text("#cap-accounted", formatBNB(data.lifetimeRewardEquivalent));
  text("#cap-reference", formatBNB(cap));
  text("#remaining-cap-status", data.remainingRewardCapacity === null
    ? "共享额度读取失败，请刷新"
    : data.remainingRewardCapacity === 0n ? "共享额度已耗尽 · 非可领取余额" : "非可领取余额");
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
  const settlementStatus = $("#upgrade-settlement-status");
  if (settlementStatus) {
    settlementStatus.hidden = level === 0;
    settlementStatus.textContent = level === 0 ? "" : NAV_TRANSLATIONS[data.settlementCaughtUp === true
      ? "home.runtime.settlementReady"
      : data.settlementCaughtUp === false ? "home.runtime.settlementPending" : "home.runtime.settlementReadFailed"][currentLanguage];
  }
  const reinvestLevel = Number(data.reinvest.nextLevel);
  const canStartReinvest = level === 7 && reinvestLevel > 0 &&
    (reinvestLevel !== 1 || data.reinvest.canStartRound);
  const reinvestLabel = level < 7
    ? NAV_TRANSLATIONS["home.runtime.reinvestAvailable"][currentLanguage]
    : reinvestLevel === 1 && !data.reinvest.canStartRound
        ? NAV_TRANSLATIONS["home.runtime.reinvestCapPending"][currentLanguage]
      : reinvestLevel > 0
        ? NAV_TRANSLATIONS["home.runtime.reinvestNext"][currentLanguage].replace("{level}", reinvestLevel)
        : NAV_TRANSLATIONS["home.runtime.reinvestUnavailable"][currentLanguage];
  text("#reinvest-next-label", reinvestLabel);
  text("#reinvest-next-cost", canStartReinvest ? `${ethers.formatEther(data.reinvest.nextPrice)} BNB` : "—");
  const reinvestButton = $("#reinvest-button");
  if (reinvestButton) {
    reinvestButton.disabled = !canStartReinvest || reinvestInProgress;
    reinvestButton.textContent = reinvestInProgress
      ? NAV_TRANSLATIONS["home.runtime.reinvesting"][currentLanguage]
      : canStartReinvest
        ? reinvestLevel === 1
          ? NAV_TRANSLATIONS["home.runtime.startRound"][currentLanguage]
          : NAV_TRANSLATIONS["home.runtime.reinvestLevel"][currentLanguage].replace("{level}", reinvestLevel)
        : NAV_TRANSLATIONS["home.runtime.reinvestUnavailable"][currentLanguage];
  }
  text("#my-position", data.player.positionId
    ? `# ${displayMatrixPosition(data.player.positionId, matrixPositionOrdering)}`
    : "未排位");
  text("#my-coverage", level ? `第 1–${level} 层` : "尚未排位");
  text("#rewards-bnb", formatBNB(totalClaimableBNB(data)));
  text("#rewards-token",
    formatToken(totalClaimableTokens(data), data.tokenDecimals, data.tokenSymbol));
  text("#pool-data-status", NAV_TRANSLATIONS["pools.status.latestClosed"][currentLanguage]);

  renderTaxPoolBalances(data.treasury);

  renderLevels(data);
  renderRewards(data);
  renderPools(data);
  applyOverviewDynamicLanguage(data);
}

function matrixCacheKey(root, wallet) {
  return `worldgift:matrix:v1:${CONFIG.chainId}:${CONFIG.manager.toLowerCase()}:${wallet.toLowerCase()}:${root}`;
}

function restoreMatrixCache(root, wallet) {
  const scope = matrixCacheKey(root, wallet);
  if (scope === matrixCacheScope) return;
  matrixCacheScope = scope;
  matrixNodeCache.clear();
  matrixLoadedLayers.clear();
  matrixLayerCooldowns.clear();
  try {
    const saved = JSON.parse(sessionStorage.getItem(scope) || "null");
    if (!saved || !Array.isArray(saved.nodes) || !Array.isArray(saved.layers)) return;
    const now = Date.now();
    for (const item of saved.nodes.slice(0, 255)) {
      if (!Array.isArray(item) || item.length !== 2) continue;
      const [position, record] = item;
      if (typeof position !== "string" || !/^[1-9]\d{0,77}$/.test(position) || !record ||
          typeof record.address !== "string" || !ethers.isAddress(record.address) ||
          !(record.level === null || (Number.isInteger(record.level) && record.level >= 0 && record.level <= 7)) ||
          !Number.isFinite(record.checkedAt) || record.checkedAt > now || now - record.checkedAt >= MATRIX_CACHE_TTL_MS) continue;
      matrixNodeCache.set(position, record);
    }
    for (const depth of saved.layers) {
      if (!Number.isInteger(depth) || depth < 1 || depth > MATRIX_MAP.depth) continue;
      const count = 2 ** depth;
      const first = BigInt(root) * BigInt(count);
      if (Array.from({length:count}, (_, i) => matrixNodeCache.has((first + BigInt(i)).toString())).every(Boolean)) {
        matrixLoadedLayers.add(`${root}:${depth}`);
      }
    }
  } catch (error) { console.warn("公排缓存读取失败，将使用链上查询。", error); }
}

function saveMatrixCache(scope) {
  if (scope !== matrixCacheScope) return;
  try {
    const layers = [...matrixLoadedLayers]
      .filter((key) => key.startsWith(`${matrixMapRoot}:`))
      .map((key) => Number(key.split(":")[1]));
    sessionStorage.setItem(scope, JSON.stringify({ nodes: [...matrixNodeCache], layers }));
  } catch (error) { console.warn("公排缓存保存失败，本次查询仍可使用。", error); }
}

function renderMatrixSummary(data = chainData) {
  if (!data?.player) return;
  const level = Number(data.player.level);
  text("#my-position", data.player.positionId
    ? `# ${displayMatrixPosition(data.player.positionId, matrixPositionOrdering)}`
    : NAV_TRANSLATIONS["matrix.summary.unrankedPosition"][currentLanguage]);
  text("#my-coverage", level
    ? NAV_TRANSLATIONS["home.runtime.coverage"][currentLanguage].replace("{level}", level)
    : NAV_TRANSLATIONS["matrix.summary.unrankedDepth"][currentLanguage]);
}

function applyMatrixLanguage() {
  const container = $("#matrix-local-tree");
  if (!container) return;
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  renderMatrixSummary();
  const toolbar = container.querySelector(".matrix-map-toolbar");
  if (!toolbar) {
    if (!account || !chainData?.player) container.textContent = t("matrix.runtime.connect");
    else if (BigInt(chainData.player.positionId) === 0n) container.textContent = t("matrix.runtime.activate");
    return;
  }

  const toolbarLabel = toolbar.querySelector(":scope > span");
  if (toolbarLabel) toolbarLabel.textContent = t("matrix.runtime.toolbar");
  const actionLabels = {
    minus: "matrix.runtime.zoomOut",
    plus: "matrix.runtime.zoomIn",
    fit: "matrix.runtime.fit",
    locate: "matrix.runtime.locate"
  };
  toolbar.querySelectorAll("[data-matrix-action]").forEach((button) => {
    const key = actionLabels[button.dataset.matrixAction];
    if (key) {
      button.textContent = button.dataset.matrixAction === "minus" ? "−" : button.dataset.matrixAction === "plus" ? "＋" : t(key);
      button.setAttribute("aria-label", t(key));
    }
  });
  const viewport = container.querySelector(".matrix-map-viewport");
  if (viewport) viewport.setAttribute("aria-label", t("matrix.runtime.mapAria"));
  const layerControls = container.querySelector(".matrix-layer-controls");
  if (layerControls) layerControls.setAttribute("aria-label", t("matrix.runtime.layersAria"));
  container.querySelectorAll("[data-matrix-layer]").forEach((button) => {
    const depth = Number(button.dataset.matrixLayer);
    const key = `${matrixMapRoot}:${depth}`;
    const progress = button.textContent.match(/\d+\/\d+/)?.[0];
    const loading = matrixLayerRequests.has(key);
    button.disabled = loading;
    button.textContent = loading
      ? progress ? t("matrix.runtime.layerProgress").replace("{depth}", depth).replace("{progress}", progress) : t("matrix.runtime.layerLoading").replace("{depth}", depth)
      : matrixLoadedLayers.has(key) ? t("matrix.runtime.layerUpdate").replace("{depth}", depth)
        : (button.textContent.includes("重试") || button.textContent.includes("Retry")) ? t("matrix.runtime.layerRetry").replace("{depth}", depth)
          : t("matrix.runtime.layerQuery").replace("{depth}", depth);
  });
  container.querySelectorAll(".matrix-layer").forEach((label, index) => {
    label.textContent = index === 0 ? (currentLanguage === "en" ? "Me" : "我")
      : currentLanguage === "en" ? `Layer ${index}` : `第 ${index} 层`;
  });
  container.querySelectorAll("[data-matrix-position]").forEach((node) => {
    const position = node.dataset.matrixPosition;
    const isSelf = position === matrixMapRoot;
    const record = matrixNodeCache.get(position);
    const occupied = isSelf || (record && record.address.toLowerCase() !== ethers.ZeroAddress.toLowerCase());
    const level = record?.level;
    const displayPosition = displayMatrixPosition(position, matrixPositionOrdering);
    const label = node.querySelector(".matrix-node-id");
    if (label) label.textContent = t("matrix.runtime.self");
    const title = isSelf ? t("matrix.runtime.nodeAriaSelf").replace("{position}", displayPosition)
      : !record ? t("matrix.runtime.nodeAriaQuery").replace("{position}", displayPosition)
        : !occupied ? t("matrix.runtime.nodeAriaVacant").replace("{position}", displayPosition)
          : level === null ? t("matrix.runtime.nodeAriaOccupied").replace("{position}", displayPosition)
            : t("matrix.runtime.nodeAriaLevel").replace("{position}", displayPosition).replace("{level}", level);
    node.setAttribute("aria-label", title);
    const titleElement = node.querySelector("title");
    if (titleElement) titleElement.textContent = isSelf ? t("matrix.runtime.self") : t("matrix.runtime.clickQuery");
  });
  const legendKeys = ["matrix.runtime.self", "matrix.runtime.hasData", "matrix.runtime.clickQuery", "matrix.runtime.vacant"];
  container.querySelectorAll(".matrix-map-legend > span").forEach((item, index) => {
    const label = item.lastChild;
    if (label?.nodeType === Node.TEXT_NODE && legendKeys[index]) label.nodeValue = t(legendKeys[index]);
  });
  const detail = $("#matrix-node-detail");
  if (detail) {
    const positionMatch = detail.textContent.match(/链上信息已读取|On-chain details loaded/);
    const layerPartialMatch = detail.textContent.match(/第 (\d+) 层已读取 (\d+) 个位置，(\d+) 个失败|Loaded (\d+) positions in Layer (\d+); (\d+) failed/);
    const layerDoneMatch = detail.textContent.match(/第 (\d+) 层已读取 (\d+) 个位置|Loaded (\d+) positions in Layer (\d+)/);
    if (positionMatch) detail.textContent = t("matrix.runtime.detailLoaded");
    else if (layerPartialMatch) detail.textContent = t("matrix.runtime.layerPartial")
      .replace("{depth}", layerPartialMatch[1] || layerPartialMatch[5])
      .replace("{count}", layerPartialMatch[2] || layerPartialMatch[4])
      .replace("{failed}", layerPartialMatch[3] || layerPartialMatch[6]);
    else if (layerDoneMatch) detail.textContent = t("matrix.runtime.layerDone")
      .replace("{depth}", layerDoneMatch[1] || layerDoneMatch[4])
      .replace("{count}", layerDoneMatch[2] || layerDoneMatch[3]);
    else if (detail.textContent.includes("点击任一位置") || detail.textContent.includes("Select a position")) detail.textContent = t("matrix.runtime.detailPrompt");
  }
  const dialog = $("#app-dialog");
  const dialogPosition = dialog?.dataset.matrixPosition;
  if (dialog?.open && dialogPosition) {
    const cached = matrixNodeCache.get(dialogPosition) || null;
    const message = matrixNodeRequests.has(dialogPosition)
      ? t(cached ? "matrix.dialog.loadingLevel" : "matrix.dialog.loadingAddress")
      : t("matrix.dialog.readFailed");
    showMatrixPositionDialog(dialogPosition, cached, message);
  }
}

function renderMatrix(data = chainData) {
  const container = $("#matrix-local-tree");
  if (!container) return;
  if (!account || !data?.player) { container.textContent = NAV_TRANSLATIONS["matrix.runtime.connect"][currentLanguage]; return; }
  const root = BigInt(data.player.positionId);
  if (root === 0n) { container.textContent = NAV_TRANSLATIONS["matrix.runtime.activate"][currentLanguage]; return; }
  matrixMapRoot = root.toString();
  restoreMatrixCache(matrixMapRoot, account);
  const now = Date.now();
  for (const [position, record] of matrixNodeCache) {
    if (now - record.checkedAt >= MATRIX_CACHE_TTL_MS) matrixNodeCache.delete(position);
  }
  for (let depth = 1; depth <= MATRIX_MAP.depth; depth++) {
    const first = root * BigInt(2 ** depth);
    if (!Array.from({length:2 ** depth}, (_, i) => matrixNodeCache.has((first + BigInt(i)).toString())).every(Boolean)) {
      matrixLoadedLayers.delete(`${root}:${depth}`);
    }
  }
  matrixNodeCache.set(matrixMapRoot, { address: account, level: Number(data.player.level), checkedAt: Date.now() });
  const point = (depth, index) => [100 + depth * 198, 80 + (index + .5) * (MATRIX_MAP.height - 160) / (2 ** depth)];
  let edges = "", nodes = "";
  for (let depth = 0; depth <= MATRIX_MAP.depth; depth++) {
    for (let index = 0; index < 2 ** depth; index++) {
      const pos = root * (1n << BigInt(depth)) + BigInt(index), key = pos.toString();
      const [x, y] = point(depth, index), record = matrixNodeCache.get(key);
      const isSelf = depth === 0, occupied = isSelf || (record && record.address.toLowerCase() !== ethers.ZeroAddress.toLowerCase());
      if (depth) {
        const [px, py] = point(depth - 1, Math.floor(index / 2));
        edges += `<path class="matrix-edge ${occupied ? "occupied" : ""}" data-edge-to="${key}" d="M${px},${py} C${px + 100},${py} ${x - 100},${y} ${x},${y}"/>`;
      }
      const radius = depth <= 5 ? 18 : depth === 6 ? 7 : 3.5;
      const displayPosition = displayMatrixPosition(key, matrixPositionOrdering);
      const label = isSelf ? `<text class="matrix-node-id" y="-${radius + 13}">我的位置</text>` : "";
      const title = isSelf ? `我的位置 #${displayPosition}` : `公排位置 #${displayPosition}，点击查询链上信息`;
      nodes += `<g class="matrix-node ${isSelf ? "self" : occupied ? "filled" : record ? "vacant" : "unchecked"}" data-matrix-position="${key}" role="button" tabindex="0" aria-label="${title}" transform="translate(${x},${y})"><circle r="${radius}"/>${label}<text class="matrix-node-value" y="4">${depth <= 5 ? (isSelf ? Number(data.player.level) : record?.level ? `LV${record.level}` : record ? "—" : "") : ""}</text><title>${isSelf ? "我的位置" : "点击查询"}</title></g>`;
    }
  }
  container.innerHTML = `<div class="matrix-map-toolbar"><span>从我的位置展开 · 下方七层</span><div><button type="button" data-matrix-action="minus" aria-label="缩小">−</button><button type="button" data-matrix-action="plus" aria-label="放大">＋</button><button type="button" data-matrix-action="fit">全景</button><button type="button" data-matrix-action="locate" aria-label="定位我">定位我</button></div></div><div class="matrix-map-viewport" tabindex="0" aria-label="七层真实公排位置图"><svg class="matrix-map-svg" role="group" viewBox="0 0 ${MATRIX_MAP.width} ${MATRIX_MAP.height}"><defs><linearGradient id="matrix-silver" x2="1" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#e2e8f0"/></linearGradient><linearGradient id="matrix-gold" x2="1" y2="1"><stop stop-color="#fff7db"/><stop offset="1" stop-color="#e3c66e"/></linearGradient><linearGradient id="matrix-self" x2="1" y2="1"><stop stop-color="#ffe984"/><stop offset="1" stop-color="#e9b62b"/></linearGradient></defs>${Array.from({length:8},(_,d)=>`<text class="matrix-layer" x="${100+d*198}" y="30">${d ? `第 ${d} 层` : "我"}</text>`).join("")}${edges}${nodes}</svg></div><div class="matrix-map-legend"><span><i class="self"></i>我的位置</span><span><i class="filled"></i>已查询·有人</span><span><i class="unchecked"></i>点击查询</span><span><i class="vacant"></i>空位</span></div><div class="matrix-node-detail" id="matrix-node-detail" aria-live="polite">点击任一位置，按需读取链上地址与等级。</div>`;
  const toolbar = container.querySelector(".matrix-map-toolbar");
  toolbar?.insertAdjacentHTML("afterend", `<div class="matrix-layer-controls" aria-label="按层查询公排位置">${Array.from({length:MATRIX_MAP.depth},(_,index)=>`<button type="button" data-matrix-action="layer" data-matrix-layer="${index+1}">查询第 ${index+1} 层</button>`).join("")}</div>`);
  container.querySelectorAll("[data-matrix-layer]").forEach((button) => {
    const key = `${matrixMapRoot}:${button.dataset.matrixLayer}`;
    if (matrixLoadedLayers.has(key)) { button.textContent = `更新第 ${button.dataset.matrixLayer} 层`; button.classList.add("loaded"); }
    else if (matrixLayerRequests.has(key)) { button.disabled = true; button.textContent = `第 ${button.dataset.matrixLayer} 层查询中…`; }
  });
  applyMatrixMapScale(MATRIX_MAP.scale);
  bindMatrixMapDrag($(".matrix-map-viewport"));
  applyMatrixLanguage();
  requestAnimationFrame(() => controlMatrixMap("locate"));
}

function bindMatrixMapDrag(viewport) {
  if (!viewport) return;
  let drag = null;
  viewport.onpointerdown = (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    drag = {
      x: event.clientX,
      y: event.clientY,
      left: viewport.scrollLeft,
      top: viewport.scrollTop,
      moved: false
    };
  };
  viewport.onpointermove = (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) {
      drag.moved = true;
      viewport.classList.add("dragging");
      viewport.scrollLeft = drag.left - dx;
      viewport.scrollTop = drag.top - dy;
      event.preventDefault();
    }
  };
  const finish = () => {
    if (drag?.moved) matrixMapSuppressClickUntil = Date.now() + 400;
    drag = null;
    viewport.classList.remove("dragging");
  };
  viewport.onpointerup = finish;
  viewport.onpointerleave = finish;
}

function updateMatrixNodeVisual(position, record) {
  const occupied = record.address.toLowerCase() !== ethers.ZeroAddress.toLowerCase();
  const displayPosition = displayMatrixPosition(position, matrixPositionOrdering);
  const node = $(`[data-matrix-position="${position}"]`);
  if (node) {
    node.classList.toggle("filled", occupied && position !== matrixMapRoot);
    node.classList.toggle("vacant", !occupied);
    node.classList.remove("unchecked", "loading");
    const value = node.querySelector(".matrix-node-value");
    if (value && record.level !== null) value.textContent = record.level ? `LV${record.level}` : "—";
    node.setAttribute("aria-label", occupied
      ? record.level === null ? `公排位置 #${displayPosition}，已占位，点击查看等级与地址` : `公排位置 #${displayPosition}，LV${record.level}，点击查看地址`
      : `公排位置 #${displayPosition}，空位`);
  }
  $(`[data-edge-to="${position}"]`)?.classList.toggle("occupied", occupied);
}

function showMatrixPositionDialog(position, record = null, message = "") {
  activeMatrixDialogPosition = String(position);
  const dialog = $("#app-dialog");
  if (dialog) dialog.dataset.matrixPosition = String(position);
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  text("#dialog-title", t("matrix.dialog.title"));
  const content = $("#dialog-content");
  if (!content) return notify(message || "无法打开公排位置详情。");
  const displayMessage = message.includes("读取该位置等级")
    ? t("matrix.dialog.loadingLevel")
    : message.includes("读取链上地址与等级")
      ? t("matrix.dialog.loadingAddress")
      : message.includes("链上读取失败")
        ? t("matrix.dialog.readFailed")
        : message;
  const occupied = record && record.address.toLowerCase() !== ethers.ZeroAddress.toLowerCase();
  const rows = record
    ? occupied
      ? `<div class="matrix-position-row"><span>${t("matrix.dialog.level")}</span><strong>${record.level === null ? t("matrix.dialog.levelLoading") : `LV${record.level}`}</strong></div><div class="matrix-position-row matrix-position-address"><span>${t("matrix.dialog.address")}</span><code>${record.address}</code></div>`
      : `<div class="matrix-position-row"><span>${t("matrix.dialog.status")}</span><strong>${t("matrix.dialog.vacant")}</strong></div>`
    : `<p class="dialog-text matrix-position-loading">${displayMessage || t("matrix.dialog.loadingAddress")}</p>`;
  content.innerHTML = `<div class="matrix-position-dialog"><p class="dialog-text">${t("matrix.dialog.data")}</p>${rows}</div>`;
  if (dialog && !dialog.open) dialog.showModal();
}

function renderMatrixNodeDetail(position, record) {
  if (!record) return;
  updateMatrixNodeVisual(position, record);
  const detail = $("#matrix-node-detail");
  if (detail) detail.textContent = NAV_TRANSLATIONS["matrix.runtime.detailLoaded"][currentLanguage];
}

async function loadMatrixPosition(positionText) {
  const key = BigInt(positionText).toString();
  const node = $(`[data-matrix-position="${key}"]`);
  if (!node) return;
  const cached = matrixNodeCache.get(key);
  const cacheFresh = cached && Date.now() - cached.checkedAt < MATRIX_CACHE_TTL_MS;
  if (cacheFresh && (cached.address.toLowerCase() === ethers.ZeroAddress.toLowerCase() || cached.level !== null)) {
    renderMatrixNodeDetail(key, cached);
    showMatrixPositionDialog(key, cached);
    return;
  }
  if (matrixNodeRequests.has(key)) {
    showMatrixPositionDialog(key, cached || null, cached ? "正在读取该位置等级…" : "正在读取链上地址与等级…");
    return matrixNodeRequests.get(key);
  }
  node.classList.add("loading");
  const scope = matrixCacheScope;
  showMatrixPositionDialog(key, cacheFresh ? cached : null, cacheFresh ? "正在读取该位置等级…" : "正在读取链上地址与等级…");
  const request = (async () => {
    try {
      const manager = new ethers.Contract(CONFIG.manager, MANAGER_ABI, readProvider);
      const address = cacheFresh ? cached.address : await manager.userAtPosition(BigInt(key));
      const level = address.toLowerCase() === ethers.ZeroAddress.toLowerCase()
        ? 0 : Number(await manager.levelOf(address));
      const record = { address, level, checkedAt: Date.now() };
      if (scope !== matrixCacheScope) return;
      matrixNodeCache.set(key, record);
      saveMatrixCache(scope);
      renderMatrixNodeDetail(key, record);
      if (activeMatrixDialogPosition === key) showMatrixPositionDialog(key, record);
    } catch (error) {
      node.classList.remove("loading");
      if (activeMatrixDialogPosition === key) showMatrixPositionDialog(key, null, "链上读取失败，请关闭弹窗后重新点击该位置重试。");
      console.warn("公排位置读取失败。", error);
    } finally { matrixNodeRequests.delete(key); }
  })();
  matrixNodeRequests.set(key, request);
  return request;
}

async function loadMatrixLayer(depth) {
  if (!account || !matrixMapRoot || depth < 1 || depth > MATRIX_MAP.depth) return;
  const root = BigInt(matrixMapRoot), layerKey = `${matrixMapRoot}:${depth}`;
  if (matrixLayerLoading) return notify("正在查询公排，请稍候。");
  const wait = (matrixLayerCooldowns.get(layerKey) || 0) - Date.now();
  if (wait > 0) return notify(`请 ${Math.ceil(wait / 1000)} 秒后再更新该层。`);
  const scope = matrixCacheScope;
  matrixLayerLoading = true;
  matrixLayerCooldowns.set(layerKey, Date.now() + MANUAL_REFRESH_COOLDOWN_MS);
  matrixLoadedLayers.delete(layerKey);
  saveMatrixCache(scope);
  const count = 2 ** depth;
  let completed = 0, failures = 0;
  const updateProgress = () => {
    const button = $(`[data-matrix-layer="${depth}"]`);
    if (!button) return;
    button.disabled = Boolean(matrixLayerRequests.has(layerKey));
    const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
    button.textContent = matrixLayerRequests.has(layerKey)
      ? t("matrix.runtime.layerProgress").replace("{depth}", depth).replace("{progress}", `${completed}/${count}`)
      : matrixLoadedLayers.has(layerKey) ? t("matrix.runtime.layerUpdate").replace("{depth}", depth)
        : failures ? t("matrix.runtime.layerRetry").replace("{depth}", depth)
          : t("matrix.runtime.layerQuery").replace("{depth}", depth);
    button.classList.toggle("loaded", matrixLoadedLayers.has(layerKey));
  };
  const request = (async () => {
    matrixLayerRequests.set(layerKey, true);
    updateProgress();
    const manager = new ethers.Contract(CONFIG.manager, MANAGER_ABI, readProvider);
    try {
      for (let start = 0; start < count; start += MATRIX_LAYER_BATCH_SIZE) {
        if (scope !== matrixCacheScope) return;
        const positions = Array.from({length:Math.min(MATRIX_LAYER_BATCH_SIZE,count-start)},(_,offset)=>root*BigInt(count)+BigInt(start+offset));
        const results = await Promise.all(positions.map(async (position) => {
          const key = position.toString();
          try {
            const address = await manager.userAtPosition(position);
            const level = address.toLowerCase() === ethers.ZeroAddress.toLowerCase() ? 0 : null;
            return { key, record: { address, level, checkedAt: Date.now() } };
          } catch (error) { failures++; console.warn(`公排位置 #${key} 读取失败。`, error); return null; }
        }));
        if (scope !== matrixCacheScope) return;
        results.filter(Boolean).forEach(({key,record}) => {
          matrixNodeCache.set(key, record);
          updateMatrixNodeVisual(key, record);
        });
        saveMatrixCache(scope);
        completed += positions.length;
        updateProgress();
      }
      if (!failures) matrixLoadedLayers.add(layerKey);
      saveMatrixCache(scope);
      const detail = $("#matrix-node-detail");
      if (detail) detail.textContent = failures
        ? NAV_TRANSLATIONS["matrix.runtime.layerPartial"][currentLanguage].replace("{depth}", depth).replace("{count}", count - failures).replace("{failed}", failures)
        : NAV_TRANSLATIONS["matrix.runtime.layerDone"][currentLanguage].replace("{depth}", depth).replace("{count}", count);
    } finally {
      matrixLayerRequests.delete(layerKey);
      matrixLayerLoading = false;
      if (scope === matrixCacheScope) updateProgress();
    }
  })();
  matrixLayerRequests.set(layerKey, request);
  updateProgress();
  return request;
}

function applyMatrixMapScale(scale) {
  MATRIX_MAP.scale = scale;
  const svg = $(".matrix-map-svg");
  if (!svg) return;
  svg.style.width = `${MATRIX_MAP.width * scale}px`;
  svg.style.height = `${MATRIX_MAP.height * scale}px`;
}

function controlMatrixMap(action) {
  const viewport = $(".matrix-map-viewport"), svg = $(".matrix-map-svg");
  if (!viewport || !svg) return;
  const oldScale = MATRIX_MAP.scale;
  if (action === "locate") {
    const locateScale = Math.max(.8, Math.min(2.5,
      (viewport.clientWidth + 160) / MATRIX_MAP.width
    ));
    applyMatrixMapScale(locateScale);
    requestAnimationFrame(() => {
      viewport.scrollLeft = 0;
      viewport.scrollTop = MATRIX_MAP.height / 2 * MATRIX_MAP.scale - viewport.clientHeight / 2;
    });
    return;
  }
  if (action === "fit") {
    const fitScale = Math.max(.16, Math.min(
      viewport.clientWidth / MATRIX_MAP.width,
      viewport.clientHeight / MATRIX_MAP.height
    ));
    applyMatrixMapScale(fitScale);
    viewport.scrollLeft = 0;
    viewport.scrollTop = 0;
    return;
  }
  const next = Math.max(.16, Math.min(2.5,
    oldScale * (action === "plus" ? 1.35 : 1 / 1.35)
  ));
  const centerX = (viewport.scrollLeft + viewport.clientWidth / 2) / oldScale;
  const centerY = (viewport.scrollTop + viewport.clientHeight / 2) / oldScale;
  applyMatrixMapScale(next);
  viewport.scrollLeft = centerX * next - viewport.clientWidth / 2;
  viewport.scrollTop = centerY * next - viewport.clientHeight / 2;
}

function renderLevels(data = chainData) {
  const player = data?.player;
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  const level = player ? Number(player.level) : 0;
  const nextLevel = player ? Number(player.nextLevel) : 0;
  const poolNames = (tier) => tier >= 7
    ? currentLanguage === "en" ? "Abundance · Prosperity · Honor" : "丰 · 盛 · 尊"
    : tier === 6 ? currentLanguage === "en" ? "Abundance · Prosperity" : "丰 · 盛"
      : tier === 5 ? (currentLanguage === "en" ? "Abundance" : "丰") : "—";

  const homeStrip = $("#home-level-strip");
  if (homeStrip) {
    homeStrip.innerHTML = FEES.map((fee, index) => {
      const tier = index + 1;
      return `<button class="level-mini ${tier <= level ? "owned" : ""} ${tier === nextLevel ? "active" : ""}" data-tier="${tier}" aria-label="${t("levels.runtime.viewTier").replace("{tier}", tier)}">
        <b>LV${tier}</b><small>${fee.toFixed(2)}</small>
      </button>`;
    }).join("");
  }

  const tabs = $("#tier-tabs");
  if (tabs) {
    tabs.innerHTML = FEES.map((fee, index) => {
      const tier = index + 1;
      return `<button role="tab" aria-selected="${selectedTier === tier}" data-select-tier="${tier}" class="tier-tab ${selectedTier === tier ? "active" : ""}">
        <strong>LV${tier}</strong><small>${tier <= level ? t("levels.runtime.owned") : `${fee.toFixed(2)} BNB`}</small>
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
      const pools = poolNames(tier);
      const stateClass = tier <= level ? "level-table-owned" : tier === nextLevel ? "level-table-next" : "";
      const stateLabel = tier <= level ? t("levels.runtime.owned") : tier === nextLevel ? t("levels.runtime.next") : "";
      return `<tr class="${stateClass}"><td><strong>LV${tier}</strong><small>${stateLabel}</small></td><td>${formatBNB(feeWei)}</td><td>${formatBNB(cumulative)}</td><td>${t("levels.runtime.depth").replace("{tier}", tier)}</td><td>${pools}</td></tr>`;
    }).join("");
  }

  const detail = $("#tier-detail");
  if (!detail) return;

  const tier = selectedTier;
  const owned = tier <= level;
  const isNext = Boolean(player && nextLevel && tier === nextLevel);
  const activationLabel = owned ? t("levels.runtime.owned") : isNext ? t("levels.runtime.activate").replace("{tier}", tier) : t("levels.runtime.sequentialRequired");
  const price = isNext && player
    ? ethers.formatEther(player.nextPrice)
    : FEES[tier - 1].toFixed(2);

  detail.innerHTML = `<div class="tier-medal">LV${tier}</div>
    <div class="tier-info">
      <span class="section-kicker">${t("levels.runtime.statusTitle")}</span>
      <h2>LV${tier} · ${t(`levels.runtime.name.${tier}`)}</h2>
      <p>${isNext ? t("levels.runtime.nextDescription") : t("levels.runtime.otherDescription")}</p>
      <div class="tier-benefits">
        <span>${owned ? t("levels.runtime.owned") : isNext ? t("levels.runtime.nextAvailable") : t("levels.runtime.sequentialRequired")}</span>
        <span>${tier >= 5 ? poolNames(tier).split(" · ").map((name) => `${name}${currentLanguage === "en" ? " Pool" : "礼池"}`).join(currentLanguage === "en" ? ", " : "、") : t("levels.runtime.poolNotEligible")}</span>
      </div>
    </div>
    <div class="tier-cost">
      <strong>${price}<small> BNB</small></strong>
      <p>${isNext ? t("levels.runtime.nextPrice") : t("levels.runtime.protocolFee")}</p>
      <button class="button ${isNext ? "button-gold" : "button-ghost"}" data-action="activate" ${isNext ? "" : "disabled"}>${activationLabel}</button>
    </div>`;
  applyOrderPurchasePause();
}

function resetLockOrderState() {
  lockPage = 0;
  lockOrderTotal = null;
  lockOrderIds = [];
  lockOrderRows = [];
  lockLoadInProgress = false;
}

function formatWaitTime(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.ceil((seconds % 3600) / 60);
  if (currentLanguage === "en") return hours > 0 ? `${hours}h ${minutes}m` : `${Math.max(minutes, 1)}m`;
  return hours > 0 ? `${hours}小时${minutes}分` : `${Math.max(minutes, 1)}分钟`;
}

async function renderLockBuybackProgress(manager, renderAccount) {
  const card = $("#lock-buyback-progress");
  if (!card) return;
  card.dataset.i18n = "lock.buyback.loading";
  card.textContent = NAV_TRANSLATIONS[card.dataset.i18n][currentLanguage];
  try {
    const buybackAddress = await manager.buybackExecutor();
    const buyback = new ethers.Contract(buybackAddress, BUYBACK_ABI, readProvider);
    const [pending, threshold, fallbackDelay, queueIndex, immediatePending, fallbackPending, feeTankReady, feeTankRefilling, feeTankBalance, feeTankTarget] = await Promise.all([
      buyback.pendingUserBuybackBNB(),
      buyback.USER_BUYBACK_TRIGGER_THRESHOLD(),
      buyback.USER_BUYBACK_PUBLIC_FALLBACK_DELAY(),
      buyback.nextUserBuybackIndex(),
      buyback.immediateUserBuybackTriggerPending(),
      buyback.fallbackUserBuybackTriggerPending(),
      buyback.triggerFeeTankInitialized(),
      buyback.triggerFeeTankRefillMode(),
      buyback.triggerFeeTankBalance(),
      buyback.TRIGGER_FEE_TANK_TARGET()
    ]);
    if (renderAccount !== account) return;

    const percent = pending === 0n ? 0 : Number((pending * 10000n) / threshold) / 100;
    let autoStatusKey = pending >= threshold
      ? immediatePending ? "lock.buyback.status.pendingAuto" : "lock.buyback.status.waitingTrigger"
      : fallbackPending ? "lock.buyback.status.smallScheduled" : "lock.buyback.status.accumulating";
    if (pending > 0n && (!feeTankReady || feeTankRefilling)) autoStatusKey = "lock.buyback.status.preparing";

    card.removeAttribute("data-i18n");
    card.replaceChildren();
    const top = document.createElement("div");
    top.className = "lock-buyback-top";
    const title = document.createElement("span");
    title.dataset.i18n = "lock.buyback.title";
    title.textContent = NAV_TRANSLATIONS[title.dataset.i18n][currentLanguage];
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
    state.dataset.i18n = autoStatusKey;
    state.textContent = NAV_TRANSLATIONS[autoStatusKey][currentLanguage];
    const reserve = document.createElement("span");
    reserve.dataset.i18n = !feeTankReady || feeTankRefilling ? "lock.buyback.status.preparing" : "lock.buyback.serviceReady";
    reserve.textContent = NAV_TRANSLATIONS[reserve.dataset.i18n][currentLanguage];
    detail.append(state, reserve);

    const rule = document.createElement("small");
    rule.dataset.i18n = "lock.buyback.rule";
    rule.textContent = NAV_TRANSLATIONS[rule.dataset.i18n][currentLanguage];
    card.append(top, track, detail, rule);

    const feeReserve = document.createElement("div");
    feeReserve.className = "lock-buyback-reserve";
    const feeTop = document.createElement("div");
    feeTop.className = "lock-buyback-top";
    const feeTitle = document.createElement("span");
    feeTitle.dataset.i18n = "lock.buyback.reserveTitle";
    feeTitle.textContent = NAV_TRANSLATIONS[feeTitle.dataset.i18n][currentLanguage];
    const feeValue = document.createElement("strong");
    feeValue.textContent = `${formatBNB(feeTankBalance)} / ${formatBNB(feeTankTarget)}`;
    feeTop.append(feeTitle, feeValue);

    const feeTrack = document.createElement("div");
    feeTrack.className = "lock-buyback-track";
    feeTrack.setAttribute("role", "progressbar");
    feeTrack.setAttribute("aria-valuemin", "0");
    feeTrack.setAttribute("aria-valuemax", "100");
    const feePercent = feeTankTarget === 0n
      ? 0
      : Number((feeTankBalance >= feeTankTarget ? 10000n : feeTankBalance * 10000n / feeTankTarget)) / 100;
    feeTrack.setAttribute("aria-valuenow", String(feePercent));
    const feeFill = document.createElement("span");
    feeFill.style.width = `${feePercent}%`;
    feeTrack.append(feeFill);

    const feeStatus = document.createElement("small");
    feeStatus.dataset.i18n = !feeTankReady
      ? "lock.buyback.reservePending"
      : feeTankRefilling ? "lock.buyback.reserveRefilling" : "lock.buyback.reserveReady";
    feeStatus.textContent = NAV_TRANSLATIONS[feeStatus.dataset.i18n][currentLanguage];
    feeReserve.append(feeTop, feeTrack, feeStatus);
    card.append(feeReserve);

    if (pending > 0n) {
      const firstOrder = await buyback.userBuybackQueue(queueIndex);
      const fundedAt = await buyback.userBuybackFundedAt(firstOrder);
      const block = await readProvider.getBlock("latest");
      if (renderAccount !== account || !block) return;
      const availableAt = Number(fundedAt + fallbackDelay);
      const remaining = availableAt - block.timestamp;
      const fallback = document.createElement("small");
      fallback.className = "lock-buyback-fallback";
      fallback.dataset.i18n = remaining > 0 ? "lock.buyback.fallbackWait" : "lock.buyback.fallbackReady";
      if (remaining > 0) fallback.dataset.i18nSeconds = String(remaining);
      fallback.textContent = NAV_TRANSLATIONS[fallback.dataset.i18n][currentLanguage]
        .replace("{time}", formatWaitTime(remaining));
      card.append(fallback);
    }
  } catch (error) {
    if (renderAccount === account) {
      card.dataset.i18n = "lock.buyback.failed";
      card.textContent = NAV_TRANSLATIONS[card.dataset.i18n][currentLanguage];
    }
  }
}

async function loadLockOrderPage(forceRefresh = false) {
  if (!provider || !account || !chainData || lockLoadInProgress) return;
  lockLoadInProgress = true;
  lockOrderRows = [];
  const requestedAccount = account;
  const list = $("#lock-batch-list");
  const refreshButton = $("[data-action='lock-refresh']");
  const statusElement = $("#lock-scan-status");
  if (refreshButton) refreshButton.disabled = true;
  if (list) list.textContent = NAV_TRANSLATIONS["rewards.lock.pageLoading"][currentLanguage];
  if (statusElement) statusElement.textContent = NAV_TRANSLATIONS["rewards.lock.scanLoading"][currentLanguage];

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
    if (statusElement) statusElement.textContent = NAV_TRANSLATIONS["rewards.lock.scanSummary"][currentLanguage]
      .replace("{total}", String(total)).replace("{page}", String(lockPage + 1)).replace("{pages}", String(pageCount));
    await renderLockOrderPage();
  } catch (error) {
    const detail = error?.shortMessage || error?.reason || error?.message || (currentLanguage === "en" ? "Unknown error" : "未知错误");
    if (statusElement) statusElement.textContent = NAV_TRANSLATIONS["rewards.lock.scanFailed"][currentLanguage].replace("{detail}", detail);
    if (list) list.textContent = NAV_TRANSLATIONS["rewards.lock.queryFailed"][currentLanguage];
  } finally {
    lockLoadInProgress = false;
    if (requestedAccount === account) {
      const pageCount = Math.max(1, Math.ceil(Number(lockOrderTotal || 0n) / LOCK_PAGE_SIZE));
      const pageLabel = $("#lock-page-label");
      if (pageLabel) pageLabel.textContent = NAV_TRANSLATIONS["rewards.lock.pageLabel"][currentLanguage]
        .replace("{page}", String(lockPage + 1)).replace("{pages}", String(pageCount)).replace("{total}", String(lockOrderTotal ?? 0n));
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
    container.textContent = NAV_TRANSLATIONS["rewards.lock.connect"][currentLanguage];
    return;
  }
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  container.innerHTML = `<div class="lock-scan-toolbar">
      <p class="dialog-text">${t("rewards.lock.toolbar")}</p>
      <div class="lock-scan-buttons"><button class="button button-ghost" type="button" data-action="lock-refresh">${t("rewards.lock.refresh")}</button></div>
    </div>
    <div id="lock-buyback-progress" class="lock-buyback-progress"></div>
    <small id="lock-scan-status" class="lock-scan-status">${t("rewards.lock.scanReady")}</small>
    <div id="lock-batch-list"></div>
    <div class="lock-pagination"><button class="button button-ghost" type="button" data-action="lock-page-prev" disabled>${t("rewards.lock.previous")}</button><span id="lock-page-label">${t("rewards.lock.pageLoading")}</span><button class="button button-ghost" type="button" data-action="lock-page-next" disabled>${t("rewards.lock.earlier")}</button></div>`;
  loadLockOrderPage();
}

function renderLockRewardsLanguage() {
  if (!account || !provider) {
    text("#reward-records", NAV_TRANSLATIONS["rewards.lock.connect"][currentLanguage]);
    return;
  }
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  const toolbar = $(".lock-scan-toolbar .dialog-text");
  if (toolbar) toolbar.textContent = t("rewards.lock.toolbar");
  const refresh = $(`[data-action="lock-refresh"]`);
  if (refresh) refresh.textContent = t("rewards.lock.refresh");
  const previous = $(`[data-action="lock-page-prev"]`);
  if (previous) previous.textContent = t("rewards.lock.previous");
  const next = $(`[data-action="lock-page-next"]`);
  if (next) next.textContent = t("rewards.lock.earlier");
  const status = $("#lock-scan-status");
  if (status && lockOrderTotal !== null && !lockLoadInProgress) {
    const pageCount = Math.max(1, Math.ceil(Number(lockOrderTotal) / LOCK_PAGE_SIZE));
    status.textContent = t("rewards.lock.scanSummary")
      .replace("{total}", String(lockOrderTotal)).replace("{page}", String(lockPage + 1)).replace("{pages}", String(pageCount));
  }
  const pageLabel = $("#lock-page-label");
  if (pageLabel && lockOrderTotal !== null) {
    const pageCount = Math.max(1, Math.ceil(Number(lockOrderTotal) / LOCK_PAGE_SIZE));
    pageLabel.textContent = t("rewards.lock.pageLabel")
      .replace("{page}", String(lockPage + 1)).replace("{pages}", String(pageCount)).replace("{total}", String(lockOrderTotal));
  }
  const list = $("#lock-batch-list");
  if (lockLoadInProgress && list) list.textContent = t("rewards.lock.pageLoading");
  else if (lockOrderRows.length || lockOrderTotal === 0n) renderLockOrderRows(lockOrderRows);
}

async function renderLockOrderPage() {
  const list = $("#lock-batch-list");
  if (!list || !provider || !account) return;
  const renderAccount = account;
  const ids = lockOrderIds;
  if (!ids.length) {
    lockOrderRows = [];
    renderLockOrderRows(lockOrderRows);
    return;
  }
  list.textContent = NAV_TRANSLATIONS["rewards.lock.pageLoading"][currentLanguage];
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
  lockOrderRows = rows;
  renderLockOrderRows(lockOrderRows);
}

function renderLockOrderRows(rows) {
  const list = $("#lock-batch-list");
  if (!list) return;
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  list.replaceChildren();
  if (!rows.length) {
    list.textContent = lockOrderTotal === 0n ? t("rewards.lock.empty") : t("rewards.lock.emptyPage");
    return;
  }
  for (const item of rows) {
    if (!item) continue;
    const row = document.createElement("div");
    row.className = "reward-record lock-batch-row";
    const info = document.createElement("div");
    info.className = "lock-batch-info";
    const title = document.createElement("span");
    title.className = "record-title";
    title.textContent = t("rewards.lock.orderTitle").replace("{id}", item.orderId);
    const note = document.createElement("small");
    note.className = "record-sub";
    const amount = document.createElement("div");
    amount.className = "record-amount";
    if (item.error) {
      note.textContent = t("rewards.lock.readFailed");
      amount.textContent = "—";
    } else {
      const status = item.status;
      const state = Number(status.status);
      const boughtAt = Number(status.boughtAt);
      const locale = currentLanguage === "en" ? "en-US" : "zh-CN";
      const boughtDate = boughtAt
        ? new Date(boughtAt * 1000).toLocaleString(locale, { timeZone: "Asia/Shanghai" })
        : t("rewards.lock.awaitBuyback");
      note.textContent = `${t("rewards.lock.invested")} ${formatBNB(status.bnbAmount)} · ${boughtDate} · ${t("rewards.lock.claimed")} ${formatToken(status.claimedAmount, chainData.tokenDecimals, chainData.tokenSymbol)}`;
      amount.textContent = formatToken(status.claimableAmount, chainData.tokenDecimals, chainData.tokenSymbol);
      const stateNote = document.createElement("small");
      if (state === 2 && boughtAt > 0) {
        stateNote.dataset.lockReleaseStart = String(boughtAt + LOCK_DURATION_SECONDS + 1);
        stateNote.dataset.lockReleaseEnd = String(boughtAt + LOCK_DURATION_SECONDS + RELEASE_DURATION_SECONDS);
        stateNote.className = "lock-vesting-countdown";
      } else {
        stateNote.textContent = state === 1 ? t("rewards.lock.pendingBuyback") : t("rewards.lock.pending");
      }
      amount.append(stateNote);
      const claim = document.createElement("button");
      claim.className = "button button-ghost record-claim-button";
      claim.type = "button";
      claim.dataset.action = "claim-lock-order";
      claim.dataset.orderId = item.orderId;
      claim.disabled = status.claimableAmount === 0n || lockClaimInProgress;
      claim.textContent = status.claimableAmount > 0n ? t("rewards.lock.claim") : t("rewards.lock.notClaimable");
      amount.append(claim);
    }
    info.append(title, note);
    row.append(info, amount);
    list.append(row);
  }
  if (!list.children.length) list.textContent = t("rewards.lock.emptyPage");
  updateLockVestingCountdowns();
}

async function claimLockOrder(orderId) {
  if (lockClaimInProgress) return;
  lockClaimInProgress = true;
  try {
    if (!provider || !account) throw new Error(NAV_TRANSLATIONS["claim.shared.walletRequired"][currentLanguage]);
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error(NAV_TRANSLATIONS["claim.shared.wrongNetwork"][currentLanguage]);
    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) throw new Error(NAV_TRANSLATIONS["claim.shared.accountChanged"][currentLanguage]);
    const vault = configuredVault(signer);
    const status = await vault.buybackOrderStatus(orderId);
    if (status.user.toLowerCase() !== account.toLowerCase() || status.claimableAmount === 0n) {
      throw new Error(NAV_TRANSLATIONS["rewards.lock.claimInvalid"][currentLanguage]);
    }
    notify(runtimeTranslation("rewards.lock.claimPrompt", {
      id: orderId,
      amount: formatToken(status.claimableAmount, chainData.tokenDecimals, chainData.tokenSymbol)
    }));
    const transaction = await vault.claimVestedTokens(orderId);
    await transaction.wait();
    notify(runtimeTranslation("rewards.lock.claimSuccess", { id: orderId }));
  } catch (error) {
    const message = error?.code === 4001 || error?.code === "ACTION_REJECTED"
      ? NAV_TRANSLATIONS["rewards.lock.claimCancelled"][currentLanguage]
      : error?.shortMessage || error?.reason || error?.message || NAV_TRANSLATIONS["rewards.lock.claimFailed"][currentLanguage];
    notify(message);
  } finally {
    lockClaimInProgress = false;
    if (rewardFilter === "lock") await renderLockOrderPage();
  }
}

function founderBenefitStorageKey(wallet) {
  return `founder-benefit-${CONFIG.chainId}-${CONFIG.founderTokenPool.toLowerCase()}-${wallet.toLowerCase()}`;
}

function renderFounderBenefit() {
  const container = $("#reward-records");
  if (!container || rewardFilter !== "founder-benefit") return;
  const t = key => NAV_TRANSLATIONS[key][currentLanguage];
  const snapshot = founderBenefitSnapshot;
  const status = founderBenefitLoading ? "loading"
    : founderBenefitClaiming || founderBenefitPendingHash ? "pending"
      : founderBenefitMessage || (!account ? "connect" : snapshot?.status || "notConfigured");
  container.innerHTML = `<section class="founder-benefit">
    <h3>${t("rewards.filter.founderBenefit")}</h3>
    <p class="founder-benefit-description">${t("benefit.description")}</p>
    <div class="founder-benefit-grid">
      <div><span>${t("benefit.balance")}</span><strong id="benefit-balance">—</strong></div>
      <div><span>${t("benefit.remaining")}</span><strong id="benefit-remaining">—</strong></div>
      <div><span>${t("benefit.qualification")}</span><strong id="benefit-qualification">—</strong></div>
    </div>
    <p class="founder-benefit-status" id="benefit-status" role="status"></p>
    <div class="founder-benefit-actions">
      <button class="button button-ghost" type="button" data-action="founder-benefit-refresh">${t("benefit.refresh")}</button>
      <button class="button button-gold" type="button" data-action="claim-founder-benefit" disabled>${t("benefit.claim")}</button>
      <button class="button button-ghost" type="button" data-action="founder-fund-open" disabled>${t("benefitFund.title")}</button>
    </div>
  </section>`;
  if (snapshot) {
    text("#benefit-balance", formatToken(snapshot.fundedBalance, snapshot.decimals, snapshot.symbol));
    text("#benefit-remaining", `${snapshot.maxClaims - snapshot.claimsPaid} / ${snapshot.maxClaims}`);
    text("#benefit-qualification", t(snapshot.qualified ? "benefit.qualified" : "benefit.notQualified"));
  }
  text("#benefit-status", t(`benefit.${status}`));
  if (founderBenefitPendingHash) $("#benefit-status")?.setAttribute("title", founderBenefitPendingHash);
  const claim = $("[data-action='claim-founder-benefit']");
  if (claim) claim.disabled = !account || !snapshot || snapshot.status !== "ready" ||
    Boolean(founderBenefitMessage || founderBenefitLoading || founderBenefitClaiming || founderBenefitPendingHash);
  const refresh = $("[data-action='founder-benefit-refresh']");
  if (refresh) refresh.disabled = founderBenefitLoading || founderBenefitClaiming;
  const fund = $("[data-action='founder-fund-open']");
  if (fund) fund.disabled = !account || !snapshot || founderBenefitLoading || founderBenefitClaiming || founderFundingBusy;
}

async function checkFounderBenefitReceipt(wallet, hash) {
  const receipt = await readProvider.getTransactionReceipt(hash);
  if (!receipt) return "pending";
  if (receipt.status === 0) return "failed";
  if (receipt.status !== 1) return "pending";
  const iface = new ethers.Interface(FOUNDER_BENEFIT_ABI);
  for (const log of receipt.logs) {
    if (log.address.toLowerCase() !== CONFIG.founderTokenPool.toLowerCase()) continue;
    try {
      const event = iface.parseLog(log);
      if (event?.name === "Claimed" && event.args.founder.toLowerCase() === wallet.toLowerCase() &&
          event.args.amount === 500000n * 10n ** 18n) return "confirmed";
    } catch {}
  }
  return "pending";
}

async function refreshFounderBenefit() {
  const request = ++founderBenefitRequest;
  const wallet = account;
  founderBenefitSnapshot = null;
  founderBenefitMessage = "";
  founderBenefitPendingHash = "";
  if (!wallet || !provider) {
    founderBenefitLoading = false;
    renderFounderBenefit();
    return;
  }
  founderBenefitLoading = true;
  renderFounderBenefit();
  try {
    if ((await provider.getNetwork()).chainId !== CONFIG.chainId) throw new Error("wrongNetwork");
    const snapshot = await readFounderBenefit(ethers, readProvider, CONFIG, wallet);
    const storageKey = founderBenefitStorageKey(wallet);
    let hash = founderBenefitPendingMemory.get(storageKey);
    try {
      hash ||= localStorage.getItem(storageKey);
    } catch {
      if (!hash) throw new Error("storage");
    }
    let result = "";
    if (hash) {
      if (!ethers.isHexString(hash, 32)) throw new Error("storage");
      result = await checkFounderBenefitReceipt(wallet, hash);
      if (result === "confirmed" && !snapshot.claimed) result = "pending";
      if (result !== "pending") {
        try { localStorage.removeItem(storageKey); } catch { throw new Error("storage"); }
        founderBenefitPendingMemory.delete(storageKey);
        hash = "";
      }
    }
    if (request !== founderBenefitRequest || wallet !== account) return;
    founderBenefitSnapshot = snapshot;
    founderBenefitPendingHash = hash || "";
    if (result === "confirmed" || result === "failed") notify(NAV_TRANSLATIONS[`benefit.${result}`][currentLanguage]);
  } catch (error) {
    console.warn("联创福利读取失败。", error);
    if (request !== founderBenefitRequest || wallet !== account) return;
    founderBenefitMessage = NAV_TRANSLATIONS[`benefit.${error.message}`] ? error.message : "readFailed";
  } finally {
    if (request === founderBenefitRequest) {
      founderBenefitLoading = false;
      renderFounderBenefit();
    }
  }
}

async function claimFounderBenefit() {
  if (founderBenefitClaiming || founderBenefitLoading || founderBenefitPendingHash ||
      founderBenefitMessage || founderBenefitSnapshot?.status !== "ready") return;
  const wallet = account;
  founderBenefitClaiming = true;
  renderFounderBenefit();
  let submitted = false;
  try {
    const storageKey = founderBenefitStorageKey(wallet);
    try {
      localStorage.setItem(`${storageKey}-check`, "1");
      localStorage.removeItem(`${storageKey}-check`);
      if (localStorage.getItem(storageKey) || founderBenefitPendingMemory.has(storageKey)) throw new Error("pending");
    } catch (error) {
      throw new Error(error.message === "pending" ? "pending" : "storage");
    }
    if (!provider || (await provider.getNetwork()).chainId !== CONFIG.chainId) throw new Error("wrongNetwork");
    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== wallet.toLowerCase() || account !== wallet) throw new Error("connect");
    const snapshot = await readFounderBenefit(ethers, readProvider, CONFIG, wallet);
    if (snapshot.status !== "ready") throw new Error(snapshot.status);
    const pool = new ethers.Contract(CONFIG.founderTokenPool, FOUNDER_BENEFIT_ABI, signer);
    await pool.claim.staticCall();
    if (account !== wallet || (await signer.getAddress()).toLowerCase() !== wallet.toLowerCase() ||
        (await provider.getNetwork()).chainId !== CONFIG.chainId) throw new Error("wrongNetwork");
    const transaction = await pool.claim();
    submitted = true;
    founderBenefitPendingMemory.set(storageKey, transaction.hash);
    if (account === wallet) founderBenefitPendingHash = transaction.hash;
    try {
      localStorage.setItem(storageKey, transaction.hash);
    } catch {
      if (account === wallet) founderBenefitMessage = "storage";
      notify(NAV_TRANSLATIONS["benefit.storage"][currentLanguage] + ` ${transaction.hash}`);
      return;
    }
    renderFounderBenefit();
    await transaction.wait();
  } catch (error) {
    const key = error?.code === 4001 || error?.code === "ACTION_REJECTED" ? "cancelled"
      : NAV_TRANSLATIONS[`benefit.${error.message}`] ? error.message : submitted ? "pending" : "readFailed";
    notify(NAV_TRANSLATIONS[`benefit.${key}`][currentLanguage]);
  } finally {
    founderBenefitClaiming = false;
    if (account === wallet && founderBenefitMessage !== "storage") await refreshFounderBenefit();
    else if (account !== wallet && activeView === "rewards" && rewardFilter === "founder-benefit") await refreshFounderBenefit();
    else renderFounderBenefit();
  }
}

function founderFundingKey(wallet) {
  return `founder-funding-${CONFIG.chainId}-${CONFIG.founderTokenPool.toLowerCase()}-${CONFIG.token.toLowerCase()}-${wallet.toLowerCase()}`;
}

function founderFundingText(key, values = {}) {
  const translations = NAV_TRANSLATIONS[`benefitFund.${key}`] || NAV_TRANSLATIONS[`benefit.${key}`];
  let result = translations?.[currentLanguage] || NAV_TRANSLATIONS["benefitFund.readFailed"][currentLanguage];
  for (const [name, value] of Object.entries(values)) result = result.replace(`{${name}}`, value);
  return result;
}

function founderFundingAmount(amount, symbol) {
  return `${ethers.formatUnits(amount, 18)} ${symbol}`;
}

function setFounderFundingStatus(key, values = {}, hash = "") {
  founderFundingStatusKey = key;
  founderFundingStatusValues = values;
  if (hash) founderFundingHash = hash;
  renderFounderFunding();
}

function renderFounderFunding() {
  const dialog = $("#founder-funding-dialog");
  if (!dialog?.open) return;
  const input = $("#founder-fund-amount");
  const snapshot = founderFundingSnapshot;
  const context = snapshot
    ? founderFundingText("context", {
      balance: founderFundingAmount(snapshot.walletBalance, snapshot.symbol),
      remaining: founderFundingAmount(snapshot.remainingFunding, snapshot.symbol)
    }) : "—";
  text("#founder-fund-context", context);
  text("#founder-fund-status", founderFundingText(founderFundingStatusKey, founderFundingStatusValues));
  const link = $("#founder-fund-transaction");
  if (link) {
    link.hidden = !ethers.isHexString(founderFundingHash, 32);
    if (!link.hidden) link.href = `https://bscscan.com/tx/${founderFundingHash}`;
  }
  let valid = false;
  try { valid = parseFounderFundingAmount(ethers, input?.value || "") > 0n; } catch {}
  if (input) input.disabled = founderFundingBusy || founderFundingBlocked;
  const next = $("[data-action='founder-fund-next']");
  if (next) {
    next.disabled = founderFundingBusy || founderFundingBlocked || !snapshot || !account || !valid;
    next.textContent = founderFundingText(founderFundingPreview ? "confirm" : "next");
  }
  const check = $("[data-action='founder-fund-check']");
  if (check) check.disabled = founderFundingBusy;
  $$("[data-action='founder-fund-close']").forEach(button => { button.disabled = founderFundingBusy; });
}

async function assertFounderFundingWallet(wallet) {
  if (!window.ethereum || !provider) throw new Error("accountChanged");
  const [chain, accounts] = await Promise.all([
    window.ethereum.request({ method: "eth_chainId" }),
    window.ethereum.request({ method: "eth_accounts" })
  ]);
  if (BigInt(chain) !== CONFIG.chainId || !accounts?.[0] ||
      accounts[0].toLowerCase() !== wallet.toLowerCase() || account !== wallet) {
    throw new Error("accountChanged");
  }
}

function readFounderFundingJournal(wallet) {
  const key = founderFundingKey(wallet);
  try {
    if (founderFundingPendingMemory.has(key)) return founderFundingPendingMemory.get(key);
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    throw new Error("storage");
  }
}

function writeFounderFundingJournal(wallet, record) {
  const key = founderFundingKey(wallet);
  try {
    localStorage.setItem(key, JSON.stringify(record));
    founderFundingPendingMemory.set(key, record);
  } catch {
    throw new Error("storage");
  }
}

function clearFounderFundingJournal(wallet) {
  const key = founderFundingKey(wallet);
  try { localStorage.removeItem(key); } catch { throw new Error("storage"); }
  founderFundingPendingMemory.delete(key);
}

async function refreshFounderFunding() {
  const request = ++founderFundingRequest;
  const wallet = account;
  founderFundingSnapshot = null;
  founderFundingPreview = null;
  founderFundingBlocked = true;
  founderFundingHash = "";
  setFounderFundingStatus("checking");
  if (!wallet || !provider) {
    setFounderFundingStatus("connect");
    return;
  }
  try {
    await assertFounderFundingWallet(wallet);
    const journal = readFounderFundingJournal(wallet);
    let receipt = null;
    let credited = null;
    if (journal) {
      if (!["approval", "funding"].includes(journal.stage) ||
          !/^[0-9]+$/.test(journal.amount || "") ||
          !ethers.isHexString(journal.hash, 32)) {
        if (request === founderFundingRequest && account === wallet) setFounderFundingStatus("unknown");
        return;
      }
      founderFundingHash = journal.hash;
      receipt = await provider.getTransactionReceipt(journal.hash);
      if (!receipt) {
        if (request === founderFundingRequest && account === wallet) setFounderFundingStatus("pending", {}, journal.hash);
        return;
      }
      if (!receipt.from || receipt.from.toLowerCase() !== wallet.toLowerCase() ||
          !receipt.to || receipt.to.toLowerCase() !== (journal.stage === "approval" ? CONFIG.token : CONFIG.founderTokenPool).toLowerCase() ||
          ![0, 1].includes(receipt.status)) throw new Error("review");
      const transaction = await provider.getTransaction(journal.hash);
      if (!transaction) throw new Error("pending");
      verifyFounderFundingTransaction(ethers, transaction, CONFIG, wallet, journal);
      if (receipt.status === 1 && journal.stage === "funding") {
        credited = verifyFounderFundingReceipt(ethers, receipt, CONFIG, wallet, BigInt(journal.amount));
      }
    }
    const snapshot = await readFounderFunding(ethers, provider, CONFIG, wallet, receipt?.blockNumber || 0);
    await assertFounderFundingWallet(wallet);
    if (request !== founderFundingRequest || account !== wallet) return;
    if (journal) clearFounderFundingJournal(wallet);
    founderFundingSnapshot = snapshot;
    founderFundingBlocked = false;
    if (receipt?.status === 0) setFounderFundingStatus("failed");
    else if (credited !== null) {
      setFounderFundingStatus("success", { amount: founderFundingAmount(credited, snapshot.symbol) });
      refreshFounderBenefit();
    } else if (journal?.stage === "approval") setFounderFundingStatus(
      snapshot.allowance >= BigInt(journal.amount) ? "approvalReady" : "approvalInsufficient"
    );
    else setFounderFundingStatus("next");
  } catch (error) {
    console.warn("联创福利池注资状态读取失败。", error);
    if (request === founderFundingRequest && account === wallet) {
      const key = NAV_TRANSLATIONS[`benefitFund.${error.message}`] || NAV_TRANSLATIONS[`benefit.${error.message}`]
        ? error.message : "readFailed";
      setFounderFundingStatus(key);
    }
  }
}

async function openFounderFunding() {
  if (!account || !founderBenefitSnapshot || founderFundingBusy) return;
  const dialog = $("#founder-funding-dialog");
  if (!dialog || dialog.open) return;
  $("#founder-fund-amount").value = "";
  text("#founder-fund-error", "");
  dialog.showModal();
  await refreshFounderFunding();
}

async function sendFounderFundingTransaction(wallet, stage, amount, submit) {
  const journal = { stage, amount: amount.toString(), hash: "" };
  writeFounderFundingJournal(wallet, journal);
  let transaction;
  try {
    transaction = await submit();
  } catch (error) {
    if (error?.code === 4001 || error?.code === "ACTION_REJECTED") clearFounderFundingJournal(wallet);
    throw error;
  }
  journal.hash = transaction.hash;
  founderFundingPendingMemory.set(founderFundingKey(wallet), journal);
  founderFundingHash = transaction.hash;
  writeFounderFundingJournal(wallet, journal);
  setFounderFundingStatus("pending", {}, transaction.hash);
  let timer;
  try {
    await Promise.race([
      transaction.wait(1),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("pending")), 90000); })
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function proceedFounderFunding() {
  if (founderFundingBusy || founderFundingBlocked || !founderFundingSnapshot || !account) return;
  const wallet = account;
  let amount;
  try {
    amount = parseFounderFundingAmount(ethers, $("#founder-fund-amount").value);
    text("#founder-fund-error", "");
  } catch {
    text("#founder-fund-error", founderFundingText("invalidAmount"));
    return;
  }
  founderFundingBusy = true;
  setFounderFundingStatus("checking");
  let journalWritten = false;
  try {
    await assertFounderFundingWallet(wallet);
    if (readFounderFundingJournal(wallet)) throw new Error("pending");
    const snapshot = await readFounderFunding(ethers, provider, CONFIG, wallet);
    if (snapshot.walletBalance < amount) throw new Error("insufficientBalance");
    if (amount > snapshot.remainingFunding) throw new Error("capExceeded");
    const signer = await provider.getSigner(wallet);
    if ((await signer.getAddress()).toLowerCase() !== wallet.toLowerCase()) throw new Error("accountChanged");
    const token = new ethers.Contract(CONFIG.token, FOUNDER_FUND_TOKEN_ABI, signer);
    const pool = new ethers.Contract(CONFIG.founderTokenPool, FOUNDER_BENEFIT_ABI, signer);
    if (snapshot.allowance < amount) {
      founderFundingPreview = null;
      if (!(await token.approve.staticCall(CONFIG.founderTokenPool, amount))) throw new Error("readFailed");
      await assertFounderFundingWallet(wallet);
      setFounderFundingStatus("approvalWallet");
      journalWritten = true;
      await sendFounderFundingTransaction(wallet, "approval", amount, () => token.approve(CONFIG.founderTokenPool, amount));
      return;
    }
    const received = await pool.fund.staticCall(amount);
    if (received <= 0n || received > snapshot.remainingFunding) throw new Error("readFailed");
    const preview = founderFundingPreview;
    if (!preview || preview.wallet !== wallet || preview.amount !== amount || preview.received !== received) {
      founderFundingPreview = { wallet, amount, received };
      setFounderFundingStatus("preview", {
        requested: founderFundingAmount(amount, snapshot.symbol), received: founderFundingAmount(received, snapshot.symbol)
      });
      return;
    }
    await assertFounderFundingWallet(wallet);
    setFounderFundingStatus("fundingWallet");
    journalWritten = true;
    await sendFounderFundingTransaction(wallet, "funding", amount, () => pool.fund(amount));
  } catch (error) {
    const rejected = error?.code === 4001 || error?.code === "ACTION_REJECTED";
    const key = rejected ? "cancelled" : NAV_TRANSLATIONS[`benefitFund.${error.message}`] ? error.message : journalWritten ? "unknown" : "readFailed";
    founderFundingBlocked = journalWritten && !rejected;
    founderFundingPreview = null;
    setFounderFundingStatus(key);
  } finally {
    founderFundingBusy = false;
    if (journalWritten && account === wallet) {
      const result = founderFundingStatusKey;
      await refreshFounderFunding();
      if (result === "cancelled" && !founderFundingBlocked) setFounderFundingStatus("cancelled");
    } else if (account !== wallet && $("#founder-funding-dialog")?.open) await refreshFounderFunding();
    else renderFounderFunding();
  }
}

function renderRewards(data) {
  const container = $("#reward-records");
  if (!container) return;
  if (rewardFilter === "founder-benefit") {
    renderFounderBenefit();
    return;
  }
  if (rewardFilter === "lock") {
    renderLockRewards(data);
    return;
  }

  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  const hasRewardData = data?.rewards
    && Array.isArray(data.pools)
    && data.teamBNB !== undefined
    && data.globalTokens !== undefined
    && data.tokenDecimals !== undefined
    && data.tokenSymbol !== undefined;
  if (!hasRewardData) {
    container.textContent = account ? t("rewards.records.loading") : t("rewards.records.connect");
    return;
  }

  const directMatrixTotal = data.rewards.directClaimable + data.rewards.matrixClaimable;
  const entries = [
    { category: "bnb", icon: "people", type: "direct-matrix", title: t("rewards.record.directMatrix"), note: t("rewards.record.directMatrixNote").replace("{direct}", formatBNB(data.rewards.directClaimable)).replace("{matrix}", formatBNB(data.rewards.matrixClaimable)), amount: formatBNB(directMatrixTotal) },
    { category: "bnb", icon: "people", type: "team", title: t("rewards.record.team"), note: t("rewards.record.teamNote"), amount: formatBNB(data.teamBNB) },
    { category: "bnb", icon: "gift", type: "founder", title: t("rewards.record.founder"), note: t("rewards.record.founderNote"), amount: t("rewards.record.queryDay") },
    { category: "token", icon: "gift", type: "global", title: t("rewards.record.global"), note: t("rewards.record.tokenNote"), amount: formatToken(data.globalTokens, data.tokenDecimals, data.tokenSymbol) },
    ...data.pools.map((pool) => ({
      category: "token",
      icon: "pool",
      type: "pool",
      title: t("rewards.record.poolName").replace("{level}", String(pool.id)),
      note: t("rewards.record.poolAllPeriods"),
      amount: formatToken(pool.tokenClaims.total, data.tokenDecimals, data.tokenSymbol),
      poolId: pool.id
    }))
  ].filter((entry) => rewardFilter === "all" || entry.category === rewardFilter);

  container.replaceChildren();
  if (!entries.length) {
    container.textContent = t("rewards.records.empty");
    return;
  }

  for (const entry of entries) {
    const claimConfig = entry.type === "pool"
      ? { action: "go-world-pool", enabled: true, label: t("rewards.record.goPool"), status: t("rewards.record.goPoolStatus"), poolId: entry.poolId }
      : entry.type === "direct-matrix"
        ? { action: "claim-direct-matrix", enabled: directMatrixTotal > 0n }
        : entry.type === "team"
          ? { action: "claim-team", enabled: data.teamBNB > 0n }
          : entry.type === "global"
            ? { action: "claim-global", enabled: data.globalTokens > 0n }
            : entry.type === "founder"
              ? { action: "founder-day", enabled: true, label: t("rewards.record.queryDay"), status: t("rewards.record.queryDayStatus") }
              : null;
    const row = document.createElement("div");
    row.className = "reward-record";

    const leading = document.createElement("div");
    leading.className = "record-leading";

    const icon = document.createElement("span");
    icon.className = "record-icon";
    icon.innerHTML = `<svg aria-hidden="true"><use href="#i-${entry.icon}"></use></svg>`;

    const info = document.createElement("div");
    const title = document.createElement("span");
    title.className = "record-title";
    title.textContent = entry.title;

    const note = document.createElement("small");
    note.className = "record-sub";
    note.textContent = entry.note;
    info.append(title, note);
    leading.append(icon, info);

    const value = document.createElement("div");
    value.className = "record-amount";
    value.textContent = entry.amount;

    const status = document.createElement("small");
    status.textContent = claimConfig?.status || (claimConfig ? t("rewards.record.onchainClaimable") : t("rewards.record.onchainBalance"));
    value.append(status);

    if (claimConfig) {
      const claimButton = document.createElement("button");
      claimButton.className = "button button-ghost record-claim-button";
      claimButton.type = "button";
      claimButton.dataset.action = claimConfig.action;
      if (claimConfig.poolId) claimButton.dataset.poolTarget = String(claimConfig.poolId);
      claimButton.disabled = !claimConfig.enabled;
      claimButton.textContent = claimConfig.enabled ? (claimConfig.label || t("rewards.record.claim")) : t("rewards.record.none");
      value.append(claimButton);
    }

    row.append(leading, value);
    container.append(row);
  }
}

function renderPools(data) {
  const container = $("#pool-cards");
  if (!container) return;
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  const batchButton = $("#claim-pool-bnb-batch");

  if (!data) {
    if (activeView !== "pools") return;
    text("#pool-data-status", t("pools.status.connect"));
    container.textContent = t("pools.status.connectBody");
    if (batchButton) {
      batchButton.disabled = true;
      batchButton.textContent = t("pools.batch.none");
    }
    return;
  }

  const poolsReady = Array.isArray(data.pools)
    && data.player?.level !== undefined
    && data.pools.every((pool) => pool?.bnb && pool?.token && pool?.epoch !== undefined);
  if (!poolsReady) {
    if (activeView !== "pools") return;
    text("#pool-data-status", account ? t("pools.status.loading") : t("pools.status.connect"));
    container.textContent = account ? t("pools.status.loading") : t("pools.status.connectBody");
    if (batchButton) {
      batchButton.disabled = true;
      batchButton.textContent = t("pools.batch.none");
    }
    return;
  }

  const batchTotal = data.pools.reduce((sum, pool) => sum + pool.bnb.userClaimable, 0n);
  if (batchButton) {
    batchButton.disabled = batchTotal === 0n;
    batchButton.textContent = batchTotal === 0n
      ? t("pools.batch.none")
      : `${t("pools.batch.claim")} · ${formatBNB(batchTotal)}`;
  }

  container.innerHTML = data.pools.map((pool) => {
    const levelMet = Number(data.player.level) >= pool.id;
    const epoch = pool.epoch.toString();
    const poolName = t(`pools.name.${pool.id}`);
    return `<article class="pool-card" id="world-pool-${pool.id}">
      <div class="pool-card-top"><div class="pool-medal">LV${pool.id}</div><span>${t("pools.card.share")} ${pool.share}%</span></div>
      <h2 class="pool-name">${poolName} ${currentLanguage === "en" ? "Pool" : "池"}</h2>
      <span class="micro">${t("pools.card.bnbUnallocated")}</span>
      <strong class="pool-total">${formatBNB(pool.bnb.unallocated)}</strong>
      <div class="pool-details">
        <div><span>${t("pools.card.tokenUnallocated")}</span><b>${formatToken(pool.token.unallocated, data.tokenDecimals, data.tokenSymbol)}</b></div>
        <div><span>${t("pools.card.eligibleCount")}</span><b>${pool.token.eligibleCount}</b></div>
        <div><span>${t("pools.card.myBnb")}</span><b>${formatBNB(pool.bnb.userClaimable)}</b></div>
        <div><span>${t("pools.card.myToken")}</span><b>${formatToken(pool.tokenClaims.total, data.tokenDecimals, data.tokenSymbol)}</b></div>
        <div><span>${t("pools.card.levelRequirement")}</span><b class="${levelMet ? "pool-level-met" : ""}">${levelMet ? t("pools.card.levelMet") : `${t("pools.card.levelNeeded")} ${pool.id}`}</b></div>
      </div>
      <div class="pool-claim-actions">
        <button class="button button-ghost record-claim-button" data-action="claim-pool-bnb" data-pool-id="${pool.id}" data-epoch="${epoch}" ${pool.bnb.userClaimable === 0n ? "disabled" : ""}>${pool.bnb.userClaimable === 0n ? t("pools.card.noBnb") : t("pools.card.claimBnb")}</button>
        ${pool.tokenClaims.claims.length ? `<details>
          <summary>${t("pools.card.tokenClaimPeriods").replace("{count}", pool.tokenClaims.claims.length)}</summary>
          <div class="pool-claim-actions">${pool.tokenClaims.claims.map(claim =>
            `<button type="button" class="button button-ghost record-claim-button" data-action="claim-pool-token" data-pool-id="${pool.id}" data-epoch="${claim.epoch}">${t("pool.claim.single.epoch")}${claim.epoch} · ${formatToken(claim.amount, data.tokenDecimals, data.tokenSymbol)} · ${t("pools.card.claimToken")}</button>`
          ).join("")}</div>
        </details>` : `<button type="button" class="button button-ghost record-claim-button" disabled>${t("pools.card.noToken")}</button>`}
      </div>
    </article>`;
  }).join("");
}

async function triggerWorldSettlement() {
  if (settlementInProgress) return;
  if (!account || !chainData) return notify("请先连接钱包并读取主网数据。");
  const progress = settlementProgress(chainData);
  if (!progress.readable) return notify("结算游标暂不可读，请刷新链上数据后重试。");
  if (!progress.canAdvance) return notify(progress.label);
  settlementInProgress = true;
  const setLoading = (loading, value) => {
    const pageButton = $("#settle-world-epoch");
    if (pageButton) {
      const state = settlementProgress(chainData);
      pageButton.disabled = loading || !state.readable || !state.canAdvance;
      pageButton.textContent = loading
        ? value
        : settlementButtonLabel(state);
    }
  };
  setLoading(true, "核对网络与钱包…");
  try {
    if (!provider || !account) throw new Error("请先连接钱包。");
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 主网。");
    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error("钱包账户已变化，请重新连接并刷新数据。");
    }
    const vault = configuredVault(signer);
    setLoading(true, "等待钱包确认…");
    const transaction = await vault.settleWorldEpochs(1);
    setLoading(true, NAV_TRANSLATIONS["pools.settlement.button.processing"][currentLanguage]);
    await transaction.wait();

    await refreshChainData();
    const pending = hasPendingWorldSettlement(chainData);
    const message = pending
      ? "交易已确认，但仍有结算待处理；可能存在队列积压，可稍后刷新并再次触发。"
      : "交易已确认，当前检查到的礼池周期和联创日均已结算。";
    notify(message);
  } catch (error) {
    const message = error?.code === 4001 || error?.code === "ACTION_REJECTED"
      ? "你已在钱包中取消本次结算。"
      : error?.shortMessage || error?.reason || error?.message || "结算交易失败，请刷新后重试。";
    notify(message);
  } finally {
    settlementInProgress = false;
    setLoading(false);
  }
}

async function triggerGlobalDividendSettlement() {
  if (globalDividendSettlementInProgress || !account) return;
  globalDividendSettlementInProgress = true;
  renderGlobalDividendSettlementStatus(null);
  try {
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 主网。");
    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error("钱包账户已变化，请重新连接并刷新数据。");
    }
    const vault = configuredVault(signer);
    const transaction = await vault.settleGlobalDividendOrders(MAX_GLOBAL_DIVIDEND_ENTRIES_PER_CALL);
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    text("#global-dividend-settlement-status", `交易已提交，等待 BSC 确认：${shortHash}`);
    $("#global-dividend-settlement-status")?.setAttribute("title", transaction.hash);
    await transaction.wait();

    const state = await readGlobalDividendSettlementState();
    renderGlobalDividendSettlementStatus(state);
    const message = state.pendingSwapRetryJobs > 0n
      ? NAV_TRANSLATIONS["pools.dividend.swapBlocked"][currentLanguage]
      : NAV_TRANSLATIONS[state.caughtUp ? "pools.dividend.ready" : "pools.dividend.pending"][currentLanguage];
    text("#global-dividend-settlement-status", message);
    notify(message);
  } catch (error) {
    const message = error?.code === 4001 || error?.code === "ACTION_REJECTED"
      ? currentLanguage === "en" ? "You cancelled the settlement transaction." : "你已在钱包中取消本次全球分红结算。"
      : error?.shortMessage || error?.reason || error?.message || NAV_TRANSLATIONS["pools.dividend.readFailed"][currentLanguage];
    text("#global-dividend-settlement-status", message);
    notify(message);
  } finally {
    globalDividendSettlementInProgress = false;
    await refreshGlobalDividendSettlementStatus();
  }
}

function showTaxProcessDialog() {
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  const batches = chainData?.treasury?.processableTaxBatches || [];
  if (!account || batches.length === 0) {
    notify(t("tax.error.noBatch"));
    return;
  }
  const total = batches.reduce((sum, batch) => sum + batch.amount, 0n);
  const lines = batches.map((batch) => {
    const date = new Date(Number(batch.day) * 86400000).toISOString().slice(0, 10);
    return t("tax.dialog.batchLine")
      .replace("{epoch}", batch.epoch)
      .replace("{date}", date)
      .replace("{amount}", formatBNB(batch.amount));
  }).join("<br>");
  text("#dialog-title", t("tax.dialog.title"));
  const content = $("#dialog-content");
  if (!content) return notify(currentLanguage === "en" ? "Could not open the tax distribution dialog." : "无法打开税收分配确认窗口。");
  content.innerHTML = `<p class="dialog-text">${t("tax.dialog.target")}<code>${CONFIG.vault}</code></p>
    <p class="dialog-text">${t("tax.dialog.batchLimit").replace("{count}", batches.length)}</p>
    <p class="dialog-text">${lines}<br><strong>${t("tax.dialog.total").replace("{amount}", formatBNB(total))}</strong></p>
    <p class="dialog-text">${t("tax.dialog.split")}</p>
    <p class="dialog-text" id="tax-process-status" role="status">${t("tax.dialog.preflight")}</p>
    <button class="button button-gold" id="tax-process-confirm" type="button" data-action="tax-process-confirm"><span class="button-spinner" aria-hidden="true" hidden></span><span id="tax-process-label">${t("tax.dialog.confirm")}</span></button>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

function readTaxDistributionOutcome(receipt, vaultAddress, vaultInterface) {
  if (!receipt || Number(receipt.status) !== 1 || !Array.isArray(receipt.logs)) return null;
  const outcomes = [];
  for (const log of receipt.logs) {
    if (log.address?.toLowerCase() !== vaultAddress.toLowerCase()) continue;
    try {
      const parsed = vaultInterface.parseLog(log);
      if (parsed?.name === "TaxRevenueBatchProcessed") outcomes.push(parsed.args);
    } catch {}
  }
  return outcomes.length === 1 ? outcomes[0] : null;
}

async function processPendingTaxRevenue() {
  if (taxProcessInProgress || taxRefreshInProgress) return;
  const batches = chainData?.treasury?.processableTaxBatches || [];
  if (!batches.length) return notify("当前没有可处理税收，请刷新后重试。");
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
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 主网。");
    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) throw new Error("钱包账户已变化，请重新连接。");
    const vault = configuredVault(signer);
    const batchLimit = Number(await vault.MAX_TAX_REVENUE_BATCH_SIZE());
    const selected = batches.slice(0, batchLimit);
    const currentAmounts = await Promise.all(selected.map((batch) =>
      vault.pendingTaxByFounderDay(batch.epoch, batch.day)
    ));
    if (currentAmounts.some((amount, index) => amount === 0n || amount !== selected[index].amount)) {
      await refreshTaxAfterChange();
      throw new Error("部分税收批次金额已变化，数据已刷新，请重新确认。");
    }

    const epochs = selected.map((batch) => batch.epoch);
    const founderDays = selected.map((batch) => batch.day);
    const expectedTotal = currentAmounts.reduce((sum, amount) => sum + amount, 0n);
    text("#tax-process-status", `正在预检 ${selected.length} 个税收批次…`);
    let preview;
    try {
      preview = await vault.processTaxRevenueBatch.staticCall(epochs, founderDays);
    } catch (preflightError) {
      const detail = taxProcessErrorMessage(preflightError);
      await refreshTaxAfterChange();
      throw new Error(`链上预检未通过：${detail}。尚未打开钱包，也未发送交易。`);
    }
    const expectedProcessed = BigInt(preview.processedCount ?? preview[0]);
    const expectedFailed = BigInt(preview.failedCount ?? preview[1]);
    if (expectedProcessed === 0n) {
      const selectors = preview.failureSelectors ?? preview[3] ?? [];
      const detail = selectors.filter((selector) => selector !== "0x00000000").join("、");
      throw new Error(`预检显示所选批次均无法分配${detail ? `（${detail}）` : ""}，未发送交易。请刷新后重试。`);
    }
    const previewTotal = BigInt(preview.totalAmount ?? preview[2]);
    const previewMessage = currentLanguage === "en"
      ? `Preflight: ${expectedProcessed} batches ready, ${expectedFailed} isolated failures, total ${formatBNB(previewTotal || expectedTotal)}. Review gas and confirm in your wallet.`
      : `预检通过：预计成功 ${expectedProcessed} 批，隔离失败 ${expectedFailed} 批，合计 ${formatBNB(previewTotal || expectedTotal)}。请在钱包中核对 Gas 并手动确认。`;
    text("#tax-process-status", previewMessage);
    setLoading(true, "等待钱包确认…");
    const transaction = await vault.processTaxRevenueBatch(epochs, founderDays);
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    text("#tax-process-status", `交易已提交，等待 BSC 确认：${shortHash}`);
    $("#tax-process-status")?.setAttribute("title", transaction.hash);
    setRuntimeTranslation(label, "tax.status.waitingChain");
    setLoading(true, NAV_TRANSLATIONS["tax.status.waitingChain"][currentLanguage]);
    const receipt = await transaction.wait();
    if (!receipt || Number(receipt.status) !== 1) {
      throw new Error(currentLanguage === "en"
        ? "Transaction confirmation could not be verified. Check the transaction before retrying."
        : "无法确认交易是否成功，请先检查交易记录，再决定是否重试。");
    }
    const outcome = readTaxDistributionOutcome(receipt, CONFIG.vault, vault.interface);
    let resultMessage;
    if (outcome) {
      const processed = BigInt(outcome.processedCount);
      const failed = BigInt(outcome.failedCount);
      const amount = BigInt(outcome.totalAmount);
      resultMessage = currentLanguage === "en"
        ? `Confirmed: ${processed} batches distributed, ${failed} failed items isolated, total ${formatBNB(amount)}.`
        : `分配已确认：成功 ${processed} 批，${failed} 批失败并已隔离，实际分配 ${formatBNB(amount)}。`;
      if (outcome.remainingPending != null) {
        resultMessage += currentLanguage === "en"
          ? ` Remaining pending tax: ${formatBNB(outcome.remainingPending)}.`
          : `剩余待处理税收：${formatBNB(outcome.remainingPending)}。`;
      }
    } else {
      resultMessage = currentLanguage === "en"
        ? `Transaction confirmed, but the actual distribution could not be verified. Refresh tax data and check transaction ${shortHash}.`
        : `交易已确认，但无法核实实际分配结果。请刷新税收并查看交易 ${shortHash}。`;
    }
    text("#tax-process-status", resultMessage);
    $("#app-dialog")?.close();
    notify(resultMessage);
    await refreshTaxAfterChange();
  } catch (error) {
    const message = error?.code === 4001 || error?.code === "ACTION_REJECTED"
      ? "你已在钱包中取消本次分配。"
      : error?.message?.startsWith(NAV_TRANSLATIONS["tax.status.preflightFailed"][currentLanguage].split("{detail}")[0])
        ? error.message
        : taxProcessErrorMessage(error);
    text("#tax-process-status", message);
    notify(message);
  } finally {
    taxProcessInProgress = false;
    setLoading(false, "确认分配");
    if (chainData) renderChainData();
  }
}

async function refreshTaxAfterChange() {
  if (chainData?.treasury) chainData.treasury = { readable: false };
  pageDataCache.clear();
  await refreshChainData();
}

function showWorldPoolBNBBatchDialog() {
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  if (!account || !chainData) { notify(t("pool.claim.shared.noWallet")); return; }
  const claimable = chainData.pools.filter((pool) => pool.bnb.settled && pool.bnb.userClaimable > 0n);
  if (!claimable.length) { notify(t("pool.claim.batch.none")); return; }
  const total = claimable.reduce((sum, pool) => sum + pool.bnb.userClaimable, 0n);
  setRuntimeTranslation("#dialog-title", "pool.claim.batch.title");
  const content = $("#dialog-content");
  if (!content) return notify(currentLanguage === "en" ? "Could not open the batch claim dialog." : "无法打开批量领取确认窗口。");
  const lines = claimable.map((pool) => {
    const poolName = t(`pools.name.${pool.id}`);
    return `LV${pool.id} ${poolName} ${formatBNB(pool.bnb.userClaimable)}`;
  }).join("<br>");
  content.innerHTML = `<p class="dialog-text" data-i18n="pool.claim.batch.intro">${t("pool.claim.batch.intro")}</p>
    <p class="dialog-text">${lines}<br><strong>${t("pool.claim.batch.total").replace("{amount}", formatBNB(total))}</strong></p>
    <p class="dialog-text" id="pool-bnb-batch-status" role="status" data-i18n="pool.claim.batch.ready">${t("pool.claim.batch.ready")}</p>
    <button class="button button-gold" id="pool-bnb-batch-confirm" type="button" data-action="pool-bnb-batch-confirm"><span class="button-spinner" aria-hidden="true" hidden></span><span id="pool-bnb-batch-label" data-i18n="pool.claim.batch.confirm">${t("pool.claim.batch.confirm")}</span></button>`;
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
  setRuntimeTranslation(label, "pool.claim.batch.checking");
  setLoading(true, NAV_TRANSLATIONS["pool.claim.batch.checking"][currentLanguage]);
  setRuntimeTranslation("#pool-bnb-batch-status", "pool.claim.batch.checking");
  try {
    if (!provider || !account) throw new Error(NAV_TRANSLATIONS["claim.shared.walletRequired"][currentLanguage]);
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error(NAV_TRANSLATIONS["claim.shared.wrongNetwork"][currentLanguage]);
    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error(NAV_TRANSLATIONS["pool.claim.batch.walletChanged"][currentLanguage]);
    }

    const vault = configuredVault(signer);
    const block = await readProvider.getBlock("latest");
    const currentEpoch = BigInt(Math.floor((block.timestamp + 8 * 60 * 60) / (12 * 60 * 60)));
    const latestClosedEpoch = currentEpoch > 0n ? currentEpoch - 1n : currentEpoch;
    if (chainData.pools.some((pool) => pool.epoch !== latestClosedEpoch)) {
      await refreshChainData();
      throw new Error(NAV_TRANSLATIONS["pool.claim.batch.periodChanged"][currentLanguage]);
    }

    const current = await Promise.all(POOLS.map(async (pool) => {
      const status = await vault.worldPoolStatus(account, pool.id, latestClosedEpoch);
      return { pool, status };
    }));
    const claimable = current.filter(({ status }) => status.settled && status.userClaimable > 0n);
    if (!claimable.length) throw new Error(NAV_TRANSLATIONS["pool.claim.batch.noBalance"][currentLanguage]);

    const claims = claimable.map(({ pool }) => [pool.id, latestClosedEpoch]);
    const total = claimable.reduce((sum, { status }) => sum + status.userClaimable, 0n);
    const details = claimable.map(({ pool, status }) => `LV${pool.id} ${NAV_TRANSLATIONS[`pools.name.${pool.id}`][currentLanguage]} ${formatBNB(status.userClaimable)}`).join("; ");
    setRuntimeTranslation("#pool-bnb-batch-status", "pool.claim.batch.review", { details, amount: formatBNB(total) });
    setRuntimeTranslation(label, "claim.shared.walletConfirm");
    setLoading(true, NAV_TRANSLATIONS["claim.shared.walletConfirm"][currentLanguage]);
    const transaction = await vault.claimWorldPrizes(claims);
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    setRuntimeTranslation("#pool-bnb-batch-status", "pool.claim.batch.submitted", { hash: shortHash });
    $("#pool-bnb-batch-status")?.setAttribute("title", transaction.hash);
    setRuntimeTranslation(label, "pool.claim.batch.waiting");
    setLoading(true, NAV_TRANSLATIONS["pool.claim.batch.waiting"][currentLanguage]);
    await transaction.wait();

    $("#app-dialog")?.close();
    notify(NAV_TRANSLATIONS["pool.claim.batch.success"][currentLanguage]);
    await refreshChainData();
  } catch (error) {
    const cancelled = error?.code === 4001 || error?.code === "ACTION_REJECTED";
    const message = cancelled ? NAV_TRANSLATIONS["pool.claim.batch.cancelled"][currentLanguage]
      : error?.shortMessage || error?.reason || error?.message || NAV_TRANSLATIONS["pool.claim.batch.failed"][currentLanguage];
    if (cancelled) setRuntimeTranslation("#pool-bnb-batch-status", "pool.claim.batch.cancelled");
    else { const status = $("#pool-bnb-batch-status"); if (status) { delete status.dataset.runtimeI18n; delete status.dataset.runtimeValues; status.textContent = message; } }
    notify(message);
  } finally {
    poolClaimInProgress = false;
    setRuntimeTranslation(label, "pool.claim.batch.confirm");
    setLoading(false, NAV_TRANSLATIONS["pool.claim.batch.confirm"][currentLanguage]);
  }
}

function showWorldPoolClaimDialog(poolId, epoch, kind) {
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  if (!account || !chainData) { notify(t("pool.claim.shared.noWallet")); return; }
  const pool = chainData.pools.find((item) => item.id === poolId);
  const isToken = kind === "token";
  if (!pool || (!isToken && pool.epoch !== epoch)) { notify(t("pool.claim.single.periodChanged")); return; }
  const amount = isToken ? pool.tokenClaims.claims.find(claim => claim.epoch === epoch)?.amount ?? 0n : pool.bnb.userClaimable;
  if (amount === 0n) { notify(t("pool.claim.single.empty")); return; }
  const poolName = t(`pools.name.${poolId}`);
  const asset = t(isToken ? "pool.claim.single.assetToken" : "pool.claim.single.assetBnb");
  setRuntimeTranslation("#dialog-title", "pool.claim.single.title", { level: poolId, pool: poolName, asset });
  const content = $("#dialog-content");
  if (!content) return notify(currentLanguage === "en" ? "Could not open the pool claim dialog." : "无法打开礼池领取确认窗口。");
  content.innerHTML = `<p class="dialog-text" id="pool-claim-intro">${t("pool.claim.single.intro").replace("{level}", poolId).replace("{pool}", poolName).replace("{asset}", asset)}</p>
    <p class="dialog-text"><span data-i18n="pool.claim.single.epoch">${t("pool.claim.single.epoch")}</span>${epoch}<br><span data-i18n="pool.claim.single.amount">${t("pool.claim.single.amount")}</span><strong>${isToken ? formatToken(amount, chainData.tokenDecimals, chainData.tokenSymbol) : formatBNB(amount)}</strong></p>
    <p class="dialog-text" id="pool-claim-status" role="status" data-i18n="pool.claim.single.ready">${t("pool.claim.single.ready")}</p>
    <button class="button button-gold" id="pool-claim-confirm" type="button" data-action="pool-claim-confirm" data-pool-id="${poolId}" data-epoch="${epoch}" data-kind="${kind}"><span class="button-spinner" aria-hidden="true" hidden></span><span id="pool-claim-button-label" data-i18n="pool.claim.single.confirm">${t("pool.claim.single.confirm")}</span></button>`;
  setRuntimeTranslation("#pool-claim-intro", "pool.claim.single.intro", { level: poolId, pool: poolName, asset });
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
  setRuntimeTranslation(buttonLabel, "claim.shared.checking");
  setLoading(true, NAV_TRANSLATIONS["claim.shared.checking"][currentLanguage]);
  setRuntimeTranslation("#pool-claim-status", "claim.shared.checking");
  try {
    if (!provider || !account) throw new Error(NAV_TRANSLATIONS["claim.shared.walletRequired"][currentLanguage]);
    if (![5, 6, 7].includes(poolId)) throw new Error(NAV_TRANSLATIONS["pool.claim.single.invalid"][currentLanguage]);
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error(NAV_TRANSLATIONS["claim.shared.wrongNetwork"][currentLanguage]);
    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error(NAV_TRANSLATIONS["claim.shared.accountChanged"][currentLanguage]);
    }

    const vault = configuredVault(signer);
    const status = isToken
      ? await vault.worldPoolTokenStatus(account, poolId, epoch)
      : await vault.worldPoolStatus(account, poolId, epoch);
    const amount = isToken ? status.userClaimable : status.userClaimable;
    if (!status.settled || amount === 0n) throw new Error(NAV_TRANSLATIONS["pool.claim.single.notSettled"][currentLanguage]);

    const formatted = isToken
      ? formatToken(amount, chainData.tokenDecimals, chainData.tokenSymbol)
      : formatBNB(amount);
    setRuntimeTranslation("#pool-claim-status", "pool.claim.single.review", { amount: formatted });
    setRuntimeTranslation(buttonLabel, "claim.shared.walletConfirm");
    setLoading(true, NAV_TRANSLATIONS["claim.shared.walletConfirm"][currentLanguage]);
    const transaction = isToken
      ? await vault.claimWorldPrizeToken(poolId, epoch)
      : await vault.claimWorldPrize(poolId, epoch);
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    setRuntimeTranslation("#pool-claim-status", "pool.claim.single.submitted", { hash: shortHash });
    $("#pool-claim-status")?.setAttribute("title", transaction.hash);
    setRuntimeTranslation(buttonLabel, "pool.claim.single.waiting");
    setLoading(true, NAV_TRANSLATIONS["pool.claim.single.waiting"][currentLanguage]);
    await transaction.wait();

    $("#app-dialog")?.close();
    notify(NAV_TRANSLATIONS["pool.claim.single.success"][currentLanguage]);
    await refreshChainData();
  } catch (error) {
    const cancelled = error?.code === 4001 || error?.code === "ACTION_REJECTED";
    const message = cancelled ? NAV_TRANSLATIONS["pool.claim.single.cancelled"][currentLanguage]
      : error?.shortMessage || error?.reason || error?.message || NAV_TRANSLATIONS["pool.claim.single.failed"][currentLanguage];
    if (cancelled) setRuntimeTranslation("#pool-claim-status", "pool.claim.single.cancelled");
    else { const statusText = $("#pool-claim-status"); if (statusText) { delete statusText.dataset.runtimeI18n; delete statusText.dataset.runtimeValues; statusText.textContent = message; } }
    notify(message);
  } finally {
    poolClaimInProgress = false;
    setRuntimeTranslation(buttonLabel, "pool.claim.single.confirm");
    setLoading(false, NAV_TRANSLATIONS["pool.claim.single.confirm"][currentLanguage]);
  }
}

function renderInviteUnlocks(directCount) {
  const container = $("#invite-unlocks");
  if (!container) return;

  const percentages = [2, 2, 1, 1, 1, 1, 2];
  container.innerHTML = percentages.map((percent, index) => {
    const required = index + 1;
    const met = directCount >= required;
    const remaining = required - directCount;
    const levelLabel = currentLanguage === "en" ? `Layer ${index + 2}` : `第 ${index + 2} 层`;
    const requirement = currentLanguage === "en"
      ? `Requires ${required} direct ${required === 1 ? "referral" : "referrals"} at LV3+`
      : `需 ${required} 名直推达到 LV3+`;
    const status = currentLanguage === "en"
      ? (met ? "Threshold met" : `${remaining} more needed`)
      : (met ? "人数门槛满足" : `还差 ${remaining} 名`);
    return `<div class="unlock-row ${met ? "open" : ""}">
      <strong>${levelLabel} · ${percent}%</strong>
      <span>${requirement}</span>
      <small>${status}</small>
    </div>`;
  }).join("");
}

function renderInviteDynamicText(data = chainData) {
  if (!data || !data.founder) {
    if (data && activeView !== "invite") return;
    text("#invite-code", currentLanguage === "en" ? "Connect wallet to load your invite link" : "连接钱包后读取邀请码");
    text("#invite-direct-lv3", "—");
    text("#invite-founder-status", account
      ? (currentLanguage === "en" ? "Unable to confirm" : "暂无法确认")
      : (currentLanguage === "en" ? "Connect wallet to view" : "连接钱包查看"));
    text("#invite-founder-progress", currentLanguage === "en"
      ? "5 direct LV5 referrals · 10 BNB team volume"
      : "5 名 LV5 直推 · 团队业绩 10 BNB");
    text("#invite-team-claimable", "—");
    text("#founder-direct", "— / 5");
    text("#founder-volume", "— / 10 BNB");
    $("#invite-unlocks")?.replaceChildren();
    return;
  }

  text("#invite-code", data.inviteCode
    ? buildInviteUrl(data.inviteCode)
    : (currentLanguage === "en" ? "No invite code yet" : "尚无邀请码"));
  text("#invite-direct-lv3", currentLanguage === "en"
    ? `${data.directLv3Plus} ${Number(data.directLv3Plus) === 1 ? "person" : "people"}`
    : `${data.directLv3Plus} 人`);
  let founderStatus;
  let founderProgress;
  if (data.founderEligible === true) {
    founderStatus = currentLanguage === "en" ? "Founder qualified" : "已拥有联创资格";
    founderProgress = currentLanguage === "en" ? "Performance progress is for reference" : "业绩进度仅供参考";
  } else if (data.founderEligible === false && !data.founder.qualified) {
    founderStatus = currentLanguage === "en" ? "Not yet qualified" : "暂未获得";
    founderProgress = currentLanguage === "en" ? "See qualification progress below" : "获得资格的业绩进度见下方";
  } else if (data.founderEligible === false) {
    founderStatus = currentLanguage === "en" ? "Qualification needs verification" : "资格待核实";
    founderProgress = currentLanguage === "en" ? "Performance met; eligibility not confirmed" : "业绩已达标，链上资格尚未确认";
  } else {
    founderStatus = currentLanguage === "en" ? "Unable to confirm" : "暂无法确认";
    founderProgress = currentLanguage === "en" ? "Check eligibility or refresh later" : "请核对资格或稍后刷新";
  }
  text("#invite-founder-status", founderStatus);
  text("#invite-founder-progress", founderProgress);
  text("#invite-team-claimable", formatBNB(data.teamBNB));
  text("#founder-direct", `${data.founder.lv5Directs} / 5`);
  text("#founder-volume", `${formatBNB(data.founder.teamVolume)} / 10 BNB`);
  renderInviteUnlocks(Number(data.directLv3Plus));
}

function navigate(view, updateHash = true) {
  if (!TITLES[view]) view = "overview";
  const changed = activeView !== view;
  activeView = view;

  $$(".view").forEach((element) => {
    element.hidden = element.id !== `view-${view}`;
  });
  $$("[data-view]").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === view);
    if (button.closest("nav")) {
      button.setAttribute("aria-current", button.dataset.view === view ? "page" : "false");
    }
  });

  if (changed && account) {
    readRequestId++;
    refreshChainData(false);
  }
  if (changed && view === "rewards" && rewardFilter === "founder-benefit") refreshFounderBenefit();
  text("#current-page", currentLanguage === "en" ? TITLES_EN[view] : TITLES[view]);
  if (updateHash) history.replaceState(null, "", `#${view}`);
  window.scrollTo({ top: 0, behavior: "instant" });
}

function showRewardCapDialog() {
  activeHelpDialog = "quota";
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  if (!chainData) {
    showReadOnlyNotice(t("dialog.quota.title"), t("dialog.quota.noWallet"));
    return;
  }
  let cumulativeLevelInvestment = 0n;
  const levelCapRows = FEES.map((fee, index) => {
    cumulativeLevelInvestment += ethers.parseEther(fee.toFixed(2));
    return `<tr><th scope="row">LV${index + 1}</th><td>${formatBNB(cumulativeLevelInvestment)}</td><td>${formatBNB(cumulativeLevelInvestment * 3n)}</td></tr>`;
  }).join("");

  text("#dialog-title", t("dialog.quota.title"));
  const content = $("#dialog-content");
  if (!content) return notify("无法打开额度说明。");
  content.innerHTML = `<div class="quota-dialog">
    <p class="dialog-text">${t("dialog.quota.intro")}</p>
    <section class="quota-level-section">
      <div class="quota-section-heading"><h3>${t("dialog.quota.levelReference")}</h3><small>${t("dialog.quota.cumulativeTimes")}</small></div>
      <div class="quota-table-wrap"><table class="quota-table"><thead><tr><th>${t("dialog.quota.level")}</th><th>${t("dialog.quota.cumulative")}</th><th>${t("dialog.quota.cap")}</th></tr></thead><tbody>${levelCapRows}</tbody></table></div>
      <small class="quota-table-note">${t("dialog.quota.tableNote")}</small>
    </section>
    <section class="quota-rule"><h3>${t("dialog.quota.includedTitle")}</h3><p>${t("dialog.quota.includedBody")}</p></section>
    <section class="quota-rule"><h3>${t("dialog.quota.excludedTitle")}</h3><p>${t("dialog.quota.excludedBody")}</p></section>
    <div class="dialog-alert">${t("dialog.quota.alert")}</div>
  </div>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

function showExploreRulesDialog() {
  activeHelpDialog = "explore";
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  text("#dialog-title", t("dialog.explore.title"));
  const content = $("#dialog-content");
  if (!content) return notify("无法打开玩法说明。");
  content.innerHTML = `<div class="explore-guide">
    <p class="dialog-text">${t("dialog.explore.intro")}</p>
    <details open><summary>${t("dialog.explore.q1")}</summary><p>${t("dialog.explore.a1")}</p></details>
    <details><summary>${t("dialog.explore.q2")}</summary><p>${t("dialog.explore.a2")}</p></details>
    <details><summary>${t("dialog.explore.q3")}</summary><p>${t("dialog.explore.a3")}</p></details>
    <details><summary>${t("dialog.explore.q4")}</summary><p>${t("dialog.explore.a4")}</p></details>
    <button class="button button-gold" type="button" data-action="close">${t("dialog.explore.close")}</button>
  </div>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

function showGameplayGuideDialog() {
  activeHelpDialog = "gameplay";
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  text("#dialog-title", t("dialog.gameplay.title"));
  const content = $("#dialog-content");
  if (!content) return notify("无法打开玩法说明。");
  content.innerHTML = `<div class="gameplay-guide">
    <p class="dialog-text">${t("dialog.gameplay.intro")}</p>
    <div class="gameplay-steps">
      <article><span>01</span><div><strong>${t("dialog.gameplay.step1.title")}</strong><p>${t("dialog.gameplay.step1.body")}</p></div></article>
      <article><span>02</span><div><strong>${t("dialog.gameplay.step2.title")}</strong><p>${t("dialog.gameplay.step2.body")}</p></div></article>
      <article><span>03</span><div><strong>${t("dialog.gameplay.step3.title")}</strong><p>${t("dialog.gameplay.step3.body")}</p></div></article>
    </div>
    <section class="gameplay-allocation">
      <div class="quota-section-heading"><h3>${t("dialog.gameplay.order.title")}</h3><small>${t("dialog.gameplay.order.total")}</small></div>
      <div class="gameplay-allocation-grid">
        <span><b>10%</b>${t("dialog.gameplay.order.matrix")}</span><span><b>20%</b>${t("dialog.gameplay.order.dividend")}</span>
        <span><b>25%</b>${t("dialog.gameplay.order.pool")}</span><span><b>20%</b>${t("dialog.gameplay.order.direct")}</span>
        <span><b>10%</b>${t("dialog.gameplay.order.team")}</span><span><b>10%</b>${t("dialog.gameplay.order.vesting")}</span>
        <span><b>5%</b>${t("dialog.gameplay.order.burn")}</span>
      </div>
    </section>
    <section class="gameplay-allocation gameplay-tax-allocation">
      <div class="quota-section-heading"><h3>${t("dialog.gameplay.tax.title")}</h3><small>${t("dialog.gameplay.tax.reserve")}</small></div>
      <div class="gameplay-allocation-grid">
        <span><b>50%</b>${t("dialog.gameplay.tax.liquidity")}</span><span><b>25%</b>${t("dialog.gameplay.tax.world")}</span>
        <span><b>15%</b>${t("dialog.gameplay.tax.founder")}</span><span><b>10%</b>${t("dialog.gameplay.tax.robotGas")}</span>
      </div>
      <small class="quota-table-note">${t("dialog.gameplay.tax.note")}</small>
    </section>
    <div class="dialog-alert">${t("dialog.gameplay.disclaimer")}</div>
  </div>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

function showAllocationDialog() {
  activeHelpDialog = "allocation";
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  text("#dialog-title", t("dialog.allocation.title"));
  const content = $("#dialog-content");
  if (!content) return notify("无法打开资金去向说明。");
  const routes = [
    ["dialog.allocation.matrix", 10, "dialog.allocation.matrixNote"],
    ["dialog.allocation.dividend", 20, "dialog.allocation.dividendNote"],
    ["dialog.allocation.pool", 25, "dialog.allocation.poolNote"],
    ["dialog.allocation.direct", 20, "dialog.allocation.directNote"],
    ["dialog.allocation.team", 10, "dialog.allocation.teamNote"],
    ["dialog.allocation.vesting", 10, "dialog.allocation.vestingNote"],
    ["dialog.allocation.burn", 5, "dialog.allocation.burnNote"]
  ];
  const rows = routes.map(([nameKey, percent, descriptionKey]) =>
    `<div class="allocation-dialog-row"><div><strong>${t(nameKey)}</strong><small>${t(descriptionKey)}</small></div><b>${percent}%</b></div>`
  ).join("");
  content.innerHTML = `<div class="allocation-dialog"><p class="dialog-text">${t("dialog.allocation.intro")}</p><div class="allocation-dialog-list">${rows}</div><button class="button button-gold" type="button" data-action="close">${t("dialog.allocation.close")}</button></div>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

function showPoolGuideDialog() {
  activeHelpDialog = "pool-guide";
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  showReadOnlyNotice(t("dialog.poolGuide.title"), t("dialog.poolGuide.body"));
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
  activeHelpDialog = "reinvest-rules";
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  text("#dialog-title", t("dialog.reinvest.title"));
  const content = $("#dialog-content");
  if (!content) return notify("无法打开复投规则窗口。");
  content.innerHTML = `<div class="reinvest-rules">
    <section class="reinvest-rule-flow">
      <div class="reinvest-rule-heading"><span class="section-kicker">REINVEST JOURNEY</span><strong>${t("dialog.reinvest.flowTitle")}</strong></div>
      <div class="reinvest-steps" aria-label="${t("dialog.reinvest.flowAria")}">
        ${Array.from({ length: 7 }, (_, index) => `<span class="reinvest-step ${index >= 4 ? "pool-step" : ""}"><b>LV${index + 1}</b>${index < 6 ? "<i aria-hidden=\"true\">›</i>" : ""}</span>`).join("")}
      </div>
      <p>${t("dialog.reinvest.flowNote")}</p>
    </section>

    <div class="reinvest-rule-grid">
      <article class="reinvest-rule-card">
        <span class="reinvest-rule-icon">01</span>
        <div><strong>${t("dialog.reinvest.eligibilityTitle")}</strong><p>${t("dialog.reinvest.eligibilityBody")}</p></div>
      </article>
      <article class="reinvest-rule-card">
        <span class="reinvest-rule-icon">02</span>
        <div><strong>${t("dialog.reinvest.paymentTitle")}</strong><p>${t("dialog.reinvest.paymentBody")}</p></div>
      </article>
      <article class="reinvest-rule-card reinvest-weight-card">
        <span class="reinvest-rule-icon">+1</span>
        <div><strong>${t("dialog.reinvest.weightTitle")}</strong>
          <div class="reinvest-weight-lines"><span>${t("dialog.reinvest.weightGlobal")} <b>+1</b></span><span>${t("dialog.reinvest.weightPool5")} <b>+1</b></span><span>${t("dialog.reinvest.weightPool6")} <b>+1</b></span><span>${t("dialog.reinvest.weightPool7")} <b>+1</b></span></div>
          <p>${t("dialog.reinvest.weightNote")}</p>
        </div>
      </article>
    </div>

    <div class="reinvest-round-gate"><span class="reinvest-gate-mark">↻</span><div><strong>${t("dialog.reinvest.nextRoundTitle")}</strong><p>${t("dialog.reinvest.nextRoundBody")}</p></div></div>
    <div class="reinvest-risk-note"><strong>${t("dialog.reinvest.riskTitle")}</strong><span>${t("dialog.reinvest.riskBody")}</span></div>
  </div>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

function showReinvestDialog() {
  if (CONFIG.orderPurchasesPaused) return notify(NAV_TRANSLATIONS["orders.pauseNotice"][currentLanguage]);
  if (!account || !chainData) {
    notify("请先连接钱包并读取主网数据。");
    return;
  }
  const realLevel = Number(chainData.player.level);
  const status = chainData.reinvest;
  const nextLevel = Number(status.nextLevel);
  if (realLevel !== 7 || !nextLevel || (nextLevel === 1 && !status.canStartRound)) {
    notify("当前未满足复投条件；新一轮需生命周期共享额度耗尽。");
    return;
  }
  const startsRound = nextLevel === 1;
  text("#dialog-title", startsRound ? "开启复投新一轮" : `确认复投 LV${nextLevel}`);
  const content = $("#dialog-content");
  if (!content) return notify("无法打开复投确认窗口。");
  content.innerHTML = `<p class="dialog-text">${startsRound ? "生命周期共享额度已耗尽，可以另行付款开启新一轮。" : "复投将按链上顺序购买下一虚拟等级。"}</p>
    <p class="dialog-text">真实等级需保持 LV7。此次由你通过钱包另行支付，不会自动扣除任何待领取奖励。</p>
    <p class="dialog-text">复投等级：<strong>LV${nextLevel}</strong><br>需支付：<strong>${ethers.formatEther(status.nextPrice)} BNB</strong>（Gas 另计）</p>
    <p class="dialog-text" id="reinvest-status" role="status">提交前会重新核对链上资格和金额。</p>
    <button class="button button-gold" id="reinvest-confirm" type="button" data-action="reinvest-confirm"><span class="button-spinner" aria-hidden="true" hidden></span><span id="reinvest-button-label">继续并打开钱包</span></button>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

async function purchaseReinvest() {
  if (CONFIG.orderPurchasesPaused) return notify(NAV_TRANSLATIONS["orders.pauseNotice"][currentLanguage]);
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
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 主网。");
    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error("钱包账户已变化，请重新连接并刷新数据。");
    }
    const vault = configuredVault(signer);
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
    if (CONFIG.orderPurchasesPaused) throw new Error(NAV_TRANSLATIONS["orders.pauseNotice"][currentLanguage]);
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
    const message = transactionErrorMessage(error, "reinvest");
    text("#reinvest-status", message);
    notify(message);
  } finally {
    reinvestInProgress = false;
    setPurchaseButtonLabel("purchase.button.continue");
    setLoading(false, NAV_TRANSLATIONS["purchase.button.continue"][currentLanguage]);
    if (chainData) renderChainData();
    applyOrderPurchasePause();
  }
}

function runtimeTranslation(key, values = {}) {
  return Object.entries(values).reduce((message, [name, value]) =>
    message.replaceAll(`{${name}}`, String(value)), NAV_TRANSLATIONS[key][currentLanguage]);
}

function setRuntimeTranslation(selector, key, values = {}) {
  const element = typeof selector === "string" ? $(selector) : selector;
  if (!element) return;
  element.dataset.runtimeI18n = key;
  element.dataset.runtimeValues = JSON.stringify(values);
  element.textContent = runtimeTranslation(key, values);
}

function transactionErrorMessage(error, action) {
  const messages = {
    MatrixAllowanceNotExhausted: ["生命周期共享额度尚未耗尽，暂不能开启复投新一轮。", "The lifetime shared allowance is not exhausted, so a new reinvestment round cannot start yet."],
    IncorrectPayment: ["支付金额与链上当前等级价格不一致，请刷新后重试。", "The payment does not match the current on-chain level price. Refresh and try again."],
    ReinvestRequiresMaxLevel: ["需要先达到真实 LV7，才能复投。", "Real LV7 is required before reinvesting."],
    MaxLevelReached: ["真实等级已满，无法继续升级。", "The real level is already at the maximum."],
    InvalidLevel: ["当前等级状态无效，请刷新链上数据后重试。", "The current level state is invalid. Refresh on-chain data and try again."],
    InvalidReferrer: ["邀请码无效，或不能使用自己的邀请码。", "The invite code is invalid, or you cannot use your own code."],
    ReferrerAlreadyBound: ["推荐关系已绑定，不能再次修改。", "A referrer is already bound and cannot be changed."]
  };
  if (error?.code === 4001 || error?.code === "ACTION_REJECTED") {
    return currentLanguage === "en" ? "You cancelled this transaction in your wallet." : "你已在钱包中取消本次交易。";
  }
  const rawMessage = [error?.shortMessage, error?.reason, error?.message].filter(Boolean).join(" ");
  if (error?.code === "INSUFFICIENT_FUNDS" || /insufficient funds|insufficient balance/i.test(rawMessage)) {
    return currentLanguage === "en" ? "Insufficient BNB for the payment and gas." : "BNB 余额不足，无法覆盖付款金额和 Gas。";
  }
  if (error?.code === "NETWORK_ERROR" || error?.code === "SERVER_ERROR") {
    return currentLanguage === "en" ? "Network or RPC connection failed. Check the network and refresh." : "网络或 RPC 连接异常，请检查网络后刷新重试。";
  }

  const revertData = [error?.data, error?.error?.data, error?.info?.error?.data, error?.cause?.data]
    .find((value) => typeof value === "string" && value.startsWith("0x") && value.length >= 10);
  let errorName;
  if (revertData) {
    try { errorName = BUSINESS_ERROR_INTERFACE.parseError(revertData)?.name; } catch {}
  }
  if (!errorName) errorName = Object.keys(messages).find((name) => rawMessage.includes(name));
  if (errorName && messages[errorName]) return messages[errorName][currentLanguage === "en" ? 1 : 0];
  const actionName = action === "reinvest" ? (currentLanguage === "en" ? "Reinvestment" : "复投") : (currentLanguage === "en" ? "Upgrade" : "升级");
  return currentLanguage === "en"
    ? actionName + " failed on-chain. Refresh eligibility and price, then try again."
    : actionName + "未通过链上校验，请刷新资格和价格后重试。";
}

function purchaseTranslation(key, values = {}) {
  return Object.entries(values).reduce((message, [name, value]) =>
    message.replaceAll(`{${name}}`, String(value)), NAV_TRANSLATIONS[key][currentLanguage]);
}

function setPurchaseStatus(key, values = {}) {
  const status = $("#purchase-status");
  if (!status) return;
  status.dataset.purchaseI18n = key;
  status.dataset.purchaseValues = JSON.stringify(values);
  status.textContent = purchaseTranslation(key, values);
}

function setPurchaseStatusRaw(message) {
  const status = $("#purchase-status");
  if (!status) return;
  delete status.dataset.purchaseI18n;
  delete status.dataset.purchaseValues;
  status.textContent = message;
}

function setPurchaseButtonLabel(key) {
  const label = $("#purchase-button-label");
  if (!label) return;
  label.dataset.purchaseI18n = key;
  label.textContent = NAV_TRANSLATIONS[key][currentLanguage];
}

function applyPurchaseDialogLanguage() {
  const confirmButton = $("#purchase-confirm");
  if (!confirmButton) return;
  const level = confirmButton.dataset.level;
  text("#dialog-title", purchaseTranslation("purchase.title", { level }));
  $$("#dialog-content [data-purchase-i18n]").forEach((element) => {
    const values = {};
    if (element.dataset.purchaseLevel) values.level = element.dataset.purchaseLevel;
    if (element.dataset.purchaseAmount) values.amount = element.dataset.purchaseAmount;
    element.textContent = purchaseTranslation(element.dataset.purchaseI18n, values);
  });
  $$("#dialog-content [data-purchase-placeholder]").forEach((element) => {
    element.placeholder = NAV_TRANSLATIONS[element.dataset.purchasePlaceholder][currentLanguage];
  });
  const status = $("#purchase-status");
  if (status?.dataset.purchaseI18n) {
    let values = {};
    try { values = JSON.parse(status.dataset.purchaseValues || "{}"); } catch {}
    status.textContent = purchaseTranslation(status.dataset.purchaseI18n, values);
  }
  const buttonLabel = $("#purchase-button-label");
  if (buttonLabel?.dataset.purchaseI18n) {
    buttonLabel.textContent = NAV_TRANSLATIONS[buttonLabel.dataset.purchaseI18n][currentLanguage];
  }
}

function showNextLevelPurchaseDialog() {
  if (CONFIG.orderPurchasesPaused) return notify(NAV_TRANSLATIONS["orders.pauseNotice"][currentLanguage]);
  if (!account || !chainData) {
    notify("请先连接钱包并读取主网数据。");
    return;
  }
  const currentLevel = Number(chainData.player.level);
  const nextLevel = Number(chainData.player.nextLevel);
  if (!nextLevel || nextLevel !== currentLevel + 1) {
    notify("当前已达到最高等级，或链上等级数据需要刷新。");
    return;
  }

  const content = $("#dialog-content");
  if (!content) return notify("无法打开开通确认窗口。");
  const firstPurchase = currentLevel === 0;
  const linkedReferrerCode = firstPurchase ? referralCodeFromLink() : "";
  const nextPrice = ethers.formatEther(chainData.player.nextPrice);
  const referrerNotice = chainData.player.referrer === ethers.ZeroAddress
    ? "purchase.noReferrer" : "purchase.referrerBound";
  content.innerHTML = `<p class="dialog-text" data-purchase-i18n="purchase.intro">${NAV_TRANSLATIONS["purchase.intro"][currentLanguage]}</p>
    ${firstPurchase ? linkedReferrerCode
      ? `<div class="referrer-prefill"><span data-purchase-i18n="purchase.referrer">${NAV_TRANSLATIONS["purchase.referrer"][currentLanguage]}</span><strong>${linkedReferrerCode}</strong><button class="text-btn" type="button" data-action="edit-referrer" data-purchase-i18n="purchase.edit">${NAV_TRANSLATIONS["purchase.edit"][currentLanguage]}</button></div>
    <div id="referrer-edit-field" hidden><label class="dialog-text" for="referrer-code" data-purchase-i18n="purchase.referrerOptional">${NAV_TRANSLATIONS["purchase.referrerOptional"][currentLanguage]}</label>
    <input id="referrer-code" type="text" inputmode="numeric" autocomplete="off" maxlength="6" data-purchase-placeholder="purchase.referrerPlaceholder" placeholder="${NAV_TRANSLATIONS["purchase.referrerPlaceholder"][currentLanguage]}" value="${linkedReferrerCode}"></div>`
      : `<label class="dialog-text" for="referrer-code" data-purchase-i18n="purchase.referrerOptional">${NAV_TRANSLATIONS["purchase.referrerOptional"][currentLanguage]}</label>
    <input id="referrer-code" type="text" inputmode="numeric" autocomplete="off" maxlength="6" data-purchase-placeholder="purchase.referrerPlaceholder" placeholder="${NAV_TRANSLATIONS["purchase.referrerPlaceholder"][currentLanguage]}">`
      : `<p class="dialog-text" data-purchase-i18n="${referrerNotice}">${NAV_TRANSLATIONS[referrerNotice][currentLanguage]}</p>`}
    <p class="dialog-text"><span data-purchase-i18n="purchase.amount" data-purchase-level="${nextLevel}" data-purchase-amount="${nextPrice}">${purchaseTranslation("purchase.amount", { level: nextLevel, amount: nextPrice })}</span></p>
    <p class="dialog-text" id="purchase-status" role="status" data-purchase-i18n="purchase.status.ready" data-purchase-values="{}">${NAV_TRANSLATIONS["purchase.status.ready"][currentLanguage]}</p>
    <button class="button button-gold" id="purchase-confirm" type="button" data-level="${nextLevel}" data-action="purchase-confirm"><span class="button-spinner" aria-hidden="true" hidden></span><span id="purchase-button-label" data-purchase-i18n="purchase.button.continue">${NAV_TRANSLATIONS["purchase.button.continue"][currentLanguage]}</span></button>`;
  const dialog = $("#app-dialog");
  if (dialog) {
    text("#dialog-title", purchaseTranslation("purchase.title", { level: nextLevel }));
    if (!dialog.open) dialog.showModal();
  }
}

function showDirectMatrixClaimDialog() {
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  if (!account || !chainData) { notify(t("claim.shared.noWallet")); return; }
  const direct = chainData.rewards.directClaimable;
  const matrix = chainData.rewards.matrixClaimable;
  if (direct + matrix === 0n) { notify(t("claim.shared.noDirect")); return; }
  setRuntimeTranslation("#dialog-title", "claim.direct.title");
  const content = $("#dialog-content");
  if (!content) return notify(currentLanguage === "en" ? "Could not open the claim dialog." : "无法打开领取确认窗口。");
  content.innerHTML = `<p class="dialog-text" data-i18n="claim.direct.intro">${t("claim.direct.intro")}</p>
    <p class="dialog-text"><span data-i18n="claim.direct.direct">${t("claim.direct.direct")}</span><strong>${formatBNB(direct)}</strong><br><span data-i18n="claim.direct.matrix">${t("claim.direct.matrix")}</span><strong>${formatBNB(matrix)}</strong><br><span data-i18n="claim.direct.total">${t("claim.direct.total")}</span><strong>${formatBNB(direct + matrix)}</strong></p>
    <p class="dialog-text" id="claim-status" role="status" data-i18n="claim.direct.ready">${t("claim.direct.ready")}</p>
    <button class="button button-gold" id="claim-confirm" type="button" data-action="claim-confirm"><span class="button-spinner" aria-hidden="true" hidden></span><span id="claim-button-label" data-i18n="claim.direct.confirm">${t("claim.direct.confirm")}</span></button>`;
  const dialog = $("#app-dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

function showGlobalClaimDialog() {
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  if (!account || !chainData) { notify(t("claim.shared.noWallet")); return; }
  if (chainData.globalTokens === 0n) { notify(t("claim.shared.noGlobal")); return; }
  setRuntimeTranslation("#dialog-title", "claim.global.title");
  const content = $("#dialog-content");
  if (!content) return notify(currentLanguage === "en" ? "Could not open the claim dialog." : "无法打开领取确认窗口。");
  content.innerHTML = `<p class="dialog-text" data-i18n="claim.global.intro">${t("claim.global.intro")}</p>
    <p class="dialog-text"><span data-i18n="claim.global.amount">${t("claim.global.amount")}</span><strong>${formatToken(chainData.globalTokens, chainData.tokenDecimals, chainData.tokenSymbol)}</strong></p>
    <p class="dialog-text" id="global-claim-status" role="status" data-i18n="claim.global.ready">${t("claim.global.ready")}</p>
    <button class="button button-gold" id="global-claim-confirm" type="button" data-action="global-claim-confirm"><span class="button-spinner" aria-hidden="true" hidden></span><span id="global-claim-button-label" data-i18n="claim.direct.confirm">${t("claim.direct.confirm")}</span></button>`;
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
  setRuntimeTranslation(buttonLabel, "claim.shared.checking");
  setLoading(true, NAV_TRANSLATIONS["claim.shared.checking"][currentLanguage]);
  setRuntimeTranslation("#global-claim-status", "claim.global.checking");

  try {
    if (!provider || !account) throw new Error("请先连接钱包。");
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 主网。");

    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error("钱包账户已变化，请重新连接并刷新数据。");
    }

    const vault = configuredVault(signer);
    const amount = await vault.globalDividendBalance(account);
    if (amount === 0n) throw new Error("链上当前没有可领取的全球分红代币。");

    setRuntimeTranslation("#global-claim-status", "claim.global.walletReview", { amount: formatToken(amount, chainData.tokenDecimals, chainData.tokenSymbol) });
    setRuntimeTranslation(buttonLabel, "claim.shared.walletConfirm");
    setLoading(true, NAV_TRANSLATIONS["claim.shared.walletConfirm"][currentLanguage]);
    const transaction = await vault.claimGlobalDividend();
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    setRuntimeTranslation("#global-claim-status", "claim.global.submitted", { hash: shortHash });
    $("#global-claim-status")?.setAttribute("title", transaction.hash);
    setRuntimeTranslation(buttonLabel, "claim.global.waiting");
    setLoading(true, NAV_TRANSLATIONS["claim.global.waiting"][currentLanguage]);
    await transaction.wait();

    $("#app-dialog")?.close();
    notify(NAV_TRANSLATIONS["claim.global.success"][currentLanguage]);
    await refreshChainData();
  } catch (error) {
    const cancelled = error?.code === 4001 || error?.code === "ACTION_REJECTED";
    const message = cancelled ? NAV_TRANSLATIONS["claim.global.cancelled"][currentLanguage]
      : error?.shortMessage || error?.reason || error?.message || NAV_TRANSLATIONS["claim.global.failed"][currentLanguage];
    if (cancelled) setRuntimeTranslation("#global-claim-status", "claim.global.cancelled");
    else { const status = $("#global-claim-status"); if (status) { delete status.dataset.runtimeI18n; delete status.dataset.runtimeValues; status.textContent = message; } }
    notify(message);
  } finally {
    globalClaimInProgress = false;
    setRuntimeTranslation(buttonLabel, "claim.direct.confirm");
    setLoading(false, NAV_TRANSLATIONS["claim.direct.confirm"][currentLanguage]);
  }
}

function beijingFounderPeriod(dateValue) {
  const startTimestamp = Date.parse(`${dateValue}T00:00:00Z`);
  const nextDate = new Date(startTimestamp + 86400000).toISOString().slice(0, 10);
  return runtimeTranslation("founder.period", { start: dateValue, end: nextDate });
}

function applyFounderDialogLanguage() {
  const dialog = $("#app-dialog");
  if (!dialog?.open || !$("#founder-day-input")) return;
  $$('[data-i18n]').forEach((element) => {
    const item = NAV_TRANSLATIONS[element.dataset.i18n];
    if (item) element.textContent = item[currentLanguage];
  });
  $$('[data-runtime-i18n]').forEach((element) => {
    let values = {};
    try { values = JSON.parse(element.dataset.runtimeValues || "{}"); } catch {}
    element.textContent = runtimeTranslation(element.dataset.runtimeI18n, values);
  });
}

function showFounderDayDialog() {
  if (!account || !chainData) {
    notify("请先连接钱包并读取主网数据。");
    return;
  }

  const latestClosedDay = chainData.founderDay - 1n;
  if (latestClosedDay < 0n) {
    notify(currentLanguage === "en" ? "No completed founder day yet." : "目前还没有已结束的联创日。");
    return;
  }
  const latestClosedDate = new Date(Number(latestClosedDay) * 86400000).toISOString().slice(0, 10);
  selectedFounderClaimDay = null;
  setRuntimeTranslation("#dialog-title", "founder.title");
  const content = $("#dialog-content");
  if (!content) return notify(currentLanguage === "en" ? "Could not open founder reward lookup." : "无法打开联创奖励查询窗口。");
  content.innerHTML = `<p class="dialog-text" data-i18n="founder.intro">${NAV_TRANSLATIONS["founder.intro"][currentLanguage]}</p>
    <button class="button button-ghost" type="button" data-action="founder-scan" data-i18n="founder.scan">${NAV_TRANSLATIONS["founder.scan"][currentLanguage]}</button>
    <p class="dialog-text" id="founder-scan-status" role="status" data-runtime-i18n="founder.scan.ready">${NAV_TRANSLATIONS["founder.scan.ready"][currentLanguage]}</p>
    <div id="founder-scan-results"></div>
    <p class="dialog-text" data-i18n="founder.earlier">${NAV_TRANSLATIONS["founder.earlier"][currentLanguage]}</p>
    <label class="dialog-text" for="founder-day-input" data-i18n="founder.dateLabel">${NAV_TRANSLATIONS["founder.dateLabel"][currentLanguage]}</label>
    <input id="founder-day-input" type="date" max="${latestClosedDate}" value="${latestClosedDate}">
    <button class="button button-ghost" type="button" data-action="founder-day-lookup" data-i18n="founder.lookup">${NAV_TRANSLATIONS["founder.lookup"][currentLanguage]}</button>
    <p class="dialog-text" id="founder-day-status" role="status" data-runtime-i18n="founder.status.initial">${NAV_TRANSLATIONS["founder.status.initial"][currentLanguage]}</p>
    <button class="button button-gold" id="founder-claim-confirm" type="button" data-action="founder-claim-confirm" hidden><span class="button-spinner" aria-hidden="true" hidden></span><span id="founder-claim-button-label" data-i18n="founder.claim.confirm">${NAV_TRANSLATIONS["founder.claim.confirm"][currentLanguage]}</span></button>`;
  $("#founder-day-input")?.addEventListener("change", () => {
    selectedFounderClaimDay = null;
    const claimButton = $("#founder-claim-confirm");
    if (claimButton) claimButton.hidden = true;
    setRuntimeTranslation("#founder-day-status", "founder.status.dateChanged");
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
  setRuntimeTranslation("#founder-scan-status", "founder.scan.running", { count: days.length });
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
    setRuntimeTranslation("#founder-scan-status", "founder.scan.progress", { completed, total: days.length, count: claimableDays.length });
  }

  if (scanButton) scanButton.disabled = false;
  const total = claimableDays.reduce((sum, item) => sum + item.status.claimable, 0n);
  setRuntimeTranslation("#founder-scan-status", "founder.scan.complete", {
    count: claimableDays.length,
    amount: formatBNB(total),
    failed: failed ? runtimeTranslation("founder.scan.failedDays", { count: failed }) : ""
  });
  if (!results) return;
  if (!claimableDays.length) {
    setRuntimeTranslation(results, failed === days.length ? "founder.results.unavailable" : "founder.results.empty");
    return;
  }

  for (const { day, status } of claimableDays) {
    const dateValue = new Date(Number(day) * 86400000).toISOString().slice(0, 10);
    const row = document.createElement("div");
    row.className = "reward-record";
    const details = document.createElement("div");
    const nextDate = new Date(Date.parse(`${dateValue}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
    const amount = formatBNB(status.claimable);
    details.dataset.runtimeI18n = "founder.periodAmount";
    details.dataset.runtimeValues = JSON.stringify({ start: dateValue, end: nextDate, amount });
    details.textContent = runtimeTranslation("founder.periodAmount", { start: dateValue, end: nextDate, amount });
    const button = document.createElement("button");
    button.className = "button button-ghost record-claim-button";
    button.type = "button";
    button.dataset.action = "founder-select-day";
    button.dataset.founderDay = day.toString();
    button.dataset.founderAmount = status.claimable.toString();
    button.dataset.runtimeI18n = "founder.selectDay";
    button.textContent = NAV_TRANSLATIONS["founder.selectDay"][currentLanguage];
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
    setRuntimeTranslation("#founder-day-status", "founder.status.invalidDate");
    return;
  }

  const day = BigInt(dayNumber);
  selectedFounderClaimDay = null;
  const claimButton = $("#founder-claim-confirm");
  if (claimButton) claimButton.hidden = true;
  setRuntimeTranslation("#founder-day-status", "founder.status.reading");
  try {
    const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, readProvider);
    const status = await vault.founderStatus(account, day);
    const nextDate = new Date(Date.parse(`${dateValue}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
    const periodValues = { start: dateValue, end: nextDate };
    if (!status.settled) {
      setRuntimeTranslation("#founder-day-status", "founder.status.notSettled", periodValues);
      return;
    }
    if (status.claimable === 0n) {
      setRuntimeTranslation("#founder-day-status", "founder.status.zero", periodValues);
      return;
    }

    selectedFounderClaimDay = day;
    setRuntimeTranslation("#founder-day-status", "founder.status.claimable", {
      ...periodValues, count: status.eligibleCount, amount: formatBNB(status.claimable)
    });
    if (claimButton) claimButton.hidden = false;
  } catch (error) {
    const status = $("#founder-day-status");
    if (status) { delete status.dataset.runtimeI18n; delete status.dataset.runtimeValues; status.textContent = error?.shortMessage || error?.message || NAV_TRANSLATIONS["founder.status.queryFailed"][currentLanguage]; }
  }
}

async function claimFounderDay() {
  if (founderClaimInProgress) return;
  const input = $("#founder-day-input");
  const dateValue = input?.value;
  const timestamp = dateValue ? Date.parse(`${dateValue}T00:00:00Z`) : NaN;
  const dayNumber = Math.floor(timestamp / 86400000);
  if (!Number.isSafeInteger(dayNumber) || selectedFounderClaimDay !== BigInt(dayNumber)) {
    setRuntimeTranslation("#founder-day-status", "founder.status.checkFirst");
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
  setRuntimeTranslation(buttonLabel, "claim.shared.checking");
  setLoading(true, NAV_TRANSLATIONS["claim.shared.checking"][currentLanguage]);
  setRuntimeTranslation("#founder-day-status", "founder.status.checkingWallet");
  try {
    if (!provider || !account) throw new Error("请先连接钱包。");
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 主网。");
    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error("钱包账户已变化，请重新连接并刷新数据。");
    }

    const vault = configuredVault(signer);
    const status = await vault.founderStatus(account, selectedFounderClaimDay);
    if (!status.settled || status.claimable === 0n) {
      throw new Error(NAV_TRANSLATIONS["founder.status.noClaimable"][currentLanguage]);
    }
    const nextDate = new Date(timestamp + 86400000).toISOString().slice(0, 10);
    const periodValues = { start: dateValue, end: nextDate, amount: formatBNB(status.claimable) };
    setRuntimeTranslation("#founder-day-status", "founder.status.walletReview", periodValues);
    setRuntimeTranslation(buttonLabel, "founder.status.walletConfirm");
    setLoading(true, NAV_TRANSLATIONS["founder.status.walletConfirm"][currentLanguage]);
    const transaction = await vault.claimFounderReward(selectedFounderClaimDay);
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    setRuntimeTranslation("#founder-day-status", "founder.status.submitted", { hash: shortHash });
    $("#founder-day-status")?.setAttribute("title", transaction.hash);
    setRuntimeTranslation(buttonLabel, "founder.status.waitingChain");
    setLoading(true, NAV_TRANSLATIONS["founder.status.waitingChain"][currentLanguage]);
    await transaction.wait();

    selectedFounderClaimDay = null;
    if (button) button.hidden = true;
    notify(NAV_TRANSLATIONS["founder.status.success"][currentLanguage]);
    await refreshChainData();
    await scanRecentFounderDays();
  } catch (error) {
    const cancelled = error?.code === 4001 || error?.code === "ACTION_REJECTED";
    const message = cancelled ? NAV_TRANSLATIONS["founder.status.cancelled"][currentLanguage]
      : error?.shortMessage || error?.reason || error?.message || NAV_TRANSLATIONS["founder.status.claimFailed"][currentLanguage];
    if (cancelled) setRuntimeTranslation("#founder-day-status", "founder.status.cancelled");
    else { const statusText = $("#founder-day-status"); if (statusText) { delete statusText.dataset.runtimeI18n; delete statusText.dataset.runtimeValues; statusText.textContent = message; } }
    notify(message);
  } finally {
    founderClaimInProgress = false;
    setRuntimeTranslation(buttonLabel, "founder.claim.confirm");
    setLoading(false, NAV_TRANSLATIONS["founder.claim.confirm"][currentLanguage]);
  }
}

function showTeamClaimDialog() {
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  if (!account || !chainData) { notify(NAV_TRANSLATIONS["claim.shared.noWallet"][currentLanguage]); return; }
  if (chainData.teamBNB === 0n) { notify(NAV_TRANSLATIONS["claim.team.none"][currentLanguage]); return; }
  setRuntimeTranslation("#dialog-title", "claim.team.title");
  const content = $("#dialog-content");
  if (!content) return notify(currentLanguage === "en" ? "Could not open the claim dialog." : "无法打开领取确认窗口。");
  content.innerHTML = `<p class="dialog-text" data-i18n="claim.team.intro">${t("claim.team.intro")}</p>
    <p class="dialog-text"><span data-i18n="claim.team.amount">${t("claim.team.amount")}</span><strong>${formatBNB(chainData.teamBNB)}</strong></p>
    <p class="dialog-text" id="team-claim-status" role="status" data-i18n="claim.team.ready">${t("claim.team.ready")}</p>
    <button class="button button-gold" id="team-claim-confirm" type="button" data-action="team-claim-confirm"><span class="button-spinner" aria-hidden="true" hidden></span><span id="team-claim-button-label" data-i18n="claim.direct.confirm">${t("claim.direct.confirm")}</span></button>`;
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
  setRuntimeTranslation(buttonLabel, "claim.shared.checking");
  setLoading(true, NAV_TRANSLATIONS["claim.shared.checking"][currentLanguage]);
  setRuntimeTranslation("#team-claim-status", "claim.team.checking");

  try {
    if (!provider || !account) throw new Error(NAV_TRANSLATIONS["claim.shared.walletRequired"][currentLanguage]);
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error(NAV_TRANSLATIONS["claim.shared.wrongNetwork"][currentLanguage]);

    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error(NAV_TRANSLATIONS["claim.shared.accountChanged"][currentLanguage]);
    }

    const vault = configuredVault(signer);
    const amount = await vault.teamRewardBalance(account);
    if (amount === 0n) throw new Error(NAV_TRANSLATIONS["claim.team.none"][currentLanguage]);

    setRuntimeTranslation("#team-claim-status", "claim.team.walletReview", { amount: formatBNB(amount) });
    setRuntimeTranslation(buttonLabel, "claim.shared.walletConfirm");
    setLoading(true, NAV_TRANSLATIONS["claim.shared.walletConfirm"][currentLanguage]);
    const transaction = await vault.claimTeamRewards();
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    setRuntimeTranslation("#team-claim-status", "claim.team.submitted", { hash: shortHash });
    $("#team-claim-status")?.setAttribute("title", transaction.hash);
    setRuntimeTranslation(buttonLabel, "claim.team.waiting");
    setLoading(true, NAV_TRANSLATIONS["claim.team.waiting"][currentLanguage]);
    await transaction.wait();

    $("#app-dialog")?.close();
    notify(NAV_TRANSLATIONS["claim.team.success"][currentLanguage]);
    await refreshChainData();
  } catch (error) {
    const cancelled = error?.code === 4001 || error?.code === "ACTION_REJECTED";
    const message = cancelled ? NAV_TRANSLATIONS["claim.team.cancelled"][currentLanguage]
      : error?.shortMessage || error?.reason || error?.message || NAV_TRANSLATIONS["claim.team.failed"][currentLanguage];
    if (cancelled) setRuntimeTranslation("#team-claim-status", "claim.team.cancelled");
    else { const status = $("#team-claim-status"); if (status) { delete status.dataset.runtimeI18n; delete status.dataset.runtimeValues; status.textContent = message; } }
    notify(message);
  } finally {
    teamClaimInProgress = false;
    setRuntimeTranslation(buttonLabel, "claim.direct.confirm");
    setLoading(false, NAV_TRANSLATIONS["claim.direct.confirm"][currentLanguage]);
  }
}

function isNothingToClaimError(error) {
  const selector = ethers.id("NothingToClaim()").slice(0, 10).toLowerCase();
  const pending = [error];
  const seen = new Set();
  while (pending.length) {
    const value = pending.pop();
    if (typeof value === "string") {
      if (value.toLowerCase().startsWith(selector)) return true;
      continue;
    }
    if (!value || typeof value !== "object" || seen.has(value)) continue;
    seen.add(value);
    if (value.name === "NothingToClaim") return true;
    for (const key of ["data", "error", "info", "cause", "revert", "value"]) {
      if (value[key] !== undefined) pending.push(value[key]);
    }
  }
  return false;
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
  setRuntimeTranslation(buttonLabel, "claim.shared.checking");
  setLoading(true, NAV_TRANSLATIONS["claim.shared.checking"][currentLanguage]);
  setRuntimeTranslation("#claim-status", "claim.direct.checking");

  try {
    if (!provider || !account) throw new Error("请先连接钱包。");
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 主网。");

    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error("钱包账户已变化，请重新连接并刷新数据。");
    }

    const vault = configuredVault(signer);
    const [player, rewards] = await Promise.all([
      vault.playerStatus(account),
      vault.rewardBalances(account)
    ]);
    const cachedLevel = chainData?.player?.level;
    if (cachedLevel !== undefined && Number(player.level) !== Number(cachedLevel)) {
      await refreshChainData();
      throw new Error("钱包等级状态已变化，请刷新后重试。");
    }
    const total = rewards.directClaimable + rewards.matrixClaimable;
    if (total === 0n) throw new Error(NAV_TRANSLATIONS["claim.shared.noDirect"][currentLanguage]);

    setRuntimeTranslation("#claim-status", "claim.direct.walletReview", { direct: formatBNB(rewards.directClaimable), matrix: formatBNB(rewards.matrixClaimable) });
    setRuntimeTranslation(buttonLabel, "claim.shared.walletConfirm");
    setLoading(true, NAV_TRANSLATIONS["claim.shared.walletConfirm"][currentLanguage]);
    const transaction = await vault.claimDirectAndMatrixRewards();
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    setRuntimeTranslation("#claim-status", "claim.direct.submitted", { hash: shortHash });
    $("#claim-status")?.setAttribute("title", transaction.hash);
    setRuntimeTranslation(buttonLabel, "claim.direct.waiting");
    setLoading(true, NAV_TRANSLATIONS["claim.direct.waiting"][currentLanguage]);
    await transaction.wait();

    $("#app-dialog")?.close();
    notify(NAV_TRANSLATIONS["claim.direct.success"][currentLanguage]);
    await refreshChainData();
  } catch (error) {
    const cancelled = error?.code === 4001 || error?.code === "ACTION_REJECTED";
    const noClaimable = isNothingToClaimError(error);
    const message = cancelled ? NAV_TRANSLATIONS["claim.direct.cancelled"][currentLanguage]
      : noClaimable ? NAV_TRANSLATIONS["claim.shared.noDirect"][currentLanguage]
        : error?.shortMessage || error?.reason || error?.message || NAV_TRANSLATIONS["claim.direct.failed"][currentLanguage];
    if (cancelled) setRuntimeTranslation("#claim-status", "claim.direct.cancelled");
    else if (noClaimable) setRuntimeTranslation("#claim-status", "claim.shared.noDirect");
    else { const status = $("#claim-status"); if (status) { delete status.dataset.runtimeI18n; delete status.dataset.runtimeValues; status.textContent = message; } }
    notify(message);
  } finally {
    claimInProgress = false;
    setRuntimeTranslation(buttonLabel, "claim.direct.confirm");
    setLoading(false, NAV_TRANSLATIONS["claim.direct.confirm"][currentLanguage]);
  }
}

async function purchaseNextLevel() {
  if (CONFIG.orderPurchasesPaused) return notify(NAV_TRANSLATIONS["orders.pauseNotice"][currentLanguage]);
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
  setPurchaseButtonLabel("purchase.status.walletCheck");
  setLoading(true, NAV_TRANSLATIONS["purchase.status.walletCheck"][currentLanguage]);
  setPurchaseStatus("purchase.status.checking");

  try {
    if (!provider || !account) throw new Error("请先连接钱包。");
    const network = await provider.getNetwork();
    if (network.chainId !== CONFIG.chainId) throw new Error("请在钱包中手动切换到 BSC 主网。");

    const signer = await provider.getSigner();
    if ((await signer.getAddress()).toLowerCase() !== account.toLowerCase()) {
      throw new Error("钱包账户已变化，请重新连接并刷新数据。");
    }

    const vault = configuredVault(signer);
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

    setPurchaseStatus("purchase.status.walletReview", { amount: ethers.formatEther(player.nextPrice) });
    setPurchaseButtonLabel("purchase.status.walletConfirm");
    setLoading(true, NAV_TRANSLATIONS["purchase.status.walletConfirm"][currentLanguage]);
    if (CONFIG.orderPurchasesPaused) throw new Error(NAV_TRANSLATIONS["orders.pauseNotice"][currentLanguage]);
    const transaction = await vault.purchaseNextLevel(referrerCode, { value: player.nextPrice });
    const shortHash = `${transaction.hash.slice(0, 10)}…${transaction.hash.slice(-8)}`;
    setPurchaseStatus("purchase.status.submitted", { hash: shortHash });
    $("#purchase-status")?.setAttribute("title", transaction.hash);
    setPurchaseButtonLabel("purchase.status.waitingChain");
    setLoading(true, NAV_TRANSLATIONS["purchase.status.waitingChain"][currentLanguage]);
    await transaction.wait();

    $("#app-dialog")?.close();
    notify(purchaseTranslation("purchase.status.success", { level: nextLevel }));
    await refreshChainData();
  } catch (error) {
    const cancelled = error?.code === 4001 || error?.code === "ACTION_REJECTED";
    const message = transactionErrorMessage(error, "upgrade");
    if (cancelled) setPurchaseStatus("purchase.status.cancelled");
    else setPurchaseStatusRaw(message);
    notify(message);
  } finally {
    purchaseInProgress = false;
    setLoading(false, "继续并打开钱包");
    applyOrderPurchasePause();
  }
}

function bindUI() {
  $("#language-switch")?.addEventListener("click", () => {
    applyLanguage(currentLanguage === "en" ? "zh" : "en");
  });
  $(".wallet-button")?.addEventListener("click", connectWallet);
  $("#refresh-chain")?.addEventListener("click", handleManualRefresh);
  $("#founder-fund-amount")?.addEventListener("input", () => {
    founderFundingPreview = null;
    text("#founder-fund-error", "");
    setFounderFundingStatus("next");
  });
  $("#founder-funding-dialog")?.addEventListener("cancel", (event) => {
    if (founderFundingBusy) event.preventDefault();
  });

  document.addEventListener("click", (event) => {
    if (event.detail > 0 && Date.now() < matrixMapSuppressClickUntil) {
      matrixMapSuppressClickUntil = 0;
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    const mapAction = event.target.closest("[data-matrix-action]");
    if (mapAction) {
      if (mapAction.dataset.matrixAction === "layer") loadMatrixLayer(Number(mapAction.dataset.matrixLayer));
      else controlMatrixMap(mapAction.dataset.matrixAction);
      return;
    }
    const mapNode = event.target.closest("[data-matrix-position]");
    if (mapNode) { loadMatrixPosition(mapNode.dataset.matrixPosition); return; }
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

    if (button.dataset.action === "founder-benefit-refresh") {
      refreshFounderBenefit();
      return;
    }

    if (button.dataset.action === "founder-fund-open") {
      openFounderFunding();
      return;
    }

    if (button.dataset.action === "founder-fund-close") {
      if (!founderFundingBusy) $("#founder-funding-dialog")?.close();
      return;
    }

    if (button.dataset.action === "founder-fund-check") {
      if (!founderFundingBusy) refreshFounderFunding();
      return;
    }

    if (button.dataset.action === "founder-fund-next") {
      proceedFounderFunding();
      return;
    }

    if (button.dataset.action === "claim-founder-benefit") {
      claimFounderBenefit();
      return;
    }

    if (button.dataset.filter) {
      rewardFilter = button.dataset.filter;
      $$("[data-filter]").forEach((item) => {
        item.classList.toggle("active", item === button);
      });
      if (rewardFilter === "founder-benefit") {
        renderFounderBenefit();
        refreshFounderBenefit();
      } else if (chainData) renderRewards(chainData);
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
      const nextDate = new Date(Number(day) * 86400000 + 86400000).toISOString().slice(0, 10);
      setRuntimeTranslation("#founder-day-status", "founder.status.selectedClaim", {
        start: dateValue, end: nextDate, amount: formatBNB(BigInt(button.dataset.founderAmount))
      });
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

    if (button.dataset.action === "refresh-tax") {
      refreshTaxData();
      return;
    }

    if (button.dataset.action === "edit-referrer") {
      const editField = $("#referrer-edit-field");
      if (editField) {
        editField.hidden = false;
        button.hidden = true;
        $("#referrer-code")?.focus();
      }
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
      triggerWorldSettlement();
      return;
    }

    if (button.dataset.action === "settle-global-dividend") {
      triggerGlobalDividendSettlement();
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

    if (button.dataset.action === "explore-rules") {
      showExploreRulesDialog();
      return;
    }

    if (button.dataset.action === "rules") {
      showGameplayGuideDialog();
      return;
    }

    if (button.dataset.action === "allocation") {
      showAllocationDialog();
      return;
    }

    if (["lock", "pool-rules"].includes(button.dataset.action)) {
      showPoolGuideDialog();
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

  document.addEventListener("keydown", (event) => {
    const node = event.target.closest?.("[data-matrix-position]");
    if (node && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); loadMatrixPosition(node.dataset.matrixPosition); }
  });

  $("#app-dialog")?.addEventListener("click", (event) => {
    if (event.target === $("#app-dialog")) $("#app-dialog").close();
  });
  $("#app-dialog")?.addEventListener("close", () => {
    activeHelpDialog = "";
    delete $("#app-dialog").dataset.matrixPosition;
    activeMatrixDialogPosition = "";
  });
}

function configuredVault(signer) {
  if (!CONFIG.mainnetContractsConfigured) {
    throw new Error("主网合约地址尚未配置并核验，暂不能发起交易。");
  }
  return new ethers.Contract(CONFIG.vault, VAULT_ABI, signer);
}

async function connectWallet() {
  if (!window.ethereum) {
    notify(NAV_TRANSLATIONS["global.wallet.noProvider"][currentLanguage]);
    return;
  }

  try {
    const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
    account = accounts[0] || "";
    provider = new ethers.BrowserProvider(window.ethereum);
    setWalletButton();

    if (account) {
      await refreshChainData();
      if (activeView === "rewards" && rewardFilter === "founder-benefit") await refreshFounderBenefit();
    } else clearWalletData();
  } catch (error) {
    notify(error?.shortMessage || error?.message || NAV_TRANSLATIONS["global.wallet.connectFailed"][currentLanguage]);
  }
}

async function collectWorldTokenClaims(poolIds, firstEpoch, nextEpoch, readAmounts) {
  const pools = new Map(poolIds.map(id => [id, { total: 0n, claims: [] }]));
  const batch = [];
  async function flush() {
    const amounts = await readAmounts(batch);
    if (amounts.length !== batch.length || amounts.some(amount => typeof amount !== "bigint" || amount < 0n)) {
      throw new Error("Invalid pool token claim results.");
    }
    for (const [index, { id, epoch }] of batch.entries()) {
      const amount = amounts[index];
      if (amount === 0n) continue;
      const pool = pools.get(id);
      pool.total += amount;
      pool.claims.push({ epoch, amount });
    }
    batch.length = 0;
  }
  for (let epoch = nextEpoch - 1n; epoch >= firstEpoch; epoch--) {
    for (const id of poolIds) {
      batch.push({ id, epoch });
      if (batch.length === 90) await flush();
    }
  }
  if (batch.length) await flush();
  return pools;
}

async function readWorldPools(vault, wallet, lastClosedEpoch, blockTag) {
  const options = { blockTag };
  const prizeAddress = await vault.prizePool(options);
  const prize = new ethers.Contract(prizeAddress, SETTLEMENT_POOL_ABI, readProvider);
  const multicall = new ethers.Contract("0xcA11bde05977b3631167028862bE2a173976CA11", [
    "function aggregate3((address target,bool allowFailure,bytes callData)[]) payable returns((bool success,bytes returnData)[])"
  ], readProvider);
  const method = "pendingWorldPrizeToken";
  const [nextTokenEpoch, poolStatus] = await Promise.all([
    prize.nextTokenEpochToSettle(options),
    Promise.all(POOLS.map(async pool => {
      const [bnb, token] = await Promise.all([
        vault.worldPoolStatus(wallet, pool.id, lastClosedEpoch, options),
        vault.worldPoolTokenStatus(wallet, pool.id, lastClosedEpoch, options)
      ]);
      return { ...pool, epoch: lastClosedEpoch, bnb, token };
    }))
  ]);
  const claims = await collectWorldTokenClaims(POOLS.map(pool => pool.id), CONFIG.firstWorldEpoch, nextTokenEpoch,
    async batch => {
      const results = await multicall.aggregate3.staticCall(batch.map(({ id, epoch }) => [
        vault.target, false, vault.interface.encodeFunctionData(method, [wallet, id, epoch])
      ]), options);
      return results.map(result => {
        if (!result.success) throw new Error("Failed to read pending pool token reward.");
        return vault.interface.decodeFunctionResult(method, result.returnData)[0];
      });
    });
  return poolStatus.map(pool => ({ ...pool, tokenClaims: claims.get(pool.id) }));
}

async function loadSecondaryPageData(view, vault, manager, token, block) {
  const founderDay = BigInt(Math.floor(block.timestamp / 86400));
  const currentEpoch = BigInt(Math.floor((block.timestamp + 8 * 60 * 60) / (12 * 60 * 60)));
  const lastClosedEpoch = currentEpoch > 0n ? currentEpoch - 1n : currentEpoch;
  const base = { blockNumber: block.number, founderDay };

  if (view === "levels") return { ...base, player: await vault.playerStatus(account) };
  if (view === "matrix") return { ...base, player: await vault.playerStatus(account) };
  if (view === "rewards" || view === "pools") {
    const [player, tokenDecimals, tokenSymbol, pools] = await Promise.all([
      view === "pools" ? vault.playerStatus(account) : Promise.resolve(chainData?.player),
      token.decimals(), token.symbol(),
      readWorldPools(vault, account, lastClosedEpoch, block.number)
    ]);
    if (view === "pools" && !player) throw new Error("读取等级状态失败，请刷新重试。");
    if (view === "rewards") {
      const [rewards, globalTokens, teamBNB] = await Promise.all([
        vault.rewardBalances(account), vault.globalDividendBalance(account), vault.teamRewardBalance(account)
      ]);
      return { ...base, rewards, globalTokens, teamBNB, tokenDecimals, tokenSymbol, pools };
    }
    const [prizeAddress, rewardsAddress] = await Promise.all([vault.prizePool(), vault.rewardDistributor()]);
    const prize = new ethers.Contract(prizeAddress, SETTLEMENT_POOL_ABI, readProvider);
    const rewardDistributor = new ethers.Contract(rewardsAddress, SETTLEMENT_REWARDS_ABI, readProvider);
    const [nextBNBEpoch, nextTokenEpoch, nextFounderDay] = await Promise.all([
      prize.nextEpochToSettle(), prize.nextTokenEpochToSettle(), rewardDistributor.nextFounderDayToSettle()
    ]);
    return {
      ...base, player, tokenDecimals, tokenSymbol, pools,
      settlement: { readable: true, currentEpoch, currentFounderDay: founderDay, nextBNBEpoch, nextTokenEpoch, nextFounderDay, cursorsAligned: nextBNBEpoch === nextTokenEpoch }
    };
  }
  if (view === "invite") {
    const wallet = account;
    const options = { blockTag: block.number };
    const eligibility = (async () => {
      try {
        const rewardsAddress = await vault.rewardDistributor(options);
        const rewards = new ethers.Contract(rewardsAddress, FOUNDER_ELIGIBILITY_ABI, readProvider);
        return await rewards.founderEligibleAtDay(wallet, founderDay, options);
      } catch (error) {
        console.warn("联创资格读取失败。", error);
        return null;
      }
    })();
    const [inviteCode, directLv3Plus, founder, teamBNB, founderEligible] = await Promise.all([
      vault.inviteCode(wallet, options), manager.directLv3PlusCount(wallet, options),
      vault.founderStatus(wallet, founderDay, options), vault.teamRewardBalance(wallet, options),
      eligibility
    ]);
    return { ...base, inviteCode, directLv3Plus, founder, teamBNB, founderEligible };
  }
  return base;
}

const MAX_GLOBAL_DIVIDEND_ENTRIES_PER_CALL = 100;

async function readGlobalDividendSettlementState() {
  const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, readProvider);
  const [poolAddress, rewardsAddress, buybackAddress] = await Promise.all([
    vault.prizePool(), vault.rewardDistributor(), vault.buybackExecutor()
  ]);
  const pool = new ethers.Contract(poolAddress, SETTLEMENT_POOL_ABI, readProvider);
  const rewards = new ethers.Contract(rewardsAddress, SETTLEMENT_REWARDS_ABI, readProvider);
  const buyback = new ethers.Contract(buybackAddress, BUYBACK_ABI, readProvider);
  const [nextTokenEpoch, pendingSwapRetryJobs] = await Promise.all([
    pool.nextTokenEpochToSettle(), buyback.pendingSwapRetryJobs()
  ]);
  const boundaryTimestamp = (nextTokenEpoch + 1n) * 12n * 60n * 60n - 8n * 60n * 60n;
  const caughtUp = await rewards.globalDividendQueueCaughtUpThrough(boundaryTimestamp);
  return { caughtUp, pendingSwapRetryJobs, nextTokenEpoch, boundaryTimestamp };
}

function renderGlobalDividendSettlementStatus(state) {
  const button = $("#settle-global-dividend");
  const status = $("#global-dividend-settlement-status");
  const t = (key) => NAV_TRANSLATIONS[key][currentLanguage];
  if (!account) {
    if (button) { button.disabled = true; button.textContent = t("pools.dividend.button.connect"); }
    if (status) status.textContent = t("pools.dividend.connect");
    return;
  }
  if (globalDividendSettlementInProgress) {
    if (button) { button.disabled = true; button.textContent = t("pools.dividend.button.processing"); }
    if (status) status.textContent = t("pools.dividend.button.processing");
    return;
  }
  if (!state) {
    if (button) { button.disabled = true; button.textContent = t("pools.dividend.button.action"); }
    if (status) status.textContent = t("pools.dividend.checking");
    return;
  }
  const swapBlocked = state.pendingSwapRetryJobs > 0n;
  const canAdvance = swapBlocked || !state.caughtUp;
  if (button) {
    button.disabled = !canAdvance;
    button.textContent = t(canAdvance ? "pools.dividend.button.action" : "pools.dividend.button.caughtUp");
  }
  if (status) status.textContent = t(swapBlocked
    ? "pools.dividend.swapBlocked"
    : state.caughtUp ? "pools.dividend.ready" : "pools.dividend.pending");
}

async function refreshGlobalDividendSettlementStatus() {
  if (!account) return renderGlobalDividendSettlementStatus(null);
  renderGlobalDividendSettlementStatus(null);
  const requestedAccount = account;
  try {
    const state = await readGlobalDividendSettlementState();
    if (requestedAccount !== account) return;
    renderGlobalDividendSettlementStatus(state);
  } catch (error) {
    console.warn("全球分红队列状态读取失败。", error);
    if (requestedAccount === account) {
      const button = $("#settle-global-dividend");
      if (button) { button.disabled = true; button.textContent = NAV_TRANSLATIONS["pools.dividend.button.action"][currentLanguage]; }
      text("#global-dividend-settlement-status", NAV_TRANSLATIONS["pools.dividend.readFailed"][currentLanguage]);
    }
  }
}

function renderSecondaryPage(view, data) {
  if (view === "levels") renderLevels(data);
  if (view === "matrix") {
    renderMatrixSummary(data);
    renderMatrix(data);
  }
  if (view === "rewards") {
    text("#rewards-bnb", formatBNB(totalClaimableBNB(data)));
    text("#rewards-token", formatToken(totalClaimableTokens(data), data.tokenDecimals, data.tokenSymbol));
    renderRewards(data);
  }
  if (view === "pools") {
    text("#pool-data-status", "最近已结束周期 · 链上读取");
    renderPools(data);
    const settlementButton = $("#settle-world-epoch");
    const state = settlementProgress(data);
    text("#settlement-queue-status", localizedSettlementLabel(state));
    if (settlementButton) {
      settlementButton.disabled = !account || !state.readable || !state.canAdvance || settlementInProgress;
      settlementButton.textContent = settlementButtonLabel(state);
    }
    refreshGlobalDividendSettlementStatus();
  }
  if (view === "invite") {
    renderInviteDynamicText(data);
  }
}

async function refreshChainData(force = true) {
  if (!provider || !account) {
    setStatus("请连接钱包后读取链上信息。");
    return;
  }
  if (!CONFIG.mainnetContractsConfigured) {
    clearWalletData();
    setStatus("主网合约地址尚未配置并核验，暂不能读取或交易。", true);
    return;
  }

  if (chainDataAccount && chainDataAccount !== account.toLowerCase()) clearWalletData();
  chainDataAccount = account.toLowerCase();
  const requestedView = activeView;
  if (pageRefreshInProgress) {
    if (requestedView !== pageRefreshView) {
      pendingPageRefresh = true;
      pendingPageRefreshForce ||= force;
    }
    return;
  }
  pageRefreshInProgress = true;
  pageRefreshView = requestedView;
  let cacheKey = "";
  const requestId = ++readRequestId;
  const requestedAccount = account;
  const refresh = $("#refresh-chain");
  setPageLoading(true, requestedView);
  if (refresh) refresh.disabled = true;
  if (requestedView === "invite") {
    text("#invite-founder-status", currentLanguage === "en" ? "Checking…" : "正在核实…");
    text("#invite-founder-progress", currentLanguage === "en" ? "Reading on-chain eligibility" : "正在读取链上资格");
  }
  setStatus("正在读取 BSC 主网数据…");

  try {
    const network = await provider.getNetwork();
    if (requestId !== readRequestId) return;
    if (network.chainId !== CONFIG.chainId) {
      clearWalletData();
      setStatus("网络不匹配，请在钱包中手动切换到 BSC 主网。", true);
      return;
    }

    const readNetwork = await readProvider.getNetwork();
    if (readNetwork.chainId !== CONFIG.chainId) throw new Error("读取节点网络不匹配，请检查 RPC 配置。");
    const block = await readProvider.getBlock("latest");
    if (!block) throw new Error("读取节点未返回最新区块，请刷新重试。");
    cacheKey = `${account.toLowerCase()}:${network.chainId}:${requestedView}`;
    if (force) pageDataCache.clear();
    const cached = pageDataCache.get(cacheKey);
    if (!force && cached && Date.now() - cached.timestamp < PAGE_CACHE_TTL_MS && cached.data.blockNumber === block.number) {
      if (requestId !== readRequestId || requestedAccount !== account) return;
      chainData = { ...(chainData ?? {}), ...cached.data };
      if (requestedView === "overview") renderChainData();
      else renderSecondaryPage(requestedView, chainData);
      setStatus(`已连接 ${shortAddress(account)} · BSC 主网 · 区块 ${block.number}`);
      return;
    }
    const code = await Promise.all([
      readProvider.getCode(CONFIG.vault),
      readProvider.getCode(CONFIG.manager),
      readProvider.getCode(CONFIG.token)
    ]);
    if (code.some((item) => item === "0x")) {
      throw new Error("Vault、Manager 或 Token 地址没有合约代码，请核对主网部署地址。");
    }

    const vault = new ethers.Contract(CONFIG.vault, VAULT_ABI, readProvider);
    const manager = new ethers.Contract(CONFIG.manager, MANAGER_ABI, readProvider);
    const token = new ethers.Contract(CONFIG.token, TOKEN_ABI, readProvider);
    const positionOrdering = await readMatrixPositionOrdering(manager);
    if (requestId !== readRequestId || requestedAccount !== account) return;
    matrixPositionOrdering = positionOrdering;

    const founderDay = BigInt(Math.floor(block.timestamp / 86400));
    const currentEpoch = BigInt(Math.floor((block.timestamp + 8 * 60 * 60) / (12 * 60 * 60)));
    const lastClosedEpoch = currentEpoch > 0n ? currentEpoch - 1n : currentEpoch;

    if (requestedView !== "overview") {
      const pageData = await loadSecondaryPageData(requestedView, vault, manager, token, block);
      if (requestId !== readRequestId || requestedAccount !== account) return;
      chainData = { ...(chainData ?? {}), ...pageData };
      pageDataCache.set(cacheKey, { timestamp: Date.now(), data: pageData });
      renderSecondaryPage(requestedView, chainData);
      setStatus(`已连接 ${shortAddress(account)} · BSC 主网 · 区块 ${block.number}`);
      return;
    }

    const [
      player,
      rewards,
      globalTokens,
      teamBNB,
      reinvest,
      tokenDecimals,
      tokenSymbol,
      pools
    ] = await Promise.all([
      vault.playerStatus(account),
      vault.rewardBalances(account),
      vault.globalDividendBalance(account),
      vault.teamRewardBalance(account),
      vault.reinvestStatus(account),
      token.decimals(),
      token.symbol(),
      readWorldPools(vault, requestedAccount, lastClosedEpoch, block.number)
    ]);

    const [lifetimePaid, lifetimeRewardEquivalent, lifetimeRewardCapacity, remainingRewardCapacity, settlementCaughtUp, freeGrant] = await Promise.all([
      manager.lifetimePaidBNB(requestedAccount),
      manager.lifetimeRewardEquivalentBNB(requestedAccount),
      manager.lifetimeRewardCapacity(requestedAccount),
      manager.remainingRewardCapacity(requestedAccount),
      vault.rewardSettlementCaughtUp().catch(() => null),
      manager.freeGrants(requestedAccount).catch(() => null)
    ]);
    const settlement = { readable: false };
    let treasury = { readable: false };
    try {
      const pendingTax = await vault.totalPendingTax();
      const previousTreasury = chainData?.treasury;
      treasury = {
        readable: true, pendingTax,
        processableTaxBatches: pendingTax > 0n ? previousTreasury?.processableTaxBatches ?? [] : [],
        scanLimited: previousTreasury?.scanLimited ?? false,
        scanNextEpoch: previousTreasury?.scanNextEpoch ?? 0n,
        taxScanError: previousTreasury?.taxScanError ?? false,
        taxScanned: previousTreasury?.taxScanned ?? false
      };
    } catch (error) {
      treasury.error = true;
      console.warn("税收分配余额读取失败。", error);
    }

    if (requestId !== readRequestId || requestedAccount !== account) return;

    chainData = {
      blockNumber: block.number,
      founderDay,
      settlement,
      treasury,
      player,
      rewards,
      globalTokens,
      teamBNB,
      reinvest,
      lifetimePaid,
      freeGrantBasis: freeGrant?.capacityBasis ?? 0n,
      lifetimeRewardEquivalent,
      lifetimeRewardCapacity,
      remainingRewardCapacity,
      settlementCaughtUp,
      tokenDecimals,
      tokenSymbol,
      pools
    };

    pageDataCache.set(cacheKey, { timestamp: Date.now(), data: chainData });
    renderChainData();
    setStatus(`已连接 ${shortAddress(account)} · BSC 主网 · 区块 ${block.number}`);
  } catch (error) {
    if (requestId === readRequestId) {
      console.error(error);
      if (requestedView === "overview") clearWalletData();
      else {
        pageDataCache.delete(cacheKey);
        if (requestedView === "invite") {
          if (chainData) chainData.founderEligible = null;
          renderInviteDynamicText(chainData);
        }
      }
      setStatus(error?.shortMessage || error?.message || "读取失败，请刷新重试。", true);
    }
  } finally {
    setPageLoading(false);
    pageRefreshInProgress = false;
    pageRefreshView = "";
    updateManualRefreshButton();
    if (pendingPageRefresh) {
      const nextForce = pendingPageRefreshForce;
      pendingPageRefresh = false;
      pendingPageRefreshForce = false;
      window.setTimeout(() => refreshChainData(nextForce), 0);
    }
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
  founderBenefitRequest++;
  founderFundingRequest++;
  founderFundingSnapshot = null;
  founderFundingPreview = null;
  founderFundingBlocked = true;
  founderBenefitSnapshot = null;
  founderBenefitMessage = "";
  founderBenefitPendingHash = "";
  clearTimeout(manualRefreshTimer);
  manualRefreshTimer = null;
  manualRefreshCooldownUntil = 0;
  account = accounts[0] || "";
  if (!account) {
    if ($("#founder-funding-dialog")?.open && !founderFundingBusy) setFounderFundingStatus("connect");
    resetForDisconnectedWallet();
    return;
  }
  provider = new ethers.BrowserProvider(window.ethereum);
  setWalletButton();
  const wallet = account;
  if ($("#founder-funding-dialog")?.open && !founderFundingBusy) refreshFounderFunding();
  refreshChainData().then(() => {
    if (account === wallet && activeView === "rewards" && rewardFilter === "founder-benefit") refreshFounderBenefit();
  });
}

function initialize() {
  bindUI();
  applyLanguage(currentLanguage);
  renderLevels();
  window.matchMedia("(max-width: 480px)").addEventListener("change", setWalletButton);
  updatePoolCountdown();
  window.setInterval(updatePoolCountdown, 1000);

  if (window.ethereum) {
    provider = new ethers.BrowserProvider(window.ethereum);
    window.ethereum.on?.("accountsChanged", onAccountsChanged);
    window.ethereum.on?.("chainChanged", () => {
      pageDataCache.clear();
      window.location.reload();
    });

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
