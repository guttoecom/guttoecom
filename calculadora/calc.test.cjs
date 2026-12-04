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

// Copiadas em 04/12/2026: amarela (mercadolivre.com.br/ajuda/40545) e laranja ou vermelha (mercadolivre.com.br/ajuda/40547).
const ML_OFICIAL = {
  amarela: "6.46;7.83;9.31;15.54;17.94;20.34;22.86;25.98|6.80;7.94;9.43;16.62;19.38;21.78;24.54;27.90|6.91;8.17;9.66;17.34;20.22;22.86;25.62;29.34|7.03;8.40;9.89;17.70;20.58;23.34;26.10;30.54|7.14;8.51;10.00;18.06;21.18;23.82;26.70;30.66|7.26;9.89;10.46;19.74;22.98;25.98;29.22;32.46|7.37;10.00;11.14;21.42;24.90;28.02;31.62;35.10|7.49;10.11;11.71;23.70;27.42;31.26;35.10;38.94|7.60;10.23;11.83;31.14;34.98;40.02;43.74;49.02|7.71;10.34;11.94;33.06;37.98;44.10;49.02;54.30|7.83;10.57;12.06;35.34;41.22;47.10;52.98;59.22|7.94;10.69;12.17;36.30;42.30;48.42;54.42;60.90|8.06;10.80;12.40;45.90;54.06;62.34;70.50;79.02|8.06;11.03;12.63;49.98;58.26;66.54;74.82;83.22|8.17;11.49;13.09;51.06;59.70;68.22;76.62;85.14|8.29;11.71;13.31;54.66;63.54;72.66;81.78;90.78|8.40;11.94;13.54;58.74;67.86;76.86;85.62;95.22|8.51;12.17;13.77;66.18;77.22;88.26;99.30;110.34|8.74;12.63;14.00;77.46;90.90;102.54;115.50;128.22|8.86;12.86;14.23;79.74;91.26;103.50;116.58;129.42|8.97;13.09;14.46;82.02;95.58;107.70;120.06;129.54|9.09;13.31;14.69;85.14;98.22;111.42;124.14;133.98|9.20;13.54;14.91;90.66;104.70;118.86;132.30;142.86|9.31;13.77;15.14;97.14;112.50;127.14;141.66;152.94|9.43;14.00;15.37;101.58;117.54;132.90;148.02;159.78|9.54;14.23;15.60;112.86;130.02;147.54;164.34;177.42|9.66;14.46;15.83;128.94;149.82;168.54;187.74;202.62|9.77;14.69;16.06;144.18;166.74;188.34;209.82;226.62|9.89;14.69;16.29;152.94;176.46;199.86;222.66;240.42|10.00;14.69;16.51;200.46;232.02;262.14;292.14;315.42",
  vermelha: "8.07;9.79;11.64;25.90;29.90;33.90;38.10;43.30|8.50;9.93;11.79;27.70;32.30;36.30;40.90;46.50|8.64;10.21;12.07;28.90;33.70;38.10;42.70;48.90|8.79;10.50;12.36;29.50;34.30;38.90;43.50;50.90|8.93;10.64;12.50;30.10;35.30;39.70;44.50;51.10|9.07;12.36;13.07;32.90;38.30;43.30;48.70;54.10|9.21;12.50;13.93;35.70;41.50;46.70;52.70;58.50|9.36;12.64;14.64;39.50;45.70;52.10;58.50;64.90|9.50;12.79;14.79;51.90;58.30;66.70;72.90;81.70|9.64;12.93;14.93;55.10;63.30;73.50;81.70;90.50|9.79;13.21;15.07;58.90;68.70;78.50;88.30;98.70|9.93;13.36;15.21;60.50;70.50;80.70;90.70;101.50|10.07;13.50;15.50;76.50;90.10;103.90;117.50;131.70|10.07;13.79;15.79;83.30;97.10;110.90;124.70;138.70|10.21;14.36;16.36;85.10;99.50;113.70;127.70;141.90|10.36;14.64;16.64;91.10;105.90;121.10;136.30;151.30|10.50;14.93;16.93;97.90;113.10;128.10;142.70;158.70|10.64;15.21;17.21;110.30;128.70;147.10;165.50;183.90|10.93;15.79;17.50;129.10;151.50;170.90;192.50;213.70|11.07;16.07;17.79;132.90;152.10;172.50;194.30;215.70|11.21;16.36;18.07;136.70;159.30;179.50;200.10;215.90|11.36;16.64;18.36;141.90;163.70;185.70;206.90;223.30|11.50;16.93;18.64;151.10;174.50;198.10;220.50;238.10|11.64;17.21;18.93;161.90;187.50;211.90;236.10;254.90|11.79;17.50;19.21;169.30;195.90;221.50;246.70;266.30|11.93;17.79;19.50;188.10;216.70;245.90;273.90;295.70|12.07;18.07;19.79;214.90;249.70;280.90;312.90;337.70|12.21;18.36;20.07;240.30;277.90;313.90;349.70;377.70|12.36;18.36;20.36;254.90;294.10;333.10;371.10;400.70|12.50;18.36;20.64;334.10;386.70;436.90;486.90;525.70",
};
test("Mercado Livre: custo de envio por reputação igual às tabelas oficiais", () => {
  const g = (l) => Math.min(l[0], 200000); // a última linha é "mais de 150 kg"
  for (const [rep, txt] of Object.entries(ML_OFICIAL)) {
    const linhas = txt.split("|").map((l) => l.split(";").map(Number));
    assert.equal(linhas.length, C.ML_ENVIO.length);
    linhas.forEach((l, k) => l.forEach((valor, i) => assert.equal(C.mlTarifa(g(C.ML_ENVIO[k]), i, false, rep), valor, rep + " linha " + k + " coluna " + i)));
    linhas.forEach((l, k) => assert.equal(C.mlEnvio(50, g(C.ML_ENVIO[k]), true, rep), l[3])); // frete rápido abaixo de R$ 79
  }
  C.ML_ENVIO.forEach((l) => l.slice(1).forEach((valor, i) => { assert.equal(C.mlTarifa(g(l), i, false, "verde"), valor); assert.equal(C.mlTarifa(g(l), i), valor); }));
  assert.equal(C.mlEnvio(10, 300, false, "vermelha"), 5); // teto de metade do preço
});

test("Mercado Livre: preço sugerido é o menor que bate a margem em cada reputação", () => {
  for (const reputacao of ["verde", "amarela", "vermelha"]) for (const custo of [1, 4, 12, 30, 45, 70, 110]) {
    const e = { custo, peso: 400, imposto: 0.05, margem: 0.15, comissaoClassico: 0.14, reputacao };
    const { sugerido } = C.mlPrecificar(e), ok = (p) => C.mlPrecificar({ ...e, precoManual: p }).atingiu;
    assert.ok(sugerido > 0 && ok(sugerido), reputacao + " " + custo);
    for (let c = Math.round(sugerido * 100) - 1; c > 0; c--) assert.ok(!ok(c / 100), reputacao + " " + custo + ": " + c / 100);
  }
});
