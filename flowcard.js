/*
 * haiku-power-flow-card v3 — carte Lovelace Home Assistant.
 *
 * Rendu : bloc MultiPlus unique (mono / tri), bloc MPPT (1 à 4 trackers),
 * détail par phase L1/L2/L3 + Total, couplage série / parallèle (//),
 * µ-onduleurs sur AC in 1 / AC out 1 / AC out 2, groupe électrogène sur
 * AC in 1 ou AC in 2, AC out 2 (non protégé), batterie optionnelle.
 *
 * Les valeurs viennent des entités Home Assistant (hass.states). Aucun
 * calcul de puissance n'est imposé : seules les entités déclarées sont
 * affichées (le total Victron peut être la somme des unités ou une entité).
 */

const COLORS = {
  grid: 'var(--grid)', generator: 'var(--generator)', pv: 'var(--pv)', battery: 'var(--battery)',
  house: 'var(--house)', ev: 'var(--ev)', load: 'var(--load)', inverter: 'var(--inverter)',
};
const ICONS = {
  grid: 'i-grid', generator: 'i-generator', pv: 'i-pv', battery: 'i-battery',
  house: 'i-house', ev: 'i-ev', load: 'i-load', mppt: 'i-mppt', inverter: 'i-inverter',
};
const SUBS = {
  grid: 'import / export', generator: 'groupe', pv: 'PV',
  house: 'consommation', ev: 'charge', load: 'consommation',
};
// Disposition compacte (760 unités de large) : dans une colonne HA (~740 px)
// l'échelle reste ~1:1 et les textes restent lisibles.
const L = {
  leftX: 6, boxW: 142, boxH: 70,
  busInX: 190, busOutX: 562,
  invX: 244, invW: 232,
  entityRight: 148, entityLeft: 606,
  canvasW: 760,
};
const VICTRON = {
  mono: { tag: 'mono', rows: ['P'] },
  tri: { tag: 'triphasé', rows: ['L1', 'L2', 'L3'] },
};

const STYLES = `
  :host {
    display: block;
    --grid: #4fc3f7;
    --generator: #ffb74d;
    --pv: #ffd54f;
    --battery: #81c784;
    --house: #90caf9;
    --ev: #4db6ac;
    --load: #ef9a9a;
    --inverter: #ba68c8;
    --auxdc: #ff8a65;
    --text: var(--primary-text-color, #e6edf3);
    --muted: var(--secondary-text-color, #8b98a5);
    --node: var(--secondary-background-color, #1b232d);
    --border: var(--divider-color, #2c3743);
  }
  ha-card {
    display: block;
    overflow: hidden;
    background: var(--ha-card-background, var(--card-background-color, #11161d));
    color: var(--text);
    border-radius: var(--ha-card-border-radius, 12px);
    font-family: var(--paper-font-body1_-_font-family, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif);
  }
  .header { padding: 12px 16px 0; }
  .title { font-size: 16px; font-weight: 600; }
  .scene { position: relative; padding: 6px 10px 12px; overflow-x: auto; }
  .scene svg { display: block; width: 100%; height: auto; }

  .bus-label { fill: var(--muted); font-size: 12px; font-weight: 600; letter-spacing: .6px; text-transform: uppercase; }
  .net-label { fill: var(--muted); font-size: 11px; font-weight: 600; }
  .badge-label { fill: var(--house); font-size: 10px; font-weight: 600; letter-spacing: .3px; text-transform: uppercase; }
  .badge-label.warn { fill: var(--muted); }
  .box { fill: var(--node); stroke: var(--border); stroke-width: 1; }
  .box-title { fill: var(--text); font-size: 15px; font-weight: 600; }
  .box-sub { fill: var(--muted); font-size: 10px; letter-spacing: .5px; text-transform: uppercase; }
  .box-value { font-size: 15px; font-weight: 600; }
  .inv { fill: var(--node); stroke: var(--inverter); stroke-width: 1.5; }
  .inv-title { fill: var(--text); font-size: 17px; font-weight: 600; }
  .inv-cfg { fill: var(--inverter); font-size: 10.5px; font-weight: 600; letter-spacing: .4px; text-transform: uppercase; }
  .inv-source { fill: var(--muted); font-size: 10px; }
  .inv-row-label { fill: var(--muted); font-size: 12px; letter-spacing: .6px; text-transform: uppercase; }
  .inv-row-value { fill: var(--inverter); font-size: 14px; font-weight: 600; }
  .inv-total-label { fill: var(--text); font-size: 13px; font-weight: 600; }
  .inv-total-value { fill: var(--inverter); font-size: 16px; font-weight: 700; }
  .divider { stroke: var(--border); stroke-width: 1; }
  .flow-base { fill: none; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; opacity: .28; }
  .flow-route { fill: none; stroke: none; }
  .particles { pointer-events: none; }

  /* Mode clair (thème HA clair) : couleurs plus foncées et contrastées */
  :host([data-theme='light']) {
    --grid: #0277bd;
    --generator: #d84315;
    --pv: #9a6700;
    --battery: #1b5e20;
    --house: #0d47a1;
    --ev: #00695c;
    --load: #b71c1c;
    --inverter: #6a1b9a;
    --auxdc: #bf360c;
    --node: #f5f7fa;
    --border: #c3ccd6;
    --muted: #4a5560;
  }
  :host([data-theme='light']) .flow-base { opacity: .45; }
  .icon { fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
`;

const SPRITE = `
<svg style="position:absolute;width:0;height:0" aria-hidden="true"><defs>
  <symbol id="i-grid" viewBox="0 0 24 24"><path d="M8 21l4-16 4 16"/><path d="M9 8h6M8 12h8M7 16h10M6 20h12"/></symbol>
  <symbol id="i-generator" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M13 8l-4 5h3l-2 4 5-6h-3l1-3z"/></symbol>
  <symbol id="i-pv" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></symbol>
  <symbol id="i-battery" viewBox="0 0 24 24"><rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10v4M6 11h5"/></symbol>
  <symbol id="i-house" viewBox="0 0 24 24"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M9 20v-6h6v6"/></symbol>
  <symbol id="i-ev" viewBox="0 0 24 24"><path d="M4 14l2-5h12l2 5"/><rect x="3" y="14" width="18" height="4" rx="1"/><circle cx="7" cy="18" r="1.5"/><circle cx="17" cy="18" r="1.5"/></symbol>
  <symbol id="i-load" viewBox="0 0 24 24"><path d="M9 2v6M15 2v6"/><path d="M6 8h12v3a6 6 0 01-12 0V8z"/><path d="M12 14v8"/></symbol>
  <symbol id="i-inverter" viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M7 12h3l2-4 2 8 2-4h1"/></symbol>
  <symbol id="i-mppt" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="12" r="3"/><path d="M15 9l3 3-3 3"/></symbol>
  <symbol id="i-shield" viewBox="0 0 24 24"><path d="M12 3l7 3v5c0 4.3-2.9 7.4-7 9-4.1-1.6-7-4.7-7-9V6l7-3z"/><path d="M9 12l2 2 4-4"/></symbol>
</defs></svg>`;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function formatPower(w, threshold = 1000) {
  if (w === null || w === undefined || !Number.isFinite(w)) return '—';
  const abs = Math.abs(w);
  const sign = w < 0 ? '−' : '';
  const th = Number.isFinite(threshold) && threshold > 0 ? threshold : 1000;
  if (abs >= th) {
    // Décimales adaptées au seuil : 1 W = 0,001 kW si seuil = 1 ; 1,4 kW si seuil = 1000.
    const dec = Math.max(1, Math.min(6, Math.ceil(Math.log10(1000 / th))));
    return `${sign}${(abs / 1000).toLocaleString('fr-FR', { maximumFractionDigits: dec })} kW`;
  }
  return `${sign}${Math.round(abs)} W`;
}
function phaseSplit(w) {
  const p = Math.round(w / 3);
  return [
    { l: 'L1', w: p },
    { l: 'L2', w: p },
    { l: 'L3', w: w - 2 * p },
  ];
}
function icon(kind, size, color) {
  return `<svg width="${size}" height="${size}" class="icon" style="color:${color}"><use href="#${ICONS[kind]}"/></svg>`;
}
// Liaison : trait de fond + trajet invisible suivi par les particules.
// Le chemin doit être orienté dans le sens du flux ; |power| règle la vitesse.
function flow(path, color, power) {
  const base = `<path class="flow-base" d="${path}" stroke="${color}"/>`;
  const pw = Math.abs(power);
  if (!(pw >= 5)) return base;
  const speed = Math.min(80, Math.max(18, 18 + 22 * Math.log10(pw / 10)));
  return `${base}<path class="flow-route" d="${path}" data-color="${color}" data-speed="${speed.toFixed(1)}"/>`;
}

// Moteur de particules (canvas dédié). Chaque chemin est pré-échantillonné une
// seule fois (table de points, fini des getPointAtLength() par frame), et le
// rendu des points se fait dans un unique <canvas> superposé au SVG : plus aucune
// création/mutation de nœuds SVG par frame, ni recalcul de style du DOM animé.
// La position de chaque flux reste conservée d'un rendu à l'autre.
const SPACING = 30;
const FADE = 14;
const SAMPLE_STEP = 2; // pas d'échantillonnage des chemins (unités SVG)
// Limite de cadence : 30 fps. La boucle rAF continue de battre à la cadence de
// l'écran, mais le rendu n'est exécuté que toutes ~33 ms (marge de 2 ms pour
// absorber la gigue des horodatages rAF sur les écrans 60/120 Hz).
const FRAME_MS = 1000 / 30 - 2;

function samplePath(path, step) {
  // Pré-échantillonnage : un tableau plat x,y intercalés, indexé directement à
  // l'animation (fini des getPointAtLength() par frame et de toute allocation).
  const total = path.getTotalLength();
  const n = Math.ceil(total / step);
  const pts = new Float32Array((n + 1) * 2);
  for (let i = 0; i <= n; i += 1) {
    const p = path.getPointAtLength(Math.min(total, i * step));
    pts[i * 2] = p.x;
    pts[i * 2 + 1] = p.y;
  }
  return { len: total, pts };
}

// Résout les couleurs CSS (var(--…)) déclarées sur les traits de flux vers des
// couleurs concrètes (rgb/hex), en lisant le style calculé du SVG.
function resolveFlowColors(svg) {
  const map = {};
  for (const p of svg.querySelectorAll('.flow-base')) {
    const key = p.getAttribute('stroke');
    if (key && key.indexOf('var(') === 0 && !(key in map)) {
      map[key] = getComputedStyle(p).stroke;
    }
  }
  return map;
}

class Particles {
  constructor() {
    this.state = new Map();
    this.routes = [];
    this.svg = null;
    this.canvas = null;
    this.ctx = null;
    this.scale = 1;
    this.vbW = 760;
    this._ro = null;
    this._visible = true;
    this.frame = 0;
    this.last = 0;
    this.tick = this.tick.bind(this);
  }

  // Met en pause/relance l'animation selon la visibilité réelle (carte dans le
  // viewport ET onglet actif) : hors écran ou onglet caché → rAF arrêté → ~0 CPU.
  setVisible(visible) {
    if (this._visible === visible) return;
    this._visible = visible;
    if (visible) this.start();
    else this.stop();
  }

