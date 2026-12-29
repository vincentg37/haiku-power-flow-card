# haiku-power-flow-card

**English** | [Français](https://github.com/vincentg37/haiku-power-flow-card/blob/main/README.fr.md)

A lightweight, dependency-free Home Assistant Lovelace card that renders an **animated energy flow diagram** for Victron MultiPlus / Quattro installations: sources, DC bus, inverter, AC in / AC out buses and loads.

![haiku-power-flow-card — animated energy flow demo](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/all-options.gif?v=3)

*Animated rendering (GIF, latest version): all blocks and options enabled — three-phase system and Victron (L1/L2/L3 + Total) with DC / AC measurements, generator on AC IN 2, PV inverters on AC IN 1 / AC OUT 1 / AC OUT 2, house on AC IN, out1/out2 loads, 4 MPPT trackers, 2 batteries and 4 DC auxiliary inputs. Particle direction follows the sign of each sensor, speed scales with power; the animation is smooth and is not restarted by sensor updates. See [Full example — all options](#full-example--all-options) for the YAML configuration.*

- **One file, zero dependency, no build**: `flowcard.js` is a plain ES module (~103 KB).
- **Adaptive layout**: the MultiPlus is the central hub; the top DC blocks are centered on its axis, sources and loads are distributed around it, and the card is cropped at the bottom after the last visible element — no useless blank space and no overlaps.
- **Smooth animated flows**: particles follow each cable in the real direction of power, speed scales with power, and the animation is not restarted by sensor updates.
- **Cumulative bus segments**: a source feeds the bus, a load draws from it; each segment of the bus shows the actual power flowing through it.
- **Victron MultiPlus block**: mono or three-phase (`P` or `L1/L2/L3` + `Total`), nominal kVA, series / parallel topology, source label, optional DC / AC measurements (voltage, current, power, frequency).
- **Full DC zone**: MPPT block (up to 4 trackers), battery block (up to 4 batteries), DC auxiliary block (up to 4 signed DC inputs), each with a **Total** row as soon as it contains several rows.
- **Flexible AC zones**: AC IN 2 above AC IN 1 on the left (generator on AC in 2, then PV inverter, grid and generator on AC in 1); AC OUT 2 (optional) above AC OUT 1 (protected) on the right; house / auxiliary 1 / auxiliary 2 / PV inverter slots per zone.
- **Parallel topology (`//`)**: the grid directly feeds the non-protected loads (house / auxiliary 1 / auxiliary 2 block under the Victron), the MultiPlus is a branch on AC IN 1 and feeds the protected AC OUT 1.
- **Built-in visual editor**: the Lovelace card editor provides a graphical UI (collapsible sections, entity pickers, switches, lists) for every option — raw YAML stays available through **Show code editor**.
- **Fits a dashboard column**: the SVG canvas is 760 units wide and scales to the card width.

## Table of contents

- [Installation](#installation)
- [Quick start](#quick-start)
- [Visual editor](#visual-editor)
- [Master layout](#master-layout)
- [Full example — all options](#full-example--all-options)
- [Options](#options)
  - [Top-level keys](#top-level-keys)
  - [Power sensor specification](#power-sensor-specification)
  - [Phases (mono / tri)](#phases-mono--tri)
  - [Sign conventions](#sign-conventions)
  - [House and auxiliaries (`house`, `aux1`, `aux2`)](#house-and-auxiliaries-house-aux1-aux2)
  - [AC out lists (`out1` / `out2`)](#ac-out-lists-out1--out2)
  - [MPPT, battery and DC auxiliary (`mppt`, `battery`, `aux_dc`)](#mppt-battery-and-dc-auxiliary-mppt-battery-aux_dc)
  - [Inverter (`inverter`)](#inverter-inverter)
  - [Colors, theming and UI labels](#colors-theming-and-ui-labels)
- [Examples](#examples)
- [How the flows are drawn](#how-the-flows-are-drawn)
- [Sizing in the dashboard](#sizing-in-the-dashboard)
- [Limitations](#limitations)
- [Development and tests](#development-and-tests)
- [Files](#files)

## Installation

### HACS (recommended)

1. In Home Assistant open **HACS → Frontend** (or **Dashboard** in older HACS versions).
2. Open the **⋮** menu → **Custom repositories**.
3. Paste the URL of this GitHub repository (`https://github.com/vincentg37/haiku-power-flow-card`), choose the category **Dashboard**, and click **Add**.
4. Search for **haiku-power-flow-card** in HACS and click **Download**.
5. HACS installs `flowcard.js` and registers the Lovelace resource (`/hacsfiles/haiku-power-flow-card/flowcard.js`, type `module`). If it is not registered automatically, add it in **Settings → Dashboards → ⋮ → Resources**.
6. Add a card with `type: custom:flow-card` (see below).

### Manual

1. Clone the repository (`git clone https://github.com/vincentg37/haiku-power-flow-card.git`) or download [flowcard.js](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/flowcard.js), then copy `flowcard.js` to `/config/www/flowcard.js` (accessible as `/local/flowcard.js`).
2. Add the Lovelace resource:

   ```yaml
   lovelace:
     resources:
       - url: /local/flowcard.js
         type: module
   ```

3. Add a card with `type: custom:flow-card`.

## Quick start

Minimal configuration: grid on AC in 1, house (protected) on AC out 1, two MPPT trackers, a battery and the MultiPlus:

```yaml
type: custom:flow-card
title: My installation
show_header: true

grid: sensor.grid_power
house: sensor.house_power

mppt:
  items:
    - sensor.mppt_t1
    - sensor.mppt_t2

battery:
  items:
    - entity: sensor.battery_power
      soc: sensor.battery_soc

inverter:
  values: [sensor.inverter_power]
  nominal: 3
```

![Minimal mono configuration](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/mono-minimal.png?v=3)

Only declared entities are drawn: remove `battery` to hide the battery block, remove `mppt` to hide the MPPT block, remove `grid` for an off-grid installation, etc.

A fully commented example is available in [`config.example.yaml`](https://github.com/vincentg37/haiku-power-flow-card/blob/main/config.example.yaml).

## Visual editor

The card ships its own Lovelace configuration element (`getConfigElement` / `getStubConfig`), so **Edit card** in a dashboard opens a graphical editor instead of raw YAML:

![Visual card editor — Général section and live preview](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/editor-general.png)

*The visual editor (left) updates the card preview (right) live.*

- **Général** — title, header, phase modes (`system`, `victron`, `acout1`), topology (`serie` / `parallele`) and `kw_threshold` (presets 1 / 100 / 1000 / 10000 W or custom value).
- **Réseau & AC IN** — grid, generator (AC IN 1 or dedicated AC IN 2) and PV inverter on AC IN 1.
- **Maison & AC OUT 1** — house (protected AC OUT 1 or non-protected `bus: ac_in`), auxiliary 1 / 2 (name, bus), PV inverter on AC OUT 1 and the `out1` load list.
- **AC OUT 2 (optionnel)** — PV inverter on AC OUT 2 and the `out2` load list.
- **Énergie DC** — MPPT, battery and DC auxiliary blocks: optional `total` entity, up to 4 rows each (name, entity, SOC for batteries, `invert`, `reverse`), add / remove rows.
- **MultiPlus (onduleur)** — displayed values (1 entity or 3 phases), total, nominal kVA, `phases` override and the optional DC / AC out / AC in measurements.
- **Avancé** — legacy `ev` key.

| Loads and auxiliary buses (`bus`, three-phase values) | DC blocks (MPPT, batteries, DC auxiliary) |
|---|---|
| ![Maison & AC OUT 1 section](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/editor-loads.png) | ![Énergie DC section](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/editor-dc.png) |

Each optional block has an on/off switch: switching it off removes its key from the configuration. Power fields accept either one entity or three phase entities + optional total, with `invert` / `phases` options. Empty sections start collapsed, unknown keys are preserved, and every change updates the card preview live (the YAML editor remains available through **Show code editor** in the dialog). Options not exposed by the editor (CSS colour variables, `invert` / `reverse` on a DC block `total`) can still be edited in YAML.

## Master layout

The card uses a fixed **760-unit wide canvas** with the MultiPlus as the central hub: DC blocks on top, AC IN sources on the left, AC OUT loads on the right, and non-protected AC IN loads under the Victron. Placement adapts to the options so the diagram stays compact and balanced without overlaps:

- **Top DC row** — only the configured blocks are drawn and they are centered on the MultiPlus axis: one block centered, two centered side by side, three spaced evenly.
- **AC IN 1 (left)** — sources are centered on the MultiPlus axis (clamped below the top DC bus and below AC IN 2 when a generator is present) and stacked without gaps.
- **AC OUT 1 (right)** — protected loads stack below AC OUT 2 when it is present, otherwise they sit close to the MultiPlus port.
- **AC OUT 2 (right, optional)** — its own bus, separate from AC OUT 1; its loads stay above AC OUT 1.
- **Under the Victron** — non-protected loads on `bus: ac_in` stack tightly just below the MultiPlus.
- **Bottom crop** — the canvas height is the bottom of the last visible element plus margin.
- **Series vs parallel** — same zones. In parallel (`topo: parallele`), the under-Victron loads are the **non-protected direct-grid block** and AC OUT 1 is marked as protected by the grid.
- **Overflow** — legacy `out1` / `out2` lists and extra entities beyond the available slots are appended below the right column (or under the Victron for AC-in loads).

Box heights: 132 units for a three-phase box (`L1/L2/L3 + Total`), 70 units for a single-phase box; the MultiPlus block is 224 units high with the upper ports (AC IN 2 / AC OUT 2) at y = 240 and the lower ports (AC IN 1 / AC OUT 1) at y = 338.

See the [full example — all options](#full-example--all-options) for every block at once.

## Full example — all options

This reference card enables every block and option at once: three-phase system and Victron, generator on AC IN 2, PV inverters on AC IN 1 / AC OUT 1 / AC OUT 2, house on AC IN, Essentials on AC OUT 1, Pool on AC OUT 2, the `out1` / `out2` load lists, 4 MPPT trackers, 2 batteries, 4 DC auxiliary inputs and the MultiPlus with its DC / AC measurements. It is also live in the [examples gallery](https://github.com/vincentg37/haiku-power-flow-card/blob/main/docs/gallery.html#all-options).

![All options — dark theme](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/all-options.png?v=3)

*All options enabled (dark theme).*

![All options — light theme](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/all-options-light.png?v=3)

*The same card in light theme.*

```yaml
type: custom:flow-card
title: Mon installation
show_header: true
system: tri
victron: tri
acout1: tri
topo: serie

generator:
  entity: sensor.generator_power
  input: ac_in2

grid:
  values: [sensor.grid_l1, sensor.grid_l2, sensor.grid_l3]
  total: sensor.grid_total

micro_in1:
  values: [sensor.pv_l1, sensor.pv_l2, sensor.pv_l3]
  total: sensor.pv_total

house:
  bus: ac_in
  values: [sensor.house_l1, sensor.house_l2, sensor.house_l3]
  total: sensor.house_total

aux1:
  name: Essentials
  entity: sensor.critical_power
  bus: ac_out1
aux2:
  name: Pool
  entity: sensor.pool_power
  bus: ac_out2

out1:
  - name: Workshop
    entity: sensor.workshop_power
out2:
  - name: AC out 2 load
    entity: sensor.out2_load_power
micro_out1: sensor.micro_out1_power
micro_out2: sensor.micro_out2_power

mppt:
  total: sensor.mppt_total
  items:
    - { name: South, entity: sensor.mppt_t1 }
    - { name: West, entity: sensor.mppt_t2 }
    - { name: East, entity: sensor.mppt_t3 }
    - { name: North, entity: sensor.mppt_t4 }

battery:
  items:
    - { name: B1, entity: sensor.battery_1_power, soc: sensor.battery_soc }
    - { name: B2, entity: sensor.battery_2_power }

aux_dc:
  items:
    - { name: Charger, entity: sensor.dc_charger_power }
    - { name: Alternator, entity: sensor.alternator_power }
    - { name: DC-DC, entity: sensor.dcdc_power }
    - { name: Aux. 4, entity: sensor.aux_dc4_power }

inverter:
  values: [sensor.v_l1, sensor.v_l2, sensor.v_l3]
  total: sensor.v_total
  nominal: 5
  phases: true
  dc:
    voltage: sensor.vebus_dc_voltage
    current: sensor.vebus_dc_current
    power: sensor.inverter_power
  ac:
    voltage: sensor.vebus_ac_out_voltage
    current: sensor.vebus_ac_out_current
    power: sensor.vebus_ac_out_power
    frequency: sensor.vebus_ac_out_frequency
  ac_in:
    voltage: sensor.vebus_ac_in_voltage
    current: sensor.vebus_ac_in_current
    power: sensor.vebus_ac_in_power
    frequency: sensor.vebus_ac_in_frequency
```

## Options

### Top-level keys

| Key | Type | Default | Description |
|---|---|---|---|
| `type` | string | — | `custom:flow-card` (required). |
| `title` | string | `Flux énergie` | Card title. Displayed only when `show_header: true`. |
| `show_header` | boolean | `false` | Show the title above the diagram. |
| `system` | `mono` \| `tri` | `mono` | Phase mode of the AC system (see [Phases](#phases-mono--tri)): `grid`, `generator`, `micro_in1`, `house`/`aux1`/`aux2` on `bus: ac_in`, `out2`, `micro_out2`, `aux1`/`aux2` on `bus: ac_out2`. |
| `victron` | `mono` \| `tri` | `mono` | Inverter block rows: `P` (mono) or `L1`, `L2`, `L3` (tri). |
| `acout1` | `mono` \| `tri` | `mono` | Phase mode of the AC out 1 side: `house`/`aux1`/`aux2` on AC out 1, `micro_out1`, `out1` loads. |
| `topo` | `serie` \| `parallele` | `serie` | Coupling topology. `parallele` marks AC OUT 1 as protected by the grid and labels the under-Victron loads as direct link `//` (non-protected). |
| `kw_threshold` | number (W) | `1000` | Power (in W) from which values are displayed in kW. Free choice: `1` → everything in kW (`800 W` = `0,8 kW`, `1 W` = `0,001 kW`), `100` → kW from 100 W, `10000` → kW from 10 kW (`1,4 kW` stays `1400 W`). Decimals adapt automatically to the threshold (max 6). |
| `grid` | [power spec](#power-sensor-specification) | — | Grid meter, on AC in 1. `+` import, `−` export. |
| `generator` | [power spec](#power-sensor-specification) + `input` | — | Generator. On AC in 1 by default, or on AC in 2 with `input: ac_in2`. `+` production. |
| `micro_in1` | [power spec](#power-sensor-specification) | — | AC-coupled PV (PV inverter, displayed as *Onduleur*) on AC in 1. `+` production. |
| `micro_out1` | [power spec](#power-sensor-specification) | — | AC-coupled PV (PV inverter) on AC out 1. `+` production. |
| `micro_out2` | [power spec](#power-sensor-specification) | — | AC-coupled PV (PV inverter) on AC out 2. `+` production. |
| `house` | [power spec](#power-sensor-specification) + `bus` | — | **House** load. On AC out 1 → protected house; with `bus: ac_in` → non-protected house directly on the grid bus. `+` consumption. |
| `aux1` | [power spec](#power-sensor-specification) + `bus` | — | **Auxiliary 1**. `bus`: `ac_out1` (default), `ac_out2` or `ac_in`. Accepts a custom `name`. |
| `aux2` | [power spec](#power-sensor-specification) + `bus` | — | **Auxiliary 2**, same options as `aux1`. |
| `out1` | list | `[]` | Extra loads on AC out 1 (fill the free auxiliary slots then overflow). |
| `out2` | list | `[]` | Extra loads on AC out 2 (optional output). |
| `mppt` | object `{ items, total? }` | — | DC MPPT trackers: `items` list (4 max) of `{ name?, entity, invert? }` or entity IDs (`name` default `T1`…`T4`); optional `total` entity overrides the sum for the Total row and DC balance. |
| `battery` | object `{ items, total? }` | — | Batteries: `items` list (4 max) of `{ name?, entity, soc?, invert?, reverse? }`; optional `total` entity overrides the sum. Default flow: `+` charging, `−` discharging. |
| `aux_dc` | object `{ items, total? }` | — | DC auxiliary inputs: `items` list (4 max) of `{ name?, entity, invert?, reverse? }` or entity IDs; optional `total` entity overrides the sum. Same sign logic as battery: `+` draws from the DC bus (load / charging), `−` injects into it; `reverse: true` flips the flow only. |
| `inverter` | object | `{}` | Victron display: `values`, `total`, `nominal`. |
| `ev` | [power spec](#power-sensor-specification) | — | Legacy "Voiture" (EV) load, kept for backward compatibility (AC out 1, or `bus: ac_in`). |

**Power units (`kw_threshold`)** — by default values below 1000 W are displayed in W (`600 W`) and from 1000 W in kW (`1,4 kW`). Set `kw_threshold` to any positive value in watts to choose the switch point: for example `kw_threshold: 1` displays everything in kW (with enough decimals: `0,8 kW`, `0,001 kW`), `kw_threshold: 10000` keeps watts up to 10 kW (`9999 W`, then `10 kW`).

### Power sensor specification

Every power field (`grid`, `generator`, `micro_in1`, `micro_out1`, `micro_out2`, `house`, `ev`, `aux1`, `aux2`) accepts one of three forms.

**1. Entity shorthand**:

```yaml
grid: sensor.grid_power
```

On a three-phase zone a single entity is split evenly across `L1` / `L2` / `L3` for display.

**2. Single entity with options** — `entity`, optional `invert`, optional `name`:

```yaml
aux1:
  name: Workshop
  entity: sensor.aux1_power
  bus: ac_out1         # ac_out1 (default) | ac_out2 | ac_in
  invert: false
```

`house` and `aux1`/`aux2` also accept `bus: ac_in`; `aux1`/`aux2` accept `bus: ac_out2`; `generator` accepts `input: ac_in2`.

**3. Three-phase values** — `values` (exactly three sensors) and optional `total`:

```yaml
grid:
  values:
    - sensor.grid_l1
    - sensor.grid_l2
    - sensor.grid_l3
  total: sensor.grid_total   # optional, defaults to L1 + L2 + L3
  invert: false              # optional, applies to all values and total
```

- `values` are displayed per phase (`L1`, `L2`, `L3`) and the `Total` line uses `total` if provided, otherwise the sum of the three phases.
- On a mono zone, the three values are summed into one power value and no phase rows are drawn.
- Units are auto-converted: `W`, `kW`, `MW`, `mW` (missing unit = `W`).
- Phase display is controlled by `phases: true|false` if needed — see [Phases (mono / tri)](#phases-mono--tri).
- Entities that are missing, `unknown`, `unavailable` or non-numeric are ignored: the corresponding slot is simply masked and the rest of the diagram still renders.

### Phases (mono / tri)

Phase display is configured per zone with three top-level options, and can be overridden per entity:

| Level | Option | Values | Scope |
|---|---|---|---|
| Zone default | `system` | `mono` (default) \| `tri` | grid, generator, PV inverter on AC in 1 (`micro_in1`), house/auxiliaries with `bus: ac_in`, AC out 2 (`out2`, `micro_out2`, `aux1`/`aux2` with `bus: ac_out2`) |
| Zone default | `acout1` | `mono` (default) \| `tri` | house/auxiliaries on AC out 1, PV inverter on AC out 1 (`micro_out1`), `out1` loads |
| Inverter block | `victron` | `mono` (default) \| `tri` | MultiPlus rows: `P` or `L1/L2/L3` (in `tri`, a single entity is split evenly across the three rows) |
| Inverter override | `inverter.phases` | `true` \| `false` | Overrides `victron` |
| Per entity | `phases` | `true` \| `false` | Any power spec (`grid`, `generator`, `micro_in1`, `micro_out1`, `micro_out2`, `house`, `aux1`, `aux2`, `out1`/`out2` items, `ev`) |

Without a per-entity override:

- **`values: [l1, l2, l3]`** → `L1/L2/L3 + Total` in a three-phase zone (`tri`), summed into a single value in a `mono` zone.
- **single entity** (string or `{ entity: … }`) → always a **single value** (never split artificially), even in a `tri` zone. Use `phases: true` if you really want an even L1/L2/L3 split of one total sensor.

```yaml
system: tri          # AC zones in three-phase by default
acout1: mono         # AC out 1 side single-phase
victron: mono        # MultiPlus block: single P row

grid:                # 3 sensors → L1/L2/L3 + Total
  values: [sensor.grid_l1, sensor.grid_l2, sensor.grid_l3]
  total: sensor.grid_total

micro_in1: sensor.pv_ac          # 1 sensor → single value in the PV inverter box ("Onduleur")
# micro_in1:                     # three-phase PV inverter (e.g. Victron AC meter per phase)
#   values: [sensor.pv_ac_l1, sensor.pv_ac_l2, sensor.pv_ac_l3]
#   total: sensor.pv_ac_total
# micro_in1:
#   entity: sensor.pv_ac
#   phases: true                 # force an even L1/L2/L3 split of one total sensor
# house:
#   values: [sensor.house_l1, sensor.house_l2, sensor.house_l3]
#   phases: false                # force a single total value
```

### Sign conventions

haiku-power-flow-card never recomputes power: it displays the declared sensor values and derives the direction of each flow from their sign. Use `invert: true` on a spec if your sensor follows the opposite convention.

| Sensor | `+` (positive) | `−` (negative) |
|---|---|---|
| `grid` | importing from the grid | exporting to the grid |
| `generator` | producing | — |
| `micro_in1`, `micro_out1`, `micro_out2` | producing | — |
| `mppt` trackers | producing | — |
| `battery` | charging (drawing from the DC bus) | discharging (supplying the DC bus) |
| `aux_dc` | drawing from the DC bus (DC load / charging) | injecting into the DC bus (discharge / production) |
| `house`, `aux1`, `aux2`, `out1`, `out2`, `ev` | consuming | — |
| `inverter.values` | displayed as-is, no sign interpretation | |

### House and auxiliaries (`house`, `aux1`, `aux2`)

- `house` without `bus` → **house (protected)** in the AC OUT 1 zone (slot 1).
- `house` with `bus: ac_in` → **house** in the under-Victron zone, tapped straight from the AC IN 1 bus (non-protected loads; in parallel topology this is the direct-grid `//` block).
- `aux1` / `aux2` → **auxiliary 1** / **auxiliary 2** with `bus`:
  - `ac_out1` (default): AC OUT 1 protected zone (slots 2 and 3);
  - `ac_out2`: AC OUT 2 optional zone (slots 1 and 2);
  - `ac_in`: under the Victron with the house (slots 2 and 3).
- A custom `name` replaces the displayed label (`Workshop`, `Pool`, `Essentials`…).

```yaml
house:
  entity: sensor.house_power
  bus: ac_in              # non-protected house, directly on the grid

aux1:
  name: Essentials
  entity: sensor.critical_power   # AC out 1 (default)

aux2:
  name: Pool
  entity: sensor.pool_power
  bus: ac_out2            # optional AC out 2
```

### AC out lists (`out1` / `out2`)

Legacy lists, still supported: `out1` items fill the free slots of AC OUT 1 (house, auxiliary 1, auxiliary 2, PV inverter) in order, then overflow below; `out2` items do the same for AC OUT 2 (optional):

```yaml
out1:
  - name: House
    entity: sensor.critical_power
  - name: Workshop
    entity: sensor.workshop_power

out2:
  - name: Water heater
    entity: sensor.boiler_power
  - name: Pool
    values: [sensor.pool_l1, sensor.pool_l2, sensor.pool_l3]
    total: sensor.pool_total
```

AC OUT 1 loads follow `acout1`; AC OUT 2 loads follow `system`; the PV inverter slots use `micro_out1` / `micro_out2`.

### MPPT, battery and DC auxiliary (`mppt`, `battery`, `aux_dc`)

The three top blocks sit above the DC bus, in fixed order: **MPPT**, **battery**, **DC auxiliary**.

```yaml
# Same dictionary format for the three blocks: { total?, items: [ ... ] }
mppt:                       # 4 trackers max, name optional (default T1..T4)
  total: sensor.mppt_total_power    # optional: overrides the sum of trackers
  items:
    - sensor.mppt_t1
    - name: Ouest
      entity: sensor.mppt_t2
    - name: Est
      entity: sensor.mppt_t3
      invert: false

battery:                    # 1 entry or a list of up to 4, same format as mppt
  total: sensor.battery_total_power # optional: overrides the sum of batteries
  items:
    - name: B1              # optional, default B1..B4
      entity: sensor.battery_power
      soc: sensor.battery_soc   # optional: "SOC 78 %"
      invert: false         # optional: flips the sensor sign (displayed value and flow)
      reverse: false        # optional: reverses only the flow direction, value stays as-is
    - { name: B2, entity: sensor.battery_2_power }

aux_dc:                     # 4 inputs max, same format and sign logic as battery
  total: sensor.dc_aux_total_power  # optional: overrides the sum of inputs
  items:
    - name: Charger             # optional, default A1..A4
      entity: sensor.dc_charger_power
      # invert: false           # optional: flips the sensor sign (displayed value and flow)
      # reverse: false          # optional: reverses only the flow direction, value stays as-is
    - name: Alternator
      entity: sensor.alternator_power

```

The three blocks use the same dictionary format: `items` (required list) and `total` (optional entity). When `total` is omitted (or its entity is unavailable), the **Total** row and the block's contribution to the DC balance are the sum of the rows; when `total` is defined and readable, its value overrides both the displayed Total and the DC balance. `total` accepts an entity ID or `{ entity, invert, reverse }` (battery convention by default: positive = charging).

- `mppt`: up to 4 trackers — each entry accepts an optional `name` (default `T1`…`T4`), plus `entity` and `invert`; summed into the DC balance with a **Total** row (always shown, even for a single tracker).
- `battery`: same format as `mppt` — `items` list of up to 4 batteries, each with optional `name` (default `B1`…`B4`), `entity`, `soc`, `invert` and `reverse`; always displayed with a **Total** row and summed into the DC balance.
  - **Flow convention (default)**: the Victron convention — a **positive** value is **charging** (particles flow from the DC bus into the battery) and a **negative** value is **discharging** (particles flow from the battery to the DC bus and the Victron).
  - `invert: true` flips the sensor sign (both the displayed value and the flow).
  - `reverse: true` reverses only the flow direction while keeping the displayed sensor value — use it if your battery sensor follows the opposite convention but you want to keep its sign on screen.
- `aux_dc`: same format and sign logic as `battery` — `items` list of up to 4 entries (`name` default `A1`…`A4`), optional `invert`, `reverse`; **Total** row always shown (even for a single input). `+` draws from the DC bus (DC load / charging), `−` injects into the bus (discharge / production); `total` overrides the sum like the other blocks (battery sign convention).

### Inverter (`inverter`)

Configures the **MultiPlus** block (fixed height, ports at fixed y):

```yaml
inverter:
  values: [sensor.vebus_home_power]   # 1 entity, or 3 entities for a tri Victron
  total: sensor.vebus_total           # optional, defaults to the sum of rows
  nominal: 5                          # optional, kVA per unit
```

- `victron: mono` → one `P` row; `victron: tri` → three `L1/L2/L3` rows (three entities or one entity split evenly).
- `nominal` is displayed as `1×5 kVA` (mono) or `3×3 kVA` (tri).
- The bottom line shows the source: `Source: grid (import)`, `grid (export)`, `generator`, `grid (import) + generator`, or `battery` when no grid/generator is declared.

**Optional DC / AC measurements** — `dc`, `ac` and `ac_in` add compact measurement lines inside the MultiPlus block (between `Total` and the source line):

| Field | Keys | Display |
|---|---|---|
| `dc` | `voltage`, `current`, `power` | `DC  49,1V · −12,2A · −589W` |
| `ac` | `voltage`, `current`, `power`, `frequency` | `AC out  230V · 0,1A · 30W · 50,0Hz` |
| `ac_in` | `voltage`, `current`, `power`, `frequency` | `AC in  230V · −2,5A · −530W · 50,1Hz` |

All keys are optional entity IDs; only provided values are shown. Power uses the card power formatting (`W`/`kW`, `−` sign), voltage 1 decimal for DC and 0 for AC, current 1 decimal, frequency 1 decimal.

Example with Victron VE.Bus Modbus sensors (Victron GX, unit ID 227):

```yaml
inverter:
  # headline power: e.g. AC power delivered by the MultiPlus = AC out − AC in
  values: [sensor.victron_calc_esvres_vebus_delivered_power]
  nominal: 5
  dc:
    voltage: sensor.victron_modbus_esvres_vebus_dc_voltage
    current: sensor.victron_modbus_esvres_vebus_dc_current
    power: sensor.victron_modbus_esvres_inverter_power
  ac:
    voltage: sensor.victron_modbus_esvres_vebus_home_voltage
    current: sensor.victron_modbus_esvres_vebus_ac_out_current
    power: sensor.victron_modbus_esvres_vebus_home_power
    frequency: sensor.victron_modbus_esvres_vebus_home_frequency
  ac_in:
    voltage: sensor.victron_modbus_esvres_vebus_ac_in_voltage
    current: sensor.victron_modbus_esvres_vebus_ac_in_current
    power: sensor.victron_modbus_esvres_vebus_ac_in_power
    frequency: sensor.victron_modbus_esvres_vebus_ac_in_frequency
```

> Victron VE.Bus conventions: `AC in` current/power are positive when drawn from the grid and negative when the inverter feeds the AC-in bus; `DC` current/power are positive when charging the battery and negative when inverting. With the default scale, `delivered AC power = AC out − AC in`.


### Colors, theming and UI labels

Colors are CSS custom properties defined on the card. Override them with [card-mod](https://github.com/thomasloven/lovelace-card-mod) or a theme if needed:

```yaml
type: custom:flow-card
grid: sensor.grid_power
# ...
card_mod:
  style: |
    :host {
      --pv: #ffcc00;
      --house: #64b5f6;
      --auxdc: #ff7043;
    }
```

| Variable | Default | Used for |
|---|---|---|
| `--grid` | `#4fc3f7` | Grid, AC in 1 bus |
| `--generator` | `#ffb74d` | Generator, AC in 2 |
| `--pv` | `#ffd54f` | MPPT and PV inverters |
| `--battery` | `#81c784` | Battery, DC bus |
| `--house` | `#90caf9` | House, AC out buses |
| `--ev` | `#4db6ac` | Legacy EV charger |
| `--load` | `#ef9a9a` | Auxiliary loads |
| `--inverter` | `#ba68c8` | MultiPlus block |
| `--auxdc` | `#ff8a65` | DC auxiliary block and flows |

Text, card background, node background and borders follow the Home Assistant theme (`--primary-text-color`, `--secondary-text-color`, `--ha-card-background`, `--secondary-background-color`, `--divider-color`).

**Light / dark theme**: the card detects the Home Assistant theme (background luminance of the card) and automatically switches to a darker, higher-contrast palette in light mode (darker flow colors, near-white boxes with stronger borders, stronger base lines). Explicit CSS overrides (`card_mod`) still take precedence.

![Light theme](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/tri-victron-mono-light.png?v=3)

**UI labels**: the card's built-in labels are currently in French (custom `name` values are displayed as provided). The table below maps them to English:

| Built-in label (French) | English |
|---|---|
| Réseau | Grid |
| Maison | House |
| Maison protégée | Protected house |
| Voiture | EV |
| Auxiliaire 1 / Auxiliaire 2 | Auxiliary 1 / Auxiliary 2 |
| Auxiliaire DC | DC auxiliary |
| Onduleur | Inverter (PV inverter) |
| Groupe | Generator |
| Batterie | Battery |
| import / export | import / export |
| consommation | consumption |
| charge | load (EV subtitle) |
| groupe | generator (subtitle) |
| protégé / non protégé | protected / non-protected |
| optionnel | optional |
| Source : … | Source: … |
| liaison directe // | direct link // |
| tracker(s) | tracker(s) |

The `house` entity (house load) is therefore displayed as **Maison protégée** (protected house) when placed on AC out 1, and as **Maison** (house) when placed on `bus: ac_in`.

## Examples

All screenshots below are the real rendering of `flowcard.js`, with simulated sensor states (the built-in labels in the screenshots are French; see the table above). The same scenarios can be browsed live in [`docs/gallery.html`](https://github.com/vincentg37/haiku-power-flow-card/blob/main/docs/gallery.html).

### 1. PV inverter on AC in, house directly on the grid

The typical Victron layout with AC-coupled PV: PV inverter on AC in 1, house (non-protected) on the grid (`bus: ac_in`), protected loads on AC out 1.

```yaml
type: custom:flow-card

grid: sensor.grid_power
micro_in1: sensor.micro_in1_power

house:
  entity: sensor.house_power
  bus: ac_in

aux1:
  name: Essentials
  entity: sensor.critical_power

mppt:
  items: [sensor.mppt_t1, sensor.mppt_t2]

battery:
  items:
    - entity: sensor.battery_power
      soc: sensor.battery_soc

inverter:
  values: [sensor.inverter_power]
  nominal: 5
```

![PV inverter on AC in, house on the grid](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/mono-micro-ac-in.png?v=3)

*PV inverter 2.2 kW → bus, house 900 W straight tap under the Victron, export 1.1 kW to the grid, 200 W surplus into the Victron, battery charging 1.4 kW.*

### 2. Evening: battery discharging

Same configuration as example 1. At night the PV inverter is at 0 W; the battery (1.4 kW) supplies the protected loads (300 W) and the house (1.1 kW through AC in), the grid adds 500 W.

```yaml
# same config as example 1 — values at night
# battery −1400 W (discharge), grid +500 W (import), micro_in1 0 W, mppt 0 W
```

![Evening battery discharge](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/mono-soir-batterie.png?v=3)

### 3. Three-phase grid with a single-phase Victron

A three-phase grid meter and a three-phase house, a single-phase MultiPlus, a PV inverter on AC in, the house on the grid, protected loads on AC out 1, two MPPT trackers and a battery.

```yaml
type: custom:flow-card
title: My installation
show_header: true

system: tri          # grid, micro_in1, house (ac_in), out2 phases
victron: mono        # MultiPlus rows: P
acout1: mono         # AC out 1 side is single-phase
topo: serie

grid:
  values:
    - sensor.grid_l1
    - sensor.grid_l2
    - sensor.grid_l3
  total: sensor.grid_total

micro_in1: sensor.micro_in1_power

house:
  bus: ac_in
  values:
    - sensor.house_l1
    - sensor.house_l2
    - sensor.house_l3
  total: sensor.house_total

aux1:
  name: Essentials
  entity: sensor.critical_power

mppt:
  items:
    - sensor.mppt_t1
    - sensor.mppt_t2

battery:
  items:
    - entity: sensor.battery_power
      soc: sensor.battery_soc

inverter:
  values: [sensor.inverter_power]
  nominal: 5
```

![Three-phase grid, mono Victron, house on the grid](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/tri-victron-mono.png?v=3)

### 4. Full three-phase system with AC out 2 optional and DC auxiliary

Everything in three-phase: grid, Victron (`victron: tri`), AC out 1 (protected house + auxiliary 1); AC out 2 optional (water heater in the auxiliary 1 slot, auxiliary 2, PV inverter); 3 MPPT trackers; battery; and the DC auxiliary block (DC load). 1.8 kW export.

```yaml
type: custom:flow-card

system: tri
victron: tri
acout1: tri
topo: serie

grid:
  values:
    - sensor.grid_l1
    - sensor.grid_l2
    - sensor.grid_l3
  total: sensor.grid_total

micro_in1: sensor.micro_in1_power

house: sensor.house_power            # protected house (AC out 1)

aux1:
  entity: sensor.aux1_power
  bus: ac_out1

aux2:
  entity: sensor.aux2_power
  bus: ac_out2

out2:
  - name: Water heater
    entity: sensor.boiler_power       # auxiliary 1 slot of AC out 2

micro_out2: sensor.micro_out2_power

mppt:
  items:
    - sensor.mppt_t1
    - sensor.mppt_t2
    - sensor.mppt_t3

battery:
  items:
    - entity: sensor.battery_power
      soc: sensor.battery_soc

aux_dc:
  items:
    - name: Aux. DC
      entity: sensor.aux_dc_power

inverter:
  values:
    - sensor.v_l1
    - sensor.v_l2
    - sensor.v_l3
  nominal: 3
```

![Full three-phase system with AC out 2 and DC auxiliary](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/tri-complet.png?v=3)

### 5. Parallel topology (`topo: parallele`)

In parallel coupling (`//`), the grid directly feeds the non-protected loads (house, auxiliary 1, auxiliary 2 — under-Victron block), the MultiPlus is a branch on AC IN 1 and feeds AC OUT 1 (protected by the grid).

```yaml
type: custom:flow-card
title: My installation
show_header: true

system: mono
victron: mono
acout1: mono
topo: parallele

grid: sensor.grid_power
micro_in1: sensor.micro_in1_power

house:
  entity: sensor.house_power
  bus: ac_in                  # non-protected house, fed directly by the grid

aux1:
  entity: sensor.aux1_power
  bus: ac_in                  # non-protected auxiliary 1

aux2:
  entity: sensor.aux2_power
  bus: ac_in                  # non-protected auxiliary 2

out1:
  - name: Protected house
    entity: sensor.critical_power   # AC out 1, protected by the grid

mppt:
  items: [sensor.mppt_t1, sensor.mppt_t2]

battery:
  items:
    - entity: sensor.battery_power
      soc: sensor.battery_soc

inverter:
  values: [sensor.inverter_power]
  nominal: 3
```

![Parallel topology with non-protected direct-grid block](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/parallele.png?v=3)

### 6. Generator on dedicated AC in 2 (off-grid)

No grid: the generator (3 kW) feeds the dedicated AC in 2 input (top left), supplies the protected house and auxiliary 1 on AC out 1, and charges the battery through the MPPT and the Victron.

```yaml
type: custom:flow-card

generator:
  entity: sensor.generator_power
  input: ac_in2        # dedicated AC in 2 input (above AC in 1)

house: sensor.house_power

aux1:
  entity: sensor.aux1_power
  bus: ac_out1

mppt:
  items: [sensor.mppt_t1, sensor.mppt_t2]

battery:
  items:
    - entity: sensor.battery_power
      soc: sensor.battery_soc

inverter:
  values: [sensor.inverter_power]
  nominal: 5
```

![Generator on AC in 2](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/generateur-ac-in-2.png?v=3)

### 7. Generator in parallel with the grid (AC in 1)

Declare the generator without `input: ac_in2` (just the entity ID): it is placed on AC in 1 below the PV inverter and the grid, and the Victron source line shows `Source: grid (import) + generator`.

```yaml
type: custom:flow-card

grid: sensor.grid_power
generator: sensor.generator_power     # on AC in 1, below PV inverter and grid

house: sensor.house_power

aux1:
  entity: sensor.aux1_power
  bus: ac_out1

mppt:
  items: [sensor.mppt_t1, sensor.mppt_t2]

battery:
  items:
    - entity: sensor.battery_power
      soc: sensor.battery_soc

inverter:
  values: [sensor.inverter_power]
  nominal: 5
```

![Generator parallel with the grid on AC in 1](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/generateur-ac-in-1.png?v=3)

### 8. No battery, 3 MPPT trackers, off-grid

Remove `battery` and `grid`: only the MPPT block, the Victron and the AC out 1 loads remain.

```yaml
type: custom:flow-card

mppt:
  items:
    - sensor.mppt_t1
    - sensor.mppt_t2
    - sensor.mppt_t3

house: sensor.house_power

aux1:
  entity: sensor.aux1_power
  bus: ac_out1

inverter:
  values: [sensor.inverter_power]
  nominal: 5
```

![Off-grid without battery, 3 MPPT trackers](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/sans-batterie.png?v=3)

### 9. AC out 2 optional with loads and PV inverter

Water heater in the auxiliary 1 slot of AC out 2, pool pump in auxiliary 2 and a PV inverter producing on the same output.

```yaml
type: custom:flow-card

grid: sensor.grid_power
micro_in1: sensor.micro_in1_power

house: sensor.house_power

aux1:
  entity: sensor.aux1_power
  bus: ac_out1

aux2:
  name: Pool
  entity: sensor.pool_power
  bus: ac_out2

out2:
  - name: Water heater
    entity: sensor.boiler_power

micro_out2: sensor.micro_out2_power

mppt:
  items: [sensor.mppt_t1, sensor.mppt_t2]

battery:
  items:
    - entity: sensor.battery_power
      soc: sensor.battery_soc

inverter:
  values: [sensor.inverter_power]
  nominal: 5
```

![AC out 2 with loads and PV inverter](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/mono-out2.png?v=3)

### 10. Maximum DC blocks: 4 MPPT, 4 DC auxiliary inputs, 2 batteries

The three top blocks in their full configuration: 4 MPPT trackers, 2 batteries (up to 4) and 4 signed DC auxiliary inputs (same convention as the battery: `+` draws from the DC bus, `−` injects into it).

```yaml
type: custom:flow-card
title: My installation
show_header: true

grid: sensor.grid_power
house: sensor.house_power

aux1:
  entity: sensor.aux1_power
  bus: ac_out1

mppt:
  items:
    - sensor.mppt_t1
    - sensor.mppt_t2
    - sensor.mppt_t3
    - sensor.mppt_t4

battery:
  items:
    - name: B1
      entity: sensor.battery_1_power
      soc: sensor.battery_soc
    - name: B2
      entity: sensor.battery_2_power

aux_dc:
  items:
    - name: Charger
      entity: sensor.dc_charger_power
    - name: Alternator
      entity: sensor.alternator_power
    - name: DC-DC
      entity: sensor.dcdc_power
    - name: Aux. 4
      entity: sensor.aux_dc4_power

inverter:
  values: [sensor.inverter_power]
  nominal: 5
```

![4 MPPT, 4 DC auxiliary inputs, 2 batteries](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/mono-aux-dc.png?v=3)

### 11. Minimal mono configuration

See [Quick start](#quick-start) and the [first screenshot](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/mono-minimal.png?v=3) at the top of this README.

## How the flows are drawn

- **Nodes and injections** — each declared entity is a node on its bus. A source injects power into the bus (positive), a load draws power from it (negative). The Victron ports inject or draw the net power of their bus.
- **Cumulative bus segments** — the bus is split into segments between consecutive nodes; each segment carries the cumulative sum of the upstream injections. That is why the power between two nodes changes as loads or sources are passed: the segment between the grid and the house tap carries grid + PV inverter power, the one after the tap only carries what continues.
- **Direction** — a segment is drawn from its start to its end when the cumulative flow is positive (downwards on vertical buses, rightwards on the DC bus), and reversed otherwise. Entity taps carry only the entity's own power, directed according to its sign (source → bus, bus → load).
- **Continuous bends** — bus segments and element stubs are merged into a single rounded polyline at the bus extremities when the flow direction agrees (continuous bend), so particles turn corners without breaking.
- **Particles** — a single overlaid `<canvas>` animates the dots along every `.flow-route` path: 30 px spacing, 14 px fade at both ends, speed between 18 and 80 px/s in logarithmic scale with power. Below 5 W a link is drawn but not animated. Paths are pre-sampled once into a flat `Float32Array` and interpolated each frame, rendered at most at 30 fps, with CSS colors resolved from the active theme (and refreshed on theme change). Animation pauses automatically when the card is off-screen or the tab is hidden, and resumes when visible. Dot positions are stored by path and preserved across `hass` updates, so sensor refreshes do not restart or jump the animation. When only sensor values change, the card patches the existing text values and flow speeds in place (no SVG rebuild, no path resampling); a full rebuild only happens when the structure changes (flow direction, 5 W threshold, entity appearing or disappearing…).
- **Bus colors** — a bus keeps its own color (grid for AC in 1, house for AC out 1/2, battery for DC, generator for AC in 2); only the branch to an entity uses the entity color.
- **Under-Victron tap** — loads on `bus: ac_in` (the house / auxiliary on AC in in series, the non-protected direct link `//` in parallel) are tapped straight from the AC IN 1 bus under the Victron block.

## Sizing in the dashboard

- The SVG uses a fixed `viewBox="0 0 760 H"` and `width: 100%`: in a standard Home Assistant column (~492–500 px on masonry) the diagram scales to ~0.62; in a full-width section it is drawn close to 1:1.
- Layout is tuned for a Home Assistant column: compact three-phase boxes (132 units) and fixed slots; the card height is the last visible slot plus 26 units (≈ 440 px for the minimal configuration, ≈ 530 px for the Esvres-like and tri-complet configurations, ≈ 610 px for the parallel example with the full non-protected block).
- `getCardSize()` returns `8`; in **Sections** views the card requests 12 columns (`min_columns: 6`).
- Card labels and numbers use French formatting (`1,4 kW`, `−600 W`).

## Limitations

- One inverter only (no multiple paralleled MultiPlus/Quattro units).
- The visual editor covers all common options; CSS colour variables and advanced `total` options (`invert` / `reverse` on `mppt.total` / `battery.total` / `aux_dc.total`) stay YAML-only.
- Instantaneous power only: no kWh counters, history or cost.
- The card does not compute or balance power: it displays the sensors you declare. The only derived values are the phase split of a single sensor on a three-phase zone, a missing `total` (sum of phases) and the sum of rows (`inverter.values`, multiple batteries).
- Fixed master slots: the layout is designed for up to 4 MPPT trackers, 4 batteries, 4 DC auxiliary inputs, 1 source per AC IN slot and 2 auxiliaries per AC zone; extra `out1` / `out2` items overflow below the master.
- UI labels are currently in French (see the [UI labels](#colors-theming-and-ui-labels) table for the English translation).
- Parallel topology (`topo: parallele`) is a schematic: AC OUT 1 is protected by the grid, the non-protected loads are drawn under the Victron with the direct `//` link to the grid bus.

## Development and tests

The card is a single ES module with no build step and no dependencies.

```bash
cd haiku-power-flow-card
python3 -m http.server 8000
```

Then open:

- <http://localhost:8000/tests/integration-test.html> — Home Assistant integration test page: a fake `hass` object feeds `flow-card` and the assertions check the rendered Shadow DOM / SVG (fixed master layout, masking without shifting, slot order AC OUT 2 above AC OUT 1 and AC IN 2 above AC IN 1, DC auxiliary, multiple batteries, legacy `ev` / `out1` / `out2`, parallel link, unavailable entity, `hass` updates…).
- <http://localhost:8000/tests/integration-test.html#editor> — visual editor tests (also available through the **Éditeur visuel** button): section rendering and auto-collapse, block on/off switches, single / three-phase sensor specs, inverter, DC lists (4 max), unknown keys preservation, `config-changed` events and config echo.
- <http://localhost:8000/docs/gallery.html> — the gallery: every example of this README rendered live by the real card. Add `?shot=<example-id>` to display a single card at 780 px for screenshots (the PNG files in `docs/readme/` are generated this way).

## Files

```
haiku-power-flow-card/
├── flowcard.js            # the card — single file, no dependency (distributed file)
├── hacs.json              # HACS manifest (Dashboard plugin)
├── README.md              # English documentation
├── README.fr.md           # French documentation
├── config.example.yaml    # fully commented configuration example
├── docs/
│   ├── gallery.html       # all examples rendered with simulated hass
│   ├── design/
│   │   ├── layout-master.txt           # series master diagram (all slots, fixed positions)
│   │   └── layout-master-parallele.txt # parallel master diagram
│   └── readme/            # screenshots and animated demo used in the READMEs
└── tests/
    └── integration-test.html  # Home Assistant integration test page (card + visual editor)
```

## Credits

- Inspired by [power-flow-card-plus](https://github.com/flixlix/power-flow-card-plus) for the card ergonomics and documentation layout.
- Victron MultiPlus / MPPT naming and sign conventions follow the Victron Modbus TCP and VRM documentation.
