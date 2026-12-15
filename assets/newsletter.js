/* Newsletter do The Welf Journal: formulário de inscrição e banner dos artigos (aparece depois de 30 s de leitura). */
(function () {
  var ESPERA_MS = 30000, SILENCIO_DIAS = 14;
  function guarda(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function utm() {
    var p = new URLSearchParams(location.search), o = { pagina: location.pathname.slice(0, 120) };
    ["utm_source", "utm_medium", "utm_campaign"].forEach(function (k) { if (p.get(k)) o[k] = p.get(k).slice(0, 80); });
    return o;
  }

  // Depois do cadastro, um botão leva direto à caixa de entrada da pessoa, já na busca pelo nosso e-mail:
  // metade de quem se cadastrava pelo site não achava a mensagem de confirmação (9 de 16 até 09/12/2026).
  function caixaDe(email) {
    var d = email.split("@")[1].toLowerCase(), de = "newsletter%40thewelfjournal.com.br";
    if (d === "gmail.com" || d === "googlemail.com") return ["Gmail", "https://mail.google.com/mail/u/0/#search/from%3A" + de + "+in%3Aanywhere+newer_than%3A1d"];
    if (/^(outlook|hotmail|live|msn)\./.test(d)) return ["Outlook", "https://outlook.live.com/mail/0/"];
    if (/^(yahoo|ymail)\./.test(d)) return ["Yahoo Mail", "https://mail.yahoo.com/d/search/keyword=from%253A" + de];
    if (d === "icloud.com" || d === "me.com") return ["iCloud Mail", "https://www.icloud.com/mail"];
    return null;
  }

  document.querySelectorAll("form[data-news]").forEach(function (f) {
    var st = f.querySelector(".form-status"), btn = f.querySelector("button[type=submit]");
    function msg(t, ok) { st.textContent = t; st.className = "form-status " + (ok ? "ok" : "erro"); st.hidden = false; }
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var email = String(f.elements["email"].value || "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { msg("Confira o e-mail: parece ter um erro de digitação.", false); f.elements["email"].focus(); return; }
      var aceite = f.querySelector(".news-aceite");
      btn.disabled = true; msg("Enviando…", true);
      fetch(f.getAttribute("data-api") + "/inscrever", {
        method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ email: email, origem: f.getAttribute("data-news"), utm: utm(),
          consentimento: aceite ? aceite.textContent.replace(/\s+/g, " ").trim() : "", site_url: f.elements["site_url"].value })
      }).then(function (r) { return r.json(); }).then(function (j) {
        if (j && j.ok) {
          guarda("twj_news", "inscrito");
          f.querySelectorAll("label, button, .news-aceite").forEach(function (el) { el.hidden = true; });
          msg("Quase lá. Mandamos um e-mail para " + email + ". Abra e toque em confirmar. Se não achar, olhe em Promoções ou no Spam.", true);
          var caixa = caixaDe(email);
          if (caixa) {
            var l = document.createElement("a");
            l.className = "botao"; l.href = caixa[1]; l.target = "_blank"; l.rel = "noopener"; l.textContent = "Abrir o " + caixa[0];
            var pl = document.createElement("p"); pl.className = "news-abrir"; pl.appendChild(l);
            st.parentNode.insertBefore(pl, st.nextSibling);
          }
        } else { msg((j && j.erro) || "Não deu certo. Tente de novo em alguns minutos.", false); }
      }).catch(function () { msg("Não deu certo. Tente de novo em alguns minutos.", false); })
        .then(function () { btn.disabled = false; });
    });
  });

  // Avisos da página /newsletter/ quando o link do e-mail não serve mais.
  var aviso = document.getElementById("news-aviso"), qual = new URLSearchParams(location.search).get("aviso");
  if (aviso && qual) {
    aviso.textContent = qual === "saiu" ? "Este e-mail saiu da lista. Para voltar, é só se cadastrar de novo aqui embaixo."
      : "Este link de confirmação não vale mais. Cadastre o e-mail de novo e a gente manda outro.";
    aviso.hidden = false;
  }

  // Banner: só em artigo, uma vez, depois de 30 s com a página visível.
  var b = document.getElementById("banner-news");
  if (!b || !/^\/artigos\/[^/]+\//.test(location.pathname)) return;
  if (guarda("twj_news") === "inscrito") return;
  if (document.getElementById("calculadora")) return; // a calculadora já pede o e-mail
  var fechou = Number(guarda("twj_news_fechou") || 0);
  if (fechou && Date.now() - fechou < SILENCIO_DIAS * 864e5) return;
  var visto = 0, ultimo = Date.now();
  var relogio = setInterval(function () {
    var t = Date.now();
    if (!document.hidden) visto += t - ultimo;
    ultimo = t;
    if (visto >= ESPERA_MS) { clearInterval(relogio); b.hidden = false; }
  }, 1000);
  b.querySelector(".banner-fechar").addEventListener("click", function () { b.hidden = true; guarda("twj_news_fechou", String(Date.now())); });
})();