  sync(svg) {
    const scene = svg.parentElement;
    if (this.canvas && this.canvas.parentElement === scene) scene.removeChild(this.canvas);
    if (this._ro) { this._ro.disconnect(); this._ro = null; }

    const colors = resolveFlowColors(svg);
    const state = new Map();
    const routes = [];
    for (const path of Array.from(svg.querySelectorAll('.flow-route'))) {
      const key = path.getAttribute('d');
      const colorVar = path.getAttribute('data-color');
      const target = Number(path.getAttribute('data-speed'));
      const st = this.state.get(key) || { phase: 0, speed: target };
      state.set(key, st);
      routes.push({ samples: samplePath(path, SAMPLE_STEP), colorVar, color: colors[colorVar] || '#fff', target, st });
    }
    this.state = state;
    this.routes = routes;

    const vb = (svg.getAttribute('viewBox') || '').split(' ').map(Number);
    this.vbW = vb.length === 4 && vb[2] ? vb[2] : 760;

    const canvas = document.createElement('canvas');
    canvas.style.position = 'absolute';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '1';
    canvas.style.borderRadius = 'inherit';
    scene.appendChild(canvas);
    this.canvas = canvas;
    this.svg = svg;
    this.scene = scene;
    this._fitCanvas();

    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => this._fitCanvas());
      this._ro.observe(scene);
    }

    this.draw(0);
    this.start();
  }

  // Recalcule la taille/position du canvas pour qu'il recouvre exactement le SVG
  // rendu (et normalise les pixels selon devicePixelRatio). La position est
  // déduite de l'écart entre les boîtes du SVG et de la scène (les éléments SVG
  // n'ont pas d'offsetParent HTML, on ne peut pas utiliser offsetLeft/offsetTop).
  _fitCanvas() {
    if (!this.svg || !this.canvas || !this.scene) return;
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    const rect = this.svg.getBoundingClientRect();
    const sceneRect = this.scene.getBoundingClientRect();
    const cw = Math.max(1, Math.round(rect.width * dpr));
    const ch = Math.max(1, Math.round(rect.height * dpr));
    if (cw === this.canvas.width && ch === this.canvas.height) return;
    this.canvas.width = cw;
    this.canvas.height = ch;
    this.canvas.style.width = Math.round(rect.width) + 'px';
    this.canvas.style.height = Math.round(rect.height) + 'px';
    this.canvas.style.left = Math.round(rect.left - sceneRect.left) + 'px';
    this.canvas.style.top = Math.round(rect.top - sceneRect.top) + 'px';
    this.ctx = this.canvas.getContext('2d');
    this.scale = cw / this.vbW;
    this.draw(0);
  }

  refreshTheme() {
    if (!this.svg) return;
    const colors = resolveFlowColors(this.svg);
    for (const r of this.routes) {
      const c = colors[r.colorVar];
      if (c) r.color = c;
    }
    this.draw(0);
  }

  // Mise à jour incrémentale : la structure (donc l'ordre des flux) est
  // inchangée, seules les vitesses cibles évoluent. Aucun ré-échantillonnage.
  updateTargets(svg) {
    if (!svg) return false;
    const els = svg.querySelectorAll('.flow-route');
    if (els.length !== this.routes.length) return false;
    for (let i = 0; i < els.length; i += 1) {
      const t = Number(els[i].getAttribute('data-speed'));
      if (Number.isFinite(t)) this.routes[i].target = t;
    }
    return true;
  }

  draw(dt) {
    const ctx = this.ctx;
    if (!ctx) return;
    const s = this.scale;
    const step = SAMPLE_STEP;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const rBig = 4.2 * s;
    const rSmall = 2.4 * s;
    for (const { samples, target, st, color } of this.routes) {
      const pts = samples.pts;
      const length = samples.len;
      const nSteps = pts.length / 2 - 1;
      st.speed += (target - st.speed) * Math.min(1, dt * 3);
      st.phase = (st.phase + st.speed * dt) % SPACING;
      const dots = Math.ceil(length / SPACING);
      ctx.fillStyle = color;
      for (let i = 0; i < dots; i += 1) {
        const at = st.phase + i * SPACING;
        const alpha = Math.max(0, Math.min(1, at / FADE, (length - at) / FADE));
        if (alpha <= 0) continue;
        // interpolation linéaire indexée (aucune allocation par frame)
        const f = at / step;
        let k = f | 0;
        if (k >= nSteps) k = nSteps - 1;
        const idx = k * 2;
        const x1 = pts[idx];
        const y1 = pts[idx + 1];
        const x2 = pts[idx + 2];
        const y2 = pts[idx + 3];
        const t = f - k;
        const x = (x1 + (x2 - x1) * t) * s;
        const y = (y1 + (y2 - y1) * t) * s;
        ctx.globalAlpha = alpha * 0.22;
        ctx.beginPath();
        ctx.arc(x, y, rBig, 0, 6.2832);
        ctx.fill();
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(x, y, rSmall, 0, 6.2832);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  tick(now) {
    const elapsed = this.last ? now - this.last : 0;
    // Cadence plafonnée à 30 fps : on saute les frames rAF trop rapprochées.
    if (this.last && elapsed < FRAME_MS) {
      this.frame = requestAnimationFrame(this.tick);
      return;
    }
    const dt = this.last ? Math.min(0.05, elapsed / 1000) : 0;
    this.last = now;
    this.draw(dt);
    this.frame = requestAnimationFrame(this.tick);
  }

  start() {
    if (this.frame || !this._visible || !this.routes.length || typeof requestAnimationFrame !== 'function') return;
    this.last = 0;
    this.frame = requestAnimationFrame(this.tick);
  }

  stop() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  disconnect() {
    this.stop();
    this._visible = true;
    if (this._ro) { this._ro.disconnect(); this._ro = null; }
  }
}

// Polyligne avec coins arrondis (rayon r) : ex. [[x,y],[x,y],...] -> path SVG
function roundedPath(points, r = 12) {
  if (!points || points.length < 2) return '';
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i += 1) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const [x2, y2] = points[i + 1];
    const d1 = Math.hypot(x1 - x0, y1 - y0) || 1;
    const d2 = Math.hypot(x2 - x1, y2 - y1) || 1;
    const rr = Math.min(r, d1 / 2, d2 / 2);
    const ax = x1 - ((x1 - x0) / d1) * rr;
    const ay = y1 - ((y1 - y0) / d1) * rr;
    const bx = x1 + ((x2 - x1) / d2) * rr;
    const by = y1 + ((y2 - y1) / d2) * rr;
    d += ` L${ax.toFixed(1)},${ay.toFixed(1)} Q${x1},${y1} ${bx.toFixed(1)},${by.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L${last[0]},${last[1]}`;
  return d;
}
function towardBus(e) {
  if (e.kind === 'house' || e.kind === 'ev' || e.kind === 'load') return -e.w;
  return e.w;
}

/* ------------------------------------------------------------------ */
/* Lecture des entités Home Assistant                                  */
/* ------------------------------------------------------------------ */

function readPower(hass, entityId) {
  if (!hass || !entityId) return null;
  const st = hass.states ? hass.states[entityId] : null;
  if (!st) return null;
  let v = Number.parseFloat(st.state);
  if (!Number.isFinite(v)) return null;
  const unit = String((st.attributes && st.attributes.unit_of_measurement) || 'W');
  if (unit === 'kW') v *= 1000;
  else if (unit === 'MW') v *= 1000000;
  else if (unit === 'mW') v /= 1000;
  return v;
}

// spec : "sensor.x" | { entity, invert, phases? } | { values: [l1,l2,l3], total?, invert?, phases? }
//
// Affichage par phase (`phases`) :
//   - `phases: true`  → force L1/L2/L3 (une entité unique est alors répartie également) ;
//   - `phases: false` → force une valeur unique (total) ;
//   - absent          → `values` (3 capteurs) : par phase si la zone est tri, sinon total ;
//                       entité unique : toujours une valeur unique (jamais de répartition artificielle).
function readSpec(hass, spec, isTri) {
  if (!spec) return null;
  const obj = typeof spec === 'object' ? spec : {};
  const invert = !!obj.invert;
  const rd = (id) => {
    const v = readPower(hass, id);
    return v === null ? null : (invert ? -v : v);
  };
  const phaseOpt = obj.phases;
  if (typeof spec === 'string' || obj.entity) {
    const w = rd(typeof spec === 'string' ? spec : obj.entity);
    if (w === null) return null;
    return { w, phases: phaseOpt === true ? phaseSplit(w) : null };
  }
  if (Array.isArray(obj.values)) {
    if (obj.values.length === 0) return { w: null, phases: null };
    const ws = obj.values.map(rd);
    if (ws.length !== 3 || ws.some((v) => v === null)) return null;
    let total = ws[0] + ws[1] + ws[2];
    if (obj.total) {
      const tv = rd(obj.total);
      if (tv !== null) total = tv;
    }
    const showPhases = phaseOpt === true ? true : phaseOpt === false ? false : isTri;
    if (!showPhases) return { w: total, phases: null };
    return {
      w: total,
      phases: [{ l: 'L1', w: ws[0] }, { l: 'L2', w: ws[1] }, { l: 'L3', w: ws[2] }],
    };
  }
  // Spécification présente (objet) mais sans entité ni valeurs : tuile vide affichée ('—').
  // Permet d'afficher un bloc sélectionné même si son capteur n'est pas encore configuré.
  return { w: null, phases: null };
}

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

function normalizeConfig(input) {
  return {
    title: input.title || 'Flux énergie',
    show_header: input.show_header === true,
    system: input.system === 'tri' ? 'tri' : 'mono',
    victron: input.victron === 'tri' ? 'tri' : 'mono',
    acout1: input.acout1 === 'tri' ? 'tri' : 'mono',
    topo: input.topo === 'parallele' ? 'parallele' : 'serie',
    kw_threshold: Number.isFinite(Number(input.kw_threshold)) && Number(input.kw_threshold) > 0 ? Number(input.kw_threshold) : 1000,
    grid: input.grid ?? null,
    generator: input.generator ?? null,
    micro_in1: input.micro_in1 ?? null,
    micro_out1: input.micro_out1 ?? null,
    micro_out2: input.micro_out2 ?? null,
    house: input.house ?? null,
    ev: input.ev ?? null,
    aux1: input.aux1 ?? null,
    aux2: input.aux2 ?? null,
    out1: Array.isArray(input.out1) ? input.out1 : [],
    out2: Array.isArray(input.out2) ? input.out2 : [],
    mppt: input.mppt ?? [],
    battery: input.battery ?? null,
    aux_dc: input.aux_dc ?? [],
    inverter: input.inverter ?? {},
  };
}

function buildScene(config, hass) {
  const triSys = config.system === 'tri';
  const triOut1 = config.acout1 === 'tri';
  const triV = config.victron === 'tri';

  const acIn1 = [];
  const acIn2 = [];
  const acOut1 = [];
  const acOut2 = [];

  const mk = (slot, kind, name, spec, tri) => {
    const r = readSpec(hass, spec, tri);
    if (!r) return null;
    return { slot, kind, name, ...r };
  };
  const onAcIn = (spec) => !!(spec && typeof spec === 'object' && spec.bus === 'ac_in');

  // --- AC in 1 / AC in 2 ---
  const grid = mk('grid', 'grid', 'Réseau', config.grid, triSys);
  if (grid) acIn1.push(grid);

  if (config.generator) {
    const on2 = typeof config.generator === 'object' && config.generator.input === 'ac_in2';
    const gen = mk(on2 ? 'gen_in2' : 'gen_in1', 'generator', 'Générateur', config.generator, triSys);
    if (gen) (on2 ? acIn2 : acIn1).push(gen);
  }

  const mIn1 = mk('micro_in1', 'pv', 'Onduleur', config.micro_in1, triSys);
  if (mIn1) acIn1.push(mIn1);

  // --- Maison : « Maison protégée » sur AC out 1, « Maison » (non protégée) sur AC in ---
  if (config.house) {
    const inBus = onAcIn(config.house);
    const h = mk(inBus ? 'house_in' : 'house', 'house', inBus ? 'Maison' : 'Maison protégée', config.house, inBus ? triSys : triOut1);
    if (h) (inBus ? acIn1 : acOut1).push(h);
  }

  // --- Auxiliaire 1 / 2 : bus = ac_out1 (défaut) | ac_out2 | ac_in ---
  for (const [key, idx] of [['aux1', 1], ['aux2', 2]]) {
    const spec = config[key];
    if (!spec) continue;
    const zone = (typeof spec === 'object' && spec.bus) || 'ac_out1';
    const name = (typeof spec === 'object' && spec.name) || `Auxiliaire ${idx}`;
    if (zone === 'ac_in') {
      const e = mk(`aux${idx}_in`, 'load', name, spec, triSys);
      if (e) acIn1.push(e);
    } else if (zone === 'ac_out2') {
      const e = mk(`aux${idx}_out2`, 'load', name, spec, triSys);
      if (e) acOut2.push(e);
    } else {
      const e = mk(`aux${idx}_out1`, 'load', name, spec, triOut1);
      if (e) acOut1.push(e);
    }
  }

  // --- Voiture (compatibilité) : slot auxiliaire libre ou débordement ---
  if (config.ev) {
    const inBus = onAcIn(config.ev);
    const ev = mk(inBus ? 'ev_in' : 'ev_out1', 'ev', 'Voiture', config.ev, inBus ? triSys : triOut1);
    if (ev) (inBus ? acIn1 : acOut1).push(ev);
  }

  // --- AC out 1 (onduleur PV + charges historiques) ---
  const mOut1 = mk('micro_out1', 'pv', 'Onduleur', config.micro_out1, triOut1);
  if (mOut1) acOut1.push(mOut1);

  config.out1.forEach((item, i) => {
    const spec = typeof item === 'string' ? { entity: item } : item;
    const e = mk(`out1_${i}`, 'load', (spec && spec.name) || `Charge ${i + 1}`, spec, triOut1);
    if (e) acOut1.push(e);
  });

  // --- AC out 2 (optionnel : auxiliaires, onduleur PV, charges historiques) ---
  config.out2.forEach((item, i) => {
    const spec = typeof item === 'string' ? { entity: item } : item;
    const e = mk(`out2_${i}`, 'load', (spec && spec.name) || `Charge ${i + 1}`, spec, triSys);
    if (e) acOut2.push(e);
  });
  const mOut2 = mk('micro_out2', 'pv', 'Onduleur', config.micro_out2, triSys);
  if (mOut2) acOut2.push(mOut2);

  // --- DC : MPPT (4 trackers max), batteries (4 max), auxiliaires DC (4 max) ---
  // Blocs du haut (MPPT, batteries, Auxiliaire DC) : objet `{ total, items }`.
  // `total` est optionnel : s'il est défini et lisible, il surcharge la somme des
  // lignes (affichage + bilan DC).
  // Format unique pour mppt / battery / aux_dc :
  //   { total: "sensor.total" (optionnel), items: [ ... ] }
  const parseBlock = (raw, max) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { items: [], totalSpec: null };
    return {
      items: (Array.isArray(raw.items) ? raw.items : []).slice(0, max),
      totalSpec: raw.total ?? null,
    };
  };
  const readTotalSpec = (spec) => {
    if (!spec) return null;
    const s = typeof spec === 'string' ? { entity: spec } : spec;
    if (!s || !s.entity) return null;
    const v = readPower(hass, s.entity);
    if (v === null) return null;
    return { w: s.invert ? -v : v, reverse: !!s.reverse };
  };

  const mpptBlock = parseBlock(config.mppt, 4);
  const mppt = mpptBlock.items.map((t, i) => {
    const spec = typeof t === 'string' ? { entity: t } : t;
    const id = spec && spec.entity ? spec.entity : null;
    const w = id ? readPower(hass, id) : null;
    return {
      name: (spec && spec.name) || `T${i + 1}`,
      w: w === null ? 0 : (spec && spec.invert ? -w : w),
    };
  });
  const mpptTotalSpec = readTotalSpec(mpptBlock.totalSpec);
  const mpptTotal = mpptTotalSpec ? mpptTotalSpec.w : mppt.reduce((a, t) => a + t.w, 0);

  const batBlock = parseBlock(config.battery, 4);
  const batTotalSpec = readTotalSpec(batBlock.totalSpec);
  const batteries = [];
  batBlock.items.forEach((b, i) => {
    const spec = typeof b === 'string' ? { entity: b } : b;
    const bw = readPower(hass, spec.entity);
    if (bw === null) return;
    const soc = spec.soc ? readPower(hass, spec.soc) : null;
    const w = spec.invert ? -bw : bw;
    batteries.push({
      name: spec.name || `B${i + 1}`,
      w,                                   // valeur affichée
      // Injection dans le bus DC : convention Victron par défaut
      // (+ = charge : le bus alimente la batterie, − = décharge : la batterie injecte).
      // `reverse: true` inverse le sens du flux sans changer la valeur affichée.
      inj: spec.reverse ? w : -w,
      soc,
    });
  });
  const batDisplaySum = batteries.reduce((a, b) => a + b.w, 0);
  const batDisplayTotal = batTotalSpec ? batTotalSpec.w : batDisplaySum;
  const batTotal = batTotalSpec
    ? (batTotalSpec.reverse ? batTotalSpec.w : -batTotalSpec.w)
    : batteries.reduce((a, b) => a + b.inj, 0);

  const auxBlock = parseBlock(config.aux_dc, 4);
  const auxDc = [];
  auxBlock.items.forEach((a, i) => {
    const spec = typeof a === 'string' ? { entity: a } : a;
    const bw = readPower(hass, spec && spec.entity);
    if (bw === null) return;
    const w = spec && spec.invert ? -bw : bw;
    auxDc.push({
      name: (spec && spec.name) || `A${i + 1}`,
      w,
      // Même logique que la batterie : positif = prélève sur le bus DC (charge / chargeur),
      // négatif = injecte dans le bus DC (décharge / alternateur). `reverse` inverse le flux seul.
      inj: spec && spec.reverse ? w : -w,
    });
  });
  const auxTotalSpec = readTotalSpec(auxBlock.totalSpec);
  const auxDisplayTotal = auxTotalSpec ? auxTotalSpec.w : auxDc.reduce((a, b) => a + b.w, 0);
  const auxTotal = auxTotalSpec
    ? (auxTotalSpec.reverse ? auxTotalSpec.w : -auxTotalSpec.w)
    : auxDc.reduce((a, b) => a + b.inj, 0);

  // --- Victron : 1 valeur (mono) ou 3 valeurs (tri) + total ---
  // `inverter.phases` (true/false) surcharge `victron` (mono/tri).
  const inv = config.inverter || {};
  const triVictron = inv.phases === true ? true : inv.phases === false ? false : triV;
  const vIds = Array.isArray(inv.values) ? inv.values : (inv.entity ? [inv.entity] : []);
  const nRows = triVictron ? 3 : 1;
  const rows = new Array(nRows).fill(null);
  if (triVictron) {
    if (vIds.length === 3) {
      for (let i = 0; i < 3; i += 1) rows[i] = readPower(hass, vIds[i]);
    } else if (vIds.length === 1) {
      const w = readPower(hass, vIds[0]);
      if (w !== null) phaseSplit(w).forEach((p, i) => { rows[i] = p.w; });
    }
  } else if (vIds.length === 3) {
    const vals = vIds.map((id) => readPower(hass, id));
    rows[0] = vals.every((v) => v !== null) ? vals.reduce((a, b) => a + b, 0) : null;
  } else if (vIds.length >= 1) {
    rows[0] = readPower(hass, vIds[0]);
  }
  let total = inv.total ? readPower(hass, inv.total) : null;
  if (total === null && rows.every((v) => v !== null)) total = rows.reduce((a, b) => a + b, 0);

  // Mesures optionnelles du bloc Victron : DC (tension/courant/puissance),
  // AC sortie (tension/courant/puissance/fréquence) et AC entrée.
  const readMetrics = (m) => {
    if (!m || typeof m !== 'object') return null;
    const out = {};
    for (const k of ['voltage', 'current', 'power', 'frequency']) {
      if (m[k]) out[k] = readPower(hass, m[k]);
    }
    return Object.keys(out).length ? out : null;
  };

  return {
    topo: config.topo,
    kwThreshold: config.kw_threshold,
    victron: {
      mode: config.victron, rows, total, nominal: inv.nominal ?? null,
      metrics: { dc: readMetrics(inv.dc), ac: readMetrics(inv.ac), ac_in: readMetrics(inv.ac_in) },
    },
    acIn1, acIn2, acOut1, acOut2,
    mppt, batteries, auxDc,
    mpptTotal, batTotal, batDisplayTotal, auxTotal, auxDisplayTotal,
    hasGenerator: !!config.generator && acIn1.concat(acIn2).some((e) => e.kind === 'generator'),
  };
}

/* ------------------------------------------------------------------ */
/* Rendu SVG                                                           */
/* ------------------------------------------------------------------ */

