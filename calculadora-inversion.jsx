import React, { useState, useMemo } from "react";
import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Plus, Trash2, Landmark, Percent, LineChart, Search, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";

// ---------- helpers ----------
const fmtEUR = (n) =>
  new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(Math.round(n || 0));

const uid = () => Math.random().toString(36).slice(2, 9);

const INDEX_COLORS = ["#D4AF37", "#4FB3A6", "#C9576B", "#7B9ACC", "#B98AC9", "#8FBF6B"];

const RATE_PRESETS = [
  { name: "MSCI World", rate: 8 },
  { name: "S&P 500", rate: 9 },
  { name: "Emergentes", rate: 6 },
  { name: "Nasdaq 100", rate: 11 },
];

const newPhase = (from, to, monthly = 200) => ({ id: uid(), from, to, monthly });

const newIndex = (name, years, color) => ({
  id: uid(),
  name,
  color,
  initial: 0,
  rate: 7,
  phases: [newPhase(1, years, 200)],
  analyzing: false,
  analysis: null,
  analysisError: null,
});

// Extracts the first well-formed JSON object from a string by matching
// braces, instead of a greedy regex that can grab trailing garbage or fail
// on truncated output.
function extractJsonObject(text) {
  const start = text.indexOf("{");
  if (start === -1) return null;
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null; // never closed -> likely truncated
}

// Calls the Anthropic API (with web search) to look up a fund/index by name,
// find how long it has public track record, and compute its historical
// average annual return since inception.
async function lookupFundReturn(fundName) {
  const prompt = `Eres un analista financiero especializado en fondos indexados españoles, muchos de ellos distribuidos por MyInvestor.

Busca información pública y fiable sobre el fondo o índice: "${fundName}".

Determina:
1. El nombre oficial completo del fondo/índice (corrige o completa el nombre si el usuario lo escribió de forma incompleta o con erratas).
2. El año desde el que hay datos históricos de rentabilidad disponibles (normalmente su fecha de lanzamiento o el inicio del índice que replica).
3. La rentabilidad media anual (anualizada, tipo CAGR) desde ese año hasta el dato más reciente disponible.
4. Una fuente breve (proveedor del dato o entidad).

Importante: haz como máximo 2 búsquedas web. No expliques tu razonamiento ni el proceso de búsqueda. Responde ÚNICAMENTE con un objeto JSON válido y compacto, sin texto adicional antes o después, sin markdown, con esta forma exacta:
{"encontrado": true, "nombre_oficial": "string", "anio_inicio_datos": 2013, "rentabilidad_media_anual": 7.4, "fuente": "string breve", "nota": "string breve, máx 140 caracteres"}

Si no encuentras el fondo con suficiente fiabilidad, responde:
{"encontrado": false, "nota": "breve explicación de por qué no se ha podido determinar"}`;

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      messages: [{ role: "user", content: prompt }],
      tools: [{ type: "web_search_20250305", name: "web_search" }],
    }),
  });

  if (!response.ok) {
    throw new Error("api_error");
  }
  const data = await response.json();

  const textBlocks = (data.content || [])
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("\n");

  const cleaned = textBlocks.replace(/```json|```/g, "").trim();
  const jsonStr = extractJsonObject(cleaned);

  if (!jsonStr) {
    // Ran out of budget mid-search (common when a fund needs several
    // searches to pin down) rather than a real failure.
    if (data.stop_reason === "max_tokens" || !cleaned) {
      throw new Error("truncated");
    }
    throw new Error("no_json");
  }

  try {
    return JSON.parse(jsonStr);
  } catch {
    throw new Error("bad_json");
  }
}

