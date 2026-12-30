/* Os dados sobrevivem a falhas e ficam iguais em todos os aparelhos? */
const { mk, confere, fim, W } = require("./simulador.js");
const nuvem = (m, trecho) => JSON.stringify([...m.st.rows.values()].filter((r) => !r.deleted)).includes(trecho);
const novo = async (m, o) => { const c = await m.dev({ serviceWorkers: "block", ...o }); const p = await c.newPage(); p.on("pageerror", (e) => confere("sem erro na página", false, e.message)); await m.login(p); await p.waitForSelector("#view", { timeout: 20000 }).catch(() => {}); await W(700); return { c, p }; };
const sync = (p) => p.evaluate(async () => { await CV_CLOUD.syncNow(); await CV_CLOUD.syncNow(); });
const cliente = (p, nome) => p.evaluate((n) => Backend.all("clients").some((c) => c.name === n), nome);
const cotar = (p) => p.evaluate(async () => (await App.post("/api/quotes", { client_id: Backend.all("clients")[0].id, issue_date: Backend.todayIso(), area_ha: "10", items: [{ product_id: Backend.all("products")[0].id, dose: "2", dose_unit: "L/ha" }] })).number);

async function doisAparelhos() {
  const m = await mk(); const A = await novo(m); await A.p.evaluate(() => App.post("/api/demo/load")); await sync(A.p);
  const B = await novo(m);
  const slots = [await A.p.evaluate(() => CV_ID_SLOT), await B.p.evaluate(() => CV_ID_SLOT)];
  confere("cada aparelho tem a própria faixa", slots[0] !== slots[1], slots);
  await A.c.setOffline(true); await B.c.setOffline(true);
  const n = [await cotar(A.p), await cotar(B.p), await cotar(B.p)];
  confere("números não se repetem sem internet", new Set(n).size === 3, n); console.log("       números:", n.join(", "));
  const id = await A.p.evaluate(() => Backend.all("clients")[0].id);
  await A.p.evaluate((i) => App.put("/api/clients/" + i, { ...Backend.get("clients", i), phone: "64911111111" }), id);
  await B.p.evaluate((i) => App.put("/api/clients/" + i, { ...Backend.get("clients", i), notes: "obs do B" }), id);
  await A.p.evaluate(() => App.put("/api/settings", { gfb_rate: "1.99" })); await B.p.evaluate(() => App.put("/api/settings", { seller_phone: "64922222222" }));
  await A.c.setOffline(false); await sync(A.p); await B.c.setOffline(false); await sync(B.p); await sync(A.p); await W(600);
  for (const [k, x] of [["A", A], ["B", B]]) {
    const r = await x.p.evaluate((i) => { const c = Backend.get("clients", i), s = Backend.settings(); return [c.phone, c.notes, s.gfb_rate, s.seller_phone, Backend.all("quotes").length, CV_CLOUD.pending()]; }, id);
    confere(`aparelho ${k}: telefone de um e observação do outro`, /91111/.test(String(r[0]).replace(/\D/g, "")) && r[1] === "obs do B", r);
    confere(`aparelho ${k}: configurações dos dois`, r[2] === "1.99" && /2222/.test(r[3]), r);
    confere(`aparelho ${k}: todas as cotações e nada pendente`, r[4] === 9 && r[5] === 0, r);
  }
  await m.close();
}
async function semEspaco() {
  const m = await mk(); const A = await novo(m);
  await A.p.evaluate(() => { window.__put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = () => { throw new DOMException("cheio", "QuotaExceededError"); }; });
  await A.c.setOffline(true);
  const r = await A.p.evaluate(async () => { try { await App.post("/api/clients", { name: "SEM ESPACO 1" }); return "sem aviso"; } catch (e) { return e.message; } });
  confere("sem espaço e sem internet: avisa", /ATENÇÃO/.test(r), r);
  confere("o aviso continua na barra", /não feche/.test(await A.p.evaluate(() => CV_CLOUD.label().txt)));
  await A.c.setOffline(false); await sync(A.p);
  confere("com internet, vai para a nuvem", nuvem(m, "SEM ESPACO 1"));
  const r2 = await A.p.evaluate(async () => { try { await App.post("/api/clients", { name: "SEM ESPACO 2" }); return "ok"; } catch (e) { return e.message; } });
  confere("sem espaço mas com internet: salva na nuvem", r2 === "ok" && nuvem(m, "SEM ESPACO 2"), r2);
  await A.p.reload(); await A.p.waitForSelector("#view"); await W(2500);
  confere("reabrir recupera tudo da nuvem", await cliente(A.p, "SEM ESPACO 1") && await cliente(A.p, "SEM ESPACO 2"));
  await A.p.evaluate(() => App.post("/api/clients", { name: "DEPOIS" })); await sync(A.p);
  confere("com espaço de novo, o aviso some", (await A.p.evaluate(() => CV_CLOUD.label().cls)) === "saved");
  await m.close();
}
async function primeiroAcesso() {
  const m = await mk(); const A = await novo(m); await A.p.evaluate(() => App.post("/api/demo/load")); await sync(A.p); const antes = JSON.stringify([...m.st.rows.values()]);
  m.st.sb = 500; const B = await novo(m); await W(1000);
  confere("nuvem fora do ar no 1º acesso: não abre vazio", !(await B.p.$("#view")) && /Tente de novo/.test(await B.p.innerText("#root")), (await B.p.innerText("#root")).slice(0, 200));
  confere("e não mexe na nuvem", JSON.stringify([...m.st.rows.values()]) === antes);
  m.st.sb = 200; await B.p.reload(); await B.p.waitForSelector("#view"); await W(500);
  confere("depois carrega normalmente", (await B.p.evaluate(() => Backend.all("clients").length)) === 4);
  for (let i = 0; i < 1300; i++) { const path = "data/users/u1/store/chunks/notes~" + (100 + i), id = (100 + i) * 100; m.st.rows.set(path, { path, data: { t: "notes", n: 100 + i, rows: { [id]: { id, text: "x" } } }, deleted: false, updated_at: i < 700 ? "2027-01-01T00:00:00.000Z" : new Date(Date.UTC(2027, 0, 2) + i).toISOString() }); }
  const C = await novo(m); const n = await C.p.evaluate(() => Backend.all("notes").length); confere("base grande chega inteira", n === 1300, n);
  await m.close();
}
async function fotos() {
  const m = await mk(); const A = await novo(m); await A.p.evaluate(() => App.post("/api/demo/load"));
  const img = "data:image/jpeg;base64," + "Qk".repeat(50000);
  const add = (p) => p.evaluate(async (d) => { const v = Backend.all("visits")[0]; const f = Backend.insert("photos", { visit_id: v.id, client_id: v.client_id, created_at: Backend.nowIso() }); await Backend.putMedia("photo-" + f.id, d); await Backend.flush(); return f.id; }, img);
  const f1 = await add(A.p); await sync(A.p);
  await A.c.setOffline(true); const f2 = await add(A.p); await A.p.evaluate(() => { window.onbeforeunload = null; });
  await A.c.setOffline(false); m.st.sb = 500; await A.p.reload(); await A.p.waitForSelector("#view"); await W(500); m.st.sb = 200; await sync(A.p);
  confere("foto tirada sem internet é enviada depois de reabrir", [...m.st.rows.keys()].some((k) => k.endsWith("photo-" + f2)));
  m.st.bytes = 0; const B = await novo(m); confere("aparelho novo não baixa todas as fotos", m.st.bytes < 150000, m.st.bytes);
  const ler = (p, f) => p.evaluate(async (i) => ((await App.get("/api/photos/" + i)).data || "").length, f);
  confere("a foto abre no outro aparelho", (await ler(B.p, f1)) === img.length);
  await B.c.setOffline(true); await B.p.evaluate(() => { for (let i = 0; i < 1; i++); }); confere("e continua abrindo sem internet", (await ler(B.p, f1)) === img.length); await B.c.setOffline(false);
  await B.p.evaluate((i) => App.del("/api/photos/" + i), f2); await sync(B.p);
  confere("apagar foto nunca baixada apaga na nuvem", m.st.rows.get("data/users/u1/media/files/photo-" + f2).deleted === true);
  confere("a outra foto continua", !m.st.rows.get("data/users/u1/media/files/photo-" + f1).deleted);
  await m.close();
}
async function backup() {
  const m = await mk(); const A = await novo(m, { acceptDownloads: true }); await A.p.evaluate(() => App.post("/api/demo/load"));
  await A.p.evaluate(async () => { const db = await claude.use("db"); await db.doc("data/users/u1/solo/talhoes/t1").set({ nome: "Talhao solo" }); });
  await A.p.evaluate(() => { App.go("#/documentos"); });
  await A.p.evaluate(async () => { const c = Backend.all("clients")[0].id; await CV_FILES.put("c1/nf-1.pdf", new Blob(["%PDF-nota fiscal"], { type: "application/pdf" })); await App.post("/api/documents", { client_id: c, tipo: "nf", nome: "NF 1", file: "c1/nf-1.pdf", mime: "application/pdf", size: 16, sync: "ok" }); });
  const baixar = async () => { await A.p.evaluate(async () => { App.go("#/exportar"); await App.render(); }); const [d] = await Promise.all([A.p.waitForEvent("download"), A.p.click("#bk")]); await W(300); return [await d.path(), await A.p.innerText("#bk-msg")]; };
  const [arq, msg] = await baixar(); const j = JSON.parse(require("fs").readFileSync(arq, "utf8"));
  confere("backup leva solo e notas fiscais", j.solo.t1 && Buffer.from(j.files["c1/nf-1.pdf"].split(",")[1], "base64").toString() === "%PDF-nota fiscal", Object.keys(j)); confere("diz que está completo", /Backup completo/.test(msg), msg);
  await A.p.evaluate(() => App.post("/api/documents", { client_id: Backend.all("clients")[0].id, tipo: "nf", file: "c1/perdido.pdf", mime: "application/pdf", sync: "pendente" }));
  confere("avisa quando falta arquivo", /incompleto.*1 documento/.test((await baixar())[1]));
  const m2 = await mk(); const B = await novo(m2); await B.p.evaluate(async () => { App.go("#/exportar"); await App.render(); });
  await B.p.setInputFiles("#rs", { name: "b.json", mimeType: "application/json", buffer: require("fs").readFileSync(arq) });
  await B.p.waitForSelector(".overlay button"); await B.p.evaluate(() => [...document.querySelectorAll(".overlay button")].find((b) => b.textContent.trim() === "Restaurar").click()); await W(3000); await sync(B.p);
  const r = await B.p.evaluate(async () => [Backend.all("clients").length, Backend.all("quotes").length, (await (await claude.use("db")).doc("data/users/u1/solo/talhoes/t1").get()).data(), Backend.all("documents").map((d) => d.sync)]);
  confere("restaurar devolve cadastros, solo e documentos", r[0] === 4 && r[1] === 6 && r[2] && r[2].nome === "Talhao solo" && m2.st.files.get("u1/c1/nf-1.pdf")?.toString() === "%PDF-nota fiscal" && r[3][0] === "ok", r);
  await m.close(); await m2.close();
}
/* tudo que é feito em um aparelho aparece no outro, sozinho, nos dois sentidos */
async function espelho() {
  const m = await mk(); const A = await novo(m); await A.p.evaluate(() => App.post("/api/demo/load")); await sync(A.p); const B = await novo(m);
  const fazer = async (x, n) => {
    const cid = await x.p.evaluate(async (n) => {
      const r = await App.post("/api/clients", { name: "Cliente " + n }); const id = r.id, pr = Backend.all("products")[0].id, hoje = Backend.todayIso();
      const q = await App.post("/api/quotes", { client_id: id, issue_date: hoje, area_ha: "10", items: [{ product_id: pr, dose: "2", dose_unit: "L/ha" }] });
      await App.post(`/api/quotes/${q.id}/status`, { status: "enviada" }); await App.post(`/api/quotes/${q.id}/win`, { closed_date: hoje });
      await App.post("/api/tasks", { title: "Tarefa " + n, due_date: hoje });
      const v = await App.post("/api/tec-visits", { client_id: id, crop: "Soja" }); const f = Backend.insert("photos", { visit_id: v.id, client_id: id, created_at: Backend.nowIso() }); await Backend.putMedia("photo-" + f.id, "data:image/jpeg;base64,FOTO" + n); await Backend.flush();
      await (await claude.use("db")).doc("data/users/u1/solo/talhoes/t" + n).set({ nome: "Solo " + n });
      return id; }, n);
    await x.p.evaluate((c) => { App.docAdd(c, "outro"); }, cid); const [fc] = await Promise.all([x.p.waitForEvent("filechooser"), x.p.click("[data-src=file]")]);
    await fc.setFiles({ name: "doc.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF documento " + n) });
  };
  const ver = (x, n) => x.p.evaluate(async (n) => {
    const B = Backend, c = B.all("clients").find((c) => c.name === "Cliente " + n); if (!c) return { cliente: false };
    const f = B.by("photos", "client_id", c.id)[0], d = B.all("documents").find((d) => d.client_id === c.id);
    let doc = ""; if (d) { try { doc = await (await CV_FILES.get(d.file)).text(); } catch (e) { doc = "erro " + e.code; } }
    return { cliente: true, cotacao: B.by("quotes", "client_id", c.id).length === 1, venda: B.by("sales", "client_id", c.id).length === 1, tarefa: B.all("tasks").some((t) => t.title === "Tarefa " + n), visita: B.by("visits", "client_id", c.id).length === 1,
      foto: !!f && (await B.getMedia("photo-" + f.id)) === "data:image/jpeg;base64,FOTO" + n, solo: ((await (await claude.use("db")).doc("data/users/u1/solo/talhoes/t" + n).get()).data() || {}).nome === "Solo " + n,
      documento: doc === "%PDF documento " + n, na_area_documentos: JSON.parse(B.settings().doc_clients || "[]").includes(c.id) }; }, n);
  await Promise.all([fazer(A, "A"), fazer(B, "B")]);           // os dois ao mesmo tempo
  await W(20000);                                               // sem tocar em nada: só a sincronização automática
  for (const [x, n, t] of [[B, "A", "A → B"], [A, "B", "B → A"], [A, "A", "A continua com o seu"], [B, "B", "B continua com o seu"]]) { const r = await ver(x, n); confere("espelho " + t + " (" + Object.keys(r).join(", ") + ")", Object.values(r).every(Boolean), r); }
  const cid = await A.p.evaluate(() => Backend.all("clients").find((c) => c.name === "Cliente A").id);
  m.st.semPasta = true; await A.p.evaluate((c) => { App.docAdd(c, "outro"); }, cid); const [fc] = await Promise.all([A.p.waitForEvent("filechooser"), A.p.click("[data-src=file]")]);
  await fc.setFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF antes de ativar") }); await W(1500);
  confere("sem a pasta na nuvem, fica pendente e não some", (await A.p.evaluate(() => Backend.all("documents").filter((d) => d.sync !== "ok").length)) === 1);
  m.st.semPasta = false; await A.p.reload(); await A.p.waitForSelector("#view"); await W(12000);
  confere("depois de ativar, sobe sozinho", [...m.st.files.values()].some((b) => b.toString() === "%PDF antes de ativar"));
  await m.close();
}
Promise.all([espelho, doisAparelhos, semEspaco, primeiroAcesso, fotos, backup].map((f) => f().catch((e) => confere(f.name, false, String(e.message).slice(0, 400))))).then(fim);