function entityBox(e, x) {
  const h = e.phases ? 150 : L.boxH;
  const y = e.centerY - h / 2;
  const c = COLORS[e.kind];
  const fullName = String(e.name || '');
  const shortName = fullName.length > 15 ? `${fullName.slice(0, 14)}…` : fullName;
  const nameStyle = shortName.length > 13 ? ' style="font-size:12px"'
    : shortName.length > 11 ? ' style="font-size:13px"' : '';
  if (e.phases) {
    const rows = e.phases.map((ph, i) =>
      `<text class="box-sub" x="${x + 44}" y="${y + 64 + i * 20}">${ph.l}</text>` +
      `<text class="box-value" x="${x + L.boxW - 12}" y="${y + 64 + i * 20}" text-anchor="end" fill="${c}">${formatPower(ph.w)}</text>`
    ).join('');
    return `
      <rect class="box" x="${x}" y="${y}" width="${L.boxW}" height="${h}" rx="12"/>
      <g transform="translate(${x + 16},${y + 10})">${icon(e.kind, 18, c)}</g>
      <text class="box-title" x="${x + 44}" y="${y + 22}"${nameStyle}>${shortName}</text>
      <text class="box-sub" x="${x + 44}" y="${y + 38}">${SUBS[e.kind]}</text>
      ${rows}
      <line class="divider" x1="${x + 14}" y1="${y + 116}" x2="${x + L.boxW - 14}" y2="${y + 116}"/>
      <text class="inv-total-label" x="${x + 44}" y="${y + 137}">Total</text>
      <text class="box-value" x="${x + L.boxW - 12}" y="${y + 137}" text-anchor="end" fill="${c}">${formatPower(e.w)}</text>`;
  }
  return `
    <rect class="box" x="${x}" y="${y}" width="${L.boxW}" height="${h}" rx="12"/>
    <g transform="translate(${x + 16},${y + 10})">${icon(e.kind, 18, c)}</g>
    <text class="box-title" x="${x + 44}" y="${y + 22}"${nameStyle}>${shortName}</text>
    <text class="box-value" x="${x + 44}" y="${y + 43}" fill="${c}">${formatPower(e.w)}</text>
    <text class="box-sub" x="${x + 44}" y="${y + 59}">${SUBS[e.kind]}</text>`;
}

