# Site guttoecom.com.br na VPS

Dois serviços em `/home/gutto/guttoecom`, sem segredos:

- **guttoecom** (Caddy): páginas, redirecionamentos, `/app` (repassa para o contêiner do gutto-app) e `/e/...` (links e pixel dos e-mails).
- **rastreio** (Node): `/api/track` e `/api/track/identity`, com o mesmo código de `api/track`.

O HTTPS e o domínio ficam no Caddy do Finance, que repassa para `guttoecom:8080`.

- As regras do `Caddyfile` espelham o `vercel.json`. Ao mudar um, mudar o outro e conferir:
  `node deploy/vps/comparar.mjs http://127.0.0.1:3002`
- O endereço e a chave pública do Supabase são trocados no build (`preparar.mjs`), pelas variáveis `SUPABASE_REF` e
  `SUPABASE_PUBLISHABLE_KEY` do GitHub Actions. No repositório ficam os valores que a Vercel usa.
- Publicação: Actions > "Publicar na VPS". Secrets: `VPS_DEPLOY_KEY`, `VPS_KNOWN_HOSTS` e `VPS_HOST`. A chave precisa ser
  própria deste site, presa a `/home/gutto/guttoecom/publicar.sh` no `authorized_keys`.
- Localização do visitante (país, estado e cidade): opcional, em `dados/cidades.mmdb` (formato MaxMind). Sem o arquivo o
  rastreio funciona, sem localização. Depois de trocar o arquivo: `docker compose restart rastreio`.
