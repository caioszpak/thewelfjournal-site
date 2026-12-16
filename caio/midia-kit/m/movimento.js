// Movimentos da página ligados por atributos no HTML (data-...). Sem biblioteca.
// Uso: import { iniciarMovimento } from './movimento.js'; iniciarMovimento();
// Usa translate/scale/rotate (propriedades separadas), então não apaga o `transform` do seu CSS.
import { iniciarFundo } from './fundo.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const num = (v, padrao) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? padrao : Number(v));
const cria = (tag, className, textContent = '') => Object.assign(document.createElement(tag), { className, textContent });

export function iniciarMovimento(raiz = document) {
  const $$ = (s) => [...raiz.querySelectorAll(s)];
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const temMouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const fim = new AbortController();
  const ouvir = { passive: true, signal: fim.signal };
  const limpar = [];
  const observar = (els, aoVer, op) => {
    const io = new IntersectionObserver((ens) => ens.forEach((en) => aoVer(en, io)), op);
    els.forEach((el) => io.observe(el));
    limpar.push(() => io.disconnect());
  };

  // ---------- Fundos ----------
  const topo = raiz.querySelector('[data-topo]');
  const fundos = $$('canvas[data-fundo]').map((c) => ({
    noTopo: !!topo?.contains(c),
    canvas: c,
    api: iniciarFundo(c, { tipo: c.dataset.fundo, cores: c.dataset.cores?.split(','), velocidade: num(c.dataset.velocidade, 1), parado: calmo }),
  }));
  limpar.push(() => fundos.forEach((f) => f.api.destruir()));

  // ---------- Letras que entram uma a uma ----------
  $$('[data-letras]').forEach((el) => {
    if (el.querySelector('.mov-letra')) return;
    const texto = el.textContent.trim().replace(/\s+/g, ' ');
    const visual = cria('span', '');
    visual.setAttribute('aria-hidden', 'true');
    let i = 0;
    texto.split(' ').forEach((p, j) => {
      if (j) visual.append(' ');
      const palavra = cria('span', 'mov-palavra');
      for (const l of p) {
        const s = cria('span', 'mov-letra', l);
        s.style.setProperty('--i', i++);
        palavra.append(s);
      }
      visual.append(palavra);
    });
    el.replaceChildren(cria('span', 'mov-leitor', texto), visual); // leitor de tela lê o texto inteiro
  });

  // ---------- Entradas ----------
  $$('[data-escalonar]').forEach((g) => {
    const passo = num(g.dataset.escalonar, 90);
    [...g.children].forEach((f, i) => {
      f.setAttribute('data-sobe', '');
      f.style.setProperty('--d', `${Math.min(i, 8) * passo}ms`);
    });
  });
  observar($$('[data-sobe], [data-desenha], [data-letras]'), (en, io) => {
    if (en.isIntersecting) { en.target.classList.add('on'); io.unobserve(en.target); }
  });

  // ---------- Frase que acende palavra por palavra ----------
  const frases = $$('[data-foco]').map((el) => {
    if (!el.querySelector('.mov-foco')) {
      const nos = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) nos.push(w.currentNode);
      nos.forEach((no) => no.replaceWith(...no.textContent.split(/(\s+)/).filter(Boolean)
        .map((p) => (/^\s+$/.test(p) ? ' ' : cria('span', 'mov-foco', p)))));
    }
    return { el, palavras: [...el.querySelectorAll('.mov-foco')] };
  });
  if (calmo) frases.forEach((f) => f.palavras.forEach((p) => p.classList.add('on')));

  // ---------- Números que contam (o HTML já traz o número final) ----------
  if (!calmo) observar($$('[data-conta]'), (en, io) => {
    if (!en.isIntersecting) return;
    io.unobserve(en.target);
    const el = en.target, final = el.textContent.trim(), alvo = Number(final.replace(/\./g, ''));
    if (!Number.isInteger(alvo)) return;
    const pontos = final.includes('.'), t0 = performance.now(), dur = num(el.dataset.conta, 1200);
    const passo = (t) => {
      const p = fim.signal.aborted ? 1 : clamp((t - t0) / dur), v = Math.round(alvo * (1 - (1 - p) ** 3));
      el.textContent = p === 1 ? final : pontos ? v.toLocaleString('pt-BR') : String(v);
      if (p < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }, { threshold: 0.4 });

  // ---------- Rolagem e mouse ----------
  let mx = 0, my = 0, pendente = false;
  const cab = raiz.querySelector('[data-cabecalho]');
  const noTopo = (s) => (topo ? [...topo.querySelectorAll(s)] : []);
  const some = noTopo('[data-some]'), cresce = noTopo('[data-cresce]'), camadas = noTopo('[data-camada]');
  const paralaxe = $$('[data-paralaxe]');
  const grudado = topo?.dataset.topo === 'grudado';

  const quadro = () => {
    pendente = false;
    const alt = innerHeight, y = scrollY;
    const p = clamp(y / (alt * 0.85));
    const noFim = y + alt >= document.documentElement.scrollHeight - 4;
    // 1) medir tudo
    const medFrases = frases.map((f) => f.el.getBoundingClientRect());
    const medPar = paralaxe.map((el) => el.parentElement.getBoundingClientRect());
    const tampado = !!(grudado && topo.nextElementSibling && topo.nextElementSibling.getBoundingClientRect().top <= 0);
    // 2) escrever tudo
    cab?.classList.toggle('solido', y > alt * 0.6);
    fundos.forEach((f) => { if (f.noTopo) { f.api.intensidade(1 + p * 0.8); f.api.coberto(tampado); } });
    if (calmo) return;
    some.forEach((el) => {
      const v = num(el.dataset.some, 1.4);
      el.style.translate = `${(mx * 18).toFixed(1)}px calc(${(-p * 30).toFixed(2)}vh + ${(my * 10).toFixed(1)}px)`;
      el.style.opacity = clamp(1 - p * v).toFixed(3);
      el.style.visibility = p * v >= 1 ? 'hidden' : ''; // botão invisível não recebe clique nem foco
    });
    cresce.forEach((el) => {
      el.style.scale = (1 + p * num(el.dataset.cresce, 0.5)).toFixed(3);
      el.style.translate = `${(mx * -26).toFixed(1)}px ${(my * -20).toFixed(1)}px`;
      if (el.dataset.giro !== undefined) el.style.rotate = `${(y * num(el.dataset.giro, 0.12) + mx * 12).toFixed(1)}deg`;
    });
    camadas.forEach((el) => {
      const c = num(el.dataset.camada, 0.5);
      el.style.translate = `${(mx * 60 * c).toFixed(1)}px ${(my * 50 * c - y * c * 0.5).toFixed(1)}px`;
    });
    paralaxe.forEach((el, i) => {
      const r = medPar[i];
      if (r.bottom < 0 || r.top > alt) return;
      const q = (r.top + r.height / 2 - alt / 2) / (alt + r.height); // -0.5 a 0.5
      el.style.translate = `0 ${(q * r.height * num(el.dataset.paralaxe, 0.2)).toFixed(1)}px`;
    });
    frases.forEach((f, i) => {
      const r = medFrases[i];
      const acesas = Math.round((noFim ? 1 : clamp((alt * 0.85 - r.top) / (r.height + alt * 0.3))) * f.palavras.length);
      f.palavras.forEach((w, j) => w.classList.toggle('on', j < acesas));
    });
  };
  const pedir = () => { if (!pendente && !fim.signal.aborted) { pendente = true; requestAnimationFrame(quadro); } };
  addEventListener('scroll', pedir, ouvir);
  addEventListener('resize', pedir, ouvir);

  if (temMouse && !calmo) {
    topo?.addEventListener('pointermove', (ev) => {
      const r = topo.getBoundingClientRect();
      mx = (ev.clientX - r.left) / r.width - 0.5;
      my = (ev.clientY - r.top) / r.height - 0.5;
      pedir();
    }, ouvir);
    fundos.forEach((f) => (f.noTopo ? topo : f.canvas.parentElement).addEventListener('pointermove', (ev) => {
      const r = f.canvas.getBoundingClientRect();
      f.api.mouse((ev.clientX - r.left) / r.width, (ev.clientY - r.top) / r.height);
    }, ouvir));
    // Cartão que inclina
    $$('[data-inclina]').forEach((c) => {
      const g = num(c.dataset.inclina, 8);
      c.addEventListener('pointermove', (ev) => {
        const r = c.getBoundingClientRect();
        const x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5;
        c.style.setProperty('--rx', `${(-y * g * 0.75).toFixed(2)}deg`);
        c.style.setProperty('--ry', `${(x * g).toFixed(2)}deg`);
      }, ouvir);
      c.addEventListener('pointerleave', () => { c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); }, ouvir);
    });
  }
  quadro();

  // ---------- Faixa que anda sozinha e acelera com a rolagem ----------
  const faixas = $$('[data-faixa]').map((el) => {
    let grupo = el.querySelector('.mov-faixa__grupo');
    if (!grupo) {
      grupo = cria('div', 'mov-faixa__grupo');
      grupo.append(...el.childNodes);
      const trilho = cria('div', 'mov-faixa__trilho');
      trilho.append(grupo);
      el.append(trilho);
    }
    const f = { el, trilho: grupo.parentElement, dir: num(el.dataset.faixa, 1) < 0 ? -1 : 1, larg: 0, visivel: false };
    if (calmo) return f;
    const medir = () => {
      f.larg = grupo.offsetWidth;
      if (!f.larg) return;
      const precisa = Math.ceil(el.clientWidth / f.larg) + 1;
      while (f.trilho.children.length < precisa) {
        const c = grupo.cloneNode(true);
        c.setAttribute('aria-hidden', 'true');
        c.inert = true;
        f.trilho.append(c);
      }
    };
    const ro = new ResizeObserver(medir); // pega também a troca de fonte
    ro.observe(grupo);
    ro.observe(el);
    limpar.push(() => ro.disconnect());
    return f;
  });
  if (faixas.length && !calmo) {
    let id = 0, antes = 0, desloc = 0, vel = 0, yAntes = scrollY;
    const ativo = () => !document.hidden && !fim.signal.aborted && faixas.some((f) => f.visivel);
    const laco = (agora) => {
      const dt = Math.min((agora - (antes || agora)) / 1000, 0.1);
      antes = agora;
      const dy = Math.abs(scrollY - yAntes);
      yAntes = scrollY;
      if (dt) vel += ((dy / dt) * 0.25 - vel) * (1 - Math.exp(-5 * dt));
      desloc += (36 + Math.min(vel, 900)) * dt; // px por segundo: igual em tela de 60 e 120 Hz
      faixas.forEach((f) => {
        if (!f.visivel || !f.larg) return;
        const x = desloc % f.larg;
        f.trilho.style.translate = `${(f.dir > 0 ? -x : x - f.larg).toFixed(1)}px 0`;
      });
      id = ativo() ? requestAnimationFrame(laco) : 0;
    };
    const retomar = () => { if (!id && ativo()) { antes = 0; yAntes = scrollY; id = requestAnimationFrame(laco); } };
    observar(faixas.map((f) => f.el), (en) => { faixas.find((f) => f.el === en.target).visivel = en.isIntersecting; retomar(); });
    document.addEventListener('visibilitychange', retomar, ouvir);
    limpar.push(() => cancelAnimationFrame(id));
  }

  // ---------- Migalhas no clique ----------
  $$('[data-migalhas]').forEach((el) => el.addEventListener('click', () => {
    migalhas(el, { cores: el.dataset.migalhas ? el.dataset.migalhas.split(',') : undefined });
  }, ouvir));

  document.documentElement.classList.add('mov-pronto');
  return { calmo, fundos, destruir() { fim.abort(); limpar.forEach((f) => f()); } };
}