export default function InvestmentLedger() {
  const [years, setYears] = useState(20);
  const [indices, setIndices] = useState(() => [
    { ...newIndex("Vanguard Global Stock Index Fund EUR Acc", 20, INDEX_COLORS[0]), initial: 5000 },
    { ...newIndex("Vanguard Emerging Markets Stock Index Fund EUR Acc", 20, INDEX_COLORS[1]), initial: 2000, rate: 6 },
  ]);
  const [inflation, setInflation] = useState(() =>
    Array.from({ length: 20 }, (_, i) => ({ year: i + 1, rate: 2.8, real: false }))
  );
  const [avgRateInput, setAvgRateInput] = useState(2.8);

  const syncInflation = (n) => {
    setInflation((prev) => {
      if (n === prev.length) return prev;
      if (n < prev.length) return prev.slice(0, n);
      const extra = Array.from({ length: n - prev.length }, (_, i) => ({
        year: prev.length + i + 1,
        rate: avgRateInput,
        real: false,
      }));
      return [...prev, ...extra];
    });
  };

  const handleYears = (v) => {
    const n = Math.max(1, Math.min(60, Math.round(v) || 1));
    setYears(n);
    syncInflation(n);
  };

  const addIndex = () => {
    setIndices((idxs) => [
      ...idxs,
      newIndex(`Índice ${idxs.length + 1}`, years, INDEX_COLORS[idxs.length % INDEX_COLORS.length]),
    ]);
  };
  const removeIndex = (id) => setIndices((idxs) => idxs.filter((i) => i.id !== id));
  const updateIndex = (id, field, val) =>
    setIndices((idxs) => idxs.map((i) => (i.id === id ? { ...i, [field]: val } : i)));

  const updateIndexName = (id, val) =>
    setIndices((idxs) =>
      idxs.map((i) => (i.id === id ? { ...i, name: val, analysis: null, analysisError: null } : i))
    );

  const addPhase = (indexId) =>
    setIndices((idxs) =>
      idxs.map((i) => {
        if (i.id !== indexId) return i;
        const lastTo = i.phases.length ? i.phases[i.phases.length - 1].to : 0;
        const from = Math.min(Number(lastTo) + 1, years);
        return { ...i, phases: [...i.phases, newPhase(from, years)] };
      })
    );
  const removePhase = (indexId, phaseId) =>
    setIndices((idxs) =>
      idxs.map((i) => (i.id !== indexId ? i : { ...i, phases: i.phases.filter((p) => p.id !== phaseId) }))
    );
  const updatePhase = (indexId, phaseId, field, val) =>
    setIndices((idxs) =>
      idxs.map((i) =>
        i.id !== indexId
          ? i
          : { ...i, phases: i.phases.map((p) => (p.id === phaseId ? { ...p, [field]: val } : p)) }
      )
    );

  const analyzeIndex = async (indexId) => {
    const target = indices.find((i) => i.id === indexId);
    if (!target || !target.name?.trim()) return;
    setIndices((idxs) =>
      idxs.map((i) => (i.id === indexId ? { ...i, analyzing: true, analysisError: null } : i))
    );
    try {
      const result = await lookupFundReturn(target.name.trim());
      if (!result.encontrado) {
        setIndices((idxs) =>
          idxs.map((i) =>
            i.id === indexId
              ? { ...i, analyzing: false, analysisError: result.nota || "No se ha encontrado el fondo." }
              : i
          )
        );
        return;
      }
      setIndices((idxs) =>
        idxs.map((i) =>
          i.id === indexId
            ? {
                ...i,
                analyzing: false,
                analysisError: null,
                name: result.nombre_oficial || i.name,
                rate: typeof result.rentabilidad_media_anual === "number" ? result.rentabilidad_media_anual : i.rate,
                analysis: {
                  sinceYear: result.anio_inicio_datos,
                  source: result.fuente,
                  note: result.nota,
                },
              }
            : i
        )
      );
    } catch (err) {
      const messages = {
        truncated:
          "La búsqueda necesitó más pasos de los que caben en una respuesta. Prueba con el nombre exacto del fondo (gestora + índice), suele encontrarlo a la primera.",
        no_json: "No se ha podido interpretar la respuesta. Inténtalo de nuevo.",
        bad_json: "La respuesta llegó incompleta. Inténtalo de nuevo en unos segundos.",
        api_error: "No se pudo contactar con el servicio de análisis. Inténtalo de nuevo.",
      };
      const msg = messages[err?.message] || "Error al analizar el fondo. Inténtalo de nuevo.";
      setIndices((idxs) =>
        idxs.map((i) => (i.id === indexId ? { ...i, analyzing: false, analysisError: msg } : i))
      );
    }
  };

  const updateInflationYear = (idx, val) =>
    setInflation((inf) => inf.map((row, i) => (i === idx ? { ...row, rate: val, real: true } : row)));
  const applyAverageToEstimates = () =>
    setInflation((inf) => inf.map((row) => (row.real ? row : { ...row, rate: avgRateInput })));

  const monthlyForYear = (phases, y) => {
    const ph = phases.find((p) => y >= Number(p.from) && y <= Number(p.to));
    return ph ? Number(ph.monthly) || 0 : 0;
  };

  const { yearly, totals, perIndexFinal } = useMemo(() => {
    const perIndexYearly = indices.map((idx) => {
      const monthlyReturn = Math.pow(1 + Number(idx.rate) / 100, 1 / 12) - 1;
      let balance = Number(idx.initial) || 0;
      let contributed = Number(idx.initial) || 0;
      const rows = [];
      for (let y = 1; y <= years; y++) {
        const monthly = monthlyForYear(idx.phases, y);
        for (let m = 0; m < 12; m++) {
          balance *= 1 + monthlyReturn;
          balance += monthly;
          contributed += monthly;
        }
        rows.push({ balance, contributed });
      }
      return { id: idx.id, name: idx.name, color: idx.color, rows };
    });

    let cumInflation = 1;
    const rows = [];
    for (let y = 1; y <= years; y++) {
      const nominal = perIndexYearly.reduce((s, ix) => s + ix.rows[y - 1].balance, 0);
      const contributed = perIndexYearly.reduce((s, ix) => s + ix.rows[y - 1].contributed, 0);
      const infRow = inflation[y - 1];
      const infRate = infRow ? Number(infRow.rate) / 100 : 0;
      cumInflation *= 1 + infRate;
      const real = nominal / cumInflation;
      const realContributed = contributed / cumInflation;
      rows.push({ year: y, nominal, real, contributed, gainReal: real - realContributed });
    }

    const last = rows[rows.length - 1] || { nominal: 0, real: 0, contributed: 0 };
    const perIndexFinal = perIndexYearly.map((ix) => ({
      id: ix.id,
      name: ix.name,
      color: ix.color,
      nominal: ix.rows[ix.rows.length - 1]?.balance || 0,
      contributed: ix.rows[ix.rows.length - 1]?.contributed || 0,
    }));

    return { yearly: rows, totals: last, perIndexFinal };
  }, [indices, years, inflation]);

  const chartData = yearly.map((r) => ({
    year: `Año ${r.year}`,
    Nominal: Math.round(r.nominal),
    Real: Math.round(r.real),
    Aportado: Math.round(r.contributed),
  }));

  return (
    <div style={styles.page}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=IBM+Plex+Mono:wght@400;500;600&family=Inter:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        .ledger-input {
          background: #171E24; border: 1px solid #2A333B; color: #EDEAE3;
          font-family: 'IBM Plex Mono', monospace; padding: 8px 10px;
          border-radius: 4px; width: 100%; font-size: 14px;
        }
        .ledger-input:focus { outline: none; border-color: #C9A227; }
        .ghost-btn {
          background: transparent; border: 1px dashed #3A4650; color: #9AA5AC;
          font-family: 'Inter', sans-serif; font-size: 13px; padding: 8px 12px;
          border-radius: 4px; cursor: pointer; display: flex; align-items: center; gap: 6px;
        }
        .ghost-btn:hover { border-color: #C9A227; color: #C9A227; }
        .icon-btn { background: transparent; border: none; color: #6B7684; cursor: pointer; padding: 4px; }
        .icon-btn:hover { color: #C9576B; }
        .icon-btn:disabled { opacity: 0.3; cursor: not-allowed; }
        .preset-chip {
          background: #1B2229; border: 1px solid #2A333B; color: #9AA5AC;
          font-family: 'IBM Plex Mono', monospace; font-size: 11px; padding: 4px 8px;
          border-radius: 999px; cursor: pointer;
        }
        .preset-chip:hover { border-color: #C9A227; color: #C9A227; }
        .name-input {
          background: transparent; border: none; border-bottom: 1px solid transparent;
          color: #EDEAE3; font-family: 'Fraunces', serif; font-size: 15.5px; font-weight: 500;
          padding: 2px 0; width: 100%;
        }
        .name-input:focus { outline: none; border-bottom: 1px solid #C9A227; }
        table.ledger { border-collapse: collapse; width: 100%; }
        table.ledger th {
          font-family: 'Inter', sans-serif; font-size: 11px; letter-spacing: 0.06em;
          text-transform: uppercase; color: #6B7684; text-align: right; padding: 8px 10px;
          border-bottom: 1px solid #2A333B; position: sticky; top: 0; background: #171E24;
        }
        table.ledger th:first-child, table.ledger td:first-child { text-align: left; }
        table.ledger td {
          font-family: 'IBM Plex Mono', monospace; font-size: 13px; text-align: right;
          padding: 7px 10px; border-bottom: 1px solid #1E262D; color: #C7CDD2;
        }
        table.ledger tr:hover td { background: #181F26; }
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-thumb { background: #2A333B; border-radius: 4px; }
        .spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .app-grid { display: grid; grid-template-columns: 360px 1fr; gap: 20px; max-width: 1140px; margin: 0 auto; }
        .hero-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        @media (max-width: 780px) {
          .app-grid { grid-template-columns: 1fr; }
          .hero-row { grid-template-columns: 1fr; }
          .inflation-grid { grid-template-columns: repeat(3, 1fr) !important; }
        }
      `}</style>

      <header style={styles.header}>
        <div style={styles.eyebrow}>LIBRO MAYOR · INTERÉS COMPUESTO</div>
        <h1 style={styles.h1}>Calculadora de inversión a largo plazo</h1>
        <p style={styles.subhead}>
          Define tus propios índices (MyInvestor u otros), cuánto metes en
          cada uno cada mes y por cuántas fases, y compara el resultado
          nominal contra el valor real descontando inflación.
        </p>
      </header>

      <div className="app-grid">
        <section style={styles.panel}>
          <PanelTitle icon={<Landmark size={15} />} text="Horizonte" />
          <Field label="Duración (años)">
            <input
              className="ledger-input"
              type="number"
              min={1}
              max={60}
              value={years}
              onChange={(e) => handleYears(e.target.value)}
            />
          </Field>

          <div style={styles.divider} />

          <PanelTitle icon={<LineChart size={15} />} text="Tus índices" />
          <p style={styles.hint}>
            Añade cada índice/fondo indexado en el que inviertes (por ejemplo,
            los que tienes contratados en MyInvestor). Escribe el nombre y
            pulsa "Buscar" para que el nombre oficial y la rentabilidad media
            anual histórica se rellenen solos; luego ajusta el capital y las
            fases de aportación mensual a tu gusto.
          </p>

          {indices.map((idx, n) => (
            <div key={idx.id} style={{ ...styles.indexCard, borderLeft: `3px solid ${idx.color}` }}>
              <div style={styles.indexHeaderRow}>
                <input
                  className="name-input"
                  value={idx.name}
                  onChange={(e) => updateIndexName(idx.id, e.target.value)}
                  placeholder={`Índice ${n + 1}`}
                />
                <button
                  className="icon-btn"
                  onClick={() => removeIndex(idx.id)}
                  disabled={indices.length === 1}
                  title="Eliminar índice"
                >
                  <Trash2 size={15} />
                </button>
              </div>

              <button
                className="ghost-btn"
                onClick={() => analyzeIndex(idx.id)}
                disabled={idx.analyzing || !idx.name?.trim()}
                style={{ marginBottom: 10, fontSize: 12 }}
              >
                {idx.analyzing ? (
                  <>
                    <Loader2 size={13} className="spin" /> Buscando rentabilidad histórica…
                  </>
                ) : (
                  <>
                    <Search size={13} /> Buscar nombre y rentabilidad media del fondo
                  </>
                )}
              </button>

              {idx.analysis && !idx.analyzing && (
                <div style={styles.analysisBox}>
                  <div style={styles.analysisTitle}>
                    <CheckCircle2 size={13} color="#4FB3A6" />
                    Media anual desde {idx.analysis.sinceYear || "el origen"}: {idx.rate}%
                  </div>
                  {idx.analysis.note && <div style={styles.analysisNote}>{idx.analysis.note}</div>}
                  {idx.analysis.source && <div style={styles.analysisSource}>Fuente: {idx.analysis.source}</div>}
                </div>
              )}
              {idx.analysisError && !idx.analyzing && (
                <div style={{ ...styles.analysisBox, borderColor: "#4A2E33" }}>
                  <div style={{ ...styles.analysisTitle, color: "#D98A94" }}>
                    <AlertTriangle size={13} color="#D98A94" />
                    {idx.analysisError}
                  </div>
                </div>
              )}

              <div style={styles.twoCol}>
                <Field label="Capital inicial">
                  <div style={styles.inputRow}>
                    <span style={styles.prefix}>€</span>
                    <input
                      className="ledger-input"
                      type="number"
                      min={0}
                      value={idx.initial}
                      onChange={(e) => updateIndex(idx.id, "initial", e.target.value)}
                    />
                  </div>
                </Field>
                <Field label="Rentabilidad anual">
                  <div style={styles.inputRow}>
                    <input
                      className="ledger-input"
                      type="number"
                      step="0.1"
                      value={idx.rate}
                      onChange={(e) => updateIndex(idx.id, "rate", e.target.value)}
                    />
                    <span style={styles.suffix}>%</span>
                  </div>
                </Field>
              </div>

              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                {RATE_PRESETS.map((f) => (
                  <button
                    key={f.name}
                    className="preset-chip"
                    onClick={() => updateIndex(idx.id, "rate", f.rate)}
                    title={`Usar ${f.rate}% (referencia orientativa)`}
                  >
                    {f.name} · {f.rate}%
                  </button>
                ))}
              </div>

              <label style={{ ...styles.fieldLabel, marginBottom: 6 }}>Fases de aportación mensual</label>
              {idx.phases.map((ph) => (
                <div key={ph.id} style={styles.phaseRow}>
                  <div style={styles.phaseYears}>
                    <input
                      className="ledger-input"
                      type="number"
                      min={1}
                      max={years}
                      value={ph.from}
                      onChange={(e) => updatePhase(idx.id, ph.id, "from", e.target.value)}
                      style={{ width: 48 }}
                    />
                    <span style={styles.arrowSep}>→</span>
                    <input
                      className="ledger-input"
                      type="number"
                      min={1}
                      max={years}
                      value={ph.to}
                      onChange={(e) => updatePhase(idx.id, ph.id, "to", e.target.value)}
                      style={{ width: 48 }}
                    />
                  </div>
                  <div style={styles.inputRow}>
                    <span style={styles.prefix}>€</span>
                    <input
                      className="ledger-input"
                      type="number"
                      min={0}
                      value={ph.monthly}
                      onChange={(e) => updatePhase(idx.id, ph.id, "monthly", e.target.value)}
                    />
                    <span style={styles.suffix}>/mes</span>
                  </div>
                  <button
                    className="icon-btn"
                    onClick={() => removePhase(idx.id, ph.id)}
                    disabled={idx.phases.length === 1}
                    title="Eliminar fase"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              <button className="ghost-btn" onClick={() => addPhase(idx.id)}>
                <Plus size={13} /> Añadir fase
              </button>
            </div>
          ))}
          <button className="ghost-btn" onClick={addIndex} style={{ width: "100%", justifyContent: "center" }}>
            <Plus size={14} /> Añadir índice
          </button>

          <div style={styles.divider} />

          <PanelTitle icon={<Percent size={15} />} text="Inflación por año" />
          <p style={styles.hint}>
            Empieza con una estimación media y sustitúyela por el IPC real en
            cuanto se publique cada año. Las filas editadas se marcan como{" "}
            <span style={{ color: "#4FB3A6" }}>dato real</span>.
          </p>
          <div style={styles.inputRow}>
            <input
              className="ledger-input"
              type="number"
              step="0.1"
              value={avgRateInput}
              onChange={(e) => setAvgRateInput(Number(e.target.value))}
              style={{ maxWidth: 90 }}
            />
            <span style={styles.suffix}>% media</span>
            <button className="ghost-btn" onClick={applyAverageToEstimates} style={{ marginLeft: 8 }}>
              Aplicar a años sin dato real
            </button>
          </div>
          <div className="inflation-grid" style={styles.inflationGrid}>
            {inflation.map((row, i) => (
              <div key={row.year} style={styles.inflationCell}>
                <span style={{ ...styles.inflationYearLabel, color: row.real ? "#4FB3A6" : "#6B7684" }}>
                  A{row.year}
                </span>
                <input
                  className="ledger-input"
                  type="number"
                  step="0.1"
                  value={row.rate}
                  onChange={(e) => updateInflationYear(i, e.target.value)}
                  style={{ padding: "5px 6px", fontSize: 12, borderColor: row.real ? "#3E6E63" : "#2A333B" }}
                />
              </div>
            ))}
          </div>
        </section>

        <section style={styles.resultsCol}>
          <div className="hero-row" style={styles.heroRow}>
            <div style={styles.heroCard}>
              <div style={styles.heroLabel}>Valor nominal final</div>
              <div style={{ ...styles.heroNumber, color: "#D4AF37" }}>{fmtEUR(totals.nominal)}</div>
              <div style={styles.heroSub}>
                Aportado: {fmtEUR(totals.contributed)} · Ganancia: {fmtEUR(totals.nominal - totals.contributed)}
              </div>
            </div>
            <div style={styles.heroCard}>
              <div style={styles.heroLabel}>Valor real (poder adquisitivo hoy)</div>
              <div style={{ ...styles.heroNumber, color: "#4FB3A6" }}>{fmtEUR(totals.real)}</div>
              <div style={styles.heroSub}>Erosión por inflación: {fmtEUR(totals.nominal - totals.real)}</div>
            </div>
          </div>

          <div style={styles.chartPanel}>
            <div style={styles.chartTitleRow}>
              <span style={styles.chartTitle}>Evolución nominal vs. real (todos los índices)</span>
              <Legend />
            </div>
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gapFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#D4AF37" stopOpacity={0.12} />
                    <stop offset="100%" stopColor="#4FB3A6" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#232B33" vertical={false} />
                <XAxis
                  dataKey="year"
                  tick={{ fill: "#6B7684", fontSize: 11, fontFamily: "IBM Plex Mono" }}
                  interval={Math.max(0, Math.floor(years / 8))}
                  axisLine={{ stroke: "#2A333B" }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                  tick={{ fill: "#6B7684", fontSize: 11, fontFamily: "IBM Plex Mono" }}
                  axisLine={false}
                  tickLine={false}
                  width={44}
                />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="Nominal" stroke="none" fill="url(#gapFill)" />
                <Line type="monotone" dataKey="Aportado" stroke="#6B7684" strokeWidth={1.5} strokeDasharray="3 3" dot={false} />
                <Line type="monotone" dataKey="Real" stroke="#4FB3A6" strokeWidth={2.5} dot={false} />
                <Line type="monotone" dataKey="Nominal" stroke="#D4AF37" strokeWidth={2.5} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <div style={styles.tablePanel}>
            <div style={styles.chartTitle}>Desglose por índice (año {years})</div>
            <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
              {perIndexFinal.map((ix) => (
                <div key={ix.id} style={styles.breakdownRow}>
                  <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: ix.color, display: "inline-block" }} />
                    {ix.name || "Sin nombre"}
                  </span>
                  <span style={styles.breakdownNums}>
                    <span style={{ color: "#6B7684" }}>Aportado {fmtEUR(ix.contributed)}</span>
                    <span style={{ color: "#D4AF37" }}>{fmtEUR(ix.nominal)}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div style={styles.tablePanel}>
            <div style={styles.chartTitle}>Detalle año a año (total cartera)</div>
            <div style={{ maxHeight: 320, overflowY: "auto", marginTop: 10 }}>
              <table className="ledger">
                <thead>
                  <tr>
                    <th>Año</th>
                    <th>Aportado</th>
                    <th>Nominal</th>
                    <th>Real</th>
                    <th>Ganancia real</th>
                  </tr>
                </thead>
                <tbody>
                  {yearly.map((r) => (
                    <tr key={r.year}>
                      <td>{r.year}</td>
                      <td>{fmtEUR(r.contributed)}</td>
                      <td style={{ color: "#D4AF37" }}>{fmtEUR(r.nominal)}</td>
                      <td style={{ color: "#4FB3A6" }}>{fmtEUR(r.real)}</td>
                      <td style={{ color: r.gainReal >= 0 ? "#4FB3A6" : "#C9576B" }}>{fmtEUR(r.gainReal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
      <footer style={styles.footer}>
        Cada índice se capitaliza mensualmente con su propia rentabilidad
        esperada. La inflación es una única serie global y se aplica de forma
        acumulada año a año sobre el valor nominal total de la cartera. La
        búsqueda de rentabilidad histórica usa búsqueda web y puede
        equivocarse o no encontrar el fondo: revisa siempre el dato antes de
        confiar en él. Herramienta orientativa, no constituye asesoramiento
        financiero.
      </footer>
    </div>
  );
}

function PanelTitle({ icon, text }) {
  return (
    <div style={styles.panelTitle}>
      {icon}
      <span>{text}</span>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div style={{ marginBottom: 10 }}>
      <label style={styles.fieldLabel}>{label}</label>
      {children}
    </div>
  );
}

function Legend() {
  const items = [
    { c: "#D4AF37", l: "Nominal" },
    { c: "#4FB3A6", l: "Real" },
    { c: "#6B7684", l: "Aportado" },
  ];
  return (
    <div style={{ display: "flex", gap: 12 }}>
      {items.map((it) => (
        <span key={it.l} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11.5, color: "#9AA5AC", fontFamily: "Inter, sans-serif" }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, background: it.c, display: "inline-block" }} />
          {it.l}
        </span>
      ))}
    </div>
  );
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div style={styles.tooltip}>
      <div style={styles.tooltipYear}>{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} style={styles.tooltipRow}>
          <span style={{ color: p.color }}>{p.dataKey}</span>
          <span>{fmtEUR(p.value)}</span>
        </div>
      ))}
    </div>
  );
}

const styles = {
  page: { minHeight: "100vh", background: "#12171B", color: "#EDEAE3", fontFamily: "'Inter', sans-serif", padding: "28px 20px 60px" },
  header: { maxWidth: 1140, margin: "0 auto 28px" },
  eyebrow: { fontFamily: "'IBM Plex Mono', monospace", fontSize: 11.5, letterSpacing: "0.14em", color: "#D4AF37", marginBottom: 10 },
  h1: { fontFamily: "'Fraunces', serif", fontWeight: 500, fontSize: "clamp(26px, 4vw, 38px)", margin: "0 0 8px", lineHeight: 1.15 },
  subhead: { color: "#9AA5AC", fontSize: 14.5, maxWidth: 620, lineHeight: 1.5, margin: 0 },
  panel: { background: "#171E24", border: "1px solid #232B33", borderRadius: 8, padding: 20, alignSelf: "start" },
  panelTitle: { display: "flex", alignItems: "center", gap: 8, fontFamily: "'Fraunces', serif", fontSize: 15.5, fontWeight: 500, color: "#EDEAE3", marginBottom: 14 },
  fieldLabel: { display: "block", fontSize: 12, color: "#9AA5AC", marginBottom: 6 },
  inputRow: { display: "flex", alignItems: "center", gap: 6 },
  prefix: { color: "#6B7684", fontFamily: "IBM Plex Mono, monospace", fontSize: 13 },
  suffix: { color: "#6B7684", fontFamily: "IBM Plex Mono, monospace", fontSize: 12, whiteSpace: "nowrap" },
  divider: { height: 1, background: "#232B33", margin: "18px 0" },
  hint: { fontSize: 12, color: "#6B7684", lineHeight: 1.5, marginTop: -4, marginBottom: 12 },
  indexCard: { background: "#12171B", borderRadius: 6, padding: "12px 14px", marginBottom: 14 },
  indexHeaderRow: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10 },
  twoCol: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 },
  phaseRow: { display: "flex", alignItems: "center", gap: 8, marginBottom: 8, background: "#171E24", padding: "8px 8px", borderRadius: 6, border: "1px solid #1E262D" },
  phaseYears: { display: "flex", alignItems: "center", gap: 4, flexShrink: 0 },
  arrowSep: { color: "#6B7684", fontSize: 12 },
  inflationGrid: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginTop: 12 },
  inflationCell: { display: "flex", flexDirection: "column", gap: 3 },
  inflationYearLabel: { fontFamily: "IBM Plex Mono, monospace", fontSize: 10.5 },
  resultsCol: { display: "flex", flexDirection: "column", gap: 18 },
  heroRow: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 },
  heroCard: { background: "#171E24", border: "1px solid #232B33", borderRadius: 8, padding: "18px 20px" },
  heroLabel: { fontSize: 12, color: "#9AA5AC", marginBottom: 6 },
  heroNumber: { fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600, fontSize: "clamp(22px, 3vw, 30px)" },
  heroSub: { fontSize: 12, color: "#6B7684", marginTop: 8, fontFamily: "IBM Plex Mono, monospace" },
  chartPanel: { background: "#171E24", border: "1px solid #232B33", borderRadius: 8, padding: "18px 18px 8px" },
  chartTitleRow: { display: "flex", justifyContent: "space-between", alignItems: "center" },
  chartTitle: { fontFamily: "'Fraunces', serif", fontSize: 15.5, fontWeight: 500 },
  tablePanel: { background: "#171E24", border: "1px solid #232B33", borderRadius: 8, padding: 18 },
  analysisBox: { background: "#171E24", border: "1px solid #2E4A44", borderRadius: 6, padding: "8px 10px", marginBottom: 10 },
  analysisTitle: { display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontFamily: "'IBM Plex Mono', monospace", color: "#EDEAE3" },
  analysisNote: { fontSize: 11.5, color: "#9AA5AC", marginTop: 4, lineHeight: 1.4 },
  analysisSource: { fontSize: 10.5, color: "#6B7684", marginTop: 4, fontFamily: "'IBM Plex Mono', monospace" },
  breakdownRow: { display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, fontFamily: "'IBM Plex Mono', monospace", padding: "6px 0", borderBottom: "1px solid #1E262D" },
  breakdownNums: { display: "flex", gap: 14 },
  tooltip: { background: "#0F1418", border: "1px solid #2A333B", borderRadius: 6, padding: "8px 10px", fontFamily: "'IBM Plex Mono', monospace", fontSize: 12 },
  tooltipYear: { color: "#9AA5AC", marginBottom: 4 },
  tooltipRow: { display: "flex", justifyContent: "space-between", gap: 16, color: "#EDEAE3" },
  footer: { maxWidth: 1140, margin: "26px auto 0", fontSize: 11.5, color: "#4E5860", lineHeight: 1.6 },
};
