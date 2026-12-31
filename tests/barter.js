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
  confere("na nota não aparece folha", fe.includes("14.518,92") && fe.includes("29,04") && fe.includes("R$ 3.309,11") && !/folha/i.test(fe + ha), fe);
  confere("tabela de taxas só do escolhido", await p.locator("#btaliq tr[data-reg]:visible").count() === 1);
  await p.click('[data-bset="recolhimento:folha"]'); await W(1200); const ff = await t("#btfech"), hf = await t("#btha"), tudo = (await t("#view")).replace(/Na nota|Funrural na nota/g, "");
  confere("na folha não aparece nota", ff.includes("14.291,97") && ff.includes("28,58") && ff.includes("R$ 115,77") && !/\bnota\b/i.test(tudo), (tudo.match(/.{30}\bnota\b.{20}/i) || [ff])[0]);
  confere("custo por hectare por categoria (folha da planilha)", /Semente\s+3,68/.test(hf) && /Herbicida\s+0,17/.test(hf) && /Total\s+28,58/.test(hf), hf); await p.click('[data-bset="recolhimento:nota"]'); await W(1200);
  confere("sem aviso quando está tudo certo", (await t("#bttaxa")).trim() === "");
  if (process.env.FOTO) { await p.locator("#bttaxa").scrollIntoViewIfNeeded(); await p.screenshot({ path: process.env.FOTO + "/celular.png", fullPage: true }); }
  confere("proposta mostra a saca bruta e a com desconto", await p.evaluate(async (id) => { const q = App.barterQuote(await App.get("/api/quotes/" + id)); const v = q.__info.map((x) => x[2].replace(/\u00a0/g, " ")); return v.includes("R$ 116,00") && v.includes("R$ 113,96"); }, N1.id));
  // o cliente vê só o fechamento; a tabela por hectare só vai quando escolhida
  const ve = (o) => p.evaluate(async ([id, o]) => { const F = CanvasRenderingContext2D.prototype.fillText, D = PDFLib.PDFPage.prototype.drawText, a = [], b = [];
    CanvasRenderingContext2D.prototype.fillText = function (t, ...z) { a.push(t); return F.call(this, t, ...z); }; PDFLib.PDFPage.prototype.drawText = function (t, ...z) { b.push(t); return D.call(this, t, ...z); };
    await App.docImageBlob("quote", id, o); await Docs.quotePdf(id, o); CanvasRenderingContext2D.prototype.fillText = F; PDFLib.PDFPage.prototype.drawText = D; return [a, b].map((x) => x.join("|").replace(/\u00a0/g, " ")); }, [N1.id, { mode: "total", barter: true, seg: true, cat: true, ...o }]);
  const porItem = /1\.867,35|7\.970,85|86,87|212\.800|3,73/, sem = await ve({}), com = await ve({ haSeg: true });
  confere("imagem e PDF: só o fechamento", sem.every((x) => x.includes("14.519 sc") && x.includes("29,04 sc/ha") && x.includes("1.654.553,00") && x.includes("Sementes teste") && !porItem.test(x)), sem);
  confere("tabela por hectare só quando escolhida", com.every((x) => /Custo por hectare/.test(x) && x.includes("3,73 sc/ha")) && sem.every((x) => !/Custo por hectare/.test(x)), com);
  const zap = nb(await p.evaluate(async (id) => App.quoteActions.text(await App.get("/api/quotes/" + id)), N1.id));
  confere("WhatsApp do barter sem preço por produto", zap.includes("14.519 sacas") && zap.includes("R$ 113,96") && !porItem.test(zap), zap);
  // produtos sempre por categoria, em ordem, com os defensivos separados, mesmo com itens fora de ordem
  const gr = await p.evaluate(async (id) => { const q = await App.get("/api/quotes/" + id); q.items.reverse(); const F = CanvasRenderingContext2D.prototype.fillText, a = []; CanvasRenderingContext2D.prototype.fillText = function (t, ...z) { a.push(t); return F.call(this, t, ...z); }; await App.docImageBlob("quote", id, { mode: "total", barter: true }); CanvasRenderingContext2D.prototype.fillText = F;
    const spec = App.v2QuoteSpec(q, { barter: true, mode: "total" }); return { img: a, ord: App.v2Data(spec, null).catGroups.map((g) => g.name).join(), zap: App.barterText(q) }; }, N1.id);
  confere("produtos por categoria, na ordem", gr.ord === "Sementes,Fertilizantes,Herbicidas,Fungicidas,Inseticidas,Foliares e biológicos" && gr.ord.split(",").every((n) => gr.img.includes(n)), gr);
  confere("WhatsApp por categoria", /\*Sementes\*\n• Sementes teste — 1 un\n\n\*Fertilizantes\*[\s\S]*\*Herbicidas\*\n• Herbicidas teste — 1 un\n\n\*Fungicidas\*[\s\S]*\*Inseticidas\*[\s\S]*\*Foliares e biológicos\*/.test(gr.zap), gr.zap);
  // proposta longa: uma página, sem perder nenhum produto
  const longa = await p.evaluate(async (cl) => { const K = ["Sementes", "Fertilizantes", "Herbicidas", "Fungicidas", "Inseticidas", "Nutrição foliar"], out = {};
    for (const [n, nome] of [[45, "Produto"], [30, "Produto de nome comprido 480 SC embalagem 20 L"], [130, "Produto"]]) {
      const items = Array.from({ length: n }, (_, i) => ({ product_name: `${nome} n${i + 1}.`, category: K[Math.floor(i * 6 / n)], unit: "L", quantity: "1250", unit_price_cents: 100000 }));
      const r = await App.post("/api/quotes", { pricing: "gfb", client_id: cl, area_ha: "500", issue_date: window.Backend.todayIso(), pay_date: "2028-04-30", rate_pct: "0", items }); await App.put(`/api/quotes/${r.id}/agro`, { barter: { regra: 2, ativo: true, precoSoja: "116", tipo: "pf", recolhimento: "nota", entregaData: "2028-04-30" } });
      const F = CanvasRenderingContext2D.prototype.fillText, D = PDFLib.PDFPage.prototype.drawText, x = [], y = [], o = { mode: "total", barter: true, haSeg: true };
      CanvasRenderingContext2D.prototype.fillText = function (t, ...z) { x.push(t); return F.call(this, t, ...z); }; PDFLib.PDFPage.prototype.drawText = function (t, z) { y.push([t, z.x, z.y]); return D.call(this, t, z); };
      await App.docImageBlob("quote", r.id, o); const pdf = await Docs.quotePdf(r.id, o); CanvasRenderingContext2D.prototype.fillText = F; PDFLib.PDFPage.prototype.drawText = D;
      const tem = (l) => items.every((_, i) => (" " + l.join(" ")).includes(` n${i + 1}.`)) && ["Valor do pedido", "Resumo para CPR", "Custo por hectare, em sacas"].every((k) => l.includes(k));
      out[n] = { pg: (await PDFLib.PDFDocument.load(pdf.data)).getPageCount(), img: tem(x), pdf: tem(y.map((e) => e[0])), dentro: y.every((e) => e[2] > 10 && e[1] > 20) };
    } return out; }, N1.cl);
  confere("45 produtos, e 30 de nome comprido, em uma página", longa[45].pg === 1 && longa[30].pg === 1, longa);
  confere("nenhum produto some na proposta longa", Object.values(longa).every((v) => v.img && v.pdf && v.dentro), longa);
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
