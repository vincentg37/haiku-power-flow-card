# haiku-power-flow-card

**English** | [Français](https://github.com/vincentg37/haiku-power-flow-card/blob/main/README.fr.md)

A lightweight, dependency-free Home Assistant Lovelace card that renders an **animated energy flow diagram** for Victron MultiPlus / Quattro installations: sources, DC bus, inverter, AC in / AC out buses and loads.

![haiku-power-flow-card — animated energy flow demo](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/all-options.gif?v=3)

*Animated rendering (GIF, latest version): all blocks and options enabled — three-phase system and Victron (L1/L2/L3 + Total) with DC / AC measurements, generator on AC IN 2, PV inverters on AC IN 1 / AC OUT 1 / AC OUT 2, house on AC IN, out1/out2 loads, 4 MPPT trackers, 2 batteries and 4 DC auxiliary inputs. Particle direction follows the sign of each sensor, speed scales with power; the animation is smooth and is not restarted by sensor updates. See [Full example — all options](#full-example--all-options) for the YAML configuration.*

- **One file, zero dependency, no build**: `flowcard.js` is a plain ES module (~103 KB).
- **Adaptive layout**: the MultiPlus is the central hub; the top DC blocks are centered on its axis, sources and loads are distributed around it, and the card is cropped at the bottom after the last visible element — no useless blank space and no overlaps.
- **Smooth animated flows**: particles follow each cable in the real direction of power, speed scales with power, and the animation is not restarted by sensor updates.
- **Cumulative bus segments**: a source feeds the bus, a load draws from it; each segment of the bus shows the actual power flowing through it.
- **Central Inverter block**: mono or three-phase with configurable row labels (`inverter.row_labels`, default `P` or `L1/L2/L3`), detail rows + measurements + source inside the tile and **Total at the bottom**, customizable title, nominal kVA, series / parallel topology and optional DC / AC measurements (voltage, current, power, frequency).
- **Full DC zone**: MPPT block (up to 4 trackers), battery block (up to 4 batteries), DC auxiliary block (up to 4 signed DC inputs), each with a **Total** row as soon as it contains several rows.
- **Flexible AC zones**: AC IN 2 above AC IN 1 on the left (generator on AC in 2, then PV inverter, grid and generator on AC in 1); AC OUT 1 / AC OUT 2 on the right as two strictly identical outputs (custom display names via `out1_name` / `out2_name`, only top/bottom placement differs via `acout_bottom`); house / auxiliary 1 / auxiliary 2 / PV inverter slots per zone.
- **Parallel topology (`//`)**: the grid directly feeds the grid-side loads (house / auxiliary 1 / auxiliary 2 block under the Victron), the central inverter is a branch on AC IN 1 and feeds AC OUT 1 / AC OUT 2.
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

Minimal configuration: grid on AC in 1, house on AC OUT 1, two MPPT trackers, a battery and the central inverter:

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

![Visual card editor — General section and live preview](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/editor-general.png)

*The visual editor (left) updates the card preview (right) live.*

- **General** — card language (English by default / French), title, header, AC IN/OUT label and AC bus net value visibility, phase modes (`system`, `victron`, `acout1`, `acout2`), bottom AC OUT placement (`acout_bottom`) and `kw_threshold` (presets 1 / 100 / 1000 / 10000 W or custom value). Switching Mono/Tri keeps the values already entered (single entity ↔ L1/L2/L3).
- **Grid & AC IN** — grid, generator (AC IN 1 or dedicated AC IN 2) and PV inverter on AC IN 1.
- **House** — house (values, total, optional voltage / current / power / frequency measurements) and connection `AC OUT 1`, `AC OUT 2` or `AC IN`. The house tile always stays under the inverter; its connection selects the feeding bus.
- **AC OUT 1** — display name (`out1_name`), PV inverter on AC OUT 1 and the `out1` load list.
- **AC OUT 2** — display name (`out2_name`), PV inverter on AC OUT 2 and the `out2` load list. Strictly the same configuration as AC OUT 1; only top/bottom placement changes (`acout_bottom`).
- **Auxiliary loads** — free auxiliary 1 / 2 loads (name, bus AC OUT 1 / AC OUT 2 / AC IN) and Under House placement.
- **DC energy** — MPPT, battery and DC auxiliary blocks: optional `total` entity, up to 4 rows each (name, entity, SOC for batteries, `invert`, `reverse`), add / remove rows.
- **Central Inverter** — customizable displayed title (`inverter.title`, default "Central Inverter"), displayed values (1 entity or 3 phases), row labels (`inverter.row_labels`), total, nominal kVA, `phases` override and the optional DC / AC out / AC in measurements.
- **Advanced** — legacy `ev` key.

| Loads and auxiliary buses (`bus`, three-phase values) | DC blocks (MPPT, batteries, DC auxiliary) |
|---|---|
| ![Loads and auxiliary buses](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/editor-loads.png) | ![DC energy section](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/editor-dc.png) |

Every load row in the AC OUT 1 / AC OUT 2 sections also has a **Connection (bus) → AC OUT 1 / AC OUT 2** choice: switching output moves the load (name, entity, measurements and Under House placement preserved) to the other section without recreating it. House connection accepts AC OUT 1, AC OUT 2 or AC IN.

Each optional block has an on/off switch: switching it off removes its key from the configuration. Power fields accept either one entity or three phase entities + optional total, with `invert` / `phases` options. All sections start collapsed when the editor opens, unknown keys are preserved, and every change updates the card preview live (the YAML editor remains available through **Show code editor** in the dialog). Options not exposed by the editor (CSS colour variables, `invert` / `reverse` on a DC block `total`) can still be edited in YAML.

## Master layout

The card uses a fixed **760-unit wide canvas** with the central inverter as the hub: DC blocks on top, AC IN sources on the left, AC OUT loads on the right, and AC IN loads under the inverter. Placement adapts to the options so the diagram stays compact and balanced without overlaps:

- **Top DC row** — only the configured blocks are drawn and they are centered on the MultiPlus axis: one block centered, two centered side by side, three spaced evenly.
- **AC IN 1 (left)** — sources are centered on the MultiPlus axis (clamped below the top DC bus and below AC IN 2 when a generator is present) and stacked without gaps.
- **AC OUT 1 / AC OUT 2 outputs (right)** — both outputs are identical (same configuration, no protected/unprotected notion); only placement changes. By default AC OUT 2 is on top and AC OUT 1 at the bottom; option `acout_bottom: out2` (editor: **General → Bottom AC OUT**) puts AC OUT 1 on top and AC OUT 2 at the bottom. The bottom output uses the inner bus (x=520), the top output the outer bus (x=562). The bus label shows `out1_name` / `out2_name` (default `AC OUT 1` / `AC OUT 2`). House and `under: true` loads connect to the output selected in their configuration (`house.bus` / load `bus`); set `acout_bottom` to the output feeding them for a crossing-free layout (otherwise crossing branches use small hop arcs).
- **Under the inverter** — the house always stays in this zone, below the central inverter, whatever its connection (`AC OUT 1`, `AC OUT 2` or `AC IN`); only its feeding bus changes. With `metrics`, it spans the full MultiPlus width (232 units) and pushes the following auxiliaries down: single-phase detail row + divider + **Total at the bottom**, or per-phase `L1/L2/L3` detail rows + divider + **Total at the bottom**. Loads on `bus: ac_in` stack tightly beneath it. A single load on the bottom output is centered on the port for a straight horizontal flow without a bend.
- **Central Inverter** — fixed 224-unit block: title/subtitle, phase rows (`P` or `L1/L2/L3`, labels configurable via `inverter.row_labels`), optional DC / AC out / AC in measurements and the source line inside the tile, divider and **Total at the bottom**.
- **Bottom crop** — the canvas height is the bottom of the last visible element plus margin.
- **Series vs parallel** — same zones. In parallel (`topo: parallele`), the under-inverter loads form the **direct-grid block** with the `direct link //` label (the series `house / auxiliary on AC in` label is not drawn).
- **Overflow** — legacy `out1` / `out2` lists and extra entities beyond the available slots are appended below the right column (or under the Victron for AC-in loads).

Box heights: 132 units for a three-phase box (`L1/L2/L3 + Total`), 70 units for a single-phase box; a wide under-inverter tile with measurements is 132 units high for per-phase rows, 98 units for a single-phase detail row + Total (and 70 + 2 compact measurement lines = 112 units for narrow mono tiles). The central inverter block is 224 units high with the upper ports (AC IN 2 / AC OUT 2) at y = 240 and the lower ports (AC IN 1 / AC OUT 1) at y = 338.

See the [full example — all options](#full-example--all-options) for every block at once.

## Full example — all options

This reference card enables every block and option at once: three-phase system and central inverter, generator on AC IN 2, PV inverters on AC IN 1 / AC OUT 1 / AC OUT 2, house on AC IN, Essentials on AC OUT 1, Pool on AC OUT 2, the `out1` / `out2` load lists, 4 MPPT trackers, 2 batteries, 4 DC auxiliary inputs and the inverter's DC / AC measurements. It is also live in the [examples gallery](https://github.com/vincentg37/haiku-power-flow-card/blob/main/docs/gallery.html#all-options).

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
acout2: tri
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
| `lang` | `en` \| `fr` | `en` | UI language (card + editor) and number formatting: **English by default**, French with `lang: fr` (`language` alias accepted). |
| `show_bus_labels` | boolean | `true` | Show `AC IN 1/2` labels and the AC OUT output names (`out1_name` / `out2_name`, default `AC OUT 1` / `AC OUT 2`) on the card. `false` hides them. |
| `show_net_values` | boolean | `true` | Show the arrowed AC bus net values (`→ 1.2 kW` / `← …`). `false` hides them. |
| `system` | `mono` \| `tri` | `mono` | Phase mode of the AC system (see [Phases](#phases-mono--tri)): `grid`, `generator`, `micro_in1`, `house`, `aux1`/`aux2` on `bus: ac_in`. |
| `victron` | `mono` \| `tri` | `mono` | Central inverter rows: `P` (mono) or `L1`, `L2`, `L3` (tri), labels customizable via `inverter.row_labels`. |
| `acout1` | `mono` \| `tri` | `mono` | Phase mode of the AC OUT 1 side: `aux1`/`aux2` on AC OUT 1, `micro_out1`, `out1` loads (the house follows `system`). |
| `acout2` | `mono` \| `tri` | follows `system` | Phase mode of the AC OUT 2 side: `aux1`/`aux2` on AC OUT 2, `micro_out2`, `out2` loads. |
| `acout_bottom` | `out1` \| `out2` | `out1` | Which AC OUT output is drawn at the bottom (inner bus feeding the under-House zone). Choose the output that feeds House / under-House loads for a crossing-free layout. |
| `out1_name` | string | `AC OUT 1` | Custom display name of AC OUT 1 on the card (editor: output display name). |
| `out2_name` | string | `AC OUT 2` | Custom display name of AC OUT 2 on the card. |
| `topo` | `serie` \| `parallele` | `serie` | **YAML only (legacy, removed from the editor)**. `parallele` only changes labels (*direct link // · unprotected*); placement and flows are identical. |
| `kw_threshold` | number (W) | `1000` | Power (in W) from which values are displayed in kW. Free choice: `1` → everything in kW (`800 W` = `0,8 kW`, `1 W` = `0,001 kW`), `100` → kW from 100 W, `10000` → kW from 10 kW (`1,4 kW` stays `1400 W`). Decimals adapt automatically to the threshold (max 6). |
| `grid` | [power spec](#power-sensor-specification) | — | Grid meter, on AC in 1. `+` import, `−` export. |
| `generator` | [power spec](#power-sensor-specification) + `input` | — | Generator. On AC in 1 by default, or on AC in 2 with `input: ac_in2`. `+` production. |
| `micro_in1` | [power spec](#power-sensor-specification) | — | AC-coupled PV (PV inverter, displayed as *Onduleur*) on AC in 1. `+` production. |
| `micro_out1` | [power spec](#power-sensor-specification) | — | AC-coupled PV (PV inverter) on AC out 1. `+` production. |
| `micro_out2` | [power spec](#power-sensor-specification) | — | AC-coupled PV (PV inverter) on AC out 2. `+` production. |
| `house` | [power spec](#power-sensor-specification) + `bus` + `metrics` | — | **House** load. Without `bus` → AC OUT 1; `bus: ac_out2` → AC OUT 2; `bus: ac_in` → grid bus. In every case the tile stays under the inverter (MultiPlus width when `metrics` is set, optional `voltage`, `current`, `power`, `frequency`). `+` consumption. |
| `aux1` | [power spec](#power-sensor-specification) + `bus` + `metrics` | — | **Auxiliary 1**. `bus`: `ac_out1` (default), `ac_out2` or `ac_in`. Accepts a custom `name` and optional `metrics`. |
| `aux2` | [power spec](#power-sensor-specification) + `bus` + `metrics` | — | **Auxiliary 2**, same options as `aux1`. |
| `out1` | list | `[]` | Loads on AC OUT 1 (fill the free auxiliary slots then overflow); each item accepts `name`, `metrics`, `under: true`, etc. |
| `out2` | list | `[]` | Loads on AC OUT 2, same options as `out1`. |
| `mppt` | object `{ items, total? }` | — | DC MPPT trackers: `items` list (4 max) of `{ name?, entity, invert? }` or entity IDs (`name` default `T1`…`T4`); optional `total` entity overrides the sum for the Total row and DC balance. |
| `battery` | object `{ items, total? }` | — | Batteries: `items` list (4 max) of `{ name?, entity, soc?, invert?, reverse? }`; optional `total` entity overrides the sum. Default flow: `+` charging, `−` discharging. |
| `aux_dc` | object `{ items, total? }` | — | DC auxiliary inputs: `items` list (4 max) of `{ name?, entity, invert?, reverse? }` or entity IDs; optional `total` entity overrides the sum. Same sign logic as battery: `+` draws from the DC bus (load / charging), `−` injects into it; `reverse: true` flips the flow only. |
| `inverter` | object | `{}` | Central inverter block: `title` (default "Central Inverter"), `values`, `row_labels` (default `["P"]` mono / `["L1","L2","L3"]` tri), `total`, `nominal`, `dc` / `ac` / `ac_in` measurements. |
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
| Zone default | `system` | `mono` (default) \| `tri` | grid, generator, PV inverter on AC in 1 (`micro_in1`), house, auxiliaries with `bus: ac_in` |
| Zone default | `acout1` | `mono` (default) \| `tri` | auxiliaries on AC OUT 1, PV inverter on AC OUT 1 (`micro_out1`), `out1` loads |
| Zone default | `acout2` | follows `system` \| `tri` / `mono` | auxiliaries on AC OUT 2, PV inverter on AC OUT 2 (`micro_out2`), `out2` loads |
| Inverter block | `victron` | `mono` (default) \| `tri` | Central inverter rows: default `P` or `L1/L2/L3` (customizable with `inverter.row_labels`; in `tri`, a single entity is split evenly across the three rows) |
| Inverter override | `inverter.phases` | `true` \| `false` | Overrides `victron` |
| Per entity | `phases` | `true` \| `false` | Any power spec (`grid`, `generator`, `micro_in1`, `micro_out1`, `micro_out2`, `house`, `aux1`, `aux2`, `out1`/`out2` items, `ev`) |

Without a per-entity override:

- **`values: [l1, l2, l3]`** → `L1/L2/L3 + Total` in a three-phase zone (`tri`), summed into a single value in a `mono` zone.
- **single entity** (string or `{ entity: … }`) → always a **single value** (never split artificially), even in a `tri` zone. Use `phases: true` if you really want an even L1/L2/L3 split of one total sensor.

```yaml
system: tri          # AC zones in three-phase by default
acout1: mono         # AC OUT 1 side single-phase
acout2: tri          # AC OUT 2 side three-phase
victron: mono        # Central inverter block: one row (default label P, customizable)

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

- `house` without `bus` → house connected to AC OUT 1; the tile stays under the inverter, the flow comes from AC OUT 1.
- `house` with `bus: ac_out2` → house connected to AC OUT 2 (same tile, flow from AC OUT 2).
- `house` with `bus: ac_in` → house in the under-Victron zone, tapped straight from the AC IN 1 bus (in parallel topology this is the direct-grid `//` block).
- `aux1` / `aux2` → **auxiliary 1** / **auxiliary 2** with `bus`:
  - `ac_out1` (default): AC OUT 1 right column;
  - `ac_out2`: AC OUT 2 right column;
  - `ac_in`: under the inverter (with the house).
- A custom `name` replaces the displayed label (`Workshop`, `Pool`, `Essentials`…).

```yaml
house:
  entity: sensor.house_power
  bus: ac_in              # house directly on the grid bus
  # Optional electrical measurements (house tile widened to the MultiPlus width)
  # Single entity (global mode) or 3 entities [L1, L2, L3] (per-phase mode).
  metrics:
    voltage: sensor.house_voltage
    current: sensor.house_current
    power: sensor.house_power
    frequency: sensor.house_frequency

aux1:
  name: Essentials
  entity: sensor.critical_power   # AC out 1 (default)

aux2:
  name: Pool
  entity: sensor.pool_power
  bus: ac_out2            # AC OUT 2
```

**Optional house measurements** — whatever its connection (`AC OUT 1`, `AC OUT 2` or `AC IN`), a house with `metrics` widens to the central inverter width (232 units) and displays `voltage`, `current`, `power`, `frequency` (all optional; only provided fields are shown; power uses `W`/`kW`, voltage 0 decimals, current and frequency 1 decimal). Two modes, both with the **detail inside the tile and Total at the bottom**:

- **Global** (single entity per field, e.g. `voltage: sensor.house_voltage`) → one detail line `AC  230V · 3,7A · 850W · 50,0Hz`, divider, then **Total** at the bottom.
- **Per phase** (array of 3 entities `[L1, L2, L3]` per field; at least one field as an array) → each phase row shows its own values: `L1  230V · 2,7A · 620W · 50,0Hz`, `L2 …`, `L3 …`. A scalar field is applied to every phase (useful for a shared voltage or frequency). If `metrics.power` is not an array, each phase keeps its `house.values` power.

```yaml
house:
  bus: ac_in
  values: [sensor.house_l1, sensor.house_l2, sensor.house_l3]
  total: sensor.house_total
  metrics:
    voltage: [sensor.house_l1_voltage, sensor.house_l2_voltage, sensor.house_l3_voltage]
    current: [sensor.house_l1_current, sensor.house_l2_current, sensor.house_l3_current]
    power: [sensor.house_l1, sensor.house_l2, sensor.house_l3]
    frequency: [sensor.house_l1_frequency, sensor.house_l2_frequency, sensor.house_l3_frequency]
```

**Load under House (`under: true`)** — a load on AC OUT 1 or AC OUT 2 (`aux1`/`aux2` with `bus: ac_out1` or `bus: ac_out2`, or an `out1` / `out2` item) can be placed under House using the same House layout (central inverter width 232 with measurements: single-phase detail row + Total at the bottom → 232×98; per-phase L1/L2/L3 rows + per-phase measurements + Total at the bottom) while staying connected to its output bus. Set `acout_bottom` to the output feeding the house / essential loads for a crossing-free diagram. Available in the editor: **Placement → Under House (House format)** in each AC OUT section; the load's **Connection (bus) → AC OUT 1 / AC OUT 2** selector moves it between outputs while keeping all settings.

```yaml
out1:
  - name: Essentials
    under: true
    values: [sensor.critical_l1, sensor.critical_l2, sensor.critical_l3]
    total: sensor.critical_power
    metrics:
      voltage: sensor.essentials_voltage
      current: [sensor.critical_l1_current, sensor.critical_l2_current, sensor.critical_l3_current]
      power: [sensor.critical_l1, sensor.critical_l2, sensor.critical_l3]
      frequency: sensor.essentials_frequency
```

**Measurements on other tiles (essential loads, auxiliaries, `out1` / `out2`)** — `metrics` is accepted on any entity specification (house on AC OUT, `aux1`, `aux2`, items in the `out1` / `out2` lists, etc.). Outside the under-Victron zone, the tile keeps its standard width (142 units) and measurements use a compact layout:

- **three-phase** tile: power on the phase row, then a second line `voltage · current · frequency` (e.g. `L1 150 W` then `230V · 0,7A · 50,0Hz`);
- **single-phase** tile: two compact lines `voltage · current` then `power · frequency` (e.g. `230V · 0,7A` then `150 W · 50,0Hz`).

```yaml
aux1:                       # or an out1 / out2 list item
  name: Essentials
  bus: ac_out1
  phases: true              # force L1/L2/L3 display even when acout1: mono
  values: [sensor.critical_l1, sensor.critical_l2, sensor.critical_l3]
  total: sensor.critical_power
  metrics:
    voltage: sensor.essentials_voltage
    current: [sensor.critical_l1_current, sensor.critical_l2_current, sensor.critical_l3_current]
    power: [sensor.critical_l1, sensor.critical_l2, sensor.critical_l3]
    frequency: sensor.essentials_frequency
```

### AC out lists (`out1` / `out2`)

Load lists: `out1` items fill the free slots of AC OUT 1 (auxiliary 1, auxiliary 2, PV inverter) in order, then stack directly below the last tile; `out2` items do the same for AC OUT 2:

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

AC OUT 1 loads follow `acout1`; AC OUT 2 loads follow `acout2` (which defaults to `system`); the PV inverter slots use `micro_out1` / `micro_out2`.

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

Configures the **Onduleur** block (fixed height, ports at fixed y):

```yaml
inverter:
  title: MultiPlus                    # optional, default "Central Inverter" (e.g. MultiPlus, Victron…)
  row_labels: [AC out]                # optional row labels (default [P] mono, [L1, L2, L3] tri)
  values: [sensor.vebus_home_power]   # 1 entity, or 3 entities for a tri Victron
  total: sensor.vebus_total           # optional, defaults to the sum of rows
  nominal: 5                          # optional, kVA per unit
```

- `title` overrides the title shown in the block (default "Central Inverter" in English, "Onduleur central" in French); long titles are truncated to 22 characters with `…` and the font size adapts.
- `victron: mono` → one row (default label `P`, customizable with `row_labels`); `victron: tri` → three rows (default labels `L1/L2/L3`, customizable with `row_labels`).
- `nominal` is displayed as `1×5 kVA` (mono) or `3×3 kVA` (tri).
- The bottom line shows the source: `Source: grid (import)`, `grid (export)`, `generator`, `grid (import) + generator`, or `battery` when no grid/generator is declared.

**Optional DC / AC measurements** — `dc`, `ac` and `ac_in` add compact detail lines inside the central inverter block, above the source line, divider and **Total row at the bottom**:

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

**UI labels & localization**: built-in labels are in **English by default**; set `lang: fr` to get French labels and number formatting (the editor follows the card language). Custom values (`name`, `out1_name`, `out2_name`, `inverter.title`, `inverter.row_labels`) are displayed as provided.

The `house` entity is always displayed as **House** / **Maison**, whatever its connection (AC OUT 1, AC OUT 2 or AC IN).

## Examples

All screenshots below are the real rendering of `flowcard.js`, with simulated sensor states. The same scenarios can be browsed live in [`docs/gallery.html`](https://github.com/vincentg37/haiku-power-flow-card/blob/main/docs/gallery.html) (the scenarios added for the symmetric AC OUT 1 / AC OUT 2 layout and complex cases are listed at the end of the gallery). The same scenarios can be browsed live in [`docs/gallery.html`](https://github.com/vincentg37/haiku-power-flow-card/blob/main/docs/gallery.html).

### 1. PV inverter on AC in, house directly on the grid

The typical Victron layout with AC-coupled PV: PV inverter on AC IN 1, house on the grid (`bus: ac_in`), Essentials load on AC OUT 1.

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

Same configuration as example 1. At night the PV inverter is at 0 W; the battery (1.4 kW) supplies Essentials (300 W) and the house (1.6 kW through AC in), the grid adds 500 W.

```yaml
# same config as example 1 — values at night
# battery −1400 W (discharge), grid +500 W (import), micro_in1 0 W, mppt 0 W
```

![Evening battery discharge](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/mono-soir-batterie.png?v=3)

### 3. Three-phase grid with a single-phase Victron

A three-phase grid meter and a three-phase house, a single-phase central inverter, a PV inverter on AC IN, the house on the grid, Essentials on AC OUT 1, two MPPT trackers and a battery.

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

### 4. Full three-phase system with AC OUT 2 and DC auxiliary

Everything in three-phase: grid, central inverter (`victron: tri`), AC OUT 1 (house + auxiliary 1); AC OUT 2 (water heater in the auxiliary 1 slot, auxiliary 2, PV inverter); 3 MPPT trackers; battery; and the DC auxiliary block (DC load). 1.8 kW export.

```yaml
type: custom:flow-card

system: tri
victron: tri
acout1: tri
acout2: tri
topo: serie

grid:
  values:
    - sensor.grid_l1
    - sensor.grid_l2
    - sensor.grid_l3
  total: sensor.grid_total

micro_in1: sensor.micro_in1_power

house: sensor.house_power            # house on AC OUT 1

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

In parallel coupling (`//`), the grid directly feeds the grid-side loads (house, auxiliary 1, auxiliary 2 — under-inverter block), the central inverter is a branch on AC IN 1 and feeds AC OUT 1 / AC OUT 2.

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
  bus: ac_in                  # house fed directly by the grid

aux1:
  entity: sensor.aux1_power
  bus: ac_in                  # auxiliary 1 on AC IN

aux2:
  entity: sensor.aux2_power
  bus: ac_in                  # auxiliary 2 on AC IN

out1:
  - name: Essentials
    entity: sensor.critical_power   # AC OUT 1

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

![Parallel topology with direct-grid block](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/parallele.png?v=3)

### 6. Generator on dedicated AC in 2 (off-grid)

No grid: the generator (3 kW) feeds the dedicated AC IN 2 input (top left), supplies the house and auxiliary 1 on AC OUT 1, and charges the battery through the MPPT and the central inverter.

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

### 9. AC OUT 2 with loads and PV inverter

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
- **Under-Victron tap** — loads on `bus: ac_in` (only the direct link `//` label in parallel; no label in series) are tapped straight from the AC IN 1 bus under the Victron block.

## Sizing in the dashboard

- The SVG uses a fixed `viewBox="0 0 760 H"` and `width: 100%`: in a standard Home Assistant column (~492–500 px on masonry) the diagram scales to ~0.62; in a full-width section it is drawn close to 1:1.
- Layout is tuned for a Home Assistant column: compact three-phase boxes (132 units) and fixed slots; the card height is the last visible slot plus 26 units (≈ 440 px for the minimal configuration, ≈ 530 px for the Esvres-like and tri-complet configurations, ≈ 610 px for the parallel example with the full grid-side block).
- `getCardSize()` returns `8`; in **Sections** views the card requests 12 columns (`min_columns: 6`).
- Card labels and numbers use French formatting (`1,4 kW`, `−600 W`).

## Limitations

- One inverter only (no multiple paralleled MultiPlus/Quattro units).
- The visual editor covers all common options; CSS colour variables and advanced `total` options (`invert` / `reverse` on `mppt.total` / `battery.total` / `aux_dc.total`) stay YAML-only.
- Instantaneous power only: no kWh counters, history or cost.
- The card does not compute or balance power: it displays the sensors you declare. The only derived values are the phase split of a single sensor on a three-phase zone, a missing `total` (sum of phases) and the sum of rows (`inverter.values`, multiple batteries).
- Fixed master slots: the layout is designed for up to 4 MPPT trackers, 4 batteries, 4 DC auxiliary inputs, 1 source per AC IN slot and 2 auxiliaries per AC zone; extra `out1` / `out2` items overflow below the master.
- UI labels are currently in French (see the [UI labels](#colors-theming-and-ui-labels) table for the English translation).
- Parallel topology (`topo: parallele`) is a schematic: the grid-side loads are drawn under the inverter with the direct `//` link to the grid bus.

## Development and tests

The card is a single ES module with no build step and no dependencies.

```bash
cd haiku-power-flow-card
python3 -m http.server 8000
```

Then open:

- <http://localhost:8000/tests/integration-test.html> — Home Assistant integration test page: a fake `hass` object feeds `flow-card` and the assertions check the rendered Shadow DOM / SVG (fixed master layout, masking without shifting, slot order AC OUT 2 above AC OUT 1 and AC IN 2 above AC IN 1, DC auxiliary, multiple batteries, legacy `ev` / `out1` / `out2`, parallel link, unavailable entity, `hass` updates…).
- <http://localhost:8000/tests/integration-test.html#editor> — visual editor tests (also available through the **Éditeur visuel** button): section rendering and all sections collapsed by default on open, block on/off switches, single / three-phase sensor specs, inverter, DC lists (4 max), unknown keys preservation, `config-changed` events and config echo.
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