function renderSvg(scene) {
  const labels = VICTRON[scene.victron.mode].rows;
  const parallel = scene.topo === 'parallele';
  const kwTh = scene.kwThreshold || 1000;
  const fp = (w) => formatPower(w, kwTh);
  const { acIn1, acIn2, acOut1, acOut2, mppt, batteries, auxDc } = scene;

  // ---- Carte maître adaptative (viewBox 760 de large, calibré pour la colonne HA) ----
  const AUXDC = 'var(--auxdc)';
  const TOP = { y: 10, w: 132, h: 134, gap: 16 };
  const DC_Y = 162;
  const INV = { x: 244, y: 188, w: 232, h: 224, cx: 360, bottom: 412 };
  const PORT_UP = 240;   // AC in 2 (gauche) / AC out 2 (droite)
  const PORT_LOW = 338;  // AC in 1 (gauche) / AC out 1 (droite)
  const LEFT_X = 6, RIGHT_X = 606, BOX_W = 142;
  const UNDER_X = INV.cx - BOX_W / 2; // zone sous le Victron centrée sur son axe
  const BUS_IN = 190, BUS_OUT = 520, BUS_OUT2 = 562;
  const H_TRI = 132, H_MONO = 70;
  const STEP_Y = 120;
  const INV_CY = INV.y + INV.h / 2;   // centre vertical du MultiPlus (ancre)
  const COL_SPACE = 30;               // écart entre boîtes d'une colonne centrée
  const CENTER_MIN_TOP = DC_Y + 18;   // la colonne ne remonte pas sur le bus DC

  const boxH = (e) => (e.phases ? H_TRI : H_MONO);

  // ---- Placement adaptatif : chaque zone verticale est une pile sans trou ----
  // Les entités présentes occupent les positions successives de la zone à partir du
  // haut (dans l'ordre sémantique des slots). Les éléments hors slots (listes out1 /
  // out2) remplissent d'abord les slots libres préférés de leur zone, puis débordent
  // sous la colonne de droite.
  const ZONES = {
    in2: { x: LEFT_X, mode: 'left2', ys: [240], keys: ['gen_in2'] },
    in1: { x: LEFT_X, mode: 'left', ys: [336, 468, 600], keys: ['micro_in1', 'grid', 'gen_in1'], centered: true },
    out1: {
      x: RIGHT_X, mode: 'right', ys: [468, 612, 756, 900],
      keys: ['house', 'aux1_out1', 'aux2_out1', 'micro_out1'], prefs: ['aux1_out1', 'aux2_out1'], belowZone: 'out2',
    },
    out2: {
      x: RIGHT_X, mode: 'right', ys: [190, 260, 330],
      keys: ['aux1_out2', 'aux2_out2', 'micro_out2'], prefs: ['aux1_out2', 'aux2_out2'], stackTop: true,
    },
    under: { x: UNDER_X, mode: 'under', ys: [468, 604, 740], keys: ['house_in', 'aux1_in', 'aux2_in'], stackBelow: true },
  };

  const assigned = { in1: [], in2: [], out1: [], out2: [], under: [] };
  const rightOverflow = [];
  // Colonne centrée verticalement sur le MultiPlus : les boîtes présentes sont
  // réparties autour du centre du MultiPlus (et jamais au-dessus du bus DC).
  const columnCenters = (heights, minTop = CENTER_MIN_TOP) => {
    const total = heights.reduce((a, b) => a + b, 0) + COL_SPACE * Math.max(0, heights.length - 1);
    let top = INV_CY - total / 2;
    if (top < minTop) top = minTop;
    const ys = [];
    let y = top;
    heights.forEach((h) => { ys.push(y + h / 2); y += h + COL_SPACE; });
    return ys;
  };
  const placeZone = (zone, list) => {
    const z = ZONES[zone];
    const slotted = new Map();
    const extras = [];
    for (const e of list) {
      const rank = z.keys.indexOf(e.slot);
      if (rank >= 0) slotted.set(rank, e);
      else extras.push(e);
    }
    const free = (z.prefs || z.keys).map((k) => z.keys.indexOf(k)).filter((r) => r >= 0 && !slotted.has(r));
    const pending = [];
    for (const e of extras) {
      const rank = free.shift();
      if (rank !== undefined) slotted.set(rank, e);
      else pending.push(e);
    }
    const ranks = Array.from(slotted.keys()).sort((a, b) => a - b);
    const ordered = ranks.map((r) => slotted.get(r));
    if (z.belowZone) {
      const other = assigned[z.belowZone] || [];
      let startY = PORT_LOW - 24;
      if (other.length) startY = Math.max(...other.map((it) => it.p[1] + boxH(it.e) / 2)) + 14;
      let y = startY;
      ordered.forEach((it) => {
        const h = boxH(it);
        const center = y + h / 2;
        y += h + 26;
        assigned[zone].push({ e: it, p: [z.x, center, z.mode] });
      });
      pending.forEach((e) => rightOverflow.push({ e, zone }));
      return;
    }
    if (z.stackBelow) {
      let y = INV.bottom + 10;
      ordered.forEach((it) => {
        const h = boxH(it);
        const center = y + h / 2;
        y += h + 30;
        assigned[zone].push({ e: it, p: [z.x, center, z.mode] });
      });
      pending.forEach((e) => rightOverflow.push({ e, zone }));
      return;
    }
    if (z.centered) {
      let minTop = CENTER_MIN_TOP;
      if (zone === 'in1' && assigned.in2.length) {
        minTop = Math.max(...assigned.in2.map((it) => it.p[1] + boxH(it.e) / 2)) + 18;
      }
      const centers = columnCenters(ordered.map((it) => boxH(it)), minTop);
      ordered.forEach((it, i) => assigned[zone].push({ e: it, p: [z.x, centers[i], z.mode] }));
      pending.forEach((e) => rightOverflow.push({ e, zone }));
      return;
    }
    if (z.stackTop) {
      // AC OUT 2 : empilé sous la rangée DC du haut, avec un vrai écart entre les tuiles.
      let y = TOP.y + TOP.h + 16;
      ordered.forEach((it) => {
        const h = boxH(it);
        const center = y + h / 2;
        y += h + 24;
        assigned[zone].push({ e: it, p: [z.x, center, z.mode] });
      });
      pending.forEach((e) => rightOverflow.push({ e, zone }));
      return;
    }
    if (z.prefs) {
      ordered.forEach((it, i) => assigned[zone].push({ e: it, p: [z.x, z.ys[i], z.mode] }));
      pending.forEach((e) => rightOverflow.push({ e, zone }));
      return;
    }
    // zones restantes : remplissage par le haut (sans trou).
    const start = 0;
    ordered.concat(pending).forEach((e, i) => {
      const idx = start + i;
      const y = idx < z.ys.length ? z.ys[idx] : z.ys[z.ys.length - 1] + (idx - z.ys.length + 1) * STEP_Y;
      assigned[zone].push({ e, p: [z.x, y, z.mode] });
    });
  };
  placeZone('in2', acIn2);
  placeZone('in1', acIn1.filter((e) => !e.slot.endsWith('_in')));
  placeZone('under', acIn1.filter((e) => e.slot.endsWith('_in')));
  placeZone('out2', acOut2);
  placeZone('out1', acOut1);
  const rightOverflowBase = ZONES.out1.ys[ZONES.out1.ys.length - 1];
  rightOverflow.forEach((item, i) => {
    assigned[item.zone].push({ e: item.e, p: [RIGHT_X, rightOverflowBase + (i + 1) * STEP_Y, 'right'] });
  });

  // ---- Puissances nettes ----
  const mpptTotal = scene.mpptTotal ?? mppt.reduce((a, t) => a + t.w, 0);
  const batTotal = scene.batTotal ?? batteries.reduce((a, b) => a + b.inj, 0);
  const batDisplayTotal = scene.batDisplayTotal ?? batteries.reduce((a, b) => a + b.w, 0);
  const auxTotal = scene.auxTotal ?? auxDc.reduce((a, b) => a + (b.inj ?? -b.w), 0);
  const auxDisplayTotal = scene.auxDisplayTotal ?? auxDc.reduce((a, b) => a + b.w, 0);
  const dcNet = mpptTotal + batTotal + auxTotal;
  const hasDc = mppt.length > 0 || batteries.length > 0 || auxDc.length > 0;

  // Rangée DC supérieure : seuls les blocs présents sont affichés, centrés sur l'axe
  // du MultiPlus (MPPT / Batterie / Auxiliaire DC dans l'ordre fixe, écart constant).
  const topIds = [];
  if (mppt.length) topIds.push('mppt');
  if (batteries.length) topIds.push('battery');
  if (auxDc.length) topIds.push('auxdc');
  const topSpan = topIds.length * TOP.w + Math.max(0, topIds.length - 1) * TOP.gap;
  const topLeft = Math.round(INV.cx - topSpan / 2);
  const topX = {};
  topIds.forEach((id, i) => { topX[id] = topLeft + i * (TOP.w + TOP.gap); });
  const topCenter = (id) => topX[id] + TOP.w / 2;
  const in1Net = acIn1.reduce((t, e) => t + towardBus(e), 0);
  const in2Net = acIn2.reduce((t, e) => t + towardBus(e), 0);
  const out1Net = acOut1.reduce((t, e) => t + towardBus(e), 0);
  const out2Net = acOut2.reduce((t, e) => t + towardBus(e), 0);

  // ---- Hauteur : on coupe en bas après le dernier élément visible ----
  let maxBottom = INV.bottom;
  for (const z of ['in1', 'in2', 'out1', 'out2', 'under']) {
    for (const it of assigned[z]) maxBottom = Math.max(maxBottom, it.p[1] + boxH(it.e) / 2);
  }
  if (hasDc) maxBottom = Math.max(maxBottom, TOP.y + TOP.h);
  const canvasW = 760;
  const canvasH = Math.ceil(maxBottom + 26);

  const p = [];
  const boxLayer = [];
  p.push(`<svg viewBox="0 0 ${canvasW} ${canvasH}" role="img" aria-label="Flux d'énergie">`);

  // ---- Segments de bus cumulés (identiques à la version précédente) ----
  const merged = new Set();
  const drawBusSegments = (axis, fixed, nodes, color, r = 14, mergeStubs = true) => {
    const sorted = nodes.slice().sort((a, b) => a.pos - b.pos);
    const point = (pos) => (axis === 'y' ? [fixed, pos] : [pos, fixed]);
    const segs = [];
    let acc = 0;
    for (let k = 0; k + 1 < sorted.length; k += 1) {
      acc += sorted[k].inj;
      segs.push({ a: sorted[k], b: sorted[k + 1], acc });
    }
    segs.forEach((seg, k) => {
      if (seg.a.pos === seg.b.pos) return;
      const pts = [point(seg.a.pos), point(seg.b.pos)];
      if (mergeStubs && k === 0 && seg.a.stub) { pts.unshift(seg.a.stub); merged.add(seg.a.id); }
      if (mergeStubs && k === segs.length - 1 && seg.b.stub && ((seg.acc >= 0) !== (seg.b.inj > 0))) {
        pts.push(seg.b.stub);
        merged.add(seg.b.id);
      }
      if (seg.acc < 0) pts.reverse();
      p.push(flow(roundedPath(pts, r), color, Math.abs(seg.acc)));
    });
  };
  const entityNode = (it, edgeX) => ({
    id: it.e, pos: it.p[1], inj: towardBus(it.e), stub: [edgeX, it.p[1]],
  });
  const link = (it, edgeX, busX) => {
    const e = it.e;
    if (merged.has(e)) return;
    const t = towardBus(e);
    p.push(flow(t >= 0
      ? `M${edgeX},${it.p[1]} L${busX},${it.p[1]}`
      : `M${busX},${it.p[1]} L${edgeX},${it.p[1]}`, COLORS[e.kind], e.w));
    p.push(`<circle cx="${busX}" cy="${it.p[1]}" r="3" fill="${COLORS[e.kind]}"/>`);
  };

  // ---- DC (en haut) ----
  if (hasDc) {
    const topBottom = TOP.y + TOP.h;
    const nodes = [];
    if (mppt.length) { const cx = topCenter('mppt'); nodes.push({ pos: cx, inj: mpptTotal, id: 'mppt', stub: [cx, topBottom] }); }
    if (batteries.length) { const cx = topCenter('battery'); nodes.push({ pos: cx, inj: batTotal, id: 'bat', stub: [cx, topBottom] }); }
    nodes.push({ pos: INV.cx, inj: -dcNet, id: 'inv', stub: [INV.cx, INV.y] });
    if (auxDc.length) { const cx = topCenter('auxdc'); nodes.push({ pos: cx, inj: auxTotal, id: 'auxdc', stub: [cx, topBottom] }); }
    drawBusSegments('x', DC_Y, nodes, COLORS.battery, 10);
    nodes.forEach((n) => {
      if (merged.has(n.id)) return;
      if (n.id === 'inv') {
        p.push(flow(dcNet >= 0 ? `M${INV.cx},${DC_Y} L${INV.cx},${INV.y}` : `M${INV.cx},${INV.y} L${INV.cx},${DC_Y}`, COLORS.battery, dcNet));
        p.push(`<circle cx="${INV.cx}" cy="${DC_Y}" r="3" fill="${COLORS.battery}"/>`);
      } else {
        const col = n.id === 'mppt' ? COLORS.pv : n.id === 'auxdc' ? AUXDC : COLORS.battery;
        p.push(flow(n.inj >= 0 ? `M${n.pos},${topBottom} L${n.pos},${DC_Y}` : `M${n.pos},${DC_Y} L${n.pos},${topBottom}`, col, Math.abs(n.inj)));
        p.push(`<circle cx="${n.pos}" cy="${DC_Y}" r="3" fill="${col}"/>`);
      }
    });
    p.push(`<text class="bus-label" x="${INV.cx + 8}" y="${DC_Y + 15}">DC</text>`);
  }

  // ---- AC IN 2 (groupe, au-dessus) : liaison directe au port haut du Victron ----
  if (assigned.in2.length) {
    const it = assigned.in2[0];
    const t = towardBus(it.e);
    p.push(flow(t >= 0
      ? `M${LEFT_X + BOX_W},${PORT_UP} L${INV.x},${PORT_UP}`
      : `M${INV.x},${PORT_UP} L${LEFT_X + BOX_W},${PORT_UP}`, COLORS.generator, it.e.w));
    p.push(`<text class="bus-label" x="${INV.x - 8}" y="${PORT_UP - 14}" text-anchor="end">AC IN 2</text>`);
    p.push(`<text class="net-label" x="${INV.x - 8}" y="${PORT_UP + 20}" text-anchor="end">${in2Net >= 0 ? '→' : '←'} ${fp(Math.abs(in2Net))}</text>`);
  }

  // ---- AC IN 1 (onduleur PV en haut, réseau, groupe) + charges sur AC in (piquage sous le Victron) ----
  if (acIn1.length) {
    const nodes = [{ pos: PORT_LOW, inj: -in1Net, id: 'portIn1' }, ...assigned.in1.map((it) => entityNode(it, LEFT_X + BOX_W))];
    assigned.under.forEach((it) => nodes.push(entityNode(it, UNDER_X)));
    drawBusSegments('y', BUS_IN, nodes, COLORS.grid, 14, false);
    // Sens du flux au port : surplus du bus (in1Net > 0, import) → bus vers MultiPlus ;
    // déficit (in1Net < 0, export) → MultiPlus vers bus.
    p.push(flow(in1Net < 0 ? `M${INV.x},${PORT_LOW} L${BUS_IN},${PORT_LOW}` : `M${BUS_IN},${PORT_LOW} L${INV.x},${PORT_LOW}`, COLORS.grid, Math.abs(in1Net)));
    p.push(`<circle cx="${BUS_IN}" cy="${PORT_LOW}" r="3" fill="${COLORS.grid}"/>`);
    assigned.in1.forEach((it) => link(it, LEFT_X + BOX_W, BUS_IN));
    assigned.under.forEach((it) => link(it, UNDER_X, BUS_IN));
    p.push(`<text class="bus-label" x="${INV.x - 8}" y="${PORT_LOW - 24}" text-anchor="end">AC IN 1</text>`);
    p.push(`<text class="net-label" x="${INV.x - 8}" y="${PORT_LOW - 10}" text-anchor="end">${in1Net >= 0 ? '→' : '←'} ${fp(Math.abs(in1Net))}</text>`);
  }

  // ---- AC OUT 1 (protégé) : canal direct du port bas vers le bus à x=562 ----
  if (assigned.out1.length) {
    p.push(flow(out1Net <= 0
      ? `M${INV.x + INV.w},${PORT_LOW} L${BUS_OUT},${PORT_LOW}`
      : `M${BUS_OUT},${PORT_LOW} L${INV.x + INV.w},${PORT_LOW}`, COLORS.house, out1Net));
    p.push(`<circle cx="${BUS_OUT}" cy="${PORT_LOW}" r="3" fill="${COLORS.house}"/>`);
    const nodes = [{ pos: PORT_LOW, inj: -out1Net, id: 'portOut1' }, ...assigned.out1.map((it) => entityNode(it, RIGHT_X))];
    drawBusSegments('y', BUS_OUT, nodes, COLORS.house, 14, false);
    assigned.out1.forEach((it) => link(it, RIGHT_X, BUS_OUT));
    p.push(`<text class="bus-label" x="482" y="298" style="font-size:10px">AC OUT 1</text>`);
    p.push(`<text class="badge-label" x="482" y="310" style="font-size:8.5px">${parallel ? 'réseau protégé' : 'protégé'}</text>`);
    p.push(`<text class="net-label" x="484" y="323">${out1Net <= 0 ? '→' : '←'} ${fp(Math.abs(out1Net))}</text>`);
  }

  // ---- AC OUT 2 (optionnel, au-dessus) : port haut, bus propre (séparé d'AC OUT 1) ----
  if (assigned.out2.length) {
    p.push(flow(out2Net <= 0
      ? `M${INV.x + INV.w},${PORT_UP} L${BUS_OUT2},${PORT_UP}`
      : `M${BUS_OUT2},${PORT_UP} L${INV.x + INV.w},${PORT_UP}`, COLORS.house, out2Net));
    p.push(`<circle cx="${BUS_OUT2}" cy="${PORT_UP}" r="3" fill="${COLORS.house}"/>`);
    const nodes = [{ pos: PORT_UP, inj: -out2Net, id: 'portOut2' }, ...assigned.out2.map((it) => entityNode(it, RIGHT_X))];
    drawBusSegments('y', BUS_OUT2, nodes, COLORS.house, 14, false);
    assigned.out2.forEach((it) => link(it, RIGHT_X, BUS_OUT2));
    p.push(`<text class="bus-label" x="482" y="207" style="font-size:10px">AC out 2</text>`);
    p.push(`<text class="badge-label warn" x="484" y="218" style="font-size:8.5px">optionnel</text>`);
    p.push(`<text class="net-label" x="482" y="230">${out2Net <= 0 ? '→' : '←'} ${fp(Math.abs(out2Net))}</text>`);
  }

  // ---- Zone sous le Victron : Maison / Auxiliaires sur AC in ----
  if (parallel) {
    if (assigned.under.length) {
      const topY = Math.min(...assigned.under.map((it) => it.p[1] - boxH(it.e) / 2));
      p.push(`<text class="badge-label" x="${UNDER_X}" y="${topY - 12}" style="font-size:9.5px">liaison directe // · non protégé</text>`);
    } else {
      p.push(`<text class="badge-label" x="${UNDER_X}" y="426" style="font-size:9.5px">liaison directe //</text>`);
    }
  } else if (assigned.under.length) {
    const topY = Math.min(...assigned.under.map((it) => it.p[1] - boxH(it.e) / 2));
    p.push(`<text class="badge-label" x="${UNDER_X}" y="${topY - 12}" style="font-size:9.5px">maison / auxiliaire sur AC in</text>`);
  }

  // ---- Boîtes des entités (slots fixes) ----
  const entityBox = (e, x, y, w, h) => {
    const c = COLORS[e.kind];
    const top = y - h / 2;
    const fullName = String(e.name || '');
    const shortName = fullName.length > 17 ? `${fullName.slice(0, 16)}…` : fullName;
    const fs = shortName.length > 15 ? 10 : shortName.length > 13 ? 11 : shortName.length > 11 ? 12 : 14;
    if (e.phases) {
      const rows = e.phases.map((ph, i) =>
        `<text class="box-sub" x="${x + 36}" y="${top + 55 + i * 18}" style="font-size:10px">${ph.l}</text>` +
        `<text class="box-value" x="${x + w - 10}" y="${top + 55 + i * 18}" text-anchor="end" fill="${c}" style="font-size:13px">${fp(ph.w)}</text>`
      ).join('');
      return `
        <rect class="box" x="${x}" y="${top}" width="${w}" height="${h}" rx="12"/>
        <g transform="translate(${x + 12},${top + 8})">${icon(e.kind, 16, c)}</g>
        <text class="box-title" x="${x + 32}" y="${top + 22}" style="font-size:${fs}px">${shortName}</text>
        <text class="box-sub" x="${x + 32}" y="${top + 37}">${SUBS[e.kind]}</text>
        ${rows}
        <line class="divider" x1="${x + 12}" y1="${top + 101}" x2="${x + w - 12}" y2="${top + 101}"/>
        <text class="inv-total-label" x="${x + 36}" y="${top + 120}" style="font-size:12px">Total</text>
        <text class="box-value" x="${x + w - 10}" y="${top + 120}" text-anchor="end" fill="${c}" style="font-size:13px">${fp(e.w)}</text>`;
    }
    return `
      <rect class="box" x="${x}" y="${top}" width="${w}" height="${h}" rx="12"/>
      <g transform="translate(${x + 12},${top + 8})">${icon(e.kind, 16, c)}</g>
      <text class="box-title" x="${x + 32}" y="${top + 22}" style="font-size:${fs}px">${shortName}</text>
      <text class="box-value" x="${x + 32}" y="${top + 42}" fill="${c}" style="font-size:14px">${fp(e.w)}</text>
      <text class="box-sub" x="${x + 32}" y="${top + 57}">${SUBS[e.kind]}</text>`;
  };
  for (const z of ['in1', 'in2', 'out1', 'out2', 'under']) {
    for (const it of assigned[z]) {
      const [x, y, mode] = it.p;
      const w = BOX_W;
      const bx = x; // LEFT_X / RIGHT_X / UNDER_X
      boxLayer.push(entityBox(it.e, bx, y, w, boxH(it.e)));
    }
  }

  const shortRow = (name, max = 10) => {
    const t = String(name || '');
    return t.length > max ? `${t.slice(0, max - 1)}…` : t;
  };

  // ---- Blocs du haut : MPPT (4 trackers max), Batterie (4 max), Auxiliaire DC (4 max) ----
  // Ligne « Total » ajoutée dès qu'un bloc contient plusieurs lignes (somme des lignes).
  const topTotal = (x, y, w, color, value) =>
    `<line class="divider" x1="${x + 12}" y1="${y + 108}" x2="${x + w - 12}" y2="${y + 108}"/>` +
    `<text class="inv-total-label" x="${x + 14}" y="${y + 124}" style="font-size:12px">Total</text>` +
    `<text class="box-value" x="${x + w - 10}" y="${y + 124}" text-anchor="end" fill="${color}" style="font-size:13px">${fp(value)}</text>`;
  if (mppt.length) {
    const x = topX.mppt, y = TOP.y, w = TOP.w;
    const y0 = y + 54 + (4 - mppt.length) * 8;
    const rows = mppt.map((t, i) =>
      `<text class="box-sub" x="${x + 10}" y="${y0 + i * 15}" style="font-size:10.5px">${escapeXml(shortRow(t.name))}</text>` +
      `<text class="box-value" x="${x + w - 8}" y="${y0 + i * 15}" text-anchor="end" fill="${COLORS.pv}" style="font-size:13px">${fp(t.w)}</text>`
    ).join('');
    const total = topTotal(x, y, w, COLORS.pv, mpptTotal);
    boxLayer.push(`<rect class="box" x="${x}" y="${y}" width="${w}" height="${TOP.h}" rx="12"/>
      <g transform="translate(${x + 10},${y + 10})">${icon('mppt', 16, COLORS.pv)}</g>
      <text class="box-title" x="${x + 32}" y="${y + 24}" style="font-size:14px">MPPT</text>
      <text class="box-sub" x="${x + 32}" y="${y + 40}">${mppt.length} tracker${mppt.length > 1 ? 's' : ''}</text>
      ${rows}
      ${total}`);
  }
  if (batteries.length) {
    const x = topX.battery, y = TOP.y, w = TOP.w;
    const single = batteries.length === 1;
    const socB = batteries.find((b) => b.soc !== null && b.soc !== undefined);
    const sub = single
      ? (socB ? `SOC ${Math.round(socB.soc)} %` : 'Batterie')
      : `${batteries.length} unités${socB ? ` · ${Math.round(socB.soc)} %` : ''}`;
    const y0 = y + 54 + (4 - batteries.length) * 8;
    const body = batteries.map((b, i) =>
      `<text class="box-sub" x="${x + 10}" y="${y0 + i * 15}" style="font-size:10px">${escapeXml(shortRow(b.name))}</text>` +
      `<text class="box-value" x="${x + w - 8}" y="${y0 + i * 15}" text-anchor="end" fill="${COLORS.battery}" style="font-size:12px">${fp(b.w)}</text>`
    ).join('') + topTotal(x, y, w, COLORS.battery, batDisplayTotal);
    boxLayer.push(`<rect class="box" x="${x}" y="${y}" width="${w}" height="${TOP.h}" rx="12"/>
      <g transform="translate(${x + 10},${y + 10})">${icon('battery', 16, COLORS.battery)}</g>
      <text class="box-title" x="${x + 32}" y="${y + 24}" style="font-size:14px">Batterie</text>
      <text class="box-sub" x="${x + 32}" y="${y + 40}">${sub}</text>
      ${body}`);
  }
  if (auxDc.length) {
    const x = topX.auxdc, y = TOP.y, w = TOP.w;
    const y0 = y + 54 + (4 - auxDc.length) * 8;
    const rows = auxDc.map((a, i) =>
      `<text class="box-sub" x="${x + 10}" y="${y0 + i * 15}" style="font-size:10px">${escapeXml(shortRow(a.name, 8))}</text>` +
      `<text class="box-value" x="${x + w - 8}" y="${y0 + i * 15}" text-anchor="end" fill="${AUXDC}" style="font-size:12px">${fp(a.w)}</text>`
    ).join('');
    const total = topTotal(x, y, w, AUXDC, auxDisplayTotal);
    boxLayer.push(`<rect class="box" x="${x}" y="${y}" width="${w}" height="${TOP.h}" rx="12"/>
      <g transform="translate(${x + 10},${y + 10})">${icon('generator', 16, AUXDC)}</g>
      <text class="box-title" x="${x + 32}" y="${y + 24}" style="font-size:12.5px">Auxiliaire DC</text>
      <text class="box-sub" x="${x + 32}" y="${y + 40}">DC</text>
      ${rows}
      ${total}`);
  }

  // ---- Bloc MultiPlus (hauteur fixe = tri, ports à y fixes) ----
  const rows = labels.map((l, i) =>
    `<text class="inv-row-label" x="${INV.x + 18}" y="${INV.y + 92 + i * 22}">${l}</text>` +
    `<text class="inv-row-value" x="${INV.x + INV.w - 18}" y="${INV.y + 92 + i * 22}" text-anchor="end">${fp(scene.victron.rows[i])}</text>`
  ).join('');
  const divY = INV.y + 80 + labels.length * 22;
  const totalY = divY + 20;
  const topoTag = parallel ? 'parallèle' : 'série';
  const u = VICTRON[scene.victron.mode];
  const nominal = scene.victron.nominal ? ` · ${labels.length}×${scene.victron.nominal} kVA` : '';
  const sourceText = gridSourceText(scene);
  const fmtNum = (v, dec) => Number(v).toLocaleString('fr-FR', { minimumFractionDigits: dec, maximumFractionDigits: dec }).replace('-', '−');
  const metricLine = (label, m, keys) => {
    if (!m) return null;
    const parts = [];
    for (const [k, unit, dec] of keys) {
      if (m[k] === null || m[k] === undefined) continue;
      parts.push(k === 'power' ? fp(m[k]).replace(' ', '') : `${fmtNum(m[k], dec)}${unit}`);
    }
    return parts.length ? { label, text: parts.join(' · ') } : null;
  };
  const vMetrics = (scene.victron && scene.victron.metrics) || {};
  const metricLines = [
    metricLine('DC', vMetrics.dc, [['voltage', 'V', 1], ['current', 'A', 1], ['power', 'W', 0]]),
    metricLine('AC out', vMetrics.ac, [['voltage', 'V', 0], ['current', 'A', 1], ['power', 'W', 0], ['frequency', 'Hz', 1]]),
    metricLine('AC in', vMetrics.ac_in, [['voltage', 'V', 0], ['current', 'A', 1], ['power', 'W', 0], ['frequency', 'Hz', 1]]),
  ].filter(Boolean);
  const sourceY = INV.y + INV.h - 12;
  let metricsSvg = '';
  if (metricLines.length) {
    const top = totalY + 8;
    const bottom = sourceY - 11;
    const gap = bottom - top;
    if (gap > 8) {
      const n = metricLines.length;
      const spacing = Math.min(17, gap / n);
      const font = Math.max(7.5, Math.min(10.5, spacing * 0.74));
      const y0 = top + (gap - (n - 1) * spacing) / 2 + font * 0.35;
      metricsSvg = metricLines.map((l, i) => {
        const y = (y0 + i * spacing).toFixed(1);
        return `<text class="inv-source" x="${INV.x + 18}" y="${y}" style="font-size:${font.toFixed(1)}px;font-weight:600">${l.label}</text>` +
          `<text class="inv-source" x="${INV.x + INV.w - 18}" y="${y}" text-anchor="end" style="font-size:${font.toFixed(1)}px;fill:var(--text)">${escapeXml(l.text)}</text>`;
      }).join('');
    }
  }
  boxLayer.push(`
    <rect class="inv" x="${INV.x}" y="${INV.y}" width="${INV.w}" height="${INV.h}" rx="14"/>
    <g transform="translate(${INV.x + 18},${INV.y + 18})">${icon('inverter', 20, COLORS.inverter)}</g>
    <text class="inv-title" x="${INV.x + 46}" y="${INV.y + 33}">MultiPlus</text>
    <text class="inv-cfg" x="${INV.x + 46}" y="${INV.y + 51}">${topoTag} · ${u.tag}${nominal}</text>
    <line class="divider" x1="${INV.x + 18}" y1="${INV.y + 68}" x2="${INV.x + INV.w - 18}" y2="${INV.y + 68}"/>
    ${rows}
    <line class="divider" x1="${INV.x + 18}" y1="${divY}" x2="${INV.x + INV.w - 18}" y2="${divY}"/>
    <text class="inv-total-label" x="${INV.x + 18}" y="${totalY}">Total</text>
    <text class="inv-total-value" x="${INV.x + INV.w - 18}" y="${totalY}" text-anchor="end">${fp(scene.victron.total)}</text>
    ${metricsSvg}
    <text class="inv-source" x="${INV.x + 18}" y="${sourceY}">Source : ${sourceText}</text>
    ${assigned.in2.length ? `<circle cx="${INV.x}" cy="${PORT_UP}" r="4" fill="${COLORS.generator}"/>` : ''}
    ${acIn1.length ? `<circle cx="${INV.x}" cy="${PORT_LOW}" r="4" fill="${COLORS.grid}"/>` : ''}
    ${assigned.out2.length ? `<circle cx="${INV.x + INV.w}" cy="${PORT_UP}" r="4" fill="${COLORS.house}"/>` : ''}
    ${assigned.out1.length ? `<circle cx="${INV.x + INV.w}" cy="${PORT_LOW}" r="4" fill="${COLORS.house}"/>` : ''}
    ${hasDc ? `<circle cx="${INV.cx}" cy="${INV.y}" r="4" fill="${COLORS.battery}"/>` : ''}`);

  p.push(...boxLayer);
  p.push('</svg>');
  return p.join('');
}

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function decodeXml(value) {
  if (value.indexOf('&') === -1) return value;
  return value.replace(/&(lt|gt|quot|#39|amp);/g, (m, e) => (
    e === 'lt' ? '<' : e === 'gt' ? '>' : e === 'quot' ? '"' : e === '#39' ? "'" : '&'
  ));
}

