/* Restaurant Franchise Simulator: game screens */
{
const D = window.FSDATA, F = window.FSIM, $ = id => document.getElementById(id), money = F.money;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (v, d = 1) => (v * 100).toFixed(d) + '%';
const stars = r => { const f = Math.round(r * 2) / 2; return '★'.repeat(Math.floor(f)) + (f % 1 ? '½' : '') + '☆'.repeat(5 - Math.ceil(f)); };
const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
const show = (id, v) => { $(id).hidden = !v; };
const monthName = t => D.MONTHS[t % 12] + ' ' + (2027 + Math.floor(t / 12));
const SRC = { mine: 'Your numbers', est: 'Example' };
const tag = s => `<span class="tag ${s}">${SRC[s] || s}</span>`;

/* ---------- brands & custom markets ---------- */
let customMarkets = LS.get('rfs.markets', {});
const allBrands = () => D.BRANDS;
const allMarkets = () => ({ ...D.MARKETS, ...customMarkets });
const mk = id => allMarkets()[id];

/* ---------- sound (synthesized, no files) ---------- */
const SND = { on: LS.get('rfs.sound', true), ctx: null, last: 0 };
function tone(f, t0, d, type, v) { const c = SND.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type || 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, c.currentTime + t0); g.gain.linearRampToValueAtTime(v || .08, c.currentTime + t0 + .01); g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + t0 + d); o.connect(g); g.connect(c.destination); o.start(c.currentTime + t0); o.stop(c.currentTime + t0 + d + .05); }
function sfx(k) {
  if (!SND.on) return;
  try { if (!SND.ctx) SND.ctx = new (window.AudioContext || window.webkitAudioContext)(); if (SND.ctx.state === 'suspended') SND.ctx.resume(); } catch (e) { return; }
  if (k === 'sale') { const n = performance.now(); if (n - SND.last < 140) return; SND.last = n; tone(2093, 0, .12, 'sine', .035); tone(3136, .05, .35, 'sine', .03); }
  if (k === 'month') [523, 659, 784].forEach((f, i) => tone(f, i * .09, .35, 'triangle', .06));
  if (k === 'event') { tone(659, 0, .5, 'sine', .09); tone(523, .28, .7, 'sine', .09); }
  if (k === 'goal') [523, 659, 784, 1047].forEach((f, i) => { tone(f, i * .08, .6, 'sine', .07); tone(f * 2.76, i * .08, .2, 'sine', .015); });
}
function sndLabel() { $('sndBtn').textContent = SND.on ? 'Sound on' : 'Sound off'; }
$('sndBtn').onclick = () => { SND.on = !SND.on; LS.set('rfs.sound', SND.on); sndLabel(); sfx('month'); };
/* background music: finished tracks in music/, one after another, quieter while a sale rings */
const MUS = { on: LS.get('rfs.music', true), el: null, g: null, i: Math.floor(Math.random() * 2), list: ['tycoon-kingdom', 'season-empire'] };
function music() {
  if (!MUS.on) { if (MUS.el) MUS.el.pause(); return; }
  if (document.hidden) { if (MUS.el) MUS.el.pause(); return; }
  try { if (!SND.ctx) SND.ctx = new (window.AudioContext || window.webkitAudioContext)(); if (SND.ctx.state === 'suspended') SND.ctx.resume(); } catch (e) { return; }
  if (!MUS.el) {
    MUS.el = new Audio(); MUS.el.preload = 'auto'; MUS.g = SND.ctx.createGain(); MUS.g.gain.value = .22;
    SND.ctx.createMediaElementSource(MUS.el).connect(MUS.g); MUS.g.connect(SND.ctx.destination);
    MUS.el.src = 'music/' + MUS.list[MUS.i] + '.mp3';
    MUS.el.addEventListener('ended', () => { MUS.i = (MUS.i + 1) % MUS.list.length; MUS.el.src = 'music/' + MUS.list[MUS.i] + '.mp3'; music(); });
  }
  if (MUS.el.paused) { const p = MUS.el.play(); if (p) p.catch(() => {}); }
}
function musLabel() { $('musBtn').textContent = MUS.on ? 'Music on' : 'Music off'; }
function musToggle() { MUS.on = !MUS.on; LS.set('rfs.music', MUS.on); musLabel(); music(); }
$('musBtn').onclick = musToggle; musLabel();
['click', 'keydown'].forEach(ev => addEventListener(ev, () => { if (!MUS.el || MUS.el.paused) music(); }));
document.addEventListener('visibilitychange', () => { if (MUS.el) music(); });
window.__mus = () => ({ on: MUS.on, playing: !!MUS.el && !MUS.el.paused, src: MUS.el && MUS.el.src });
let SPEED = LS.get('rfs.speed', 7);
const SPEEDS = [[7, 'Normal'], [3, 'Quick'], [0, 'Off']];

/* ---------- goals ---------- */
const GOALS = [
  ['first', 'Money in the drawer', 'Turn your first profitable month.'],
  ['payback', 'Paid back', 'Earn back everything you put in at closing.'],
  ['fast', 'Fast payback', 'Earn it all back inside two years.'],
  ['fivepeat', 'Best in Town', 'Win the local readers’ vote.'],
  ['tight', 'Tight kitchen', 'Finish a year with food and drink 2 points under your brand’s normal.'],
  ['stars', 'Five-star street', 'Get a store to a 4.6 rating.'],
  ['life', 'Got your life back', 'Average under 45 hours a week for a full year.'],
  ['second', 'Two stores', 'Open a second location.'],
  ['clean', 'No fast money', 'Finish five years without taking a cash advance.'],
  ['lab', 'Mad scientist', 'Put a special on the menu with something strange in it.'],
  ['beat', 'Beat the playbook', 'Finish at least 5% ahead of the same store run on autopilot.']];
const toastQ = []; let toastOn = false;
function toast(t, d) { toastQ.push([t, d]); if (!toastOn) nextToast(); }
function nextToast() { const n = toastQ.shift(); if (!n) { toastOn = false; show('toast', false); return; } toastOn = true; $('toT').textContent = 'Goal reached: ' + n[0]; $('toD').textContent = n[1]; show('toast', true); sfx('goal'); setTimeout(nextToast, 3400); }
function earn(id) { G.ach = G.ach || {}; if (G.ach[id] != null) return; G.ach[id] = G.t; const g = GOALS.find(x => x[0] === id); G.log.unshift({ t: G.t - 1, k: 'good', s: `Goal reached: ${g[1]}.` }); toast(g[1], g[2]); }
function checkGoals(out) {
  const P = G.player; G.hrs = G.hrs || []; G.hrs.push(P.ownerHrs);
  if (out.units.some(z => z.R.profit > 0)) earn('first');
  const cum = P.flows.reduce((a, v) => a + v, 0);
  if (cum >= 0) { earn('payback'); if (G.t <= 24) earn('fast'); }
  if ((G.awards || 0) >= 1) earn('fivepeat');
  if (G.units.some(u => u.rep >= 4.6)) earn('stars');
  if (G.units.length >= 2) earn('second');
  if (out.t % 12 === 11) { const y = yearData().pop(); if (y && y.food / y.sales < .29 + (G.brand.foodAdj || 0) - .02) earn('tight'); const h = G.hrs.slice(-12); if (h.length === 12 && h.reduce((a, v) => a + v, 0) / 12 < 45) earn('life'); }
  if (G.over && !G.bust && !G.tookMCA) earn('clean');
}
function badgesHTML() { const a = G.ach || {}; return `<div class="badges">${GOALS.map(g => `<div class="badge ${a[g[0]] != null ? 'on' : ''}"><b>${a[g[0]] != null ? '✓ ' : ''}${esc(g[1])}</b><small>${esc(g[2])}${a[g[0]] != null && g[0] !== 'beat' && g[0] !== 'clean' ? ' · ' + monthName(Math.max(0, a[g[0]] - 1)) : ''}</small></div>`).join('')}</div>`; }

/* ---------- boot / world ---------- */
let G = null, WORLD = null, busy = false, tab = 'plan', queue = 0, lastRun = null;
const pickB = () => { const k = Object.keys(D.BRANDS); return k[Math.floor(Math.random() * k.length)]; };
function boot() {
    if (!window.THREE) { $('bootMsg').textContent = 'The 3D engine did not load. Check your connection and refresh.'; return; }
  WORLD = window.FSWORLD;
  try { WORLD.init($('cv'), D.BRANDS[pickB()], 'waterfront'); WORLD.setHour(18.2); } catch (e) { $('bootMsg').textContent = 'This device could not start 3D graphics. ' + e.message; return; }
  WORLD.onSale(() => sfx('sale')); sndLabel();
  show('boot', false);
  toTitle();
}

/* ---------- title ---------- */
function toTitle() {
  ['wiz', 'hud', 'side', 'endO', 'pauseO', 'repO', 'evO'].forEach(i => show(i, false)); show('caption', false);
  const sv = LS.get('rfs.save', null);
  $('mCont').disabled = !sv; $('mContS').textContent = sv ? `${sv.brand.n} · ${monthName(sv.t)}` : '';
  WORLD.setAuto(true); WORLD.setStorm(false); WORLD.setTraffic(1); WORLD.cameraPreset(.35, .32);
  if (!G) WORLD.setBrand(D.BRANDS[pickB()], 'waterfront');
  G = null; show('title', true); WORLD.setInset(innerWidth <= 700 ? document.querySelector('#title .wrap').offsetHeight : 0);
}
$('mNew').onclick = () => { show('title', false); wizOpen(); };
$('mCont').onclick = () => { const sv = LS.get('rfs.save', null); if (sv) { G = sv; customMarkets = { ...customMarkets, ...(G.customMarkets || {}) }; startPlay(); } };
$('mLearn').onclick = () => learnOpen();
$('mLab').onclick = () => labOpen();
$('mSrc').onclick = () => srcOpen();

