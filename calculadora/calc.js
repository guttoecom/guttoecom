// Calculadora gutto · regras copiadas célula a célula das planilhas da gutto.
// Shopee "Precificação Shopee" (aba Precificador), Shopee "Calculadora Reversa" (aba Calculadora)
// e "Precificação TikTok Shop" (abas Precificação e Taxas TikTok). Percentuais entram como fração (5% = 0.05).
(function (raiz) {
  const n = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

  /* ---------------- Shopee ---------------- */

  const shopeeFaixa = (p) =>
    p <= 79.99 ? "Até R$ 79,99" : p <= 99.99 ? "R$ 80 a R$ 99,99" : p <= 199.99 ? "R$ 100 a R$ 199,99" : "Acima de R$ 200";
  const shopeeComissao = (p) => (p <= 79.99 ? 0.2 : 0.14);
  // Taxa fixa por item. 1ª faixa = R$ 4,50 (definido pelo Bruno em 15/10; as planilhas tinham R$ 4 em algumas células).
  const TAXA_FIXA_FAIXA1 = 4.5;
  const shopeeTaxaFixa = (p) => (p <= 79.99 ? TAXA_FIXA_FAIXA1 : p <= 99.99 ? 16 : p <= 199.99 ? 20 : 26);

  /** Precificador: preço sugerido pela margem desejada e o resultado do preço usado (manual ou sugerido). */
  function shopeePrecificar(e) {
    const custo = n(e.custo), embalagem = n(e.embalagem), outros = n(e.outros);
    const imposto = n(e.imposto), lucroDesejado = n(e.lucro), roas = n(e.roas);
    const custos = custo + embalagem + outros; // I5
    const pctAds = roas > 0 ? 1 / roas : 0; // I6
    const pctAfiliado = e.afiliado ? n(e.afiliadoPct) : 0; // I7
    const d20 = 1 - 0.2 - imposto - pctAds - pctAfiliado - lucroDesejado; // I8
    const d14 = 1 - 0.14 - imposto - pctAds - pctAfiliado - lucroDesejado; // I9
    const p1 = (custos + TAXA_FIXA_FAIXA1) / d20; // I10
    const p2 = (custos + 16) / d14; // I11
    const p3 = (custos + 20) / d14; // I12
    const p4 = (custos + 26) / d14; // I13
    let sugerido; // F5
    if (d20 <= 0 || d14 <= 0) sugerido = 0;
    else if (p1 <= 79.99 && p1 > 0) sugerido = p1;
    else if (p2 >= 80 && p2 <= 99.99) sugerido = p2;
    else if (p3 >= 100 && p3 <= 199.99) sugerido = p3;
    else sugerido = p4;

    const manual = n(e.precoManual);
    const preco = manual > 0 ? manual : sugerido;
    const comissaoPct = shopeeComissao(preco); // F7
    const comissao = preco * comissaoPct;
    const taxaFixa = shopeeTaxaFixa(preco); // F8
    const ads = roas > 0 ? preco / roas : 0; // F9
    const afiliado = e.afiliado ? preco * n(e.afiliadoPct) : 0; // F10
    const impostoR = preco * imposto; // F11
    const liquido = preco - comissao - taxaFixa - ads - afiliado - impostoR; // F12
    const lucro = liquido - custo - embalagem - outros; // F13
    const margem = preco ? lucro / preco : 0; // F14
    return {
      sugerido, semPreco: d20 <= 0 || d14 <= 0, usandoManual: manual > 0, preco,
      faixa: shopeeFaixa(preco), comissaoPct, comissao, taxaFixa, ads, afiliado, imposto: impostoR,
      liquido, custos, lucro, margem, margemDesejada: lucroDesejado,
    };
  }

  // Faixas de preço da Shopee: [menor preço, maior preço]
  const SHOPEE_FAIXAS = [[0, 79.99], [80, 99.99], [100, 199.99], [200, Infinity]];

  /** Menor preço (em centavos cheios, a partir de `piso`) que paga os custos e a meta com a taxa da faixa em que ele cai. */
  function shopeeMinimo(fixos, qtd, imposto, piso) {
    if (!(qtd > 0)) return null;
    for (const [de, ate] of SHOPEE_FAIXAS) {
      if (ate < piso) continue;
      const den = qtd * (1 - shopeeComissao(de) - imposto);
      if (den <= 0) continue;
      const exato = (fixos + shopeeTaxaFixa(de) * qtd) / den;
      const p = Math.max(de, piso, Math.ceil(exato * 100 - 1e-6) / 100);
      if (p <= ate) return p;
    }
    return null;
  }

  /** Calculadora reversa: quanto sobra de um preço de venda (por pedido com N itens). */
  function shopeeReversa(e) {
    const preco = n(e.preco), qtd = n(e.qtd), imposto = n(e.imposto);
    const embalagem = n(e.embalagem), custo = n(e.custo), outros = n(e.outros), meta = n(e.meta);
    const bruto = preco * qtd;
    const comissaoPct = shopeeComissao(preco); // E5
    const comissao = preco * comissaoPct * qtd; // E6
    const taxaFixa = shopeeTaxaFixa(preco) * qtd; // E7
    const impostoR = preco * imposto * qtd; // E8
    const embalagemTotal = embalagem * qtd; // E9
    const custoTotal = custo * qtd; // E10
    const total = comissao + taxaFixa + impostoR + embalagemTotal + custoTotal + outros; // E12
    const liquido = bruto - comissao - taxaFixa - impostoR - embalagemTotal; // E13
    const lucro = bruto - total; // E14
    const margem = bruto === 0 ? 0 : lucro / bruto; // E15
    // Preço mínimo para a meta, com a taxa da faixa em que ele cai (a planilha, B13, usava sempre a faixa do preço informado).
    const fixos = meta + (embalagem + custo) * qtd + outros;
    const minimo = shopeeMinimo(fixos, qtd, imposto, 0);
    const bateuMeta = lucro >= meta - 1e-9;
    // Preço já acima do mínimo, mas numa faixa de taxa maior que come o lucro: de quanto para cima volta a bater a meta.
    const minimoAcima = !bateuMeta && minimo !== null && preco > minimo ? shopeeMinimo(fixos, qtd, imposto, preco) : null;
    const pct = (v) => (bruto === 0 ? 0 : v / bruto);
    return {
      bruto, faixa: shopeeFaixa(preco), comissaoPct, comissao, taxaFixa, imposto: impostoR,
      embalagem: embalagemTotal, custo: custoTotal, outros, total, liquido, lucro, margem, minimo, minimoAcima,
      bateuMeta, meta, pct,
    };
  }

  /* ---------------- TikTok Shop ---------------- */

  // Aba "Taxas TikTok": abaixo de R$ 50 e R$ 50 ou mais.
  const TIKTOK = {
    abaixo50: { comissao: 0.1, envio: 0.06, fixa: 4 },
    de50: { comissao: 0.06, envio: 0.06, fixa: 6 },
  };
  const tiktokTaxas = (p, freteGratis) => {
    const t = p < 50 ? TIKTOK.abaixo50 : TIKTOK.de50;
    return { faixa: p < 50 ? "Abaixo de R$ 50" : "R$ 50 ou mais", comissaoPct: t.comissao, envioPct: freteGratis ? t.envio : 0, fixa: t.fixa };
  };

  /** Precificação TikTok Shop: preço sugerido (B13) e resultado do preço praticado (B14). */
  function tiktokPrecificar(e) {
    const custos = n(e.custo) + n(e.embalagem) + n(e.frete) + n(e.outros); // SUM(B6:B8)+B11
    const imposto = n(e.imposto), margemDesejada = n(e.margem), afiliadoPct = n(e.afiliadoPct);
    const qtd = n(e.qtd);
    const a = TIKTOK.abaixo50, b = TIKTOK.de50;
    const envA = e.freteGratis ? a.envio : 0, envB = e.freteGratis ? b.envio : 0;
    const dA = 1 - a.comissao - envA - imposto - margemDesejada - afiliadoPct;
    const dB = 1 - b.comissao - envB - imposto - margemDesejada - afiliadoPct;
    let sugerido; // B13 (IFERROR → 0)
    if (dA === 0) sugerido = 0;
    else {
      const pA = (custos + a.fixa) / dA;
      if (pA < 50) sugerido = pA;
      else sugerido = dB === 0 ? 0 : Math.max(50, (custos + b.fixa) / dB);
    }
    const manual = n(e.precoManual);
    const preco = manual > 0 ? manual : sugerido; // B14
    const r = resultadoTiktok(preco, { custos, imposto, afiliadoPct, freteGratis: e.freteGratis });
    return {
      ...r, sugerido, semPreco: sugerido <= 0, usandoManual: manual > 0, margemDesejada,
      lucroTotal: r.lucro * qtd, // F18
      atingiu: r.margem >= margemDesejada, // F19
    };
  }

  function resultadoTiktok(preco, c) {
    const t = tiktokTaxas(preco, c.freteGratis);
    const comissao = preco * t.comissaoPct; // F9
    const envio = preco * t.envioPct; // F10
    const impostoR = preco * c.imposto; // F11
    const afiliado = preco * c.afiliadoPct; // B17
    const taxas = t.fixa + comissao + envio + impostoR + afiliado;
    const receita = preco - taxas; // F14
    const lucro = preco - (c.custos + taxas); // F15 (= B14 − F13)
    return {
      preco, faixa: t.faixa, comissaoPct: t.comissaoPct, envioPct: t.envioPct, taxaFixa: t.fixa,
      comissao, envio, imposto: impostoR, afiliado, custos: c.custos, custoTotal: c.custos + taxas,
      receita, lucro, margem: preco ? lucro / preco : 0, // F16 (IFERROR → 0)
    };
  }

  /** Comparativo rápido de preços (linhas 22–26 da aba Precificação). */
  function tiktokComparar(precos, e) {
    const c = { custos: n(e.custo) + n(e.embalagem) + n(e.frete) + n(e.outros), imposto: n(e.imposto), afiliadoPct: n(e.afiliadoPct), freteGratis: e.freteGratis };
    return precos.map((p) => resultadoTiktok(n(p), c));
  }

  /* ---------------- Mercado Livre ---------------- */

  // Custo de envio (Full, Coleta e Agências; reputação verde, MercadoLíder ou sem reputação), cobrado em toda venda.
  // Copiado em 04/12/2026 de https://www.mercadolivre.com.br/ajuda/40538
  const ML_FAIXAS = [[0, 18.99], [19, 48.99], [49, 78.99], [79, 99.99], [100, 119.99], [120, 149.99], [150, 199.99], [200, Infinity]];
  // [peso máximo em gramas, custo em cada faixa de preço acima]
  const ML_ENVIO = [
    [300, 5.65, 6.85, 8.15, 12.95, 14.95, 16.95, 19.05, 21.65],
    [500, 5.95, 6.95, 8.25, 13.85, 16.15, 18.15, 20.45, 23.25],
    [1000, 6.05, 7.15, 8.45, 14.45, 16.85, 19.05, 21.35, 24.45],
    [1500, 6.15, 7.35, 8.65, 14.75, 17.15, 19.45, 21.75, 25.45],
    [2000, 6.25, 7.45, 8.75, 15.05, 17.65, 19.85, 22.25, 25.55],
    [3000, 6.35, 8.65, 9.15, 16.45, 19.15, 21.65, 24.35, 27.05],
    [4000, 6.45, 8.75, 9.75, 17.85, 20.75, 23.35, 26.35, 29.25],
    [5000, 6.55, 8.85, 10.25, 19.75, 22.85, 26.05, 29.25, 32.45],
    [6000, 6.65, 8.95, 10.35, 25.95, 29.15, 33.35, 36.45, 40.85],
    [7000, 6.75, 9.05, 10.45, 27.55, 31.65, 36.75, 40.85, 45.25],
    [8000, 6.85, 9.25, 10.55, 29.45, 34.35, 39.25, 44.15, 49.35],
    [9000, 6.95, 9.35, 10.65, 30.25, 35.25, 40.35, 45.35, 50.75],
    [10000, 7.05, 9.45, 10.85, 38.25, 45.05, 51.95, 58.75, 65.85],
    [11000, 7.05, 9.65, 11.05, 41.65, 48.55, 55.45, 62.35, 69.35],
    [13000, 7.15, 10.05, 11.45, 42.55, 49.75, 56.85, 63.85, 70.95],
    [15000, 7.25, 10.25, 11.65, 45.55, 52.95, 60.55, 68.15, 75.65],
    [17000, 7.35, 10.45, 11.85, 48.95, 56.55, 64.05, 71.35, 79.35],
    [20000, 7.45, 10.65, 12.05, 55.15, 64.35, 73.55, 82.75, 91.95],
    [25000, 7.65, 11.05, 12.25, 64.55, 75.75, 85.45, 96.25, 106.85],
    [30000, 7.75, 11.25, 12.45, 66.45, 76.05, 86.25, 97.15, 107.85],
    [40000, 7.85, 11.45, 12.65, 68.35, 79.65, 89.75, 100.05, 107.95],
    [50000, 7.95, 11.65, 12.85, 70.95, 81.85, 92.85, 103.45, 111.65],
    [60000, 8.05, 11.85, 13.05, 75.55, 87.25, 99.05, 110.25, 119.05],
    [70000, 8.15, 12.05, 13.25, 80.95, 93.75, 105.95, 118.05, 127.45],
    [80000, 8.25, 12.25, 13.45, 84.65, 97.95, 110.75, 123.35, 133.15],
    [90000, 8.35, 12.45, 13.65, 94.05, 108.35, 122.95, 136.95, 147.85],
    [100000, 8.45, 12.65, 13.85, 107.45, 124.85, 140.45, 156.45, 168.85],
    [125000, 8.55, 12.85, 14.05, 120.15, 138.95, 156.95, 174.85, 188.85],
    [150000, 8.65, 12.85, 14.25, 127.45, 147.05, 166.55, 185.55, 200.35],
    [Infinity, 8.75, 12.85, 14.45, 167.05, 193.35, 218.45, 243.45, 262.85],
  ];
  const mlFaixa = (p) => { const i = ML_FAIXAS.findIndex(([, ate]) => p <= ate + 1e-9); return i < 0 ? ML_FAIXAS.length - 1 : i; };
  const mlLinha = (gramas) => ML_ENVIO.find(([ate]) => n(gramas) <= ate);
  // Frete grátis rápido é obrigatório a partir de R$ 79. Abaixo disso é opcional e custa o mesmo que de R$ 79 a R$ 99,99.
  const ML_RAPIDO = 3;
  const mlColuna = (i, rapido) => (rapido ? Math.max(i, ML_RAPIDO) : i);
  /** Peso volumétrico em gramas: altura × largura × comprimento (cm) ÷ 6.000 kg. Sem as três medidas, zero. */
  const mlPesoVolume = (a, l, c) => (n(a) > 0 && n(l) > 0 && n(c) > 0 ? Math.round((n(a) * n(l) * n(c) / 6) * 1000) / 1000 : 0);
  // ML_ENVIO é a tabela da reputação verde, MercadoLíder ou sem reputação, já com desconto: 30% abaixo de R$ 79 e 50% a partir daí.
  // Amarela: 20% e 40%. Laranja e vermelha: sem desconto. Confere célula a célula (calc.test.cjs) com as tabelas oficiais de 04/12/2026:
  // https://www.mercadolivre.com.br/ajuda/40545 e https://www.mercadolivre.com.br/ajuda/40547
  const ML_DESCONTO = { verde: [0.3, 0.5], amarela: [0.2, 0.4], vermelha: [0, 0] };
  /** Custo da tabela oficial para o peso, a faixa de preço (índice de ML_FAIXAS) e a reputação. */
  function mlTarifa(gramas, i, rapido, reputacao) {
    const col = mlColuna(i, rapido), verde = mlLinha(gramas)[col + 1], k = col < ML_RAPIDO ? 0 : 1;
    const d = ML_DESCONTO[reputacao] || ML_DESCONTO.verde;
    return Math.round((verde * (1 - d[k]) / (1 - ML_DESCONTO.verde[k])) * 100 + 1e-6) / 100;
  }
  /** Custo de envio de uma venda. Abaixo de R$ 19 é no máximo metade do preço (menos no frete grátis rápido). */
  function mlEnvio(preco, gramas, rapido, reputacao) {
    const i = mlFaixa(preco), valor = mlTarifa(gramas, i, rapido, reputacao);
    return i === 0 && !rapido ? Math.min(valor, preco / 2) : valor;
  }
  const mlTextoPeso = (gramas) => {
    const i = ML_ENVIO.indexOf(mlLinha(gramas)), kg = (g) => String(g / 1000).replace(".", ",");
    return i === 0 ? "Até 0,3 kg" : i === ML_ENVIO.length - 1 ? "Mais de 150 kg" : kg(ML_ENVIO[i - 1][0]) + " a " + kg(ML_ENVIO[i][0]) + " kg";
  };

  // Categorias selecionadas têm comissão menor de R$ 150 a R$ 700 (https://www.mercadolivre.com.br/ajuda/51251).
  const mlReduzida = (p) => p >= 150 && p <= 700;
  const mlComissao = (p, c) => (mlReduzida(p) ? c.comissaoReduzida : c.comissaoNormal);
  // As faixas de envio, com a última cortada onde a comissão reduzida acaba.
  const ML_TRECHOS = [...ML_FAIXAS.slice(0, -1), [200, 700], [700.01, Infinity]];

  /** Menor preço, em centavos cheios, que paga os custos, as taxas e a margem com o envio e a comissão da faixa em que ele cai. */
  function mlSugerido(c, margem) {
    const custos = c.custos;
    for (let i = 0; i < ML_TRECHOS.length; i++) {
      const [de, ate] = ML_TRECHOS[i], envio = mlTarifa(c.peso, Math.min(i, ML_FAIXAS.length - 1), c.rapido, c.reputacao);
      const sobra = 1 - mlComissao(de, c) - c.imposto - (c.roas > 0 ? 1 / c.roas : 0) - margem;
      if (!(sobra > 0)) continue;
      let exato = (custos + envio) / sobra;
      if (i === 0 && !c.rapido && sobra > 0.5) { // envio limitado à metade do preço
        const comTeto = custos / (sobra - 0.5);
        if (comTeto <= 2 * envio) exato = comTeto;
      }
      const p = Math.max(de, Math.ceil(exato * 100 - 1e-6) / 100);
      if (p <= ate) return p;
    }
    return 0;
  }

  function mlResultado(preco, c) {
    const comissaoPct = mlComissao(preco, c), comissao = preco * comissaoPct, envio = mlEnvio(preco, c.peso, c.rapido, c.reputacao), imposto = preco * c.imposto;
    const ads = c.roas > 0 ? preco / c.roas : 0;
    const liquido = preco - comissao - envio; // o que cai na conta
    const lucro = liquido - imposto - ads - c.custos;
    return { preco, comissaoPct, comissao, envio, imposto, ads, liquido, lucro, margem: preco ? lucro / preco : 0 };
  }

  /**
   * Precificador do Mercado Livre: preço sugerido pela margem e o resultado do preço usado (testado ou sugerido).
   * peso em gramas; altura, largura e comprimento em cm (opcionais): vale o maior entre o peso e o peso volumétrico.
   * reputacao: "verde" (padrão; também MercadoLíder e sem reputação), "amarela" ou "vermelha" (também laranja).
   * freteRapido: oferece frete grátis rápido também abaixo de R$ 79.
   * comissaoClassicoReduzida / comissaoPremiumReduzida (opcionais): a comissão da categoria de R$ 150 a R$ 700.
   */
  function mlPrecificar(e) {
    const pesoVolume = mlPesoVolume(e.altura, e.largura, e.comprimento);
    const c = {
      custos: n(e.custo) + n(e.embalagem) + n(e.outros), peso: Math.max(n(e.peso), pesoVolume), rapido: !!e.freteRapido, reputacao: e.reputacao, imposto: n(e.imposto), roas: n(e.roas),
      comissaoNormal: e.premium ? n(e.comissaoPremium) : n(e.comissaoClassico),
    };
    const reduzida = e.premium ? e.comissaoPremiumReduzida : e.comissaoClassicoReduzida;
    c.comissaoReduzida = typeof reduzida === "number" ? reduzida : c.comissaoNormal;
    const margemDesejada = n(e.margem);
    const sugerido = c.custos > 0 ? mlSugerido(c, margemDesejada) : 0;
    const manual = n(e.precoManual);
    const preco = manual > 0 ? manual : sugerido;
    const i = mlFaixa(preco), r = mlResultado(preco, c);
    // Logo acima do limite da faixa o envio sobe de uma vez: o preço mais alto da faixa de baixo pode dar mais lucro.
    let melhorAbaixo = null;
    for (let k = 0; k < i; k++) {
      const x = mlResultado(ML_FAIXAS[k][1], c);
      if (x.lucro > r.lucro + 0.005 && (!melhorAbaixo || x.lucro > melhorAbaixo.lucro)) melhorAbaixo = { preco: x.preco, lucro: x.lucro };
    }
    return {
      ...r, custos: c.custos, sugerido, semCusto: !(c.custos > 0), semPreco: c.custos > 0 && !(sugerido > 0),
      comissaoReduzida: r.comissaoPct !== c.comissaoNormal, usandoManual: manual > 0,
      margemDesejada, atingiu: r.margem >= margemDesejada - 1e-9, melhorAbaixo, faixaPeso: mlTextoPeso(c.peso),
      envioCheio: mlEnvio(preco, c.peso, c.rapido, "vermelha"), envioVerde: mlEnvio(preco, c.peso, c.rapido, "verde"),
      pesoVolume, peloVolume: pesoVolume > n(e.peso), rapidoOpcional: c.rapido && i < ML_RAPIDO,
      faixa: i === 0 ? "Até R$ 18,99" : i === ML_FAIXAS.length - 1 ? "R$ 200 ou mais" : "R$ " + ML_FAIXAS[i][0] + " a R$ " + String(ML_FAIXAS[i][1]).replace(".", ","),
    };
  }

  const api = { shopeePrecificar, shopeeReversa, tiktokPrecificar, tiktokComparar, shopeeFaixa, TIKTOK, mlPrecificar, mlEnvio, mlTarifa, ML_FAIXAS, ML_ENVIO };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else raiz.Calc = api;
})(typeof window !== "undefined" ? window : globalThis);
