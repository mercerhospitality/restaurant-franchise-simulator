/* Restaurant Franchise Simulator — monthly economic engine (no DOM). */
(function (G) {
  const D = G.FSDATA, MN = G.FSMENU;
  const lineCache = {};
  function lineOf(off) { const k = MN.id + ':' + (off || []).slice().sort().join(','); return lineCache[k] || (lineCache[k] = MN.lineStats(off)); }
  const NOV = [1, .75, .55, .42, .32, .25];
  function specialInfo(sp, off) {
    if (!sp || !sp.ing || !sp.ing.length) return null;
    const o = new Set(off || []); if (sp.ing.some(i => o.has(i) || !MN.ING[i])) return null;
    const tops = sp.ing.filter(i => !['base', 'drizzle'].includes(MN.ING[i][1])).length, drz = sp.ing.filter(i => MN.ING[i][1] === 'drizzle').length, wild = sp.ing.filter(i => MN.ING[i][4]).length;
    const cost = MN.sliceCost(sp.ing), costPct = cost / sp.price;
    const appeal = clamp(.55 + .08 * Math.min(tops, 5) - .1 * Math.max(0, tops - 5) + .12 * Math.min(drz, 2) + .07 * Math.min(wild, 3) - Math.max(0, sp.price - MN.AVG_SLICE * 1.2) * .18, .25, 1.45);
    const nov = NOV[sp.age || 0] ?? .2;
    return { tops, drz, wild, cost, costPct, appeal, nov };
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const round = v => Math.round(v);
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function gauss(r) { return (r() + r() + r() + r() - 2) / 1.15; }
  function seasonNorm(arr) { const a = arr.reduce((x, y) => x + y, 0) / 12; return arr.map(v => v / a); }
  function pmt(rate, n, pv) { if (!n) return 0; if (!rate) return pv / n; const r = rate / 12; return pv * r / (1 - Math.pow(1 + r, -n)); }

  function market(id, G2) { return (G2 && G2.customMarkets && G2.customMarkets[id]) || D.MARKETS[id]; }

  // what an operating store is worth moves with the brand's sales and margins
  function bv(b) { return b ? clamp((b.salesMult || 1) * (1 - ((b.foodAdj || 0) + (b.laborAdj || 0) * .28) * 4), .6, 1.4) : 1; }
  /* ---------- Deal math (closing) ---------- */
  function closing(opts) {
    const m = opts.marketObj || market(opts.market, opts), deal = D.DEALS[opts.deal], fin = D.FINANCE[opts.finance || 'cash'];
    const out = { lines: [], cashAtClose: 0, note: 0, notePmt: 0, loan: 0, loanPmt: 0, price: 0, share: deal.share, wc: 15000 };
    if (opts.deal === 'partner') {
      const price = round(m.value * bv(opts.brand) * deal.share), cash = round(price * deal.cashPct), note = price - cash;
      out.price = price; out.note = note; out.notePmt = note / deal.noteMonths;
      out.lines.push(['Value of your 60% share', price, 'The seller']);
      out.lines.push(['Purchase cash at closing', cash, 'The seller']);
      out.lines.push(['Seller note, 0% over 48 months', note, 'The seller, paid monthly by you']);
      out.lines.push(['Transfer fee', deal.sysFee, 'The franchisor']);
      out.cashAtClose = cash + deal.sysFee;
    } else {
      const cost = m.kind === 'existing' ? round(m.value * bv(opts.brand)) : round(m.buildout * ((opts.brand && opts.brand.buildMult) || 1));
      const what = m.kind === 'existing' ? 'Buy 100% of the operating store' : 'Build-out, equipment and opening costs';
      const down = round(cost * fin.down), loan = cost - down;
      out.price = cost; out.loan = loan; out.loanPmt = pmt(fin.rate, fin.years * 12, loan);
      out.lines.push([what, cost, m.kind === 'existing' ? 'The seller' : 'Contractors and vendors']);
      if (loan > 0) out.lines.push([fin.n + ' (financed)', -loan, 'Your lender']);
      if (deal.sysFee) out.lines.push(['Franchise fee', deal.sysFee, 'The franchisor']);
      out.cashAtClose = down + deal.sysFee;
    }
    out.lines.push(['Opening working capital in the store', out.wc, 'Your store bank account']);
    out.cashAtClose += out.wc;
    return out;
  }

  /* ---------- Unit ---------- */
  function newUnit(G2, marketId, opened, ownedShare, debt) {
    const m = market(marketId, G2), b = G2.brand;
    return {
      id: 'u' + (G2.units.length + 1) + '_' + marketId, market: marketId, name: b.n + ' ' + m.n, opened,
      rep: m.kind === 'existing' ? D.BASE.startRep : 4.0, aware: m.kind === 'existing' ? 1 : .9,
      morale: .7, training: m.kind === 'existing' ? 1 : .86, share: ownedShare, storeCash: 15000,
      loanBal: debt ? debt.loan : 0, loanPmt: debt ? debt.loanPmt : 0, mca: null,
      comp: 0, fx: [], strainRun: 0,
      set: {
        priceA: b.priceA, priceB: b.priceB, hours: suggestHoursFor(G2, m, b, 0, opened),
        wage: D.BASE.wage, mkt: D.BASE.mkt, lunch: !m.lunchOff, late: false,
        delivery: b.delivery > .3 ? 'boost' : 'on', cheese: 'premium', ferment: 48, off: [], gm: false, catering: false
      },
      hist: []
    };
  }
  function inflation(t) { return Math.pow(1.03, Math.floor(t / 12)); }
  function baseMonthly(G2, m, b, t) {
    const s = seasonNorm(m.season)[t % 12];
    return m.sales * (b.salesMult || 1) / 12 * s * inflation(t);
  }
  function ramp(age) { const r = [.62, .7, .78, .84, .89, .93, .96, .98, .99]; return age < r.length ? r[age] : 1; }
  function suggestHoursFor(G2, m, b, t, opened) {
    const sales = m.sales * (b.salesMult || 1) / 12 * inflation(t) * (m.kind === 'new' ? Math.max(.85, ramp(t - opened)) : 1);
    const sph = D.BASE.salesPerHour * inflation(t) * (1 + (b.laborAdj ? -b.laborAdj : 0));
    return clamp(Math.round(sales / (4.33 * sph) / 2) * 2, 40, 420);
  }

  /* ---------- Monthly model for one unit ---------- */
  function model(G2, u, t, r) {
    MN.use(G2.brand.id); const m = market(u.market, G2), b = G2.brand, S = u.set, B = D.BASE, inf = inflation(t), dl = D.DEALS[G2.deal];
    const age = t - u.opened, noise = r ? 1 + gauss(r) * .035 : 1;
    const priceIdx = b.mixA * (S.priceA / (b.priceA * inf)) + (1 - b.mixA) * (S.priceB / (b.priceB * inf));
    let demand = baseMonthly(G2, m, b, t);
    const drivers = [];
    const mul = (k, v) => { demand *= v; if (Math.abs(v - 1) > .004) drivers.push([k, v]); };
    if (m.kind === 'new') mul('New store ramp-up', ramp(age));
    mul('Reputation', 1 + .14 * (u.rep - 4.3));
    mul('Price vs. reference', Math.pow(priceIdx, 1 - B.elasticity));
    if (priceIdx > 1.04) mul('Guests balking at prices', Math.exp(-2.4 * (priceIdx - 1.04)));
    mul('Marketing awareness', u.aware);
    if (dl.aware) mul('No brand name behind you', Math.min(1, dl.aware + t * .0025));
    if (!S.lunch) mul('Weekday lunch closed', 1 - m.lunch * .65 * (b.lunchMult || 1));
    if (S.late) mul('Late-night hours', 1 + m.late * .8 * (b.lateMult || 1));
    let dShare = b.delivery;
    if (S.delivery === 'off') { mul('Delivery apps off', 1 - b.delivery * .6); dShare = 0; }
    if (S.delivery === 'boost') { mul('Promoted on delivery apps', 1 + .05 + b.delivery * .15); dShare = Math.min(.9, b.delivery * 1.5 + .03); }
    const L = lineOf(S.off), FL = MN.FULL;
    if (L.pop < FL.pop) mul(`Menu size (${L.slices} of ${FL.slices} items)`, 1 + .05 * Math.log(Math.max(3, L.pop) / FL.pop));
    if (L.wild < FL.wild) mul('Fewer conversation pieces on the menu', 1 + .004 * (L.wild - FL.wild));
    const SP = specialInfo(u.special, S.off);
    if (SP) mul(`Monthly special: ${u.special.name || 'Special'}`, 1 + .035 * SP.nov * SP.appeal);
    if (S.catering) mul('Catering push', 1 + .04 * (u.rep / 4.3));
    if (u.comp > 0) mul('New competitor nearby', 1 - .08 * m.comp / Math.max(.85, u.aware));
    u.fx.forEach(f => { if (f.sales) mul(f.label, f.sales); });
    mul('Weather, luck and everything else', noise);

    const hrs = S.hours + (S.late ? 10 : 0) + (S.catering ? 12 : 0) - .9 * (FL.on - L.on) - (SP ? 2 : 0);
    const sph = B.salesPerHour * inf * (1 - (b.laborAdj || 0));
    const cap = hrs * 4.33 * sph * priceIdx * 1.18 * (.88 + .17 * u.morale) * u.training;
    const sales = Math.min(demand, cap), lost = Math.max(0, demand - cap), strain = lost / demand;
    const needHrs = demand / (4.33 * sph * priceIdx);
    const idle = Math.max(0, hrs - needHrs * 1.25) / hrs;

    // Quality and reputation
    let q = 4.3 + (S.cheese === 'value' ? -.45 : 0) + (0)
      + (u.morale - .7) * .8 + (u.training - 1) * 1.2 - strain * 3.5
      - Math.max(0, priceIdx - 1.1) * 2.2 + Math.max(0, .95 - priceIdx) * .8 + (S.gm ? .06 : 0) + .1 * Math.log(Math.max(3, L.pop) / FL.pop);
    u.fx.forEach(f => { if (f.q) q += f.q; });
    // Costs
    let foodPct = (m.food + (b.foodAdj || 0) + (S.cheese === 'value' ? -.022 : 0) + .0036 * (L.perish - FL.perish) + (dl.food || 0)) / priceIdx + (SP ? .07 * SP.nov * (SP.costPct - .27) : 0);
    u.fx.forEach(f => { if (f.food) foodPct += f.food; });
    const doughPct = 0;
    const wageCost = hrs * 4.33 * S.wage;
    const costs = {
      'Food and beverage': sales * foodPct,
      'Dough program': sales * doughPct,
      'Crew wages': wageCost,
      'Payroll taxes and burden': (wageCost + (S.gm ? B.gmSalary * inf / 12 : 0)) * B.burden,
      'General manager salary': S.gm ? B.gmSalary * inf / 12 : 0,
      'Local marketing': sales * S.mkt,
      'Card processing': sales * (1 - dShare) * B.card,
      'Delivery app commissions': sales * dShare * (S.delivery === 'boost' ? .25 : B.delivCommission),
      'Rent and CAM': m.rent * (b.rentMult || 1) * inf,
      'Utilities': m.util * (b.rentMult ? .6 : 1) * inf,
      'Software, licenses, other': (m.other + (b.license || 0)) * inf,
      'Admin and accounting': sales * B.admin,
      'Repairs and maintenance': sales * B.repairs,
      'Insurance': Math.max(350 * inf, sales * B.insurance)
    };
    u.fx.forEach(f => { if (f.cost) costs[f.costLabel || 'One-time costs'] = (costs[f.costLabel || 'One-time costs'] || 0) + f.cost; });
    const deal = D.DEALS[G2.deal], year = Math.floor(t / 12) + 1;
    const opex = Object.values(costs).reduce((a, c) => a + c, 0);
    const ebitda = sales - opex;
    const sysRate = deal.sys(year), sys = sales * sysRate;
    return { line: L, special: SP, t, sales, demand, lost, strain, cap, needHrs, hrs, idle, q, costs, opex, ebitda, sysRate, sys, profit: ebitda - sys, priceIdx, dShare, drivers, foodPct: costs['Food and beverage'] / Math.max(1, sales), laborPct: (costs['Crew wages'] + costs['Payroll taxes and burden'] + costs['General manager salary']) / Math.max(1, sales) };
  }

  /* ---------- Career ---------- */
  function newCareer(o) {
    const brand = JSON.parse(JSON.stringify(o.brand || D.BRANDS.taco));
    const G2 = { v: 1, opts: { market: o.market, deal: o.deal, finance: o.finance, startCash: o.startCash, seed: o.seed }, seed: o.seed || (Date.now() % 1e9), t: 0, startYear: 2027, brand, deal: o.deal, finance: o.finance || 'cash', customMarkets: o.customMarkets || {}, units: [], sel: 0, log: [], events: [], pending: null, over: false, playerName: o.name || 'You' };
    MN.use(brand.id);
    const c = closing({ brand, market: o.market, deal: o.deal, finance: o.finance, customMarkets: G2.customMarkets });
    const P = G2.player = { cash: (o.startCash || D.BASE.startCash) - c.cashAtClose, startCash: o.startCash || D.BASE.startCash, invested: c.cashAtClose, flows: [-c.cashAtClose], dist: 0, noteBal: c.note, notePmt: c.notePmt, notePaid: 0, equity: 0, ownerHrs: 50, burnRun: 0, sysPaid: c.cashAtClose - c.wc - (o.deal === 'partner' ? c.price * D.DEALS.partner.cashPct : 0), brandsPaid: 0 };
    P.sysPaid = D.DEALS[o.deal].sysFee;
    G2.closing = c;
    const u = newUnit(G2, o.market, 0, c.share, c);
    u.storeCash = c.wc;
    G2.units.push(u);
    G2.totals = { sales: 0, sys: 0, brands: 0, dist: 0, lost: 0 };
    return G2;
  }

  function openUnit(G2, marketId, financeId) {
    const m = market(marketId, G2), fin = D.FINANCE[financeId || 'cash'], deal = D.DEALS[G2.deal];
    const b = G2.brand, cost = m.kind === 'existing' ? round(m.value * bv(b)) : round(m.buildout * (b.buildMult || 1)), fee = round(deal.sysFee * .5);
    const down = round(cost * fin.down), loan = cost - down, need = down + fee + 15000;
    if (G2.player.cash < need) return { ok: false, need };
    G2.player.cash -= need; G2.player.invested += need; G2.player.sysPaid += fee;
    G2.player.flowAdj = (G2.player.flowAdj || 0) - need;
    const u = newUnit(G2, marketId, G2.t, 1, { loan, loanPmt: pmt(fin.rate, fin.years * 12, loan) });
    u.storeCash = 15000; G2.units.push(u); G2.sel = G2.units.length - 1;
    G2.log.unshift({ t: G2.t, k: 'good', s: `Signed unit ${G2.units.length}: ${u.name}. You put in ${money(need)}, including a ${money(fee)} additional-unit fee.` });
    return { ok: true, need, unit: u };
  }

  /* ---------- Events ---------- */
  const EVENTS = {
    hurricane: { title: 'A big storm is coming', body: 'The forecast keeps getting worse. Plan on closing about five days and cleaning up after.', when: (G2, u, m) => [7, 8, 9].includes(G2.t % 12) && market(u.market, G2).tourism > .2 ? .17 : 0,
      choices: [['Pay the crew through the closure', 'Costs about a week of wages. Your people remember it.', (G2, u) => { u.fx.push({ sales: .8, label: 'Storm closure', cost: u.set.hours * u.set.wage * 1.08, costLabel: 'Storm pay and cleanup', months: 1 }); u.morale += .12; }],
        ['Close and cut the hours', 'Saves the wages. Some people start looking elsewhere.', (G2, u) => { u.fx.push({ sales: .8, label: 'Storm closure', cost: 1500, costLabel: 'Storm pay and cleanup', months: 1 }); u.morale -= .15; }]] },
    bestofbay: { title: 'Best in Town voting opens', body: 'The local paper’s readers vote for their favorite spots this month. Winners put it on the door.', when: (G2) => G2.t % 12 === 4 ? 1 : 0,
      choices: [['Run a $1,500 voting push', 'Table tents, a social push, a little nudge at the register.', (G2, u, r) => { u.fx.push({ cost: 1500, costLabel: 'Best in Town campaign', months: 1 }); win(G2, u, r() < (u.rep >= 4.2 ? .8 : .45)); }],
        ['Let the food speak for itself', 'Free, and less certain.', (G2, u, r) => win(G2, u, r() < (u.rep >= 4.4 ? .55 : .25))]] },
    quits: { title: 'Your best shift lead gave notice', body: 'They got an offer across town for a dollar more an hour. Nights get shaky without them.', when: (G2, u) => .035 + (u.morale < .55 ? .1 : 0),
      choices: [['Raise the whole crew $1 an hour', 'Keeps them, lifts everyone. Labor goes up for good.', (G2, u) => { u.set.wage += 1; u.morale += .14; }],
        ['Cover the shifts yourself', 'About 20 more hours a week from you for two months.', (G2, u) => { u.fx.push({ owner: 20, months: 2, q: -.05 }); u.training -= .03; }],
        ['Hire and train a replacement', 'A rough few weeks while they learn the line.', (G2, u) => { u.training -= .08; u.fx.push({ cost: 900, costLabel: 'Hiring and training', months: 1 }); }]] },
    cheese: { title: 'Food prices just jumped', body: 'Your distributor raised prices this month.', when: () => .05,
      choices: [['Absorb it', 'Food cost goes up about 1.5 points for three months.', (G2, u) => u.fx.push({ food: .015, months: 3 })],
        ['Raise the big-order price $1', 'Covers it. A few people will notice.', (G2, u) => { u.set.priceB += 1; u.fx.push({ food: .004, months: 3 }); }]] },
    oven: { title: 'The equipment is acting up', body: 'It quit twice this week. The tech can rebuild it or patch it.', when: () => .035,
      choices: [['Rebuild it ($3,800)', 'Done right.', (G2, u) => u.fx.push({ cost: 3800, costLabel: 'Equipment rebuild', months: 1 })],
        ['Patch it ($600)', 'Cheap. Might fail again during a rush.', (G2, u, r) => { u.fx.push({ cost: 600, costLabel: 'Equipment patch', months: 1 }); if (r() < .45) u.fx.push({ sales: .92, q: -.15, label: 'Equipment down during a rush', months: 1, delay: 1 }); }]] },
    mca: { title: 'A funding company is calling', body: 'They will wire $40,000 to the store account by Friday. You pay back $54,000 in daily debits over about seven months. No credit check.', when: (G2, u) => (u.storeCash < 9000 ? .35 : .02),
      choices: [['Take the $40,000', 'Cash now. About $7,700 a month comes out of the store until it is paid.', (G2, u) => { u.storeCash += 40000; u.mca = { bal: 54000, pmt: 54000 / 7 }; }],
        ['Pass', 'Find the money in the operation instead.', () => {}]] },
    inspection: { title: 'Health inspector at the door', body: 'Unannounced visit this month.', when: () => .07,
      choices: [['Pay for a deep clean first ($900)', 'Hood, walk-in, floor drains, all of it.', (G2, u) => { u.fx.push({ cost: 900, costLabel: 'Deep clean', months: 1 }); G2.log.unshift({ t: G2.t, k: 'good', s: `${u.name} passed inspection clean.` }); }],
        ['Trust the closing checklist', 'Free if your crew has been doing it right.', (G2, u, r) => { if (u.morale < .58 || u.training < .9 || r() < .12) { u.rep -= .3; G2.log.unshift({ t: G2.t, k: 'bad', s: `${u.name} got written up on inspection. Reviews mention it.` }); } else { u.rep += .03; G2.log.unshift({ t: G2.t, k: 'good', s: `${u.name} passed inspection.` }); } }]] },
    catering: { title: 'Big catering request', body: 'A local company wants food for 60 people at an all-hands next Thursday.', when: (G2) => G2.brand.type === 'bar' ? .03 : .06,
      choices: [['Take it', 'About $2,400 in sales and a long Thursday.', (G2, u) => u.fx.push({ sales: 1 + 2400 / Math.max(20000, baseMonthly(G2, market(u.market, G2), G2.brand, G2.t)), owner: 8, months: 1, label: 'Catering order' })],
        ['Pass', 'Not this week.', () => {}]] },
    competitor: { title: 'A chain is opening nearby', body: 'A national chain is opening a few blocks away with giveaway pricing for the first months.', when: (G2, u) => .022 * market(u.market, G2).comp,
      choices: [['Fight back ($2,000 local push)', 'Remind the neighborhood who is actually good.', (G2, u) => { u.comp = 6; u.aware += .05; u.fx.push({ cost: 2000, costLabel: 'Competitive marketing push', months: 1 }); }],
        ['Ignore it', 'People will come back. Probably.', (G2, u) => { u.comp = 6; }]] },
    festival: { title: 'Neighborhood festival this month', body: 'Street closures, music and a lot of hungry people walking past.', when: (G2) => [1, 2, 9].includes(G2.t % 12) ? .25 : 0,
      choices: [['Run a booth ($800)', 'Food on the street and a line out the door.', (G2, u) => { u.fx.push({ sales: 1.05, cost: 800, costLabel: 'Festival booth', label: 'Festival booth', months: 1 }); u.aware += .03; }],
        ['Just stay open', 'Still a good weekend.', (G2, u) => u.fx.push({ sales: 1.015, label: 'Festival weekend', months: 1 })]] },
    viral: { title: 'Somebody filmed your kitchen', body: 'A local creator posted a video of your crew at work. It is getting shared.', when: () => .022,
      choices: [['Lean in', 'Repost it, thank them, buy them dinner.', (G2, u) => { u.aware += .09; u.fx.push({ sales: 1.06, label: 'Viral video', months: 2 }); }]] }
  };
  function win(G2, u, ok) {
    if (ok) { u.rep += .12; u.aware += .05; G2.awards = (G2.awards || 0) + 1; G2.log.unshift({ t: G2.t, k: 'good', s: `${u.name} won Best in Town. That's the kind of thing you put on the door.` }); }
    else G2.log.unshift({ t: G2.t, k: 'bad', s: `${u.name} lost Best in Town to a place with a bigger mailing list.` });
  }
  function rollEvent(G2) {
    const r = rng(G2.seed + G2.t * 7919);
    if (G2.player.burnRun >= 3 && !G2.units.every(u => u.set.gm)) {
      return { id: 'burnout', unit: G2.sel, title: 'You are running on fumes', body: 'Seventy-plus hour weeks for three months straight. Mistakes are creeping in and you are short with the crew.', choices: [['Hire a general manager', 'About $4,700 a month loaded. You get your life back.', 0], ['Take a week off', 'Sales dip while you are gone.', 1], ['Push through', 'Quality slips for a couple of months.', 2]] };
    }
    const ui = Math.floor(r() * G2.units.length), u = G2.units[ui];
    const ids = Object.keys(EVENTS).filter(k => !(G2.events.slice(-2).includes(k)));
    for (const k of ids.sort(() => r() - .5)) {
      const p = EVENTS[k].when(G2, u, market(u.market, G2));
      if (p && r() < p) { const e = EVENTS[k]; const gear = G2.brand.gear || 'equipment', T0 = k === 'cheese' && G2.brand.supply ? G2.brand.supply : k === 'oven' ? [`The ${gear} is acting up`, `Your ${gear} quit twice this week. The tech can rebuild it or patch it.`] : [e.title, e.body]; return { id: k, unit: ui, title: T0[0], body: T0[1], choices: e.choices.map((c, i) => [c[0], c[1], i]) }; }
    }
    return null;
  }
  function resolveEvent(G2, choice) {
    const ev = G2.pending; if (!ev) return;
    const u = G2.units[ev.unit], r = rng(G2.seed + G2.t * 104729 + choice);
    if (ev.id === 'burnout') {
      if (choice === 0) u.set.gm = true;
      if (choice === 1) { u.fx.push({ sales: .96, label: 'Owner week off', months: 1 }); G2.player.burnRun = 0; G2.player.rest = 1; }
      if (choice === 2) u.fx.push({ q: -.2, months: 2 });
    } else EVENTS[ev.id].choices[choice][2](G2, u, r);
    G2.events.push(ev.id); G2.log.unshift({ t: G2.t, k: 'ev', s: `${ev.title}: ${ev.choices[choice][0].toLowerCase()}.` });
    G2.pending = null;
  }

  /* ---------- Run a month ---------- */
  function runMonth(G2) {
    if (G2.over) return null;
    const r = rng(G2.seed + G2.t * 31 + 17), P = G2.player, deal = D.DEALS[G2.deal];
    const t = G2.t, inf = inflation(t);
    let personal = 0, ownerHrs = 0;
    const out = { t, units: [] };
    // minimum wage creeps up every October
    const floor = D.BASE.wageFloor * Math.pow(1.03, Math.floor((t + 3) / 12));
    G2.units.forEach((u, i) => {
      if (u.set.wage < floor) { u.set.wage = Math.round(floor * 4) / 4; G2.log.unshift({ t, k: 'info', s: `Minimum wage went up. ${u.name} crew wage raised to $${u.set.wage.toFixed(2)}.` }); }
      u.fx.forEach(f => { if (f.delay) { f.delay--; f.skip = true; } });
      const live = u.fx; u.fx = live.filter(f => !f.skip);
      const R = model(G2, u, t, r);
      u.fx = live;
      // dynamics
      u.rep = clamp(u.rep + (R.q - u.rep) * .22, 1, 5);
      const mTarget = .64 + (u.set.wage - floor) * .1 + (u.set.gm ? .05 : 0) - R.strain * 1.4 + R.idle * .15;
      u.morale = clamp(u.morale + (mTarget - u.morale) * .3, .2, 1);
      u.training = clamp(u.training + (1 + (u.set.gm ? .03 : 0) - u.training) * .18, .6, 1.05);
      const aTarget = clamp(1 + .09 * Math.log((u.set.mkt * 100 + .6) / 4.6), .72, 1.22);
      u.aware = clamp(u.aware + (aTarget - u.aware) * .35, .6, 1.4);
      if (u.comp > 0) u.comp--;
      // owner hours
      let oh = u.set.gm ? 22 : 48;
      oh += Math.max(0, R.needHrs - R.hrs) * .35 + (u.set.catering ? 3 : 0);
      u.fx.forEach(f => { if (f.owner && !f.skip) oh += f.owner; });
      ownerHrs += i === 0 ? oh : oh * .55;
      // debt at store level
      let debt = u.loanBal > 0 ? Math.min(u.loanBal + u.loanBal * .0079, u.loanPmt) : 0;
      if (u.loanBal > 0) { const fin = D.FINANCE[G2.finance] || D.FINANCE.bank; const intr = u.loanBal * (fin.rate || .095) / 12; u.loanBal = Math.max(0, u.loanBal - (debt - intr)); }
      let mcaPay = 0; if (u.mca) { mcaPay = Math.min(u.mca.bal, u.mca.pmt); u.mca.bal -= mcaPay; if (u.mca.bal <= 1) u.mca = null; }
      u.storeCash += R.profit - debt - mcaPay;
      // distribution waterfall
      const reserve = Math.max(15000 * inf, R.costs['Rent and CAM'] + R.costs['Utilities'] + R.costs['Crew wages'] * .5);
      let toYou = 0, toBrands = 0, call = 0;
      if (u.storeCash > reserve) { const ex = u.storeCash - reserve; toYou = ex * u.share; toBrands = ex * (1 - u.share); u.storeCash = reserve; }
      else if (u.storeCash < 0) { call = -u.storeCash; u.storeCash = 0; }
      personal += toYou - call * u.share;
      G2.totals.brands += toBrands - call * (1 - u.share);
      G2.totals.sales += R.sales; G2.totals.sys += R.sys; G2.totals.lost += R.lost;
      P.sysPaid += R.sys;
      if (u.special) u.special.age = (u.special.age || 0) + 1;
      u.fx.forEach(f => { if (!f.skip) f.months--; delete f.skip; });
      u.fx = u.fx.filter(f => f.months > 0);
      const rec = { t, sales: R.sales, profit: R.profit, ebitda: R.ebitda, sys: R.sys, debt: debt + mcaPay, toYou, toBrands, call, rep: u.rep, lost: R.lost, food: R.foodPct, labor: R.laborPct, cust: R.sales / G2.brand.ticket,
        c: { food: R.costs['Food and beverage'] + R.costs['Dough program'], labor: R.costs['Crew wages'] + R.costs['Payroll taxes and burden'] + R.costs['General manager salary'], occ: R.costs['Rent and CAM'] + R.costs['Utilities'] } };
      u.hist.push(rec);
      out.units.push({ u: i, R, rec });
    });
    // personal side
    let note = 0; if (P.noteBal > 0) { note = Math.min(P.noteBal, P.notePmt); P.noteBal -= note; P.notePaid += note; }
    P.cash += personal - note; P.dist += personal;
    P.flows.push(personal - note + (P.flowAdj || 0)); P.flowAdj = 0;
    P.ownerHrs = P.rest ? ownerHrs * .5 : Math.min(95, ownerHrs); P.rest = 0;
    P.burnRun = P.ownerHrs > 70 ? P.burnRun + 1 : 0;
    if (deal.equityPath && t % 12 === 11) { P.equity = Math.min(5, P.equity + 1); G2.log.unshift({ t, k: 'good', s: `Completed owner-operator year ${Math.floor(t / 12) + 1}. You have earned ${P.equity}% of the brand.` }); }
    out.personal = personal; out.note = note; out.ownerHrs = P.ownerHrs;
    G2.last = out;
    G2.t++;
    if (P.cash < -25000) { G2.over = true; G2.bust = true; }
    if (G2.t >= 60) G2.over = true;
    if (!G2.over) G2.pending = rollEvent(G2);
    return out;
  }

  function irr(flows) {
    let lo = -.99, hi = 1;
    const npv = r => flows.reduce((a, f, i) => a + f / Math.pow(1 + r, i), 0);
    if (npv(lo) * npv(hi) > 0) return null;
    for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; (npv(lo) * npv(mid) <= 0) ? hi = mid : lo = mid; }
    return Math.pow(1 + (lo + hi) / 2, 12) - 1;
  }

  function results(G2) {
    const P = G2.player;
    let equityVal = 0, debt = P.noteBal;
    G2.units.forEach(u => {
      const last = u.hist.slice(-12), ann = last.reduce((a, h) => a + h.profit, 0) * (12 / Math.max(1, last.length));
      equityVal += Math.max(0, ann) * 2.42 * u.share + u.storeCash * u.share; debt += u.loanBal + (u.mca ? u.mca.bal : 0);
    });
    const flows = P.flows.slice(); flows[flows.length - 1] += equityVal - debt;
    let cum = 0, payback = null; P.flows.forEach((f, i) => { cum += f; if (payback === null && i > 0 && cum >= 0) payback = i; });
    const net = P.dist - P.notePaid - P.invested + equityVal - debt;
    const score = Math.round(net + G2.units.reduce((a, u) => a + u.rep * 4000, 0) + (P.equity * 10000));
    let bench = null;
    if (!G2.isBench) {
      const B2 = newCareer({ ...G2.opts, seed: G2.seed, brand: G2.brand, customMarkets: G2.customMarkets, name: 'bench' }); B2.isBench = true;
      while (!B2.over && B2.t < G2.t) { if (B2.pending) resolveEvent(B2, 0); runMonth(B2); }
      bench = results(B2).net; MN.use(G2.brand.id);
    }
    const ratio = bench && bench > 0 ? net / bench : null;
    const rank = G2.bust ? 'Closed for good' : net <= 0 ? 'Lessons Learned' : ratio === null ? (net > 250000 ? 'Local Legend' : 'Made It Back') : ratio >= 1.6 ? 'Restaurant Empire' : ratio >= 1.25 ? 'Franchise Royalty' : ratio >= 1.06 ? 'Local Legend' : ratio >= .9 ? 'Solid Owner-Operator' : 'Made It Back';
    return { equityVal, debt, irr: irr(flows), payback, net, score, rank, bench, ratio, dist: P.dist, invested: P.invested, notePaid: P.notePaid, equity: P.equity, months: G2.t };
  }

  /* Deterministic 12-month projection for Learn the Model */
  function projection(o) {
    const G2 = newCareer({ ...o, seed: 1 });
    const u = G2.units[0];
    if (o.set) Object.assign(u.set, o.set);
    const months = [];
    for (let t = 0; t < 12; t++) { const R = model(G2, u, t, null); months.push(R); }
    const sum = k => months.reduce((a, m) => a + m[k], 0);
    const costs = {}; months.forEach(m => Object.entries(m.costs).forEach(([k, v]) => costs[k] = (costs[k] || 0) + v));
    const c = G2.closing, deal = D.DEALS[o.deal];
    const sales = sum('sales'), ebitda = sum('ebitda'), sys = sum('sys'), dist = ebitda - sys;
    const fin = D.FINANCE[o.finance || 'cash'];
    const storeDebt = c.loanPmt * 12, you = (dist - storeDebt) * c.share, brands = (dist - storeDebt) * (1 - c.share);
    const note = c.notePmt * 12, cashFlow = you - note;
    return { sales, ebitda, sys, dist, you, brands, note, storeDebt, cashFlow, costs, closing: c, coc: cashFlow / c.cashAtClose, dscr: (note + storeDebt) ? (you + storeDebt * c.share) / (note + storeDebt) : null, months, deal, fin };
  }

  function money(v, d) { const s = v < 0 ? '-' : ''; v = Math.abs(v); return s + '$' + (d ? v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : Math.round(v).toLocaleString('en-US')); }

  G.FSIM = { specialInfo, lineOf, closing, newCareer, newUnit, openUnit, model, runMonth, rollEvent, resolveEvent, results, projection, irr, money, market, suggestHours: (G2, u) => suggestHoursFor(G2, market(u.market, G2), G2.brand, G2.t, u.opened), baseMonthly, inflation, EVENTS };
})(typeof window !== 'undefined' ? window : globalThis);