/** Pedacinhos que voam de um elemento (clique, item que entrou no carrinho). */
export function migalhas(el, { n = 14, cores } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = el.getBoundingClientRect(), lista = cores ?? [getComputedStyle(el).color];
  for (let i = 0; i < n; i++) {
    const m = cria('span', 'mov-migalha');
    const a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 90;
    m.style.left = `${r.left + r.width / 2}px`;
    m.style.top = `${r.top + r.height / 2}px`;
    m.style.background = lista[i % lista.length];
    document.body.append(m);
    m.animate([
      { transform: 'translate(-50%,-50%)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d + 40}px)) scale(.4) rotate(${Math.random() * 360}deg)`, opacity: 0 },
    ], { duration: 600 + Math.random() * 400, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => m.remove();
  }
}

/** Confeitos caindo dentro de um elemento (data comemorativa). Ele precisa de position e overflow: hidden. */
export function chuva(el, { n = 26, cores = ['#fff'] } = {}) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  el.style.setProperty('--queda', `${el.offsetHeight + 40}px`);
  for (let i = 0; i < n; i++) {
    const s = cria('i', 'mov-confeito');
    s.setAttribute('aria-hidden', 'true');
    s.style.cssText = `left:${(i * 37) % 100}%;background:${cores[i % cores.length]};animation-delay:${-((i * 0.73) % 9)}s;animation-duration:${7 + (i % 5) * 1.3}s`;
    el.append(s);
  }
}
