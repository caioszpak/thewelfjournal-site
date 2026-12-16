// Fundos vivos desenhados pela placa de vídeo (WebGL), sem biblioteca.
// Origem: aurora (site Boreal) e calda (site Belookie).
// Cuidados embutidos: resolução reduzida, pausa fora da tela / aba escondida / topo coberto,
// quadro parado com "reduzir movimento" e classe .sem-webgl no pai quando o aparelho não suporta.

const VERT = 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }';

// Disponível para todo fundo: r tamanho, t segundos, m mouse (0..1), f força do mouse (0..1),
// k intensidade (1 = normal), c0..c3 cores, h() sorteio, n() ruído, fbm() nuvem.
const BASE = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 r; uniform float t; uniform vec2 m; uniform float f; uniform float k;
uniform vec3 c0; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){
  vec2 i = floor(p), q = fract(p);
  q = q * q * (3.0 - 2.0 * q);
  return mix(mix(h(i), h(i + vec2(1.0, 0.0)), q.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), q.x), q.y);
}
float fbm(vec2 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++){ v += a * n(p); p = p * 2.02 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}
`;

// Cada fundo: cores padrão, inicio (segundo do quadro parado) e glsl com main().
export const FUNDOS = {
  // Cortinas de luz que ondulam. Cores: borda, meio, alto, céu.
  aurora: {
    cores: ['#4df2b8', '#619eff', '#b380ff', '#090f1a'],
    inicio: 30,
    glsl: `
void main(){
  vec2 uv = gl_FragCoord.xy / r;
  float x = uv.x * r.x / r.y;
  vec3 col = mix(c3, c3 * 0.2, uv.y);
  vec3 luz = vec3(0.0);
  for (int i = 0; i < 3; i++){
    float fi = float(i);
    float base = 0.50 + 0.11 * fi
               + 0.07 * sin(x * (1.1 + 0.3 * fi) + t * 0.12 + fi * 2.1)
               + 0.10 * (fbm(vec2(x * 0.9 + fi * 5.0 + t * 0.03, t * 0.05 + fi)) - 0.5);
    float d = uv.y - base;
    float cortina = smoothstep(-0.02, 0.025, d) * exp(-max(d, 0.0) * (3.4 - 0.7 * fi));
    float raios = 0.3 + 0.7 * fbm(vec2(x * 9.0 + fi * 13.0 - t * 0.22, t * 0.3 + fi));
    raios *= 0.45 + 0.55 * pow(0.5 + 0.5 * sin(x * 2.3 - t * (0.75 + 0.2 * fi) + fi * 1.7), 2.0);
    vec3 c = mix(c0, c1, smoothstep(0.0, 0.22, d));
    c = mix(c, c2, smoothstep(0.12, 0.45, d) * (0.4 + 0.3 * fi));
    luz += c * cortina * raios * (0.95 - 0.2 * fi);
  }
  col += luz * k;
  float s = h(floor(gl_FragCoord.xy / 1.2));
  col += vec3(step(0.9975, s)) * (0.55 + 0.45 * sin(t * 1.7 + s * 80.0)) * smoothstep(0.35, 0.9, uv.y) * 0.9;
  gl_FragColor = vec4(col, 1.0);
}`,
  },

  // Líquido grosso com brilho; o mouse empurra. Cores: fundo, médio, claro, cristas.
  calda: {
    cores: ['#2a0e0a', '#7a1b21', '#6a3418', '#d08a45'],
    inicio: 40,
    glsl: `
float calda(vec2 p){
  vec2 q = vec2(fbm(p + vec2(0.0, t * 0.05)), fbm(p + vec2(5.2, 1.3) - t * 0.04));
  vec2 w = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + t * 0.03), fbm(p + 3.0 * q + vec2(8.3, 2.8) - t * 0.035));
  return fbm(p + 2.6 * w);
}
void main(){
  vec2 uv = gl_FragCoord.xy / r;
  vec2 p = vec2(uv.x * r.x / r.y, uv.y) * 1.05;
  vec2 dm = p - vec2(m.x * r.x / r.y, m.y) * 1.05;
  p += 0.18 * normalize(dm + 0.0001) * exp(-dot(dm, dm) * 3.0) * f;
  p.y += t * 0.025;
  float e = 0.006;
  float a = calda(p), ax = calda(p + vec2(e, 0.0)), ay = calda(p + vec2(0.0, e));
  vec3 nrm = normalize(vec3((a - ax) / e * 0.045, (a - ay) / e * 0.045, 1.0));
  vec3 col = mix(c0, c1, smoothstep(0.28, 0.5, a));
  col = mix(col, c2, smoothstep(0.5, 0.64, a));
  col = mix(col, c3, smoothstep(0.64, 0.8, a) * 0.9);
  vec3 L = normalize(vec3(-0.45, 0.55, 0.7));
  float esp = pow(clamp(dot(reflect(-L, nrm), vec3(0.0, 0.0, 1.0)), 0.0, 1.0), 34.0);
  col *= 0.8 + 0.45 * clamp(dot(nrm, L), 0.0, 1.0);
  col += vec3(1.0, 0.88, 0.74) * esp * 0.75 * k;
  col *= 1.0 - 0.22 * pow(length(uv - 0.5) * 1.25, 2.0);
  gl_FragColor = vec4(col, 1.0);
}`,
  },
  // Tinta no papel (mídia kit TWJ): manchas de aquarela que se espalham devagar sobre creme.
  // Cores: papel, tinta 1, tinta 2, realce.
  tinta: {
    cores: ['#F7F0EA', '#B5764B', '#4F8F72', '#FFE680'],
    inicio: 25,
    glsl: `
