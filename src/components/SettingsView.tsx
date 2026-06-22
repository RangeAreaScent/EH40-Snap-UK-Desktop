import { useState } from "react";
import {
  FONT_FAMILIES,
  FONT_LABELS,
  FONT_SIZE_LABELS,
  FONT_SIZES,
  FREE_THEMES,
  PREMIUM_THEMES,
  THEME_LABELS,
  useSettings,
} from "../settings";

export function SettingsView() {
  const {
    theme,
    setTheme,
    fontFamily,
    setFontFamily,
    fontSize,
    setFontSize,
    unlocked,
    licenseKey,
    activateLicense,
    deactivateLicense,
    togglePremiumOverride,
  } = useSettings();

  const [keyInput, setKeyInput] = useState("");
  const [keyError, setKeyError] = useState<string | null>(null);
  const [keyLoading, setKeyLoading] = useState(false);

  async function activate() {
    const key = keyInput.trim();
    if (!key) return;
    setKeyLoading(true);
    setKeyError(null);
    try {
      await activateLicense(key);
      setKeyInput("");
    } catch (e) {
      setKeyError(String(e));
    } finally {
      setKeyLoading(false);
    }
  }

  return (
    <div className="settings-pane">
      <div className="settings-scroll">
        <h1 className="settings-title">Settings</h1>

        {/* Appearance */}
        <div className="settings-section">
          <h2 className="settings-heading">Theme</h2>
          <div className="theme-grid">
            {(FREE_THEMES as string[]).concat(PREMIUM_THEMES as string[]).map((t) => {
              const isPremium = (PREMIUM_THEMES as string[]).includes(t);
              const locked = isPremium && !unlocked;
              return (
                <button
                  key={t}
                  className={`theme-card${theme === t ? " theme-card--selected" : ""}${locked ? " theme-card--locked" : ""}`}
                  onClick={() => !locked && setTheme(t as typeof theme)}
                  title={locked ? "Premium theme — unlock with license key" : undefined}
                >
                  <ThemeSwatch name={t} />
                  <span className="theme-card__label">{THEME_LABELS[t as typeof theme]}</span>
                  {theme === t && <span className="theme-card__check">✓</span>}
                  {locked && <span className="badge badge--warn" style={{ fontSize: 9, position: "absolute", top: 4, left: 4 }}>PRO</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Font */}
        <div className="settings-section">
          <h2 className="settings-heading">Font</h2>
          <h3 className="settings-sub">Family</h3>
          <div className="segmented">
            {FONT_FAMILIES.map((f) => (
              <button
                key={f}
                className={`segmented__opt${fontFamily === f ? " segmented__opt--on" : ""}`}
                onClick={() => setFontFamily(f)}
              >
                {FONT_LABELS[f]}
              </button>
            ))}
          </div>
          <h3 className="settings-sub">Size</h3>
          <div className="segmented">
            {FONT_SIZES.map((s) => (
              <button
                key={s}
                className={`segmented__opt${fontSize === s ? " segmented__opt--on" : ""}`}
                onClick={() => setFontSize(s)}
              >
                {FONT_SIZE_LABELS[s]}
              </button>
            ))}
          </div>
        </div>

        {/* License */}
        <div className="settings-section">
          <h2 className="settings-heading">License</h2>
          <div className={`premium-box${unlocked ? " premium-box--on" : ""}`}>
            {unlocked ? (
              <>
                <div className="premium-box__title">✓ Pro Unlocked</div>
                {licenseKey && <div className="premium-box__key">{licenseKey}</div>}
                <div className="premium-box__text">
                  All themes and features are available.
                </div>
                <button className="btn btn--danger" onClick={deactivateLicense}>
                  Deactivate License
                </button>
              </>
            ) : (
              <>
                <div className="premium-box__title">EH40 Snap Pro</div>
                <div className="premium-box__text">
                  Unlock premium themes, PDF export, and all calculator features.
                </div>
                <div className="license-row">
                  <input
                    className="text-input"
                    placeholder="XXXX-XXXX-XXXX-XXXX"
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") activate(); }}
                  />
                  <button
                    className="btn btn--primary"
                    onClick={activate}
                    disabled={keyLoading || !keyInput.trim()}
                  >
                    {keyLoading ? "…" : "Activate"}
                  </button>
                </div>
                {keyError && <div className="license-error">{keyError}</div>}
                <button className="btn dev-btn" onClick={togglePremiumOverride}>
                  Dev: Toggle Override
                </button>
              </>
            )}
          </div>
        </div>

        {/* About */}
        <div className="settings-section" id="settings-about">
          <h2 className="settings-heading">About</h2>

          <p className="settings-lede">
            <strong>EH40 Snap (UK)</strong> puts the full HSE Workplace Exposure Limits
            list at your fingertips — <strong>fully offline</strong>, with no account,
            no telemetry, and no waiting on a connection.
          </p>

          <h3 className="settings-sub">Why this app</h3>
          <ul className="settings-list">
            <li>
              <strong>Offline-first.</strong> The whole HSE EH40 list, plus PubChem
              formulas, COSHH 2002 regulations, and EU GHS classifications, all ship
              inside the app. Lookups work on a train, on site, or in a Faraday cage.
            </li>
            <li>
              <strong>One screen, one substance.</strong> WEL LTEL/STEL, notations,
              BMGV, COSHH regulations, GHS hazard codes — everything you need to act
              on in a single detail view, with no tab-hopping.
            </li>
            <li>
              <strong>Manage what matters to you.</strong> Favourite the substances
              you handle, group them into named Collections, attach notes, and export
              the whole set to PDF or CSV for handover, training, or COSHH paperwork.
            </li>
            <li>
              <strong>Calculators built in.</strong> 8-hour TWA, COSHH mixture rule,
              and unit conversion (ppm ↔ mg/m³) all use the same numeric WEL data —
              no copy-paste, no rounding drift.
            </li>
            <li>
              <strong>No subscription for the basics.</strong> Search, detail view,
              favourites, collections, and calculators are free. Pro adds premium
              themes and unlimited PDF export.
            </li>
          </ul>

          <h3 className="settings-sub">Data scope</h3>
          <div className="info-row">
            <span className="info-row__label">Substances</span>
            <span className="info-row__value">424 (Table 1 + group entries)</span>
          </div>
          <div className="info-row">
            <span className="info-row__label">BMGV entries</span>
            <span className="info-row__value">17 (Table 2 biological monitoring guidance values)</span>
          </div>
          <div className="info-row">
            <span className="info-row__label">COSHH regulations</span>
            <span className="info-row__value">22 (SI 2002/2677, full cross-reference for every substance)</span>
          </div>
          <div className="info-row">
            <span className="info-row__label">GHS classifications</span>
            <span className="info-row__value">332 (EU CLP Annex VI + ECHA C&amp;L)</span>
          </div>
          <div className="info-row">
            <span className="info-row__label">Molecular formulas</span>
            <span className="info-row__value">353 (PubChem canonical)</span>
          </div>

          <h3 className="settings-sub">Sources &amp; licences</h3>
          <div className="info-row">
            <span className="info-row__label">HSE EH40/2005</span>
            <span className="info-row__value">Workplace Exposure Limits, 4th ed. (2020) — Open Government Licence v3.0, © Crown copyright</span>
          </div>
          <div className="info-row">
            <span className="info-row__label">COSHH 2002</span>
            <span className="info-row__value">SI 2002/2677 via legislation.gov.uk — Open Government Licence v3.0</span>
          </div>
          <div className="info-row">
            <span className="info-row__label">EU CLP / ECHA</span>
            <span className="info-row__value">Regulation (EC) No 1272/2008 Annex VI + ECHA C&amp;L Inventory — EU public works (aggregated via PubChem)</span>
          </div>
          <div className="info-row">
            <span className="info-row__label">PubChem</span>
            <span className="info-row__value">NLM / NIH — public domain (molecular formulas)</span>
          </div>

          <p className="settings-foot">
            EH40 Snap (UK) is an independent app and is not affiliated with, endorsed
            by, or sponsored by the Health and Safety Executive (HSE) or any UK
            government body. Always cross-check critical decisions against the
            published HSE EH40 PDF and current COSHH guidance.
          </p>
        </div>

        {/* How to Use */}
        <div className="settings-section" id="settings-how-to-use">
          <h2 className="settings-heading">How to Use</h2>

          <h3 className="settings-sub">Find a substance</h3>
          <ul className="settings-list">
            <li>
              <strong>Search tab (⌘1).</strong> Type a name, synonym, or CAS number —
              results update as you type (full-text search). Pasting a CAS like
              <code> 71-43-2</code> jumps straight to the substance.
            </li>
            <li>
              <strong>Keyboard navigation.</strong> Use <kbd>↑</kbd> <kbd>↓</kbd> to
              move through results, <kbd>Enter</kbd> to open, <kbd>Esc</kbd> to clear.
            </li>
            <li>
              <strong>Browse carcinogens.</strong> View → Show Carcinogens, or the
              command palette, filters the list to substances flagged with the
              <em> Carc</em> notation.
            </li>
          </ul>

          <h3 className="settings-sub">Read the detail view</h3>
          <ul className="settings-list">
            <li><strong>WEL LTEL / STEL</strong> — long-term (8-hour) and short-term (15-min) workplace exposure limits, in ppm and mg/m³.</li>
            <li><strong>Notations</strong> — <em>Carc</em> (carcinogen), <em>Sen</em> (sensitiser), <em>Sk</em> (skin), <em>BMGV</em> (biological monitoring).</li>
            <li><strong>COSHH cross-reference</strong> — the SI 2002/2677 regulations that apply to this substance (assessment, control, surveillance, etc.).</li>
            <li><strong>GHS hazards</strong> — EU CLP signal word + H-statements when available, with source attribution.</li>
            <li><strong>Copy buttons</strong> — copy the CAS, name, or the full structured detail for pasting into a risk assessment.</li>
          </ul>

          <h3 className="settings-sub">Keep track of what you handle</h3>
          <ul className="settings-list">
            <li><strong>Favourites (⌘6).</strong> Star a substance from the detail view to keep it in your Favourites tab.</li>
            <li><strong>Collections (⌘7).</strong> Group substances by site, project, or process. Add notes per item. Export the collection to PDF or CSV.</li>
            <li><strong>Compare (⌘2).</strong> Pick several substances side-by-side to spot the strictest WEL or shared hazards.</li>
          </ul>

          <h3 className="settings-sub">Calculators</h3>
          <ul className="settings-list">
            <li><strong>TWA Calculator (⌘3).</strong> Enter exposure periods; the app computes the 8-hour time-weighted average against the LTEL and flags overrun.</li>
            <li><strong>Mixture rule.</strong> Same tab — add several substances with their concentrations; the app applies the COSHH Schedule 2a additive rule.</li>
            <li><strong>Unit Converter (⌘4).</strong> ppm ↔ mg/m³ at 25 °C / 1 atm (V<sub>m</sub> = 24.45 L/mol — the HSE EH40 convention).</li>
            <li><strong>SDS draft (⌘5).</strong> Auto-fill Sections 1, 3, 4, 8–11, and 14 from the EH40 record; edit anything before exporting.</li>
          </ul>

          <h3 className="settings-sub">Speed shortcuts</h3>
          <ul className="settings-list">
            <li><kbd>⌘K</kbd> — open the command palette (jump to any tab, run any export, browse carcinogens).</li>
            <li><kbd>⌘1</kbd>–<kbd>⌘7</kbd> — switch between Search, Compare, TWA, Convert, SDS, Favourites, Collections.</li>
            <li><kbd>⌘,</kbd> — open Settings.</li>
            <li><kbd>⌘E</kbd> / <kbd>⌘⇧E</kbd> — export collection to PDF / CSV.</li>
            <li><kbd>⌘C</kbd> on a row — copy the substance name.</li>
            <li>Drag the splitter between the list and the detail pane to resize; <em>View → Reset Splitter</em> snaps it back.</li>
          </ul>

          <h3 className="settings-sub">Export</h3>
          <ul className="settings-list">
            <li><strong>Collection PDF</strong> — A4, branded with HSE EH40 attribution. One substance per page, ready for handover or COSHH file.</li>
            <li><strong>Collection / Compare CSV</strong> — opens cleanly in Excel; all WEL values are numeric, not strings.</li>
            <li><strong>TWA / SDS PDF</strong> — exports the calculator result or the SDS draft with all 16 sections.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function ThemeSwatch({ name }: { name: string }) {
  const swatches: Record<string, { bg: string; dot: string }> = {
    system:        { bg: "#f4f5f7", dot: "#2f6df0" },
    light:         { bg: "#ffffff", dot: "#2f6df0" },
    dark:          { bg: "#1e2023", dot: "#5a8df5" },
    "sky-blue":    { bg: "#c9d3de", dot: "#5c7ba3" },
    "peach-pink":  { bg: "#eac3b7", dot: "#c77f66" },
    "deep-charcoal": { bg: "#0a0808", dot: "#e8b87a" },
    blueberry:     { bg: "#3e4e66", dot: "#b8c9e0" },
  };
  const sw = swatches[name] ?? { bg: "#f4f5f7", dot: "#2f6df0" };
  return (
    <div className="theme-swatch" style={{ background: sw.bg }}>
      <div className="theme-swatch__dot" style={{ background: sw.dot }} />
    </div>
  );
}