// Sépare un rendu SVG en « squelette » structurel (balises, attributs, tracés)
// et valeurs dynamiques (contenus des <text>, data-speed des flux). Si le
// squelette est identique d'un relevé à l'autre, seules ces valeurs changent :
// le DOM et le canvas de particules sont alors mis à jour sur place, sans
// reconstruire le SVG ni ré-échantillonner les chemins.
function analyzeSvg(svgText) {
  const texts = [];
  let skeleton = svgText.replace(/<text([^>]*)>([^<]*)<\/text>/g, (m, attrs, content) => {
    texts.push(decodeXml(content));
    return `<text${attrs}></text>`;
  });
  const speeds = [];
  skeleton = skeleton.replace(/data-speed="([^"]*)"/g, (m, value) => {
    speeds.push(value);
    return 'data-speed=""';
  });
  return { skeleton, texts, speeds };
}

function patchSvgValues(svg, data) {
  const textEls = svg.querySelectorAll('text');
  const routeEls = svg.querySelectorAll('.flow-route');
  if (textEls.length !== data.texts.length || routeEls.length !== data.speeds.length) return false;
  for (let i = 0; i < textEls.length; i += 1) {
    const el = textEls[i];
    if (el.textContent !== data.texts[i]) el.textContent = data.texts[i];
  }
  for (let i = 0; i < routeEls.length; i += 1) {
    const el = routeEls[i];
    if (el.getAttribute('data-speed') !== data.speeds[i]) el.setAttribute('data-speed', data.speeds[i]);
  }
  return true;
}

function gridSourceText(scene) {
  const grid = scene.acIn1.find((e) => e.kind === 'grid');
  const parts = [];
  if (grid) parts.push(grid.w < 0 ? 'Réseau (export)' : grid.w > 0 ? 'Réseau (import)' : 'Réseau');
  if (scene.hasGenerator) parts.push('Groupe');
  if (parts.length) return parts.join(' + ');
  return scene.batteries && scene.batteries.length ? 'Batterie' : '—';
}

/* ------------------------------------------------------------------ */
/* Élément personnalisé                                                */
/* ------------------------------------------------------------------ */

class FlowCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = null;
    this._hass = null;
    this._built = false;
    this._sig = null;
    this._skeleton = null;
    this._particles = new Particles();
  }

  setConfig(config) {
    if (!config) throw new Error('flow-card : configuration manquante');
    this._config = normalizeConfig(config);
    this._build();
    if (this._hass) this._update();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    if (!this._built) this._build();
    this._update();
    this._syncTheme();
  }
  get hass() {
    return this._hass;
  }

  getCardSize() {
    return 8;
  }
  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  static async getConfigElement() {
    return document.createElement('flow-card-editor');
  }

  static getStubConfig() {
    return {};
  }

  connectedCallback() {
    if (this._config && !this._built) this._build();
    this._syncTheme(true);
    // Pause automatique : carte hors écran ou onglet caché → l'animation s'arrête
    // (économie CPU), et reprend quand elle redevient visible.
    if (typeof IntersectionObserver !== 'undefined' && !this._io) {
      this._io = new IntersectionObserver((entries) => {
        this._particles.setVisible(entries.some((e) => e.isIntersecting));
      }, { rootMargin: '200px 0px 200px 0px' });
      this._io.observe(this);
    }
    if (!this._visHandler) {
      this._visHandler = () => this._particles.setVisible(!document.hidden);
      document.addEventListener('visibilitychange', this._visHandler);
      this._particles.setVisible(!document.hidden);
    }
    this._particles.start();
  }

  disconnectedCallback() {
    if (this._io) {
      this._io.disconnect();
      this._io = null;
    }
    if (this._visHandler) {
      document.removeEventListener('visibilitychange', this._visHandler);
      this._visHandler = null;
    }
    this._particles.disconnect();
  }

  _syncTheme(force = false) {
    const now = Date.now();
    if (!force && this._themeAt && now - this._themeAt < 1500) return;
    this._themeAt = now;
    let lum = null;
    const cardEl = this.shadowRoot && this.shadowRoot.querySelector('ha-card');
    if (cardEl) lum = colorLuminance(getComputedStyle(cardEl).backgroundColor);
    if (lum === null) {
      const cs = getComputedStyle(this);
      const txt = cs.getPropertyValue('--primary-text-color').trim() || cs.getPropertyValue('--card-background-color').trim();
      const tl = colorLuminance(txt);
      // texte clair sur fond sombre => thème sombre ; texte foncé => thème clair
      if (tl !== null) lum = tl > 0.5 ? 0 : 1;
    }
    const theme = lum !== null && lum > 0.55 ? 'light' : 'dark';
    if (this.getAttribute('data-theme') !== theme) {
      this.setAttribute('data-theme', theme);
      this._particles.refreshTheme();
    }
  }

  _build() {
    if (!this._config) return;
    const header = this._config.show_header
      ? `<div class="header"><div class="title">${escapeHtml(this._config.title)}</div></div>`
      : '';
    this.shadowRoot.innerHTML = `
      <style>${STYLES}</style>
      <ha-card>${header}<div class="scene" data-scene></div></ha-card>
      ${SPRITE}`;
    this._built = true;
    this._sig = null;
    this._skeleton = null;
    this._syncTheme(true);
  }

  _update() {
    if (!this._config || !this._hass) return;
    const scene = buildScene(this._config, this._hass);
    const sig = JSON.stringify(scene);
    if (sig === this._sig) return;
    this._sig = sig;
    const host = this.shadowRoot.querySelector('[data-scene]');
    if (!host) return;
    const svgText = renderSvg(scene);
    const out = analyzeSvg(svgText);
    const existing = host.querySelector('svg');
    // Chemin incrémental : même squelette structurel → seuls les textes et les
    // vitesses des flux changent. On patche sur place : pas de innerHTML, pas de
    // recréation du canvas, pas de getPointAtLength, pas de reflow complet.
    if (existing && this._skeleton === out.skeleton
        && this._particles.routes.length === out.speeds.length
        && patchSvgValues(existing, out)) {
      this._particles.updateTargets(existing);
      return;
    }
    host.innerHTML = svgText;
    const svgEl = host.querySelector('svg');
    // Réserve la hauteur dès le rendu (ratio du viewBox) pour éviter tout
    // chevauchement en vue masonry / sections avant la mesure du navigateur.
    if (svgEl) {
      const vb = (svgEl.getAttribute('viewBox') || '').split(' ');
      if (vb.length === 4 && Number(vb[2]) && Number(vb[3])) host.style.aspectRatio = `${vb[2]} / ${vb[3]}`;
    }
    this._skeleton = out.skeleton;
    this._particles.sync(svgEl);
  }
}

function colorLuminance(text) {
  if (!text) return null;
  const s = String(text).trim();
  let m = s.match(/^#([0-9a-f]{3,8})$/i);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
    if (h.length < 6) return null;
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }
  m = s.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    const p = m[1].split(/[\s,/]+/).map(parseFloat).filter((v) => !Number.isNaN(v));
    if (p.length >= 3) {
      if (p.length >= 4 && p[3] === 0) return null;
      return (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255;
    }
  }
  return null;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/* ------------------------------------------------------------------ */
/* Éditeur visuel (configuration de la carte dans Lovelace)            */
/* ------------------------------------------------------------------ */

const UI_ICONS = {
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  grid: '<path d="M8 21l4-16 4 16"/><path d="M9 8h6M8 12h8M7 16h10M6 20h12"/>',
  generator: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M13 8l-4 5h3l-2 4 5-6h-3l1-3z"/>',
  house: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M9 20v-6h6v6"/>',
  load: '<path d="M9 2v6M15 2v6"/><path d="M6 8h12v3a6 6 0 01-12 0V8z"/><path d="M12 14v8"/>',
  pv: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  mppt: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="12" r="3"/><path d="M15 9l3 3-3 3"/>',
  battery: '<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10v4M6 11h5"/>',
  auxdc: '<path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z"/>',
  inverter: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M7 12h3l2-4 2 8 2-4h1"/>',
  chevron: '<path d="M6 9l6 6 6-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
};

const EDITOR_STYLES = `
  :host {
    display: block;
    --fc-text: var(--primary-text-color, #1f2937);
    --fc-muted: var(--secondary-text-color, #6b7280);
    --fc-accent: var(--primary-color, #03a9f4);
    --fc-on-accent: var(--text-primary-color, #fff);
    --fc-border: var(--divider-color, rgba(127, 127, 127, 0.35));
    --fc-card: var(--card-background-color, #ffffff);
    --fc-error: var(--error-color, #db4437);
    color: var(--fc-text);
    font-family: var(--paper-font-body1_-_font-family, var(--ha-font-family-body, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif));
    font-size: 14px;
    line-height: 1.35;
  }
  *, *::before, *::after { box-sizing: border-box; }
  [hidden] { display: none !important; }
  .ui-ico { display: inline-flex; align-items: center; justify-content: center; flex: none; }
  .editor { display: flex; flex-direction: column; gap: 12px; padding: 2px 0 8px; }

  .section { border: 1px solid var(--fc-border); border-radius: 14px; overflow: hidden; background: color-mix(in srgb, var(--fc-text) 2%, transparent); }
  .sec-head { display: flex; align-items: center; gap: 10px; width: 100%; padding: 12px 14px; background: none; border: 0; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .sec-head:hover { background: color-mix(in srgb, var(--fc-text) 4%, transparent); }
  .sec-ico { width: 32px; height: 32px; border-radius: 10px; display: grid; place-items: center; flex: none; color: var(--fc-accent); background: color-mix(in srgb, var(--fc-accent) 14%, transparent); }
  .sec-titles { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .sec-title { font-weight: 600; font-size: 14px; }
  .sec-sub { font-size: 12px; color: var(--fc-muted); margin-top: 1px; }
  .chev { color: var(--fc-muted); transition: transform .15s ease; }
  .section.collapsed .chev { transform: rotate(-90deg); }
  .sec-body { padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 10px; border-top: 1px solid color-mix(in srgb, var(--fc-border) 70%, transparent); }

  .field { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
  .lbl { font-size: 12px; font-weight: 600; color: var(--fc-muted); letter-spacing: .2px; }
  .hint { font-size: 11.5px; color: var(--fc-muted); line-height: 1.35; }
  .grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 10px; align-items: start; }
  .grid3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; align-items: start; }

  .inp { width: 100%; height: 40px; padding: 0 12px; border-radius: 9px; border: 1px solid var(--fc-border); background: var(--fc-card); color: var(--fc-text); font: inherit; outline: none; }
  .inp::placeholder { color: var(--fc-muted); opacity: .75; }
  .inp:focus { border-color: var(--fc-accent); box-shadow: 0 0 0 2px color-mix(in srgb, var(--fc-accent) 22%, transparent); }
  .inp[type=number] { appearance: textfield; -moz-appearance: textfield; }
  .inp[type=number]::-webkit-outer-spin-button, .inp[type=number]::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }

  .seg { display: inline-flex; flex-wrap: wrap; gap: 2px; padding: 3px; border-radius: 10px; background: color-mix(in srgb, var(--fc-text) 7%, transparent); align-self: flex-start; max-width: 100%; }
  .seg-btn { border: 0; background: transparent; color: var(--fc-muted); font: inherit; font-size: 12.5px; font-weight: 500; padding: 6px 11px; border-radius: 7px; cursor: pointer; white-space: nowrap; }
  .seg-btn:hover { color: var(--fc-text); }
  .seg-btn.active { background: var(--fc-accent); color: var(--fc-on-accent); font-weight: 600; box-shadow: 0 1px 2px rgba(0, 0, 0, .15); }

  .switch { display: inline-flex; align-items: center; gap: 8px; cursor: pointer; user-select: none; flex: none; position: relative; }
  .switch input { position: absolute; opacity: 0; width: 1px; height: 1px; pointer-events: none; }
  .switch .track { width: 36px; height: 20px; border-radius: 10px; background: color-mix(in srgb, var(--fc-text) 22%, transparent); position: relative; transition: background .15s; flex: none; }
  .switch .knob { position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: transform .15s; box-shadow: 0 1px 2px rgba(0, 0, 0, .25); }
  .switch input:checked + .track { background: var(--fc-accent); }
  .switch input:checked + .track .knob { transform: translateX(16px); }
  .switch input:focus-visible + .track { box-shadow: 0 0 0 2px color-mix(in srgb, var(--fc-accent) 35%, transparent); }
  .sw-label { font-size: 13px; color: var(--fc-text); }

  .block { border: 1px solid var(--fc-border); border-radius: 12px; padding: 10px 12px; }
  .block-head { display: flex; align-items: flex-start; gap: 10px; }
  .block-head > .ui-ico { color: var(--fc-muted); margin-top: 1px; }
  .block-titles { flex: 1; min-width: 0; }
  .block-title { font-size: 13.5px; font-weight: 600; }
  .block-hint { font-size: 11.5px; color: var(--fc-muted); margin-top: 1px; }
  .block-head .switch { margin-left: auto; }
  .block-body { margin-top: 10px; padding-top: 10px; border-top: 1px dashed color-mix(in srgb, var(--fc-border) 80%, transparent); display: flex; flex-direction: column; gap: 10px; }
  .block-body > .field > .lbl { margin-bottom: -1px; }

  .spec { display: flex; flex-direction: column; gap: 8px; }
  .spec-opts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; }
  .mini-field { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .mini-lbl { font-size: 12px; color: var(--fc-muted); }

  .item { border: 1px solid color-mix(in srgb, var(--fc-border) 85%, transparent); border-radius: 11px; padding: 8px 10px 10px; display: flex; flex-direction: column; gap: 8px; background: color-mix(in srgb, var(--fc-text) 2%, transparent); }
  .item-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .item-title { font-size: 11.5px; font-weight: 700; color: var(--fc-muted); text-transform: uppercase; letter-spacing: .5px; }
  .sw-row { display: flex; flex-wrap: wrap; gap: 8px 16px; align-items: center; }
  .icon-btn { width: 30px; height: 30px; border-radius: 8px; border: 0; background: transparent; color: var(--fc-muted); display: grid; place-items: center; cursor: pointer; padding: 0; flex: none; }
  .icon-btn:hover { background: color-mix(in srgb, var(--fc-text) 8%, transparent); color: var(--fc-text); }
  .icon-btn.danger:hover { color: var(--fc-error); background: color-mix(in srgb, var(--fc-error) 12%, transparent); }
  .add-btn { display: flex; align-items: center; justify-content: center; gap: 6px; width: 100%; padding: 9px 12px; border-radius: 10px; border: 1px dashed color-mix(in srgb, var(--fc-accent) 60%, var(--fc-border)); background: transparent; color: var(--fc-accent); font: inherit; font-size: 13px; font-weight: 600; cursor: pointer; }
  .add-btn:hover { background: color-mix(in srgb, var(--fc-accent) 9%, transparent); }
  .add-btn:disabled { opacity: .45; cursor: default; }
  .add-btn:disabled:hover { background: transparent; }
  .note { font-size: 12px; color: var(--fc-muted); background: color-mix(in srgb, var(--fc-text) 4%, transparent); border-radius: 9px; padding: 8px 10px; }

  .details { border: 1px solid var(--fc-border); border-radius: 11px; }
  .details > summary { cursor: pointer; padding: 9px 12px; font-size: 13px; font-weight: 600; list-style: none; display: flex; align-items: center; gap: 8px; }
  .details > summary::-webkit-details-marker { display: none; }
  .details > summary::before { content: '▸'; color: var(--fc-muted); font-size: 11px; }
  .details[open] > summary::before { transform: rotate(90deg); }
  .details-body { padding: 4px 12px 12px; display: flex; flex-direction: column; gap: 10px; }
  .group-title { font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .5px; color: var(--fc-muted); margin-top: 2px; }

  .kw-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .kw-input { position: relative; width: 120px; }
  .kw-input .inp { padding-right: 30px; }
  .suffix { position: absolute; right: 11px; top: 50%; transform: translateY(-50%); font-size: 12px; color: var(--fc-muted); pointer-events: none; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { border: 1px solid var(--fc-border); background: transparent; color: var(--fc-muted); font: inherit; font-size: 12px; padding: 4px 10px; border-radius: 999px; cursor: pointer; }
  .chip:hover { color: var(--fc-text); }
  .chip.active { border-color: var(--fc-accent); color: var(--fc-accent); background: color-mix(in srgb, var(--fc-accent) 10%, transparent); font-weight: 600; }

  ha-entity-picker { display: block; width: 100%; }
`;

let uiUid = 0;

function uiEl(tag, attrs, children) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'html') node.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
      else if (v === true) node.setAttribute(k, '');
      else node.setAttribute(k, v);
    }
  }
  if (children !== undefined && children !== null) {
    for (const c of Array.isArray(children) ? children : [children]) {
      if (c === undefined || c === null || c === false) continue;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
  }
  return node;
}

