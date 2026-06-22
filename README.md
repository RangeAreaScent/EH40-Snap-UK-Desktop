# EH40 Snap (UK) — Desktop

Fast, **fully offline** lookup of the UK HSE Workplace Exposure Limits
(EH40/2005) for macOS and Windows. No account, no telemetry, no waiting
on a connection.

Tauri 2 + React 19 + Rust + SQLite/FTS5. Sister app of the iOS version.

## Why this app

- **Offline-first.** The whole HSE EH40 list, plus PubChem molecular
  formulas, COSHH 2002 regulations, and EU GHS classifications, all ship
  inside the app. Lookups work on a train, on site, or behind a strict
  firewall.
- **One screen, one substance.** WEL LTEL/STEL, notations, BMGV, COSHH
  cross-reference, GHS hazard codes — everything you need to act on in a
  single detail view, with no tab-hopping.
- **Manage what matters to you.** Favourite the substances you handle,
  group them into named Collections, attach notes, and export the whole
  set to PDF or CSV for handover, training, or COSHH paperwork.
- **Calculators built in.** 8-hour TWA, COSHH mixture rule, and unit
  conversion (ppm ↔ mg/m³) use the same numeric WEL data — no
  copy-paste, no rounding drift.
- **No subscription for the basics.** Search, detail view, favourites,
  collections, and calculators are free. Pro adds premium themes and
  unlimited PDF export.

## Data scope

| | |
|---|---|
| Substances | 424 (Table 1 + group entries) |
| BMGV entries | 17 (Table 2 biological monitoring guidance values) |
| COSHH regulations | 22 (SI 2002/2677, cross-referenced for every substance) |
| GHS classifications | 332 (EU CLP Annex VI + ECHA C&L) |
| Molecular formulas | 353 (PubChem canonical) |

## Sources

| Dataset | Licence |
|---|---|
| HSE EH40/2005 (4th ed., 2020) | Open Government Licence v3.0, © Crown copyright |
| COSHH 2002 (SI 2002/2677) via legislation.gov.uk | Open Government Licence v3.0 |
| EU CLP 1272/2008 Annex VI + ECHA C&L (via PubChem) | EU public works |
| PubChem molecular formulas | NLM / NIH — public domain |

## Install

Pre-built installers will be attached to each [GitHub Release][releases]:

- **macOS (universal)** — `EH40 Snap (UK)_X.Y.Z_universal.dmg`
- **Windows (x64)** — `EH40 Snap (UK)_X.Y.Z_x64_en-US.msi`

Builds are unsigned for now, so:
- **macOS:** right-click the `.app` → **Open** on first launch.
- **Windows:** click "More info" → "Run anyway" on the SmartScreen prompt.

## Development

```bash
npm install
npm run tauri dev
```

Rust checks:

```bash
cd src-tauri && cargo check
cd src-tauri && cargo test --lib
```

Frontend type check + production build:

```bash
npx tsc --noEmit
npm run build
```

## Keyboard shortcuts

| | |
|---|---|
| `⌘K` | Command palette (jump to any tab, run any export) |
| `⌘1`–`⌘7` | Search · Compare · TWA · Convert · SDS · Favourites · Collections |
| `⌘,` | Settings |
| `⌘E` / `⌘⇧E` | Export collection PDF / CSV |
| `↑` `↓` `Enter` | Navigate list / open detail |

## License

Source code: [MIT](./LICENSE).

Bundled data: see the licence note in `LICENSE` — HSE EH40 and COSHH 2002
are Open Government Licence v3.0, © Crown copyright; PubChem is public
domain; EU CLP/ECHA is EU public works.

## Disclaimer

EH40 Snap (UK) is an independent app and is **not affiliated with,
endorsed by, or sponsored by** the Health and Safety Executive (HSE) or
any UK government body. Always cross-check critical decisions against
the published HSE EH40 PDF and current COSHH guidance.

[releases]: ../../releases
