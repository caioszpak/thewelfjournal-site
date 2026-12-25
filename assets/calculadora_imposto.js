/* Calculadora do imposto do médico em 2027 (15/12/2026).
   Contas: LC 214/2025 (arts. 12, 47, 130, 131, 133, 261, 344, 347 e Anexos XX e XXII), LC 123/2006 (art. 18, §§ 5º-J e 5º-M)
   e Resolução do Senado 61/2026 (CBS de referência de 10,5% em 2027; alíquota-padrão de 10,4%).
   Os valores ficam no navegador: só o e-mail da inscrição sai daqui. */
(function (raiz) {
  "use strict";
  var PADRAO = { cbs: 0.104, ibs: 0.001 };
  function corte(p) { return { cbs: PADRAO.cbs * (1 - p), ibs: PADRAO.ibs * (1 - p) }; }
  var SAUDE = corte(0.6), ALUGUEL = corte(0.7);
  var PIS_COFINS = 0.0365, LIMITE_SIMPLES = 3600000;

  // [teto da receita em 12 meses, alíquota nominal, valor a deduzir, parcela da CBS, parcela do IBS], anos 2027 e 2028
  var ANEXOS = {
    III: [[180000, 0.06, 0, 0.1543, 0.0017], [360000, 0.112, 9360, 0.1691, 0.0019], [720000, 0.135, 17640, 0.1641, 0.0019],
      [1800000, 0.16, 35640, 0.1641, 0.0019], [3600000, 0.21, 125640, 0.1543, 0.0017]],
    V: [[180000, 0.155, 0, 0.1696, 0.0019], [360000, 0.18, 4500, 0.1696, 0.0019], [720000, 0.195, 9900, 0.1795, 0.002],
      [1800000, 0.205, 17100, 0.1894, 0.0021], [3600000, 0.23, 62100, 0.1696, 0.0019]]
  };

  // Imposto contido num valor total pago (o imposto novo é somado ao preço, então sai de dentro do total assim).
  function contido(total, a) {
    var base = total / (1 + a.cbs + a.ibs);
    return { cbs: base * a.cbs, ibs: base * a.ibs };
  }
  function soma() {
    return Array.prototype.reduce.call(arguments, function (x, y) { return { cbs: x.cbs + y.cbs, ibs: x.ibs + y.ibs }; }, { cbs: 0, ibs: 0 });
  }

  function regimeRegular(d) {
    var debito = soma(contido(d.receita * d.saude, SAUDE), contido(d.receita * (1 - d.saude), PADRAO));
    var credito = soma(contido(d.comum, PADRAO), contido(d.material, SAUDE), contido(d.aluguel, ALUGUEL));
    // Crédito de CBS só abate CBS, e crédito de IBS só abate IBS (art. 47, § 1º, I).
    var cbs = Math.max(0, debito.cbs - credito.cbs), ibs = Math.max(0, debito.ibs - credito.ibs);
    return { debito: debito.cbs + debito.ibs, credito: credito.cbs + credito.ibs, pagar: cbs + ibs,
      sobra: Math.max(0, credito.cbs - debito.cbs) + Math.max(0, credito.ibs - debito.ibs) };
  }

  function simples(d) {
    var rbt = d.receita * 12;
    if (!(rbt > 0) || rbt > LIMITE_SIMPLES) return null;
    var anexo = d.folha / d.receita >= 0.28 ? "III" : "V";
    var f = ANEXOS[anexo].filter(function (x) { return rbt <= x[0]; })[0];
    var efetiva = (rbt * f[1] - f[2]) / rbt, novos = efetiva * (f[3] + f[4]);
    // 5ª faixa do Anexo III: ISS fica fixo em 5% e o resto é repartido (nota do Anexo XX).
    if (anexo === "III" && f[0] === 3600000 && efetiva > 0.1492537) novos = (efetiva - 0.05) * (0.232 + 0.0026);
    return { anexo: anexo, efetiva: efetiva, das: d.receita * efetiva, novos: d.receita * novos };
  }

  function calcular(d) {
    var r = { regime: d.regime, regular: regimeRegular(d) };
    if (d.regime === "presumido") { r.hoje = d.receita * PIS_COFINS; r.em2027 = r.regular.pagar; }
    else if (d.regime === "autonomo") { r.hoje = 0; r.em2027 = r.regular.pagar; }
    else {
      r.simples = simples(d);
      if (!r.simples) return { erro: "limite" };
      r.hoje = r.simples.das; r.em2027 = r.simples.das;
      r.hibrido = r.simples.das - r.simples.novos + r.regular.pagar;
      r.creditoDentro = r.simples.novos * d.empresas;
    }
    r.creditoFora = r.regular.debito * d.empresas;
    r.diferenca = r.em2027 - r.hoje;
    return r;
  }

  if (typeof module !== "undefined" && module.exports) { module.exports = { calcular: calcular }; return; }

  var caixa = document.getElementById("calculadora");
  if (!caixa) return;
  var f = caixa.querySelector("form[data-calc]"), porta = caixa.querySelector("form[data-calc-news]");
  var saida = caixa.querySelector(".calc-saida"), curtir = caixa.querySelector(".calc-curtir"), falhas = 0;
  var erro = f.querySelector(".form-status"), stNews = porta.querySelector(".form-status");

  function inscrito(v) {
    try { if (v) localStorage.setItem("twj_news", "inscrito"); return localStorage.getItem("twj_news") === "inscrito"; } catch (e) { return false; }
  }
  function reais(n) { return "R$ " + Math.round(n).toLocaleString("pt-BR"); }
  // Aceita "30000", "30.000", "30.000,50" e "R$ 30 mil" vira erro, não número errado.
  function numero(nome, rotulo, max) {
    var t = String(f.elements[nome].value || "").replace(/R\$|%|\s/g, "");
    if (!t) return 0;
    if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(t)) throw { campo: nome, texto: "Confira o campo " + rotulo + ": use só números, como 30.000." };
    var n = Number(t.replace(/\./g, "").replace(",", "."));
    if (max !== undefined && n > max) throw { campo: nome, texto: "O campo " + rotulo + " vai de 0 a " + max + "." };
    return n;
  }
  function ler() {
    var d = { regime: f.elements.regime.value, receita: numero("receita", "faturamento"), folha: numero("folha", "folha"),
      comum: numero("comum", "compras comuns"), material: numero("material", "material e remédio"), aluguel: numero("aluguel", "aluguel"),
      empresas: numero("empresas", "hospitais e empresas", 100) / 100, saude: 1 - numero("fora", "serviços fora da lista", 100) / 100 };
    if (!d.receita) throw { campo: "receita", texto: "Preencha quanto você fatura por mês." };
    return d;
  }
  function el(tag, texto, classe) { var e = document.createElement(tag); if (texto) e.textContent = texto; if (classe) e.className = classe; return e; }
  function linha(tb, a, b, forte) { var tr = el("tr"), th = el("th", a), td = el("td", b); th.scope = "row"; if (forte) tr.className = "forte"; tr.appendChild(th); tr.appendChild(td); tb.appendChild(tr); }

  function mostrar(d) {
    var r = calcular(d), corpo = saida.querySelector(".calc-resultado");
    corpo.textContent = "";
    if (r.erro) { corpo.appendChild(el("p", "Esta calculadora cobre empresas do Simples com até R$ 3,6 milhões por ano. Acima disso, o ISS sai da guia única e a conta é outra: peça a simulação ao contador.")); }
    else {
      var t = el("table"), tb = el("tbody"), frases = [], dif = Math.round(r.em2027) - Math.round(r.hoje);
      if (d.regime === "simples") {
        corpo.appendChild(el("p", "Sua guia do Simples fica em cerca de " + reais(r.em2027) + " por mês, igual a hoje.", "calc-numero"));
        linha(tb, "Tabela usada", "Anexo " + r.simples.anexo + ", alíquota de " + (r.simples.efetiva * 100).toFixed(2).replace(".", ",") + "%");
        linha(tb, "Guia do Simples hoje", reais(r.hoje));
        linha(tb, "Guia do Simples em 2027", reais(r.em2027), true);
        linha(tb, "CBS e IBS que já estão dentro dela", reais(r.simples.novos));
        linha(tb, "Se pagasse CBS e IBS por fora (guia menor + imposto à parte)", reais(r.hibrido), true);
        var dh = Math.round(r.hibrido) - Math.round(r.em2027);
        frases.push(dh > 0 ? "Pagar por fora custaria " + reais(dh) + " a mais por mês, com as compras que você informou."
          : dh < 0 ? "Pagar por fora custaria " + reais(-dh) + " a menos por mês, com as compras que você informou. Confirme com o contador antes da próxima janela de opção, em março de 2027."
            : "Pagar por dentro ou por fora daria praticamente o mesmo valor.");
        if (d.empresas > 0) frases.push("Para o hospital ou a empresa que contrata você, o crédito seria de até " + reais(r.creditoDentro) + " por mês com você dentro da guia, e de até " + reais(r.creditoFora) + " por fora. É esse ponto que pode aparecer na negociação.");
        if (r.simples.anexo === "V") frases.push("A folha informada, com pró-labore, ficou abaixo de 28% do faturamento. Por isso a conta usou o Anexo V, que é mais caro. Vale conferir esse número.");
      } else {
        corpo.appendChild(el("p", dif > 0 ? "Cerca de " + reais(dif) + " a mais por mês em 2027." : dif < 0 ? "Cerca de " + reais(-dif) + " a menos por mês em 2027." : "Praticamente o mesmo valor em 2027.", "calc-numero"));
        linha(tb, d.regime === "presumido" ? "PIS e Cofins hoje" : "PIS e Cofins hoje (pessoa física não paga sobre a consulta)", reais(r.hoje));
        linha(tb, "CBS e IBS em 2027, antes dos créditos", reais(r.regular.debito));
        linha(tb, "Créditos das suas compras", "menos " + reais(r.regular.credito));
        linha(tb, "CBS e IBS a pagar", reais(r.em2027), true);
        if (r.regular.sobra > 0.5) frases.push("Suas compras geram mais crédito do que o imposto do mês. A sobra, de cerca de " + reais(r.regular.sobra) + ", não é descontada desta conta.");
        if (d.empresas > 0) frases.push("O hospital ou a empresa que contrata você poderia aproveitar até " + reais(r.creditoFora) + " por mês de crédito com as suas notas.");
        if (d.regime === "autonomo") frases.push("Como autônomo, você também passa a precisar de CNPJ e de nota fiscal. A Receita deu até 28 de fevereiro para regularizar o CNPJ. O imposto de renda continua no CPF.");
      }
      t.appendChild(tb); corpo.appendChild(t);
      frases.forEach(function (x) { corpo.appendChild(el("p", x)); });
    }
    porta.hidden = true; saida.hidden = false;
    saida.focus({ preventScroll: true }); saida.scrollIntoView({ block: "start", behavior: "smooth" });
    if (!r.erro) setTimeout(function () { curtir.hidden = false; }, 4000);
  }

  var dados = null;
  f.addEventListener("input", function () { saida.hidden = true; });
  f.addEventListener("change", function () {
    f.querySelector("[data-so-simples]").hidden = f.elements.regime.value !== "simples";
  });
  f.querySelector("[data-so-simples]").hidden = f.elements.regime.value !== "simples";
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    try { dados = ler(); } catch (x) {
      if (!x.campo) throw x;
      erro.textContent = x.texto; erro.className = "form-status erro"; erro.hidden = false;
      var det = f.elements[x.campo].closest("details"); if (det) det.open = true;
      f.elements[x.campo].focus(); return;
    }
    erro.hidden = true;
    if (inscrito()) { mostrar(dados); return; }
    porta.hidden = false; porta.scrollIntoView({ block: "center", behavior: "smooth" }); porta.elements.email.focus({ preventScroll: true });
  });

  porta.addEventListener("submit", function (e) {
    e.preventDefault();
    var email = String(porta.elements.email.value || "").trim(), btn = porta.querySelector("button");
    function msg(t) { stNews.textContent = t; stNews.className = "form-status erro"; stNews.hidden = false; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { msg("Confira o e-mail: parece ter um erro de digitação."); porta.elements.email.focus(); return; }
    btn.disabled = true; stNews.hidden = true;
    var aviso = saida.querySelector(".calc-confirme");
    fetch(porta.getAttribute("data-api") + "/inscrever", {
      method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ email: email, origem: "site_pagina", site_url: porta.elements.site_url.value,
        utm: { pagina: location.pathname.slice(0, 120), utm_source: "blog", utm_medium: "calculadora", utm_campaign: "imposto_medico_2027" },
        consentimento: porta.querySelector(".news-aceite").textContent.replace(/\s+/g, " ").trim() })
    }).then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); }).then(function (x) {
      if (x.j && x.j.ok) {
        inscrito(true);
        aviso.textContent = "Mandamos um e-mail para " + email + ". Abra e toque em confirmar para entrar na newsletter. Se já confirmou antes, não precisa fazer nada."; aviso.hidden = false;
        mostrar(dados); return;
      }
      if (x.s === 400) { msg(x.j.erro || "Confira o e-mail."); return; }
      throw new Error("cadastro " + x.s);
    }).catch(function () {
      // Falha nossa não prende o resultado de quem tentou se inscrever (rede de hospital divide o mesmo limite diário).
      falhas += 1;
      if (falhas < 2) { msg("O cadastro não respondeu. Tente mais uma vez."); return; }
      aviso.textContent = "O cadastro na newsletter não funcionou agora, mas o seu resultado está aqui."; aviso.hidden = false;
      mostrar(dados);
    }).then(function () { btn.disabled = false; });
  });
})(this);