function uiIcon(name, size = 18) {
  return uiEl('span', {
    class: 'ui-ico',
    html: `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${UI_ICONS[name] || ''}</svg>`,
  });
}

function uiClone(obj) {
  return JSON.parse(JSON.stringify(obj === undefined || obj === null ? {} : obj));
}

function uiStable(value) {
  if (Array.isArray(value)) return '[' + value.map((v) => uiStable(v)).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().filter((k) => value[k] !== undefined).map((k) => JSON.stringify(k) + ':' + uiStable(value[k])).join(',') + '}';
  }
  return JSON.stringify(value);
}

function uiCfgGet(obj, path) {
  let o = obj;
  for (const k of path) {
    if (o === null || o === undefined) return undefined;
    o = o[k];
  }
  return o;
}

function uiCfgSet(obj, path, value) {
  let o = obj;
  for (let i = 0; i < path.length - 1; i += 1) {
    const k = path[i];
    if (!o[k] || typeof o[k] !== 'object') o[k] = typeof path[i + 1] === 'number' ? [] : {};
    o = o[k];
  }
  o[path[path.length - 1]] = value;
}

function uiCfgDelete(obj, path) {
  let o = obj;
  for (let i = 0; i < path.length - 1; i += 1) {
    o = o ? o[path[i]] : null;
    if (!o || typeof o !== 'object') return;
  }
  if (o && typeof o === 'object') delete o[path[path.length - 1]];
}

function uiSegmented(options, value, onChange) {
  const wrap = uiEl('div', { class: 'seg', role: 'group' });
  const btns = [];
  for (const opt of options) {
    const btn = uiEl('button', { type: 'button', class: 'seg-btn' + (opt.value === value ? ' active' : ''), text: opt.label });
    if (opt.title) btn.title = opt.title;
    btn.addEventListener('click', () => {
      if (btn.classList.contains('active')) return;
      for (const b of btns) b.classList.remove('active');
      btn.classList.add('active');
      onChange(opt.value);
    });
    btns.push(btn);
    wrap.appendChild(btn);
  }
  return wrap;
}

function uiSwitch(checked, label, onChange) {
  const input = uiEl('input', { type: 'checkbox' });
  input.checked = !!checked;
  input.addEventListener('change', () => onChange(input.checked));
  const el = uiEl('label', { class: 'switch' }, [
    input,
    uiEl('span', { class: 'track' }, [uiEl('span', { class: 'knob' })]),
    label ? uiEl('span', { class: 'sw-label', text: label }) : null,
  ]);
  return { el, input };
}

function uiTextInput(value, opts = {}) {
  const input = uiEl('input', {
    class: 'inp',
    type: opts.numeric ? 'number' : 'text',
    placeholder: opts.placeholder || '',
    autocomplete: 'off',
    spellcheck: 'false',
  });
  if (opts.numeric) {
    input.setAttribute('inputmode', 'decimal');
    if (opts.min !== undefined) input.min = opts.min;
    if (opts.step !== undefined) input.step = opts.step;
  }
  input.value = value === undefined || value === null ? '' : String(value);
  if (opts.onValue) {
    input.addEventListener('input', () => opts.onValue(input.value, false));
    input.addEventListener('change', () => opts.onValue(input.value, true));
  }
  return input;
}

function uiField(label, control, hint) {
  return uiEl('div', { class: 'field' }, [
    label ? uiEl('span', { class: 'lbl', text: label }) : null,
    control,
    hint ? uiEl('span', { class: 'hint', text: hint }) : null,
  ]);
}

function uiEntityPicker(editor, opts) {
  const value = opts.value || '';
  if (customElements.get('ha-entity-picker')) {
    const picker = document.createElement('ha-entity-picker');
    picker.hass = editor._hass;
    picker.value = value;
    if (opts.label) picker.label = opts.label;
    if (opts.helper) picker.helper = opts.helper;
    picker.includeDomains = opts.domains || ['sensor', 'input_number', 'number'];
    picker.allowCustomEntity = true;
    picker.addEventListener('value-changed', (e) => {
      e.stopPropagation();
      opts.onValue(e.detail.value || '', true);
    });
    return picker;
  }
  // Repli hors Home Assistant (page de test) : champ texte + datalist.
  const holder = uiEl('div', { class: 'field' });
  if (opts.label) holder.appendChild(uiEl('span', { class: 'lbl', text: opts.label }));
  const listId = 'fc-ent-list-' + (++uiUid);
  const input = uiEl('input', {
    class: 'inp', type: 'text', placeholder: opts.placeholder || 'sensor.…',
    autocomplete: 'off', spellcheck: 'false', list: listId,
  });
  input.value = value;
  const list = uiEl('datalist', { id: listId });
  input.addEventListener('focus', () => {
    if (list.childElementCount || !editor._hass || !editor._hass.states) return;
    const ids = Object.keys(editor._hass.states).filter((id) => /^(sensor|input_number|number)\./.test(id)).sort();
    for (const id of ids) list.appendChild(uiEl('option', { value: id }));
  });
  input.addEventListener('input', () => opts.onValue(input.value.trim(), false));
  input.addEventListener('change', () => opts.onValue(input.value.trim(), true));
  holder.appendChild(input);
  holder.appendChild(list);
  return holder;
}

/* ---- Capteurs de puissance (entité unique ou triphasé) ---- */

function uiHasSpecContent(spec) {
  if (!spec) return false;
  if (typeof spec === 'string') return spec.trim() !== '';
  if (typeof spec !== 'object') return false;
  if (Array.isArray(spec.values)) return spec.values.some((v) => !!v);
  return !!spec.entity;
}

function uiSpecState(spec) {
  const st = { kind: 'single', entity: '', values: ['', '', ''], total: '', invert: false, phases: 'auto' };
  if (typeof spec === 'string') {
    st.entity = spec;
    return st;
  }
  if (spec && typeof spec === 'object') {
    if (Array.isArray(spec.values)) {
      st.kind = 'tri';
      st.values = [spec.values[0] || '', spec.values[1] || '', spec.values[2] || ''];
    } else {
      st.entity = spec.entity || '';
    }
    if (typeof spec.total === 'string') st.total = spec.total;
    else if (spec.total && typeof spec.total === 'object') st.total = spec.total.entity || '';
    st.invert = !!spec.invert;
    st.phases = spec.phases === true ? 'true' : spec.phases === false ? 'false' : 'auto';
  }
  return st;
}

function uiSpecEditor(editor, opts) {
  const state = uiSpecState(opts.spec);
  const root = uiEl('div', { class: 'spec' });
  const notify = (immediate) => { if (opts.onChange) opts.onChange(immediate); };

  const modeSeg = uiSegmented([
    { value: 'single', label: 'Entité unique' },
    { value: 'tri', label: 'Triphasé L1 · L2 · L3' },
  ], state.kind, (v) => {
    state.kind = v;
    state.entity = '';
    state.values = ['', '', ''];
    state.total = '';
    renderFields();
    notify(true);
  });
  const entityHolder = uiEl('div', { class: 'grid3' });
  const triHolder = uiEl('div', { class: 'grid3' });
  const totalField = uiEl('div', { class: 'grid2' });

  function renderFields() {
    entityHolder.replaceChildren();
    triHolder.replaceChildren();
    totalField.replaceChildren();
    entityHolder.hidden = state.kind !== 'single';
    triHolder.hidden = state.kind !== 'tri';
    totalField.hidden = state.kind !== 'tri';
    if (state.kind === 'single') {
      entityHolder.appendChild(uiEntityPicker(editor, {
        value: state.entity,
        label: opts.entityLabel || 'Entité',
        onValue: (v, immediate) => { state.entity = v; notify(immediate); },
      }));
    } else {
      ['L1', 'L2', 'L3'].forEach((ph, i) => {
        triHolder.appendChild(uiEntityPicker(editor, {
          value: state.values[i],
          label: ph,
          onValue: (v, immediate) => { state.values[i] = v; notify(immediate); },
        }));
      });
      totalField.appendChild(uiEntityPicker(editor, {
        value: state.total,
        label: 'Total (optionnel)',
        onValue: (v, immediate) => { state.total = v; notify(immediate); },
      }));
    }
  }
  renderFields();

  const optsRow = uiEl('div', { class: 'spec-opts' });
  if (opts.invert !== false) {
    const sw = uiSwitch(state.invert, 'Inverser le signe', (v) => { state.invert = v; notify(true); });
    sw.el.title = 'invert : inverse le signe du capteur (valeur affichée et flux)';
    optsRow.appendChild(sw.el);
  }
  if (opts.phases !== false) {
    const phaseSeg = uiSegmented([
      { value: 'auto', label: 'Auto', title: 'Affichage par défaut selon la zone (mono / tri)' },
      { value: 'true', label: 'Par phase', title: 'phases: true — forcer L1 / L2 / L3 (un capteur unique est réparti également)' },
      { value: 'false', label: 'Unique', title: 'phases: false — forcer une valeur unique (total)' },
    ], state.phases, (v) => { state.phases = v; notify(true); });
    optsRow.appendChild(uiEl('div', { class: 'mini-field' }, [
      uiEl('span', { class: 'mini-lbl', text: 'Phases' }),
      phaseSeg,
    ]));
  }
  root.append(modeSeg, entityHolder, triHolder, totalField, optsRow);
  return {
    el: root,
    read: () => ({ ...state, values: state.values.slice() }),
  };
}

function uiWritePowerSpec(config, path, model, extras) {
  const existing = uiCfgGet(config, path);
  const base = existing && typeof existing === 'object' && !Array.isArray(existing) ? existing : {};
  const out = { ...base };
  delete out.entity; delete out.values; delete out.total; delete out.invert; delete out.phases;
  for (const [k, v] of Object.entries(extras || {})) {
    if (v === undefined || v === null || v === '') delete out[k];
    else out[k] = v;
  }
  const single = model.kind !== 'tri';
  const hasContent = single ? !!model.entity : model.values.every((v) => !!v);
  if (!hasContent) {
    uiCfgDelete(config, path);
    return;
  }
  if (single) {
    out.entity = model.entity;
    if (model.invert) out.invert = true;
    if (model.phases !== 'auto') out.phases = model.phases === 'true';
    const keys = Object.keys(out);
    if (keys.length === 1 && keys[0] === 'entity') uiCfgSet(config, path, model.entity);
    else uiCfgSet(config, path, out);
  } else {
    out.values = model.values.slice();
    if (model.total) out.total = model.total;
    if (model.invert) out.invert = true;
    if (model.phases !== 'auto') out.phases = model.phases === 'true';
    uiCfgSet(config, path, out);
  }
}

/* ---- Blocs / sections ---- */

function uiOptionalBlock(editor, o) {
  const sw = uiSwitch(o.open, '', (v) => editor._toggleBlock(o.key, o.path, v, o.placeholder));
  const head = uiEl('div', { class: 'block-head' }, [
    o.icon ? uiIcon(o.icon, 18) : null,
    uiEl('div', { class: 'block-titles' }, [
      uiEl('div', { class: 'block-title', text: o.title }),
      o.hint ? uiEl('div', { class: 'block-hint', text: o.hint }) : null,
    ]),
    sw.el,
  ]);
  const root = uiEl('div', { class: 'block' }, [head]);
  if (o.open) {
    const body = uiEl('div', { class: 'block-body' });
    if (typeof o.body === 'function') o.body(body);
    else if (o.body) body.appendChild(o.body);
    root.appendChild(body);
  }
  return root;
}

function uiBuildPowerBlock(editor, o) {
  const path = o.path;
  const raw = uiCfgGet(editor._config, path);
  const open = uiHasSpecContent(raw) || editor._open.has(o.key);
  const rawObj = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const extraState = {};
  for (const ex of o.extras || []) {
    const v = rawObj[ex.key];
    extraState[ex.key] = v !== undefined && v !== null && v !== '' ? v : (ex.default !== undefined ? ex.default : '');
  }
  let specEd = null;
  const commit = (immediate) => {
    if (!specEd) return;
    const extras = {};
    for (const ex of o.extras || []) {
      let v = extraState[ex.key];
      if (typeof v === 'string') v = v.trim();
      if (!v) continue;
      if (ex.type === 'seg' && v === ex.default) continue;
      extras[ex.key] = v;
    }
    editor._applySpec(path, specEd.read(), extras, immediate);
  };
  return uiOptionalBlock(editor, {
    key: o.key, path, title: o.title, hint: o.hint, icon: o.icon, open, placeholder: {},
    body: (host) => {
      for (const ex of o.extras || []) {
        if (ex.type === 'text') {
          host.appendChild(uiField(ex.label, uiTextInput(extraState[ex.key], {
            placeholder: ex.placeholder || '',
            onValue: (v, immediate) => { extraState[ex.key] = v; commit(immediate); },
          }), ex.hint));
        } else if (ex.type === 'seg') {
          host.appendChild(uiField(ex.label, uiSegmented(ex.options, extraState[ex.key], (v) => {
            extraState[ex.key] = v;
            commit(true);
          }), ex.hint));
        }
      }
      specEd = uiSpecEditor(editor, {
        spec: raw, invert: o.invert, phases: o.phases,
        onChange: (immediate) => commit(immediate),
      });
      host.appendChild(specEd.el);
    },
  });
}

