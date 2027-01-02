/* Início, Agenda em linha do tempo e Clientes em cartões mostram os dados certos? */
const { mk, confere, fim, W } = require("./simulador.js");
(async () => {
  const m = await mk(); const c = await m.dev({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });
  const p = await c.newPage(); p.on("pageerror", (e) => confere("sem erro na página", false, e.message));
  await m.login(p); await p.waitForSelector("#view");
  const abre = async (h) => { await p.evaluate(async (h) => { document.querySelectorAll(".overlay").forEach((o) => o.remove()); App.go(h); await App.render(); }, h); await W(900); };
  const txt = () => p.locator("#view").innerText();
  await abre("#/clientes"); confere("clientes vazio não quebra", await p.locator(".clc").count() === 0 && (await txt()).length > 10);
  await abre("#/tarefas"); confere("dia sem nada não quebra", /Dia livre/.test(await txt()));
  await p.evaluate(() => App.post("/api/demo/load"));

  await abre("#/clientes"); const api = await p.evaluate(async () => { const a = (await App.get("/api/clients")).items; const s = (k) => App.brl(a.reduce((x, y) => x + y[k], 0)).replace(/,\d\d$/, ""); return { n: a.length, v: s("sales_cents"), o: s("open_cents") }; });
  const nb = (s) => s.replace(/\u00a0/g, " "), res = nb(await p.locator(".clc-s").innerText());
  confere("um cartão por cliente", await p.locator(".clc").count() === api.n);
  confere("somas do topo batem com os clientes", res.includes(nb(api.v)) && res.includes(nb(api.o)), res);
  const jo = await p.locator(".clc", { hasText: "João" }).innerText(); confere("cartão traz cultura e área", /Soja/.test(jo) && /850 ha/.test(jo), jo);
  await p.locator(".clc", { hasText: "João" }).click(); await W(900); confere("tocar abre o cliente", /João/.test(await txt()) && await p.locator(".clc").count() === 0);

  await abre("#/tarefas"); const horas = await p.locator(".lt-h").allInnerTexts();
  confere("visitas e tarefas do dia na mesma linha", horas.length === 3, horas.join());
  confere("em ordem de horário, sem hora no fim", horas.join() === "08:30,14:00,dia todo", horas.join());
  confere("mostra a hora de agora", await p.locator(".lt-now").count() === 1);
  await p.locator("[data-resched]").first().click(); await W(600); confere("Remarcar abre a visita atrasada", await p.locator(".overlay .modal").count() === 1);
  await p.evaluate(() => document.querySelectorAll(".overlay").forEach((o) => o.remove()));
  await abre("#/tarefas"); await p.locator(".lt-v").first().click(); await W(900); confere("tocar na visita abre a visita", /Maria/.test(await txt()) && await p.locator(".lt").count() === 0, (await txt()).slice(0, 80));
  await abre("#/agenda"); confere("agenda de visitas em linha do tempo", await p.locator(".lt-v").count() >= 4);

  await abre("#/"); const cor = () => p.evaluate(() => document.querySelector('meta[name="theme-color"]').content);
  const h = await cor(); await abre("#/cotacoes"); confere("cor do topo muda só no Início", h !== await cor(), h);

  // toda tela fora do menu à vista tem o botão de voltar, e ele volta
  const rotas = ["/clientes", "/produtos", "/painel", "/mais", "/agenda", "/calculadora", "/calculadoras", "/preco", "/margem", "/margem/custo", "/penhor", "/comissao", "/receitas", "/visita-tecnica", "/consultoria", "/solo", "/config", "/metas", "/entregas", "/documentos", "/adubo", "/idade-lavoura", "/aparencia"];
  const semVoltar = []; for (const r of rotas) { await abre("#/"); await abre("#" + r); if (await p.locator("#view .back:visible").count() !== 1) semVoltar.push(r); }
  confere("botão de voltar em todas as telas", !semVoltar.length, semVoltar.join());
  await abre("#/"); await abre("#/painel"); await p.locator("#view .back").first().click(); await W(900); confere("Voltar leva à tela anterior", await p.locator("#view .ag-home").count() === 1);
  await abre("#/cotacoes"); confere("aba do menu não ganha voltar", await p.locator("#view .back").count() === 0);

  // topo do Início no celular: cidade, tempo e dólar inteiros, sem um cobrir o outro
  const dia = (n) => new Date(Date.now() + n * 864e5).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const MOD = ["ecmwf_ifs", "ecmwf_ifs025", "gfs_seamless", "ukmo_seamless", "icon_seamless"], cinco = (k, v) => Object.fromEntries(MOD.map((m, i) => [k + "_" + m, v[i]]));
  let modo = "ok", pedidos = 0; const H = { "access-control-allow-origin": "*" };
  await c.route(/open-meteo/, (r) => { pedidos++; const time = [dia(0), dia(1)], varios = /models=/.test(r.request().url());
    if (modo === "fora" || (modo === "sem-modelos" && varios)) return r.fulfill({ status: 400, headers: H, json: { error: true } });
    if (!varios) return r.fulfill({ headers: H, json: { current: { temperature_2m: 27.6, wind_speed_10m: 9 }, daily: { time, precipitation_sum: [0, 4] } } });
    r.fulfill({ headers: H, json: { current: { ...cinco("temperature_2m", [32, 31, 39, 20, 32.3]), ...cinco("wind_speed_10m", [28, 27, 60, 5, 28.4]) },
      daily: { time, ...cinco("precipitation_sum", [[22, 118], [0, 119], [21.8, 300], [90, 0], [22.3, null]]) } } }); });
  const religa = () => p.evaluate(() => window.dispatchEvent(new Event("online"))); await religa(); await W(400);
  for (const w of [320, 375, 390, 430]) for (const d of ["normal", "compact", "mini"]) {
    await p.setViewportSize({ width: w, height: 844 }); await p.evaluate((d) => { localStorage.removeItem("cv_wx_v2"); App.setDensity(d); }, d); await abre("#/");
    const t = await p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), s = [...document.querySelectorAll(".v2-tele>span")].map((x) => x.getBoundingClientRect()); return { n: s.length, dolar: r(".v2-usq").bottom, topo: Math.min(...s.map((x) => x.top)), dir: Math.max(...s.map((x) => x.right)), base: Math.max(...s.map((x) => x.bottom)), abas: r(".h6-sw").top, larg: document.documentElement.scrollWidth }; });
    confere(`tempo e dólar sem sobrepor (${w}, ${d})`, t.n === 4 && t.dolar + 4 <= t.topo && t.dir <= w && t.base <= t.abas && t.larg <= w, t);
  }
  await p.evaluate(() => App.setDensity("compact")); await p.setViewportSize({ width: 390, height: 844 });

  // tempo: valor do meio entre as previsões, chuva no dia certo e nada velho passando por atual
  const tele = async () => { await abre("#/clientes"); await abre("#/"); return (await p.locator(".v2-tele").innerText()).replace(/\s+/g, " "); };
  const guarda = (min) => p.evaluate((min) => { const k = "cv_wx_v2", c = JSON.parse(localStorage.getItem(k)); c.t = Date.now() - min * 6e4; localStorage.setItem(k, JSON.stringify(c)); }, min);
  let t = await tele(); confere("mostra o valor do meio, com chuva de hoje e de amanhã", /32°/.test(t) && /Hoje 22 · amanhã 119 mm/i.test(t) && /28 km\/h/.test(t), t);
  let n = pedidos; await tele(); confere("dentro de 15 min não busca de novo", pedidos === n);
  await guarda(16); await tele(); confere("depois de 15 min busca de novo", pedidos > n);
  await p.evaluate(() => localStorage.removeItem("cv_wx_v2")); modo = "sem-modelos"; t = await tele(); confere("sem as cinco, usa a previsão padrão", /28°/.test(t) && /amanhã 4 mm/i.test(t), t);
  modo = "fora"; await guarda(240); t = await tele(); confere("sem resposta, não mostra tempo de horas atrás", !/°/.test(t) && /Morrinhos/i.test(t), t);
  modo = "ok"; await religa(); await W(600); confere("volta a internet, volta o tempo", /32°/.test(await p.locator(".v2-tele").innerText()));

  // computador: o Início mostra os quadros extras; no celular, não
  await abre("#/"); confere("celular sem os quadros do computador", await p.locator(".hx").count() === 0);
  await p.setViewportSize({ width: 1366, height: 860 }); await abre("#/");
  confere("computador mostra os quatro quadros", await p.locator(".hx:visible").count() === 4);
  for (const w of [1100, 1280, 1366, 1920]) {
    await p.setViewportSize({ width: w, height: 860 }); await W(300);
    const b = await p.evaluate(() => { const R = (x) => x.getBoundingClientRect(), ts = [...document.querySelectorAll(".v2-tele>span")].map(R), o = [...document.querySelectorAll(".v2-usq,.ag-home button,.ag-home a,#view .hx")].filter((x) => !x.closest(".v2-tele")).map(R).filter((r) => r.width);
      return { n: ts.length, bate: ts.some((t) => o.some((r) => t.left < r.right && t.right > r.left && t.top < r.bottom && t.bottom > r.top)) }; });
    confere(`tempo não cobre nada no computador (${w})`, b.n === 4 && !b.bate, b);
  }
  await p.setViewportSize({ width: 1366, height: 860 }); await W(300);
  confere("tabela traz as cotações abertas", await p.locator(".hx-q a.hx-t").count() === await p.evaluate(async () => Math.min(5, (await App.get("/api/quotes?status=rascunho,enviada,em_negociacao")).items.length)));
  confere("cabe na largura", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  confere("quadros visíveis sem rolar", await p.evaluate(() => Math.max(...[...document.querySelectorAll(".hx")].map((x) => x.getBoundingClientRect().bottom)) <= innerHeight));
  await p.locator(".hx-q a.hx-t").first().click(); await W(900); confere("linha da tabela abre a cotação", await p.locator("#view .back").count() === 1);
  await m.close(); fim();
})().catch((e) => { confere("telas", false, e.message); fim(); });
