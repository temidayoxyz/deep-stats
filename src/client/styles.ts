export const SECTION_STYLES = `
.dss-section { padding: 24px; max-width: 1180px; margin: 0 auto; color: var(--fg, #e6e6e6); }
.dss-header { margin-bottom: 20px; }
.dss-header h2 { margin: 0 0 6px; font-size: 22px; }
.dss-header p { margin: 0; opacity: .78; }
.dss-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; margin-bottom: 24px; }
.dss-card { padding: 16px; border: 1px solid var(--border, rgba(255,255,255,.12)); border-radius: 12px; background: var(--surface, rgba(255,255,255,.04)); }
.dss-card .label { font-size: 12px; text-transform: uppercase; letter-spacing: .05em; opacity: .7; }
.dss-card .value { font-size: 26px; font-weight: 700; margin-top: 8px; }
.dss-card .sub { margin-top: 6px; font-size: 12px; opacity: .7; }
.dss-panel { margin-bottom: 24px; padding: 18px; border: 1px solid var(--border, rgba(255,255,255,.12)); border-radius: 12px; background: var(--surface, rgba(255,255,255,.04)); }
.dss-panel h3 { margin: 0 0 14px; font-size: 16px; }
.dss-timeline { display: flex; align-items: end; gap: 6px; min-height: 150px; padding: 8px 0; overflow-x: auto; }
.dss-bar-wrap { display: flex; flex-direction: column; align-items: center; min-width: 28px; }
.dss-bar { width: 18px; border-radius: 4px 4px 0 0; background: linear-gradient(180deg, #6ea8fe, #247bbf); }
.dss-bar-label { font-size: 10px; margin-top: 6px; writing-mode: vertical-rl; transform: rotate(180deg); max-height: 48px; overflow: hidden; white-space: nowrap; }
.dss-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.dss-table th, .dss-table td { padding: 8px 6px; border-bottom: 1px solid var(--border, rgba(255,255,255,.08)); text-align: left; }
.dss-table th { font-size: 12px; text-transform: uppercase; opacity: .7; }
.dss-cpu-bars { display: flex; align-items: end; gap: 3px; height: 80px; overflow-x: auto; padding: 4px 0; }
.dss-cpu-bar { width: 6px; border-radius: 3px 3px 0 0; background: #52c41a; }
.dss-cpu-meta { display: flex; gap: 18px; flex-wrap: wrap; margin-top: 10px; font-size: 13px; opacity: .85; }
.dss-note { margin-top: 8px; font-size: 12px; opacity: .65; }
.dss-empty { opacity: .7; padding: 12px 0; }
`
