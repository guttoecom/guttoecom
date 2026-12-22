#!/usr/bin/env bash
# Publica uma versão do site na VPS. Recebe pelo stdin o pacote (tar) montado pelo GitHub:
# imagens.tar.gz, compose.yaml e publicar.sh. Fica em /home/gutto/guttoecom/publicar.sh e é o ÚNICO comando que a
# chave de deploy pode rodar (forced command). O commit vem em SSH_ORIGINAL_COMMAND, só para o registro.
# Se a versão nova não responder, volta sozinho para a anterior.
set -euo pipefail

BASE="$(cd "$(dirname "$0")" && pwd)"
cd "$BASE"
exec 9>"$BASE/.publicar.lock"
flock -w 600 9 || { echo "outra publicação em andamento"; exit 1; }

commit="$(printf '%s' "${SSH_ORIGINAL_COMMAND:-manual}" | tr -cd 'a-f0-9' | cut -c1-40)"
commit="${commit:-manual}"
echo "publicando $commit em $(date -Is)"

trap 'rm -rf "$BASE/pacote.novo"' EXIT
rm -rf pacote.novo && mkdir pacote.novo
tar -x -C pacote.novo
for f in imagens.tar.gz compose.yaml publicar.sh; do
  test -s "pacote.novo/$f" || { echo "pacote incompleto: falta $f"; exit 1; }
done
mkdir -p dados

IMAGENS="guttoecom-site guttoecom-rastreio"
id() { docker image inspect -f '{{.Id}}' "$1" 2>/dev/null || true; }

docker load -q -i pacote.novo/imagens.tar.gz
for i in $IMAGENS; do test -n "$(id "$i:nova")" || { echo "pacote sem a imagem $i"; exit 1; }; done

tem_anterior=0
antigas=""
if [ -n "$(id guttoecom-site:atual)" ] && [ -n "$(id guttoecom-rastreio:atual)" ] && test -f compose.yaml; then
  for i in $IMAGENS; do
    antigas="$antigas $(id "$i:anterior")"
    docker image tag "$i:atual" "$i:anterior"
  done
  cp compose.yaml compose.anterior.yaml
  tem_anterior=1
fi

no_ar() {
  for _ in $(seq 1 20); do
    if curl -fsS -m 5 -o /dev/null http://127.0.0.1:3002/ 2>/dev/null &&
      docker compose exec -T rastreio node -e 'fetch("http://127.0.0.1:3000/saude").then(r=>process.exit(r.ok?0:1),()=>process.exit(1))' 2>/dev/null; then
      return 0
    fi
    sleep 2
  done
  return 1
}

voltar() {
  docker compose logs --tail 30 || true
  if [ "$tem_anterior" = 0 ]; then echo "não havia versão anterior: o site ficou fora do ar"; exit 1; fi
  echo "voltando à versão anterior"
  for i in $IMAGENS; do docker image tag "$i:anterior" "$i:atual"; done
  cp compose.anterior.yaml compose.yaml
  docker compose up -d
  if no_ar; then echo "versão anterior no ar"; else echo "ATENÇÃO: a versão anterior também não respondeu"; fi
  exit 1
}

for i in $IMAGENS; do
  docker image tag "$i:nova" "$i:atual"
  docker image rm "$i:nova" >/dev/null
done
cp pacote.novo/compose.yaml compose.yaml
docker compose up -d || { echo "a versão nova não ligou"; voltar; }
no_ar || { echo "a versão nova não respondeu"; voltar; }

# mv (e não cp) para não mudar este arquivo enquanto ele roda.
chmod 755 pacote.novo/publicar.sh
mv pacote.novo/publicar.sh publicar.sh

# Apaga só as imagens que saíram de uso (duas versões atrás). O docker recusa se ainda houver etiqueta ou contêiner.
for a in $antigas; do
  case "$a" in "$(id guttoecom-site:anterior)" | "$(id guttoecom-rastreio:anterior)" | "$(id guttoecom-site:atual)" | "$(id guttoecom-rastreio:atual)") ;; *) docker image rm "$a" >/dev/null 2>&1 || true ;; esac
done
echo "$commit $(date -Is)" >> publicacoes.log
echo "publicado"
