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
// Libellés de sous-titre par type d'entité : [anglais, français].
const SUBS = {
  grid: ['import / export', 'import / export'],
  generator: ['generator', 'groupe'],
  pv: ['PV', 'PV'],
  house: ['consumption', 'consommation'],
  ev: ['load', 'charge'],
  load: ['consumption', 'consommation'],
};
const cardLang = (value) => (value === 'fr' ? 'fr' : 'en');
const TX = (lang, en, fr) => (lang === 'fr' ? fr : en);
const numLocale = (lang) => (lang === 'fr' ? 'fr-FR' : 'en-US');
const fmtLocaleNumber = (value, opts, lang) =>
  Number(value).toLocaleString(numLocale(lang), opts).replace('-', lang === 'fr' ? '−' : '-');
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
  mono: { tag: ['mono', 'mono'], rows: ['P'] },
  tri: { tag: ['three-phase', 'triphasé'], rows: ['L1', 'L2', 'L3'] },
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

function formatPower(w, threshold = 1000, lang = 'en') {
  if (w === null || w === undefined || !Number.isFinite(w)) return '—';
  const abs = Math.abs(w);
  const sign = w < 0 ? (lang === 'fr' ? '−' : '-') : '';
  const th = Number.isFinite(threshold) && threshold > 0 ? threshold : 1000;
  if (abs >= th) {
    // Décimales adaptées au seuil : 1 W = 0,001 kW si seuil = 1 ; 1,4 kW si seuil = 1000.
    const dec = Math.max(1, Math.min(6, Math.ceil(Math.log10(1000 / th))));
    return `${sign}${fmtLocaleNumber(abs / 1000, { maximumFractionDigits: dec }, lang)} kW`;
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

// Mesures électriques optionnelles (tension / courant / puissance / fréquence).
// Utilisé par le bloc MultiPlus (dc, ac, ac_in) : une entité par champ.
function readMetrics(hass, m) {
  if (!m || typeof m !== 'object') return null;
  const out = {};
  for (const k of ['voltage', 'current', 'power', 'frequency']) {
    if (m[k]) out[k] = readPower(hass, m[k]);
  }
  return Object.keys(out).length ? out : null;
}

// Mesures de la Maison : chaque champ accepte une entité unique (appliquée à
// toutes les phases / ligne globale) ou un tableau de 3 entités [L1, L2, L3]
// pour des mesures phase par phase.
function readHouseMetrics(hass, m) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null;
  const out = {};
  for (const k of ['voltage', 'current', 'power', 'frequency']) {
    const spec = m[k];
    if (!spec) continue;
    if (Array.isArray(spec)) {
      if (spec.length !== 3) continue;
      out[k] = spec.map((id) => (id ? readPower(hass, id) : null));
    } else {
      out[k] = readPower(hass, spec);
    }
  }
  return Object.keys(out).length ? out : null;
}

function fmtMetricNumber(v, dec, lang = 'en') {
  return fmtLocaleNumber(v, { minimumFractionDigits: dec, maximumFractionDigits: dec }, lang);
}

// Assemble une ligne de mesures compacte : « 228V · 0,9A · 200W · 50,0Hz ».
function metricText(m, keys, fp, lang = 'en') {
  if (!m) return null;
  const parts = [];
  for (const [k, unit, dec] of keys) {
    if (m[k] === null || m[k] === undefined) continue;
    parts.push(k === 'power' ? fp(m[k]).replace(' ', '') : `${fmtMetricNumber(m[k], dec, lang)}${unit}`);
  }
  return parts.length ? parts.join(' · ') : null;
}

const AC_METRIC_KEYS = [['voltage', 'V', 0], ['current', 'A', 1], ['power', 'W', 0], ['frequency', 'Hz', 1]];

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

function normalizeConfig(input) {
  return {
    lang: (input.lang === 'fr' || input.language === 'fr') ? 'fr' : 'en',
    title: input.title || (input.lang === 'fr' || input.language === 'fr' ? 'Flux énergie' : 'Energy flow'),
    show_header: input.show_header === true,
    show_bus_labels: input.show_bus_labels !== false,
    show_net_values: input.show_net_values !== false,
    system: input.system === 'tri' ? 'tri' : 'mono',
    victron: input.victron === 'tri' ? 'tri' : 'mono',
    acout1: input.acout1 === 'tri' ? 'tri' : 'mono',
    acout2: input.acout2 === 'tri' ? 'tri' : (input.acout2 === 'mono' ? 'mono' : (input.system === 'tri' ? 'tri' : 'mono')),
    acout_bottom: input.acout_bottom === 'out2' ? 'out2' : 'out1',
    out1_name: typeof input.out1_name === 'string' ? input.out1_name.trim() : '',
    out2_name: typeof input.out2_name === 'string' ? input.out2_name.trim() : '',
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
  const lang = cardLang(config.lang);
  const L = (en, fr) => TX(lang, en, fr);
  const triSys = config.system === 'tri';
  const triOut1 = config.acout1 === 'tri';
  const triOut2 = config.acout2 === undefined ? triSys : config.acout2 === 'tri';
  const triV = config.victron === 'tri';
  // Les deux sorties AC OUT sont symétriques : seul leur placement (haut/bas)
  // change via acout_bottom.
  const bottomOut2 = config.acout_bottom === 'out2';

  const acIn1 = [];
  const acIn2 = [];
  const acOut1 = [];
  const acOut2 = [];

  const mk = (slot, kind, name, spec, tri) => {
    const r = readSpec(hass, spec, tri);
    if (!r) return null;
    const e = { slot, kind, name, ...r };
    if (spec && typeof spec === 'object' && !Array.isArray(spec)) {
      const m = readHouseMetrics(hass, spec.metrics);
      if (m) e.metrics = m;
      // Option `under: true` : affiche une charge AC OUT 1 sous Maison, au
      // format Maison (largeur MultiPlus avec mesures, mêmes lignes de phase).
      const outSlot = slot.endsWith('_out1') || slot.startsWith('out1_') || slot.endsWith('_out2') || slot.startsWith('out2_');
      if (spec.under === true && (slot === 'house' || outSlot)) {
        e.under = true;
      }
    }
    return e;
  };
  const onAcIn = (spec) => !!(spec && typeof spec === 'object' && spec.bus === 'ac_in');

  // --- AC in 1 / AC in 2 ---
  const grid = mk('grid', 'grid', L('Grid', 'Réseau'), config.grid, triSys);
  if (grid) acIn1.push(grid);

  if (config.generator) {
    const on2 = typeof config.generator === 'object' && config.generator.input === 'ac_in2';
    const gen = mk(on2 ? 'gen_in2' : 'gen_in1', 'generator', L('Generator', 'Générateur'), config.generator, triSys);
    if (gen) (on2 ? acIn2 : acIn1).push(gen);
  }

  const mIn1 = mk('micro_in1', 'pv', L('Inverter', 'Onduleur'), config.micro_in1, triSys);
  if (mIn1) acIn1.push(mIn1);

  // --- Maison : raccordée à AC OUT 1, AC OUT 2 ou AC IN ---
  if (config.house) {
    const inBus = onAcIn(config.house);
    const houseBus = (typeof config.house === 'object' && !Array.isArray(config.house) && config.house.bus) || 'ac_out1';
    const onOut2 = !inBus && houseBus === 'ac_out2';
    // La Maison suit toujours le mode de phases du système AC (system).
    const h = mk(inBus ? 'house_in' : 'house', 'house', L('House', 'Maison'), config.house, triSys);
    if (h) (inBus ? acIn1 : (onOut2 ? acOut2 : acOut1)).push(h);
  }

  // --- Auxiliaire 1 / 2 : bus = ac_out1 (défaut) | ac_out2 | ac_in ---
  for (const [key, idx] of [['aux1', 1], ['aux2', 2]]) {
    const spec = config[key];
    if (!spec) continue;
    const zone = (typeof spec === 'object' && spec.bus) || 'ac_out1';
    const name = (typeof spec === 'object' && spec.name) || `${L('Auxiliary', 'Auxiliaire')} ${idx}`;
    if (zone === 'ac_in') {
      const e = mk(`aux${idx}_in`, 'load', name, spec, triSys);
      if (e) acIn1.push(e);
    } else if (zone === 'ac_out2') {
      const e = mk(`aux${idx}_out2`, 'load', name, spec, triOut2);
      if (e) acOut2.push(e);
    } else {
      const e = mk(`aux${idx}_out1`, 'load', name, spec, triOut1);
      if (e) acOut1.push(e);
    }
  }

  // --- Voiture (compatibilité) : slot auxiliaire libre ou débordement ---
  if (config.ev) {
    const inBus = onAcIn(config.ev);
    const ev = mk(inBus ? 'ev_in' : 'ev_out1', 'ev', L('Car', 'Voiture'), config.ev, inBus ? triSys : triOut1);
    if (ev) (inBus ? acIn1 : acOut1).push(ev);
  }

  // --- AC out 1 (onduleur PV + charges historiques) ---
  const mOut1 = mk('micro_out1', 'pv', L('Inverter', 'Onduleur'), config.micro_out1, triOut1);
  if (mOut1) acOut1.push(mOut1);

  config.out1.forEach((item, i) => {
    const spec = typeof item === 'string' ? { entity: item } : item;
    const e = mk(`out1_${i}`, 'load', (spec && spec.name) || `${L('Load', 'Charge')} ${i + 1}`, spec, triOut1);
    if (e) acOut1.push(e);
  });

  // --- AC out 2 (optionnel : auxiliaires, onduleur PV, charges historiques) ---
  config.out2.forEach((item, i) => {
    const spec = typeof item === 'string' ? { entity: item } : item;
    const e = mk(`out2_${i}`, 'load', (spec && spec.name) || `${L('Load', 'Charge')} ${i + 1}`, spec, triOut2);
    if (e) acOut2.push(e);
  });
  const mOut2 = mk('micro_out2', 'pv', L('Inverter', 'Onduleur'), config.micro_out2, triOut2);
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
  const defaultRowLabels = triVictron ? ['L1', 'L2', 'L3'] : ['P'];
  const customRowLabels = Array.isArray(inv.row_labels) ? inv.row_labels : [];
  const rowLabels = defaultRowLabels.map((def, i) => {
    const custom = typeof customRowLabels[i] === 'string' ? customRowLabels[i].trim() : '';
    return custom || def;
  });

  // Mesures optionnelles du bloc Victron : DC (tension/courant/puissance),
  // AC sortie (tension/courant/puissance/fréquence) et AC entrée.
  return {
    lang,
    topo: config.topo,
    acoutBottom: bottomOut2 ? 'out2' : 'out1',
    out1Name: String(config.out1_name || '').trim() || 'AC OUT 1',
    out2Name: String(config.out2_name || '').trim() || 'AC OUT 2',
    showBusLabels: config.show_bus_labels !== false,
    showNetValues: config.show_net_values !== false,
    kwThreshold: config.kw_threshold,
    victron: {
      mode: config.victron, rows, rowLabels, total, nominal: inv.nominal ?? null,
      title: (typeof inv.title === 'string' && inv.title.trim()) ? inv.title.trim() : L('Central Inverter', 'Onduleur central'),
      metrics: {
        dc: readMetrics(hass, inv.dc),
        ac: readMetrics(hass, inv.ac),
        ac_in: readMetrics(hass, inv.ac_in),
      },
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

function renderSvg(scene) {
  const lang = cardLang(scene.lang);
  const L = (en, fr) => TX(lang, en, fr);
  const labels = (Array.isArray(scene.victron.rowLabels) && scene.victron.rowLabels.length) ? scene.victron.rowLabels : VICTRON[scene.victron.mode].rows;
  const parallel = scene.topo === 'parallele';
  const showBusLabels = scene.showBusLabels !== false;
  const showNetValues = scene.showNetValues !== false;
  const kwTh = scene.kwThreshold || 1000;
  const fp = (w) => formatPower(w, kwTh, lang);
  const { acIn1, acIn2, acOut1, acOut2, mppt, batteries, auxDc } = scene;
  // Les deux sorties AC OUT sont symétriques : l'utilisateur choisit laquelle
  // occupe la place du bas (celle qui alimente la zone sous Maison).
  const bottomOut2 = scene.acoutBottom === 'out2';
  const bottomOutArr = bottomOut2 ? acOut2 : acOut1;
  const topOutArr = bottomOut2 ? acOut1 : acOut2;

  // ---- Carte maître adaptative (viewBox 760 de large, calibré pour la colonne HA) ----
  const AUXDC = 'var(--auxdc)';
  // Espacement unique entre tuiles, à l'horizontale comme à la verticale.
  const CARD_GAP = 14;
  const TOP = { y: 10, w: 132, h: 134, gap: CARD_GAP };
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
  const COL_SPACE = CARD_GAP;         // écart entre boîtes d'une colonne centrée
  const CENTER_MIN_TOP = DC_Y + 18;   // la colonne ne remonte pas sur le bus DC

  // La Maison sous le MultiPlus s'élargit à la largeur du MultiPlus (INV.w)
  // quand des mesures optionnelles (tension / courant / puissance / fréquence)
  // sont configurées. Deux modes :
  //   - mesures globales (entité unique) → ligne compacte sous le Total ;
  //   - mesures par phase (tableau de 3 entités, ou entité unique répétée) →
  //     chaque ligne L1/L2/L3 affiche ses valeurs (tension · courant · puissance · fréquence).
  const HOUSE_METRICS_H = 28;
  const NARROW_PHASE_METRICS_H = 34;
  // Les tuiles sous le Victron (slots *_in) ont la place de s'élargir à la
  // largeur du MultiPlus (INV.w) quand elles ont des mesures ; les tuiles des
  // colonnes gauche/droite restent à BOX_W et affichent des mesures compactes.
  const isUnderSlot = (e) => e.under === true || String(e.slot || '').endsWith('_in') || e.slot === 'house';
  const wideBox = (e) => !!e.metrics && isUnderSlot(e);
  const hasPhaseMetrics = (e) => !!e.metrics && !!e.phases
    && AC_METRIC_KEYS.some(([k]) => Array.isArray(e.metrics[k]));
  const scalarMetric = (v) => (Array.isArray(v) ? v[0] : v);
  const metricValAt = (v, i) => (Array.isArray(v) ? (v[i] !== undefined ? v[i] : null) : (v !== undefined && v !== null ? v : null));
  const globalMetricsText = (e) => {
    if (!e.metrics || hasPhaseMetrics(e)) return null;
    const m = {};
    for (const [k] of AC_METRIC_KEYS) if (e.metrics[k] !== undefined) m[k] = scalarMetric(e.metrics[k]);
    return metricText(m, AC_METRIC_KEYS, fp, lang);
  };
  const phaseMetricText = (e, i) => {
    if (!hasPhaseMetrics(e)) return null;
    const m = e.metrics;
    const ph = e.phases[i];
    const vals = {
      voltage: metricValAt(m.voltage, i),
      current: metricValAt(m.current, i),
      power: Array.isArray(m.power) ? metricValAt(m.power, i) : ph.w,
      frequency: metricValAt(m.frequency, i),
    };
    return metricText(vals, AC_METRIC_KEYS, fp, lang);
  };
  // Tuile étroite avec phases : puissance sur la ligne de phase, puis
  // tension · courant · fréquence sur une seconde ligne compacte.
  const narrowPhaseLine = (e, i) => metricText(
    { voltage: metricValAt(e.metrics.voltage, i), current: metricValAt(e.metrics.current, i), frequency: metricValAt(e.metrics.frequency, i) },
    [['voltage', 'V', 0], ['current', 'A', 1], ['frequency', 'Hz', 1]], fp, lang,
  );
  // Tuile étroite monophasée : deux lignes compactes (V·A puis W·Hz).
  const narrowMonoMetricLines = (e) => {
    if (!e.metrics || e.phases || wideBox(e)) return [];
    const m = e.metrics;
    const l1 = metricText({ voltage: scalarMetric(m.voltage), current: scalarMetric(m.current) }, [['voltage', 'V', 0], ['current', 'A', 1]], fp, lang);
    const l2 = metricText({ power: scalarMetric(m.power), frequency: scalarMetric(m.frequency) }, [['power', 'W', 0], ['frequency', 'Hz', 1]], fp, lang);
    return [l1, l2].filter(Boolean);
  };
  const boxExtraH = (e) => {
    if (wideBox(e)) return globalMetricsText(e) ? HOUSE_METRICS_H : 0;
    if (e.metrics && e.phases) return NARROW_PHASE_METRICS_H;
    if (e.metrics && !e.phases) {
      const n = narrowMonoMetricLines(e).length;
      return n ? 14 + 14 * n : 0;
    }
    return 0;
  };
  const boxW = (e) => (wideBox(e) ? INV.w : BOX_W);
  const boxH = (e) => (e.phases ? H_TRI : H_MONO) + boxExtraH(e);
  const underLeft = (e) => UNDER_X - (boxW(e) - BOX_W) / 2;
  const underRight = (e) => underLeft(e) + boxW(e);

  // ---- Placement adaptatif : chaque zone verticale est une pile sans trou ----
  // Les entités présentes occupent les positions successives de la zone à partir du
  // haut (dans l'ordre sémantique des slots). Les éléments hors slots (listes out1 /
  // out2) remplissent d'abord les slots libres préférés de leur zone, puis débordent
  // sous la colonne de droite.
  // La Maison (protégée sur AC OUT 1 ou non protégée sur AC IN) reste toujours
  // dans la zone sous le Victron : seul son raccordement de flux change.
  const protectedHouse = acOut1.find((e) => e.slot === 'house') || acOut2.find((e) => e.slot === 'house') || null;
  const flaggedUnderOut1 = acOut1.filter((e) => e.under === true);
  const flaggedUnderOut2 = acOut2.filter((e) => e.under === true);
  const flaggedUnder = [...flaggedUnderOut1, ...flaggedUnderOut2];
  // Sortie du bas = celle choisie par l'utilisateur (out1 par défaut, out2 si
  // acout_bottom: out2) ; la sortie du haut occupe la colonne supérieure.
  const swapOutZones = bottomOut2;
  const out1Zone = {
    x: RIGHT_X, mode: 'right', ys: [468, 612, 756, 900],
    keys: ['aux1_out1', 'aux2_out1', 'micro_out1'], prefs: ['aux1_out1', 'aux2_out1'],
  };
  const out2Zone = {
    x: RIGHT_X, mode: 'right', ys: [190, 260, 330],
    keys: ['aux1_out2', 'aux2_out2', 'micro_out2'], prefs: ['aux1_out2', 'aux2_out2'],
  };
  if (swapOutZones) {
    out1Zone.stackTop = true;
    out2Zone.belowZone = 'out1';
  } else {
    out2Zone.stackTop = true;
    out1Zone.belowZone = 'out2';
  }
  const ZONES = {
    in2: { x: LEFT_X, mode: 'left2', ys: [240], keys: ['gen_in2'] },
    in1: { x: LEFT_X, mode: 'left', ys: [336, 468, 600], keys: ['micro_in1', 'grid', 'gen_in1'], centered: true },
    out1: out1Zone,
    out2: out2Zone,
    under: { x: UNDER_X, mode: 'under', ys: [468, 604, 740], keys: ['house_in', 'house', 'aux1_in', 'aux2_in'], stackBelow: true },
  };

  const assigned = { in1: [], in2: [], out1: [], out2: [], under: [] };
  // Empile une liste de boîtes à partir de startY et renvoie le haut suivant
  // (les éléments en débordement restent ainsi collés à la pile de leur zone,
  // sans saut vers le bas de la colonne).
  const stackY = (zone, z, list, startY, gap) => {
    let y = startY;
    for (const e of list) {
      const h = boxH(e);
      assigned[zone].push({ e, p: [z.x, y + h / 2, z.mode] });
      y += h + gap;
    }
    return y;
  };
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
      // Cas d'une seule charge sur la sortie du bas (ex. charge essentielle) :
      // centrée sur le port bas pour un flux horizontal droit, sans virage.
      const all = ordered.concat(pending);
      if (!other.length && all.length === 1) {
        stackY(zone, z, all, PORT_LOW - boxH(all[0]) / 2, CARD_GAP);
        return;
      }
      let startY = PORT_LOW - 24;
      if (other.length) startY = Math.max(...other.map((it) => it.p[1] + boxH(it.e) / 2)) + CARD_GAP;
      const y = stackY(zone, z, ordered, startY, CARD_GAP);
      stackY(zone, z, pending, y, CARD_GAP);
      return;
    }
    if (z.stackBelow) {
      const y = stackY(zone, z, ordered, INV.bottom + CARD_GAP, CARD_GAP);
      stackY(zone, z, pending, y, CARD_GAP);
      return;
    }
    if (z.centered) {
      let minTop = CENTER_MIN_TOP;
      if (zone === 'in1' && assigned.in2.length) {
        minTop = Math.max(...assigned.in2.map((it) => it.p[1] + boxH(it.e) / 2)) + 18;
      }
      const all = ordered.concat(pending);
      const centers = columnCenters(all.map((it) => boxH(it)), minTop);
      all.forEach((it, i) => assigned[zone].push({ e: it, p: [z.x, centers[i], z.mode] }));
      return;
    }
    if (z.stackTop) {
      // AC OUT 2 : empilé sous la rangée DC du haut, écart unifié entre les tuiles.
      const y = stackY(zone, z, ordered, TOP.y + TOP.h + CARD_GAP, CARD_GAP);
      stackY(zone, z, pending, y, CARD_GAP);
      return;
    }
    if (z.prefs) {
      const all = ordered.concat(pending);
      all.forEach((it, i) => {
        const y = i < z.ys.length ? z.ys[i] : z.ys[z.ys.length - 1] + (i - z.ys.length + 1) * STEP_Y;
        assigned[zone].push({ e: it, p: [z.x, y, z.mode] });
      });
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
  if (flaggedUnder.length) {
    ZONES.under.keys = [
      'house_in', 'house',
      ...flaggedUnder.map((e) => e.slot),
      'aux1_in', 'aux2_in',
    ];
  }
  const underItems = [
    ...acIn1.filter((e) => e.slot.endsWith('_in')),
    ...(protectedHouse ? [protectedHouse] : []),
    ...flaggedUnderOut1,
    ...flaggedUnderOut2,
  ];
  const placeRightZones = () => {
    const out1Loads = acOut1.filter((e) => e.slot !== 'house' && e.under !== true);
    const out2Loads = acOut2.filter((e) => e.slot !== 'house' && e.under !== true);
    if (swapOutZones) {
      placeZone('out1', out1Loads);
      placeZone('out2', out2Loads);
    } else {
      placeZone('out2', out2Loads);
      placeZone('out1', out1Loads);
    }
  };
  placeZone('in2', acIn2);
  placeZone('in1', acIn1.filter((e) => !e.slot.endsWith('_in')));
  placeZone('under', underItems);
  placeRightZones();
  const underOut1 = assigned.under.filter((it) => acOut1.includes(it.e));
  const underOut2 = assigned.under.filter((it) => acOut2.includes(it.e));
  const underAcIn = assigned.under.filter((it) => !underOut1.includes(it) && !underOut2.includes(it));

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
  p.push(`<svg viewBox="0 0 ${canvasW} ${canvasH}" role="img" aria-label="${L('Energy flow', "Flux d'énergie")}">`);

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
  // Liaison horizontale avec petit saut si elle croise l'autre bus vertical.
  const hopH = (x1, x2, y, crosses = []) => {
    const lo = Math.min(x1, x2), hi = Math.max(x1, x2);
    const xs = crosses.filter((x) => x > lo + 7 && x < hi - 7);
    if (!xs.length) return `M${x1},${y} L${x2},${y}`;
    const dir = x2 >= x1 ? 1 : -1;
    xs.sort((a, b) => (dir > 0 ? a - b : b - a));
    let d = `M${x1},${y}`;
    for (const x of xs) {
      if (dir > 0) d += ` L${x - 5},${y} A5,5 0 0 1 ${x + 5},${y}`;
      else d += ` L${x + 5},${y} A5,5 0 0 0 ${x - 5},${y}`;
    }
    return `${d} L${x2},${y}`;
  };
  const rangeOf = (nodes) => (nodes.length
    ? [Math.min(...nodes.map((n) => n.pos)), Math.max(...nodes.map((n) => n.pos))]
    : null);
  const crossesAt = (range, x, y) => (range && y >= range[0] && y <= range[1] ? [x] : []);
  const link = (it, edgeX, busX, crosses = []) => {
    const e = it.e;
    if (merged.has(e)) return;
    const t = towardBus(e);
    const y = it.p[1];
    p.push(flow(t >= 0 ? hopH(edgeX, busX, y, crosses) : hopH(busX, edgeX, y, crosses), COLORS[e.kind], e.w));
    p.push(`<circle cx="${busX}" cy="${y}" r="3" fill="${COLORS[e.kind]}"/>`);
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
    if (showBusLabels) p.push(`<text class="bus-label" x="${INV.x - 8}" y="${PORT_UP - 14}" text-anchor="end">AC IN 2</text>`);
    if (showNetValues) p.push(`<text class="net-label" x="${INV.x - 8}" y="${PORT_UP + 20}" text-anchor="end">${in2Net >= 0 ? '→' : '←'} ${fp(Math.abs(in2Net))}</text>`);
  }

  // ---- AC IN 1 (onduleur PV en haut, réseau, groupe) + charges sur AC in (piquage sous le Victron) ----
  if (acIn1.length) {
    const nodes = [{ pos: PORT_LOW, inj: -in1Net, id: 'portIn1' }, ...assigned.in1.map((it) => entityNode(it, LEFT_X + BOX_W))];
    underAcIn.forEach((it) => nodes.push(entityNode(it, underLeft(it.e))));
    drawBusSegments('y', BUS_IN, nodes, COLORS.grid, 14, false);
    // Sens du flux au port : surplus du bus (in1Net > 0, import) → bus vers MultiPlus ;
    // déficit (in1Net < 0, export) → MultiPlus vers bus.
    p.push(flow(in1Net < 0 ? `M${INV.x},${PORT_LOW} L${BUS_IN},${PORT_LOW}` : `M${BUS_IN},${PORT_LOW} L${INV.x},${PORT_LOW}`, COLORS.grid, Math.abs(in1Net)));
    p.push(`<circle cx="${BUS_IN}" cy="${PORT_LOW}" r="3" fill="${COLORS.grid}"/>`);
    assigned.in1.forEach((it) => link(it, LEFT_X + BOX_W, BUS_IN));
    underAcIn.forEach((it) => link(it, underLeft(it.e), BUS_IN));
    if (showBusLabels) p.push(`<text class="bus-label" x="${INV.x - 8}" y="${PORT_LOW - 24}" text-anchor="end">AC IN 1</text>`);
    if (showNetValues) p.push(`<text class="net-label" x="${INV.x - 8}" y="${PORT_LOW - 10}" text-anchor="end">${in1Net >= 0 ? '→' : '←'} ${fp(Math.abs(in1Net))}</text>`);
  }

  // ---- Bus AC OUT 1 / AC OUT 2 : les deux sorties sont identiques ; seule la
  // position (haut/bas, via acout_bottom) change. Le bus du bas (x=520) est le
  // plus proche du Victron, celui du haut utilise x=562. ----
  const out1IsBottom = !bottomOut2;
  const out1BusX = out1IsBottom ? BUS_OUT : BUS_OUT2;
  const out2BusX = out1IsBottom ? BUS_OUT2 : BUS_OUT;
  const out1PortY = out1IsBottom ? PORT_LOW : PORT_UP;
  const out2PortY = out1IsBottom ? PORT_UP : PORT_LOW;
  const out1Active = assigned.out1.length > 0 || underOut1.length > 0;
  const out2Active = assigned.out2.length > 0 || underOut2.length > 0;
  const out1Nodes = out1Active ? [
    { pos: out1PortY, inj: -out1Net, id: 'portOut1' },
    ...assigned.out1.map((it) => entityNode(it, RIGHT_X)),
    ...underOut1.map((it) => entityNode(it, underRight(it.e))),
  ] : [];
  const out2Nodes = out2Active ? [
    { pos: out2PortY, inj: -out2Net, id: 'portOut2' },
    ...assigned.out2.map((it) => entityNode(it, RIGHT_X)),
    ...underOut2.map((it) => entityNode(it, underRight(it.e))),
  ] : [];
  const out1Range = rangeOf(out1Nodes);
  const out2Range = rangeOf(out2Nodes);
  const drawOutBus = (o) => {
    if (!o.active) return;
    const portCross = crossesAt(o.otherRange, o.otherBusX, o.portY);
    p.push(flow(o.net <= 0
      ? hopH(INV.x + INV.w, o.busX, o.portY, portCross)
      : hopH(o.busX, INV.x + INV.w, o.portY, portCross), COLORS.house, o.net));
    p.push(`<circle cx="${o.busX}" cy="${o.portY}" r="3" fill="${COLORS.house}"/>`);
    drawBusSegments('y', o.busX, o.nodes, COLORS.house, 14, false);
    o.list.forEach((it) => link(it, RIGHT_X, o.busX, crossesAt(o.otherRange, o.otherBusX, it.p[1])));
    o.under.forEach((it) => link(it, underRight(it.e), o.busX, crossesAt(o.otherRange, o.otherBusX, it.p[1])));
    if (showBusLabels) {
      p.push(`<text class="bus-label" x="482" y="${o.labelY}" style="font-size:10px">${escapeXml(o.name)}</text>`);
    }
    if (showNetValues) p.push(`<text class="net-label" x="${o.netX}" y="${o.netY}">${o.net <= 0 ? '→' : '←'} ${fp(Math.abs(o.net))}</text>`);
  };
  drawOutBus({
    active: out1Active, outNum: 1, busX: out1BusX, portY: out1PortY,
    nodes: out1Nodes, net: out1Net, list: assigned.out1, under: underOut1,
    otherBusX: out2BusX, otherRange: out2Range, name: scene.out1Name,
    labelY: out1IsBottom ? 298 : 207, netY: out1IsBottom ? 323 : 230, netX: out1IsBottom ? 484 : 482,
  });
  drawOutBus({
    active: out2Active, outNum: 2, busX: out2BusX, portY: out2PortY,
    nodes: out2Nodes, net: out2Net, list: assigned.out2, under: underOut2,
    otherBusX: out1BusX, otherRange: out1Range, name: scene.out2Name,
    labelY: out1IsBottom ? 207 : 298, netY: out1IsBottom ? 230 : 323, netX: out1IsBottom ? 482 : 484,
  });

  // ---- Zone sous le Victron : Maison / Auxiliaires sur AC in ----
  if (parallel) {
    if (underAcIn.length) {
      const topY = Math.min(...underAcIn.map((it) => it.p[1] - boxH(it.e) / 2));
      p.push(`<text class="badge-label" x="${UNDER_X}" y="${topY - 4}" style="font-size:9.5px">${L('direct link // · unprotected', 'liaison directe // · non protégé')}</text>`);
    } else {
      p.push(`<text class="badge-label" x="${UNDER_X}" y="426" style="font-size:9.5px">${L('direct link //', 'liaison directe //')}</text>`);
    }
  }

  // ---- Boîtes des entités (slots fixes) ----
  const entityBox = (e, x, y, w, h) => {
    const c = COLORS[e.kind];
    const top = y - h / 2;
    const fullName = String(e.name || '');
    const shortName = fullName.length > 17 ? `${fullName.slice(0, 16)}…` : fullName;
    const fs = shortName.length > 15 ? 10 : shortName.length > 13 ? 11 : shortName.length > 11 ? 12 : 14;
    const wide = wideBox(e);
    const baseH = e.phases ? H_TRI : H_MONO;
    const mText = wide ? globalMetricsText(e) : null;
    const metricsBox = mText
      ? `
        <line class="divider" x1="${x + 12}" y1="${top + baseH + 3}" x2="${x + w - 12}" y2="${top + baseH + 3}"/>
        <text class="inv-source" x="${x + 14}" y="${top + baseH + 17}" style="font-size:10px;font-weight:600">AC</text>
        <text class="inv-source" x="${x + w - 12}" y="${top + baseH + 17}" text-anchor="end" style="font-size:10px;fill:var(--text)">${escapeXml(mText)}</text>`
      : '';
    const nLines = !wide && !e.phases ? narrowMonoMetricLines(e) : [];
    const narrowMonoBox = nLines.length
      ? `<line class="divider" x1="${x + 12}" y1="${top + baseH + 3}" x2="${x + w - 12}" y2="${top + baseH + 3}"/>`
        + nLines.map((ln, i) =>
          `<text class="inv-source" x="${x + w - 10}" y="${top + baseH + 17 + i * 14}" text-anchor="end" style="font-size:9.5px;fill:var(--text)">${escapeXml(ln)}</text>`).join('')
      : '';
    // Tuile large sous Maison sans phases (ex. Essentielles mono avec mesures) :
    // même format que la Maison — détail dans la tuile, puis Total en bas.
    if (wide && mText) {
      return `
        <rect class="box" x="${x}" y="${top}" width="${w}" height="${h}" rx="12"/>
        <g transform="translate(${x + 10},${top + 8})">${icon(e.kind, 16, c)}</g>
        <text class="box-title" x="${x + 32}" y="${top + 22}" style="font-size:${fs}px">${shortName}</text>
        <text class="box-sub" x="${x + 32}" y="${top + 37}">${SUBS[e.kind][lang === 'fr' ? 1 : 0]}</text>
        <text class="inv-source" x="${x + 10}" y="${top + 55}" style="font-size:10px;font-weight:600">AC</text>
        <text class="box-value" x="${x + w - 10}" y="${top + 55}" text-anchor="end" style="font-size:10.5px;fill:var(--text)">${escapeXml(mText)}</text>
        <line class="divider" x1="${x + 12}" y1="${top + 70}" x2="${x + w - 12}" y2="${top + 70}"/>
        <text class="inv-total-label" x="${x + 14}" y="${top + 88}" style="font-size:12px">Total</text>
        <text class="box-value" x="${x + w - 10}" y="${top + 88}" text-anchor="end" fill="${c}" style="font-size:13px">${fp(e.w)}</text>`;
    }
    if (e.phases) {
      const narrow = !wide && !!e.metrics;
      const step = narrow ? 27 : 18;
      const rows = e.phases.map((ph, i) => {
        const yRow = top + 55 + i * step;
        if (narrow) {
          const pVal = Array.isArray(e.metrics.power) ? metricValAt(e.metrics.power, i) : ph.w;
          const mLine = narrowPhaseLine(e, i);
          return `<text class="box-sub" x="${x + 10}" y="${yRow}" style="font-size:10px">${ph.l}</text>` +
            `<text class="box-value" x="${x + w - 10}" y="${yRow}" text-anchor="end" fill="${c}" style="font-size:12.5px">${fp(pVal)}</text>` +
            `<text class="box-value" x="${x + w - 10}" y="${yRow + 13}" text-anchor="end" fill="${c}" style="font-size:9.5px">${mLine ? escapeXml(mLine) : ''}</text>`;
        }
        const pm = phaseMetricText(e, i);
        const valueEl = pm
          ? `<text class="box-value" x="${x + w - 10}" y="${yRow}" text-anchor="end" fill="${c}" style="font-size:10.5px">${escapeXml(pm)}</text>`
          : `<text class="box-value" x="${x + w - 10}" y="${yRow}" text-anchor="end" fill="${c}" style="font-size:13px">${fp(ph.w)}</text>`;
        return `<text class="box-sub" x="${x + 10}" y="${yRow}" style="font-size:10px">${ph.l}</text>` + valueEl;
      }).join('');
      const off = narrow ? NARROW_PHASE_METRICS_H : 0;
      const divLineY = top + 101 + off;
      const totalRowY = top + 120 + off;
      return `
        <rect class="box" x="${x}" y="${top}" width="${w}" height="${h}" rx="12"/>
        <g transform="translate(${x + 10},${top + 8})">${icon(e.kind, 16, c)}</g>
        <text class="box-title" x="${x + 32}" y="${top + 22}" style="font-size:${fs}px">${shortName}</text>
        <text class="box-sub" x="${x + 32}" y="${top + 37}">${SUBS[e.kind][lang === 'fr' ? 1 : 0]}</text>
        ${rows}
        <line class="divider" x1="${x + 12}" y1="${divLineY}" x2="${x + w - 12}" y2="${divLineY}"/>
        <text class="inv-total-label" x="${x + 14}" y="${totalRowY}" style="font-size:12px">Total</text>
        <text class="box-value" x="${x + w - 10}" y="${totalRowY}" text-anchor="end" fill="${c}" style="font-size:13px">${fp(e.w)}</text>${metricsBox}`;
    }
    return `
      <rect class="box" x="${x}" y="${top}" width="${w}" height="${h}" rx="12"/>
      <g transform="translate(${x + 10},${top + 8})">${icon(e.kind, 16, c)}</g>
      <text class="box-title" x="${x + 32}" y="${top + 22}" style="font-size:${fs}px">${shortName}</text>
      <text class="box-sub" x="${x + 32}" y="${top + 37}">${SUBS[e.kind][lang === 'fr' ? 1 : 0]}</text>
      <text class="box-value" x="${x + 10}" y="${top + 57}" fill="${c}" style="font-size:14px">${fp(e.w)}</text>${metricsBox || narrowMonoBox}`;
  };
  for (const z of ['in1', 'in2', 'out1', 'out2', 'under']) {
    for (const it of assigned[z]) {
      const [x, y, mode] = it.p;
      const w = boxW(it.e);
      const bx = x - (w - BOX_W) / 2; // LEFT_X / RIGHT_X / UNDER_X (zone centrée)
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
    const socText = socB ? `SOC ${Math.round(socB.soc)}${L('%', ' %')}` : '';
    const sub = single
      ? (socB ? socText : L('Battery', 'Batterie'))
      : `${batteries.length} ${L('units', 'unités')}${socB ? ` · ${socText}` : ''}`;
    const y0 = y + 54 + (4 - batteries.length) * 8;
    const body = batteries.map((b, i) =>
      `<text class="box-sub" x="${x + 10}" y="${y0 + i * 15}" style="font-size:10px">${escapeXml(shortRow(b.name))}</text>` +
      `<text class="box-value" x="${x + w - 8}" y="${y0 + i * 15}" text-anchor="end" fill="${COLORS.battery}" style="font-size:12px">${fp(b.w)}</text>`
    ).join('') + topTotal(x, y, w, COLORS.battery, batDisplayTotal);
    boxLayer.push(`<rect class="box" x="${x}" y="${y}" width="${w}" height="${TOP.h}" rx="12"/>
      <g transform="translate(${x + 10},${y + 10})">${icon('battery', 16, COLORS.battery)}</g>
      <text class="box-title" x="${x + 32}" y="${y + 24}" style="font-size:14px">${L('Battery', 'Batterie')}</text>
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
      <text class="box-title" x="${x + 32}" y="${y + 24}" style="font-size:12.5px">${L('DC auxiliary', 'Auxiliaire DC')}</text>
      <text class="box-sub" x="${x + 32}" y="${y + 40}">DC</text>
      ${rows}
      ${total}`);
  }

  // ---- Bloc MultiPlus (hauteur fixe = tri, ports à y fixes) ----
  // Format « Maison » : détail (phases, mesures, source) dans la tuile, puis
  // séparateur et Total en bas du bloc.
  const labelsN = labels.length;
  const rowStart = INV.y + (labelsN > 1 ? 84 : 90);
  const rowStep = labelsN > 1 ? 16.5 : 0;
  const rows = labels.map((l, i) => {
    const y = (rowStart + i * rowStep).toFixed(1);
    const fs = labelsN > 1 ? ' style="font-size:13px"' : '';
    return `<text class="inv-row-label" x="${INV.x + 10}" y="${y}">${l}</text>` +
      `<text class="inv-row-value" x="${INV.x + INV.w - 10}" y="${y}" text-anchor="end"${fs}>${fp(scene.victron.rows[i])}</text>`;
  }).join('');
  const divY = INV.y + 180;
  const totalY = INV.y + 202;
  const topoTag = parallel ? L('parallel', 'parallèle') : L('series', 'série');
  const u = VICTRON[scene.victron.mode];
  const nominal = scene.victron.nominal ? ` · ${labels.length}×${scene.victron.nominal} kVA` : '';
  const sourceText = gridSourceText(scene);
  // Titre du bloc onduleur : « Onduleur central » par défaut, personnalisable via inverter.title.
  const invTitleRaw = String(scene.victron.title || L('Central Inverter', 'Onduleur central')).trim() || L('Central Inverter', 'Onduleur central');
  const invTitle = invTitleRaw.length > 22 ? `${invTitleRaw.slice(0, 21)}…` : invTitleRaw;
  const invTitleFs = invTitle.length > 16 ? 12.5 : invTitle.length > 12 ? 15 : 17;
  const metricLine = (label, m, keys) => {
    const text = metricText(m, keys, fp, lang);
    return text ? { label, text } : null;
  };
  const vMetrics = (scene.victron && scene.victron.metrics) || {};
  const metricLines = [
    metricLine('DC', vMetrics.dc, [['voltage', 'V', 1], ['current', 'A', 1], ['power', 'W', 0]]),
    metricLine('AC out', vMetrics.ac, AC_METRIC_KEYS),
    metricLine('AC in', vMetrics.ac_in, AC_METRIC_KEYS),
  ].filter(Boolean);
  const sourceY = INV.y + 170;
  let metricsSvg = '';
  if (metricLines.length) {
    const top = INV.y + (labelsN > 1 ? 124 : 106);
    const bottom = INV.y + 160;
    const gap = bottom - top;
    if (gap > 8) {
      const n = metricLines.length;
      const spacing = Math.min(16, gap / n);
      const font = Math.max(8, Math.min(10.5, spacing * 0.78));
      const y0 = top + (gap - (n - 1) * spacing) / 2 + font * 0.35;
      metricsSvg = metricLines.map((l, i) => {
        const y = (y0 + i * spacing).toFixed(1);
        return `<text class="inv-source" x="${INV.x + 14}" y="${y}" style="font-size:${font.toFixed(1)}px;font-weight:600">${l.label}</text>` +
          `<text class="inv-source" x="${INV.x + INV.w - 12}" y="${y}" text-anchor="end" style="font-size:${font.toFixed(1)}px;fill:var(--text)">${escapeXml(l.text)}</text>`;
      }).join('');
    }
  }
  boxLayer.push(`
    <rect class="inv" x="${INV.x}" y="${INV.y}" width="${INV.w}" height="${INV.h}" rx="14"/>
    <g transform="translate(${INV.x + 10},${INV.y + 19})">${icon('inverter', 16, COLORS.inverter)}</g>
    <text class="inv-title" x="${INV.x + 32}" y="${INV.y + 33}"${invTitleFs === 17 ? '' : ` style="font-size:${invTitleFs}px"`}>${escapeXml(invTitle)}</text>
    <text class="inv-cfg" x="${INV.x + 32}" y="${INV.y + 51}">${topoTag} · ${u.tag[lang === 'fr' ? 1 : 0]}${nominal}</text>
    <line class="divider" x1="${INV.x + 12}" y1="${INV.y + 68}" x2="${INV.x + INV.w - 12}" y2="${INV.y + 68}"/>
    ${rows}
    ${metricsSvg}
    <text class="inv-source" x="${INV.x + 14}" y="${sourceY}">${L('Source:', 'Source :')} ${sourceText}</text>
    <line class="divider" x1="${INV.x + 12}" y1="${divY}" x2="${INV.x + INV.w - 12}" y2="${divY}"/>
    <text class="inv-total-label" x="${INV.x + 14}" y="${totalY}">Total</text>
    <text class="inv-total-value" x="${INV.x + INV.w - 10}" y="${totalY}" text-anchor="end">${fp(scene.victron.total)}</text>
    ${assigned.in2.length ? `<circle cx="${INV.x}" cy="${PORT_UP}" r="4" fill="${COLORS.generator}"/>` : ''}
    ${acIn1.length ? `<circle cx="${INV.x}" cy="${PORT_LOW}" r="4" fill="${COLORS.grid}"/>` : ''}
    ${assigned.out2.length ? `<circle cx="${INV.x + INV.w}" cy="${PORT_UP}" r="4" fill="${COLORS.house}"/>` : ''}
    ${acOut1.length ? `<circle cx="${INV.x + INV.w}" cy="${PORT_LOW}" r="4" fill="${COLORS.house}"/>` : ''}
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
  const lang = cardLang(scene.lang);
  const L = (en, fr) => TX(lang, en, fr);
  const grid = scene.acIn1.find((e) => e.kind === 'grid');
  const parts = [];
  if (grid) {
    const name = L('Grid', 'Réseau');
    parts.push(grid.w < 0 ? L(`${name} (export)`, `${name} (export)`) : grid.w > 0 ? L(`${name} (import)`, `${name} (import)`) : name);
  }
  if (scene.hasGenerator) parts.push(L('Generator', 'Groupe'));
  if (parts.length) return parts.join(' + ');
  return scene.batteries && scene.batteries.length ? L('Battery', 'Batterie') : '—';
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
  .phase-stack { display: flex; flex-direction: column; gap: 8px; }
  .phase-stack > * { min-width: 0; }
  .metrics-phase-list { display: flex; flex-direction: column; gap: 10px; }
  .metrics-phase { display: flex; flex-direction: column; gap: 6px; }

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
let UI_LANG = 'en';

// Traductions de l'éditeur : les libellés sources sont en français, la langue
// par défaut de l'interface est l'anglais ; `lang: fr` réaffiche le français.
const UI_EN = {
  'Supprimer': 'Delete',
  'Nom affiché': 'Display name',
  'Nom affiché (name)': 'Display name (name)',
  'Entité': 'Entity',
  'Entité unique': 'Single entity',
  'Triphasé L1 · L2 · L3': 'Three-phase L1 · L2 · L3',
  'Total (optionnel)': 'Total (optional)',
  'Inverser le signe': 'Invert sign',
  'invert : inverse le signe du capteur (valeur affichée et flux)': 'invert: flips the sensor sign (displayed value and flow)',
  'Affichage par défaut selon la zone (mono / tri)': 'Default display according to zone (single-phase / three-phase)',
  'Par phase': 'Per phase',
  'phases: true — forcer L1 / L2 / L3 (un capteur unique est réparti également)': 'phases: true — force L1 / L2 / L3 (a single sensor is split evenly)',
  'Unique': 'Single',
  'phases: false — forcer une valeur unique (total)': 'phases: false — force a single value (total)',
  'Phases': 'Phases',
  'Mesures électriques (AC)': 'Electrical measurements (AC)',
  'Tension (V)': 'Voltage (V)',
  'Courant (A)': 'Current (A)',
  'Puissance (W)': 'Power (W)',
  'Fréquence (Hz)': 'Frequency (Hz)',
  'Mode « Globales » : une entité par grandeur. Mode « Par phase » : une entité par phase (L1/L2/L3) ; une entité unique est appliquée à chaque phase.': 'Global mode: one entity per measurement. Per-phase mode: one entity per phase (L1/L2/L3); a single entity is applied to each phase.',
  'Mesures électriques': 'Electrical measurements',
  'Globales': 'Global',
  'Par phase (L1 · L2 · L3)': 'Per phase (L1 · L2 · L3)',
  'Ajouter': 'Add',
  'Élément': 'Item',
  'Charge': 'Load',
  'Ajouter une charge': 'Add a load',
  'Jusqu’à 4 trackers · + production': 'Up to 4 trackers · + production',
  'Ajouter un tracker': 'Add a tracker',
  'Jusqu’à 4 batteries · + charge, − décharge (convention Victron)': 'Up to 4 batteries · + charging, − discharging (Victron convention)',
  'Batterie': 'Battery',
  'Ajouter une batterie': 'Add a battery',
  'Entrée': 'Input',
  'Jusqu’à 4 entrées · + prélève sur le bus DC, − injecte dans le bus': 'Up to 4 inputs · + draws from the DC bus, − injects into the bus',
  'Ajouter une entrée': 'Add an input',
  'SOC (optionnel)': 'SOC (optional)',
  'Inverser le signe (invert)': 'Invert sign (invert)',
  'Inverser le flux seul (reverse)': 'Reverse flow only (reverse)',
  'Total optionnel : surcharge la somme des lignes (ligne Total et bilan DC) si défini.': 'Optional total: overrides the sum of rows (Total row and DC balance) when set.',
  'Flux énergie': 'Energy flow',
  'Afficher le titre au-dessus du schéma': 'Show title above the diagram',
  'Titre de la carte': 'Card title',
  'Affiché seulement si l’en-tête est activé.': 'Shown only when the header is enabled.',
  'En-tête (show_header)': 'Header (show_header)',
  'Langue de la carte': 'Card language',
  'Langue par défaut : anglais. Français disponible avec lang: fr.': 'Default language: English. French available with lang: fr.',
  'Afficher les libellés AC IN / AC OUT': 'Show AC IN / AC OUT labels',
  'Libellés des bus AC (show_bus_labels)': 'AC bus labels (show_bus_labels)',
  'Afficher les valeurs nettes des bus AC': 'Show AC bus net values',
  'Valeurs nettes des bus AC (show_net_values)': 'AC bus net values (show_net_values)',
  'Système AC (system)': 'AC system (system)',
  'Zones AC IN, Maison (protégée ou non), AC OUT 2 et onduleur PV AC IN : mono ou triphasé.': 'AC IN, House (protected or not), AC OUT 2 and PV inverter on AC IN zones: single-phase or three-phase.',
  'Bloc onduleur (victron)': 'Inverter block (victron)',
  'Lignes du bloc onduleur : P (mono) ou L1 / L2 / L3 (tri).': 'Inverter block rows: P (single-phase) or L1 / L2 / L3 (three-phase).',
  'Côté AC OUT 1 (acout1)': 'AC OUT 1 side (acout1)',
  'Côté AC OUT 2 (acout2)': 'AC OUT 2 side (acout2)',
  'Auxiliaires, charges et onduleur PV sur AC OUT 2 (par défaut : suit le système AC).': 'Auxiliaries, loads and PV inverter on AC OUT 2 (defaults to the AC system).',
  'La tuile Maison reste toujours sous l’Onduleur. Choisissez son raccordement : AC OUT 1, AC OUT 2 ou AC IN ; le flux suit le bus sélectionné.': 'The House tile always stays under the inverter. Choose its connection: AC OUT 1, AC OUT 2 or AC IN; the flow follows the selected bus.',
  'Valeurs, mesures et raccordement de la Maison (bus AC OUT 1, AC OUT 2 ou AC IN).': 'House values, measurements and connection (AC OUT 1, AC OUT 2 or AC IN bus).',
  'Valeurs, mesures et raccordement de la Maison (AC OUT 1, AC OUT 2 ou AC IN)': 'House values, measurements and connection (AC OUT 1, AC OUT 2 or AC IN)',
  'Nom affiché de la sortie': 'Output display name',
  'Nom affiché sur la carte (par défaut « AC OUT 1 »).': 'Name shown on the card (default "AC OUT 1").',
  'Nom affiché sur la carte (par défaut « AC OUT 2 »).': 'Name shown on the card (default "AC OUT 2").',
  'Onduleur PV et charges de la sortie AC OUT 1': 'PV inverter and loads on AC OUT 1 output',
  'Onduleur PV et charges de la sortie AC OUT 2': 'PV inverter and loads on AC OUT 2 output',
  'Charges sur la sortie AC OUT 1.': 'Loads on AC OUT 1 output.',
  'Charges sur la sortie AC OUT 2.': 'Loads on AC OUT 2 output.',
  'Charges AC OUT 1 (out1)': 'AC OUT 1 loads (out1)',
  'Charges AC OUT 2 (out2)': 'AC OUT 2 loads (out2)',
  'Auxiliaires': 'Auxiliary loads',
  'Charges auxiliaires AC OUT 1 / AC OUT 2 / AC IN': 'Auxiliary loads on AC OUT 1 / AC OUT 2 / AC IN',
  'Charges auxiliaires libres : choisissez leur raccordement AC OUT 1, AC OUT 2 ou AC IN.': 'Free auxiliary loads: choose their AC OUT 1, AC OUT 2 or AC IN connection.',
  'Affiche cette charge sous Maison au format Maison.': 'Displays this load under House using the House layout.',
  'Choisit la sortie AC OUT 1 ou AC OUT 2 qui alimente cette charge.': 'Selects the AC OUT 1 or AC OUT 2 output feeding this load.',
  'Sortie AC OUT du bas (flux Maison)': 'Bottom AC OUT (House flows)',
  'Les deux sorties AC OUT sont identiques : celle choisie est placée en bas et alimente la Maison et les charges « Sous Maison ». Ajustez selon votre installation.': 'Both AC OUT outputs are identical: the selected one is placed at the bottom and feeds the House and "Under House" loads. Adjust to your installation.',
  'Auxiliaires, charges et onduleur PV sur AC OUT 1 (hors entités avec surcharge phases).': 'Auxiliaries, loads and PV inverter on AC OUT 1 (except entities with a phases override).',
  'Topologie (topo)': 'Topology (topo)',
  'Série': 'Series',
  'Parallèle (//)': 'Parallel (//)',
  'Parallèle : le réseau alimente directement les charges non protégées sous le Victron ; AC OUT 1 devient protégé.': 'Parallel: the grid directly feeds the non-protected loads under the inverter; AC OUT 1 becomes protected.',
  'Seuil d’affichage kW (kw_threshold, en W)': 'kW display threshold (kw_threshold, in W)',
  'Les puissances sous ce seuil s’affichent en W, au-dessus en kW. 1000 W par défaut.': 'Powers below this threshold are shown in W, above in kW. Default 1000 W.',
  'Général': 'General',
  'Titre, phases, topologie et seuil d’affichage': 'Title, phases, topology and display threshold',
  'Mono': 'Single-phase',
  'Tri': 'Three-phase',
  'Réseau': 'Grid',
  'Compteur réseau sur AC IN 1 · + import, − export': 'Grid meter on AC IN 1 · + import, − export',
  'Groupe électrogène': 'Generator',
  'Groupe · + production': 'Generator · + production',
  'Entrée (input)': 'Input (input)',
  'AC IN 1 (avec réseau)': 'AC IN 1 (with grid)',
  'AC IN 2 (dédié)': 'AC IN 2 (dedicated)',
  'Onduleur PV (AC IN 1)': 'PV inverter (AC IN 1)',
  'Onduleur PV AC sur AC IN 1 · + production': 'AC PV inverter on AC IN 1 · + production',
  'Réseau & AC IN': 'Grid & AC IN',
  'Réseau, groupe électrogène et onduleur PV sur AC IN 1 / AC IN 2': 'Grid, generator and PV inverter on AC IN 1 / AC IN 2',
  'La tuile Maison reste toujours sous l’Onduleur. Le raccordement AC OUT 1 (protégée) change uniquement le flux, qui part alors d’AC OUT 1 ; les autres charges AC OUT 1 se gèrent dans la section « AC OUT 1 ».': 'The House tile always stays under the inverter. The AC OUT 1 (protected) connection only changes the flow, which then comes from AC OUT 1; other AC OUT 1 loads are managed in the "AC OUT 1" section.',
  'Valeurs, mesures et raccordement. La tuile reste sous l’Onduleur ; AC OUT 1 (protégée) change le flux.': 'Values, measurements and connection. The tile stays under the inverter; AC OUT 1 (protected) changes the flow.',
  'Raccordement (bus)': 'Connection (bus)',
  'AC OUT 1 (protégée)': 'AC OUT 1 (protected)',
  'Protégée (sortie AC OUT du bas)': 'Protected (bottom AC OUT output)',
  'AC IN (non protégée)': 'AC IN (unprotected)',
  'Mesures électriques Maison (AC)': 'House electrical measurements (AC)',
  'Bloc élargi à la largeur du MultiPlus (sous le Victron). Mode « Par phase » : une entité par phase (L1/L2/L3) ; une entité unique est appliquée à chaque phase.': 'Tile widened to the MultiPlus width (under the inverter). "Per phase" mode: one entity per phase (L1/L2/L3); a single entity is applied to each phase.',
  'Maison': 'House',
  'Valeurs, mesures et raccordement de la Maison (AC IN ou AC OUT 1)': 'House values, measurements and connection (AC IN or AC OUT 1)',
  'Charges sur la sortie protégée AC OUT 1. La Maison se configure séparément dans la section « Maison ».': 'Loads on the protected AC OUT 1 output. The House is configured separately in the "House" section.',
  'Auxiliaire 1': 'Auxiliary 1',
  'Auxiliaire 2': 'Auxiliary 2',
  'Sous Maison (format Maison)': 'Under House (House format)',
  'Placement': 'Placement',
  'Affiche cette charge sous Maison au format Maison (sur la sortie AC OUT placée en bas).': 'Displays this load under House using the House layout (connected to its AC OUT 1 or AC OUT 2 bus).',
  'Charge auxiliaire · consommation': 'Auxiliary load · consumption',
  'Onduleur PV (AC OUT 1)': 'PV inverter (AC OUT 1)',
  'Onduleur PV AC sur AC OUT 1 · + production': 'AC PV inverter on AC OUT 1 · + production',
  'Charges supplémentaires (out1)': 'Additional loads (out1)',
  'Remplissent les slots libres d’AC OUT 1, puis débordent en dessous.': 'Fill the free AC OUT 1 slots, then overflow below.',
  'Charges protégées : auxiliaires, onduleur PV et charges out1': 'Protected loads: auxiliaries, PV inverter and out1 loads',
  'Charge protégée': 'Protected loads',
  'Auxiliaires, onduleur PV et charges out1 (sortie protégée)': 'Auxiliaries, PV inverter and out1 loads (protected output)',
  'Pour placer Auxiliaire 1 ou 2 sur AC OUT 2, choisissez le bus « AC OUT 2 » dans la section « Charge protégée ».': 'To place Auxiliary 1 or 2 on AC OUT 2, choose the "AC OUT 2" bus in the "Protected loads" section.',
  'Onduleur PV (AC OUT 2)': 'PV inverter (AC OUT 2)',
  'Onduleur PV AC sur AC OUT 2 · + production': 'AC PV inverter on AC OUT 2 · + production',
  'Charges AC OUT 2 (out2)': 'AC OUT 2 loads (out2)',
  'Charges sur la sortie AC OUT 2 optionnelle (non protégée).': 'Loads on the optional AC OUT 2 output (unprotected).',
  'Charge non protégée': 'Unprotected loads',
  'Onduleur PV et charges out2 (sortie AC OUT 2 non protégée, optionnelle)': 'PV inverter and out2 loads (optional unprotected AC OUT 2 output)',
  'Énergie DC (MPPT · Batterie · Auxiliaire DC)': 'DC energy (MPPT · Battery · DC auxiliary)',
  'Trackers, batteries et entrées DC auxiliaires (4 max chacun), total optionnel': 'Trackers, batteries and DC auxiliary inputs (max 4 each), optional total',
  'Auxiliaire DC': 'DC auxiliary',
  'Onduleur': 'Inverter',
  'Onduleur central': 'Central Inverter',
  'Titre affiché (inverter.title)': 'Displayed title (inverter.title)',
  'Par défaut « Onduleur central ». Personnalisez-le si besoin (ex. MultiPlus, Victron, Onduleur principal).': 'Defaults to "Central Inverter". Customize if needed (e.g. MultiPlus, Victron, Main inverter).',
  'Libellé de la ligne (inverter.row_labels)': 'Row label (inverter.row_labels)',
  'Libellé ligne L1 (inverter.row_labels)': 'L1 row label (inverter.row_labels)',
  'Libellé ligne L2 (inverter.row_labels)': 'L2 row label (inverter.row_labels)',
  'Libellé ligne L3 (inverter.row_labels)': 'L3 row label (inverter.row_labels)',
  'Par défaut « P ». Personnalisez le libellé affiché à gauche de la valeur.': 'Default "P". Customize the label shown left of the value.',
  'Par défaut « L1 ». Personnalisez le libellé affiché à gauche de la valeur.': 'Default "L1". Customize the label shown left of the value.',
  'Par défaut « L2 ». Personnalisez le libellé affiché à gauche de la valeur.': 'Default "L2". Customize the label shown left of the value.',
  'Par défaut « L3 ». Personnalisez le libellé affiché à gauche de la valeur.': 'Default "L3". Customize the label shown left of the value.',
  'Par défaut « Onduleur ». Personnalisez-le si besoin (ex. MultiPlus, Victron, Onduleur principal).': 'Defaults to "Inverter". Customize if needed (e.g. MultiPlus, Victron, Main inverter).',
  'Entité (puissance affichée)': 'Entity (displayed power)',
  '1 entité': '1 entity',
  '3 entités (L1 · L2 · L3)': '3 entities (L1 · L2 · L3)',
  'Valeurs affichées (inverter.values)': 'Displayed values (inverter.values)',
  'Une entité (mono, ou répartie si tri) ou trois entités par phase.': 'One entity (single-phase, or split when three-phase) or three entities per phase.',
  'ex. 5': 'e.g. 5',
  'Total optionnel (inverter.total) : par défaut la somme des lignes.': 'Optional total (inverter.total): defaults to the sum of rows.',
  'Puissance nominale (inverter.nominal, kVA)': 'Nominal power (inverter.nominal, kVA)',
  'Affiché « 1×5 kVA » (mono) ou « 3×5 kVA » (tri).': 'Shown as "1×5 kVA" (single-phase) or "3×5 kVA" (three-phase).',
  'Phases du bloc (inverter.phases)': 'Block phases (inverter.phases)',
  'Auto (selon victron)': 'Auto (per victron)',
  'Mesures électriques (DC · AC sortie · AC entrée)': 'Electrical measurements (DC · AC out · AC in)',
  'DC (batterie / bus)': 'DC (battery / bus)',
  'AC sortie': 'AC out',
  'AC entrée': 'AC in',
  'Titre, valeurs affichées, puissance nominale et mesures DC / AC': 'Title, displayed values, nominal power and DC / AC measurements',
  'Ancienne clé conservée pour compatibilité : préférez aux1 / aux2.': 'Legacy key kept for compatibility: prefer aux1 / aux2.',
  'Voiture (ev)': 'Car (ev)',
  'Ancienne charge « Voiture » (AC OUT 1, ou bus AC IN)': 'Legacy "Car" load (AC OUT 1, or AC IN bus)',
  'Avancé': 'Advanced',
  'Clé historique ev (compatibilité)': 'Legacy ev key (compatibility)',
};

const UI_EN_PATTERNS = [
  [/^Supprimer (.+)$/, 'Delete $1'],
  [/^Maximum (\d+) atteint$/, 'Maximum $1 reached'],
  [/^Seuil (\d+) W$/, 'Threshold $1 W'],
];

function uiTr(value) {
  if (typeof value !== 'string' || UI_LANG === 'fr' || !value) return value;
  if (Object.prototype.hasOwnProperty.call(UI_EN, value)) return UI_EN[value];
  for (const [re, repl] of UI_EN_PATTERNS) {
    if (re.test(value)) return value.replace(re, repl);
  }
  return value;
}

function uiEl(tag, attrs, children) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = (tag === 'style' || tag === 'script') ? v : uiTr(v);
      else if (k === 'html') node.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
      else if (v === true) node.setAttribute(k, '');
      else if (k === 'title' || k === 'placeholder' || k === 'aria-label') node.setAttribute(k, uiTr(v));
      else node.setAttribute(k, v);
    }
  }
  if (children !== undefined && children !== null) {
    for (const c of Array.isArray(children) ? children : [children]) {
      if (c === undefined || c === null || c === false) continue;
      node.appendChild(typeof c === 'string' ? document.createTextNode(uiTr(c)) : c);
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
    if (opt.title) btn.title = uiTr(opt.title);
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
    if (opts.label) picker.label = uiTr(opts.label);
    if (opts.helper) picker.helper = uiTr(opts.helper);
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
    if (v === state.kind) return;
    // On conserve les valeurs déjà saisies dans les deux modes ; on reporte
    // simplement l'entité unique dans L1 (ou la 1re phase dans l'entité) si
    // l'autre jeu est encore vide.
    if (v === 'tri' && state.values.every((x) => !x) && state.entity) state.values[0] = state.entity;
    if (v === 'single' && !state.entity) state.entity = state.values.find((x) => !!x) || '';
    state.kind = v;
    renderFields();
    notify(true);
  });
  const entityHolder = uiEl('div', { class: 'phase-stack' });
  const triHolder = uiEl('div', { class: 'phase-stack' });
  const totalField = uiEl('div', { class: 'phase-stack' });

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
    sw.el.title = uiTr('invert : inverse le signe du capteur (valeur affichée et flux)');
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
    // Un bloc sélectionné reste affiché même sans entité (tuile vide « — ») :
    // on conserve la clé (et ses options bus/mesures éventuelles) au lieu de
    // supprimer le bloc. La désactivation du bloc, elle, passe par _toggleBlock.
    uiCfgSet(config, path, Object.keys(out).length ? out : {});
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

const AC_METRICS_CFG = {
  title: 'Mesures électriques (AC)',
  fields: [['voltage', 'Tension (V)'], ['current', 'Courant (A)'], ['power', 'Puissance (W)'], ['frequency', 'Fréquence (Hz)']],
  hint: 'Mode « Globales » : une entité par grandeur. Mode « Par phase » : une entité par phase (L1/L2/L3) ; une entité unique est appliquée à chaque phase.',
};

// Éditeur réutilisable des mesures électriques optionnelles (tension / courant /
// puissance / fréquence), en mode global (entité unique) ou par phase (3 entités).
function uiMetricsEditor(editor, cfg, initial, onChange) {
  const m0 = initial && typeof initial === 'object' && !Array.isArray(initial) ? initial : {};
  let mode = Object.values(m0).some((v) => Array.isArray(v)) ? 'phase' : 'global';
  // On conserve les deux jeux de valeurs (global et par phase) pour ne rien
  // perdre lorsqu'on bascule entre les modes.
  const state = {};
  for (const [field] of cfg.fields) {
    const rawV = m0[field];
    let global = '';
    let phase = ['', '', ''];
    if (Array.isArray(rawV)) {
      phase = [rawV[0] || '', rawV[1] || '', rawV[2] || ''];
      global = phase.find((x) => !!x) || '';
    } else if (rawV) {
      global = rawV;
      if (mode === 'phase') phase = [rawV, rawV, rawV];
    }
    state[field] = { global, phase };
  }
  const value = () => {
    const m = {};
    for (const [field] of cfg.fields) {
      const st = state[field];
      if (mode === 'phase') {
        const arr = st.phase.map((x) => x || '');
        if (arr.some((x) => !!x)) m[field] = arr;
      } else if (st.global) {
        m[field] = st.global;
      }
    }
    return Object.keys(m).length ? m : undefined;
  };
  const setMode = (next) => {
    if (next === mode) return;
    for (const [field] of cfg.fields) {
      const st = state[field];
      if (next === 'phase') {
        if (!st.phase.some((x) => !!x) && st.global) st.phase = [st.global, st.global, st.global];
      } else if (!st.global) {
        st.global = st.phase.find((x) => !!x) || '';
      }
    }
    mode = next;
  };
  const details = uiEl('details', { class: 'details' });
  const anyMetric = Object.values(state).some((st) => st.global || st.phase.some((x) => !!x));
  if (anyMetric) details.setAttribute('open', '');
  details.appendChild(uiEl('summary', { text: cfg.title || 'Mesures électriques' }));
  const detailsBody = uiEl('div', { class: 'details-body' });
  const fieldsHost = uiEl('div', {});
  const renderFields = () => {
    fieldsHost.replaceChildren();
    fieldsHost.appendChild(uiEl('div', { class: 'mini-field' }, [
      uiEl('span', { class: 'mini-lbl', text: 'Mode' }),
      uiSegmented([
        { value: 'global', label: 'Globales' },
        { value: 'phase', label: 'Par phase (L1 · L2 · L3)' },
      ], mode, (v) => {
        setMode(v);
        renderFields();
        onChange(true);
      }),
    ]));
    if (mode === 'phase') {
      const groups = uiEl('div', { class: 'metrics-phase-list' });
      for (const [field, label] of cfg.fields) {
        const group = uiEl('div', { class: 'metrics-phase' });
        group.appendChild(uiEl('div', { class: 'group-title', text: label }));
        const g = uiEl('div', { class: 'phase-stack' });
        ['L1', 'L2', 'L3'].forEach((ph, i) => {
          g.appendChild(uiEntityPicker(editor, {
            value: state[field].phase[i] || '',
            label: ph,
            onValue: (v, immediate) => { state[field].phase[i] = v; onChange(immediate); },
          }));
        });
        group.appendChild(g);
        groups.appendChild(group);
      }
      fieldsHost.appendChild(groups);
    } else {
      const grid = uiEl('div', { class: 'phase-stack' });
      for (const [field, label] of cfg.fields) {
        grid.appendChild(uiEntityPicker(editor, {
          value: state[field].global || '',
          label,
          onValue: (v, immediate) => { state[field].global = v; onChange(immediate); },
        }));
      }
      fieldsHost.appendChild(grid);
    }
  };
  renderFields();
  detailsBody.appendChild(fieldsHost);
  if (cfg.hint) detailsBody.appendChild(uiEl('div', { class: 'note', text: cfg.hint }));
  details.appendChild(detailsBody);
  return { el: details, value };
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
  // Mesures électriques optionnelles (tension / courant / puissance / fréquence).
  const metricsCfg = o.metrics || null;
  let metricsEd = null;
  let specEd = null;
  const commit = (immediate) => {
    if (!specEd) return;
    const extras = {};
    for (const ex of o.extras || []) {
      if (ex.type === 'sw') {
        extras[ex.key] = extraState[ex.key] ? true : undefined;
        continue;
      }
      let v = extraState[ex.key];
      if (typeof v === 'string') v = v.trim();
      if (!v || (ex.type === 'seg' && v === ex.default)) {
        extras[ex.key] = undefined; // supprime la clé si l'option est retirée
        continue;
      }
      extras[ex.key] = v;
    }
    if (metricsCfg) extras.metrics = metricsEd ? metricsEd.value() : undefined;
    editor._applySpec(path, specEd.read(), extras, immediate);
  };
  return uiOptionalBlock(editor, {
    key: o.key, path, title: o.title, hint: o.hint, icon: o.icon, open, placeholder: {},
    body: (host) => {
      for (const ex of o.extras || []) {
        if (ex.type === 'sw') {
          const sw = uiSwitch(!!extraState[ex.key], ex.label, (v) => { extraState[ex.key] = v; commit(true); });
          host.appendChild(uiField(ex.fieldLabel || null, sw.el, ex.hint));
        } else if (ex.type === 'text') {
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
      if (metricsCfg) {
        metricsEd = uiMetricsEditor(editor, metricsCfg, rawObj.metrics, (immediate) => commit(immediate));
        host.appendChild(metricsEd.el);
      }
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
      metricsEd: null,
    };
  });

  const rowItem = (row) => {
    if (!row.specEd) return null;
    const st = row.specEd.read();
    const name = (row.name || '').trim();
    const content = st.kind === 'tri' ? st.values.every((v) => !!v) : !!st.entity;
    if (!content) return null;
    const out = { ...(row.extra || {}) };
    delete out.name; delete out.entity; delete out.values; delete out.total; delete out.invert; delete out.phases;
    if (name) out.name = name;
    if (o.metrics) {
      const mv = row.metricsEd ? row.metricsEd.value() : undefined;
      if (mv) out.metrics = mv; else delete out.metrics;
    }
    if (st.kind === 'tri') {
      out.values = st.values.slice();
      if (st.total) out.total = st.total;
      if (st.invert) out.invert = true;
      if (st.phases !== 'auto') out.phases = st.phases === 'true';
      return out;
    }
    out.entity = st.entity;
    if (st.invert) out.invert = true;
    if (st.phases !== 'auto') out.phases = st.phases === 'true';
    const keys = Object.keys(out);
    return keys.length === 1 && keys[0] === 'entity' ? out.entity : out;
  };

  const commit = (immediate) => {
    const items = [];
    for (const row of rows) {
      const item = rowItem(row);
      if (item !== null) items.push(item);
    }
    const cfg = editor._config;
    if (items.length) cfg[key] = items;
    else delete cfg[key];
    if (immediate) editor._emit(); else editor._queueEmit();
  };

  const listHost = uiEl('div', { class: 'list' });
  const addBtn = uiEl('button', { type: 'button', class: 'add-btn' }, [uiIcon('plus', 16), o.addLabel || 'Ajouter']);
  addBtn.addEventListener('click', () => {
    rows.push({ spec: null, name: '', extra: {}, specEd: null, metricsEd: null });
    renderRows();
  });

  function buildRow(row, i) {
    const itemLabel = uiTr(o.itemLabel || 'Élément');
    const title = `${itemLabel} ${i + 1}`;
    const del = uiEl('button', { type: 'button', class: 'icon-btn danger', title: 'Supprimer', 'aria-label': `Supprimer ${title}` }, [uiIcon('trash', 16)]);
    del.addEventListener('click', () => {
      rows.splice(i, 1);
      renderRows();
      commit(true);
    });
    const nameInput = uiTextInput(row.name, {
      placeholder: `${itemLabel} ${i + 1}`,
      onValue: (v, immediate) => { row.name = v; commit(immediate); },
    });
    const specEd = uiSpecEditor(editor, {
      spec: row.spec,
      onChange: (immediate) => commit(immediate),
    });
    row.specEd = specEd;
    const parts = [
      uiEl('div', { class: 'item-head' }, [uiEl('span', { class: 'item-title', text: title }), del]),
      uiField('Nom affiché', nameInput),
      specEd.el,
    ];
    if (o.busChoice) {
      const currentBus = key === 'out1' ? 'ac_out1' : 'ac_out2';
      const targetKey = key === 'out1' ? 'out2' : 'out1';
      parts.push(uiField('Raccordement (bus)', uiSegmented([
        { value: 'ac_out1', label: 'AC OUT 1' },
        { value: 'ac_out2', label: 'AC OUT 2' },
      ], currentBus, (v) => {
        if (v === currentBus) return;
        const moved = rowItem(row);
        if (moved === null) return;
        const cfg = editor._config;
        const remaining = [];
        for (const r of rows) {
          if (r === row) continue;
          const item = rowItem(r);
          if (item !== null) remaining.push(item);
        }
        if (remaining.length) cfg[key] = remaining;
        else delete cfg[key];
        const target = Array.isArray(cfg[targetKey]) ? cfg[targetKey].slice() : [];
        target.push(moved);
        cfg[targetKey] = target;
        editor._sectionState.set(targetKey === 'out1' ? 'acout1' : 'acout2', false);
        editor._render();
        editor._emit();
      }), 'Choisit la sortie AC OUT 1 ou AC OUT 2 qui alimente cette charge.'));
    }
    if (o.underOption) {
      const sw = uiSwitch(!!(row.extra && row.extra.under), 'Sous Maison (format Maison)', (v) => {
        if (!row.extra) row.extra = {};
        if (v) row.extra.under = true; else delete row.extra.under;
        commit(true);
      });
      parts.push(uiField('Placement', sw.el, 'Affiche cette charge sous Maison au format Maison.'));
    }
    if (o.metrics) {
      const rawMetrics = row.spec && typeof row.spec === 'object' && !Array.isArray(row.spec) ? row.spec.metrics : null;
      const metricsEd = uiMetricsEditor(editor, o.metrics, rawMetrics, (immediate) => commit(immediate));
      row.metricsEd = metricsEd;
      parts.push(metricsEd.el);
    }
    return uiEl('div', { class: 'item' }, parts);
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
    const title = `${uiTr(o.rowLabel)} ${i + 1}`;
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
    const grid = uiEl('div', { class: 'phase-stack' }, [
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
    addBtn.title = addBtn.disabled ? uiTr(`Maximum ${o.max} atteint`) : '';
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
  const langVal = (c.lang === 'fr' || c.language === 'fr') ? 'fr' : 'en';
  body.push(uiField('Langue de la carte', uiSegmented([
    { value: 'en', label: 'English' },
    { value: 'fr', label: 'Français' },
  ], langVal, (v) => {
    if (v === 'fr') {
      editor._config.lang = 'fr';
      delete editor._config.language;
    } else {
      delete editor._config.lang;
      delete editor._config.language;
    }
    editor._render();
    editor._emit();
  }), 'Langue par défaut : anglais. Français disponible avec lang: fr.'));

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

  const busLabelsSw = uiSwitch(c.show_bus_labels !== false, 'Afficher les libellés AC IN / AC OUT', (v) => {
    if (v) delete editor._config.show_bus_labels;
    else editor._config.show_bus_labels = false;
    editor._emit();
  });
  const netValuesSw = uiSwitch(c.show_net_values !== false, 'Afficher les valeurs nettes des bus AC', (v) => {
    if (v) delete editor._config.show_net_values;
    else editor._config.show_net_values = false;
    editor._emit();
  });
  body.push(uiEl('div', { class: 'phase-stack' }, [
    uiField('Libellés des bus AC (show_bus_labels)', busLabelsSw.el),
    uiField('Valeurs nettes des bus AC (show_net_values)', netValuesSw.el),
  ]));

  const phaseField = (label, key, hint) => uiField(label, uiSegmented([
    { value: 'mono', label: 'Mono' },
    { value: 'tri', label: 'Tri' },
  ], c[key] === 'tri' ? 'tri' : 'mono', (v) => {
    if (v === 'mono') delete editor._config[key];
    else editor._config[key] = v;
    editor._emit();
  }), hint);
  body.push(phaseField('Système AC (system)', 'system', 'Zones AC IN, Maison (protégée ou non), AC OUT 2 et onduleur PV AC IN : mono ou triphasé.'));
  body.push(phaseField('Bloc onduleur (victron)', 'victron', 'Lignes du bloc onduleur : P (mono) ou L1 / L2 / L3 (tri).'));
  body.push(phaseField('Côté AC OUT 1 (acout1)', 'acout1', 'Auxiliaires, charges et onduleur PV sur AC OUT 1 (hors entités avec surcharge phases).'));
  const acout2Default = c.system === 'tri' ? 'tri' : 'mono';
  const acout2Val = (c.acout2 ? c.acout2 === 'tri' : c.system === 'tri') ? 'tri' : 'mono';
  body.push(uiField('Côté AC OUT 2 (acout2)', uiSegmented([
    { value: 'mono', label: 'Mono' },
    { value: 'tri', label: 'Tri' },
  ], acout2Val, (v) => {
    if (v === acout2Default) delete editor._config.acout2;
    else editor._config.acout2 = v;
    editor._emit();
  }), 'Auxiliaires, charges et onduleur PV sur AC OUT 2 (par défaut : suit le système AC).'));
  body.push(uiField('Sortie AC OUT du bas (flux Maison)', uiSegmented([
    { value: 'out1', label: 'AC OUT 1' },
    { value: 'out2', label: 'AC OUT 2' },
  ], c.acout_bottom === 'out2' ? 'out2' : 'out1', (v) => {
    if (v === 'out2') editor._config.acout_bottom = 'out2';
    else delete editor._config.acout_bottom;
    editor._emit();
  }), 'Les deux sorties AC OUT sont identiques : celle choisie est placée en bas et alimente la Maison et les charges « Sous Maison ». Ajustez selon votre installation.'));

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
    btn.title = uiTr(`Seuil ${p} W`);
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
    defaultCollapsed: true,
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
  return uiSection(editor, {
    id: 'sources', title: 'Réseau & AC IN', icon: 'grid',
    subtitle: 'Réseau, groupe électrogène et onduleur PV sur AC IN 1 / AC IN 2',
    defaultCollapsed: true,
    children: body,
  });
}

function uiBuildHouse(editor) {
  const body = [];
  body.push(uiEl('div', {
    class: 'note',
    text: 'La tuile Maison reste toujours sous l’Onduleur. Choisissez son raccordement : AC OUT 1, AC OUT 2 ou AC IN ; le flux suit le bus sélectionné.',
  }));
  body.push(uiBuildPowerBlock(editor, {
    key: 'house', path: ['house'], title: 'Maison', icon: 'house',
    hint: 'Valeurs, mesures et raccordement de la Maison (bus AC OUT 1, AC OUT 2 ou AC IN).',
    spec: editor._config.house,
    extras: [{
      key: 'bus', type: 'seg', label: 'Raccordement (bus)',
      options: [
        { value: 'ac_out1', label: 'AC OUT 1' },
        { value: 'ac_out2', label: 'AC OUT 2' },
        { value: 'ac_in', label: 'AC IN' },
      ],
      default: 'ac_out1',
    }],
    metrics: {
      ...AC_METRICS_CFG,
      title: 'Mesures électriques Maison (AC)',
      hint: 'Bloc élargi à la largeur du MultiPlus (sous le Victron). Mode « Par phase » : une entité par phase (L1/L2/L3) ; une entité unique est appliquée à chaque phase.',
    },
  }));
  return uiSection(editor, {
    id: 'house', title: 'Maison', icon: 'house',
    subtitle: 'Valeurs, mesures et raccordement de la Maison (AC OUT 1, AC OUT 2 ou AC IN)',
    defaultCollapsed: true,
    children: body,
  });
}

function uiBuildAcOut(editor, num) {
  const c = editor._config;
  const outKey = `out${num}`;
  const microKey = `micro_out${num}`;
  const nameKey = `out${num}_name`;
  const body = [];
  const nameInput = uiTextInput(typeof c[nameKey] === 'string' ? c[nameKey] : '', {
    placeholder: `AC OUT ${num}`,
    onValue: (v, immediate) => {
      const t = v.trim();
      if (t) editor._config[nameKey] = t;
      else delete editor._config[nameKey];
      if (immediate) editor._emit(); else editor._queueEmit();
    },
  });
  body.push(uiField('Nom affiché de la sortie', nameInput, `Nom affiché sur la carte (par défaut « AC OUT ${num} »).`));
  body.push(uiBuildPowerBlock(editor, {
    key: microKey, path: [microKey], title: `Onduleur PV (AC OUT ${num})`, icon: 'pv',
    hint: `Onduleur PV AC sur AC OUT ${num} · + production`, spec: c[microKey],
  }));
  body.push(uiBuildPowerList(editor, {
    path: [outKey], title: `Charges AC OUT ${num} (${outKey})`,
    hint: `Charges sur la sortie AC OUT ${num}.`,
    itemLabel: 'Charge', addLabel: 'Ajouter une charge',
    metrics: AC_METRICS_CFG, underOption: true, busChoice: true,
  }));
  return uiSection(editor, {
    id: `acout${num}`, title: `AC OUT ${num}`, icon: 'load',
    subtitle: `Onduleur PV et charges de la sortie AC OUT ${num}`,
    defaultCollapsed: true,
    children: body,
  });
}

function uiBuildAux(editor) {
  const body = [];
  body.push(uiEl('div', {
    class: 'note',
    text: 'Charges auxiliaires libres : choisissez leur raccordement AC OUT 1, AC OUT 2 ou AC IN.',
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
    {
      key: 'under', type: 'sw', label: 'Sous Maison (format Maison)', fieldLabel: 'Placement',
      hint: 'Affiche cette charge sous Maison au format Maison.',
    },
  ];
  body.push(uiBuildPowerBlock(editor, {
    key: 'aux1', path: ['aux1'], title: 'Auxiliaire 1', icon: 'load',
    hint: 'Charge auxiliaire · consommation', spec: editor._config.aux1, extras: auxExtras('Auxiliaire 1'),
    metrics: AC_METRICS_CFG,
  }));
  body.push(uiBuildPowerBlock(editor, {
    key: 'aux2', path: ['aux2'], title: 'Auxiliaire 2', icon: 'load',
    hint: 'Charge auxiliaire · consommation', spec: editor._config.aux2, extras: auxExtras('Auxiliaire 2'),
    metrics: AC_METRICS_CFG,
  }));
  return uiSection(editor, {
    id: 'aux', title: 'Auxiliaires', icon: 'load',
    subtitle: 'Charges auxiliaires AC OUT 1 / AC OUT 2 / AC IN',
    defaultCollapsed: true,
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
  return uiSection(editor, {
    id: 'dc', title: 'Énergie DC (MPPT · Batterie · Auxiliaire DC)', icon: 'mppt',
    subtitle: 'Trackers, batteries et entrées DC auxiliaires (4 max chacun), total optionnel',
    defaultCollapsed: true,
    children: body,
  });
}

function uiBuildInverter(editor) {
  const inv0 = (editor._config.inverter && typeof editor._config.inverter === 'object' && !Array.isArray(editor._config.inverter))
    ? editor._config.inverter : {};
  const state = { mode: 'single', values: ['', '', ''], total: '', nominal: '', phases: 'auto', title: typeof inv0.title === 'string' ? inv0.title : '', labels: Array.isArray(inv0.row_labels) ? inv0.row_labels.map((v) => typeof v === 'string' ? v : '') : [] };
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
    if (typeof cur.title === 'string') {
      cur.title = cur.title.trim();
      if (!cur.title) delete cur.title;
    } else if (cur.title !== undefined) {
      delete cur.title;
    }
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
  const titleInput = uiTextInput(state.title, {
    placeholder: 'Onduleur central',
    onValue: (v, immediate) => {
      state.title = v;
      setInv((cur) => { if (v.trim()) cur.title = v.trim(); else delete cur.title; });
      emit(immediate);
    },
  });
  body.push(uiField('Titre affiché (inverter.title)', titleInput, 'Par défaut « Onduleur central ». Personnalisez-le si besoin (ex. MultiPlus, Victron, Onduleur principal).'));
  const valueHolder = uiEl('div', { class: 'spec' });
  const valueSingle = uiEl('div', { class: 'phase-stack' });
  const valueTri = uiEl('div', { class: 'phase-stack' });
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
      if (v === state.mode) return;
      state.mode = v;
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
  body.push(uiEl('div', { class: 'phase-stack' }, [
    uiField(null, totalPicker, 'Total optionnel (inverter.total) : par défaut la somme des lignes.'),
    uiField('Puissance nominale (inverter.nominal, kVA)', nominalInput, 'Affiché « 1×5 kVA » (mono) ou « 3×5 kVA » (tri).'),
  ]));

  const labelHost = uiEl('div', { class: 'phase-stack' });
  const saveRowLabels = () => {
    const arr = state.labels.map((v) => String(v || '').trim());
    while (arr.length && !arr[arr.length - 1]) arr.pop();
    setInv((cur) => {
      if (arr.length) cur.row_labels = arr;
      else delete cur.row_labels;
    });
  };
  function renderLabelFields() {
    labelHost.replaceChildren();
    const rowsTri = state.phases === 'tri' ? true : state.phases === 'mono' ? false : editor._config.victron === 'tri';
    const defs = rowsTri ? ['L1', 'L2', 'L3'] : ['P'];
    defs.forEach((def, i) => {
      const inp = uiTextInput(state.labels[i] || '', {
        placeholder: def,
        onValue: (v, immediate) => {
          state.labels[i] = v;
          saveRowLabels();
          emit(immediate);
        },
      });
      labelHost.appendChild(uiField(
        rowsTri ? `Libellé ligne ${def} (inverter.row_labels)` : 'Libellé de la ligne (inverter.row_labels)',
        inp,
        `Par défaut « ${def} ». Personnalisez le libellé affiché à gauche de la valeur.`,
      ));
    });
  }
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
    renderLabelFields();
    emit(true);
  })));
  renderLabelFields();
  body.push(uiEl('div', { class: 'phase-stack' }, [labelHost]));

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
    const grid = uiEl('div', { class: 'phase-stack' });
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

  return uiSection(editor, {
    id: 'inverter', title: 'Onduleur central', icon: 'inverter',
    subtitle: 'Titre, valeurs affichées, puissance nominale et mesures DC / AC',
    defaultCollapsed: true,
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
    UI_LANG = cardLang(this._config.lang === 'fr' || this._config.language === 'fr' ? 'fr' : 'en');
    const root = uiEl('div', { class: 'editor' });
    root.appendChild(uiBuildGeneral(this));
    root.appendChild(uiBuildSources(this));
    root.appendChild(uiBuildHouse(this));
    root.appendChild(uiBuildAcOut(this, 1));
    root.appendChild(uiBuildAcOut(this, 2));
    root.appendChild(uiBuildAux(this));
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
    description: 'Victron energy flow (MultiPlus mono/tri, MPPT, phases, series/parallel, PV inverters, generator, AC out 2) with visual editor.',
    preview: false,
  });
}

export { FlowCard, FlowCardEditor, normalizeConfig, buildScene, renderSvg, readPower, readSpec };
