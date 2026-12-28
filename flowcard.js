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
  .scene { padding: 6px 10px 12px; overflow-x: auto; }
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

// Moteur de particules. La position de chaque flux est conservée d'un rendu
// à l'autre : une mise à jour des capteurs ne fait pas repartir l'animation.
const SPACING = 30;
const FADE = 14;
const SVG_NS = 'http://www.w3.org/2000/svg';

class Particles {
  constructor() {
    this.state = new Map();
    this.routes = [];
    this.frame = 0;
    this.last = 0;
    this.tick = this.tick.bind(this);
  }

  sync(svg) {
    const layer = document.createElementNS(SVG_NS, 'g');
    layer.setAttribute('class', 'particles');
    const state = new Map();
    this.routes = Array.from(svg.querySelectorAll('.flow-route'), (path) => {
      const key = path.getAttribute('d');
      const color = path.getAttribute('data-color');
      const target = Number(path.getAttribute('data-speed'));
      const length = path.getTotalLength();
      const st = this.state.get(key) || { phase: 0, speed: target };
      state.set(key, st);
      const dots = Array.from({ length: Math.ceil(length / SPACING) }, () => {
        const g = document.createElementNS(SVG_NS, 'g');
        for (const [r, opacity] of [[4.2, 0.22], [2.4, 1]]) {
          const c = document.createElementNS(SVG_NS, 'circle');
          c.setAttribute('r', r);
          c.setAttribute('fill', color);
          c.setAttribute('opacity', opacity);
          g.appendChild(c);
        }
        layer.appendChild(g);
        return g;
      });
      return { path, length, target, st, dots };
    });
    this.state = state;
    svg.appendChild(layer);
    this.draw(0);
    this.start();
  }

  draw(dt) {
    for (const { path, length, target, st, dots } of this.routes) {
      st.speed += (target - st.speed) * Math.min(1, dt * 3);
      st.phase = (st.phase + st.speed * dt) % SPACING;
      dots.forEach((dot, i) => {
        const at = st.phase + i * SPACING;
        const alpha = Math.max(0, Math.min(1, at / FADE, (length - at) / FADE));
        dot.setAttribute('opacity', alpha.toFixed(2));
        if (alpha <= 0) return;
        const pt = path.getPointAtLength(at);
        dot.setAttribute('transform', `translate(${pt.x.toFixed(2)},${pt.y.toFixed(2)})`);
      });
    }
  }

  tick(now) {
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
    this.last = now;
    this.draw(dt);
    this.frame = requestAnimationFrame(this.tick);
  }

  start() {
    if (this.frame || !this.routes.length || typeof requestAnimationFrame !== 'function') return;
    this.last = 0;
    this.frame = requestAnimationFrame(this.tick);
  }

  stop() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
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
  return null;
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

  // ---- Carte maître : slots fixes (viewBox 760 de large, calibré pour la colonne HA) ----
  const AUXDC = 'var(--auxdc)';
  const TOP = { y: 10, w: 132, h: 134, x: { mppt: 116, battery: 258, auxdc: 400 } };
  const DC_Y = 162;
  const INV = { x: 244, y: 188, w: 232, h: 224, cx: 360, bottom: 412 };
  const PORT_UP = 240;   // AC in 2 (gauche) / AC out 2 (droite)
  const PORT_LOW = 338;  // AC in 1 (gauche) / AC out 1 (droite)
  const LEFT_X = 6, RIGHT_X = 606, UNDER_X = 300, BOX_W = 142;
  const BUS_IN = 190, BUS_OUT = 562, CH_OUT = 520;
  const H_TRI = 132, H_MONO = 70;
  const SLOT = {
    gen_in2: [LEFT_X, 240, 'left2'],
    micro_in1: [LEFT_X, 384, 'left'], grid: [LEFT_X, 528, 'left'], gen_in1: [LEFT_X, 672, 'left'],
    aux1_out2: [RIGHT_X, 100, 'right'], aux2_out2: [RIGHT_X, 240, 'right'], micro_out2: [RIGHT_X, 384, 'right'],
    house: [RIGHT_X, 528, 'right'], aux1_out1: [RIGHT_X, 672, 'right'], aux2_out1: [RIGHT_X, 816, 'right'], micro_out1: [RIGHT_X, 960, 'right'],
    house_in: [UNDER_X, 516, 'under'], aux1_in: [UNDER_X, 660, 'under'], aux2_in: [UNDER_X, 804, 'under'],
  };