/* ---------- new career wizard ---------- */
const WZ = { step: 0, brand: 'taco', market: 'suburb', deal: 'standard', finance: 'bank', cash: 300000, name: '' };
const STEPS = ['brand', 'market', 'deal', 'finance', 'close'];
function wizOpen() { WZ.step = 0; show('wiz', true); wizRender(); }
function dealOk(dealId, m) { return dealId !== 'partner' || (m.kind === 'existing' && m.value > 0); }
function wizRender() {
  const s = STEPS[WZ.step], body = $('wBody'), m = mk(WZ.market), b = allBrands()[WZ.brand];
  $('wStep').textContent = `Step ${WZ.step + 1} of ${STEPS.length}`; $('wBack').textContent = WZ.step ? 'Back' : 'Cancel';
  $('wNext').textContent = s === 'close' ? 'Sign and open the doors' : 'Next'; $('wNext').disabled = false;
  if (s === 'brand') {
    $('wT').textContent = 'Pick your brand'; $('wSub').textContent = 'Six ways to lose sleep in the restaurant business. Each one runs differently.';
    body.innerHTML = `<div class="grid">${Object.values(allBrands()).map(x => `<button class="opt ${x.id === WZ.brand ? 'on' : ''}" data-v="${esc(x.id)}"><b class="brandT">${esc(x.n)}</b><span><i class="swatch" style="background:${esc(x.c1)}"></i><i class="swatch" style="background:${esc(x.c2)}"></i><i class="swatch" style="background:${esc(x.c3)}"></i></span><small>${esc(x.story || x.tag || '')}</small><small><b style="font-size:13px">${esc(x.diff)}</b> · about ${money(x.ticket)} a guest</small></button>`).join('')}</div>`;
    pickH(body, v => { WZ.brand = v; WORLD.setBrand(allBrands()[v], WZ.market); });
  } else if (s === 'market') {
    $('wT').textContent = 'Pick your store'; $('wSub').textContent = 'Existing stores come with history. New markets need a build-out and a ramp-up.';
    body.innerHTML = `<div class="grid">${Object.entries(allMarkets()).map(([k, x]) => `<button class="opt ${k === WZ.market ? 'on' : ''}" data-v="${esc(k)}"><b>${esc(x.n)}</b><span class="small mut">${esc(x.area)} · ${x.kind === 'existing' ? 'Operating store' : 'New build'}</span><span>${tag(x.src)}</span><small>${esc(x.blurb || '')}</small><small class="num">${x.kind === 'existing' ? 'Net sales around ' + money(x.sales * b.salesMult) + ' a year' : 'Build-out around ' + money(x.buildout * b.buildMult)}</small></button>`).join('')}</div>`;
    pickH(body, v => { WZ.market = v; if (!dealOk(WZ.deal, mk(v))) WZ.deal = 'standard'; WORLD.setMarket(v); });
  } else if (s === 'deal') {
    $('wT').textContent = 'Pick your deal'; $('wSub').textContent = 'Same restaurant, three very different ways to own it.';
    body.innerHTML = `<div class="grid">${Object.entries(D.DEALS).map(([k, x]) => { const ok = dealOk(k, m); return `<button class="opt ${k === WZ.deal ? 'on' : ''}" data-v="${k}" ${ok ? '' : 'disabled style="opacity:.4;cursor:not-allowed"'}><b>${esc(x.n)}</b><span>${tag(x.src)}</span><small>${esc(x.blurb)}</small><small>${x.lines.map(esc).join('<br>')}</small>${ok ? '' : '<small style="color:var(--bad)">Only for operating stores</small>'}</button>`; }).join('')}</div>`;
    pickH(body, v => { if (dealOk(v, m)) WZ.deal = v; });
  } else if (s === 'finance') {
    $('wT').textContent = 'How are you paying for it?';
    if (WZ.deal === 'partner') { $('wSub').textContent = 'The partner deal has its own terms: cash at closing plus a 0% seller note paid from your share. Nothing to pick here.'; body.innerHTML = `<div class="note">You can still set how much money you are bringing on the next screen.</div>`; }
    else {
      $('wSub').textContent = 'No single right answer. Debt makes the cash-on-cash look great until a slow winter.';
      body.innerHTML = `<div class="grid">${Object.entries(D.FINANCE).map(([k, x]) => `<button class="opt ${k === WZ.finance ? 'on' : ''}" data-v="${k}"><b>${esc(x.n)}</b><small>${esc(x.d)}</small></button>`).join('')}</div>`;
      pickH(body, v => WZ.finance = v);
    }
  } else {
    const c = F.closing({ brand: b, market: WZ.market, deal: WZ.deal, finance: WZ.finance, customMarkets });
    $('wT').textContent = 'Closing statement'; $('wSub').textContent = `${b.n} ${m.n} · ${D.DEALS[WZ.deal].n}`;
    const left = WZ.cash - c.cashAtClose;
    body.innerHTML = `<div class="cols"><div><div class="scroll"><table><thead><tr><th>Item</th><th>Paid to</th><th class="n">Amount</th></tr></thead><tbody>${c.lines.map(l => `<tr><td>${esc(l[0])}</td><td class="mut">${esc(l[2])}</td><td class="n">${money(l[1])}</td></tr>`).join('')}<tr class="tot"><td colspan="2">Cash you bring to closing</td><td class="n">${money(c.cashAtClose)}</td></tr></tbody></table></div>
      ${c.notePmt ? `<p class="small mut">Seller note payment ${money(c.notePmt, 2)} a month for 48 months, paid by you from your share, not by the store.</p>` : ''}${c.loanPmt ? `<p class="small mut">Loan payment about ${money(c.loanPmt)} a month, paid by the store before anything is distributed.</p>` : ''}</div>
      <div><label class="f">Your name<input type="text" id="wName" value="${esc(WZ.name)}" placeholder="Owner name"></label>
      <div class="ctl"><label for="wCash">Liquid money you are bringing</label><span class="v" id="wCashV">${money(WZ.cash)}</span><input type="range" id="wCash" min="100000" max="1500000" step="10000" value="${WZ.cash}"><span class="h">Proof of funds needs to cover closing plus a cushion for slow months and surprises.</span></div>
      <div class="fc"><small class="mut">Left in your pocket after closing</small><div class="big ${left < 0 ? 'neg' : left < 40000 ? '' : 'pos'}" id="wLeft">${money(left)}</div><small class="mut" id="wWarn">${left < 0 ? 'Not enough to close.' : left < 40000 ? 'Thin. One bad quarter could sink you.' : 'Healthy cushion.'}</small></div></div></div>`;
    $('wName').oninput = e => WZ.name = e.target.value;
    $('wCash').oninput = e => { WZ.cash = +e.target.value; $('wCashV').textContent = money(WZ.cash); const l = WZ.cash - c.cashAtClose; $('wLeft').textContent = money(l); $('wLeft').className = 'big ' + (l < 0 ? 'neg' : l < 40000 ? '' : 'pos'); $('wWarn').textContent = l < 0 ? 'Not enough to close.' : l < 40000 ? 'Thin. One bad quarter could sink you.' : 'Healthy cushion.'; $('wNext').disabled = l < 0; };
    $('wNext').disabled = left < 0;
  }
}
function pickH(body, fn) { body.querySelectorAll('.opt').forEach(o => o.onclick = () => { if (o.disabled) return; fn(o.dataset.v); wizRender(); }); }
$('wBack').onclick = () => { if (!WZ.step) { show('wiz', false); toTitle(); return; } WZ.step--; if (STEPS[WZ.step] === 'finance' && WZ.deal === 'partner') WZ.step--; wizRender(); };
$('wNext').onclick = () => {
  if (STEPS[WZ.step] === 'close') {
    G = F.newCareer({ brand: allBrands()[WZ.brand], market: WZ.market, deal: WZ.deal, finance: WZ.deal === 'partner' ? 'cash' : WZ.finance, startCash: WZ.cash, name: WZ.name || 'You', customMarkets });
    G.log.unshift({ t: 0, k: 'good', s: `${G.playerName} signed for ${G.units[0].name}. Doors open January 2027.` });
    G.pending = F.rollEvent(G); show('wiz', false); startPlay(); return;
  }
  WZ.step++; if (STEPS[WZ.step] === 'finance' && WZ.deal === 'partner') WZ.step++; wizRender();
};

/* ---------- play ---------- */
function unit() { return G.units[G.sel]; }
function startPlay() {
  show('title', false); show('hud', true); show('side', true); WORLD.setInset(innerWidth > 700 ? $('side').offsetWidth + 10 : $('side').offsetHeight);
  WORLD.setAuto(false); WORLD.cameraPreset(.25, .26); WORLD.setBrand(G.brand, unit().market); WORLD.setHour(17.5); WORLD.setStorm(false);
  syncWorld(); WORLD.setMonth(Math.min(59, G.t) % 12); render();
  if (G.over) endOpen(); else if (!LS.get('rfs.coach', false)) coach(0);
}
/* ---------- first-run walkthrough ---------- */
const COACH = [['This is your store', 'Every month plays out on the street as one day turning to night. Customers walk in, buy and head home. Drag to look around.'],
  ['Plan the month', 'The ledger panel is where you run it: prices, crew hours, wages, marketing, delivery and the menu. The forecast at the top updates as you change things. Watch the crew capacity bar, red means you will turn people away.'],
  ['Read the numbers', 'Each month ends with a P&L that shows where every dollar went: vendors, your crew, the landlord, the franchisor, your lender and you. Every December you get a year-end table you can copy into a spreadsheet. You have five years.']];
