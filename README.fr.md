# haiku-power-flow-card

[English](https://github.com/vincentg37/haiku-power-flow-card/blob/main/README.md) | **Français**

Carte Lovelace Home Assistant légère et sans dépendance qui affiche un **diagramme animé des flux d'énergie** d'une installation Victron MultiPlus / Quattro : sources, bus DC, onduleur, bus AC in / AC out et consommateurs.

![haiku-power-flow-card — démo animée des flux d'énergie](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/all-options.gif?v=3)

*Rendu animé (GIF, dernière version) : tous les blocs et options activés — système et Victron triphasés (L1/L2/L3 + Total) avec mesures DC / AC, générateur sur AC IN 2, onduleurs PV sur AC IN 1 / AC OUT 1 / AC OUT 2, maison sur AC IN, charges out1/out2, 4 trackers MPPT, 2 batteries et 4 entrées Auxiliaire DC. Le sens des particules suit le signe de chaque capteur, la vitesse dépend de la puissance ; l'animation est fluide et n'est pas redémarrée par les mises à jour des capteurs. Voir l'[exemple complet — toutes les options](#exemple-complet--toutes-les-options) pour la configuration YAML.*

- **Un seul fichier, zéro dépendance, pas de build** : `flowcard.js` est un simple module ES (~103 Ko).
- **Disposition adaptative** : le MultiPlus est le pivot central ; les blocs DC du haut sont centrés sur son axe, sources et charges sont réparties autour, et la carte est coupée en bas après le dernier élément visible — pas de blanc inutile ni de chevauchement.
- **Flux animés fluides** : les particules suivent chaque liaison dans le sens réel de la puissance, leur vitesse dépend de la puissance, et l'animation ne redémarre pas à chaque mise à jour de capteur.
- **Segments de bus cumulés** : une source alimente le bus, une charge en prélève ; chaque tronçon du bus montre la puissance qui y circule réellement.
- **Bloc Onduleur central** : mono ou triphasé avec libellés de lignes configurables (`inverter.row_labels`, défaut `P` ou `L1/L2/L3`), lignes de détail + mesures + source dans la tuile et **Total en bas**, titre personnalisable, kVA nominal, topologie série / parallèle et mesures DC / AC optionnelles (tension, courant, puissance, fréquence).
- **Zone DC complète** : bloc MPPT (4 trackers max), bloc Batterie (4 batteries max), bloc Auxiliaire DC (4 entrées DC signées max), chacun avec une ligne **Total** dès qu'il contient plusieurs lignes.
- **Zones AC flexibles** : AC IN 2 au-dessus d'AC IN 1 à gauche (groupe sur AC in 2, puis l'onduleur PV, le réseau et le groupe sur AC in 1) ; AC OUT 1 / AC OUT 2 à droite comme deux sorties strictement identiques (noms personnalisables via `out1_name` / `out2_name`, seul le placement haut/bas diffère via `acout_bottom`) ; slots Maison / Auxiliaire 1 / Auxiliaire 2 / onduleur PV par zone.
- **Topologie parallèle (`//`)** : le grid alimente directement les charges côté réseau (bloc Maison / Auxiliaire 1 / Auxiliaire 2 sous l'onduleur), l'onduleur central est une branche sur AC IN 1 et alimente AC OUT 1 / AC OUT 2.
- **Éditeur visuel intégré** : l’éditeur de carte Lovelace propose une interface graphique (sections repliables, sélecteurs d’entités, interrupteurs, listes) pour toutes les options — le YAML reste accessible via « Afficher l’éditeur de code ».
- **Tient dans une colonne du tableau de bord** : le canevas SVG fait 760 unités de large et s'adapte à la largeur de la carte.

## Sommaire

- [Installation](#installation)
- [Démarrage rapide](#démarrage-rapide)
- [Éditeur visuel](#éditeur-visuel)
- [Diagramme maître](#diagramme-maître)
- [Exemple complet — toutes les options](#exemple-complet--toutes-les-options)
- [Options](#options)
  - [Clés de premier niveau](#clés-de-premier-niveau)
  - [Spécification d'un capteur de puissance](#spécification-dun-capteur-de-puissance)
  - [Phases (mono / tri)](#phases-mono--tri)
  - [Conventions de signe](#conventions-de-signe)
  - [Maison, Auxiliaire 1 / 2 (`aux1`, `aux2`)](#maison-auxiliaire-1--2-aux1-aux2)
  - [Listes AC out (`out1` / `out2`)](#listes-ac-out-out1--out2)
  - [MPPT, batterie, Auxiliaire DC (`mppt`, `battery`, `aux_dc`)](#mppt-batterie-auxiliaire-dc-mppt-battery-aux_dc)
  - [Onduleur (`inverter`)](#onduleur-inverter)
  - [Couleurs et thème](#couleurs-et-thème)
- [Exemples](#exemples)
- [Fonctionnement du rendu des flux](#fonctionnement-du-rendu-des-flux)
- [Taille dans le tableau de bord](#taille-dans-le-tableau-de-bord)
- [Limites](#limites)
- [Développement et tests](#développement-et-tests)
- [Fichiers](#fichiers)

## Installation

### HACS (recommandé)

1. Dans Home Assistant, ouvrez **HACS → Frontend** (ou **Dashboard** dans les anciennes versions de HACS).
2. Ouvrez le menu **⋮** → **Dépôts personnalisés**.
3. Collez l'URL de ce dépôt GitHub (`https://github.com/vincentg37/haiku-power-flow-card`), choisissez la catégorie **Dashboard**, puis cliquez **Ajouter**.
4. Recherchez **haiku-power-flow-card** dans HACS et cliquez **Télécharger**.
5. HACS installe `flowcard.js` et enregistre la ressource Lovelace (`/hacsfiles/haiku-power-flow-card/flowcard.js`, type `module`). Si elle n'est pas ajoutée automatiquement, ajoutez-la dans **Paramètres → Tableaux de bord → ⋮ → Ressources**.
6. Ajoutez une carte `type: custom:flow-card` (voir ci-dessous).

### Manuellement

1. Clonez le dépôt (`git clone https://github.com/vincentg37/haiku-power-flow-card.git`) ou téléchargez [flowcard.js](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/flowcard.js), puis copiez `flowcard.js` dans `/config/www/flowcard.js` (accessible sous `/local/flowcard.js`).
2. Ajoutez la ressource Lovelace :

   ```yaml
   lovelace:
     resources:
       - url: /local/flowcard.js
         type: module
   ```

3. Ajoutez une carte `type: custom:flow-card`.

## Démarrage rapide

Configuration minimale : réseau sur AC in 1, Maison sur AC OUT 1, deux trackers MPPT, une batterie et le MultiPlus :

```yaml
type: custom:flow-card
title: Mon installation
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

![Configuration mono minimale](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/mono-minimal.png?v=3)

Seules les entités déclarées sont dessinées : retirez `battery` pour masquer le bloc batterie, retirez `mppt` pour masquer le bloc MPPT, retirez `grid` pour une installation hors réseau, etc.

Un exemple complet et commenté est disponible dans [`config.example.yaml`](https://github.com/vincentg37/haiku-power-flow-card/blob/main/config.example.yaml).

## Éditeur visuel

La carte embarque son propre élément de configuration Lovelace (`getConfigElement` / `getStubConfig`) : **Modifier** la carte dans un tableau de bord ouvre une interface graphique au lieu du YAML brut :

![Éditeur visuel de la carte — section Général et aperçu en direct](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/editor-general.png)

*L'éditeur visuel (à gauche) met à jour l'aperçu de la carte (à droite) en direct.*

- **Général** — langue de la carte (anglais par défaut / français), titre, en-tête, affichage des libellés AC IN/OUT et des valeurs nettes des bus AC, modes de phases (`system`, `victron`, `acout1`, `acout2`), sortie AC OUT placée en bas (`acout_bottom`) et `kw_threshold` (préréglages 1 / 100 / 1000 / 10000 W ou valeur personnalisée). Le choix Mono/Tri conserve les valeurs déjà saisies (entité unique ↔ L1/L2/L3).
- **Réseau & AC IN** — réseau, groupe électrogène (AC IN 1 ou AC IN 2 dédié) et onduleur PV sur AC IN 1.
- **Maison** — maison (valeurs, total, mesures optionnelles tension / courant / puissance / fréquence) et raccordement `AC OUT 1`, `AC OUT 2` ou `AC IN`. La tuile Maison reste toujours sous l'Onduleur ; son raccordement choisit le bus d'alimentation.
- **AC OUT 1** — nom affiché (`out1_name`), onduleur PV sur AC OUT 1 et liste de charges `out1`.
- **AC OUT 2** — nom affiché (`out2_name`), onduleur PV sur AC OUT 2 et liste de charges `out2`. Configuration strictement identique à AC OUT 1 ; seul le placement haut/bas change (`acout_bottom`).
- **Auxiliaires** — charges auxiliaires libres 1 / 2 (nom, bus AC OUT 1 / AC OUT 2 / AC IN) et placement Sous Maison.

Chaque ligne de charge des sections AC OUT 1 / AC OUT 2 dispose aussi du choix **Raccordement (bus) → AC OUT 1 / AC OUT 2** : changer de sortie déplace la charge (nom, entité, mesures et placement Sous Maison conservés) vers l'autre section, sans la recréer. Le raccordement de la Maison accepte AC OUT 1, AC OUT 2 ou AC IN.
- **Énergie DC** — blocs MPPT, batterie et auxiliaire DC : entité `total` optionnelle, jusqu'à 4 lignes chacun (nom, entité, SOC pour les batteries, `invert`, `reverse`), ajout / suppression de lignes.
- **Onduleur central** — titre affiché personnalisable (`inverter.title`, défaut « Onduleur central » en français / « Central Inverter » en anglais), valeurs affichées (1 entité ou 3 phases), libellés de lignes (`inverter.row_labels`), total, kVA nominal, surcharge `phases` et mesures optionnelles DC / AC sortie / AC entrée.
- **Avancé** — ancienne clé `ev`.

| Charges et bus auxiliaires (`bus`, valeurs triphasées) | Blocs DC (MPPT, batteries, auxiliaire DC) |
|---|---|
| ![Charges et bus auxiliaires](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/editor-loads.png) | ![Section Énergie DC](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/editor-dc.png) |

Chaque ligne de charge des sections AC OUT 1 / AC OUT 2 dispose du choix **Raccordement (bus) → AC OUT 1 / AC OUT 2** : changer de sortie déplace la charge (nom, entité, mesures et placement Sous Maison conservés) vers l'autre section, sans la recréer. Le raccordement de la Maison accepte AC OUT 1, AC OUT 2 ou AC IN.

Chaque bloc optionnel dispose d'un interrupteur : le désactiver retire sa clé de la configuration. Les champs de puissance acceptent une entité unique ou trois entités par phase + total optionnel, avec les options `invert` / `phases`. Toutes les sections démarrent repliées à l'ouverture de l'éditeur, les clés inconnues sont conservées et chaque modification met à jour l'aperçu de la carte en direct (l'éditeur YAML reste accessible via « Afficher l'éditeur de code » dans la boîte de dialogue). Les options non exposées par l'éditeur (variables CSS de couleur, `invert` / `reverse` sur le `total` d'un bloc DC) restent modifiables en YAML.

## Diagramme maître

La carte utilise un canevas fixe de **760 unités de large** avec l'onduleur central comme pivot : blocs DC en haut, sources AC IN à gauche, charges AC OUT à droite et charges AC IN sous l'onduleur. Le placement s'adapte aux options pour garder un schéma compact et équilibré, sans chevauchement :

- **Rangée DC du haut** — seuls les blocs configurés sont dessinés et ils sont centrés sur l'axe du MultiPlus : un bloc centré, deux côte à côte centrés, trois répartis régulièrement.
- **AC IN 1 (gauche)** — les sources sont centrées sur l'axe du MultiPlus (bornées sous le bus DC et sous AC IN 2 si un générateur est présent) et empilées sans trou.
- **Sorties AC OUT 1 / AC OUT 2 (droite)** — les deux sorties sont identiques (même configuration, sans notion protégée / non protégée), seul le placement change. Par défaut AC OUT 2 est en haut et AC OUT 1 en bas ; l'option `acout_bottom: out2` (éditeur : **Général → Sortie AC OUT du bas**) place AC OUT 1 en haut et AC OUT 2 en bas. La sortie du bas utilise le bus intérieur (x=520), celle du haut le bus extérieur (x=562). Le libellé du bus affiche `out1_name` / `out2_name` (défaut `AC OUT 1` / `AC OUT 2`). La Maison et les charges `under: true` se raccordent à la sortie choisie dans leur configuration (`house.bus` / `bus` de la charge) ; réglez `acout_bottom` sur la sortie qui les alimente pour un schéma sans croisement (sinon les branches croisées utilisent un petit saut d'arche).
- **Sous l'onduleur** — la Maison reste toujours dans cette zone, sous l'onduleur central, quel que soit son raccordement (`AC OUT 1`, `AC OUT 2` ou `AC IN`) ; seul son bus d'alimentation change. Avec `metrics`, elle occupe toute la largeur du MultiPlus (232 unités) et pousse les auxiliaires suivants vers le bas : ligne de détail mono + séparateur + **Total en bas**, ou lignes par phase `L1/L2/L3` + séparateur + **Total en bas**. Les charges `bus: ac_in` s'empilent serrées juste dessous. Une charge unique sur la sortie du bas est centrée sur le port pour un flux horizontal droit, sans virage.
- **Onduleur central** — bloc fixe de 224 unités : titre/sous-titre, lignes de phases (`P` ou `L1/L2/L3`, libellés configurables via `inverter.row_labels`), mesures optionnelles DC / AC sortie / AC entrée et ligne de source dans la tuile, séparateur et **Total en bas**.
- **Coupe en bas** — la hauteur du canevas = bas du dernier élément visible + marge.
- **Série vs parallèle** — mêmes zones. En parallèle (`topo: parallele`), les charges sous l'onduleur forment le **bloc directement sur le grid** avec le libellé `liaison directe //` (le libellé série `maison / auxiliaire sur AC in` n'est pas dessiné).
- **Débordement** — les listes historiques `out1` / `out2` et les entités au-delà des slots sont ajoutées sous la colonne de droite (ou sous le Victron pour les charges AC in).

Hauteur des boîtes : 132 unités pour une boîte triphasée (`L1/L2/L3 + Total`), 70 unités pour une boîte monophasée ; une tuile large sous l'onduleur avec mesures fait 132 unités pour les lignes par phase, 98 unités pour une ligne de détail mono + Total (et 70 + 2 lignes de mesures compactes = 112 unités pour les tuiles mono étroites). Le bloc onduleur central fait 224 unités de haut avec les ports hauts (AC IN 2 / AC OUT 2) à y = 240 et les ports bas (AC IN 1 / AC OUT 1) à y = 338.

Voir l'[exemple complet — toutes les options](#exemple-complet--toutes-les-options) pour tous les blocs à la fois.

## Exemple complet — toutes les options

Cette carte de référence active tous les blocs et toutes les options à la fois : système et onduleur central triphasés, générateur sur AC IN 2, onduleurs PV sur AC IN 1 / AC OUT 1 / AC OUT 2, maison sur AC IN, Essentielles sur AC OUT 1, Piscine sur AC OUT 2, listes `out1` / `out2`, 4 trackers MPPT, 2 batteries, 4 entrées Auxiliaire DC et l'onduleur avec ses mesures DC / AC. Elle est aussi disponible en direct dans la [galerie d'exemples](https://github.com/vincentg37/haiku-power-flow-card/blob/main/docs/gallery.html#all-options).

![Toutes les options — thème sombre](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/all-options.png?v=3)

*Toutes les options activées (thème sombre).*

![Toutes les options — thème clair](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/all-options-light.png?v=3)

*La même carte en thème clair.*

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

### Clés de premier niveau

| Clé | Type | Défaut | Description |
|---|---|---|---|
| `type` | string | — | `custom:flow-card` (obligatoire). |
| `title` | string | `Flux énergie` | Titre de la carte. Affiché uniquement si `show_header: true`. |
| `show_header` | boolean | `false` | Affiche le titre au-dessus du schéma. |
| `lang` | `en` \| `fr` | `en` | Langue de l'interface (carte + éditeur) et format des nombres : **anglais par défaut**, français avec `lang: fr` (alias `language` accepté). |
| `show_bus_labels` | boolean | `true` | Affiche les libellés `AC IN 1/2` et les noms de sorties AC OUT (`out1_name` / `out2_name`, défaut `AC OUT 1` / `AC OUT 2`) sur la carte. `false` les masque. |
| `show_net_values` | boolean | `true` | Affiche les valeurs nettes fléchées des bus AC (`→ 1.2 kW` / `← …`). `false` les masque. |
| `system` | `mono` \| `tri` | `mono` | Mode de phases du système AC (voir [Phases](#phases-mono--tri)) : `grid`, `generator`, `micro_in1`, `house`, `aux1`/`aux2` avec `bus: ac_in`. |
| `victron` | `mono` \| `tri` | `mono` | Lignes de l'onduleur central : `P` (mono) ou `L1`, `L2`, `L3` (tri), libellés configurables via `inverter.row_labels`. |
| `acout1` | `mono` \| `tri` | `mono` | Mode de phases du côté AC OUT 1 : `aux1`/`aux2` sur AC OUT 1, `micro_out1`, charges `out1` (la Maison suit `system`). |
| `acout2` | `mono` \| `tri` | suit `system` | Mode de phases du côté AC OUT 2 : `aux1`/`aux2` sur AC OUT 2, `micro_out2`, charges `out2`. |
| `acout_bottom` | `out1` \| `out2` | `out1` | Sortie AC OUT placée en bas (bus intérieur alimentant la zone sous Maison). Choisir la sortie qui alimente Maison / charges Sous Maison pour un schéma sans croisement. |
| `out1_name` | string | `AC OUT 1` | Nom affiché personnalisé de AC OUT 1 sur la carte. |
| `out2_name` | string | `AC OUT 2` | Nom affiché personnalisé de AC OUT 2 sur la carte. |
| `topo` | `serie` \| `parallele` | `serie` | **YAML uniquement (legacy, retiré de l'éditeur)**. `parallele` change uniquement le libellé *liaison directe // · non protégé* ; le placement et les flux sont identiques. |
| `kw_threshold` | nombre (W) | `1000` | Puissance (en W) à partir de laquelle les valeurs s'affichent en kW. Choix libre : `1` → tout en kW (`800 W` = `0,8 kW`, `1 W` = `0,001 kW`), `100` → kW dès 100 W, `10000` → kW à partir de 10 kW (`1,4 kW` reste `1400 W`). Le nombre de décimales s'adapte automatiquement au seuil (6 max). |
| `grid` | [spéc. capteur](#spécification-dun-capteur-de-puissance) | — | Compteur réseau, sur AC in 1. `+` import, `−` export. |
| `generator` | [spéc. capteur](#spécification-dun-capteur-de-puissance) + `input` | — | Groupe électrogène. Sur AC in 1 par défaut, ou sur AC in 2 avec `input: ac_in2`. `+` production. |
| `micro_in1` | [spéc. capteur](#spécification-dun-capteur-de-puissance) | — | PV AC (onduleur PV, affiché *Onduleur*) sur AC in 1. `+` production. |
| `micro_out1` | [spéc. capteur](#spécification-dun-capteur-de-puissance) | — | PV AC sur AC out 1. `+` production. |
| `micro_out2` | [spéc. capteur](#spécification-dun-capteur-de-puissance) | — | PV AC sur AC out 2. `+` production. |
| `house` | [spéc. capteur](#spécification-dun-capteur-de-puissance) + `bus` + `metrics` | — | Maison. Sans `bus` → AC OUT 1 ; `bus: ac_out2` → AC OUT 2 ; `bus: ac_in` → bus réseau. Dans tous les cas la tuile reste sous l'Onduleur (largeur MultiPlus si `metrics`, mesures optionnelles `voltage`, `current`, `power`, `frequency`). `+` consommation. |
| `aux1` | [spéc. capteur](#spécification-dun-capteur-de-puissance) + `bus` + `metrics` | — | **Auxiliaire 1**. `bus` : `ac_out1` (défaut), `ac_out2` ou `ac_in`. Accepte un `name` personnalisé et des mesures optionnelles `metrics`. |
| `aux2` | [spéc. capteur](#spécification-dun-capteur-de-puissance) + `bus` + `metrics` | — | **Auxiliaire 2**, mêmes options que `aux1`. |
| `out1` | liste | `[]` | Charges sur AC OUT 1 (remplissent les slots auxiliaires libres puis débordent) ; chaque élément accepte `name`, `metrics`, `under: true`, etc. |
| `out2` | liste | `[]` | Charges sur AC OUT 2, mêmes options que `out1`. |
| `mppt` | objet `{ items, total? }` | — | Trackers MPPT DC : liste `items` (4 max) de `{ name?, entity, invert? }` ou d'entity_id (`name` défaut `T1`…`T4`) ; `total` optionnel surcharge la somme (ligne Total et bilan DC). |
| `battery` | objet `{ items, total? }` | — | Batteries : liste `items` (4 max) de `{ name?, entity, soc?, invert?, reverse? }` ; `total` optionnel surcharge la somme. Sens par défaut : `+` charge, `−` décharge. |
| `aux_dc` | objet `{ items, total? }` | — | Entrées Auxiliaire DC : liste `items` (4 max) de `{ name?, entity, invert?, reverse? }` ou d'entity_id ; `total` optionnel surcharge la somme. Même logique de signe que la batterie : `+` prélève sur le bus DC (charge / auxiliaire), `−` injecte dans le bus ; `reverse: true` inverse le flux seul. |
| `inverter` | objet | `{}` | Bloc onduleur central : `title` (défaut « Onduleur central »), `values`, `row_labels` (défaut `["P"]` mono / `["L1","L2","L3"]` tri), `total`, `nominal`, mesures `dc` / `ac` / `ac_in`. |
| `ev` | [spéc. capteur](#spécification-dun-capteur-de-puissance) | — | Ancienne charge « Voiture », conservée pour compatibilité (AC out 1, ou `bus: ac_in`). |

**Unités de puissance (`kw_threshold`)** — par défaut les valeurs sous 1000 W s'affichent en W (`600 W`) et à partir de 1000 W en kW (`1,4 kW`). `kw_threshold` accepte toute valeur positive en watts pour choisir le point de bascule : par exemple `kw_threshold: 1` affiche tout en kW (avec assez de décimales : `0,8 kW`, `0,001 kW`), `kw_threshold: 10000` garde les watts jusqu'à 10 kW (`9999 W`, puis `10 kW`).

### Spécification d'un capteur de puissance

Tous les champs de puissance (`grid`, `generator`, `micro_in1`, `micro_out1`, `micro_out2`, `house`, `ev`, `aux1`, `aux2`) acceptent trois formes.

**1. Raccourci entité** :

```yaml
grid: sensor.grid_power
```

Sur une zone triphasée, une entité unique est répartie également sur `L1` / `L2` / `L3` pour l'affichage.

**2. Entité unique avec options** — `entity`, `invert` et `name` optionnels :

```yaml
aux1:
  name: Atelier
  entity: sensor.aux1_power
  bus: ac_out1         # ac_out1 (défaut) | ac_out2 | ac_in
  invert: false
```

`house` et `aux1`/`aux2` acceptent aussi `bus: ac_in` ; `aux1`/`aux2` acceptent `bus: ac_out2` ; `generator` accepte `input: ac_in2`.

**3. Valeurs triphasées** — `values` (exactement trois capteurs) et `total` optionnel :

```yaml
grid:
  values:
    - sensor.grid_l1
    - sensor.grid_l2
    - sensor.grid_l3
  total: sensor.grid_total   # optionnel, par défaut L1 + L2 + L3
  invert: false              # optionnel, s'applique aux valeurs et au total
```

- `values` sont affichées par phase (`L1`, `L2`, `L3`) et la ligne `Total` utilise `total` s'il est fourni, sinon la somme des trois phases.
- Sur une zone monophasée, les trois valeurs sont additionnées en une seule puissance et aucune ligne de phase n'est dessinée.
- Les unités sont converties automatiquement : `W`, `kW`, `MW`, `mW` (unité absente = `W`).
- L'affichage par phase est contrôlé par `phases: true|false` si besoin — voir [Phases (mono / tri)](#phases-mono--tri).
- Les entités absentes, `unknown`, `unavailable` ou non numériques sont ignorées : le slot correspondant est simplement masqué et le reste du schéma continue de s'afficher.

### Phases (mono / tri)

L'affichage par phase se configure par zone avec trois options de premier niveau, et peut être surchargé par entité :

| Niveau | Option | Valeurs | Périmètre |
|---|---|---|---|
| Défaut de zone | `system` | `mono` (défaut) \| `tri` | réseau, groupe, onduleur PV sur AC in 1 (`micro_in1`), maison, auxiliaires avec `bus: ac_in` |
| Défaut de zone | `acout1` | `mono` (défaut) \| `tri` | auxiliaires sur AC OUT 1, onduleur PV sur AC OUT 1 (`micro_out1`), charges `out1` |
| Défaut de zone | `acout2` | suit `system` \| `tri` / `mono` | auxiliaires sur AC OUT 2, onduleur PV sur AC OUT 2 (`micro_out2`), charges `out2` |
| Bloc onduleur | `victron` | `mono` (défaut) \| `tri` | lignes de l'onduleur central : `P` ou `L1/L2/L3` par défaut (libellés personnalisables via `inverter.row_labels` ; en `tri`, une entité unique est répartie également sur les trois lignes) |
| Surcharge onduleur | `inverter.phases` | `true` \| `false` | Remplace `victron` |
| Par entité | `phases` | `true` \| `false` | Toute spec de puissance (`grid`, `generator`, `micro_in1`, `micro_out1`, `micro_out2`, `house`, `aux1`, `aux2`, éléments `out1`/`out2`, `ev`) |

Sans surcharge par entité :

- **`values: [l1, l2, l3]`** → `L1/L2/L3 + Total` dans une zone triphasée (`tri`), additionné en une valeur unique dans une zone `mono`.
- **entité unique** (chaîne ou `{ entity: … }`) → toujours une **valeur unique** (jamais de répartition artificielle), même dans une zone `tri`. Utiliser `phases: true` pour forcer une répartition égale L1/L2/L3 d'un capteur total.

```yaml
system: tri          # zones AC en triphasé par défaut
acout1: mono         # côté AC OUT 1 monophasé
acout2: tri          # côté AC OUT 2 triphasé
victron: mono        # bloc onduleur central : une ligne (libellé P par défaut, personnalisable)

grid:                # 3 capteurs → L1/L2/L3 + Total
  values: [sensor.grid_l1, sensor.grid_l2, sensor.grid_l3]
  total: sensor.grid_total

micro_in1: sensor.pv_ac          # 1 capteur → valeur unique dans la boîte « Onduleur »
# micro_in1:                     # onduleur PV triphasé (ex. compteur AC Victron par phase)
#   values: [sensor.pv_ac_l1, sensor.pv_ac_l2, sensor.pv_ac_l3]
#   total: sensor.pv_ac_total
# micro_in1:
#   entity: sensor.pv_ac
#   phases: true                 # forcer une répartition égale L1/L2/L3 d'un capteur total
# house:
#   values: [sensor.house_l1, sensor.house_l2, sensor.house_l3]
#   phases: false                # forcer une valeur unique (total)
```

### Conventions de signe

haiku-power-flow-card ne recalcule jamais la puissance : elle affiche les valeurs des capteurs déclarés et déduit le sens des flux de leur signe. Utilisez `invert: true` sur une spécification si votre capteur suit la convention inverse.

| Capteur | `+` (positif) | `−` (négatif) |
|---|---|---|
| `grid` | import depuis le réseau | export vers le réseau |
| `generator` | production | — |
| `micro_in1`, `micro_out1`, `micro_out2` | production | — |
| trackers `mppt` | production | — |
| `battery` | charge (prélève sur le bus DC) | décharge (alimente le bus DC) |
| `aux_dc` | prélève sur le bus DC (charge DC / auxiliaire) | injecte dans le bus DC (décharge / production) |
| `house`, `aux1`, `aux2`, `out1`, `out2`, `ev` | consommation | — |
| `inverter.values` | affiché tel quel, aucun sens interprété | |

### Maison, Auxiliaire 1 / 2 (`aux1`, `aux2`)

- `house` sans `bus` → maison raccordée à AC OUT 1 ; la tuile reste sous l'Onduleur, le flux part d'AC OUT 1.
- `house` avec `bus: ac_out2` → maison raccordée à AC OUT 2 (même tuile, flux depuis AC OUT 2).
- `house` avec `bus: ac_in` → maison dans la zone sous le Victron, piquée directement sur le bus AC IN 1 (en topologie parallèle c'est le bloc direct-grid `//`).
- `aux1` / `aux2` → **Auxiliaire 1** / **Auxiliaire 2** avec `bus` :
  - `ac_out1` (défaut) : colonne droite AC OUT 1 ;
  - `ac_out2` : colonne droite AC OUT 2 ;
  - `ac_in` : sous l'onduleur (avec la Maison).
- Un `name` personnalisé remplace le libellé affiché (`Atelier`, `Piscine`, `Essentielles`…).

```yaml
house:
  entity: sensor.house_power
  bus: ac_in              # Maison directement sur le bus réseau
  # Mesures électriques optionnelles (bloc Maison élargi à la largeur du MultiPlus)
  # Entité unique (mode global) ou 3 entités [L1, L2, L3] (mode par phase).
  metrics:
    voltage: sensor.house_voltage
    current: sensor.house_current
    power: sensor.house_power
    frequency: sensor.house_frequency

aux1:
  name: Essentials
  entity: sensor.critical_power   # AC out 1 (défaut)

aux2:
  name: Pool
  entity: sensor.pool_power
  bus: ac_out2            # AC OUT 2
```

**Mesures Maison optionnelles** — quel que soit son raccordement (`AC OUT 1`, `AC OUT 2` ou `AC IN`), une Maison avec `metrics` s'élargit à la largeur de l'onduleur central (232 unités) et affiche les mesures fournies dans `house.metrics` : `voltage`, `current`, `power`, `frequency` (tous optionnels ; seuls les champs renseignés sont affichés ; puissance au format de la carte `W`/`kW`, tension 0 décimale, courant et fréquence 1 décimale). Deux modes, tous deux avec le **détail dans la tuile et le Total en bas** :

- **Global** (entité unique par champ, ex. `voltage: sensor.house_voltage`) → une ligne de détail `AC  230V · 3,7A · 850W · 50,0Hz` dans la tuile, séparateur, puis **Total en bas**.
- **Par phase** (tableau de 3 entités `[L1, L2, L3]` par champ ; au moins un champ en tableau) → chaque ligne de phase affiche ses valeurs : `L1  230V · 2,7A · 620W · 50,0Hz`, `L2 …`, `L3 …`. Une entité unique laissée scalaire est appliquée à chaque phase (utile pour une tension ou une fréquence commune). Si `metrics.power` n'est pas un tableau, la puissance de chaque phase reste celle de `house.values`.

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

**Charge sous Maison (`under: true`)** — une charge sur AC OUT 1 ou AC OUT 2 (`aux1`/`aux2` avec `bus: ac_out1` ou `bus: ac_out2`, ou élément de `out1` / `out2`) peut être placée sous Maison avec le même format que Maison (largeur onduleur central 232 avec mesures : ligne de détail mono + Total en bas → 232×98 ; lignes L1/L2/L3 + mesures par phase + Total en bas) et reste raccordée à son bus de sortie. Réglez `acout_bottom` sur la sortie qui alimente la Maison / les charges essentielles pour un schéma sans croisement. Option disponible dans l'éditeur : **Placement → Sous Maison (format Maison)** dans chaque section AC OUT ; le sélecteur **Raccordement (bus) → AC OUT 1 / AC OUT 2** de la ligne déplace la charge entre sorties en conservant ses réglages.

```yaml
out1:
  - name: Essentielles
    under: true
    values: [sensor.critical_l1, sensor.critical_l2, sensor.critical_l3]
    total: sensor.critical_power
    metrics:
      voltage: sensor.essentials_voltage
      current: [sensor.critical_l1_current, sensor.critical_l2_current, sensor.critical_l3_current]
      power: [sensor.critical_l1, sensor.critical_l2, sensor.critical_l3]
      frequency: sensor.essentials_frequency
```

**Mesures sur les autres tuiles (charges essentielles, auxiliaires, `out1` / `out2`)** — `metrics` est accepté sur toute spécification d'entité (maison sur AC OUT, `aux1`, `aux2`, éléments des listes `out1` / `out2`, etc.). Hors zone sous le Victron, la tuile garde sa largeur standard (142 unités) et les mesures s'affichent en format compact :

- tuile **triphasée** : puissance sur la ligne de phase, puis une seconde ligne `tension · courant · fréquence` (ex. `L1 150 W` puis `230V · 0,7A · 50,0Hz`) ;
- tuile **monophasée** : deux lignes compactes `tension · courant` puis `puissance · fréquence` (ex. `230V · 0,7A` puis `150 W · 50,0Hz`).

```yaml
aux1:                       # ou un élément de out1 / out2
  name: Essentielles
  bus: ac_out1
  phases: true              # force l'affichage L1/L2/L3 même si acout1: mono
  values: [sensor.critical_l1, sensor.critical_l2, sensor.critical_l3]
  total: sensor.critical_power
  metrics:
    voltage: sensor.essentials_voltage
    current: [sensor.critical_l1_current, sensor.critical_l2_current, sensor.critical_l3_current]
    power: [sensor.critical_l1, sensor.critical_l2, sensor.critical_l3]
    frequency: sensor.essentials_frequency
```

### Listes AC out (`out1` / `out2`)

Listes de charges : les éléments `out1` remplissent les slots libres d'AC OUT 1 (Auxiliaire 1, Auxiliaire 2, onduleur PV) dans l'ordre, puis s'empilent directement sous la dernière tuile ; les éléments `out2` font de même pour AC OUT 2 :

```yaml
out1:
  - name: Essentielles
    entity: sensor.critical_power
  - name: Atelier
    entity: sensor.workshop_power

out2:
  - name: Chauffe-eau
    entity: sensor.boiler_power
  - name: Piscine
    values: [sensor.pool_l1, sensor.pool_l2, sensor.pool_l3]
    total: sensor.pool_total
```

Les charges AC OUT 1 suivent `acout1` ; les charges AC OUT 2 suivent `acout2` (qui suit `system` par défaut) ; les slots Onduleur PV utilisent `micro_out1` / `micro_out2`.

### MPPT, batterie, Auxiliaire DC (`mppt`, `battery`, `aux_dc`)

Les trois blocs du haut sont au-dessus du bus DC, dans l'ordre fixe : **MPPT**, **Batterie**, **Auxiliaire DC**.

```yaml
# Même format dictionnaire pour les trois blocs : { total?, items: [ ... ] }
mppt:                       # 4 trackers max, name optionnel (défaut T1..T4)
  total: sensor.mppt_total_power    # optionnel : surcharge la somme des trackers
  items:
    - sensor.mppt_t1
    - name: Ouest
      entity: sensor.mppt_t2
    - name: Est
      entity: sensor.mppt_t3
      invert: false

battery:                    # 1 entrée ou liste de 4 max, même format que mppt
  total: sensor.battery_total_power # optionnel : surcharge la somme des batteries
  items:
    - name: B1              # optionnel, défaut B1..B4
      entity: sensor.battery_power
      soc: sensor.battery_soc   # optionnel : « SOC 78 % »
      invert: false         # optionnel : inverse le signe du capteur (valeur affichée et flux)
      reverse: false        # optionnel : inverse uniquement le sens du flux, la valeur reste telle quelle
    - { name: B2, entity: sensor.battery_2_power }

aux_dc:                     # 4 entrées max, même format et même logique de signe que battery
  total: sensor.dc_aux_total_power  # optionnel : surcharge la somme des entrées
  items:
    - name: Charger             # optionnel, défaut A1..A4
      entity: sensor.dc_charger_power
      # invert: false           # optionnel : inverse le signe du capteur (valeur affichée et flux)
      # reverse: false          # optionnel : inverse uniquement le sens du flux, la valeur reste telle quelle
    - name: Alternator
      entity: sensor.alternator_power

```

Les trois blocs utilisent le même format dictionnaire : `items` (liste obligatoire) et `total` (entité optionnelle). Sans `total` (ou si son entité est indisponible), la ligne **Total** et la contribution du bloc au bilan DC sont la somme des lignes ; avec `total` défini et lisible, sa valeur surcharge l'affichage du Total et le bilan DC. `total` accepte un entity_id ou `{ entity, invert, reverse }` (convention batterie par défaut : positif = charge).

- `mppt` : jusqu'à 4 trackers — chaque entrée accepte un `name` optionnel (défaut `T1`…`T4`), `entity` et `invert` ; additionnés au bilan DC avec une ligne **Total** (toujours affichée, même pour un seul tracker).
- `battery` : même format que `mppt` — liste `items` de 4 batteries max, chacune avec `name` optionnel (défaut `B1`…`B4`), `entity`, `soc`, `invert` et `reverse` ; toujours affichée avec une ligne **Total** et additionnée au bilan DC.
  - **Sens du flux (défaut)** : convention Victron — une valeur **positive** = **charge** (les particules vont du bus DC vers la batterie), une valeur **négative** = **décharge** (les particules vont de la batterie vers le bus DC et le Victron).
  - `invert: true` inverse le signe du capteur (valeur affichée et flux).
  - `reverse: true` inverse uniquement le sens du flux en gardant la valeur affichée du capteur — utile si ton capteur batterie suit la convention opposée mais que tu veux conserver son signe à l'écran.
- `aux_dc` : même format et même logique de signe que `battery` — liste `items` de 4 entrées max (`name` défaut `A1`…`A4`), `invert`, `reverse` optionnels ; ligne **Total** toujours affichée (même pour une seule entrée). `+` prélève sur le bus DC (charge DC / auxiliaire), `−` injecte dans le bus (décharge / production) ; `total` surcharge la somme comme les autres blocs (convention batterie).

### Onduleur (`inverter`)

Configure le bloc **Onduleur** (hauteur fixe, ports à y fixes) :

```yaml
inverter:
  title: Onduleur                     # optionnel, défaut « Onduleur central » (ex. MultiPlus, Victron…)
  row_labels: [AC out]                # optionnel : libellés des lignes (défaut [P] mono, [L1, L2, L3] tri)
  values: [sensor.vebus_home_power]   # 1 entité, ou 3 entités pour un Victron tri
  total: sensor.vebus_total           # optionnel, par défaut la somme des lignes
  nominal: 5                          # optionnel, kVA par unité
```

- `title` remplace le titre affiché dans le bloc (par défaut « Onduleur central ») ; les titres longs sont tronqués à 22 caractères avec `…` et la taille de police s'adapte.
- `victron: mono` → une ligne (libellé `P` par défaut, personnalisable via `row_labels`) ; `victron: tri` → trois lignes (libellés `L1/L2/L3` par défaut, personnalisables via `row_labels`).
- `nominal` s'affiche sous la forme `1×5 kVA` (mono) ou `3×3 kVA` (tri).
- La ligne du bas indique la source : `Source : Réseau (import)`, `Réseau (export)`, `Groupe`, `Réseau (import) + Groupe`, ou `Batterie` quand aucun réseau/groupe n'est déclaré.

**Mesures DC / AC optionnelles** — `dc`, `ac` et `ac_in` ajoutent des lignes de détail compactes dans le bloc onduleur central, au-dessus de la ligne source, du séparateur et du **Total en bas** :

| Champ | Clés | Affichage |
|---|---|---|
| `dc` | `voltage`, `current`, `power` | `DC  49,1V · −12,2A · −589W` |
| `ac` | `voltage`, `current`, `power`, `frequency` | `AC out  230V · 0,1A · 30W · 50,0Hz` |
| `ac_in` | `voltage`, `current`, `power`, `frequency` | `AC in  230V · −2,5A · −530W · 50,1Hz` |

Toutes les clés sont des entity_id optionnels ; seules les valeurs fournies sont affichées. La puissance utilise le format de la carte (`W`/`kW`, signe `−`), la tension 1 décimale en DC et 0 en AC, le courant 1 décimale, la fréquence 1 décimale.

Exemple avec les capteurs Modbus VE.Bus Victron (GX, unit ID 227) :

```yaml
inverter:
  # puissance principale : ex. puissance AC délivrée par le MultiPlus = AC out − AC in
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

> Conventions Victron VE.Bus : le courant/la puissance `AC in` sont positifs quand le MultiPlus prélève sur le réseau et négatifs quand l'onduleur réinjecte sur le bus AC in ; le courant/la puissance `DC` sont positifs en charge batterie et négatifs en inversion. À l'échelle par défaut, `puissance AC délivrée = AC out − AC in`.


### Couleurs et thème

Les couleurs sont des variables CSS définies sur la carte. Surchargez-les avec [card-mod](https://github.com/thomasloven/lovelace-card-mod) ou un thème si besoin :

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

| Variable | Défaut | Utilisée pour |
|---|---|---|
| `--grid` | `#4fc3f7` | Réseau, bus AC in 1 |
| `--generator` | `#ffb74d` | Groupe, AC in 2 |
| `--pv` | `#ffd54f` | MPPT et onduleurs PV |
| `--battery` | `#81c784` | Batterie, bus DC |
| `--house` | `#90caf9` | Maison, bus AC out |
| `--ev` | `#4db6ac` | Voiture (ancienne clé `ev`) |
| `--load` | `#ef9a9a` | Charges auxiliaires |
| `--inverter` | `#ba68c8` | Bloc MultiPlus |
| `--auxdc` | `#ff8a65` | Bloc Auxiliaire DC et flux associés |

Le texte, le fond de la carte, le fond des blocs et les bordures suivent le thème Home Assistant (`--primary-text-color`, `--secondary-text-color`, `--ha-card-background`, `--secondary-background-color`, `--divider-color`).

**Thème clair / sombre** : la carte détecte le thème Home Assistant (luminance du fond de la carte) et bascule automatiquement sur une palette plus foncée et contrastée en mode clair (couleurs de flux plus foncées, blocs quasi blancs avec bordures renforcées, traits de fond plus marqués). Les surcharges CSS explicites (`card_mod`) restent prioritaires.

![Thème clair](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/tri-victron-mono-light.png?v=3)

## Exemples

Toutes les captures ci-dessous sont le rendu réel de `flowcard.js`, avec des états de capteurs simulés. Les mêmes scénarios sont consultables en direct dans [`docs/gallery.html`](https://github.com/vincentg37/haiku-power-flow-card/blob/main/docs/gallery.html).

### 1. Onduleur PV sur AC in, maison directement sur le réseau

La disposition Victron typique avec PV AC couplé : onduleur PV sur AC IN 1, Maison sur le réseau (`bus: ac_in`), charge Essentielles sur AC OUT 1.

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

![Onduleur PV sur AC in, maison sur le réseau](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/mono-micro-ac-in.png?v=3)

*Onduleur PV 2,2 kW → bus, piquage droit Maison 900 W sous le Victron, export 1,1 kW vers le réseau, surplus 200 W vers le Victron, charge batterie 1,4 kW.*

### 2. Soir : décharge de la batterie

Même configuration que l'exemple 1. La nuit, l'onduleur PV est à 0 W ; la batterie (1,4 kW) alimente Essentielles (300 W) et la Maison (1,6 kW via AC in), le réseau complète avec 500 W.

```yaml
# même configuration que l'exemple 1 — valeurs de nuit
# batterie −1400 W (décharge), réseau +500 W (import), micro_in1 0 W, mppt 0 W
```

![Décharge batterie le soir](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/mono-soir-batterie.png?v=3)

### 3. Réseau triphasé avec Victron monophasé (Esvres)

Compteur réseau et maison triphasés, onduleur central monophasé, onduleur PV sur AC in, Maison sur le réseau, charge Essentielles sur AC OUT 1, deux trackers MPPT et une batterie.

```yaml
type: custom:flow-card
title: Mon installation
show_header: true

system: tri          # réseau, micro_in1, maison (ac_in), phases out2
victron: mono        # lignes du MultiPlus : P
acout1: mono         # côté AC out 1 monophasé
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

![Réseau triphasé, Victron mono, maison sur le réseau](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/tri-victron-mono.png?v=3)

### 4. Tri complet avec AC OUT 2 et Auxiliaire DC

Tout en triphasé : réseau, onduleur central (`victron: tri`), AC OUT 1 (Maison + Auxiliaire 1) ; AC OUT 2 (chauffe-eau dans le slot Auxiliaire 1, Auxiliaire 2, onduleur PV) ; 3 trackers MPPT ; batterie ; et le bloc Auxiliaire DC (charge DC). Export 1,8 kW.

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

house: sensor.house_power            # Maison sur AC OUT 1

aux1:
  entity: sensor.aux1_power
  bus: ac_out1

aux2:
  entity: sensor.aux2_power
  bus: ac_out2

out2:
  - name: Water heater
    entity: sensor.boiler_power       # slot Auxiliaire 1 d'AC out 2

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

![Tri complet avec AC out 2 et Auxiliaire DC](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/tri-complet.png?v=3)

### 5. Topologie parallèle (`topo: parallele`)

En couplage parallèle (`//`), le grid alimente directement les charges côté réseau (Maison, Auxiliaire 1, Auxiliaire 2 — bloc sous l'onduleur), l'onduleur central est une branche sur AC IN 1 et alimente AC OUT 1 / AC OUT 2.

```yaml
type: custom:flow-card
title: Mon installation
show_header: true

system: mono
victron: mono
acout1: mono
topo: parallele

grid: sensor.grid_power
micro_in1: sensor.micro_in1_power

house:
  entity: sensor.house_power
  bus: ac_in                  # Maison alimentée directement par le bus réseau

aux1:
  entity: sensor.aux1_power
  bus: ac_in                  # Auxiliaire 1 sur AC IN

aux2:
  entity: sensor.aux2_power
  bus: ac_in                  # Auxiliaire 2 sur AC IN

out1:
  - name: Essentielles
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

![Topologie parallèle avec bloc direct grid](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/parallele.png?v=3)

### 6. Groupe électrogène sur AC in 2 dédié (hors réseau)

Pas de réseau : le groupe (3 kW) attaque l'entrée dédiée AC IN 2 (en haut à gauche), alimente la Maison et l'Auxiliaire 1 sur AC OUT 1, et recharge la batterie via le MPPT + l'onduleur central.

```yaml
type: custom:flow-card

generator:
  entity: sensor.generator_power
  input: ac_in2        # entrée dédiée AC in 2 (au-dessus d'AC in 1)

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

![Groupe électrogène sur AC in 2](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/generateur-ac-in-2.png?v=3)

### 7. Groupe électrogène en parallèle du réseau (AC in 1)

Déclarez le groupe sans `input: ac_in2` (juste l'identifiant d'entité) : il est placé sur AC in 1 sous l'onduleur PV et le réseau, et la ligne source du Victron affiche `Source : Réseau (import) + Groupe`.

```yaml
type: custom:flow-card

grid: sensor.grid_power
generator: sensor.generator_power     # sur AC in 1, sous l'onduleur PV et le réseau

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

![Groupe en parallèle du réseau sur AC in 1](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/generateur-ac-in-1.png?v=3)

### 8. Sans batterie, 3 trackers MPPT, hors réseau

Retirez `battery` et `grid` : il ne reste que le bloc MPPT, le Victron et les charges AC out 1.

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

![Hors réseau sans batterie, 3 trackers MPPT](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/sans-batterie.png?v=3)

### 9. AC OUT 2 avec charges et onduleur PV

Chauffe-eau dans le slot Auxiliaire 1 d'AC out 2, Piscine en Auxiliaire 2 et un onduleur PV qui produit sur cette même sortie.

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

![AC out 2 avec charges et onduleur PV](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/mono-out2.png?v=3)

### 10. Blocs DC au maximum : 4 MPPT, 4 Auxiliaire DC, 2 batteries

Les trois blocs du haut en configuration complète : 4 trackers MPPT, 2 batteries (jusqu'à 4) et 4 entrées Auxiliaire DC signées (même convention que la batterie : `+` prélève sur le bus DC, `−` injecte dans le bus).

```yaml
type: custom:flow-card
title: Mon installation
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

![4 MPPT, 4 Auxiliaire DC, 2 batteries](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/mono-aux-dc.png?v=3)

### 11. Configuration mono minimale

Voir le [démarrage rapide](#démarrage-rapide) et la [première capture](https://raw.githubusercontent.com/vincentg37/haiku-power-flow-card/main/docs/readme/mono-minimal.png?v=3) en haut de ce README.

## Fonctionnement du rendu des flux

- **Nœuds et injections** — chaque entité déclarée est un nœud sur son bus. Une source injecte de la puissance dans le bus (positive), une charge en prélève (négative). Les ports du Victron injectent ou prélèvent la puissance nette de leur bus.
- **Segments de bus cumulés** — le bus est découpé en segments entre nœuds consécutifs ; chaque segment porte la somme cumulée des injections en amont. C'est pourquoi la puissance entre deux nœuds change quand on passe une charge ou une source : le segment entre le réseau et le piquage Maison porte la puissance réseau + onduleur PV, celui après le piquage ne porte que ce qui continue.
- **Sens** — un segment est orienté de son début vers sa fin quand le flux cumulé est positif (vers le bas sur les bus verticaux, vers la droite sur le bus DC), et inversé sinon. Les raccords d'entités portent uniquement la puissance propre de l'entité, orientés selon son signe (source → bus, bus → charge).
- **Coudes continus** — aux extrémités du bus, les segments et les raccords d'éléments sont fusionnés en une seule polyligne arrondie quand le sens du flux correspond (coude continu), pour que les particules tournent sans rupture.
- **Particules** — un unique `<canvas>` superposé anime les points le long de chaque chemin `.flow-route` : espacement 30 px, fondu de 14 px aux deux extrémités, vitesse entre 18 et 80 px/s en échelle logarithmique avec la puissance. En dessous de 5 W, la liaison est dessinée mais non animée. Les chemins sont pré-échantillonnés une seule fois dans un `Float32Array` plat puis interpolés à chaque frame, le rendu est plafonné à 30 fps, et les couleurs CSS sont résolues depuis le thème actif (rafraîchies au changement de thème). L'animation se met en pause automatiquement quand la carte est hors écran ou l'onglet caché, et reprend dès qu'elle redevient visible. La position des particules est mémorisée par chemin et conservée entre les mises à jour `hass` : les rafraîchissements de capteurs ne redémarrent ni ne font sauter l'animation. Quand seules les valeurs des capteurs changent, la carte patche sur place les textes et les vitesses des flux (aucune reconstruction du SVG, aucun ré-échantillonnage des chemins) ; une reconstruction complète n'a lieu que si la structure change (sens du flux, seuil 5 W, entité qui apparaît ou disparaît…).
- **Couleurs des bus** — un bus garde sa propre couleur (réseau pour AC in 1, maison pour AC out 1/2, batterie pour DC, groupe pour AC in 2) ; seule la branche vers une entité reprend la couleur de l'entité.
- **Piquage sous l'onduleur** — les charges sur `bus: ac_in` (*liaison directe // · non protégé* en parallèle uniquement ; pas de libellé en série) sont piquées droit depuis le bus AC IN 1 sous le bloc onduleur.

## Taille dans le tableau de bord

- Le SVG utilise un `viewBox="0 0 760 H"` fixe et `width: 100%` : dans une colonne Home Assistant standard (~492–500 px en masonry) le schéma est à l'échelle ~0,62 ; dans une section pleine largeur il est dessiné quasiment à l'échelle 1:1.
- La disposition est calibrée pour une colonne Home Assistant : boîtes triphasées compactes (132 unités) et slots fixes ; la hauteur de la carte = dernier slot visible + 26 unités (≈ 440 px pour la configuration minimale, ≈ 530 px pour les configurations type Esvres et tri-complet, ≈ 610 px pour l'exemple parallèle avec le bloc non protégé complet).
- `getCardSize()` renvoie `8` ; en vue **Sections** la carte demande 12 colonnes (`min_columns: 6`).
- Les libellés et nombres utilisent le format français (`1,4 kW`, `−600 W`).

## Limites

- Un seul onduleur (pas de MultiPlus/Quattro multiples en parallèle).
- L'éditeur visuel couvre toutes les options courantes ; les variables CSS de couleur et les options avancées de `total` (`invert` / `reverse` sur `mppt.total` / `battery.total` / `aux_dc.total`) restent en YAML.
- Puissance instantanée uniquement : pas de compteurs kWh, d'historique ni de coût.
- La carte ne calcule ni n'équilibre les puissances : elle affiche les capteurs déclarés. Seules valeurs dérivées : la répartition par phase d'un capteur unique sur une zone triphasée, un `total` absent (somme des phases) et la somme des lignes (`inverter.values`, batteries multiples).
- Slots maîtres fixes : la disposition est prévue pour 4 trackers MPPT, 4 batteries, 4 entrées Auxiliaire DC, 1 source par slot AC IN et 2 Auxiliaires par zone AC ; les éléments `out1` / `out2` en trop débordent sous le maître.
- La topologie parallèle (`topo: parallele`) est un schéma : les charges côté réseau sont dessinées sous l'onduleur avec la liaison directe `//` vers le bus réseau.

## Développement et tests

La carte est un module ES unique sans build ni dépendance.

```bash
cd haiku-power-flow-card
python3 -m http.server 8000
```

Puis ouvrir :

- <http://localhost:8000/tests/integration-test.html> — page de test d'intégration Home Assistant : un objet `hass` factice alimente `flow-card` et les assertions vérifient le Shadow DOM / SVG rendu (layout maître fixe, masquage sans décalage, ordre AC OUT 2 au-dessus d'AC OUT 1 et AC IN 2 au-dessus d'AC IN 1, Auxiliaire DC, batteries multiples, compatibilité `ev` / `out1` / `out2`, liaison //, entité indisponible, mises à jour `hass`…).
- <http://localhost:8000/tests/integration-test.html#editor> — tests de l'éditeur visuel (aussi accessibles via le bouton **Éditeur visuel**) : rendu et sections repliées par défaut à l'ouverture de l'éditeur, interrupteurs des blocs, capteurs mono / triphasés, onduleur, blocs DC (4 max), conservation des clés inconnues, événements `config-changed` et écho de configuration.
- <http://localhost:8000/docs/gallery.html> — la galerie : tous les exemples de ce README rendus en direct par la vraie carte. Ajoutez `?shot=<id-exemple>` pour n'afficher qu'une carte à 780 px pour les captures (les PNG de `docs/readme/` sont générés ainsi).

## Fichiers

```
haiku-power-flow-card/
├── flowcard.js            # la carte — fichier unique, sans dépendance (fichier distribué)
├── hacs.json              # manifeste HACS (plugin Dashboard)
├── README.md              # documentation en anglais
├── README.fr.md           # documentation en français
├── config.example.yaml    # exemple de configuration complet et commenté
├── docs/
│   ├── gallery.html       # tous les exemples rendus avec hass simulé
│   ├── design/
│   │   ├── layout-master.txt           # diagramme maître série (tous les slots, positions fixes)
│   │   └── layout-master-parallele.txt # diagramme maître parallèle
│   └── readme/            # captures et démo animée utilisées dans les README
└── tests/
    └── integration-test.html  # page de test d'intégration Home Assistant (carte + éditeur visuel)
```

## Crédits

- Inspiré de [power-flow-card-plus](https://github.com/flixlix/power-flow-card-plus) pour l'ergonomie de la carte et la présentation de la documentation.
- Le nommage Victron MultiPlus / MPPT et les conventions de signe suivent la documentation Victron Modbus TCP et VRM.
