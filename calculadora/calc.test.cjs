// node --test calculadora/calc.test.cjs  · confere a calculadora contra os valores que as planilhas mostram.
const test = require("node:test");
const assert = require("node:assert/strict");
const C = require("./calc.js");

const perto = (a, b, casas = 2) => assert.equal(a.toFixed(casas), b.toFixed(casas));

test("Shopee Precificador: exemplo da planilha (sugerido R$ 30,00 com taxa fixa R$ 4,50; manual R$ 47,99 → lucro R$ 17,99 / 37,49%)", () => {
  const e = { custo: 12, embalagem: 0.5, outros: 1, imposto: 0.05, lucro: 0.15, roas: 0, afiliado: false, afiliadoPct: 0.105 };
  perto(C.shopeePrecificar(e).sugerido, 30);
  const r = C.shopeePrecificar({ ...e, precoManual: 47.99 });
  assert.equal(r.faixa, "Até R$ 79,99");
  assert.equal(r.taxaFixa, 4.5);
  perto(r.lucro, 17.99);
  perto(r.margem * 100, 37.49);
});

test("Shopee Precificador: afiliado e ROAS entram no preço e no resultado; % impossível → 0", () => {
  const r = C.shopeePrecificar({ custo: 12, embalagem: 0.5, outros: 1, imposto: 0.05, lucro: 0.15, roas: 10, afiliado: true, afiliadoPct: 0.105 });
  perto(r.sugerido, 18 / (1 - 0.2 - 0.05 - 0.1 - 0.105 - 0.15));
  perto(r.ads, r.preco / 10);
  perto(r.afiliado, r.preco * 0.105);
  const x = C.shopeePrecificar({ custo: 10, imposto: 0.5, lucro: 0.4 });
  assert.equal(x.sugerido, 0);
  assert.equal(x.semPreco, true);
});

test("Shopee Precificador: pula de faixa como a planilha", () => {
  const r = C.shopeePrecificar({ custo: 60, imposto: 0.05, lucro: 0.15 });
  // (60+4,5)/0,6 = 106,67 > 79,99 → (60+16)/0,66 = 115,15 fora de 80–99,99 → (60+20)/0,66 = 121,21
  perto(r.sugerido, 80 / 0.66);
  assert.equal(r.taxaFixa, 20);
  assert.equal(r.comissaoPct, 0.14);
});

test("Shopee Reversa: exemplo da planilha com taxa fixa R$ 4,50 (R$ 45,90 → líquido R$ 29,65, lucro R$ 3,65, mínimo R$ 41,06)", () => {
  const r = C.shopeeReversa({ preco: 45.9, qtd: 1, imposto: 0.045, embalagem: 0.5, custo: 26 });
  perto(r.comissao, 9.18);
  assert.equal(r.taxaFixa, 4.5);
  perto(r.imposto, 2.07);
  perto(r.total, 42.25);
  perto(r.liquido, 29.65);
  perto(r.lucro, 3.65);
  perto(r.margem * 100, 7.96);
  perto(r.minimo, 41.06);
  assert.equal(r.bateuMeta, true);
});

test("Shopee Reversa: linhas do Simulador", () => {
  const linha = (preco, custo) => C.shopeeReversa({ preco, qtd: 1, imposto: 0.06, embalagem: 1.5, custo });
  perto(linha(49.9, 20).comissao, 9.98);
  perto(linha(89.9, 35).comissao, 12.59);
  assert.equal(linha(89.9, 35).taxaFixa, 16);
  perto(linha(129.9, 50).comissao, 18.19);
  perto(linha(219.9, 80).comissao, 30.79);
  assert.equal(linha(219.9, 80).taxaFixa, 26);
  perto(linha(219.9, 80).imposto, 13.19);
});

test("TikTok: exemplo da planilha (sugerido R$ 85,15; receita R$ 54,03; lucro R$ 17,03; 20%)", () => {
  const e = { custo: 36.5, embalagem: 0.5, frete: 0, outros: 0, imposto: 0.025, margem: 0.2, qtd: 1, freteGratis: true, afiliadoPct: 0.15 };
  const r = C.tiktokPrecificar(e);
  perto(r.sugerido, 85.15);
  assert.equal(r.faixa, "R$ 50 ou mais");
  perto(r.custoTotal, 68.12);
  perto(r.receita, 54.03);
  perto(r.lucro, 17.03);
  perto(r.margem * 100, 20, 1);
  assert.equal(r.atingiu, true);
  const comp = C.tiktokComparar([39.9, 49.9, 50, 59.9, 79.9], e);
  assert.deepEqual(comp.map((c) => c.lucro.toFixed(2)), ["-14.47", "-7.82", "-7.75", "-0.77", "13.33"]);
  assert.deepEqual(comp.map((c) => c.taxaFixa), [4, 4, 6, 6, 6]);
});

