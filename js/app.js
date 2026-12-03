// 羊礼 GOAT FORTUNES：纯前端交互演示。
// 不连接真实钱包，不签名，不发送交易。
// 数据与渲染均在此文件；示例状态保存在 sessionStorage 中。

'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const icon = id => `<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;
const FEES = [.01, .02, .04, .08, .16, .32, .64];
const ROUTES = [['公排礼赏', 40, 'BNB，给对应达标接收人'], ['羊群分红', 10, '买币后按有效权重分配'], ['三羊礼池', 15, '买币后进入三个子池'], ['直推奖', 10, 'BNB，给绑定推荐人'], ['团队奖', 10, 'BNB，按邀请层级资格分配'], ['回购锁仓', 10, '为付款人买币，独立锁仓'], ['回购销毁', 5, '买币销毁，不作为用户奖励']];
const TITLES = {
  overview : '礼遇总览', levels : '七阶开礼', matrix : '全球公排', rewards : '奖励中心', pools : '三羊礼池', invite : '我的邀请'
}
;
const DEFAULT = {
  connected : false, level : 0, earned : 0, bnb : 0, tokens : 0, claimed : false, referred : false
}
;
let state = {
  ...DEFAULT
}
;
try {
  const saved = JSON.parse(sessionStorage.getItem('goat-fortunes-ui-demo'));
  if(saved && typeof saved.connected === 'boolean' && Number.isInteger(saved.level) && saved.level >= 0 && saved.level <= 7)state = {
    ...DEFAULT, ...saved
  }
}
catch {
}
let selectedTier = state.level?Math.min(state.level + 1, 7) : 1;
let rewardFilter = 'all', toastTimeout, currentView = 'overview';
const cumulative = n => n?Number(FEES.slice(0, n).reduce((a, b) => a + b, 0).toFixed(2)) : 0;
const money = n => Number(n).toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
const save = () => {
  try {
    sessionStorage.setItem('goat-fortunes-ui-demo', JSON.stringify(state))
  }
  catch {
  }
}
;
const poolNames = n => n < 5?'尚未解锁礼池' : n === 5?'LV5 礼池' : n === 6?'LV5 / LV6 礼池' : 'LV5 / LV6 / LV7 礼池';
function toast(message) {
  $('#toast').textContent = message;
  $('#toast').classList.add('visible');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => $('#toast').classList.remove('visible'), 3600)
}
function modal(title, html) {
  $('#dialog-title').textContent = title;
  $('#dialog-content').innerHTML = html;
  if(!$('#app-dialog').open)$('#app-dialog').showModal()
}
function closeModal() {
  $('#app-dialog').close()
}
function go(view, updateHash = true) {
  if(!TITLES[view])view = 'overview';
  currentView = view;
  $$('.view').forEach(e => e.hidden = e.id !== 'view-' + view);
  $$('[data-view]').forEach(e => {
    e.classList.toggle('active', e.dataset.view === view);
    if(e.closest('nav'))e.setAttribute('aria-current', e.dataset.view === view?'page' : 'false')
  }
  );
  $('#current-page').textContent = TITLES[view];
  if(updateHash)history.replaceState(null, '', '#' + view);
  window.scrollTo( {
    top : 0, behavior : 'instant'
  }
  );
  render()
}
function render() {
  const active = state.connected, cap = cumulative(state.level) * 3;
  $('#wallet-label').textContent = active?'演示账户' : '连接钱包';
  $('#demo-toggle').textContent = active?'退出演示' : '体验演示账户';
  $('#account-status').textContent = active?'演示账户 · 非链上数据' : '连接钱包后查看';
  $('#level-metric').textContent = active && state.level?'LV' + state.level : '未开通';
  $('#level-desc').textContent = active && state.level?`累计投入 ${money(cumulative(state.level))} BNB` : '从 LV1 开始，逐级解锁';
  $('#earned-metric').textContent = active?money(state.earned) : '—';
  $('#cap-metric').textContent = active?` / ${money(cap)}` : ' / —';
  const percent = cap?Math.min(100, state.earned / cap * 100) : 0;
  $('#gate-progress').style.width = percent + '%';
  $('.progress-track').setAttribute('aria-valuenow', String(Math.round(percent)));
  $('#claim-metric').textContent = active?money(state.bnb) : '—';
  $('#token-claim-label').textContent = active?`${state.tokens.toLocaleString()} 枚代币另行查看` : '代币奖励另行查看';
  const next = Math.min(state.level + 1, 7);
  $('#next-level-label').textContent = state.level === 7?'已开通真实最高等级' : state.level?`下一阶 · LV${next}` : '首次开通 · LV1';
  $('#next-level-cost').textContent = state.level === 7?'1.27' : money(FEES[next - 1]);
  $('#next-level-button').textContent = state.level === 7?'查看新轮规则' : `${state.level?'升级' : '开通'} LV${next}`;
  $('#home-level-strip').innerHTML = FEES.map((f, i) => `<button class="level-mini ${i + 1 <= state.level?'owned' : ''} ${i + 1 === next?'active' : ''}" data-tier="${i + 1}" aria-label="查看 LV${i + 1} 等级"><b>LV${i + 1}</b><small>${money(f)}</small></button>`).join('');
  $('#rewards-bnb').textContent = active?money(state.bnb) : '—';
  $('#rewards-token').textContent = active?state.tokens.toLocaleString() : '—';
  $('#my-position').textContent = active?'# 6' : '—';
  $('#my-coverage').textContent = active?`1–${state.level} 层` : '—';
  $('#invite-code').textContent = active?'https://example.invalid/invite/gf-demo' : '连接演示账户后生成示例邀请链接';
  $('#founder-direct').textContent = active?'1 / 5' : '— / 5';
  $('#founder-volume').textContent = active?'7.2 / 10 BNB' : '— / 10 BNB';
  renderLevels();
  renderRewards();
  renderPools();
  renderInvite();
}
function renderLevels() {
  $('#tier-tabs').innerHTML = FEES.map((f, i) => `<button role="tab" aria-selected="${selectedTier === i + 1}" data-select-tier="${i + 1}" class="tier-tab ${selectedTier === i + 1?'active' : ''}"><strong>LV${i + 1}</strong><small>${i + 1 <= state.level?'已开通' : money(f) + ' BNB'}</small></button>`).join('');
  const n = selectedTier, owned = n <= state.level, next = n === state.level + 1, disabled = state.connected && (owned || !next);
  $('#tier-detail').innerHTML = `<div class="tier-medal">LV${n}</div><div class="tier-info"><span class="section-kicker">THE NEXT GIFT</span><h2>LV${n} · ${['初礼', '启礼', '聚礼', '进礼', '丰礼', '盛礼', '尊礼'][n - 1]}</h2><p>真实公排位置不变，按对应等级参与奖励。</p><div class="tier-benefits"><span>公排覆盖 1${n > 1?'–' + n : ''} 层</span><span>${poolNames(n)}</span></div></div><div class="tier-cost"><strong>${money(FEES[n - 1])}<small> BNB</small></strong><p>累计开通至本级 ${money(cumulative(n))} BNB</p><button class="button button-gold" data-order-tier="${n}" ${disabled?'disabled' : ''}>${owned?'已开通' : state.connected && !next?'需逐级开通' : `预览${state.level?'升级' : '开通'} LV${n}`}</button></div>`;
  $('#levels-table').innerHTML = FEES.map((f, i) => `<tr><td>LV${i + 1}</td><td>${money(f)}</td><td>${money(cumulative(i + 1))}</td><td>第 1${i?'–' + (i + 1) : ''} 层</td><td>${poolNames(i + 1).replace('尚未解锁礼池', '—')}</td></tr>`).join('');
}
function renderRewards() {
  if(!state.connected) {
    $('#reward-records').innerHTML = `<div class="empty-state">${icon('wallet')}<p>连接演示账户，查看奖励与领取流程。</p><button class="button button-gold" data-action="wallet">体验演示账户</button></div>`;
    return
  }
  const rows = [ {
    type : 'bnb', icon : 'tree', name : '公排礼赏', sub : '示例记录 · 按公排资格计奖', amount : '0.008 BNB'
  }
  , {
    type : 'bnb', icon : 'people', name : '直推奖励', sub : '示例记录 · 绑定推荐关系', amount : '0.004 BNB'
  }
  , {
    type : 'token', icon : 'gift', name : '羊群分红', sub : '示例记录 · 已记入可领取余额', amount : '120 枚代币'
  }
  , {
    type : 'lock', icon : 'lock', name : '独立锁仓批次 · 示例 01', sub : '锁仓规则演示 · 尚未开始释放', amount : '1,000 枚代币', status : '独立锁仓中'
  }
  ].filter(r => rewardFilter === 'all' || r.type === rewardFilter);
  $('#reward-records').innerHTML = rows.map(r => `<div class="reward-record"><div class="record-leading"><span class="record-icon">${icon(r.icon)}</span><div><span class="record-title">${r.name}</span><small class="record-sub">${r.sub}</small></div></div><div class="record-amount">${r.amount}<small>${r.status || (state.claimed?'已模拟领取' : '可模拟领取')}</small></div></div>`).join('');
  $$('[data-filter]').forEach(b => {
    b.classList.toggle('active', b.dataset.filter === rewardFilter);
    b.setAttribute('aria-selected', b.dataset.filter === rewardFilter?'true' : 'false')
  }
  );
}
function renderPools() {
  const data = [ {
    lv : 5, pct : 50, balance : 125000
  }
  , {
    lv : 6, pct : 30, balance : 75000
  }
  , {
    lv : 7, pct : 20, balance : 50000
  }
  ];
  const eligible = state.connected && state.earned < cumulative(state.level) * 3;
  $('#pool-cards').innerHTML = data.map(p => {
    const unlocked = eligible && state.level >= p.lv;
    return `<article class="pool-card"><div class="pool-card-top"><div class="pool-medal">LV${p.lv}</div><span>分池比例 ${p.pct}%</span></div><h2 class="pool-name">${['丰礼', '盛礼', '尊礼'][p.lv - 5]}池</h2><span class="micro">示例可分配余额</span><strong class="pool-total">${p.balance.toLocaleString()} <small>枚代币</small></strong><div class="pool-details"><div><span>下期释放示例 · 余额 5%</span><b>${(p.balance * .05).toLocaleString()} 枚</b></div><div><span>我的有效权重</span><b>${unlocked?'1 份 · 演示' : '—'}</b></div><div><span>参与资格</span><b>LV${p.lv}${p.lv < 7?' 及以上' : ''}</b></div></div><button class="button ${unlocked?'button-gold' : 'button-ghost'}" data-pool="${p.lv}">${unlocked?'查看我的礼池奖励' : `了解 LV${p.lv} 礼池`}</button></article>`
  }
  ).join('');
}
function renderInvite() {
  const percentages = [2, 2, 1, 1, 1, 1, 2];
  $('#invite-unlocks').innerHTML = percentages.map((p, i) => `<div class="unlock-row ${state.connected && i < 3?'open' : ''}"><strong>第 ${i + 2} 层 · ${p}%</strong><span>直推 ${i + 1} 名 LV3+</span><small>${state.connected && i < 3?'已解锁 · 示例' : '未解锁'}</small></div>`).join('');
}
function wallet() {
  modal(state.connected?'演示账户' : '连接你的羊礼旅程', `<p class="dialog-text">此版本为交互设计预览，尚未接入链上钱包。你可以体验等级开通、升级和奖励领取；所有操作仅修改浏览器内的演示数据。</p><div class="dialog-alert">不读取真实钱包、不请求签名、不发送交易，不需要提供助记词或私钥。</div><div class="dialog-actions"><button class="button button-ghost" data-action="close">先看看</button><button class="button button-gold" data-action="${state.connected?'disconnect' : 'demo-start'}">${state.connected?'退出演示账户' : '进入演示账户'}</button></div>`)
}
function startDemo() {
  state = {
    connected : true, level : 3, earned : .084, bnb : .012, tokens : 120, claimed : false, referred : true
  }
  ;
  selectedTier = 4;
  save();
  render();
  closeModal();
  toast('已进入演示账户，数据均为示例')
}
function order(n) {
  if(!state.connected) {
    wallet();
    return
  }
  if(state.level === 7) {
    modal('开启新一轮的规则', `<p class="dialog-text">真实 LV7 三项累计奖励达线后，可从虚拟 LV1 开启新轮，费用 0.01 BNB。各轮独立累计，按等级逐级开通。</p><div class="dialog-alert">当前演示未达到 LV7 达线条件，不可开启虚拟轮。这里仅展示规则，不更改奖励或权重。</div><button class="button button-gold" data-action="close">我知道了</button>`);
    return
  }
  if(n !== state.level + 1) {
    toast('需要按等级顺序逐级开通');
    return
  }
  modal(`预览${state.level?'升级' : '开通'} LV${n}`, `<p class="dialog-text">核对本档费用与累计投入。演示确认后只更新界面等级，不会扣除 BNB。</p><div class="dialog-cost"><span>LV${n} 本档费用</span><b>${money(FEES[n - 1])} BNB</b></div><div class="dialog-cost"><span>开通后累计投入</span><b>${money(cumulative(n))} BNB</b></div><div class="dialog-cost"><span>三项奖励累计停发线</span><b>${money(cumulative(n) * 3)} BNB</b></div>${!state.level?'<label class="dialog-label" for="referral-input">推荐关系 · 仅作交互演示</label><input class="dialog-input" id="referral-input" placeholder="输入示例邀请码，如 GF888" value="GF888" maxlength="32">' : ''}<div class="dialog-alert">按 40% / 10% / 15% / 10% / 10% / 10% / 5% 分账。额度不是收益承诺；链上 Gas 未接入，不做估算。</div><div class="dialog-actions"><button class="button button-ghost" data-action="close">取消</button><button class="button button-gold" data-confirm-order="${n}">确认模拟${state.level?'升级' : '开通'}</button></div>`)
}
function confirmOrder(n) {
  if(!state.connected || n !== state.level + 1 || n > 7) {
    closeModal();
    return
  }
  const input = $('#referral-input');
  if(input && !input.value.trim()) {
    input.focus();
    toast('请填写示例邀请码');
    return
  }
  state.level = n;
  state.referred = true;
  selectedTier = Math.min(n + 1, 7);
  save();
  render();
  closeModal();
  toast(`演示 LV${n} 已开通，未发起任何链上交易`)
}
function claim() {
  if(!state.connected) {
    wallet();
    return
  }
  if(!state.bnb && !state.tokens) {
    toast('当前演示奖励已全部领取，可重置演示再体验');
    return
  }
  modal('领取可用奖励', `<p class="dialog-text">已记入可领取余额的奖励，用户自行领取。真实版本需要支付网络 Gas，本设计预览不会请求签名或实际转账。</p><div class="dialog-cost"><span>BNB 奖励 · 示例</span><b>${money(state.bnb)} BNB</b></div><div class="dialog-cost"><span>代币奖励 · 示例</span><b>${state.tokens.toLocaleString()} 枚</b></div><div class="dialog-alert">本操作不产生真实资产。未释放的锁仓代币不在本次模拟领取范围内。</div><div class="dialog-actions"><button class="button button-ghost" data-action="close">取消</button><button class="button button-gold" data-action="claim-confirm">确认模拟领取</button></div>`)
}
function rules() {
  modal('先看懂，再开礼', `<p class="dialog-text">七级逐级开通，公排与邀请分开计奖。以下为已确认玩法的界面展示，并非实际运行中的合约。</p><details open><summary>怎样参与？</summary><p>连接钱包、核对推荐关系，然后从 LV1 的 0.01 BNB 开始。绑定后关系不修改，升级不重新取得真实公排位置。</p></details><details><summary>有哪些奖励？</summary><p>公排礼赏、羊群分红、三羊礼池、直推奖、团队奖、联创分配，分别看等级、关系、有效权重和对应资格。付款人另有回购锁仓代币。</p></details><details><summary>三倍线意味着什么？</summary><p>公排、全球分红与世界礼池三项累计达到本轮累计投入的三倍后暂停新增，不是承诺可以获得三倍收益。升级抬高总线，已记入的奖励不清零。</p></details><details><summary>奖励如何领取？</summary><p>进入可领取余额即计入奖励。用户自行领取并支付 Gas；礼池已分配余额不设 12 小时领取期限。锁仓部分只可领取已释放数量。</p></details><button class="button button-gold" data-action="close">了解了</button>`)
}
const actions = {
  wallet, rules, 'demo-start' : startDemo, demo : () => state.connected?actions.disconnect() : startDemo(), disconnect : () => {
    state = {
      ...DEFAULT
    }
    ;
    selectedTier = 1;
    save();
    render();
    closeModal();
    toast('已退出演示账户')
  }
  , close : closeModal, activate : () => order(Math.min(state.level + 1, 7)), claim, 'claim-confirm' : () => {
    if(!state.connected)return;
    state.bnb = 0;
    state.tokens = 0;
    state.claimed = true;
    save();
    render();
    closeModal();
    toast('模拟领取完成，无真实资产转账')
  }
  , gate : () => modal('本轮奖励额度', `<p class="dialog-text">公排礼赏 + 羊群分红 + 三羊礼池，合计按本轮累计投入核算三倍停发线。奖励进入可领取余额即计入，不以是否点领取判断。</p><div class="dialog-cost"><span>LV5 累计投入示例</span><b>0.31 BNB</b></div><div class="dialog-cost"><span>三项累计停发线</span><b>0.93 BNB</b></div><div class="dialog-alert">升级至 LV6 后，累计投入 0.63 BNB，总线抬至 1.89 BNB，旧奖励继续累计。直推、团队、联创按各自规则执行。三倍是奖励停发门槛，不是预期回报。</div><button class="button button-gold" data-action="close">清楚了</button>`), allocation : () => modal('订单的七个去向', `<p class="dialog-text">以下比例以订单金额为基数，合计 100%。每条路线有不同接收对象，不是付款人可同时领取的收益率。</p><div class="modal-allocation">${ROUTES.map(r => `<div><span>${r[0]}<small style="display:block;font-size:10px;color:#777d87">${r[2]}</small></span><b>${r[1]}%</b></div>`).join('')}</div><button class="button button-gold" data-action="close">我知道了</button>`), lock : () => modal('独立锁仓与线性释放', `<p class="dialog-text">每笔订单的 10% BNB 独立买币，实际买到的代币归付款人并独立锁仓。先锁 15 天，再用 20 天线性释放，每天释放该批代币数量的 5%。</p><div class="dialog-alert">释放的是已回购代币数量，不是每天 5% 的资金收益。另列 5% 买币销毁，不是用户领取奖励。买币失败则按已确认规则等待后续订单合并重试。</div><button class="button button-gold" data-action="close">了解释放规则</button>`), 'pool-rules' : () => modal('三羊礼池结算', `<p class="dialog-text">北京时间每日 00:00、12:00，分别释放各子池可分配余额的 5%，再按当期有效权重分。无人达标的子池不释放并继续累计。</p><div class="modal-categories"><span>LV5 池 50%</span><span>LV6 池 30%</span><span>LV7 池 20%</span></div><p class="dialog-text">LV7 同时具备三个子池的参与资格。已分配到可领取余额的奖励不回池，无 12 小时领取时限；达线后的后续权重剔除，按恢复额度规则重新计权。</p><button class="button button-gold" data-action="close">知道了</button>`), copy : async() => {
    if(!state.connected) {
      wallet();
      return
    }
    const url = 'https://example.invalid/invite/gf-demo';
    try {
      await navigator.clipboard.writeText(url);
      toast('示例邀请链接已复制，不能用于真实注册')
    }
    catch {
      modal('示例邀请链接', `<p class="dialog-text">当前环境不支持直接复制，可长按以下文字。此链接仅为交互示例。</p><input class="dialog-input" value="${url}" readonly aria-label="示例邀请链接"><button class="button button-gold" data-action="close">完成</button>`)
    }
  }
  , reset : () => modal('重置演示数据？', `<p class="dialog-text">只清除本浏览器内的示例等级和领取状态，不涉及真实钱包或资产。</p><div class="dialog-actions"><button class="button button-ghost" data-action="close">保留</button><button class="button button-gold" data-action="reset-confirm">重置</button></div>`), 'reset-confirm' : () => {
    state = {
      ...DEFAULT
    }
    ;
    selectedTier = 1;
    save();
    render();
    closeModal();
    go('overview');
    toast('演示已重置')
  }
}
;
document.addEventListener('click', e => {
  const b = e.target.closest('[data-action],[data-view],[data-tier],[data-select-tier],[data-order-tier],[data-confirm-order],[data-filter],[data-pool],[data-node]');
  if(!b || b.disabled)return;
  if(b.dataset.action) {
    actions[b.dataset.action]?.();
    return
  }
  if(b.dataset.view) {
    go(b.dataset.view);
    return
  }
  if(b.dataset.tier) {
    selectedTier = Number(b.dataset.tier);
    go('levels');
    return
  }
  if(b.dataset.selectTier) {
    selectedTier = Number(b.dataset.selectTier);
    renderLevels();
    return
  }
  if(b.dataset.orderTier) {
    order(Number(b.dataset.orderTier));
    return
  }
  if(b.dataset.confirmOrder) {
    confirmOrder(Number(b.dataset.confirmOrder));
    return
  }
  if(b.dataset.filter) {
    rewardFilter = b.dataset.filter;
    renderRewards();
    return
  }
  if(b.dataset.pool) {
    const lv = Number(b.dataset.pool);
    if(state.connected && state.level >= lv) {
      go('rewards')
    }
    else {
      modal(`LV${lv} 礼池`, `<p class="dialog-text">真实开通至 LV${lv}${lv < 7?'及以上' : ''}并保有有效权重，可参与本子池分配。每期按当期可分配余额释放 5%，不是个人日收益率。</p><div class="dialog-alert">页面余额仅为设计示例，真实礼池数据将在接入合约后读取。</div><div class="dialog-actions"><button class="button button-ghost" data-action="close">继续浏览</button><button class="button button-gold" data-action="close" data-after-view="levels">查看等级</button></div>`);
      const next = $('[data-after-view]');
      next.addEventListener('click', () => go('levels'), {
        once : true
      }
      )
    }
    return
  }
  if(b.dataset.node) {
    const n = Number(b.dataset.node);
    modal(`公排点位示例 #${n}`, `<p class="dialog-text">这是界面布局示意中的点位，不代表真实用户或链上关系。示例编号按最新沟通的公排布局展示。</p><div class="dialog-cost"><span>点位编号</span><b># ${n}</b></div><div class="dialog-alert">正式接入后，可在此核对钱包、等级、公排上级与奖励明细。</div><button class="button button-gold" data-action="close">关闭</button>`)
  }
}
);
$('#app-dialog').addEventListener('click', e => {
  if(e.target === $('#app-dialog'))closeModal()
}
);
function updateCountdown() {
  const beijing = Date.now() + 8 * 3600000, day = 86400000, within = beijing % day, next = within < 12 * 3600000?12 * 3600000 : day, seconds = Math.max(0, Math.floor((next - within) / 1000));
  $('#pool-countdown').textContent = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(n => String(n).padStart(2, '0')).join(':')
}
window.addEventListener('hashchange', () => go(location.hash.slice(1), false));
updateCountdown();
setInterval(updateCountdown, 1000);
go(location.hash.slice(1) || 'overview', false);
