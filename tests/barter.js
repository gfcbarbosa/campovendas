/* O barter bate com a planilha, usa a taxa nova e não muda sozinho depois de salvo? */
const { mk, confere, fim, W } = require("./simulador.js");
(async () => {
  const m = await mk(); const c = await m.dev({ serviceWorkers: "block", viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const p = await c.newPage(); p.on("pageerror", (e) => confere("sem erro na página", false, e.message));
  await m.login(p); await p.waitForSelector("#view");
  const abre = async (h) => { await p.evaluate(async (h) => { document.querySelectorAll(".overlay").forEach((o) => o.remove()); App.go(h); await App.render(); }, h); await W(900); };
  const nb = (s) => s.replace(/\u00a0/g, " "), t = async (s) => nb(await p.locator(s).innerText());
  // pedido fictício com o mesmo total, área e preço de um fechamento da planilha
  const mkq = (total, pay) => p.evaluate(async ([total, pay]) => {
    const cl = await App.post("/api/clients", { name: "Produtor Teste " + Math.random().toString(36).slice(2, 6) });
    const cats = [["Sementes", 212800], ["Fertilizantes", 908345.0], ["Herbicidas", 9900], ["Fungicidas", 244608], ["Inseticidas", 146620], ["Nutrição foliar", 132280]];
    const soma = cats.reduce((a, x) => a + x[1], 0); cats[1][1] += total - soma;
    const r = await App.post("/api/quotes", { pricing: "gfb", client_id: cl.id, area_ha: "500", issue_date: window.Backend.todayIso(), pay_date: pay, rate_pct: "0", items: cats.map(([k, v]) => ({ product_name: k + " teste", category: k, unit: "un", quantity: "1", unit_price_cents: Math.round(v * 100) })) });
    return { id: r.id, cl: cl.id, q: await App.get("/api/quotes/" + r.id) };
  }, [total, pay]);
  const calc = (id) => p.evaluate(async (id) => { const q = await App.get("/api/quotes/" + id), { b, r } = App.calcBarter(q); return { b, sacas: r.sacas, d: r.totalDesc, liq: r.liquido, cpr: App.cprText(q), foot: (App.barterQuote(q) || {}).__foot, total: q.total_cents }; }, id);
  const poe = (id, b) => p.evaluate(([id, b]) => App.put(`/api/quotes/${id}/agro`, { barter: b }), [id, b]);
  const perto = (a, b, e = 0.01) => Math.abs(a - b) < e;

  // 1. contas da planilha: taxas dela (1,20 + 0,10 + 0,20) num barter antigo
  const A = await mkq(1654553, "2027-04-30");
  confere("total do pedido de teste", A.q.total_cents === 165455300, A.q.total_cents);
  await p.evaluate(() => App.put("/api/settings", { agro_aliquotas: JSON.stringify({ pf_nota: { inss: "1,20", rat: "0,10", senar: "0,20" } }) })); await p.evaluate(async () => { App.state.settings = await App.get("/api/settings").catch(() => null) || window.Backend.settings(); });
  await poe(A.id, { ativo: true, precoSoja: "116", tipo: "pf", recolhimento: "nota", entregaData: "2027-04-30" });
  let r = await calc(A.id); confere("nota: 14.480,60 sacas, líquido 114,26", perto(r.sacas, 14480.5969) && perto(r.liq, 114.26, 1e-6), r);
  await poe(A.id, { ativo: true, precoSoja: "116", tipo: "pf", recolhimento: "folha", entregaData: "2027-04-30" });
  r = await calc(A.id); confere("folha: 14.291,97 sacas, líquido 115,768", perto(r.sacas, 14291.9719) && perto(r.liq, 115.768, 1e-6), r);
  confere("na folha o texto só fala em Senar", !/Funrural/.test(r.cpr + r.foot) && /Senar/.test(r.foot), r.foot);
  // barter antigo não muda sozinho; avisa e atualiza quando pede
  await poe(A.id, { ativo: true, precoSoja: "116", tipo: "pf", recolhimento: "nota", entregaData: "2027-04-30" });
  await abre(`#/cotacoes/${A.id}/barter`); confere("avisa a taxa antiga", /1,50%[\s\S]*1,76%/.test(await t("#bttaxa")), await t("#bttaxa"));
  await p.click("#btatual"); await W(1200); r = await calc(A.id); confere("Atualizar passa para 1,76%", perto(r.d, 0.0176, 1e-9) && await p.locator("#btatual").count() === 0, r.d);

  // 2. barter novo: sempre a taxa de 01/03/2027
  await p.evaluate(async () => { App.state.settings = await App.put("/api/settings", { agro_aliquotas: "" }); });
  const N1 = await mkq(1654553, "2027-04-30"); await poe(N1.id, { regra: 2, ativo: true });
  await abre(`#/cotacoes/${N1.id}/barter`); await p.fill('[data-p="precoSoja"]', "116"); await W(1200);
  r = await calc(N1.id); confere("barter novo: 1,76% e trava", perto(r.d, 0.0176, 1e-9) && !!r.b.taxa, r);
  const fe = await t("#btfech"), ha = await t("#btha");
  confere("folha e nota lado a lado", fe.includes("14.291,97") && fe.includes("28,58") && fe.includes("R$ 3.309,11") && /Folha/i.test(fe) && /Nota/i.test(fe), fe);
  confere("custo por hectare por categoria (folha da planilha)", /Semente\s+3,68/.test(ha) && /Herbicida\s+0,17/.test(ha) && /Total\s+28,58/.test(ha), ha);
  confere("sem aviso quando está tudo certo", (await t("#bttaxa")).trim() === "");
  if (process.env.FOTO) { await p.locator("#bttaxa").scrollIntoViewIfNeeded(); await p.screenshot({ path: process.env.FOTO + "/celular.png", fullPage: true }); }
  confere("proposta mostra a saca bruta e a com desconto", await p.evaluate(async (id) => { const q = App.barterQuote(await App.get("/api/quotes/" + id)); const v = q.__info.map((x) => x[2].replace(/\u00a0/g, " ")); return v.includes("R$ 116,00") && v.includes("R$ 113,96"); }, N1.id));
  if (process.env.FOTO) { const dl = p.waitForEvent("download", { timeout: 20000 }).catch(() => null); await p.evaluate((id) => App.pdf(null, "quote", id, { mode: "total", barter: true }), N1.id); const x = await dl; if (x) await x.saveAs(process.env.FOTO + "/p.pdf"); await W(500); await p.evaluate((id) => App.docImage("quote", id, { mode: "total", barter: true }), N1.id); await W(3500); const im = p.locator(".overlay img, .overlay canvas").first(); if (await im.count()) { const src = await im.evaluate(async (e) => { const b = await (await fetch(e.src || e.toDataURL())).arrayBuffer(); let s = ""; new Uint8Array(b).forEach((c) => (s += String.fromCharCode(c))); return btoa(s); }); require("fs").writeFileSync(process.env.FOTO + "/p.png", Buffer.from(src, "base64")); } await abre(`#/cotacoes/${N1.id}/barter`); }
  confere("cabe na largura do celular", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.fill('[data-p="entregaData"]', "2027-02-20"); await W(1200); r = await calc(N1.id);
  confere("mudar a entrega não muda a taxa", perto(r.d, 0.0176, 1e-9), r.d); confere("avisa que os preços são de outra data", /30\/04\/2027/.test(await t("#bttaxa")));
  // mudar a tabela não mexe no que já foi salvo
  await p.evaluate(async () => { App.state.settings = await App.put("/api/settings", { agro_aliquotas_2027: JSON.stringify({ pf_nota: { inss: "3", rat: "0", senar: "0" } }) }); });
  confere("tabela nova não muda barter salvo", perto((await calc(N1.id)).d, 0.0176, 1e-9));
  await p.evaluate(async () => { App.state.settings = await App.put("/api/settings", { agro_aliquotas_2027: "" }); });
  await abre(`#/cotacoes/${N1.id}/barter`); await p.click('[data-bset="tipo:pj"]'); await W(1200); confere("pessoa jurídica na nota: 2,41%", perto((await calc(N1.id)).d, 0.0241, 1e-9)); await p.click('[data-bset="tipo:pf"]'); await W(1200);
  // 3. folha fica no cadastro do cliente
  await abre(`#/cotacoes/${N1.id}/barter`); await p.click('[data-bset="recolhimento:folha"]'); await W(1500);
  const cl = await p.evaluate((id) => window.Backend.get("clients", id), N1.cl); confere("cliente lembra Funrural na folha", cl.produtor_funrural === "folha" && cl.produtor_tipo === "pf", cl);
  confere("folha: só Senar", perto((await calc(N1.id)).d, 0.002, 1e-9));
  await p.fill('[data-p="precoSoja"]', ""); await p.fill('[data-p="precoMilho"]', "54"); await W(1200); r = await calc(N1.id); confere("milho também sai com desconto", perto(r.liq, 54 * 0.998, 1e-9) && /Milho/.test(r.cpr), r);
  await m.close(); fim();
})().catch((e) => { confere("barter", false, e.message); fim(); });
