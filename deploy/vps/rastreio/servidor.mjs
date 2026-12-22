// Roda na VPS as funções de api/track (as mesmas da Vercel). A Vercel informava país, estado e cidade do visitante;
// aqui isso vem de uma base de IPs local (opcional): sem o arquivo, o rastreio funciona, só que sem localização.
import http from "node:http";
import fs from "node:fs";
import maxmind from "maxmind";
import { POST } from "./api/index.js";
import { GET } from "./api/identity.js";

const BASE = process.env.BASE_IPS ?? "/dados/cidades.mmdb";
const MAX = 200_000;
const rotas = { "/api/track": { POST }, "/api/track/identity": { GET } };

let base = null;
if (fs.existsSync(BASE)) base = await maxmind.open(BASE);
console.log(base ? "localização por IP: ligada" : "localização por IP: desligada (sem base)");

function local(ip) {
  const saida = {};
  let r = null;
  try { r = base?.get(ip); } catch { /* IP inválido */ }
  if (!r) return saida;
  const uf = r.subdivisions?.[0];
  if (r.country?.iso_code) saida["x-vercel-ip-country"] = r.country.iso_code;
  const estado = uf?.iso_code ?? uf?.names?.["pt-BR"] ?? uf?.names?.en;
  if (estado) saida["x-vercel-ip-country-region"] = encodeURIComponent(estado);
  // a base gratuita às vezes traz o bairro: "São Paulo (Vila Mariana)"
  const cidade = (r.city?.names?.["pt-BR"] ?? r.city?.names?.en)?.replace(/\s*\(.*\)$/, "");
  if (cidade) saida["x-vercel-ip-city"] = encodeURIComponent(cidade);
  return saida;
}

const servidor = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://rastreio");
    if (url.pathname === "/saude") return res.writeHead(200).end("ok");
    const rota = rotas[url.pathname];
    if (!rota) return res.writeHead(404).end();
    const funcao = rota[req.method];
    if (!funcao) return res.writeHead(405).end();

    const partes = [];
    let tam = 0;
    for await (const p of req) {
      if ((tam += p.length) > MAX) return res.writeHead(413, { connection: "close" }).end();
      partes.push(p);
    }
    // Só o Caddy alcança este serviço e é ele que define x-real-ip; o que vier do visitante é descartado.
    const cab = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (/^(x-|connection$|transfer-encoding$|content-length$|expect$|host$|upgrade$|keep-alive$)/.test(k)) continue;
      cab.set(k, Array.isArray(v) ? v.join(", ") : v);
    }
    const ip = String(req.headers["x-real-ip"] ?? "");
    if (ip) cab.set("x-real-ip", ip);
    for (const [k, v] of Object.entries(local(ip))) cab.set(k, v);

    const r = await funcao(new Request(url, { method: req.method, headers: cab, body: req.method === "POST" ? Buffer.concat(partes) : undefined }));
    const saida = {};
    r.headers.forEach((v, k) => { if (k !== "set-cookie") saida[k] = v; });
    const cookies = r.headers.getSetCookie();
    if (cookies.length) saida["set-cookie"] = cookies;
    res.writeHead(r.status, saida).end(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    console.error("rastreio:", e?.message ?? e);
    if (!res.headersSent) res.writeHead(502);
    res.end();
  }
});
servidor.listen(3000);
process.on("SIGTERM", () => servidor.close(() => process.exit(0)));