  const boxH = (e) => (e.phases ? H_TRI : H_MONO);

  // ---- Placement sur les slots fixes (masquage : les slots absents restent vides) ----
  const assigned = { in1: [], in2: [], out1: [], out2: [], under: [] };
  const usedSlots = new Set();
  let rightOverflow = 0, underOverflow = 0;
  const place = (arr, zone, preferred) => {
    for (const e of arr) {
      const sp = SLOT[e.slot];
      if (!sp) continue;
      const isUnder = e.slot.endsWith('_in');
      if (isUnder !== (zone === 'under')) continue;
      assigned[zone].push({ e, p: sp });
      usedSlots.add(e.slot);
    }
    for (const e of arr) {
      if (SLOT[e.slot]) continue;
      const isUnder = e.slot.endsWith('_in');
      let p = null;
      if (preferred) {
        const s = preferred.find((k) => !usedSlots.has(k));
        if (s) { usedSlots.add(s); p = SLOT[s]; }
      }
      if (!p) {
        if (isUnder) { p = [UNDER_X, 948 + underOverflow * 144, 'under']; underOverflow += 1; }
        else { p = [RIGHT_X, 1104 + rightOverflow * 144, 'right']; rightOverflow += 1; }
      }
      assigned[zone].push({ e, p });
    }
  };
  const in1Left = acIn1.filter((e) => !e.slot.endsWith('_in'));
  const underList = acIn1.filter((e) => e.slot.endsWith('_in'));
  place(in1Left, 'in1', null);
  place(underList, 'under', ['aux1_in', 'aux2_in']);
  place(acIn2, 'in2', null);
  place(acOut1, 'out1', ['house', 'aux1_out1', 'aux2_out1']);
  place(acOut2, 'out2', ['aux1_out2', 'aux2_out2']);

