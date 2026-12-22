# Site guttoecom.com.br para a VPS. Duas imagens: "site" (Caddy com os arquivos) e "rastreio" (api/track).
# Contexto do build: a raiz do repositório.
FROM node:24-slim AS arquivos
ARG SUPABASE_REF
ARG SUPABASE_KEY
WORKDIR /repo
COPY . .
RUN node deploy/vps/preparar.mjs /repo /saida

FROM caddy:2-alpine AS site
ARG SUPABASE_REF
ENV SUPABASE_REF=$SUPABASE_REF
COPY deploy/vps/Caddyfile /etc/caddy/Caddyfile
COPY --from=arquivos /saida/site /site
RUN setcap -r /usr/bin/caddy && caddy validate --config /etc/caddy/Caddyfile
USER 1000:1000
EXPOSE 8080

FROM node:24-slim AS rastreio
WORKDIR /app
COPY deploy/vps/rastreio/package.json deploy/vps/rastreio/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY deploy/vps/rastreio/servidor.mjs ./
COPY --from=arquivos /saida/api ./api
USER node
EXPOSE 3000
CMD ["node", "servidor.mjs"]