function coach(i) {
  if (i >= COACH.length) { LS.set('rfs.coach', true); show('pauseO', false); return; }
  $('pauseC').innerHTML = `<p class="small mut">${i + 1} of ${COACH.length}</p><h2>${COACH[i][0]}</h2><p>${COACH[i][1]}</p><div class="row" style="justify-content:space-between;margin-top:14px"><button class="btn ghost" id="coX">Skip</button><button class="btn pri" id="coN">${i === COACH.length - 1 ? 'Open the doors' : 'Next'}</button></div>`;
  show('pauseO', true); $('coN').focus();
  $('coN').onclick = () => coach(i + 1); $('coX').onclick = () => coach(COACH.length);
}
function syncWorld() { const u = unit(); WORLD.setLine && WORLD.setLine(Object.keys(MN.ING).filter(k => !(u.set.off || []).includes(k)).map(k => MN.ING[k][1])); WORLD.setLunch(u.set.lunch); WORLD.setStaff(Math.max(1, Math.min(3, Math.round(u.set.hours / 70)))); }
function save() { if (G) LS.set('rfs.save', G); }
function render() { hud(); tabsR(); pane(); $('runBtn').textContent = G.over ? 'See results' : `Run ${D.MONTHS[G.t % 12]}`; }
function hud() {
  const u = unit(), P = G.player;
  $('hBrand').textContent = G.brand.n; $('hUnit').textContent = G.units.length > 1 ? `${G.units.length} stores · viewing ${F.market(u.market, G).n}` : F.market(u.market, G).n;
  $('hMonth').textContent = `${D.MONTHS[Math.min(59, G.t) % 12].slice(0, 3)} ${2027 + Math.floor(Math.min(59, G.t) / 12)} · ${Math.min(60, G.t + 1)}/60`;
  $('hCash').textContent = money(P.cash); $('hCash').className = P.cash < 0 ? 'neg' : '';
  $('hStore').textContent = money(u.storeCash); $('hRep').textContent = stars(u.rep) + ' ' + u.rep.toFixed(1);
  $('hHrs').textContent = Math.round(P.ownerHrs) + ' hrs'; $('hHrs').className = P.ownerHrs > 70 ? 'neg' : '';
  show('hEqW', D.DEALS[G.deal].equityPath); $('hEq').textContent = P.equity + '% of 5%';
}
const TABS = [['plan', 'Plan the month'], ['line', 'The menu'], ['pl', 'Last month'], ['trend', 'Trends'], ['units', 'Stores'], ['log', 'Log']];
function tabsR() { $('tabs').innerHTML = TABS.map(([k, n]) => `<button class="${k === tab ? 'on' : ''}" data-t="${k}">${n}</button>`).join(''); $('tabs').querySelectorAll('button').forEach(b => b.onclick = () => { tab = b.dataset.t; tabsR(); pane(); }); }
function unitTabs() { return G.units.length < 2 ? '' : `<div class="unitTabs">${G.units.map((u, i) => `<button class="${i === G.sel ? 'on' : ''}" data-u="${i}">${esc(F.market(u.market, G).n)}</button>`).join('')}</div>`; }
function bindUnitTabs() { $('pane').querySelectorAll('[data-u]').forEach(b => b.onclick = () => { G.sel = +b.dataset.u; WORLD.setMarket(unit().market); syncWorld(); render(); }); }
function pane() {
  const P = $('pane');
  if (tab === 'plan') { P.innerHTML = unitTabs() + planHTML(); bindUnitTabs(); bindPlan(); forecast(); }
  else if (tab === 'line') { P.innerHTML = unitTabs() + lineHTML(); bindUnitTabs(); bindLine(); }
  else if (tab === 'pl') { P.innerHTML = unitTabs() + (lastRun ? plHTML(lastRun) : '<p class="mut">Run your first month to see the P&L.</p>'); bindUnitTabs(); }
  else if (tab === 'trend') { P.innerHTML = unitTabs() + trendHTML(); bindUnitTabs(); drawTrend(); bindCopy(P); }
  else if (tab === 'units') { P.innerHTML = unitsHTML(); bindUnits(); }
  else P.innerHTML = `<div class="log">${G.log.slice(0, 80).map(l => `<p class="${l.k}"><span class="mut small">${monthName(l.t)}</span><br>${esc(l.s)}</p>`).join('') || '<p class="mut">Nothing yet.</p>'}</div>`;
}

/* plan controls */
function planHTML() {
  MN.use(G.brand.id);
  const u = unit(), s = u.set, b = G.brand, sug = F.suggestHours(G, u);
  const seg = (k, opts) => `<div class="seg" data-k="${k}">${opts.map(([v, n]) => `<button class="${String(s[k]) === String(v) ? 'on' : ''}" data-v="${v}">${n}</button>`).join('')}</div>`;
  const stp = (k, step, dec) => `<div class="step"><button data-st="${k}" data-d="-${step}" aria-label="Lower">−</button><span class="v" id="v_${k}">$${s[k].toFixed(dec)}</span><button data-st="${k}" data-d="${step}" aria-label="Raise">+</button></div>`;
  return `<div class="fc" id="fc"></div>
  <div class="ctl"><label>${esc(b.unitA[0].toUpperCase() + b.unitA.slice(1))} price</label>${stp('priceA', .25, 2)}<span class="h">Reference ${money(b.priceA * F.inflation(G.t), 2)}. Price drives guest count and food cost percent at the same time. Costs rise about 3% a year, so prices that never move quietly eat your margin. <button class="btn ghost" id="refP" style="min-height:30px;padding:2px 8px;font-size:12.5px">Set both to reference</button></span></div>
  <div class="ctl"><label>${esc(b.unitB[0].toUpperCase() + b.unitB.slice(1))} price</label>${stp('priceB', 1, 0)}<span class="h">Reference ${money(b.priceB * F.inflation(G.t))}.</span></div>
  <div class="ctl"><label for="c_hours">Crew hours a week</label><span class="v" id="v_hours">${s.hours}</span><input type="range" id="c_hours" min="40" max="480" step="2" value="${s.hours}"><span class="h">About ${sug} needed for a normal month here. Short-staffed loses sales and rating. Overstaffed burns labor.</span></div>
  <div class="ctl"><label for="c_wage">Average crew wage</label><span class="v" id="v_wage">$${s.wage.toFixed(2)}</span><input type="range" id="c_wage" min="${Math.ceil(D.BASE.wageFloor * Math.pow(1.03, Math.floor((G.t + 3) / 12)) * 4) / 4}" max="24" step=".25" value="${s.wage}"><span class="h">Minimum wage is the floor. A little above it keeps people.</span></div>
  <div class="ctl"><label for="c_mkt">Local marketing</label><span class="v" id="v_mkt">${pct(s.mkt)} of sales</span><input type="range" id="c_mkt" min="0" max=".1" step=".005" value="${s.mkt}"><span class="h">Awareness builds and fades over a few months. 3.5% is normal here.</span></div>
  <div class="ctl"><label>Weekday lunch</label>${seg('lunch', [[true, 'Open'], [false, 'Closed']])}<span class="h">${b.type === 'bar' ? 'Not many people drink at noon on a Tuesday. Closing lunch barely costs a bar.' : 'Closing lunch saves crew hours but gives up the lunch crowd.'}</span></div>
  <div class="ctl"><label>Late nights Fri and Sat</label>${seg('late', [[false, 'Normal close'], [true, 'Open late']])}</div>
  <div class="ctl"><label>Delivery apps</label>${seg('delivery', [['off', 'Off'], ['on', 'On'], ['boost', 'Promoted']])}<span class="h">Delivery adds volume at 20 to 25% commission.</span></div>
  <div class="ctl"><label>Ingredients</label>${seg('cheese', [['premium', 'The good stuff'], ['value', 'Cheaper blend']])}<span class="h">Cheaper ingredients save about 2 points of food cost. Guests can tell.</span></div>
  <div class="ctl"><label>The menu</label><span class="v">${(() => { const L = F.lineOf(s.off); return `${L.slices} items · ${L.on} ingredients`; })()}</span><span class="h">${u.special && F.specialInfo(u.special, s.off) ? `Special: ${esc(u.special.name)}. ` : ''}A shorter menu wastes less and preps faster. Trim it or build a special in <button class="btn ghost" data-gotab="line" style="min-height:30px;padding:2px 8px;font-size:12.5px">The menu</button></span></div>
  <div class="ctl"><label>Catering push</label>${seg('catering', [[false, 'No'], [true, 'Yes']])}<span class="h">Offices, schools and teams. Adds sales and about 12 crew hours a week.</span></div>
  <div class="ctl"><label>General manager</label>${seg('gm', [[false, 'You run it'], [true, 'Hire a GM']])}<span class="h">About $4,700 a month loaded. Cuts your hours roughly in half and steadies the crew.</span></div>`;
}
function bindPlan() {
  const u = unit(), s = u.set, P = $('pane');
  P.querySelectorAll('.seg').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => { const k = g.dataset.k, v = b.dataset.v; s[k] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v; g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); if (k === 'lunch') syncWorld(); forecast(); }));
  P.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { const k = b.dataset.st; s[k] = Math.max(1, Math.round((s[k] + +b.dataset.d) * 100) / 100); $('v_' + k).textContent = '$' + s[k].toFixed(k === 'priceA' ? 2 : 0); forecast(); });
  P.querySelectorAll('[data-gotab]').forEach(b => b.onclick = () => { tab = b.dataset.gotab; tabsR(); pane(); });
  if ($('refP')) $('refP').onclick = () => { const inf = F.inflation(G.t); s.priceA = Math.round(G.brand.priceA * inf * 4) / 4; s.priceB = Math.round(G.brand.priceB * inf); pane(); };
  [['hours', v => v, v => v], ['wage', v => v, v => '$' + v.toFixed(2)], ['mkt', v => v, v => pct(v) + ' of sales']].forEach(([k, f, fmt]) => { const el = $('c_' + k); el.oninput = () => { s[k] = +el.value; $('v_' + k).textContent = fmt(s[k]); if (k === 'hours') syncWorld(); forecast(); }; });
}
function forecast() {
  const el = $('fc'); if (!el || G.over) return;
  const u = unit(), clone = JSON.parse(JSON.stringify(u)), R = F.model(G, clone, G.t, null);
  const yourShare = (R.profit - (u.loanPmt || 0)) * u.share, use = R.demand / R.cap;
  el.innerHTML = `<small class="mut">Forecast for ${monthName(G.t)}, before luck and surprises</small>
  <div class="kv"><div><small>Net sales</small><b>${money(R.sales)}</b></div><div><small>Store profit after ${pct(R.sysRate, 0)} royalty</small><b class="${R.profit < 0 ? 'neg' : 'pos'}">${money(R.profit)}</b></div>
  <div><small>${'Food and drink'}</small><b>${pct((R.costs['Food and beverage'] + R.costs['Dough program']) / R.sales)}</b></div><div><small>Labor, loaded</small><b>${pct(R.laborPct)}</b></div>
  <div><small>Your share, before your note</small><b>${money(yourShare)}</b></div><div><small>Guests</small><b>${Math.round(R.sales / G.brand.ticket).toLocaleString()}</b></div></div>
  <small class="mut" style="display:block;margin-top:8px">Crew capacity used ${pct(Math.min(use, 1.5), 0)}${use > 1 ? ' · you will turn people away' : use < .7 ? ' · a lot of standing around' : ''}</small><div class="meter"><i style="width:${Math.min(100, use * 100)}%;background:${use > 1 ? 'var(--bad)' : use < .7 ? 'var(--gold)' : 'var(--good)'}"></i></div>`;
}

