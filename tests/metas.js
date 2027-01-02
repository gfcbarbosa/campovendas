/* Meta do ano e meta do mês: dá para criar as duas, e uma não aparece no lugar da outra? */
const { mk, confere, fim, W } = require("./simulador.js");
(async () => {
  const m = await mk(); const c = await m.dev({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });
  const p = await c.newPage(); p.on("pageerror", (e) => confere("sem erro na página", false, e.message));
  await m.login(p); await p.waitForSelector("#view");
  const abre = async (h) => { await p.evaluate(async (h) => { document.querySelectorAll(".overlay").forEach((o) => o.remove()); App.go(h); await App.render(); }, h); await W(900); };
  const txt = async (s) => (await p.locator(s).innerText()).replace(/\u00a0/g, " ");
  const metas = () => p.evaluate(async () => (await App.get("/api/goals")).items);
  const limpa = () => p.evaluate(async () => { for (const g of (await App.get("/api/goals")).items) await App.del("/api/goals/" + g.id); });
  const salva = async (v) => { await p.fill(".overlay [name=target]", v); await p.locator(".overlay button", { hasText: "Salvar" }).click(); await W(1100); };
  const foto = async (n) => { if (process.env.FOTOS) await p.screenshot({ path: `${process.env.FOTOS}/${n}.png` }); };
  const y = await p.evaluate(() => App.todayISO().slice(0, 4)), anual = (g) => g.start_date === `${y}-01-01` && g.end_date === `${y}-12-31`;

  // Início: só com a meta do mês, a aba Geral oferece a do ano
  await abre("#/"); await p.click('[data-gv="mes"]').catch(() => {}); await W(900);
  await p.click("#hm-setgoal"); await W(500); await salva("100.000,00");
  confere("meta do mês continua mensal", (await metas()).length === 1 && !anual((await metas())[0]), await metas());
  await p.click('[data-gv="geral"]'); await W(1000);
  confere("aba Geral não mostra a meta do mês", /Definir meta do ano/.test(await txt("#hm-hero")) && (await txt("#hm-hero")).includes("VENDIDO EM " + y), await txt("#hm-hero")); await foto("1-inicio-sem-meta");
  await abre("#/painel?p=ano"); confere("Painel do ano não usa a meta do mês", await p.locator("#goal").count() === 1);
  await abre("#/"); await p.click("#hm-setgoal"); await W(500); confere("janela pede a meta do ano", (await txt(".overlay")).includes(`vender em ${y}?`)); await foto("2-inicio-janela"); await salva("1.200.000,00");
  confere("salva de janeiro a dezembro", (await metas()).filter(anual).length === 1, await metas());
  confere("Início mostra a meta do ano", (await txt("#hm-hero")).includes("1.200.000,00"), await txt("#hm-hero")); await foto("3-inicio-com-meta");
  await p.click('[data-gv="mes"]'); await W(1000); confere("aba Mês mostra a do mês", (await txt("#hm-hero")).includes("meta R$ 100.000,00"), await txt("#hm-hero"));
  await abre("#/painel"); confere("Painel do mês usa a meta do mês", (await txt("#view .hero")).includes("meta de R$ 100.000,00"), await txt("#view .hero"));
  await abre("#/painel?p=ano"); confere("Painel do ano usa a meta do ano", (await txt("#view .hero")).includes("meta de R$ 1.200.000,00"), await txt("#view .hero")); await foto("4-painel-ano");

  // só a do ano: o Painel do mês oferece a do mês
  await limpa(); await abre("#/metas"); await p.click("#new"); await W(500);
  confere("Metas começa pela do ano", await p.inputValue(".overlay [name=start_date]") === `${y}-01-01` && await p.inputValue(".overlay [name=end_date]") === `${y}-12-31`); await foto("5-metas-nova");
  await p.click('.overlay [data-k="mes"]'); confere("trocar para mês muda as datas", await p.inputValue(".overlay [name=end_date]") === await p.evaluate(() => { const t = App.todayISO(); return new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7), 0)).toISOString().slice(0, 10); }));
  await p.click('.overlay [data-k="ano"]'); await salva("900.000,00"); confere("Metas salva a do ano", (await metas()).length === 1 && anual((await metas())[0]), await metas());
  await abre("#/painel"); confere("Painel do mês não usa a meta do ano", await p.locator("#goal").count() === 1);

  // computador
  await p.setViewportSize({ width: 1366, height: 860 }); await abre("#/"); await p.click('[data-gv="geral"]'); await W(1000);
  confere("computador mostra a meta do ano", (await txt("#hm-hero")).includes("900.000,00")); await foto("6-computador");
  confere("cabe na largura", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await m.close(); fim();
})().catch((e) => { confere("metas", false, e.message); fim(); });
