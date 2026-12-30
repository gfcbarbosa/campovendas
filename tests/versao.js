/* Atualiza o CACHE do sw.js com a impressão digital do index.html. Com --conferir, só verifica. */
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const d = path.join(__dirname, ".."), sw = path.join(d, "sw.js");
const h = crypto.createHash("sha1").update(fs.readFileSync(path.join(d, "index.html"))).digest("hex").slice(0, 10);
const s = fs.readFileSync(sw, "utf8"), n = s.replace(/campovendas-[0-9a-f]{10}/, "campovendas-" + h);
if (process.argv.includes("--conferir")) { if (n !== s) { console.error("sw.js desatualizado: rode node tests/versao.js"); process.exit(1); } }
else fs.writeFileSync(sw, n);
console.log("versão", h);