/* ---------- the menu and the special ---------- */
const MN = window.FSMENU, LAB = { name: '', base: '', tops: [], drz: [], price: 12 };
const LABNAMES = ['The Night Shift', 'Salty Dog', 'Low Tide', 'The Regular', 'Second Helping', 'Trouble', 'The Undertow', 'House Secret', 'The Long Weekend', 'Pier Pressure', 'One More', 'The Closer'];
function lineHTML() {
  MN.use(G.brand.id); if (!MN.ING[LAB.base]) { LAB.base = MN.CORE[0]; LAB.tops = []; LAB.drz = []; LAB.price = Math.round(MN.AVG_SLICE); }
  const u = unit(), s = u.set, off = new Set(s.off || []), L = F.lineOf(s.off), FL = MN.FULL, R = F.model(G, JSON.parse(JSON.stringify(u)), G.t, null);
  const full = F.model(G, { ...JSON.parse(JSON.stringify(u)), set: { ...JSON.parse(JSON.stringify(s)), off: [] }, special: null }, G.t, null);
  const sp = u.special ? F.specialInfo(u.special, s.off) : null;
  const chips = MN.CATS.map(([c, n]) => `<h3>${n}</h3><div class="chips">${Object.entries(MN.ING).filter(([, v]) => v[1] === c).map(([k, v]) => { const core = MN.CORE.includes(k); return `<button class="chip ${off.has(k) ? '' : 'on'} ${core ? 'core' : ''}" data-ing="${k}" ${core ? 'disabled title="Always on the line"' : ''}><i class="${v[3] > .6 ? '' : 'lo'}" title="${v[3] > .6 ? 'Spoils fast' : 'Keeps well'}"></i>${esc(v[0])}<span class="c">$${v[2].toFixed(2)}</span></button>`; }).join('')}</div>`).join('');
  const av = new Set(MN.available(s.off).map(x => x.n));
  const opts = c => Object.entries(MN.ING).filter(([k, v]) => v[1] === c && !off.has(k));
  const labIng = [LAB.base, ...LAB.tops, ...LAB.drz], li = F.specialInfo({ ing: labIng, price: LAB.price, age: 0 }, s.off);
  return `<div class="fc"><div class="kv"><div><small>On the menu</small><b>${L.slices} of ${FL.slices}</b></div><div><small>Ingredients stocked</small><b>${L.on} of ${FL.on}</b></div>
  <div><small>Food cost this month</small><b>${pct((R.costs['Food and beverage'] + R.costs['Dough program']) / R.sales)}</b></div><div><small>Profit vs. the full menu</small><b class="${R.profit - full.profit < 0 ? 'neg' : 'pos'}">${R.profit - full.profit >= 0 ? '+' : ''}${money(R.profit - full.profit)}</b></div></div>
  <small class="mut" style="display:block;margin-top:8px">Every item you carry is something to prep, rotate and throw out when it turns. Every item you drop can knock dishes off the menu. Gold dots spoil fast. Prices are example costs per serving. A tight menu usually beats a long one, up to a point.</small></div>
  <h3>This month's special</h3>
  ${sp ? `<div class="note">On the board: <b>${esc(u.special.name)}</b> at ${money(u.special.price, 2)}, food cost ${pct(sp.costPct, 0)}, ${sp.nov >= .99 ? 'brand new' : `month ${u.special.age + 1}, the buzz is fading`}. <button class="btn ghost" id="spOff" style="min-height:30px;padding:2px 8px">Take it off</button></div>` : '<p class="small mut">Build one from what you stock: a base, up to five ingredients and up to two extras. A good new special brings people in for a few months, then wears off.</p>'}
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr));margin-top:8px"><label class="f">Name<input type="text" id="lbN" value="${esc(LAB.name)}" placeholder="${esc(LABNAMES[G.t % LABNAMES.length])}" maxlength="28"></label><label class="f">Base<select id="lbB">${opts('base').map(([k, v]) => `<option value="${k}" ${k === LAB.base ? 'selected' : ''}>${esc(v[0])}</option>`).join('')}</select></label></div>
  <p class="small mut" style="margin:8px 0 0">Ingredients ${LAB.tops.length} of 5</p><div class="chips">${['main', 'fresh'].flatMap(c => opts(c)).map(([k, v]) => `<button class="chip ${LAB.tops.includes(k) ? 'on' : ''}" data-lt="${k}">${esc(v[0])}</button>`).join('')}</div>
  <p class="small mut" style="margin:8px 0 0">Extras ${LAB.drz.length} of 2</p><div class="chips">${opts('drizzle').map(([k, v]) => `<button class="chip ${LAB.drz.includes(k) ? 'on' : ''}" data-ld="${k}">${esc(v[0])}</button>`).join('')}</div>
  <div class="ctl"><label>Special price</label><div class="step"><button data-lp="-.25" aria-label="Lower">−</button><span class="v">${money(LAB.price, 2)}</span><button data-lp=".25" aria-label="Raise">+</button></div><span class="h">Your menu runs ${money(Math.min(...MN.SLICES.map(x => x.p)), 2)} to ${money(Math.max(...MN.SLICES.map(x => x.p)), 2)}, about ${money(MN.AVG_SLICE, 2)} on average.</span></div>
  ${li ? `<div class="kv"><div><small>Cost to make</small><b>${money(li.cost, 2)}</b></div><div><small>Food cost</small><b class="${li.costPct > .32 ? 'neg' : 'pos'}">${pct(li.costPct, 0)}</b></div><div><small>Guest appeal</small><b>${Math.round(li.appeal / 1.45 * 100)} / 100</b></div><div><small>Ingredients</small><b>${labIng.length}</b></div></div>` : ''}
  <button class="btn pri" id="lbGo" style="width:100%;margin-top:10px">Put it on the menu</button>
  <h3>What you stock</h3>${chips}
  <h3>The menu</h3><div class="board">${MN.SLICES.map(x => `<div class="${av.has(x.n) ? '' : 'x'}"><span>${esc(x.n)}</span><span class="num">${money(x.p, 2)}</span></div>`).join('')}</div>`;
}
function bindLine() {
  const u = unit(), s = u.set, P = $('pane');
  P.querySelectorAll('[data-ing]').forEach(b => b.onclick = () => { const k = b.dataset.ing, o = new Set(s.off || []); o.has(k) ? o.delete(k) : o.add(k); s.off = [...o]; LAB.tops = LAB.tops.filter(x => !o.has(x)); LAB.drz = LAB.drz.filter(x => !o.has(x)); if (o.has(LAB.base)) LAB.base = MN.CORE[0]; const y = $('pane').scrollTop; pane(); $('pane').scrollTop = y; syncWorld(); });
  P.querySelectorAll('[data-lt]').forEach(b => b.onclick = () => { const k = b.dataset.lt; LAB.tops = LAB.tops.includes(k) ? LAB.tops.filter(x => x !== k) : LAB.tops.length < 5 ? [...LAB.tops, k] : LAB.tops; const y = $('pane').scrollTop; pane(); $('pane').scrollTop = y; });
  P.querySelectorAll('[data-ld]').forEach(b => b.onclick = () => { const k = b.dataset.ld; LAB.drz = LAB.drz.includes(k) ? LAB.drz.filter(x => x !== k) : LAB.drz.length < 2 ? [...LAB.drz, k] : LAB.drz; const y = $('pane').scrollTop; pane(); $('pane').scrollTop = y; });
  P.querySelectorAll('[data-lp]').forEach(b => b.onclick = () => { LAB.price = Math.max(2, Math.round((LAB.price + +b.dataset.lp) * 100) / 100); const y = $('pane').scrollTop; pane(); $('pane').scrollTop = y; });
  $('lbN').oninput = e => LAB.name = e.target.value; $('lbB').onchange = e => { LAB.base = e.target.value; const y = $('pane').scrollTop; pane(); $('pane').scrollTop = y; };
  $('lbGo').onclick = () => { if (!LAB.tops.length) { $('lbGo').textContent = 'Add at least one ingredient'; return; } u.special = { name: (LAB.name || LABNAMES[G.t % LABNAMES.length]).trim(), ing: [LAB.base, ...LAB.tops, ...LAB.drz], price: LAB.price, age: 0 }; const si = F.specialInfo(u.special, s.off); if (si && si.wild >= 1) earn('lab'); G.log.unshift({ t: G.t, k: 'good', s: `New special on the board at ${u.name}: ${u.special.name}, ${money(u.special.price, 2)}.` }); LAB.name = ''; save(); pane(); };
  if ($('spOff')) $('spOff').onclick = () => { u.special = null; pane(); };
}

