/* Newsletter do The Welf Journal: formulário de inscrição e banner dos artigos (aparece depois de 30 s de leitura). */
(function () {
  var ESPERA_MS = 30000, SILENCIO_DIAS = 14;
  function guarda(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function utm() {
    var p = new URLSearchParams(location.search), o = { pagina: location.pathname.slice(0, 120) };
    ["utm_source", "utm_medium", "utm_campaign"].forEach(function (k) { if (p.get(k)) o[k] = p.get(k).slice(0, 80); });
    return o;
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