  // ---- Puissances nettes ----
  const mpptTotal = scene.mpptTotal ?? mppt.reduce((a, t) => a + t.w, 0);
  const batTotal = scene.batTotal ?? batteries.reduce((a, b) => a + b.inj, 0);
  const batDisplayTotal = scene.batDisplayTotal ?? batteries.reduce((a, b) => a + b.w, 0);
  const auxTotal = scene.auxTotal ?? auxDc.reduce((a, b) => a + (b.inj ?? -b.w), 0);
  const auxDisplayTotal = scene.auxDisplayTotal ?? auxDc.reduce((a, b) => a + b.w, 0);
  const dcNet = mpptTotal + batTotal + auxTotal;
  const hasDc = mppt.length > 0 || batteries.length > 0 || auxDc.length > 0;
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
  const drawBusSegments = (axis, fixed, nodes, color, r = 14) => {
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
      if (k === 0 && seg.a.stub) { pts.unshift(seg.a.stub); merged.add(seg.a.id); }
      if (k === segs.length - 1 && seg.b.stub && ((seg.acc >= 0) !== (seg.b.inj > 0))) {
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
    if (mppt.length) nodes.push({ pos: 182, inj: mpptTotal, id: 'mppt', stub: [182, topBottom] });
    if (batteries.length) nodes.push({ pos: 324, inj: batTotal, id: 'bat', stub: [324, topBottom] });
    nodes.push({ pos: INV.cx, inj: -dcNet, id: 'inv', stub: [INV.cx, INV.y] });
    if (auxDc.length) nodes.push({ pos: 466, inj: auxTotal, id: 'auxdc', stub: [466, topBottom] });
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
    const nodes = [{ pos: PORT_LOW, inj: -in1Net, id: 'portIn1', stub: [INV.x, PORT_LOW] }];
    assigned.in1.forEach((it) => nodes.push(entityNode(it, LEFT_X + BOX_W)));
    assigned.under.forEach((it) => nodes.push(entityNode(it, UNDER_X)));
    drawBusSegments('y', BUS_IN, nodes, COLORS.grid);
    assigned.in1.forEach((it) => link(it, LEFT_X + BOX_W, BUS_IN));
    assigned.under.forEach((it) => link(it, UNDER_X, BUS_IN));
    p.push(`<text class="bus-label" x="${INV.x - 8}" y="${PORT_LOW - 24}" text-anchor="end">AC IN 1</text>`);
    p.push(`<text class="net-label" x="${INV.x - 8}" y="${PORT_LOW - 10}" text-anchor="end">${in1Net >= 0 ? '→' : '←'} ${fp(Math.abs(in1Net))}</text>`);
  }

  // ---- AC OUT 1 (protégé) : canal depuis le port bas, bus à x=562 ----
  if (assigned.out1.length) {
    const pts = [[INV.x + INV.w, PORT_LOW], [CH_OUT, PORT_LOW], [CH_OUT, 528], [BUS_OUT, 528]];
    p.push(flow(roundedPath(out1Net > 0 ? pts.slice().reverse() : pts, 10), COLORS.house, out1Net));
    p.push(`<circle cx="${BUS_OUT}" cy="528" r="3" fill="${COLORS.house}"/>`);
    const nodes = [{ pos: 528, inj: -out1Net, id: 'portOut1' }, ...assigned.out1.map((it) => entityNode(it, RIGHT_X))];
    drawBusSegments('y', BUS_OUT, nodes, COLORS.house);
    assigned.out1.forEach((it) => link(it, RIGHT_X, BUS_OUT));
    p.push(`<text class="bus-label" x="482" y="312" style="font-size:${parallel ? 8 : 10}px;letter-spacing:${parallel ? 0 : 0.2}px">AC OUT 1 · ${parallel ? 'réseau protégé' : 'protégé'}</text>`);
    p.push(`<text class="net-label" x="484" y="325">${out1Net <= 0 ? '→' : '←'} ${fp(Math.abs(out1Net))}</text>`);
  }

  // ---- AC OUT 2 (optionnel, au-dessus) : port haut, bus à x=562 ----
  if (assigned.out2.length) {
    p.push(flow(out2Net <= 0
      ? `M${INV.x + INV.w},${PORT_UP} L${BUS_OUT},${PORT_UP}`
      : `M${BUS_OUT},${PORT_UP} L${INV.x + INV.w},${PORT_UP}`, COLORS.house, out2Net));
    p.push(`<circle cx="${BUS_OUT}" cy="${PORT_UP}" r="3" fill="${COLORS.house}"/>`);
    const nodes = [{ pos: PORT_UP, inj: -out2Net, id: 'portOut2' }, ...assigned.out2.map((it) => entityNode(it, RIGHT_X))];
    drawBusSegments('y', BUS_OUT, nodes, COLORS.house);
    assigned.out2.forEach((it) => link(it, RIGHT_X, BUS_OUT));
    p.push(`<text class="bus-label" x="484" y="220" style="font-size:10px">AC out 2</text>`);
    p.push(`<text class="badge-label warn" x="552" y="220" style="font-size:8.5px">optionnel</text>`);
    p.push(`<text class="net-label" x="484" y="232">${out2Net <= 0 ? '→' : '←'} ${fp(Math.abs(out2Net))}</text>`);
  }

  // ---- Zone sous le Victron : Maison / Auxiliaires sur AC in ----
  if (parallel) {
    if (assigned.under.length) {
      const topY = Math.min(...assigned.under.map((it) => it.p[1] - boxH(it.e) / 2));
      p.push(`<text class="badge-label" x="${UNDER_X}" y="${topY - 12}" style="font-size:9.5px">liaison directe // · non protégé</text>`);
    } else {
      p.push(`<text class="badge-label" x="300" y="426" style="font-size:9.5px">liaison directe //</text>`);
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
    const x = TOP.x.mppt, y = TOP.y, w = TOP.w;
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
    const x = TOP.x.battery, y = TOP.y, w = TOP.w;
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
    const x = TOP.x.auxdc, y = TOP.y, w = TOP.w;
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

  connectedCallback() {
    if (this._config && !this._built) this._build();
    this._syncTheme(true);
    this._particles.start();
  }

  disconnectedCallback() {
    this._particles.stop();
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
    if (this.getAttribute('data-theme') !== theme) this.setAttribute('data-theme', theme);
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
    host.innerHTML = renderSvg(scene);
    this._particles.sync(host.querySelector('svg'));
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

if (!customElements.get('flow-card')) {
  customElements.define('flow-card', FlowCard);
}

window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === 'flow-card')) {
  window.customCards.push({
    type: 'flow-card',
    name: 'haiku-power-flow-card',
    description: 'Flux d’énergie Victron : MultiPlus mono/tri, MPPT, phases L1/L2/L3, série/parallèle, onduleurs PV, groupe, AC out 2.',
    preview: false,
  });
}

export { FlowCard, normalizeConfig, buildScene, renderSvg, readPower, readSpec };