/* month P&L */
function plHTML(run) {
  const x = run.units.find(z => z.u === G.sel) || run.units[0]; if (!x) return '';
  const R = x.R, rec = x.rec, rows = Object.entries(R.costs).filter(([, v]) => Math.abs(v) > .5);
  return `<p class="mut small">${monthName(run.t)} · ${esc(F.market(G.units[x.u].market, G).n)}</p>
  <div class="scroll"><table><tbody><tr><td><b>Net sales</b></td><td class="n"><b>${money(R.sales)}</b></td><td class="n mut">100%</td></tr>
  ${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${money(-v)}</td><td class="n mut">${pct(v / R.sales)}</td></tr>`).join('')}
  <tr class="tot"><td>Store operating profit</td><td class="n">${money(R.ebitda)}</td><td class="n mut">${pct(R.ebitda / R.sales)}</td></tr>
  <tr><td>Royalty to the franchisor</td><td class="n">${money(-R.sys)}</td><td class="n mut">${pct(R.sysRate)}</td></tr>
  <tr class="tot"><td>Profit after royalty</td><td class="n ${R.profit < 0 ? 'neg' : ''}">${money(R.profit)}</td><td class="n mut">${pct(R.profit / R.sales)}</td></tr>
  ${rec.debt ? `<tr><td>Store debt payments</td><td class="n">${money(-rec.debt)}</td><td></td></tr>` : ''}
  <tr><td>Distributed to you</td><td class="n">${money(rec.toYou)}</td><td></td></tr>
  ${G.units[x.u].share < 1 ? `<tr><td>Distributed to your partner (40%)</td><td class="n">${money(rec.toBrands)}</td><td></td></tr>` : ''}
  ${rec.call ? `<tr><td>Cash call to cover a shortfall</td><td class="n neg">${money(rec.call)}</td><td></td></tr>` : ''}</tbody></table></div>
  <h3>What moved sales</h3><div class="wf">${R.drivers.slice(0, 8).map(([k, v]) => `<div class="r"><span>${esc(k)}</span><div class="bar"><i style="width:${Math.min(100, Math.abs(v - 1) * 400)}%;background:${v >= 1 ? 'var(--good)' : 'var(--bad)'}"></i></div><span class="num">${v >= 1 ? '+' : ''}${((v - 1) * 100).toFixed(1)}%</span></div>`).join('')}</div>`;
}

/* trends */
function trendHTML() { return `<p class="mut small">Monthly net sales (red) and profit after royalty (green) for this store.</p><div class="fig"><svg id="trSvg"></svg></div><div class="fig" style="height:120px"><svg id="trRep"></svg></div><p class="mut small">Guest rating over time.</p><h3>By year${G.units.length > 1 ? ', all stores' : ''}</h3>${yearTable(yearData())}`; }
let trRO = null;
function drawTrend() {
  const s = $('trSvg'), s2 = $('trRep'); if (!s) return;
  const draw = () => {
    const h = unit().hist; const W = s.clientWidth, H = s.clientHeight; if (h.length < 2) { s.innerHTML = `<text x="10" y="30" fill="#a9a39a" font-size="13">Run at least two months to see a trend.</text>`; s2.innerHTML = ''; return; }
    const mx = Math.max(...h.map(x => x.sales)), mn = Math.min(0, ...h.map(x => x.profit)), sx = i => 40 + i * (W - 50) / Math.max(1, h.length - 1), sy = v => 10 + (H - 30) * (1 - (v - mn) / (mx - mn || 1));
    const line = (k, c) => `<polyline fill="none" stroke="${c}" stroke-width="2.5" points="${h.map((x, i) => sx(i).toFixed(1) + ',' + sy(x[k]).toFixed(1)).join(' ')}"/>`;
    const ticks = [mx, mx / 2, 0].map(v => `<text x="2" y="${sy(v) + 4}" fill="#a9a39a" font-size="11">${v >= 1000 ? '$' + Math.round(v / 1000) + 'k' : '$0'}</text><line x1="38" x2="${W}" y1="${sy(v)}" y2="${sy(v)}" stroke="rgba(255,255,255,.08)"/>`).join('');
    s.innerHTML = ticks + line('sales', '#d8452f') + line('profit', '#7fd36a') + `<text x="40" y="${H - 4}" fill="#a9a39a" font-size="11">${monthName(h[0].t)}</text><text x="${W - 4}" y="${H - 4}" fill="#a9a39a" font-size="11" text-anchor="end">${monthName(h[h.length - 1].t)}</text>`;
    const W2 = s2.clientWidth, H2 = s2.clientHeight, ry = v => 8 + (H2 - 16) * (1 - (v - 1) / 4), rx = i => 40 + i * (W2 - 50) / Math.max(1, h.length - 1);
    s2.innerHTML = [5, 3, 1].map(v => `<text x="2" y="${ry(v) + 4}" fill="#a9a39a" font-size="11">${v}★</text><line x1="38" x2="${W2}" y1="${ry(v)}" y2="${ry(v)}" stroke="rgba(255,255,255,.08)"/>`).join('') + `<polyline fill="none" stroke="#e9b949" stroke-width="2.5" points="${h.map((x, i) => rx(i).toFixed(1) + ',' + ry(x.rep).toFixed(1)).join(' ')}"/>`;
  };
  if (trRO) trRO.disconnect(); trRO = new ResizeObserver(draw); trRO.observe(s); draw();
}

/* units */
function unitsHTML() {
  const avgRep = G.units.reduce((a, u) => a + u.rep, 0) / G.units.length, canGrow = G.t >= 12 && avgRep >= 4 && G.units.length < 4 && !G.over;
  const used = new Set(G.units.map(u => u.market));
  return `${G.units.map((u, i) => { const h = u.hist.slice(-12), s = h.reduce((a, x) => a + x.sales, 0), p = h.reduce((a, x) => a + x.profit, 0); return `<div class="fc"><div class="row" style="justify-content:space-between"><b>${esc(u.name)}</b><span class="stars">${stars(u.rep)}</span></div><div class="kv"><div><small>Last 12 months sales</small><b>${money(s)}</b></div><div><small>Profit after royalty</small><b class="${p < 0 ? 'neg' : ''}">${money(p)}</b></div><div><small>You own</small><b>${pct(u.share, 0)}</b></div><div><small>Store cash</small><b>${money(u.storeCash)}</b></div></div><button class="btn" style="margin-top:8px" data-view="${i}">${i === G.sel ? 'Viewing' : 'View this store'}</button></div>`; }).join('')}
  <h3>Open another store</h3>
  ${canGrow ? `<p class="small mut">Additional units pay half the franchise fee and you own them 100%. Pick a market and how to pay.</p>
  <label class="f">Market<select id="nuM">${Object.entries(allMarkets()).filter(([k, m]) => !used.has(k)).map(([k, m]) => `<option value="${esc(k)}">${esc(m.n)} · ${m.kind === 'existing' ? 'buy ' + money(F.closing({ brand: G.brand, market: k, deal: 'standard', finance: 'cash', customMarkets }).price) : 'build ' + money(m.buildout * G.brand.buildMult)}</option>`).join('')}</select></label>
  <label class="f" style="margin-top:8px">Financing<select id="nuF">${Object.entries(D.FINANCE).map(([k, f]) => `<option value="${k}">${esc(f.n)}</option>`).join('')}</select></label>
  <button class="btn pri" id="nuGo" style="margin-top:10px;width:100%">Sign for this store</button><p class="small" id="nuMsg"></p>`
  : `<p class="mut small">Unlocks after your first full year with an average rating of 4.0 or better, up to four stores. ${G.t < 12 ? `${12 - G.t} months to go.` : avgRep < 4 ? 'Get your rating up first.' : ''}</p>`}`;
}
function bindUnits() {
  $('pane').querySelectorAll('[data-view]').forEach(b => b.onclick = () => { G.sel = +b.dataset.view; WORLD.setMarket(unit().market); syncWorld(); render(); });
  const go = $('nuGo'); if (go) go.onclick = () => { const r = F.openUnit(G, $('nuM').value, $('nuF').value); if (!r.ok) { $('nuMsg').textContent = `You need ${money(r.need)} in your own cash for the down payment, fee and working capital.`; $('nuMsg').style.color = 'var(--bad)'; return; } WORLD.setMarket(unit().market); syncWorld(); save(); render(); };
}

/* ---------- years ---------- */
function yearData() {
  const yrs = Math.floor(G.t / 12), P = G.player, out = [];
  let cum = P.flows[0];
  for (let y = 0; y < yrs; y++) {
    const a = { sales: 0, food: 0, labor: 0, occ: 0, ebitda: 0, sys: 0, debt: 0, you: 0, brands: 0 };
    G.units.forEach(u => u.hist.filter(h => Math.floor(h.t / 12) === y).forEach(h => { a.sales += h.sales; a.ebitda += h.ebitda; a.sys += h.sys; a.debt += h.debt; a.you += h.toYou - h.call * u.share; a.brands += h.toBrands; if (h.c) { a.food += h.c.food; a.labor += h.c.labor; a.occ += h.c.occ; } }));
    const flow = P.flows.slice(1 + y * 12, 13 + y * 12).reduce((x, v) => x + v, 0); cum += flow;
    const rep = G.units.map(u => (u.hist.filter(h => Math.floor(h.t / 12) === y).pop() || {}).rep).filter(Boolean);
    out.push({ ...a, note: a.you - flow > 0 ? Math.max(0, a.you - flow) : 0, flow, cum, rep: rep.reduce((x, v) => x + v, 0) / (rep.length || 1), stores: rep.length });
  }
  return out;
}
const YROWS = [['Net sales', y => money(y.sales)], ['Food and drink', y => pct(y.food / y.sales)], ['Labor, loaded', y => pct(y.labor / y.sales)], ['Rent and utilities', y => money(y.occ)], ['Store operating profit', y => money(y.ebitda)], ['Royalty to the franchisor', y => money(y.sys)], ['Store debt payments', y => money(y.debt)], ['Distributed to you', y => money(y.you)], ['Your partner’s share', y => money(y.brands)], ['Seller note and new-store money in', y => money(y.note)], ['Your cash flow', y => money(y.flow)], ['Cumulative, after what you put in', y => money(y.cum)], ['Cash-on-cash', y => pct(y.flow / G.player.invested)], ['Ending rating', y => y.rep.toFixed(2)], ['Stores open', y => String(y.stores)]];
function yearTable(ys) {
  if (!ys.length) return '<p class="mut small">Your first year-end table shows up after December.</p>';
  return `<div class="scroll"><table><thead><tr><th></th>${ys.map((y, i) => `<th class="n">Year ${i + 1}<br><span class="mut small">${2027 + i}</span></th>`).join('')}</tr></thead><tbody>${YROWS.map(([l, f]) => `<tr><td>${l}</td>${ys.map(y => `<td class="n">${f(y)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
  <button class="btn" data-copyyears style="margin-top:8px">Copy table for a spreadsheet</button> <span class="small mut" data-copymsg></span>`;
}
function bindCopy(root) { root.querySelectorAll('[data-copyyears]').forEach(b => b.onclick = () => { const ys = yearData(); const tsv = [['', ...ys.map((y, i) => 'Year ' + (i + 1))].join('\t'), ...YROWS.map(([l, f]) => [l, ...ys.map(f)].join('\t'))].join('\n'); const msg = root.querySelector('[data-copymsg]'); (navigator.clipboard ? navigator.clipboard.writeText(tsv) : Promise.reject()).then(() => msg.textContent = 'Copied. Paste it into Sheets or Excel.', () => msg.textContent = 'Copy was blocked here.'); }); }
function yearOpen(y, then) {
  const ys = yearData(), cur = ys[y - 1], prev = ys[y - 2];
  const chg = prev ? (cur.sales / prev.sales - 1) : null;
  $('repC').innerHTML = `<p class="mut">${2026 + y} is in the books</p><h2>Year ${y}</h2>
  <div class="hero"><div><small>Net sales${G.units.length > 1 ? ', all stores' : ''}</small><b>${money(cur.sales)}</b>${chg != null ? `<small class="${chg < 0 ? 'neg' : 'pos'}">${chg >= 0 ? '+' : ''}${pct(chg)} vs last year</small>` : ''}</div><div><small>Your cash flow</small><b class="${cur.flow < 0 ? 'neg' : 'pos'}">${money(cur.flow)}</b></div><div><small>Cash-on-cash</small><b>${pct(cur.flow / G.player.invested)}</b></div><div><small>Still to earn back</small><b>${cur.cum >= 0 ? 'Paid back' : money(-cur.cum)}</b></div></div>
  ${yearTable(ys)}
  <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn pri" id="yrGo">${G.over ? 'See your five-year results' : 'On to year ' + (y + 1)}</button></div>`;
  show('repO', true); $('repC').scrollTop = 0; bindCopy($('repC'));
  $('yrGo').onclick = () => { show('repO', false); then && then(); };
}

/* ---------- running months ---------- */
$('runBtn').onclick = () => { if (busy) { WORLD.skipDay(); return; } if (G.over) return endOpen(); queue = 1; step(); };
$('run3').onclick = () => { if (busy || G.over) return; queue = 3; step(true); };
function step(fast) {
  if (!G || G.over || queue <= 0) return;
  if (G.pending) return evOpen(() => step(fast));
  queue--;
  const out = F.runMonth(G); lastRun = out; checkGoals(out); WORLD.setMonth(out.t % 12); if (out.t % 12 === 11) { G.yearPending = out.t / 12 + 1 >> 0; queue = 0; } save();
  const x = out.units.find(z => z.u === G.sel) || out.units[0];
  const fx = unit().fx, stormy = G.events[G.events.length - 1] === 'hurricane' && G.log[0] && G.log[0].t === out.t;
  if (fast || queue > 0 || !SPEED) { hud(); if (!queue) sfx('month'); if (queue > 0 && !G.over) return setTimeout(() => step(fast), 60); queue = 0; render(); return repOpen(out); }
  busy = true; $('runBtn').textContent = 'Skip to the numbers'; $('run3').disabled = true; $('side').style.opacity = .55;
  WORLD.setStorm(!!stormy); WORLD.setTraffic(Math.max(.4, Math.min(2.2, x.R.sales / (F.baseMonthly(G, F.market(unit().market, G), G.brand, out.t) || 1))));
  $('capT').textContent = `${monthName(out.t)} · ${F.market(unit().market, G).n}`; show('caption', true);
  const t0 = performance.now(), dur = SPEED, tick = () => { if (!busy) return; const f = Math.min(1, (performance.now() - t0) / (dur * 1000)); $('ticker').textContent = money(x.R.sales * f); if (f < 1) requestAnimationFrame(tick); };
  tick();
  WORLD.playDay(dur, () => { busy = false; sfx('month'); $('ticker').textContent = money(x.R.sales); $('side').style.opacity = 1; $('run3').disabled = false; WORLD.setStorm(false); setTimeout(() => show('caption', false), 600); render(); repOpen(out); });
}
function evOpen(then) {
  const e = G.pending, u = G.units[e.unit];
  $('evU').textContent = `${monthName(G.t)} · ${u.name}`; $('evT').textContent = e.title; $('evB').textContent = e.body;
  $('evC').innerHTML = e.choices.map(c => `<button class="choice" data-c="${c[2]}"><b>${esc(c[0])}</b><small>${esc(c[1])}</small></button>`).join('');
  show('evO', true); sfx('event');
  $('evC').querySelectorAll('button').forEach(b => b.onclick = () => { if (e.id === 'mca' && +b.dataset.c === 0) G.tookMCA = true; F.resolveEvent(G, +b.dataset.c); show('evO', false); save(); render(); then && then(); });
  $('evC').querySelector('button').focus();
}
function tipFor(R, u) {
  if (R.strain > .04) return `You turned away about ${money(R.lost)} in sales because the crew could not keep up. Add hours before the next busy month.`;
  if (R.idle > .25) return `The crew was standing around a lot. Trimming hours would have saved real money without costing sales.`;
  if ((R.costs['Food and beverage'] + R.costs['Dough program']) / R.sales > .36) return `Food and drink ran high as a share of sales. Check your prices against the reference and your waste.`;
  if (R.priceIdx > 1.12) return `Your prices are well above the reference. Fewer guests, and the ones who come expect a lot.`;
  if (u.set.mkt < .02) return `Marketing is very low. It does not hurt this month, but awareness fades over the next few.`;
  if (R.laborPct > .3) return `Loaded labor is over 30% of sales. That is where most owner-operators quietly lose their margin.`;
  return `Solid month. Keep food and labor together under about 60% of sales and the rest usually takes care of itself.`;
}
function repOpen(out) {
  const x = out.units.find(z => z.u === G.sel) || out.units[0], R = x.R, u = G.units[x.u];
  const all = out.units.reduce((a, z) => ({ s: a.s + z.R.sales, p: a.p + z.R.profit }), { s: 0, p: 0 });
  const flow = out.personal - out.note;
  const W = [['Food and drink vendors', R.costs['Food and beverage'] + R.costs['Dough program'], '#c98a3d'],
    ['Your crew and payroll taxes', R.costs['Crew wages'] + R.costs['Payroll taxes and burden'] + R.costs['General manager salary'], '#4f8fc0'],
    ['Landlord and utilities', R.costs['Rent and CAM'] + R.costs['Utilities'], '#8c6bb1'],
    ['Card and delivery companies', R.costs['Card processing'] + R.costs['Delivery app commissions'], '#6d7b8a'],
    ['Local marketing', R.costs['Local marketing'], '#d16ba5'],
    ['Everything else to run the store', R.opex - ['Food and beverage', 'Dough program', 'Crew wages', 'Payroll taxes and burden', 'General manager salary', 'Rent and CAM', 'Utilities', 'Card processing', 'Delivery app commissions', 'Local marketing'].reduce((a, k) => a + R.costs[k], 0), '#7a8a6d'],
    ['The franchisor', R.sys, '#d8452f'], ['Lenders', x.rec.debt, '#555'],
    ['You', x.rec.toYou, '#7fd36a'], ['Your partner', x.rec.toBrands, '#e9b949']];
  const kept = R.sales - W.reduce((a, w) => a + w[1], 0);
  W.push(['Kept in the store account', kept, '#2e6b5a']);
  $('repC').innerHTML = `<div class="row" style="justify-content:space-between"><h2>${monthName(out.t)}</h2><span class="mut">${esc(u.name)}</span></div>
  <div class="hero"><div><small>Net sales${G.units.length > 1 ? ' (this store)' : ''}</small><b>${money(R.sales)}</b></div><div><small>Profit after royalty</small><b class="${R.profit < 0 ? 'neg' : 'pos'}">${money(R.profit)}</b></div><div><small>Paid out to you, all stores</small><b>${money(out.personal)}</b></div>${out.note ? `<div><small>Your seller note payment</small><b>${money(-out.note)}</b></div>` : ''}<div><small>Your cash flow this month</small><b class="${flow < 0 ? 'neg' : 'pos'}">${money(flow)}</b></div><div><small>Guest rating</small><b class="stars">${u.rep.toFixed(2)}</b></div></div>
  ${G.units.length > 1 ? `<p class="mut small">All ${G.units.length} stores: ${money(all.s)} in sales, ${money(all.p)} profit after royalties.</p>` : ''}
  <div class="note">${esc(tipFor(R, u))}</div>
  <div class="cols"><div><h3>Where every dollar of sales went</h3><div class="wf">${W.filter(w => Math.abs(w[1]) > 1).map(w => `<div class="r"><span>${esc(w[0])}</span><div class="bar"><i style="width:${Math.max(1, Math.min(100, Math.abs(w[1]) / R.sales * 100 * 2.5))}%;background:${w[1] < 0 ? 'var(--bad)' : w[2]}"></i></div><span class="num">${money(w[1])}</span></div>`).join('')}</div><p class="small mut">Bars are scaled so 40% of sales fills the row.</p></div>
  <div><h3>Profit and loss</h3>${plHTML(out).replace(/<p class="mut small">.*?<\/p>/, '').replace(/<h3>What moved sales[\s\S]*$/, '')}</div></div>
  <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn pri" id="repGo">${G.yearPending ? 'See the year' : G.over ? 'See your five-year results' : `Plan ${D.MONTHS[G.t % 12]}`}</button></div>`;
  show('repO', true); $('repGo').focus({ preventScroll: true }); $('repC').scrollTop = 0;
  $('repGo').onclick = () => { show('repO', false); const fin = () => { if (G.over) endOpen(); else { tab = 'plan'; render(); } }; if (G.yearPending) { const y = G.yearPending; G.yearPending = 0; save(); yearOpen(y, fin); } else fin(); };
}

/* ---------- end ---------- */
function endOpen() {
  const r = F.results(G), P = G.player;
  if (!G.bust && r.ratio != null && r.ratio >= 1.05) earn('beat'); if (G.over && !G.bust && !G.tookMCA) earn('clean');
  const lb = LS.get('rfs.lb', []); if (!G.scored) { lb.push({ n: G.playerName, b: G.brand.n, m: F.market(G.units[0].market, G).n, d: D.DEALS[G.deal].n, net: Math.round(r.net), rank: r.rank, at: Date.now() }); lb.sort((a, b) => b.net - a.net); LS.set('rfs.lb', lb.slice(0, 12)); G.scored = true; save(); }
  const summary = `Restaurant Franchise Simulator, ${G.brand.n}: ${r.rank}. ${G.playerName} ran ${G.units.length} store(s) for ${r.months} months. Net gain ${money(r.net)}, IRR ${r.irr != null ? pct(r.irr) : 'n/a'}, payback ${r.payback ? r.payback + ' months' : 'not reached'}.`;
  $('endC').innerHTML = `<p class="mut">${G.bust ? 'You ran out of money in ' + monthName(G.t - 1) + '.' : 'Five years in the books.'}</p><h2>${esc(r.rank)}</h2>
  <div class="hero"><div><small>Net gain after everything</small><b class="${r.net < 0 ? 'neg' : 'pos'}">${money(r.net)}</b></div><div><small>Annualized return (IRR)</small><b>${r.irr != null ? pct(r.irr) : 'n/a'}</b></div><div><small>Cash back by month</small><b>${r.payback || 'never'}</b></div><div><small>Distributions to you</small><b>${money(r.dist)}</b></div><div><small>Your equity value today</small><b>${money(r.equityVal)}</b></div>${D.DEALS[G.deal].equityPath ? `<div><small>Brand equity earned</small><b>${r.equity}%</b></div>` : ''}</div>
  <p>${r.bench != null ? `The playbook run of the same store, with the same luck and no changes from the starting settings, would have netted ${money(r.bench)}. ${r.net >= r.bench ? `You beat it by ${money(r.net - r.bench)}.` : `You came in ${money(r.bench - r.net)} behind it.`}` : ''} You put in ${money(r.invested)} at closing${r.notePaid ? ` and paid ${money(r.notePaid)} on the seller note` : ''}. Equity value assumes about 2.4 times a year of distributable profit.</p>
  <h3>Goals</h3>${badgesHTML()}
  <h3>Year by year</h3>${yearTable(yearData())}
  <h3>Local leaderboard</h3><div class="scroll"><table><thead><tr><th>Owner</th><th>Store</th><th>Rank</th><th class="n">Net gain</th></tr></thead><tbody>${LS.get('rfs.lb', []).map(e => `<tr><td>${esc(e.n)}</td><td>${esc(e.b)} ${esc(e.m)}</td><td>${esc(e.rank)}</td><td class="n">${money(e.net)}</td></tr>`).join('')}</tbody></table></div>
  <div class="row" style="justify-content:flex-end;margin-top:16px"><button class="btn" id="endCopy">Copy results</button><button class="btn" id="endTitle">Title screen</button><button class="btn pri" id="endNew">New career</button></div>`;
  show('endO', true); bindCopy($('endC'));
  $('endCopy').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(summary).then(() => $('endCopy').textContent = 'Copied', () => $('endCopy').textContent = 'Copy blocked here'); };
  $('endTitle').onclick = () => { LS.del('rfs.save'); show('endO', false); toTitle(); };
  $('endNew').onclick = () => { LS.del('rfs.save'); show('endO', false); G = null; show('hud', false); show('side', false); wizOpen(); };
}

/* ---------- pause ---------- */
$('menuBtn').onclick = () => {
  $('pauseC').innerHTML = `<h2>Paused</h2><p class="mut">${esc(G.brand.n)} · ${monthName(Math.min(59, G.t))}. Your game saves after every month on this device.</p><div class="menu" style="margin-top:12px"><button id="pR">Resume</button><button id="pSp">Street replay <small id="pSpV">${SPEEDS.find(s => s[0] === SPEED)[1]}</small></button><button id="pMu">Music <small id="pMuV">${MUS.on ? 'On' : 'Off'}</small></button><button id="pSn">Sound effects <small id="pSnV">${SND.on ? 'On' : 'Off'}</small></button><button id="pL">Learn the model</button><button id="pS">Numbers and sources</button><button id="pQ">Save and quit to title</button><button id="pX">Abandon this career</button></div>`;
  show('pauseO', true);
  $('pR').onclick = () => show('pauseO', false);
  $('pSp').onclick = () => { const i = SPEEDS.findIndex(s => s[0] === SPEED); SPEED = SPEEDS[(i + 1) % SPEEDS.length][0]; LS.set('rfs.speed', SPEED); $('pSpV').textContent = SPEEDS.find(s => s[0] === SPEED)[1]; };
  $('pauseC').insertAdjacentHTML('beforeend', `<h3>Goals</h3>${badgesHTML()}`);
  $('pMu').onclick = e => { e.stopPropagation(); musToggle(); $('pMuV').textContent = MUS.on ? 'On' : 'Off'; };
  $('pSn').onclick = () => { $('sndBtn').click(); $('pSnV').textContent = SND.on ? 'On' : 'Off'; };
  $('pL').onclick = () => { show('pauseO', false); learnOpen(); };
  $('pS').onclick = () => { show('pauseO', false); srcOpen(); };
  $('pQ').onclick = () => { save(); show('pauseO', false); toTitle(); };
  $('pX').onclick = () => { if ($('pX').dataset.sure) { LS.del('rfs.save'); show('pauseO', false); toTitle(); } else { $('pX').dataset.sure = 1; $('pX').innerHTML = 'Tap again to delete this save <small>cannot undo</small>'; } };
};

/* ---------- learn the model ---------- */
const LM = { market: 'suburb', deal: 'standard', finance: 'bank', brand: 'taco' };
function learnOpen() {
  show('learnO', true);
  const opt = (o, v) => Object.entries(o).map(([k, x]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(x.n)}</option>`).join('');
  const m = mk(LM.market); if (!dealOk(LM.deal, m)) LM.deal = 'standard';
  const p = F.projection({ market: LM.market, deal: LM.deal, finance: LM.deal === 'partner' ? 'cash' : LM.finance, brand: allBrands()[LM.brand], customMarkets });
  const c = p.closing, rows = Object.entries(p.costs).filter(([, v]) => v > 1);
  const segs = [['Vendors', p.costs['Food and beverage'] + p.costs['Dough program'], '#c98a3d'], ['Crew', p.costs['Crew wages'] + p.costs['Payroll taxes and burden'] + p.costs['General manager salary'], '#4f8fc0'], ['Occupancy', p.costs['Rent and CAM'] + p.costs['Utilities'], '#8c6bb1'], ['Other operating', p.sales - p.ebitda - (p.costs['Food and beverage'] + p.costs['Dough program'] + p.costs['Crew wages'] + p.costs['Payroll taxes and burden'] + p.costs['General manager salary'] + p.costs['Rent and CAM'] + p.costs['Utilities']), '#6d7b8a'], ['The franchisor', p.sys, '#d8452f'], ['Lenders', p.storeDebt, '#555'], ['You', p.you, '#7fd36a'], ['Your partner', p.brands, '#e9b949']];
  $('learnC').innerHTML = `<div class="row" style="justify-content:space-between"><h2>Learn the model</h2><button class="btn" id="lmX">Close</button></div>
  <p class="mut">A clean twelve-month projection with no luck and no events, using the starting settings. This is the math behind the game.</p>
  <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))"><label class="f">Brand<select id="lmB">${opt(allBrands(), LM.brand)}</select></label><label class="f">Market<select id="lmM">${opt(allMarkets(), LM.market)}</select></label><label class="f">Deal<select id="lmD">${Object.entries(D.DEALS).map(([k, x]) => `<option value="${k}" ${k === LM.deal ? 'selected' : ''} ${dealOk(k, m) ? '' : 'disabled'}>${esc(x.n)}</option>`).join('')}</select></label><label class="f">Financing<select id="lmF" ${LM.deal === 'partner' ? 'disabled' : ''}>${opt(D.FINANCE, LM.finance)}</select></label></div>
  <p class="small">${tag(m.src)} ${tag(D.DEALS[LM.deal].src)} <span class="mut">${esc(m.note)}</span></p>
  <div class="hero"><div><small>Cash at closing</small><b>${money(c.cashAtClose)}</b></div><div><small>Year-one net sales</small><b>${money(p.sales)}</b></div><div><small>Store operating profit</small><b>${money(p.ebitda)}</b></div><div><small>Your share of distributions</small><b>${money(p.you)}</b></div><div><small>Your cash flow after note</small><b class="${p.cashFlow < 0 ? 'neg' : 'pos'}">${money(p.cashFlow)}</b></div><div><small>Cash-on-cash</small><b>${pct(p.coc)}</b></div>${p.dscr ? `<div><small>Debt coverage</small><b>${p.dscr.toFixed(2)}x</b></div>` : ''}</div>
  <h3>Where a year of sales goes</h3>
  <div style="display:flex;height:34px;border-radius:8px;overflow:hidden">${segs.filter(s => s[1] > 1).map(s => `<i title="${esc(s[0])}" style="width:${s[1] / p.sales * 100}%;background:${s[2]}"></i>`).join('')}</div>
  <div class="row small" style="margin-top:8px">${segs.filter(s => s[1] > 1).map(s => `<span><i class="swatch" style="background:${s[2]}"></i>${esc(s[0])} <span class="num">${money(s[1])}</span> (${pct(s[1] / p.sales, 0)})</span>`).join('')}</div>
  <div class="cols" style="margin-top:10px"><div><h3>Who gets paid, in order</h3>
  <p><b>Vendors, crew and landlord</b> come first, every month, whether you had a good one or not.</p>
  <p><b>The franchisor</b> takes its royalty off the top of sales, not off your profit. ${D.DEALS[LM.deal].sysFee ? `Here that is a ${money(D.DEALS[LM.deal].sysFee)} fee up front and ${pct(D.DEALS[LM.deal].sys(1), 0)} of sales.` : 'On your own there is nobody to pay, and nobody sending you customers either.'}</p>
  <p><b>Lenders</b> get their payment next. <b>You</b> get what is left${LM.deal === 'partner' ? ', split 60% to you and 40% to your partner' : ''}.</p>
  <h3>Closing</h3><div class="scroll"><table><tbody>${c.lines.map(l => `<tr><td>${esc(l[0])}<br><span class="mut small">${esc(l[2])}</span></td><td class="n">${money(l[1])}</td></tr>`).join('')}<tr class="tot"><td>Cash at closing</td><td class="n">${money(c.cashAtClose)}</td></tr></tbody></table></div></div>
  <div><h3>Year-one P&L</h3><div class="scroll"><table><tbody><tr><td><b>Net sales</b></td><td class="n"><b>${money(p.sales)}</b></td><td class="n mut">100%</td></tr>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${money(-v)}</td><td class="n mut">${pct(v / p.sales)}</td></tr>`).join('')}<tr class="tot"><td>Operating profit</td><td class="n">${money(p.ebitda)}</td><td class="n mut">${pct(p.ebitda / p.sales)}</td></tr><tr><td>Royalty</td><td class="n">${money(-p.sys)}</td><td></td></tr>${p.storeDebt ? `<tr><td>Store loan payments</td><td class="n">${money(-p.storeDebt)}</td><td></td></tr>` : ''}<tr class="tot"><td>Distributable</td><td class="n">${money(p.dist - p.storeDebt)}</td><td></td></tr><tr><td>To you (${pct(c.share, 0)})</td><td class="n">${money(p.you)}</td><td></td></tr>${p.brands ? `<tr><td>To your partner (40%)</td><td class="n">${money(p.brands)}</td><td></td></tr>` : ''}${p.note ? `<tr><td>Your seller note payments</td><td class="n">${money(-p.note)}</td><td></td></tr>` : ''}<tr class="tot"><td>Your cash flow</td><td class="n">${money(p.cashFlow)}</td><td></td></tr></tbody></table></div></div></div>
  <p class="note" style="margin-top:16px">This is a game. The brands are invented and the numbers are examples, not a forecast, not financial advice and not an offer to sell a franchise.</p>`;
  $('lmX').onclick = () => { show('learnO', false); if (G) { MN.use(G.brand.id); } };
  [['lmB', 'brand'], ['lmM', 'market'], ['lmD', 'deal'], ['lmF', 'finance']].forEach(([id, k]) => $(id).onchange = e => { LM[k] = e.target.value; learnOpen(); });
}