void main(){
  vec2 uv = gl_FragCoord.xy / r;
  vec2 p = vec2(uv.x * r.x / r.y, uv.y) * 1.35;
  vec2 dm = p - vec2(m.x * r.x / r.y, m.y) * 1.35;
  p += 0.10 * normalize(dm + 0.0001) * exp(-dot(dm, dm) * 4.0) * f;
  vec2 q = vec2(fbm(p + vec2(0.0, t * 0.030)), fbm(p + vec2(5.2, 1.3) - t * 0.025));
  float a = fbm(p + 2.2 * q + vec2(t * 0.010, 0.0));
  float b = fbm(p * 0.8 + 2.0 * q.yx + vec2(8.3, 2.8) - t * 0.012);
  float lado = mix(0.30, 1.0, smoothstep(0.15, 0.95, uv.x)) * min(k, 1.35);
  vec3 col = c0;
  col = mix(col, c1, smoothstep(0.50, 0.72, a) * 0.40 * lado);
  col = mix(col, c1, smoothstep(0.47, 0.51, a) * (1.0 - smoothstep(0.51, 0.57, a)) * 0.10 * lado);
  col = mix(col, c2, smoothstep(0.52, 0.74, b) * 0.30 * lado);
  col = mix(col, c3, smoothstep(0.60, 0.80, fbm(p * 1.6 - q)) * 0.34 * lado);
  col -= (h(gl_FragCoord.xy) - 0.5) * 0.022;
  gl_FragColor = vec4(col, 1.0);
}`,
  },
};

const rgb = (hex) => { const v = parseInt(hex.trim().slice(1), 16); return [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; };

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{tipo?: string, cores?: string[], parado?: boolean, velocidade?: number, escala?: number, maximo?: number}} [op]
 *   cores: 4 cores #rrggbb. escala: fração da resolução da tela. maximo: teto de pixels no lado maior.
 */
export function iniciarFundo(canvas, op = {}) {
  const { tipo = 'aurora', parado = false, velocidade = 1, escala = 0.5, maximo = 1100 } = op;
  const fundo = FUNDOS[tipo];
  if (!fundo) throw new Error(`Fundo "${tipo}" não existe. Opções: ${Object.keys(FUNDOS).join(', ')}`);
  const cores = op.cores?.length === 4 ? op.cores : fundo.cores;

  let mx = 0.5, my = 0.5, alvoX = 0.5, alvoY = 0.5, forca = 0, alvoForca = 0;
  let k = 1, coberto = false, visivel = true, id = 0, anterior = 0, tempo = fundo.inicio;
  const fim = new AbortController();
  let obs, redesenhar = () => {}, retomar = () => {};
  const api = {
    mouse(x, y) { alvoX = x; alvoY = 1 - y; alvoForca = 1; },
    intensidade(v) { if (v !== k) { k = v; if (parado) redesenhar(); } },
    coberto(v) { if (v !== coberto) { coberto = v; retomar(); } },
    destruir() { fim.abort(); obs?.disconnect(); cancelAnimationFrame(id); visivel = false; },
  };

  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, powerPreference: 'low-power' });
  const semWebgl = () => { canvas.parentElement?.classList.add('sem-webgl'); return api; };
  if (!gl) return semWebgl();

  const U = {};
  const preparar = () => {
    const prog = gl.createProgram();
    for (const [tipoSh, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, BASE + fundo.glsl]]) {
      const s = gl.createShader(tipoSh);
      gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(`[fundo ${tipo}]`, gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const u of ['r', 't', 'm', 'f', 'k', 'c0', 'c1', 'c2', 'c3']) U[u] = gl.getUniformLocation(prog, u);
    cores.forEach((c, i) => gl.uniform3fv(U[`c${i}`], rgb(c)));
    return true;
  };
  if (!preparar()) return semWebgl();

  redesenhar = () => {
    gl.uniform2f(U.r, canvas.width, canvas.height);
    gl.uniform1f(U.t, tempo);
    gl.uniform2f(U.m, mx, my);
    gl.uniform1f(U.f, forca);
    gl.uniform1f(U.k, k);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const ajustar = () => {
    const w = canvas.clientWidth, a = canvas.clientHeight;
    const e = Math.min(Math.min(devicePixelRatio || 1, 2) * escala, maximo / Math.max(w, a, 1));
    canvas.width = Math.max(2, Math.round(w * e));
    canvas.height = Math.max(2, Math.round(a * e));
    gl.viewport(0, 0, canvas.width, canvas.height);
    redesenhar();
  };
  ajustar();
  const ouvir = { signal: fim.signal };
  addEventListener('resize', ajustar, ouvir);
  canvas.addEventListener('webglcontextlost', (ev) => ev.preventDefault(), ouvir);
  canvas.addEventListener('webglcontextrestored', () => { if (preparar()) ajustar(); }, ouvir);
  if (parado) return api;

  const ativo = () => visivel && !coberto && !document.hidden;
  const laco = (agora) => {
    const dt = Math.min((agora - (anterior || agora)) / 1000, 0.1); // volta da pausa sem pulo
    anterior = agora;
    tempo += dt * velocidade;
    mx += (alvoX - mx) * 0.05; my += (alvoY - my) * 0.05;
    forca += (alvoForca - forca) * 0.04; alvoForca *= 0.985;
    redesenhar();
    id = ativo() ? requestAnimationFrame(laco) : 0;
  };
  retomar = () => { if (!id && ativo()) { anterior = 0; id = requestAnimationFrame(laco); } };
  obs = new IntersectionObserver((ens) => { visivel = ens[ens.length - 1].isIntersecting; retomar(); });
  obs.observe(canvas);
  document.addEventListener('visibilitychange', retomar, ouvir);
  retomar();
  return api;
}