test("TikTok: sem frete grátis não cobra os 6% de envio; abaixo de R$ 50 usa 10% + R$ 4", () => {
  const r = C.tiktokPrecificar({ custo: 10, imposto: 0, margem: 0.1, qtd: 3, freteGratis: false, afiliadoPct: 0 });
  perto(r.sugerido, 14 / 0.8);
  assert.equal(r.envio, 0);
  perto(r.lucroTotal, r.lucro * 3);
});

test("Shopee Reversa: preço mínimo usa a taxa da faixa em que ele cai", () => {
  const e = { qtd: 1, custo: 40, imposto: 0.05 };
  // (40 + 20 + 4,50) / 0,75 = 86,00 sai da 1ª faixa → (40 + 20 + 16) / 0,81 = 93,83
  const r = C.shopeeReversa({ ...e, preco: 79, meta: 20 });
  perto(r.minimo, 93.83);
  assert.equal(r.minimoAcima, null);
  // a R$ 85 a taxa maior come o lucro: ou baixa para 79,34 ou sobe para (40 + 15 + 16) / 0,81 = 87,66
  const s = C.shopeeReversa({ ...e, preco: 85, meta: 15 });
  perto(s.minimo, 79.34);
  perto(s.minimoAcima, 87.66);
});

test("Shopee Reversa: o preço mínimo sempre bate a meta e um centavo a menos não bate", () => {
  for (const qtd of [1, 3]) for (const imposto of [0, 0.06]) for (const meta of [0, 10, 25]) for (let custo = 1; custo <= 250; custo++) {
    const e = { qtd, imposto, meta, custo, embalagem: 0.5, outros: 1 };
    const { minimo } = C.shopeeReversa({ ...e, preco: 50 });
    assert.ok(C.shopeeReversa({ ...e, preco: minimo }).bateuMeta, JSON.stringify({ ...e, minimo }));
    assert.ok(!C.shopeeReversa({ ...e, preco: Math.round(minimo * 100 - 1) / 100 }).bateuMeta, JSON.stringify({ ...e, minimo }));
  }
  assert.equal(C.shopeeReversa({ preco: 50, qtd: 0, custo: 10 }).minimo, null);
});

test("Mercado Livre: custo de envio da tabela oficial (dez/2026)", () => {
  assert.equal(C.mlEnvio(59.9, 300), 8.15);
  assert.equal(C.mlEnvio(59.9, 301), 8.25);
  assert.equal(C.mlEnvio(78.99, 1000), 8.45);
  assert.equal(C.mlEnvio(79, 1000), 14.45);
  assert.equal(C.mlEnvio(150, 2500), 24.35);
  assert.equal(C.mlEnvio(1000, 200000), 262.85);
  assert.equal(C.mlEnvio(10, 300), 5); // no máximo metade do preço
  assert.equal(C.mlEnvio(18, 300), 5.65);
  assert.equal(C.ML_ENVIO.length, 30);
  for (const l of C.ML_ENVIO) {
    assert.equal(l.length, 9);
    for (let i = 2; i < 9; i++) assert.ok(l[i] > l[i - 1]); // preço maior, envio maior
  }
  for (let k = 1; k < 30; k++) for (let i = 0; i < 9; i++) assert.ok(C.ML_ENVIO[k][i] >= C.ML_ENVIO[k - 1][i]); // peso maior, envio igual ou maior
});

test("Mercado Livre: exemplo da página (31,50 de custos, 5% de imposto, 15% de margem)", () => {
  const e = { custo: 30, embalagem: 0.5, outros: 1, comissaoClassico: 0.14, comissaoPremium: 0.19, peso: 300, imposto: 0.05, margem: 0.15 };
  perto(C.mlPrecificar(e).sugerido, 60.08); // (31,50 + 8,15) / 0,66
  perto(C.mlPrecificar({ ...e, premium: true }).sugerido, 65); // (31,50 + 8,15) / 0,61
  const t = C.mlPrecificar({ ...e, precoManual: 79.9 });
  perto(t.envio, 12.95);
  perto(t.liquido, 79.9 - 11.186 - 12.95);
  assert.equal(t.melhorAbaixo.preco, 78.99); // logo acima de R$ 79 sobra menos
  assert.equal(C.mlPrecificar({ ...e, margem: 0.9 }).semPreco, true);
  assert.equal(C.mlPrecificar({ ...e, custo: 0, embalagem: 0, outros: 0 }).semCusto, true);
});