/* ---------- store lab ---------- */
function labOpen() {
  show('labO', true);
  $('labC').innerHTML = `<div class="row" style="justify-content:space-between"><h2>Store lab</h2><button class="btn" id="lbX">Close</button></div>
  <p class="mut">Put in your own location's numbers and play it with any of the brands. They stay on this device.</p>
  <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))"><label class="f">Store name<input id="smN" type="text" placeholder="My Corner"></label><label class="f">Annual net sales<input id="smS" type="number" value="600000"></label><label class="f">Food and bev % (0.24)<input id="smF" type="number" step="any" value="0.24"></label><label class="f">Rent and CAM a month<input id="smR" type="number" value="4500"></label><label class="f">Utilities a month<input id="smU" type="number" value="1400"></label><label class="f">Operating or new<select id="smK"><option value="existing">Operating store</option><option value="new">New build</option></select></label><label class="f">Store value or build-out<input id="smV" type="number" value="350000"></label><label class="f">Seasonality<select id="smSe"><option value="coast">Gulf coast</option><option value="beach">Beach town</option><option value="flat">Steady</option><option value="college">College town</option></select></label></div>
  <button class="btn pri" id="smGo" style="margin-top:10px">Add store</button>${Object.keys(customMarkets).length ? `<p class="small mut">Your stores: ${Object.values(customMarkets).map(m => esc(m.n)).join(', ')}. <button class="btn ghost" id="smClr" style="min-height:32px;padding:2px 8px">Remove all</button></p>` : ''}
  <h3>Import a store</h3><textarea id="lbJ" placeholder='{"n":"My Corner","sales":650000,"food":0.24,"rent":5200,"util":1500,"kind":"new","buildout":340000}'></textarea>
  <div class="row" style="margin-top:8px"><button class="btn" id="lbImp">Import</button><label class="btn" style="display:inline-flex;align-items:center">Load file<input type="file" id="lbFile" accept=".json,application/json" hidden></label></div><p class="small" id="lbMsg"></p>`;
  $('lbX').onclick = () => show('labO', false);
  const imp = txt => { try { const o = JSON.parse(txt); if (!(o.sales && o.n)) throw 0; customMarkets['m' + Date.now().toString(36)] = normMarket(o); LS.set('rfs.markets', customMarkets); labOpen(); $('lbMsg').textContent = `Added ${o.n}.`; } catch (e) { $('lbMsg').textContent = 'That is not a store JSON. It needs at least "n" and "sales".'; } };
  $('lbImp').onclick = () => imp($('lbJ').value);
  $('lbFile').onchange = e => { const f = e.target.files[0]; if (f) f.text().then(imp); };
  $('smGo').onclick = () => { const S = { coast: D.MARKETS.waterfront.season, beach: D.MARKETS.beach.season, flat: D.MARKETS.downtown.season, college: D.MARKETS.college.season }; const kind = $('smK').value, v = +$('smV').value || 0; const o = { n: $('smN').value.trim() || 'My Store', sales: +$('smS').value || 500000, food: +$('smF').value || .24, rent: +$('smR').value || 4000, util: +$('smU').value || 1300, kind, value: kind === 'existing' ? v : 0, buildout: kind === 'new' ? v : 0, season: S[$('smSe').value] }; customMarkets['m' + Date.now().toString(36)] = normMarket(o); LS.set('rfs.markets', customMarkets); labOpen(); $('lbMsg').textContent = `Added ${o.n}. Pick it under New career or Learn the model.`; };
  if ($('smClr')) $('smClr').onclick = () => { customMarkets = {}; LS.set('rfs.markets', customMarkets); labOpen(); };
}
function normMarket(o) { const s = +o.sales || 500000; return { n: String(o.n).slice(0, 40), area: o.area || 'Your market', kind: o.kind === 'new' ? 'new' : 'existing', src: 'mine', blurb: o.blurb || 'A store you loaded in the Store lab.', sales: s, season: Array.isArray(o.season) && o.season.length === 12 ? o.season.map(Number) : D.MARKETS.downtown.season, rent: +o.rent || 4000, util: +o.util || 1300, other: +o.other || 400, food: +o.food || .24, dough: 0, lunch: +o.lunch || .25, late: +o.late || .05, tourism: +o.tourism || .2, comp: +o.comp || .6, buildout: +o.buildout || 0, value: +o.value || 0, note: o.note || 'Loaded by you in the Store lab.' }; }