function uiBuildPowerList(editor, o) {
  const key = o.path[0];
  const raw = uiCfgGet(editor._config, o.path);
  const rows = (Array.isArray(raw) ? raw : []).map((item) => {
    const obj = typeof item === 'string' ? { entity: item } : (item && typeof item === 'object' ? item : {});
    return {
      spec: item,
      name: obj.name || '',
      extra: typeof item === 'object' && item ? { ...item } : {},
    };
  });

  const commit = (immediate) => {
    const items = [];
    for (const row of rows) {
      if (!row.specEd) continue;
      const st = row.specEd.read();
      const name = (row.name || '').trim();
      const content = st.kind === 'tri' ? st.values.every((v) => !!v) : !!st.entity;
      if (!content) continue;
      const out = { ...(row.extra || {}) };
      delete out.name; delete out.entity; delete out.values; delete out.total; delete out.invert; delete out.phases;
      if (name) out.name = name;
      if (st.kind === 'tri') {
        out.values = st.values.slice();
        if (st.total) out.total = st.total;
        if (st.invert) out.invert = true;
        if (st.phases !== 'auto') out.phases = st.phases === 'true';
        items.push(out);
      } else {
        out.entity = st.entity;
        if (st.invert) out.invert = true;
        if (st.phases !== 'auto') out.phases = st.phases === 'true';
        const keys = Object.keys(out);
        if (keys.length === 1 && keys[0] === 'entity') items.push(out.entity);
        else items.push(out);
      }
    }
    const cfg = editor._config;
    if (items.length) cfg[key] = items;
    else delete cfg[key];
    if (immediate) editor._emit(); else editor._queueEmit();
  };

  const listHost = uiEl('div', { class: 'list' });
  const addBtn = uiEl('button', { type: 'button', class: 'add-btn' }, [uiIcon('plus', 16), o.addLabel || 'Ajouter']);
  addBtn.addEventListener('click', () => {
    rows.push({ spec: null, name: '', extra: {}, specEd: null });
    renderRows();
  });

  function buildRow(row, i) {
    const title = `${o.itemLabel || 'Élément'} ${i + 1}`;
    const del = uiEl('button', { type: 'button', class: 'icon-btn danger', title: 'Supprimer', 'aria-label': `Supprimer ${title}` }, [uiIcon('trash', 16)]);
    del.addEventListener('click', () => {
      rows.splice(i, 1);
      renderRows();
      commit(true);
    });
    const nameInput = uiTextInput(row.name, {
      placeholder: `${o.itemLabel || 'Élément'} ${i + 1}`,
      onValue: (v, immediate) => { row.name = v; commit(immediate); },
    });
    const specEd = uiSpecEditor(editor, {
      spec: row.spec,
      onChange: (immediate) => commit(immediate),
    });
    row.specEd = specEd;
    return uiEl('div', { class: 'item' }, [
      uiEl('div', { class: 'item-head' }, [uiEl('span', { class: 'item-title', text: title }), del]),
      uiField('Nom affiché', nameInput),
      specEd.el,
    ]);
  }

  function renderRows() {
    listHost.replaceChildren();
    rows.forEach((row, i) => listHost.appendChild(buildRow(row, i)));
  }
  renderRows();

  return uiEl('div', { class: 'block' }, [
    uiEl('div', { class: 'block-head' }, [
      uiIcon('load', 18),
      uiEl('div', { class: 'block-titles' }, [
        uiEl('div', { class: 'block-title', text: o.title }),
        o.hint ? uiEl('div', { class: 'block-hint', text: o.hint }) : null,
      ]),
    ]),
    uiEl('div', { class: 'block-body' }, [listHost, addBtn]),
  ]);
}

/* ---- Blocs DC : MPPT, batteries, auxiliaire DC ---- */

function uiDcPresent(config, key) {
  const raw = config[key];
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  return (Array.isArray(raw.items) && raw.items.length > 0) || !!raw.total;
}

function uiDcBlockRaw(config, key) {
  const raw = config[key];
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
}

function uiDcTotalEntity(raw) {
  const t = raw.total;
  if (!t) return '';
  if (typeof t === 'string') return t;
  return typeof t === 'object' && t.entity ? t.entity : '';
}

function uiBuildDcBlock(editor, o) {
  const key = o.key;
  const cfgRaw = editor._config[key];
  const raw = uiDcBlockRaw(editor._config, key);
  const open = !!cfgRaw || editor._open.has(key);
  const rows = (Array.isArray(raw.items) ? raw.items : []).slice(0, o.max).map((it) => {
    const obj = typeof it === 'string' ? { entity: it } : (it && typeof it === 'object' ? it : {});
    return {
      extra: typeof it === 'object' && it ? { ...it } : {},
      name: obj.name || '',
      entity: obj.entity || '',
      soc: obj.soc || '',
      invert: !!obj.invert,
      reverse: !!obj.reverse,
    };
  });
  let totalEntity = uiDcTotalEntity(raw);

  const commit = (immediate) => {
    const items = [];
    for (const row of rows) {
      const entity = (row.entity || '').trim();
      if (!entity) continue;
      const out = { ...(row.extra || {}) };
      delete out.name; delete out.entity; delete out.soc; delete out.invert; delete out.reverse;
      const name = (row.name || '').trim();
      if (name) out.name = name;
      out.entity = entity;
      if (o.hasSoc && (row.soc || '').trim()) out.soc = row.soc.trim();
      if (row.invert) out.invert = true;
      if (o.hasReverse && row.reverse) out.reverse = true;
      items.push(out);
    }
    const cfg = editor._config;
    const curRaw = uiDcBlockRaw(cfg, key);
    const out = { ...curRaw };
    delete out.items; delete out.total;
    const te = (totalEntity || '').trim();
    if (te) {
      if (curRaw.total && typeof curRaw.total === 'object') out.total = { ...curRaw.total, entity: te };
      else out.total = te;
    }
    if (items.length) out.items = items;
    if (Object.keys(out).length) cfg[key] = out; else delete cfg[key];
    if (immediate) editor._emit(); else editor._queueEmit();
  };

  const listHost = uiEl('div', { class: 'list' });
  const addBtn = uiEl('button', { type: 'button', class: 'add-btn' }, [uiIcon('plus', 16), o.addLabel]);
  addBtn.addEventListener('click', () => {
    if (rows.length >= o.max) return;
    rows.push({ extra: {}, name: '', entity: '', soc: '', invert: false, reverse: false });
    renderRows();
  });

  function buildRow(row, i) {
    const title = `${o.rowLabel} ${i + 1}`;
    const del = uiEl('button', { type: 'button', class: 'icon-btn danger', title: 'Supprimer', 'aria-label': `Supprimer ${title}` }, [uiIcon('trash', 16)]);
    del.addEventListener('click', () => {
      rows.splice(i, 1);
      renderRows();
      commit(true);
    });
    const nameInput = uiTextInput(row.name, {
      placeholder: `${o.namePrefix}${i + 1}`,
      onValue: (v, immediate) => { row.name = v; commit(immediate); },
    });
    const grid = uiEl('div', { class: 'grid2' }, [
      uiField('Nom affiché', nameInput),
      uiEntityPicker(editor, {
        value: row.entity,
        label: 'Entité',
        onValue: (v, immediate) => { row.entity = v; commit(immediate); },
      }),
    ]);
    const parts = [uiEl('div', { class: 'item-head' }, [uiEl('span', { class: 'item-title', text: title }), del]), grid];
    if (o.hasSoc) {
      parts.push(uiEntityPicker(editor, {
        value: row.soc,
        label: 'SOC (optionnel)',
        onValue: (v, immediate) => { row.soc = v; commit(immediate); },
      }));
    }
    const swRow = uiEl('div', { class: 'sw-row' });
    const swInv = uiSwitch(row.invert, 'Inverser le signe (invert)', (v) => { row.invert = v; commit(true); });
    swRow.appendChild(swInv.el);
    if (o.hasReverse) {
      const swRev = uiSwitch(row.reverse, 'Inverser le flux seul (reverse)', (v) => { row.reverse = v; commit(true); });
      swRow.appendChild(swRev.el);
    }
    parts.push(swRow);
    return uiEl('div', { class: 'item' }, parts);
  }

  function renderRows() {
    listHost.replaceChildren();
    rows.forEach((row, i) => listHost.appendChild(buildRow(row, i)));
    addBtn.disabled = rows.length >= o.max;
    addBtn.title = addBtn.disabled ? `Maximum ${o.max} atteint` : '';
  }
  renderRows();

  return uiOptionalBlock(editor, {
    key, path: [key], title: o.title, hint: o.hint, icon: o.icon, open,
    body: (host) => {
      host.appendChild(listHost);
      host.appendChild(addBtn);
      const totalPicker = uiEntityPicker(editor, {
        value: totalEntity,
        label: 'Total (optionnel)',
        onValue: (v, immediate) => { totalEntity = v; commit(immediate); },
      });
      host.appendChild(uiField(null, totalPicker, 'Total optionnel : surcharge la somme des lignes (ligne Total et bilan DC) si défini.'));
    },
  });
}

/* ---- Sections ---- */

function uiSection(editor, o) {
  let collapsed = editor._sectionState.has(o.id) ? editor._sectionState.get(o.id) : !!o.defaultCollapsed;
  const body = uiEl('div', { class: 'sec-body' }, o.children);
  body.hidden = collapsed;
  const chev = uiIcon('chevron', 18);
  chev.classList.add('chev');
  const head = uiEl('button', {
    type: 'button', class: 'sec-head',
    'aria-expanded': collapsed ? 'false' : 'true',
  }, [
    uiEl('span', { class: 'sec-ico' }, [uiIcon(o.icon || 'sliders', 18)]),
    uiEl('span', { class: 'sec-titles' }, [
      uiEl('span', { class: 'sec-title', text: o.title }),
      o.subtitle ? uiEl('span', { class: 'sec-sub', text: o.subtitle }) : null,
    ]),
    chev,
  ]);
  const root = uiEl('section', { class: 'section' + (collapsed ? ' collapsed' : '') }, [head, body]);
  head.addEventListener('click', () => {
    collapsed = !collapsed;
    editor._sectionState.set(o.id, collapsed);
    body.hidden = collapsed;
    root.classList.toggle('collapsed', collapsed);
    head.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  });
  return root;
}

function uiBuildGeneral(editor) {
  const c = editor._config;
  const body = [];

  const titleInput = uiTextInput(c.title !== undefined ? c.title : '', {
    placeholder: 'Flux énergie',
    onValue: (v, immediate) => {
      if (v.trim() !== '') editor._config.title = v;
      else delete editor._config.title;
      if (immediate) editor._emit(); else editor._queueEmit();
    },
  });
  const headerSw = uiSwitch(c.show_header === true, 'Afficher le titre au-dessus du schéma', (v) => {
    if (v) editor._config.show_header = true;
    else delete editor._config.show_header;
    editor._emit();
  });
  body.push(uiEl('div', { class: 'grid2' }, [
    uiField('Titre de la carte', titleInput, 'Affiché seulement si l’en-tête est activé.'),
    uiField('En-tête (show_header)', headerSw.el),
  ]));

  const phaseField = (label, key, hint) => uiField(label, uiSegmented([
    { value: 'mono', label: 'Mono' },
    { value: 'tri', label: 'Tri' },
  ], c[key] === 'tri' ? 'tri' : 'mono', (v) => {
    if (v === 'mono') delete editor._config[key];
    else editor._config[key] = v;
    editor._emit();
  }), hint);
  body.push(phaseField('Système AC (system)', 'system', 'Zones AC IN, AC OUT 2 et onduleur PV AC IN : mono ou triphasé.'));
  body.push(phaseField('Bloc MultiPlus (victron)', 'victron', 'Lignes du bloc onduleur : P (mono) ou L1 / L2 / L3 (tri).'));
  body.push(phaseField('Côté AC OUT 1 (acout1)', 'acout1', 'Maison protégée, auxiliaires et charges sur AC OUT 1.'));

  body.push(uiField('Topologie (topo)', uiSegmented([
    { value: 'serie', label: 'Série' },
    { value: 'parallele', label: 'Parallèle (//)' },
  ], c.topo === 'parallele' ? 'parallele' : 'serie', (v) => {
    if (v === 'serie') delete editor._config.topo;
    else editor._config.topo = v;
    editor._emit();
  }), 'Parallèle : le réseau alimente directement les charges non protégées sous le Victron ; AC OUT 1 devient protégé.'));

  const kwVal = Number.isFinite(Number(c.kw_threshold)) && Number(c.kw_threshold) > 0 ? Number(c.kw_threshold) : 1000;
  const chips = uiEl('div', { class: 'chips' });
  const chipBtns = [];
  const markChip = (v) => {
    for (const [val, btn] of chipBtns) btn.classList.toggle('active', val === Number(v));
  };
  const applyKw = (v, immediate) => {
    if (v === '' || v === null) {
      delete editor._config.kw_threshold;
    } else {
      const n = Number(v);
      if (!Number.isFinite(n) || n <= 0) return;
      if (n === 1000) delete editor._config.kw_threshold;
      else editor._config.kw_threshold = n;
    }
    if (immediate) editor._emit(); else editor._queueEmit();
  };
  const kwInput = uiTextInput(kwVal, {
    numeric: true, min: 1, step: 1,
    onValue: (v, immediate) => { markChip(v); applyKw(v, immediate); },
  });
  for (const p of [1, 100, 1000, 10000]) {
    const btn = uiEl('button', { type: 'button', class: 'chip' + (p === kwVal ? ' active' : ''), text: String(p) });
    btn.title = `Seuil ${p} W`;
    btn.addEventListener('click', () => {
      kwInput.value = String(p);
      markChip(p);
      applyKw(p, true);
    });
    chipBtns.push([p, btn]);
    chips.appendChild(btn);
  }
  body.push(uiField('Seuil d’affichage kW (kw_threshold, en W)', uiEl('div', { class: 'kw-row' }, [
    uiEl('div', { class: 'kw-input' }, [kwInput, uiEl('span', { class: 'suffix', text: 'W' })]),
    chips,
  ]), 'Les puissances sous ce seuil s’affichent en W, au-dessus en kW. 1000 W par défaut.'));

  return uiSection(editor, {
    id: 'general', title: 'Général', icon: 'sliders',
    subtitle: 'Titre, phases, topologie et seuil d’affichage',
    children: body,
  });
}

function uiBuildSources(editor) {
  const body = [];
  body.push(uiBuildPowerBlock(editor, {
    key: 'grid', path: ['grid'], title: 'Réseau', icon: 'grid',
    hint: 'Compteur réseau sur AC IN 1 · + import, − export',
    spec: editor._config.grid,
  }));
  body.push(uiBuildPowerBlock(editor, {
    key: 'generator', path: ['generator'], title: 'Groupe électrogène', icon: 'generator',
    hint: 'Groupe · + production',
    spec: editor._config.generator,
    extras: [{
      key: 'input', type: 'seg', label: 'Entrée (input)',
      options: [
        { value: 'ac_in1', label: 'AC IN 1 (avec réseau)' },
        { value: 'ac_in2', label: 'AC IN 2 (dédié)' },
      ],
      default: 'ac_in1',
    }],
  }));
  body.push(uiBuildPowerBlock(editor, {
    key: 'micro_in1', path: ['micro_in1'], title: 'Onduleur PV (AC IN 1)', icon: 'pv',
    hint: 'Onduleur PV AC sur AC IN 1 · + production',
    spec: editor._config.micro_in1,
  }));
  const hasContent = uiHasSpecContent(editor._config.grid) || uiHasSpecContent(editor._config.generator) || uiHasSpecContent(editor._config.micro_in1);
  return uiSection(editor, {
    id: 'sources', title: 'Réseau & AC IN', icon: 'grid',
    subtitle: 'Réseau, groupe électrogène et onduleur PV sur AC IN 1 / AC IN 2',
    defaultCollapsed: !hasContent,
    children: body,
  });
}

