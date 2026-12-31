/* Arrastar uma cotação na lista abre as janelas certas e nunca envia nem vende sozinho? */
const { mk, confere, fim, W } = require("./simulador.js");
(async () => {
  const m = await mk(); const c = await m.dev({ serviceWorkers: "block", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await c.newPage(); p.on("pageerror", (e) => confere("sem erro na página", false, e.message));
  await m.login(p); await p.waitForSelector("#view"); await p.evaluate(() => App.post("/api/demo/load"));
  const cdp = await c.newCDPSession(p), shot = process.env.FOTOS;
  const lista = async (h = "#/cotacoes") => { await p.evaluate(async (h) => { document.querySelectorAll(".overlay").forEach((o) => o.remove()); App.go(h); await App.render(); }, h); await W(900); };
  const box = async (nome) => p.locator("#ct-list a.item", { hasText: nome }).first().boundingBox();
  const arrasta = async (nome, dx, dy = 0, foto) => { const b = await box(nome), x = b.x + b.width / 2, y = b.y + b.height / 2, T = (type, i) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: x + dx * i, y: y + dy * i }] });
    await T("touchStart", 0); for (let i = 1; i <= 8; i++) { await T("touchMove", i / 8); await W(15); } if (foto && shot) await p.screenshot({ path: shot + "/" + foto }); await T("touchEnd", 1); await W(900); };
  const janela = () => p.evaluate(() => (document.querySelector(".overlay .modal") || {}).innerText || "");
  const limpo = () => p.evaluate(() => !document.querySelector(".sw-bg,.sw-on") && /#\/cotacoes(\?|$)/.test(location.hash || "#/cotacoes"));
  const vendas = () => p.evaluate(async () => (await App.get("/api/sales?status=ativa")).items.length);
  const n0 = await vendas(); await lista(); if (shot) await p.screenshot({ path: shot + "/lista.png" });
  confere("mostra a dica na primeira vez", await p.locator(".sw-hint").count() === 1);
  await arrasta("Ana", 50); confere("arrasto curto não faz nada", !(await janela()) && await limpo());
  await arrasta("Ana", 6, -160); confere("rolar a tela não dispara", !(await janela()) && await limpo());
  await lista(); await arrasta("Ana", 150, 0, "direita.png"); let t = await janela(); confere("para a direita abre o WhatsApp para revisar", /Enviar pelo WhatsApp/.test(t), t.slice(0, 60)); if (shot) await p.screenshot({ path: shot + "/whats.png" });
  confere("rascunho passa a enviada, como no detalhe", /Enviada/.test(await p.locator("#ct-list a.item", { hasText: "Ana" }).innerText()));
  await lista(); confere("a dica some depois de usar", await p.locator(".sw-hint").count() === 0);
  await arrasta("Maria", -150, 0, "esquerda.png"); t = await janela(); confere("para a esquerda abre a confirmação da venda", /gerar venda/i.test(t), t.slice(0, 60)); if (shot) await p.screenshot({ path: shot + "/ganhou.png" });
  confere("sem confirmar, não cria venda", await vendas() === n0);
  await p.getByText("Confirmar e gerar venda").click(); await W(1200); confere("confirmando, cria uma venda só", await vendas() === n0 + 1);
  await lista("#/cotacoes?f=ganhas"); const g = await p.locator("#ct-list a.item").first().innerText(); await arrasta(g.split("\n").find((x) => x.length > 4), 150); confere("cotação já fechada não arrasta", !(await janela()) && await p.locator(".sw-bg").count() === 0);
  await lista(); await p.locator("#ct-list a.item", { hasText: "Carlos" }).tap(); await W(900); confere("tocar continua abrindo a cotação", /Carlos/.test(await p.locator("#view h1").first().innerText()));
  await m.close(); fim();
})().catch((e) => { confere("arrastar", false, e.message); fim(); });