test("Mercado Livre: o preço sugerido é o menor que bate a margem", () => {
  for (const peso of [200, 900, 6500]) for (const margem of [0, 0.15, 0.3]) for (const roas of [0, 10]) for (let custo = 1; custo <= 160; custo += 1.5) {
    const e = { custo, peso, margem, roas, imposto: 0.06, comissaoClassico: 0.12 };
    const { sugerido } = C.mlPrecificar(e);
    const ok = (p) => C.mlPrecificar({ ...e, precoManual: p }).atingiu;
    assert.ok(sugerido > 0 && ok(sugerido), JSON.stringify({ ...e, sugerido }));
    for (let c = Math.round(sugerido * 100) - 1; c > 0; c -= 7) assert.ok(!ok(c / 100), JSON.stringify({ ...e, sugerido, menor: c / 100 }));
  }
});

test("Mercado Livre: comissão reduzida da categoria de R$ 150 a R$ 700", () => {
  const e = { custo: 90, imposto: 0.05, margem: 0.15, peso: 300, comissaoClassico: 0.14, comissaoPremium: 0.19, comissaoClassicoReduzida: 0.12, comissaoPremiumReduzida: 0.16 };
  const em = (p, x) => C.mlPrecificar({ ...e, ...x, precoManual: p }).comissaoPct;
  assert.deepEqual([em(149.99), em(150), em(700), em(700.01)], [0.14, 0.12, 0.12, 0.14]);
  assert.equal(em(200, { premium: true }), 0.16);
  assert.equal(C.mlPrecificar({ ...e, comissaoClassicoReduzida: undefined, precoManual: 200 }).comissaoPct, 0.14);
  // o sugerido continua sendo o menor preço que bate a margem, também perto de 150 e de 700
  for (const custo of [70, 80, 85, 88, 90, 95, 120, 300, 420, 440, 445, 450, 460, 600]) {
    const { sugerido } = C.mlPrecificar({ ...e, custo });
    const ok = (p) => C.mlPrecificar({ ...e, custo, precoManual: p }).atingiu;
    assert.ok(sugerido > 0 && ok(sugerido), String(custo));
    for (let c = Math.round(sugerido * 100) - 1; c > 0; c -= 3) assert.ok(!ok(c / 100), custo + ": " + c / 100);
  }
});

test("Mercado Livre: peso volumétrico e frete grátis rápido abaixo de R$ 79", () => {
  const e = { custo: 20, imposto: 0.05, margem: 0.15, peso: 400, comissaoClassico: 0.14, comissaoPremium: 0.19, precoManual: 60 };
  const r = (x) => C.mlPrecificar({ ...e, ...x });
  assert.equal(r({}).envio, 8.25);
  const caixa = r({ altura: 10, largura: 20, comprimento: 31 });
  assert.deepEqual([caixa.envio, caixa.peloVolume], [8.65, true]); // 1,033 kg
  assert.equal(r({ altura: 10, largura: 20, comprimento: 30 }).envio, 8.45); // 1 kg exato fica na faixa até 1 kg
  assert.equal(r({ altura: 10, largura: 20 }).envio, 8.25); // faltando medida, vale o peso
  assert.equal(r({ altura: 2, largura: 10, comprimento: 10 }).peloVolume, false);
  // o frete rápido custa a coluna de R$ 79 a R$ 99,99, sem o teto de metade do preço, e não muda nada a partir de R$ 79
  for (const p of [10, 18.99, 30, 78.99]) assert.equal(r({ precoManual: p, freteRapido: true }).envio, 13.85);
  for (const p of [79, 120, 300]) assert.equal(r({ precoManual: p, freteRapido: true }).envio, r({ precoManual: p }).envio);
  for (const custo of [1, 3, 10, 25, 40, 60]) {
    const x = { custo, freteRapido: true }, s = r({ ...x, precoManual: 0 }).sugerido;
    assert.ok(r({ ...x, precoManual: s }).atingiu, String(custo));
    for (let c = Math.round(s * 100) - 1; c > 0; c--) assert.ok(!r({ ...x, precoManual: c / 100 }).atingiu, custo + ": " + c / 100);
  }
});
