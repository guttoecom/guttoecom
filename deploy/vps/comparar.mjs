// Compara o site novo com o que está no ar, rota por rota. Só faz GET e não chama rastreio nem pixel de e-mail.
// Uso: node deploy/vps/comparar.mjs http://127.0.0.1:3002 [https://guttoecom.com.br]
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import http from "node:http";
import https from "node:https";

const novo = process.argv[2];
const atual = process.argv[3] ?? "https://guttoecom.com.br";
const HOST = "guttoecom.com.br";

function pegar(base, rota) {
  const u = new URL(base + rota);
  return new Promise((ok, erro) => {
    const r = (u.protocol === "https:" ? https : http).get({ host: u.hostname, port: u.port, path: u.pathname + u.search, headers: { host: HOST, "x-forwarded-proto": "https" }, timeout: 20000 }, (res) => {
      const p = [];
      res.on("data", (c) => p.push(c)).on("end", () => {
        const corpo = Buffer.concat(p);
        // o projeto do Supabase muda de propósito
        const texto = corpo.toString("latin1").replace(/https:\/\/[a-z]{20}\.supabase\.co/g, "SUPA").replace(/sb_publishable_[\w-]+/g, "CHAVE");
        const para = res.headers.location ? new URL(res.headers.location, `https://${HOST}${rota}`).href : "";
        const app = rota.startsWith("/app");
        ok({ status: res.statusCode, para, tipo: res.statusCode === 200 ? (res.headers["content-type"] ?? "").replace(/\s/g, "").toLowerCase().replace("application/javascript", "text/javascript").replace(/^(application|text)\/xml.*/, "xml") : "", corpo: res.statusCode === 200 && !app ? createHash("sha256").update(texto, "latin1").digest("hex").slice(0, 12) : "" });
      });
    });
    r.on("error", erro).on("timeout", () => r.destroy(new Error("tempo esgotado")));
  });
}

const arquivos = execSync("git ls-files", { encoding: "utf8" }).trim().split("\n").filter((f) => !/^(deploy|\.)/.test(f) && !/\.mjs$/.test(f) && !/^api\/track\//.test(f));
// Diferenças de propósito: o código de api/ não fica público e /crm/ redireciona em vez de dar 404.
const rotas = new Set(["/", "/naoexiste", "/og", "/og/", "/api", "/.env", "/.git/config", "/kit/../vercel.json", "/deploy/vps/Caddyfile"]);
for (const f of arquivos) {
  rotas.add("/" + f);
  if (f.endsWith("/index.html")) for (const s of ["", "/", "?utm_source=a&b=c%20d"]) rotas.add("/" + f.slice(0, -"/index.html".length) + s);
}
for (const r of ["/app", "/app/", "/app/login", "/app/login/", "/app/admin", "/app/admin/", "/app/clientes/1/?a=1", "/analise", "/analise/", "/mentoriagrupo", "/mentoriagrupo/", "/crm", "/crm/kanban", "/crm/a/b", "/email", "/email/x", "/calculadora/shopee", "/calculadora/shopee/", "/calculadora/mercadolivre", "/calculadora/mercadolivre/", "/calculadora/tiktok", "/calculadora/tiktok/"]) {
  rotas.add(r);
  if (!r.includes("?")) rotas.add(r + "?utm_source=a&b=c%20d");
}
const fila = [...rotas];
const total = fila.length;
const dif = [];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let r; (r = fila.shift()); ) {
    const [a, b] = await Promise.all([pegar(atual, r), pegar(novo, r)]);
    if (JSON.stringify(a) !== JSON.stringify(b)) dif.push(`${r}\n   atual ${JSON.stringify(a)}\n   novo  ${JSON.stringify(b)}`);
  }
}));
console.log(`${total - dif.length} de ${total} rotas iguais.`);
if (dif.length) { console.log(dif.sort().join("\n")); process.exitCode = 1; }
