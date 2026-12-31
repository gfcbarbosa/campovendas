/* O app abre rápido com sinal fraco, protege a cópia sem internet e recebe versões novas? */
const fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process");
const { mk, confere, fim, W } = require("./simulador.js");
(async () => {
  cp.execFileSync("node", [path.join(__dirname, "versao.js"), "--conferir"]); confere("versão do sw.js confere", true);
  const m = await mk(); const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cv-"));
  for (const f of fs.readdirSync(m.st.dir)) if (/\.(html|js|png|webmanifest)$/.test(f)) fs.copyFileSync(path.join(m.st.dir, f), path.join(dir, f));
  m.st.dir = dir;
  const c = await m.dev(), p = await c.newPage(); await m.login(p); await p.waitForSelector("#view"); await p.evaluate(() => App.post("/api/demo/load")); await W(2500); await p.reload(); await p.waitForSelector("#view"); await W(1500);
  for (const [nome, o] of [["celular", {}], ["computador", { viewport: { width: 1440, height: 900 } }], ["movimento reduzido", { reducedMotion: "reduce" }]]) {
    const c2 = await m.dev(o), q = await c2.newPage(), erros = []; q.on("pageerror", (e) => erros.push(e.message)); await m.login(q); await q.waitForSelector("#view"); await W(1500);
    await q.reload({ waitUntil: "commit" }); await q.waitForSelector(".splash", { state: "attached" }); let t1 = Date.now(); await q.waitForSelector(".splash", { state: "detached", timeout: 6000 }).catch(() => {}); t1 = Date.now() - t1;
    const r = await q.evaluate(() => ({ some: !document.querySelector(".splash"), marca: [...document.querySelectorAll("#root img")].filter((i) => i.getBoundingClientRect().width && getComputedStyle(i).opacity === "1").length, barra: document.querySelector('meta[name="theme-color"]').content }));
    confere("animação de abertura (" + nome + "): termina em menos de 2 s, com a marca no topo", r.some && r.marca === 1 && r.barra === "#0E3822" && t1 < 2000 && !erros.length, { ...r, t1, erros }); console.log("       durou", t1, "ms"); await c2.close();
  }
  m.st.delay = 12000; let t = Date.now(); await p.reload({ waitUntil: "commit" }); await p.waitForSelector(".h6-hero", { timeout: 30000 }); t = Date.now() - t; confere("servidor lento (12 s): abre em menos de 4 s", t < 4000, t); console.log("       abriu em", t, "ms"); m.st.delay = 0;
  m.st.status = 503; await p.reload(); await W(1500); m.st.status = 200; await c.setOffline(true); await p.reload(); await p.waitForSelector("#view", { timeout: 9000 }).catch(() => {}); confere("página de erro não estraga a cópia sem internet", !!(await p.$("#view"))); await c.setOffline(false);
  fs.writeFileSync(path.join(dir, "index.html"), fs.readFileSync(path.join(dir, "index.html"), "utf8").replace("</head>", "<script>window.VERSAO_NOVA=1</script></head>"));
  fs.writeFileSync(path.join(dir, "sw.js"), fs.readFileSync(path.join(dir, "sw.js"), "utf8").replace(/campovendas-[0-9a-f]{10}/, "campovendas-0000000000"));
  await p.reload(); const b = await p.waitForSelector(".upd-banner button", { timeout: 15000 }).catch(() => null); confere("avisa que há versão nova", !!b);
  if (b) { await b.click(); await W(2500); confere("e abre a versão nova", (await p.evaluate(() => window.VERSAO_NOVA)) === 1); }
  await m.close(); fs.rmSync(dir, { recursive: true, force: true }); fim();
})().catch((e) => { confere("abertura", false, e.message); fim(); });