/* ---------- sources ---------- */
function srcOpen() {
  show('srcO', true);
  $('srcC').innerHTML = `<div class="row" style="justify-content:space-between"><h2>Numbers and sources</h2><button class="btn" id="srX">Close</button></div>
  <p class="mut">Every brand here is invented, and ${tag('est')} numbers are round figures made for the game. Anything you add in the Store lab shows as ${tag('mine')}.</p>
  <h3>Stores and markets</h3><div class="scroll"><table><thead><tr><th>Store</th><th>Source</th><th class="n">Net sales</th><th class="n">Rent and CAM</th><th class="n">Value or build</th><th>Notes</th></tr></thead><tbody>${Object.values(allMarkets()).map(m => `<tr><td>${esc(m.n)}</td><td>${tag(m.src)}</td><td class="n">${money(m.sales)}</td><td class="n">${money(m.rent)}</td><td class="n">${money(m.value || m.buildout)}</td><td class="small mut">${esc(m.note)}</td></tr>`).join('')}</tbody></table></div>
  <h3>Deals</h3>${Object.values(D.DEALS).map(d => `<p><b>${esc(d.n)}</b> ${tag(d.src)}<br><span class="small mut">${d.lines.map(esc).join(' · ')}</span></p>`).join('')}
  <h3>Operating assumptions</h3><p class="small">${esc(D.BASE.src)} Sales and costs grow about 3% a year in the game. Equity value at the end uses about 2.4 times distributable profit.</p>
  <p class="note">This is a game. It is not financial advice and not an offer to sell a franchise.</p>`;
  $('srX').onclick = () => show('srcO', false);
}

document.addEventListener('keydown', e => { if (e.key === 'Escape') { ['learnO', 'labO', 'srcO', 'pauseO'].forEach(i => { if (!$(i).hidden) { show(i, false);  } }); } });
boot();
}