function uiBuildLoads(editor) {
  const body = [];
  body.push(uiBuildPowerBlock(editor, {
    key: 'house', path: ['house'], title: 'Maison', icon: 'house',
    hint: 'Sans bus : Maison protégée (AC OUT 1) · bus AC IN : Maison non protégée',
    spec: editor._config.house,
    extras: [{
      key: 'bus', type: 'seg', label: 'Raccordement (bus)',
      options: [
        { value: 'ac_out1', label: 'AC OUT 1 (protégée)' },
        { value: 'ac_in', label: 'AC IN (non protégée)' },
      ],
      default: 'ac_out1',
    }],
  }));
  const auxExtras = (placeholder) => [
    { key: 'name', type: 'text', label: 'Nom affiché (name)', placeholder },
    {
      key: 'bus', type: 'seg', label: 'Raccordement (bus)',
      options: [
        { value: 'ac_out1', label: 'AC OUT 1' },
        { value: 'ac_out2', label: 'AC OUT 2' },
        { value: 'ac_in', label: 'AC IN' },
      ],
      default: 'ac_out1',
    },
  ];
  body.push(uiBuildPowerBlock(editor, {
    key: 'aux1', path: ['aux1'], title: 'Auxiliaire 1', icon: 'load',
    hint: 'Charge auxiliaire · consommation', spec: editor._config.aux1, extras: auxExtras('Auxiliaire 1'),
  }));
  body.push(uiBuildPowerBlock(editor, {
    key: 'aux2', path: ['aux2'], title: 'Auxiliaire 2', icon: 'load',
    hint: 'Charge auxiliaire · consommation', spec: editor._config.aux2, extras: auxExtras('Auxiliaire 2'),
  }));
  body.push(uiBuildPowerBlock(editor, {
    key: 'micro_out1', path: ['micro_out1'], title: 'Onduleur PV (AC OUT 1)', icon: 'pv',
    hint: 'Onduleur PV AC sur AC OUT 1 · + production', spec: editor._config.micro_out1,
  }));
  body.push(uiBuildPowerList(editor, {
    path: ['out1'], title: 'Charges supplémentaires (out1)',
    hint: 'Remplissent les slots libres d’AC OUT 1, puis débordent en dessous.',
    itemLabel: 'Charge', addLabel: 'Ajouter une charge',
  }));
  const hasContent = uiHasSpecContent(editor._config.house) || uiHasSpecContent(editor._config.aux1)
    || uiHasSpecContent(editor._config.aux2) || uiHasSpecContent(editor._config.micro_out1)
    || (Array.isArray(editor._config.out1) && editor._config.out1.length > 0);
  return uiSection(editor, {
    id: 'loads', title: 'Maison & AC OUT 1', icon: 'house',
    subtitle: 'Maison, auxiliaires, onduleur PV et charges sur AC OUT 1',
    defaultCollapsed: !hasContent,
    children: body,
  });
}

function uiBuildOut2(editor) {
  const body = [];
  body.push(uiEl('div', {
    class: 'note',
    text: 'Pour placer Auxiliaire 1 ou 2 sur AC OUT 2, choisissez le bus « AC OUT 2 » dans la section « Maison & AC OUT 1 ».',
  }));
  body.push(uiBuildPowerBlock(editor, {
    key: 'micro_out2', path: ['micro_out2'], title: 'Onduleur PV (AC OUT 2)', icon: 'pv',
    hint: 'Onduleur PV AC sur AC OUT 2 · + production', spec: editor._config.micro_out2,
  }));
  body.push(uiBuildPowerList(editor, {
    path: ['out2'], title: 'Charges AC OUT 2 (out2)',
    hint: 'Charges sur la sortie AC OUT 2 optionnelle (non protégée).',
    itemLabel: 'Charge', addLabel: 'Ajouter une charge',
  }));
  const hasContent = uiHasSpecContent(editor._config.micro_out2) || (Array.isArray(editor._config.out2) && editor._config.out2.length > 0);
  return uiSection(editor, {
    id: 'out2', title: 'AC OUT 2 (optionnel)', icon: 'load',
    subtitle: 'Sortie AC non protégée optionnelle — charges et onduleur PV',
    defaultCollapsed: !hasContent,
    children: body,
  });
}

function uiBuildDc(editor) {
  const body = [];
  body.push(uiBuildDcBlock(editor, {
    key: 'mppt', title: 'MPPT', icon: 'mppt',
    hint: 'Jusqu’à 4 trackers · + production',
    max: 4, rowLabel: 'Tracker', namePrefix: 'T',
    hasSoc: false, hasReverse: false, addLabel: 'Ajouter un tracker',
  }));
  body.push(uiBuildDcBlock(editor, {
    key: 'battery', title: 'Batterie', icon: 'battery',
    hint: 'Jusqu’à 4 batteries · + charge, − décharge (convention Victron)',
    max: 4, rowLabel: 'Batterie', namePrefix: 'B',
    hasSoc: true, hasReverse: true, addLabel: 'Ajouter une batterie',
  }));
  body.push(uiBuildDcBlock(editor, {
    key: 'aux_dc', title: 'Auxiliaire DC', icon: 'auxdc',
    hint: 'Jusqu’à 4 entrées · + prélève sur le bus DC, − injecte dans le bus',
    max: 4, rowLabel: 'Entrée', namePrefix: 'A',
    hasSoc: false, hasReverse: true, addLabel: 'Ajouter une entrée',
  }));
  const hasContent = uiDcPresent(editor._config, 'mppt') || uiDcPresent(editor._config, 'battery') || uiDcPresent(editor._config, 'aux_dc');
  return uiSection(editor, {
    id: 'dc', title: 'Énergie DC (MPPT · Batterie · Auxiliaire DC)', icon: 'mppt',
    subtitle: 'Trackers, batteries et entrées DC auxiliaires (4 max chacun), total optionnel',
    defaultCollapsed: !hasContent,
    children: body,
  });
}

function uiBuildInverter(editor) {
  const inv0 = (editor._config.inverter && typeof editor._config.inverter === 'object' && !Array.isArray(editor._config.inverter))
    ? editor._config.inverter : {};
  const state = { mode: 'single', values: ['', '', ''], total: '', nominal: '', phases: 'auto' };
  const v0 = Array.isArray(inv0.values) ? inv0.values : (inv0.entity ? [inv0.entity] : []);
  if (v0.length === 3) {
    state.mode = 'tri';
    state.values = [v0[0] || '', v0[1] || '', v0[2] || ''];
  } else {
    state.values[0] = v0[0] || '';
  }
  state.total = inv0.total || '';
  state.nominal = inv0.nominal !== undefined && inv0.nominal !== null ? inv0.nominal : '';
  state.phases = inv0.phases === true ? 'tri' : inv0.phases === false ? 'mono' : 'auto';

  function setInv(fn) {
    const cfg = editor._config;
    const cur = (cfg.inverter && typeof cfg.inverter === 'object' && !Array.isArray(cfg.inverter)) ? { ...cfg.inverter } : {};
    fn(cur);
    delete cur.entity;
    if (cur.values !== undefined) {
      const arr = Array.isArray(cur.values) ? cur.values : [];
      if (!arr.length) delete cur.values;
    }
    for (const k of ['dc', 'ac', 'ac_in']) {
      if (cur[k] && typeof cur[k] === 'object') {
        const m = {};
        for (const [mk, mv] of Object.entries(cur[k])) if (mv) m[mk] = mv;
        if (Object.keys(m).length) cur[k] = m; else delete cur[k];
      } else if (cur[k] !== undefined) {
        delete cur[k];
      }
    }
    if (Object.keys(cur).length) cfg.inverter = cur;
    else delete cfg.inverter;
  }
  const emit = (immediate) => {
    if (immediate) editor._emit(); else editor._queueEmit();
  };
  const commitValues = (immediate) => {
    setInv((cur) => {
      if (state.mode === 'tri') {
        if (state.values.every((v) => !!v)) cur.values = state.values.slice();
        else delete cur.values;
      } else if (state.values[0]) {
        cur.values = [state.values[0]];
      } else {
        delete cur.values;
      }
    });
    emit(immediate);
  };

  const body = [];
  const valueHolder = uiEl('div', { class: 'spec' });
  const valueSingle = uiEl('div', { class: 'grid2' });
  const valueTri = uiEl('div', { class: 'grid3' });
  function renderValues() {
    valueSingle.replaceChildren();
    valueTri.replaceChildren();
    valueSingle.hidden = state.mode !== 'single';
    valueTri.hidden = state.mode !== 'tri';
    if (state.mode === 'single') {
      valueSingle.appendChild(uiEntityPicker(editor, {
        value: state.values[0],
        label: 'Entité (puissance affichée)',
        onValue: (v, immediate) => { state.values[0] = v; commitValues(immediate); },
      }));
    } else {
      ['L1', 'L2', 'L3'].forEach((ph, i) => {
        valueTri.appendChild(uiEntityPicker(editor, {
          value: state.values[i],
          label: ph,
          onValue: (v, immediate) => { state.values[i] = v; commitValues(immediate); },
        }));
      });
    }
  }
  renderValues();
  valueHolder.append(
    uiSegmented([
      { value: 'single', label: '1 entité' },
      { value: 'tri', label: '3 entités (L1 · L2 · L3)' },
    ], state.mode, (v) => {
      state.mode = v;
      state.values = ['', '', ''];
      renderValues();
      commitValues(true);
    }),
    valueSingle, valueTri,
  );
  body.push(uiField('Valeurs affichées (inverter.values)', valueHolder, 'Une entité (mono, ou répartie si tri) ou trois entités par phase.'));

  const totalPicker = uiEntityPicker(editor, {
    value: state.total,
    label: 'Total (optionnel)',
    onValue: (v, immediate) => {
      state.total = v;
      setInv((cur) => { if (v) cur.total = v; else delete cur.total; });
      emit(immediate);
    },
  });
  const nominalInput = uiTextInput(state.nominal, {
    numeric: true, min: 0, step: 0.5, placeholder: 'ex. 5',
    onValue: (v, immediate) => {
      const n = Number(v);
      setInv((cur) => {
        if (v !== '' && Number.isFinite(n) && n > 0) cur.nominal = n;
        else delete cur.nominal;
      });
      emit(immediate);
    },
  });
  body.push(uiEl('div', { class: 'grid2' }, [
    uiField(null, totalPicker, 'Total optionnel (inverter.total) : par défaut la somme des lignes.'),
    uiField('Puissance nominale (inverter.nominal, kVA)', nominalInput, 'Affiché « 1×5 kVA » (mono) ou « 3×5 kVA » (tri).'),
  ]));

  body.push(uiField('Phases du bloc (inverter.phases)', uiSegmented([
    { value: 'auto', label: 'Auto (selon victron)' },
    { value: 'mono', label: 'Mono' },
    { value: 'tri', label: 'Tri' },
  ], state.phases, (v) => {
    state.phases = v;
    setInv((cur) => {
      if (v === 'tri') cur.phases = true;
      else if (v === 'mono') cur.phases = false;
      else delete cur.phases;
    });
    emit(true);
  })));

  const anyMetric = (() => {
    for (const k of ['dc', 'ac', 'ac_in']) {
      const m = inv0[k];
      if (m && typeof m === 'object' && Object.values(m).some((v) => !!v)) return true;
    }
    return false;
  })();
  const details = uiEl('details', { class: 'details' });
  if (anyMetric) details.setAttribute('open', '');
  details.appendChild(uiEl('summary', { text: 'Mesures électriques (DC · AC sortie · AC entrée)' }));
  const detailsBody = uiEl('div', { class: 'details-body' });
  const groups = [
    { key: 'dc', title: 'DC (batterie / bus)', fields: [['voltage', 'Tension (V)'], ['current', 'Courant (A)'], ['power', 'Puissance (W)']] },
    { key: 'ac', title: 'AC sortie', fields: [['voltage', 'Tension (V)'], ['current', 'Courant (A)'], ['power', 'Puissance (W)'], ['frequency', 'Fréquence (Hz)']] },
    { key: 'ac_in', title: 'AC entrée', fields: [['voltage', 'Tension (V)'], ['current', 'Courant (A)'], ['power', 'Puissance (W)'], ['frequency', 'Fréquence (Hz)']] },
  ];
  for (const grp of groups) {
    detailsBody.appendChild(uiEl('div', { class: 'group-title', text: grp.title }));
    const grid = uiEl('div', { class: 'grid2' });
    const m0 = inv0[grp.key] && typeof inv0[grp.key] === 'object' ? inv0[grp.key] : {};
    for (const [field, label] of grp.fields) {
      grid.appendChild(uiEntityPicker(editor, {
        value: m0[field] || '',
        label,
        onValue: (v, immediate) => {
          setInv((cur) => {
            const m = cur[grp.key] && typeof cur[grp.key] === 'object' ? { ...cur[grp.key] } : {};
            if (v) m[field] = v; else delete m[field];
            cur[grp.key] = m;
          });
          emit(immediate);
        },
      }));
    }
    detailsBody.appendChild(grid);
  }
  details.appendChild(detailsBody);
  body.push(details);

  const hasContent = !!editor._config.inverter && typeof editor._config.inverter === 'object' && Object.keys(editor._config.inverter).length > 0;
  return uiSection(editor, {
    id: 'inverter', title: 'MultiPlus (onduleur)', icon: 'inverter',
    subtitle: 'Valeurs affichées, puissance nominale et mesures DC / AC',
    defaultCollapsed: !hasContent,
    children: body,
  });
}

function uiBuildAdvanced(editor) {
  const body = [];
  body.push(uiEl('div', { class: 'note', text: 'Ancienne clé conservée pour compatibilité : préférez aux1 / aux2.' }));
  body.push(uiBuildPowerBlock(editor, {
    key: 'ev', path: ['ev'], title: 'Voiture (ev)', icon: 'house',
    hint: 'Ancienne charge « Voiture » (AC OUT 1, ou bus AC IN)',
    spec: editor._config.ev,
    extras: [{
      key: 'bus', type: 'seg', label: 'Raccordement (bus)',
      options: [{ value: 'ac_out1', label: 'AC OUT 1' }, { value: 'ac_in', label: 'AC IN' }],
      default: 'ac_out1',
    }],
  }));
  return uiSection(editor, {
    id: 'advanced', title: 'Avancé', icon: 'sliders',
    subtitle: 'Clé historique ev (compatibilité)',
    defaultCollapsed: true,
    children: body,
  });
}

class FlowCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = null;
    this._hass = null;
    this._open = new Set();
    this._sectionState = new Map();
    this._lastEmitted = null;
    this._emitTimer = null;
    this._built = false;
  }

  set hass(hass) {
    this._hass = hass;
    this._syncHass();
  }
  get hass() {
    return this._hass;
  }

  setConfig(config) {
    if (!config) return;
    const raw = uiClone(config);
    if (this._config && this._lastEmitted !== null && uiStable(raw) === this._lastEmitted) return;
    this._config = raw;
    this._lastEmitted = null;
    this._render();
  }

  connectedCallback() {
    if (this._config && !this._built) this._render();
    this._syncHass();
  }

  disconnectedCallback() {
    if (this._emitTimer) {
      clearTimeout(this._emitTimer);
      this._emitTimer = null;
    }
  }

  _syncHass() {
    if (!this.shadowRoot) return;
    for (const picker of this.shadowRoot.querySelectorAll('ha-entity-picker')) picker.hass = this._hass;
  }

  _queueEmit(delay = 260) {
    if (this._emitTimer) clearTimeout(this._emitTimer);
    this._emitTimer = setTimeout(() => {
      this._emitTimer = null;
      this._emit();
    }, delay);
  }

  _emit() {
    if (this._emitTimer) {
      clearTimeout(this._emitTimer);
      this._emitTimer = null;
    }
    if (!this._config) return;
    const out = uiClone(this._config);
    if (out.type === undefined) out.type = 'custom:flow-card';
    this._lastEmitted = uiStable(out);
    this.dispatchEvent(new CustomEvent('config-changed', { detail: { config: out }, bubbles: true, composed: true }));
  }

  _toggleBlock(key, path, on, placeholder) {
    if (on) {
      this._open.add(key);
      if (placeholder !== undefined) uiCfgSet(this._config, path, placeholder);
    } else {
      this._open.delete(key);
      if (path) uiCfgDelete(this._config, path);
    }
    this._render();
    this._emit();
  }

  _applySpec(path, model, extras, immediate) {
    uiWritePowerSpec(this._config, path, model, extras);
    if (immediate) this._emit(); else this._queueEmit();
  }

  _render() {
    if (!this._config) return;
    const root = uiEl('div', { class: 'editor' });
    root.appendChild(uiBuildGeneral(this));
    root.appendChild(uiBuildSources(this));
    root.appendChild(uiBuildLoads(this));
    root.appendChild(uiBuildOut2(this));
    root.appendChild(uiBuildDc(this));
    root.appendChild(uiBuildInverter(this));
    root.appendChild(uiBuildAdvanced(this));
    this.shadowRoot.replaceChildren(uiEl('style', { text: EDITOR_STYLES }), root);
    this._built = true;
    this._syncHass();
  }
}

if (!customElements.get('flow-card')) {
  customElements.define('flow-card', FlowCard);
}

if (!customElements.get('flow-card-editor')) {
  customElements.define('flow-card-editor', FlowCardEditor);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === 'flow-card')) {
  window.customCards.push({
    type: 'flow-card',
    name: 'haiku-power-flow-card',
    description: 'Flux d’énergie Victron (MultiPlus mono/tri, MPPT, phases, série/parallèle, onduleurs PV, groupe, AC out 2) avec éditeur visuel.',
    preview: false,
  });
}

export { FlowCard, FlowCardEditor, normalizeConfig, buildScene, renderSvg, readPower, readSpec };
