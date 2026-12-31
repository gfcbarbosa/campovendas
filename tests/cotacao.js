/* Cotação: editor com produtos recolhidos, detalhe, prévia da proposta, imagem e PDF. */
const { mk, confere, fim, W } = require("./simulador.js");
(async () => {
  const m = await mk(); const c = await m.dev({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });
  const p = await c.newPage(); p.on("pageerror", (e) => confere("sem erro na página", false, e.message));
  await m.login(p); await p.waitForSelector("#view"); const foto = async (n) => process.env.FOTOS && p.screenshot({ path: `${process.env.FOTOS}/${n}.png` });
  const abre = async (h) => { await p.evaluate(async (h) => { document.querySelectorAll(".overlay").forEach((o) => o.remove()); App.go(h); await App.render(); }, h); await W(700); };
  const txt = async (s) => (await p.locator(s).first().innerText()).replace(/\u00a0/g, " ");
  const cli = await p.evaluate(async () => (await App.post("/api/clients", { name: "Cliente Fictício", phone: "(64) 90000-0001" })).id);

  // cotação nova pela tela
  await abre("#/cotacoes/nova?client=" + cli);
  const linha = (i) => p.locator(`.srow[data-i="${i}"]`);
  const preenche = async (i, n, q, u, pr, d) => { const r = linha(i); await r.locator(".pname").fill(n); await r.locator(".pq").fill(q); await r.locator(".pu").fill(u); await r.locator(".pp").fill(pr); await r.locator(".pd").fill(d); };
  await linha(0).locator(".pname").fill("Herbicida A"); await p.click("#add");
  confere("produto incompleto continua aberto ao adicionar outro", await p.locator(".srow").count() === 2 && !/fold/.test(await linha(0).getAttribute("class"))); await linha(1).locator("[data-rm]").click();
  await preenche(0, "Herbicida A", "100", "L", "50,00", "10"); await p.click("#add");
  confere("um toque só: já abre o próximo produto, com a busca pronta e visível", await p.evaluate(() => { const e = document.activeElement, b = e.getBoundingClientRect(); return e.className === "pname" && e.closest(".srow").dataset.i === "1" && b.top > 50 && b.bottom < innerHeight - 180; }));
  confere("adicionar recolhe o produto pronto", /fold/.test(await linha(0).getAttribute("class")) && !/fold/.test(await linha(1).getAttribute("class")));
  confere("linha recolhida mostra conta e total", /100 L[\s\S]*R\$ 45,00/.test(await txt('.srow[data-i="0"] .sr-sum')) && /4\.500,00/.test(await txt('.srow[data-i="0"] .sr-sum')), await txt('.srow[data-i="0"] .sr-sum'));
  await linha(1).locator(".pname").fill("Adubo B"); await p.evaluate(() => { const e = document.querySelector('.srow[data-i="1"]'); e.classList.add("fold"); });
  await p.click("#save"); await W(300); confere("salvar com erro reabre o produto", !/fold/.test(await linha(1).getAttribute("class")) && /nova/.test((await p.evaluate(() => App.current))));
  await preenche(1, "Adubo B", "2", "t", "3000,00", "0"); await linha(1).locator(".pnote").fill("Entrega em big bag");
  await linha(0).locator(".sr-sum").click(); confere("abrir um produto recolhe o outro que está pronto", /fold/.test(await linha(1).getAttribute("class")) && !/fold/.test(await linha(0).getAttribute("class"))); await foto("editor");
  await p.click("#save"); await W(1200);
  const id = Number((/cotacoes\/(\d+)$/.exec((await p.evaluate(() => App.current))) || [])[1]); confere("salva e abre a cotação", id > 0, (await p.evaluate(() => App.current)));
  const q = await p.evaluate((id) => App.get("/api/quotes/" + id), id);
  confere("valores salvos certos", q.total_cents === 1050000 && q.items[1].notes === "Entrega em big bag" && q.items[0].discount_input == 10, [q.total_cents, q.items[1].notes]);
  const det = await txt("#view"); confere("detalhe mostra total, itens e formação do preço", /10\.500,00/.test(det) && /Herbicida A/.test(det) && /Formação do preço/.test(det) && /− R\$ 500,00/.test(det), det.slice(0, 300)); await foto("detalhe");
  await p.click("text=Editar"); await W(900); confere("editar abre com tudo recolhido", await p.locator(".srow.fold").count() === 2);
  await p.click("#save"); await W(1000); confere("salvar sem mexer não muda o total", (await p.evaluate((id) => App.get("/api/quotes/" + id), id)).total_cents === 1050000);

  // busca de produto cadastrado
  await p.evaluate(async () => { await App.post("/api/products", { name: "Fungicida Épico", unit: "L", ref_price: "142,00", category: "Fungicidas" }); await App.post("/api/products", { name: "Semente X", unit: "sc", ref_price: "420,00", category: "Sementes" }); });
  await abre("#/cotacoes/nova?client=" + cli); await linha(0).locator(".pname").click(); await W(200); confere("tocar no produto não abre lista nenhuma", !await linha(0).locator(".sr-sug").isVisible());
  await linha(0).locator(".pname").pressSequentially("Nome livre da cotação"); confere("nome livre não mostra sugestão", !await linha(0).locator(".sr-sug").isVisible() && await linha(0).locator(".pnote").isVisible()); await linha(0).locator(".pname").fill("");
  await linha(0).locator(".pname").pressSequentially("epico"); confere("busca sem acento filtra", await linha(0).locator(".sr-sug button").count() === 1); await foto("busca");
  await linha(0).locator(".sr-sug button").click(); await W(300);
  confere("escolher preenche preço, unidade e vai para a quantidade", await linha(0).locator(".pp").inputValue() === "142,00" && await linha(0).locator(".pu").inputValue() === "L" && await p.evaluate(() => document.activeElement.className === "pq" && !document.querySelector(".sr-sug:not([hidden])")));
  await p.click("#add"); await linha(1).locator(".pname").pressSequentially("sem"); await p.keyboard.press("ArrowDown"); await p.keyboard.press("Enter"); await W(300); confere("teclado também escolhe, sem salvar a cotação", await linha(1).locator(".pp").inputValue() === "420,00" && /nova/.test(await p.evaluate(() => App.current)));

  // custo por hectare: escolha de cada cotação
  const nova = async (ha) => {
    await abre("#/cotacoes/nova?client=" + cli); confere("custo por hectare está na tela e começa desligado", await p.locator(".v2-ha-op").isVisible() && await txt(".v2-ha-op .on") === "Não mostrar");
    await preenche(0, "Herbicida A", "100", "L", "50,00", "0");
    if (ha) { await p.click(`[data-ha="${ha}"]`); confere("total por hectare só aparece quando escolhido", await p.locator(".v2-ha-sum").isVisible() === (ha === 1)); await p.locator(".v2-ha-area").fill("320"); await linha(0).locator(".ph").fill("2"); confere("dose × área calcula a quantidade", await linha(0).locator(".pq").inputValue() === "640"); await p.click("#add"); await linha(1).locator("[data-rm]").click(); confere("linha recolhida mostra o custo por hectare", /100,00\/ha/.test(await txt(".sr-sum"))); await p.evaluate(() => document.querySelector(".v2-ha-on").scrollIntoView({ block: "center" })); await foto("hectare"); }
    await p.click("#save"); await W(1000); const k = Number((await p.evaluate(() => App.current)).split("/")[2]); return { k, q: await p.evaluate((k) => App.get("/api/quotes/" + k), k) };
  };
  const com = await nova(1), so = await nova(2), sem = await nova(0); confere("cada cotação guarda a sua escolha", com.q.per_ha === 1 && so.q.per_ha === 2 && !sem.q.per_ha && com.q.total_cents === 3200000 && sem.q.total_cents === 500000);
  await abre(`#/cotacoes/${com.k}/editar`); confere("ao editar, continua ligado", await txt(".v2-ha-op .on") === "Produto e total");
  const pr = await p.evaluate(async (ks) => { const o = []; for (const k of ks) { const d = App.v2Data(App.v2QuoteSpec(await App.get("/api/quotes/" + k), {}), null); o.push([d.perHa, d.items[0].cha, d.sha]); } return o; }, [com.k, so.k, sem.k]);
  confere("proposta: produto e total, só produto, ou nada", pr[0][0] && /100,00/.test(pr[0][1]) && /100,00\/ha/.test(pr[0][2]) && pr[1][0] && /100,00/.test(pr[1][1]) && !pr[1][2] && !pr[2][0] && !pr[2][2], pr);
  await p.click('[data-ha="0"]'); await p.click("#save"); await W(1000);
  // volume, preço unitário e total sempre à vista: na tela e nos dois documentos, com qualquer custo por hectare
  const vis = await p.evaluate(async (k) => {
    const o = [], F = CanvasRenderingContext2D.prototype.fillText, D = PDFLib.PDFPage.prototype.drawText, q = App.v2QuoteSpec;
    for (const ha of [0, 1, 2]) { const a = [], b = []; const g = await App.get("/api/quotes/" + k); await App.put("/api/quotes/" + k, { ...g, pricing: "gfb", per_ha: ha, items: g.items.map((x) => ({ ...x, final_price: x.cash_price || undefined })) });
      CanvasRenderingContext2D.prototype.fillText = function (t, ...z) { a.push(t); return F.call(this, t, ...z); }; PDFLib.PDFPage.prototype.drawText = function (t, ...z) { b.push(t); return D.call(this, t, ...z); };
      await App.docImageBlob("quote", k, { mode: "total" }); await Docs.quotePdf(k, { mode: "total" }); CanvasRenderingContext2D.prototype.fillText = F; PDFLib.PDFPage.prototype.drawText = D;
      for (const l of [a, b]) { const s = l.join("|").replace(/\u00a0/g, " "); o.push(["640|", "R$ 50,00", "R$ 32.000,00", "Quantidade", "Preço unit.", "Total"].every((w) => s.includes(w)) && s.includes("Custo/ha") === !!ha); } }
    return o; }, so.k);
  confere("imagem e PDF: volume, preço unitário e total nas três opções", vis.length === 6 && vis.every(Boolean), vis);
  await abre(`#/cotacoes/${so.k}/editar`); await linha(0).locator(".sr-sum").click(); await linha(0).locator(".pp").fill("60,00"); await linha(0).locator(".pd").fill("10");
  confere("preenchendo: preço unitário final e total mudam na hora e ficam à vista", /54,00/.test(await txt(".sr-res .lunit")) && /34\.560,00/.test(await txt(".sr-res .ltot")) && await p.evaluate(() => { const h = document.querySelector(".srow .pdt"); scrollTo(0, h.getBoundingClientRect().top + scrollY - 190); const r = document.querySelector(".sr-res").getBoundingClientRect(), e = document.elementFromPoint(r.left + 60, r.top + 25); return r.top >= 40 && !!e.closest(".sr-res"); }));
  confere("dá para desligar depois", !(await p.evaluate((k) => App.get("/api/quotes/" + k), com.k)).per_ha);

  // prévia e envio
  await abre("#/cotacoes/" + id); await p.click("text=Imagem ou PDF"); const pv = () => p.evaluate(() => document.querySelector(".ps-prev img").src);
  await p.waitForFunction(() => document.querySelector(".ps-prev img").naturalWidth >= 1080); const a = await pv();
  await p.selectOption(".ps-opt [name=mode]", "total"); await p.waitForFunction((a) => { const i = document.querySelector(".ps-prev img"); return i.src !== a && i.naturalWidth >= 1080; }, a); confere("prévia muda com a opção", true);
  await p.evaluate(() => { App.shareFile = async (f) => { window.__f = [f.name, f.type, f.size]; return true; }; App.save = async (n, d) => { window.__p = [n, d.length]; return true; }; });
  await p.getByRole("button", { name: "Enviar imagem" }).click(); await W(900);
  confere("envia a imagem e marca como enviada", /^Proposta_.*\.png$/.test((await p.evaluate(() => window.__f))[0]) && (await p.evaluate((id) => App.get("/api/quotes/" + id), id)).status === "enviada");
  await p.click("text=Imagem ou PDF"); await W(600); await p.getByRole("button", { name: "Baixar PDF" }).click(); await p.waitForFunction(() => window.__p); confere("baixa o PDF", /^Proposta_.*\.pdf$/.test((await p.evaluate(() => window.__p))[0]));

  // imagem e PDF em casos variados: páginas, datas por item, sem quantidade, por hectare, barter, caracteres fora do padrão
  const r = await p.evaluate(async (cli) => {
    const t = App.todayISO(), out = {}, it = (n, x = {}) => ({ product_name: n, unit: "L", quantity: "10", table_price: "50,00", discount_input: "0", category: "Herbicidas", ...x });
    const mk = async (items, x = {}) => (await App.post("/api/quotes", { pricing: "gfb", client_id: cli, issue_date: t, pay_date: App.addDays(t, 120), rate_pct: "1,5", cash_limit_days: "30", bag_crop: "soja", bag_price: "128,00", proposal_mode: "total", freight_cents: 0, other_cents: 0, items, ...x })).id;
    const gera = async (k, id, o = {}) => { const pdf = await Docs.quotePdf(id, o), im = await createImageBitmap((await App.docImageBlob("quote", id, o)).blob); out[k] = { pg: (await PDFLib.PDFDocument.load(pdf.data)).getPageCount(), w: im.width, h: im.height }; };
    await gera("um", await mk([it("Produto ≥ 1 🌱 com nome bem comprido para quebrar em mais de uma linha na tabela", { notes: "Observação do produto" })]));
    await gera("sessenta", await mk(Array.from({ length: 60 }, (_, i) => it("Produto " + i))), { seg: true, cat: true });
    // observação do produto sai inteira, mesmo longa e em cotação grande
    const ob = Array.from({ length: 42 }, (_, i) => "obs" + i).join(" "), F = CanvasRenderingContext2D.prototype.fillText, D = PDFLib.PDFPage.prototype.drawText; out.obs = [];
    for (const n of [1, 26]) { const id = await mk(Array.from({ length: n }, (_, i) => it("Produto " + i, { notes: i ? "" : ob }))); let a = [], b = [];
      CanvasRenderingContext2D.prototype.fillText = function (t, ...z) { a.push(t); return F.call(this, t, ...z); }; PDFLib.PDFPage.prototype.drawText = function (t, ...z) { b.push(t); return D.call(this, t, ...z); };
      await gera("obs" + n, id); CanvasRenderingContext2D.prototype.fillText = F; PDFLib.PDFPage.prototype.drawText = D; out.obs.push(a.join(" ").includes(ob), b.join(" ").includes(ob)); }
    out.cabe = []; for (const n of [12, 24, 30]) { const id = await mk(Array.from({ length: n }, (_, i) => it("Produto " + i))); await gera("n" + n, id); out.cabe.push(out["n" + n].pg, +(out["n" + n].h / out["n" + n].w).toFixed(2)); }
    const dt = await mk([it("A"), it("B", { pay_date: App.addDays(t, 60) })]); await gera("datas", dt);
    out.pg = App.v2Data(App.v2QuoteSpec(await App.get("/api/quotes/" + dt), {}), null).items.map((x) => x.pg);
    await gera("semQtd", await mk([it("A", { quantity: "" })], { proposal_mode: "unitario" }));
    await gera("hectare", await mk([it("A", { dose: "2" })], { per_ha: true, area_ha: "5" }));
    await gera("notas", await mk([it("A")], { notes: Array.from({ length: 90 }, (_, i) => "Linha " + i).join("\n") }), { logo: "none", tema: "claro" });
    const b = await mk([it("A")]); await App.put(`/api/quotes/${b}/agro`, { barter: { ativo: true, bruto: 128, preco: "128,00", cultura: "soja" } }); await gera("barter", b, { barter: true, mode: "total" });
    return out;
  }, cli);
  confere("todos os casos geram imagem e PDF", ["um", "sessenta", "datas", "semQtd", "hectare", "notas", "barter"].every((k) => r[k].w >= 1080 && r[k].w <= 1600 && r[k].pg >= 1), r);
  confere("até 30 produtos: PDF em uma página e imagem sem virar tira", r.cabe.every((v, i) => (i % 2 ? v <= 1.8 : v === 1)), r.cabe);
  confere("lista longa e observação longa passam de página", r.sessenta.pg > 1 && r.notas.pg > 1 && r.um.pg === 1, r);
  confere("observação do produto sai inteira na imagem e no PDF", r.obs.length === 4 && r.obs.every(Boolean), r.obs);
  confere("data de cada produto aparece para o cliente", r.pg.length === 2 && r.pg.every((x) => /^Pagamento em \d\d\/\d\d\/\d{4}$/.test(x)), r.pg);

  // computador
  await p.setViewportSize({ width: 1366, height: 860 }); await abre("#/cotacoes/" + id);
  confere("computador: ações na coluna da direita", await p.locator(".qd-r #main-acts").count() === 1 && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await abre(`#/cotacoes/${id}`); await p.setViewportSize({ width: 390, height: 844 }); await W(300); confere("celular: ações acima dos itens e sem sobra na largura", await p.locator(".qd-l #main-acts").count() === 1 && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await m.close(); fim();
})().catch((e) => { confere("cotacao", false, e.message); fim(); });
