// Monta em /saida os arquivos públicos do site (o mesmo que o .vercelignore deixa publicar) e troca o projeto do
// Supabase pelo do build. No repositório os arquivos seguem com o endereço que a Vercel usa.
import fs from "node:fs";
import path from "node:path";

const [origem, saida] = process.argv.slice(2);
const { SUPABASE_REF, SUPABASE_KEY } = process.env;
if (!/^[a-z]{20}$/.test(SUPABASE_REF ?? "")) throw new Error("SUPABASE_REF inválido");
if (!/^sb_publishable_[\w-]+$/.test(SUPABASE_KEY ?? "")) throw new Error("SUPABASE_KEY precisa ser a chave publishable");

const FORA = [/^(supabase|logos|analise|api|deploy|node_modules)(\/|$)/, /(^|\/)\./, /\.(cjs|mjs)$/, /^vercel\.json$/, /^README/i];
const TEXTO = /\.(html|js|txt|xml|json|css)$/;
let trocas = 0;

function trocar(texto) {
  return texto
    .replace(/https:\/\/[a-z]{20}\.supabase\.co/g, () => (trocas++, `https://${SUPABASE_REF}.supabase.co`))
    .replace(/sb_publishable_[\w-]+/g, () => (trocas++, SUPABASE_KEY));
}
function copiar(dir = "") {
  for (const e of fs.readdirSync(path.join(origem, dir), { withFileTypes: true })) {
    const rel = path.posix.join(dir, e.name);
    if (FORA.some((r) => r.test(rel))) continue;
    if (e.isDirectory()) { copiar(rel); continue; }
    const para = path.join(saida, "site", rel);
    fs.mkdirSync(path.dirname(para), { recursive: true });
    const b = fs.readFileSync(path.join(origem, rel));
    fs.writeFileSync(para, TEXTO.test(rel) ? trocar(b.toString("utf8")) : b);
  }
}
copiar();
fs.mkdirSync(path.join(saida, "api"), { recursive: true });
for (const f of ["_proxy.js", "index.js", "identity.js"]) {
  fs.writeFileSync(path.join(saida, "api", f), trocar(fs.readFileSync(path.join(origem, "api/track", f), "utf8")));
}
if (!trocas) throw new Error("nenhum endereço do Supabase encontrado: o site mudou?");
console.log(`site pronto: ${trocas} trocas`);
