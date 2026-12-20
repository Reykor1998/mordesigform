/* MorDesigForm v1.1 · app.js
   Interfaz: estado, pestañas, tablas, gráficos (Plotly), proyectos, Excel e informes PDF.
   Licencia MIT. */
"use strict";

// =========================================================================
// 5. ESTADO GLOBAL Y UTILIDADES DE INTERFAZ
// =========================================================================
const appState = {
  ingredients: [
    { name: "Componente_A", min: 0.0, max: 1.0 },
    { name: "Componente_B", min: 0.0, max: 1.0 },
    { name: "Componente_C", min: 0.0, max: 1.0 }
  ],
  processVars: [],
  responses: [],
  optIncludedResponses: [],
  savedGoalSpecs: {},
  doe: null,
  rows: [],
  models: {},
  modelErrors: {},
  designSettings: null,
  fds: null,
  topSolutions: [],
  optSpecsUsed: {},
  confirmationRows: []
};

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

// Para atributos value de campos numéricos: solo números (nunca texto de un archivo externo)
function numAttr(v) {
  if (v === null || v === undefined || v === "") return "";
  const n = Number(v);
  return Number.isFinite(n) ? String(n) : "";
}

function fmtP(p) {
  if (typeof p !== "number" || !isFinite(p)) return p;
  return p < 0.0001 ? "< 0.0001" : p.toFixed(4);
}

// =========================================================================
// 6. GESTIÓN DE COMPONENTES Y VARIABLES DE PROCESO
// =========================================================================
function renderIngredientsTable() {
  const tbody = document.getElementById("ingredients-tbody");
  const letters = "ABCDEFGHIJ";
  tbody.innerHTML = appState.ingredients.map((ing, idx) => {
    const delta = Math.max(0, Number(ing.max) - Number(ing.min));
    return `
      <tr>
        <td class="font-bold text-indigo-700">${letters[idx] || idx + 1}</td>
        <td class="text-left">
          <input type="text" maxlength="60" aria-label="Nombre del componente" value="${escapeHtml(ing.name)}" oninput="updateIngredient(${idx}, 'name', this.value)"
                 class="w-full min-w-[110px] rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-800" />
        </td>
        <td>
          <input type="number" step="any" min="0" value="${numAttr(ing.min)}" oninput="updateIngredient(${idx}, 'min', this.value)"
                 class="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs font-mono-code text-center" />
        </td>
        <td>
          <input type="number" step="any" min="0" value="${numAttr(ing.max)}" oninput="updateIngredient(${idx}, 'max', this.value)"
                 class="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs font-mono-code text-center" />
        </td>
        <td class="font-mono-code text-xs text-slate-600">${delta.toFixed(3)}</td>
        <td>
          <button type="button" aria-label="Quitar componente" title="Quitar componente" onclick="removeIngredientRow(${idx})" class="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs cursor-pointer">✕</button>
        </td>
      </tr>
    `;
  }).join("");

  document.getElementById("num-components").value = String(Math.min(10, Math.max(3, appState.ingredients.length)));
  updateBoundsValidation();
  populateSliceSelector();
}

function updateIngredient(idx, field, val) {
  if (field === "name") {
    appState.ingredients[idx].name = val;
    populateSliceSelector();
  } else {
    appState.ingredients[idx][field] = parseFloat(val) || 0;
    const row = document.getElementById("ingredients-tbody").children[idx];
    if (row) {
      const delta = Math.max(0, appState.ingredients[idx].max - appState.ingredients[idx].min);
      row.children[4].textContent = delta.toFixed(3);
    }
    updateBoundsValidation();
  }
}

function addIngredientRow() {
  if (appState.ingredients.length >= 10) {
    showToast(L("Máximo 10 componentes permitidos.", "Maximum 10 components allowed."), true);
    return;
  }
  const total = parseFloat(document.getElementById("mixture-total").value) || 1.0;
  appState.ingredients.push({ name: nextComponentName(), min: 0, max: total });
  renderIngredientsTable();
}

function nextComponentName() {
  const used = new Set(appState.ingredients.map(i => String(i.name).trim().toLowerCase()));
  for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") { const n = `Componente_${ch}`; if (!used.has(n.toLowerCase())) return n; }
  return `Componente_${appState.ingredients.length + 1}`;
}

function removeIngredientRow(idx) {
  if (appState.ingredients.length <= 3) {
    showToast(L("Un diseño de mezclas requiere al menos 3 componentes.", "A mixture design requires at least 3 components."), true);
    return;
  }
  appState.ingredients.splice(idx, 1);
  renderIngredientsTable();
}

function syncComponentCount(targetStr) {
  const target = parseInt(targetStr, 10);
  const total = parseFloat(document.getElementById("mixture-total").value) || 1.0;
  while (appState.ingredients.length < target) {
    appState.ingredients.push({ name: nextComponentName(), min: 0, max: total });
  }
  while (appState.ingredients.length > target && appState.ingredients.length > 3) {
    appState.ingredients.pop();
  }
  renderIngredientsTable();
}

function updateBoundsValidation() {
  const total = parseFloat(document.getElementById("mixture-total").value) || 1.0;
  const sumMin = appState.ingredients.reduce((s, c) => s + Number(c.min), 0);
  const sumMax = appState.ingredients.reduce((s, c) => s + Number(c.max), 0);
  const valid = sumMin <= total + 1e-6 && sumMax >= total - 1e-6 && appState.ingredients.every(c => c.min >= 0 && c.min <= c.max && c.max <= total + 1e-6);

  const box = document.getElementById("bounds-status-box");
  box.innerHTML = `
    <div class="flex flex-wrap gap-3 text-slate-700 font-medium">
      <span><strong>q:</strong> ${appState.ingredients.length}</span>
      <span class="font-mono-code"><strong>Σ Lᵢ:</strong> ${sumMin.toFixed(4)}</span>
      <span class="font-mono-code"><strong>Σ Uᵢ:</strong> ${sumMax.toFixed(4)}</span>
    </div>
    <span class="font-bold ${valid ? "text-emerald-700" : "text-rose-600"}">
      ${valid ? `✓ Restricciones válidas (Acotan ${total})` : `✕ Ajusta límites para acotar ${total}`}
    </span>
  `;
}

function renderProcessVars() {
  const wrap = document.getElementById("process-vars-container");
  if (!appState.processVars.length) {
    wrap.innerHTML = `<span class="text-slate-400 italic">Sin variables de proceso configuradas.</span>`;
    return;
  }
  wrap.innerHTML = appState.processVars.map((pv, i) => `
    <div class="grid grid-cols-12 gap-2 items-center bg-white p-2 rounded-lg border border-slate-200">
      <input type="text" maxlength="60" aria-label="Nombre de la variable de proceso" value="${escapeHtml(pv.name)}" oninput="appState.processVars[${i}].name=this.value" class="col-span-5 rounded border border-slate-300 px-2 py-1 text-xs font-semibold" />
      <input type="number" step="any" value="${numAttr(pv.low)}" oninput="appState.processVars[${i}].low=Number(this.value)" placeholder="Bajo" class="col-span-3 rounded border border-slate-300 px-2 py-1 text-xs font-mono-code text-center" />
      <input type="number" step="any" value="${numAttr(pv.high)}" oninput="appState.processVars[${i}].high=Number(this.value)" placeholder="Alto" class="col-span-3 rounded border border-slate-300 px-2 py-1 text-xs font-mono-code text-center" />
      <button type="button" aria-label="Quitar variable de proceso" title="Quitar variable de proceso" onclick="appState.processVars.splice(${i},1);renderProcessVars();" class="col-span-1 text-rose-600 font-bold cursor-pointer">✕</button>
    </div>
  `).join("");
}

function addProcessVariable() {
  if (appState.processVars.length >= 2) {
    showToast(L("Máximo 2 variables de proceso.", "Maximum 2 process variables."), true);
    return;
  }
  const idx = appState.processVars.length + 1;
  appState.processVars.push({ name: idx === 1 ? "Temperatura" : "Tiempo", low: idx === 1 ? 70 : 10, high: idx === 1 ? 90 : 20 });
  renderProcessVars();
}

function populateSliceSelector() {
  const sel = document.getElementById("ternary-slice-select");
  const names = appState.doe ? appState.doe.names : appState.ingredients.map(i => i.name.trim() || "Comp");
  const prev = sel.value;
  const combos = [];
  for (let i = 0; i < names.length; i++) {
    for (let j = i + 1; j < names.length; j++) {
      for (let k = j + 1; k < names.length; k++) {
        combos.push({ val: `${i},${j},${k}`, label: escapeHtml(`${names[i]} / ${names[j]} / ${names[k]}`) });
      }
    }
  }
  sel.innerHTML = combos.map(c => `<option value="${escapeHtml(c.val)}">${c.label}</option>`).join("");
  if (combos.some(c => c.val === prev)) sel.value = prev;
}

function getActiveSliceInfo() {
  const doe = appState.doe;
  let selVal = document.getElementById("ternary-slice-select").value || "0,1,2";
  if (selVal.split(",").map(Number).some(i => !(i < doe.q))) { populateSliceSelector(); selVal = "0,1,2"; }
  const sliceIdxs = selVal.split(",").map(Number);
  const sliceNames = sliceIdxs.map(i => doe.names[i]);
  const vertices = doe.computeExtremeVertices();
  const centroid = new Array(doe.q).fill(0);
  vertices.forEach(v => v.forEach((val, i) => { centroid[i] += (val * doe.total) / vertices.length; }));
  return { sliceIdxs, sliceNames, fixedVec: centroid };
}

function getSliceGridPoints(doe, sliceIdxs, fixedVec, resolution = 65) {
  const [i1, i2, i3] = sliceIdxs;
  let inactiveSum = 0;
  for (let i = 0; i < doe.q; i++) {
    if (!sliceIdxs.includes(i)) inactiveSum += fixedVec[i];
  }
  const activeSum = Math.max(doe.total - inactiveSum, 1e-6);
  const pts = [];

  for (let r = 0; r <= resolution; r++) {
    const u1 = r / resolution;
    for (let c = 0; c <= resolution - r; c++) {
      const u2 = c / resolution;
      const u3 = Math.max(0, 1 - u1 - u2);
      const vec = fixedVec.slice();
      vec[i1] = u1 * activeSum;
      vec[i2] = u2 * activeSum;
      vec[i3] = u3 * activeSum;
      const prop = vec.map(v => v / doe.total);
      if (doe.isFeasible(prop)) {
        pts.push({ a: u1, b: u2, c: u3, vec });
      }
    }
  }
  return { pts, activeSum };
}

// =========================================================================
// 7. GENERACIÓN DEL DISEÑO Y FDS (PESTAÑA 01)
// =========================================================================
function readDesignSettings() {
  const typeLabels = { extreme_vertices: "Vértices extremos", simplex_centroid: "Centroide simplex", simplex_lattice: "Reticular simplex" };
  const designType = document.querySelector('input[name="design-type"]:checked').value;
  const repMode = document.querySelector('input[name="rep-mode"]:checked').value;
  return {
    designType,
    designLabel: typeLabels[designType],
    total: parseFloat(document.getElementById("mixture-total").value) || 1.0,
    seed: parseInt(document.getElementById("opt-seed").value, 10) || 42,
    degree: parseInt(document.getElementById("design-degree").value, 10),
    augCenter: document.getElementById("aug-center").checked,
    augAxial: document.getElementById("aug-axial").checked,
    repMode,
    repAll: parseInt(document.getElementById("rep-all-count").value, 10),
    repVertex: parseInt(document.getElementById("rep-vertex").value, 10),
    repEdge: parseInt(document.getElementById("rep-edge").value, 10),
    repCenter: parseInt(document.getElementById("rep-center").value, 10),
    repAxial: parseInt(document.getElementById("rep-axial").value, 10),
    randomize: document.getElementById("opt-randomize").checked,
    fdsModel: document.getElementById("fds-model-type").value
  };
}

function generateDesignAndFDS(notifyUser = true) {
  try {
    const hasData = appState.rows.some(r => appState.responses.some(resp => r[resp] !== null && r[resp] !== undefined && r[resp] !== ""));
    if (notifyUser && hasData && !confirm(L("Generar un nuevo diseño borrará las mediciones ingresadas en la Hoja de Datos. ¿Desea continuar?", "Generating a new design will erase the measurements entered in the Data Sheet. Continue?"))) {
      return;
    }
    const st = readDesignSettings();
    const doe = new MixtureDOE(appState.ingredients, st.total, st.seed, appState.processVars);
    const rows = doe.generateDesign(st);

    // Inicializar columnas de respuesta vacías
    rows.forEach(r => {
      appState.responses.forEach(resp => { r[resp] = null; });
    });

    appState.doe = doe;
    appState.rows = rows;
    appState.models = {};
    appState.modelErrors = {};
    appState.designSettings = st;
    populateSliceSelector();

    const fds = doe.evaluateFDS(rows, st.fdsModel, 2000);
    appState.fds = fds;
    renderFDSVisuals(rows.length, fds);
    renderExperimentalTable();
    renderGoalsTable(true);
    document.getElementById("anova-results-root").innerHTML = "";
    clearOptimizationOutput(L("Ingrese datos y ajuste los modelos para optimizar.", "Enter data and fit the models to optimize."));

    const extra = [...doe.warnings, fds.warning].filter(Boolean);
    if (extra.length) showToast(extra.join(" "), true);
    else if (notifyUser) showToast(appState.responses.length
      ? L(`Diseño generado (${rows.length} corridas) y curva FDS evaluada.`, `Design generated (${rows.length} runs) and FDS curve evaluated.`)
      : L(`Diseño generado (${rows.length} corridas). Siguiente paso: en la pestaña «02 Datos» agregue sus respuestas (+ Respuesta) y pegue las mediciones.`, `Design generated (${rows.length} runs). Next step: in tab «02 Data» add your responses (+ Response) and paste the measurements.`));
  } catch (err) {
    showToast(err.message, true);
  }
}

function renderFDSPlaceholder() {
  document.getElementById("fds-kpis").innerHTML = "";
  document.getElementById("plot-fds").innerHTML = `<div class="h-full flex items-center justify-center text-sm text-slate-400 text-center px-6">Configure los componentes y límites, y pulse <strong class="mx-1">Aceptar — Generar Diseño y Evaluar FDS</strong> para ver la curva.</div>`;
}

function renderFDSVisuals(nRuns, fds) {
  const modelLbl = MODEL_LABELS[fds.modelType] || fds.modelType;
  document.getElementById("fds-kpis").innerHTML = `
    <div class="p-3 rounded-xl bg-indigo-50/70 border border-indigo-100 text-center">
      <div class="text-lg font-extrabold font-mono-code text-indigo-900">${nRuns}</div>
      <div class="text-[11px] font-semibold text-slate-600">Corridas Totales</div>
    </div>
    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
      <div class="text-lg font-extrabold font-mono-code text-slate-900">${fds.seMin}</div>
      <div class="text-[11px] font-semibold text-slate-500">SE Mínimo</div>
    </div>
    <div class="p-3 rounded-xl bg-blue-50/70 border border-blue-100 text-center">
      <div class="text-lg font-extrabold font-mono-code text-blue-800">${fds.se50}</div>
      <div class="text-[11px] font-semibold text-slate-600">SE Mediana (50%)</div>
    </div>
    <div class="p-3 rounded-xl bg-amber-50/70 border border-amber-200/70 text-center">
      <div class="text-lg font-extrabold font-mono-code text-amber-800">${fds.se80}</div>
      <div class="text-[11px] font-semibold text-slate-600">SE Percentil 80%</div>
    </div>
    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
      <div class="text-lg font-extrabold font-mono-code text-slate-900">${fds.dOpt}</div>
      <div class="text-[11px] font-semibold text-slate-500">D-Optimalidad |X'X|</div>
    </div>
    ${fds.warning ? `<div class="col-span-2 sm:col-span-5 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">${escapeHtml(fds.warning)}</div>` : ""}
  `;

  Plotly.newPlot("plot-fds", [
    {
      x: fds.fractions,
      y: fds.seValues,
      type: "scatter",
      mode: "lines",
      line: { color: "#0d9488", width: 3 },
      fill: "tozeroy",
      fillcolor: "rgba(13, 148, 136, 0.10)",
      name: "SE / σ"
    }
  ], {
    title: { text: `Modelo ${modelLbl} · ${fds.nTerms} términos`, font: { size: 12, color: "#334155" } },
    margin: { t: 40, r: 24, b: 52, l: 64 },
    xaxis: { title: { text: "Fracción del Espacio de Diseño (%)" }, range: [0, 100], gridcolor: "#f1f5f9" },
    yaxis: { title: { text: "Error Estándar Relativo (SE / σ)" }, gridcolor: "#f1f5f9" },
    shapes: [
      { type: "line", x0: 50, x1: 50, y0: 0, y1: fds.seMax * 1.05, line: { color: "#4f46e5", dash: "dash", width: 1.5 } },
      { type: "line", x0: 80, x1: 80, y0: 0, y1: fds.seMax * 1.05, line: { color: "#e11d48", dash: "dot", width: 1.5 } }
    ],
    annotations: [
      { x: 50, y: fds.seMax * 0.96, text: `50% (${fds.se50})`, showarrow: false, xanchor: "left", xshift: 6, font: { size: 11, color: "#4f46e5" } },
      { x: 80, y: fds.seMax * 0.86, text: `80% (${fds.se80})`, showarrow: false, xanchor: "left", xshift: 6, font: { size: 11, color: "#be123c" } }
    ],
    paper_bgcolor: "white",
    plot_bgcolor: "white"
  }, { responsive: true, displaylogo: false });
}

// =========================================================================
// 8. HOJA DE DATOS EXPERIMENTALES (PESTAÑA 02)
// =========================================================================
function renderExperimentalTable() {
  const table = document.getElementById("exp-data-table");
  if (!appState.doe || !appState.rows.length) {
    table.innerHTML = `<tbody><tr><td class="py-6 text-slate-400 italic">Genere un diseño en la pestaña 01 (o abra un proyecto guardado) para ver la hoja de datos.</td></tr></tbody>`;
    return;
  }

  const ingNames = appState.doe.names;
  const pvNames = appState.doe.pvNames;

  let html = `<thead><tr>
    <th>Est.</th>
    <th>Corrida</th>
    <th class="text-left">Tipo de Punto</th>
    ${ingNames.map(n => `<th>${escapeHtml(n)}</th>`).join("")}
    ${pvNames.map(p => `<th class="bg-amber-50 text-amber-900">${escapeHtml(p)}</th>`).join("")}
    ${appState.responses.map((r, rIdx) => `
      <th class="bg-indigo-50 text-indigo-900">
        <div class="inline-flex items-center gap-1.5">
          <span>${escapeHtml(r)}</span>
          <button type="button" onclick="removeResponseColumn(${rIdx})" title="Eliminar respuesta" aria-label="Eliminar respuesta"
                  class="w-5 h-5 rounded-md bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold text-[10px] leading-none flex items-center justify-center cursor-pointer">✕</button>
        </div>
      </th>
    `).join("")}
  </tr></thead><tbody>`;

  if (!appState.responses.length) {
    html = html.replace("</tr></thead>", `<th class="bg-indigo-50 text-indigo-900 normal-case">Agregue una respuesta ↑</th></tr></thead>`);
  }

  appState.rows.forEach((row, rowIdx) => {
    html += `<tr>
      <td class="font-mono-code text-slate-500">${row.Orden_Estandar}</td>
      <td class="font-mono-code font-bold text-slate-800">${row.Orden_Corrida}</td>
      <td class="text-left text-xs font-medium text-slate-600">${escapeHtml(row.Tipo_Punto)}</td>
      ${ingNames.map(n => `<td class="font-mono-code text-slate-800">${Number(row[n]).toFixed(4)}</td>`).join("")}
      ${pvNames.map(p => `<td class="font-mono-code text-amber-800 bg-amber-50/40">${escapeHtml(row[p])}</td>`).join("")}
      ${appState.responses.map((r, rIdx) => {
        const val = row[r] !== null && row[r] !== undefined ? row[r] : "";
        return `
          <td class="bg-indigo-50/25">
            <input type="number" step="any" value="${numAttr(val)}"
                   oninput="onResponseCellChange(${rowIdx}, ${rIdx}, this.value)"
                   onpaste="handleColumnPaste(event, ${rowIdx}, ${rIdx})"
                   class="w-24 rounded-lg border border-indigo-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 px-2 py-1 text-xs font-mono-code text-center bg-white font-semibold" />
          </td>
        `;
      }).join("")}
      ${!appState.responses.length ? "<td></td>" : ""}
    </tr>`;
  });

  html += `</tbody>`;
  table.innerHTML = html;
}

let recalcDebounce = null;
function onResponseCellChange(rowIdx, respIdx, rawVal) {
  const respName = appState.responses[respIdx];
  const v = rawVal === "" ? null : parseFloat(String(rawVal).replace(",", "."));
  appState.rows[rowIdx][respName] = (v === null || isNaN(v)) ? null : v;
  clearTimeout(recalcDebounce);
  recalcDebounce = setTimeout(() => {
    runFullANOVAAndPlots(false);
  }, 500);
}

function handleColumnPaste(event, startRow, respIdx) {
  const respName = appState.responses[respIdx];
  const text = (event.clipboardData || window.clipboardData).getData("text");
  if (!text || (!text.includes("\n") && !text.includes("\t"))) return;
  event.preventDefault();
  const lines = text.replace(/\s+$/, "").split(/\r?\n/);
  let pasted = 0;
  lines.forEach((line, offset) => {
    const targetIdx = startRow + offset;
    if (targetIdx < appState.rows.length) {
      const cell = line.split("\t")[0].trim();
      const cleanVal = parseFloat(cell.replace(",", "."));
      appState.rows[targetIdx][respName] = isNaN(cleanVal) ? null : cleanVal;
      if (!isNaN(cleanVal)) pasted++;
    }
  });
  renderExperimentalTable();
  runFullANOVAAndPlots(false);
  const extra = lines.length > appState.rows.length - startRow ? L(` (${lines.length - (appState.rows.length - startRow)} valores sobrantes ignorados)`, ` (${lines.length - (appState.rows.length - startRow)} extra values ignored)`) : "";
  showToast(L(`Pegados ${pasted} valores en '${respName}'${extra}.`, `Pasted ${pasted} values into '${respName}'${extra}.`));
}

function addNewResponseColumn() {
  const inp = document.getElementById("new-resp-input");
  const name = inp.value.trim().slice(0, 60);
  if (!name) return;
  const taken = [...appState.responses, ...(appState.doe ? appState.doe.names : appState.ingredients.map(i => i.name)),
    ...(appState.doe ? appState.doe.pvNames : appState.processVars.map(p => p.name)), ...RESERVED_COLUMNS]
    .map(n => String(n).trim().toLowerCase());
  if (taken.includes(name.toLowerCase())) {
    showToast(L(`El nombre '${name}' ya está en uso (respuesta, componente o columna del diseño).`, `The name '${name}' is already in use (response, component or design column).`), true);
    return;
  }
  appState.responses.push(name);
  if (!appState.optIncludedResponses.includes(name)) {
    appState.optIncludedResponses.push(name);
  }
  appState.rows.forEach(r => { r[name] = null; });
  inp.value = "";
  renderExperimentalTable();
  renderGoalsTable(true);
  showToast(L(`Respuesta '${name}' agregada.`, `Response '${name}' added.`));
}

function removeResponseColumn(respIdx) {
  if (respIdx < 0 || respIdx >= appState.responses.length) return;
  const removedName = appState.responses[respIdx];
  const hasVals = appState.rows.some(r => r[removedName] !== null && r[removedName] !== undefined);
  if (hasVals && !confirm(L(`¿Eliminar la respuesta '${removedName}' y todas sus mediciones?`, `Delete the response '${removedName}' and all its measurements?`))) return;
  appState.responses.splice(respIdx, 1);
  appState.optIncludedResponses = appState.optIncludedResponses.filter(r => r !== removedName);
  delete appState.savedGoalSpecs[removedName];
  appState.rows.forEach(r => { delete r[removedName]; });
  delete appState.models[removedName];

  renderExperimentalTable();
  renderGoalsTable(true);
  runFullANOVAAndPlots(false);
  showToast(L(`Respuesta '${removedName}' eliminada.`, `Response '${removedName}' deleted.`));
}

// =========================================================================
// 9. TABLAS HTML Y ANÁLISIS ANOVA + GRÁFICOS 2D/3D (PESTAÑA 03)
// =========================================================================
const PLOT_CONFIG = { responsive: true, displaylogo: false };

function renderTableHTML(rows, alpha = 0.05) {
  if (!rows || !rows.length) return `<p class="text-xs text-slate-400 italic py-2">Sin datos disponibles.</p>`;
  const cols = Object.keys(rows[0]).filter(c => !c.startsWith("_"));
  let html = `<table class="w-full text-center data-table"><thead><tr>`;
  cols.forEach(c => {
    const align = (c === "Fuente" || c === "Termino" || c === "Modelo" || c === "Respuesta") ? "text-left" : "";
    html += `<th class="${align}">${escapeHtml(c.replace(/_/g, " "))}</th>`;
  });
  html += `</tr></thead><tbody>`;
  rows.forEach(r => {
    html += `<tr>`;
    cols.forEach(c => {
      const val = r[c];
      const align = (c === "Fuente" || c === "Termino" || c === "Modelo" || c === "Respuesta") ? "text-left font-semibold text-slate-800" : "font-mono-code text-slate-700";
      let content = (val === null || val === undefined) ? "—" : escapeHtml(val);
      if ((c === "Valor_p" || c === "p_Falta_Ajuste") && typeof val === "number") {
        const isSig = val < alpha;
        const cls = c === "p_Falta_Ajuste"
          ? (isSig ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800")
          : (isSig ? "bg-indigo-100 text-indigo-800" : "bg-slate-100 text-slate-600");
        content = `<span class="px-2 py-0.5 rounded-full font-bold text-[11px] ${cls}">${fmtP(val)}</span>`;
      }
      html += `<td class="${align}">${content}</td>`;
    });
    html += `</tr>`;
  });
  html += `</tbody></table>`;
  return html;
}

// Lectura automática de los resultados (para pantalla y para el informe PDF)
function interpretModel(mod, alpha) {
  const fs = mod.fitStats;
  const out = [];
  const pM = fs.p_Modelo;
  const pTxt = pM < 0.0001 ? "< 0.0001" : "= " + pM.toFixed(4);
  const mLbl = MODEL_LABELS[mod.modelType];
  out.push(pM < alpha
    ? L(`El modelo ${mLbl.toLowerCase()} es significativo (p ${pTxt}; α = ${alpha}).`, `The ${tr(mLbl).toLowerCase()} model is significant (p ${pTxt}; α = ${alpha}).`)
    : L(`El modelo NO es significativo (p ${pTxt} ≥ α = ${alpha}); las proporciones no explican la respuesta con este modelo.`, `The model is NOT significant (p ${pTxt} ≥ α = ${alpha}); the proportions do not explain the response with this model.`));
  if (fs.p_LOF === null || fs.p_LOF === undefined) {
    out.push(fs.dfPE > 0
      ? L("No hay grados de libertad para probar la falta de ajuste.", "There are no degrees of freedom to test lack of fit.")
      : L("No hay réplicas: no se puede probar la falta de ajuste (sin error puro).", "There are no replicates: lack of fit cannot be tested (no pure error)."));
  } else {
    out.push(fs.p_LOF >= alpha
      ? L(`La falta de ajuste no es significativa (p = ${fs.p_LOF.toFixed(4)}): el modelo describe adecuadamente los datos.`, `Lack of fit is not significant (p = ${fs.p_LOF.toFixed(4)}): the model describes the data adequately.`)
      : L(`La falta de ajuste ES significativa (p = ${fmtP(fs.p_LOF)}): considere un modelo de mayor grado o una transformación.`, `Lack of fit IS significant (p = ${fmtP(fs.p_LOF)}): consider a higher-degree model or a transformation.`));
  }
  if (typeof fs.R2_pred_pct === "number") {
    const gap = fs.R2_adj_pct - fs.R2_pred_pct;
    out.push(L(
      `R² = ${fs.R2_pct}%, R² ajustado = ${fs.R2_adj_pct}% y R² predicho = ${fs.R2_pred_pct}% ${gap <= 20 ? "(concordancia razonable, diferencia ≤ 20 puntos)" : "(diferencia > 20 puntos: posible sobreajuste o datos atípicos)"}.`,
      `R² = ${fs.R2_pct}%, adjusted R² = ${fs.R2_adj_pct}% and predicted R² = ${fs.R2_pred_pct}% ${gap <= 20 ? "(reasonable agreement, difference ≤ 20 points)" : "(difference > 20 points: possible overfitting or outliers)"}.`));
  } else {
    out.push(L(`R² = ${fs.R2_pct}% y R² ajustado = ${fs.R2_adj_pct}%. R² predicho no disponible (hay puntos con apalancamiento 1).`,
      `R² = ${fs.R2_pct}% and adjusted R² = ${fs.R2_adj_pct}%. Predicted R² not available (some points have leverage 1).`));
  }
  out.push(fs.Adeq_Precision >= 4
    ? L(`Precisión adecuada = ${fs.Adeq_Precision} (> 4): la señal es suficiente para navegar el espacio de diseño.`, `Adequate precision = ${fs.Adeq_Precision} (> 4): the signal is adequate to navigate the design space.`)
    : L(`Precisión adecuada = ${fs.Adeq_Precision} (< 4): señal insuficiente frente al ruido.`, `Adequate precision = ${fs.Adeq_Precision} (< 4): the signal is weak relative to the noise.`));
  const sig = mod.coefs.filter(c => !c._isLinear && c._rawP < alpha).map(c => c.Termino);
  if (sig.length) out.push(L(`Términos de interacción significativos: ${sig.join(", ")}.`, `Significant interaction terms: ${sig.join(", ")}.`));
  if (mod.droppedTerms.length) {
    const lst = mod.droppedTerms.map(d => `${d.term} (p = ${d.p})`).join(", ");
    out.push(L(`Términos depurados por eliminación hacia atrás: ${lst}.`, `Terms removed by backward elimination: ${lst}.`));
  }
  const out3 = mod.diag.rExt.filter(r => Math.abs(r) > 3).length;
  const cookHi = mod.diag.cooksD.filter(d => d > 1).length;
  if (out3) out.push(L(`${out3} observación(es) con residual estudentizado externo |t| > 3: revise posibles datos atípicos.`, `${out3} observation(s) with externally studentized residual |t| > 3: check for possible outliers.`));
  if (cookHi) out.push(L(`${cookHi} observación(es) con distancia de Cook > 1 (alta influencia).`, `${cookHi} observation(s) with Cook's distance > 1 (high influence).`));
  if (mod.boxcox.applicable) {
    const bc = mod.boxcox;
    out.push(L(`Box-Cox: λ óptimo = ${bc.bestLam} (IC: ${bc.ciLow} a ${bc.ciHigh}); recomendación: ${bc.recommendation}.`,
      `Box-Cox: optimal λ = ${bc.bestLam} (CI: ${bc.ciLow} to ${bc.ciHigh}); recommendation: ${tr(bc.recommendation)}.`));
  }
  return out;
}

function runFullANOVAAndPlots(notifyUser = true) {
  try {
    if (!appState.doe || !appState.rows.length) {
      if (notifyUser) showToast(L("Genere primero una matriz experimental.", "First generate an experimental design."), true);
      return;
    }
    updateConfidenceLabels();

    const polyType = document.getElementById("anova-poly-select").value;
    const polyLabel = MODEL_LABELS[polyType];
    const alpha = getActiveAlpha();
    const confPct = Number(((1 - alpha) * 100).toFixed(1));
    const useBackward = document.getElementById("anova-backward-chk").checked;

    const root = document.getElementById("anova-results-root");
    root.querySelectorAll(".js-plotly-plot").forEach(el => { try { Plotly.purge(el); } catch (_) {} });
    root.innerHTML = "";
    appState.models = {};
    appState.modelErrors = {};
    appState.anovaSettings = { polyType, polyLabel, alpha, confPct, useBackward };

    const doe = appState.doe;
    const { sliceIdxs, sliceNames, fixedVec } = getActiveSliceInfo();
    const [aCol, bCol, cCol] = sliceNames;
    const { pts, activeSum } = getSliceGridPoints(doe, sliceIdxs, fixedVec, 62);
    const [i1, i2, i3] = sliceIdxs;
    const pvNote = doe.processVars.length
      ? `<div class="mt-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">Gráficos con las variables de proceso fijas en su punto central: ${doe.processVars.map(pv => `${escapeHtml(pv.name)} = ${(pv.low + pv.high) / 2}`).join(", ")}.</div>`
      : "";
    const sliceNote = doe.q > 3
      ? `Corte ternario ${escapeHtml(aCol)} / ${escapeHtml(bCol)} / ${escapeHtml(cCol)}; los demás componentes fijos en el centroide.`
      : "";

    let analyzedCount = 0;

    appState.responses.forEach((resp, idx) => {
      const validCount = appState.rows.filter(r => r[resp] !== null && r[resp] !== "" && r[resp] !== undefined && isFinite(Number(r[resp]))).length;
      if (validCount === 0) return;

      let mod;
      try {
        if (validCount < doe.q + 1) throw new Error(L(`'${resp}': hay ${validCount} mediciones; se necesitan al menos ${doe.q + 1}.`, `'${resp}': there are ${validCount} measurements; at least ${doe.q + 1} are needed.`));
        mod = new ScheffeANOVA(doe, polyType);
        if (useBackward) mod.fitBackward(appState.rows, resp, alpha);
        else mod.fit(appState.rows, resp, alpha, null);
      } catch (e) {
        appState.modelErrors[resp] = e.message;
        const errCard = document.createElement("div");
        errCard.className = "card-surface p-5 border-rose-200";
        errCard.innerHTML = `<h2 class="text-base font-extrabold text-slate-900">Regresión para Mezclas: <span class="text-indigo-700">${escapeHtml(resp)}</span></h2>
          <p class="mt-2 text-sm font-semibold text-rose-700">${escapeHtml(e.message)}</p>`;
        root.appendChild(errCard);
        return;
      }

      appState.models[resp] = mod;
      analyzedCount++;

      const fs = mod.fitStats;
      const droppedHTML = mod.droppedTerms.length
        ? `<div class="mt-2 text-xs text-indigo-700 bg-indigo-50/70 border border-indigo-100 rounded-lg px-3 py-1.5">
             <strong>Términos depurados (p &gt; ${alpha}):</strong> ${mod.droppedTerms.map(d => `${escapeHtml(d.term)} (p=${d.p})`).join(", ")}
           </div>`
        : "";
      const interp = interpretModel(mod, alpha);
      const rTxt = escapeHtml(resp);

      const card = document.createElement("div");
      card.className = "card-surface p-5 sm:p-6 space-y-5";
      card.innerHTML = `
        <div class="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 class="text-lg font-extrabold text-slate-900">Regresión para Mezclas: <span class="text-indigo-700">${rTxt}</span></h2>
            <p class="text-xs text-slate-500 mt-0.5">Modelo: <strong>${polyLabel}</strong> · α = ${alpha} (Confianza ${confPct}%) · GL Residuales: ${fs.dfRes} · N = ${fs.n}</p>
            ${droppedHTML}
            ${pvNote}
          </div>
          <span class="px-3 py-1.5 rounded-full text-xs font-bold ${fs.Adeq_Precision >= 4 ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-amber-50 text-amber-800 border border-amber-200"}">
            Adeq Precision = ${fs.Adeq_Precision} ${fs.Adeq_Precision >= 4 ? "(Óptimo > 4)" : "(< 4)"}
          </span>
        </div>

        <!-- Resumen del Modelo -->
        <div>
          <div class="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">Resumen del Modelo</div>
          <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
              <div class="text-base font-extrabold font-mono-code text-slate-900">${fs.S}</div>
              <div class="text-[11px] text-slate-500 font-medium">S (Desv. Est.)</div>
            </div>
            <div class="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 text-center">
              <div class="text-base font-extrabold font-mono-code text-indigo-800">${fs.R2_pct}%</div>
              <div class="text-[11px] text-indigo-700 font-semibold">R-cuad. (${fs.R2})</div>
            </div>
            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
              <div class="text-base font-extrabold font-mono-code text-slate-900">${fs.R2_adj_pct}%</div>
              <div class="text-[11px] text-slate-500 font-medium">R-cuad. (ajust.)</div>
            </div>
            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
              <div class="text-base font-extrabold font-mono-code text-slate-900">${fs.PRESS}</div>
              <div class="text-[11px] text-slate-500 font-medium">PRESS</div>
            </div>
            <div class="p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-center">
              <div class="text-base font-extrabold font-mono-code text-blue-800">${fs.R2_pred_pct}${typeof fs.R2_pred_pct === "number" ? "%" : ""}</div>
              <div class="text-[11px] text-blue-700 font-semibold">R-cuad. (pred.)</div>
            </div>
            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-center">
              <div class="text-base font-extrabold font-mono-code text-slate-900">${fs.CV_pct}%</div>
              <div class="text-[11px] text-slate-500 font-medium">C.V. (%)</div>
            </div>
          </div>
        </div>

        <!-- Lectura de resultados -->
        <div class="p-3.5 rounded-xl bg-indigo-50/40 border border-indigo-100">
          <div class="text-[11px] font-bold uppercase tracking-wider text-indigo-800 mb-1.5">Lectura de resultados</div>
          <ul class="list-disc pl-5 space-y-0.5 text-xs text-slate-700">${interp.map(t => `<li>${escapeHtml(t)}</li>`).join("")}</ul>
        </div>

        <!-- Ecuaciones -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
          <div class="p-3 rounded-xl bg-slate-50 border-l-4 border-indigo-600 font-mono-code overflow-x-auto">
            <div class="font-sans font-bold text-slate-600 mb-1">Ecuación (Proporciones Reales${doe.processVars.length ? "; proceso codificado −1 / +1" : ""})</div>
            ${rTxt} = ${escapeHtml(mod.eqReal)}
          </div>
          <div class="p-3 rounded-xl bg-slate-50 border-l-4 border-blue-500 font-mono-code overflow-x-auto">
            <div class="font-sans font-bold text-slate-600 mb-1">Ecuación (L-Pseudocomponentes)</div>
            ${rTxt} = ${escapeHtml(mod.eqPseudo)}
          </div>
        </div>

        <!-- Tablas SMSS, ANOVA y Coeficientes -->
        <div class="space-y-4">
          <div>
            <h3 class="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">A. Suma de Cuadrados Secuencial (SMSS)</h3>
            <div class="overflow-x-auto rounded-xl border border-slate-200">${renderTableHTML(mod.smss, alpha)}</div>
          </div>
          <div>
            <h3 class="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">B. Análisis de Varianza (ANOVA)</h3>
            <div class="overflow-x-auto rounded-xl border border-slate-200">${renderTableHTML(mod.anova, alpha)}</div>
          </div>
          <div>
            <h3 class="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">C. Coeficientes Estimados, IC ${confPct}% y FIV</h3>
            <div class="overflow-x-auto rounded-xl border border-slate-200">${renderTableHTML(mod.coefs, alpha)}</div>
          </div>
        </div>

        <!-- Gráficos -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2">
          <div class="rounded-2xl border border-slate-200 overflow-hidden bg-white">
            <div class="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-slate-800">Contorno Ternario 2D — ${rTxt}</span>
              <span class="text-[10px] font-semibold text-slate-500">${escapeHtml(aCol)} / ${escapeHtml(bCol)} / ${escapeHtml(cCol)}</span>
            </div>
            <div id="plot-2d-${idx}" class="w-full h-[430px]"></div>
          </div>

          <div class="rounded-2xl border border-slate-200 overflow-hidden bg-white">
            <div class="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span class="text-xs font-bold text-slate-800">Superficie de Respuesta 3D — ${rTxt}</span>
              <span class="text-[10px] font-semibold text-slate-500">Interactivo</span>
            </div>
            <div id="plot-3d-${idx}" class="w-full h-[430px]"></div>
          </div>

          <div class="rounded-2xl border border-slate-200 overflow-hidden bg-white">
            <div class="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span class="text-xs font-bold text-slate-800">Trazas de Cox — ${rTxt}</span>
              <span class="text-[10px] font-semibold text-slate-500">Efecto desde centroide</span>
            </div>
            <div id="plot-cox-${idx}" class="w-full h-[390px]"></div>
          </div>

          <div class="rounded-2xl border border-slate-200 overflow-hidden bg-white">
            <div class="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <span class="text-xs font-bold text-slate-800">Diagnóstico Box-Cox — ${rTxt}</span>
              <span class="text-[10px] font-semibold text-indigo-700">${escapeHtml(mod.boxcox.applicable ? mod.boxcox.recommendation : "No aplicable")}</span>
            </div>
            <div id="plot-bc-${idx}" class="w-full h-[390px]"></div>
          </div>
        </div>
        ${sliceNote ? `<p class="text-[11px] text-slate-500 -mt-2">${sliceNote}</p>` : ""}

        <div class="rounded-2xl border border-slate-200 overflow-hidden bg-white">
          <div class="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span class="text-xs font-bold text-slate-800">Diagnóstico de Residuales e Influencia (6 Paneles) — ${rTxt}</span>
            <span class="text-[10px] font-semibold text-slate-500">Outlier-t · Cook · Leverage</span>
          </div>
          <div id="plot-diag-${idx}" class="w-full h-[680px]"></div>
        </div>
      `;
      root.appendChild(card);

      drawResponsePlots(mod, resp, idx, { pts, activeSum, aCol, bCol, cCol, i1, i2, i3, fixedVec, confPct });
    });

    if (!analyzedCount && !Object.keys(appState.modelErrors).length) {
      root.innerHTML = `<div class="card-surface p-8 text-center text-sm text-slate-500">Ingrese mediciones numéricas en la pestaña <strong>02 Datos</strong> para calcular el ANOVA.</div>`;
    }
    if (analyzedCount && appState.optIncludedResponses.some(r => appState.models[r])) {
      runMultiObjectiveOptimization(false);
    } else {
      clearOptimizationOutput(L("Ajuste al menos un modelo (pestaña 03) para optimizar.", "Fit at least one model (tab 03) to optimize."));
    }
    if (notifyUser) {
      if (analyzedCount) showToast(L(`ANOVA recalculado (${polyLabel}, α = ${alpha}).`, `ANOVA recalculated (${tr(polyLabel)}, α = ${alpha}).`));
      else if (Object.keys(appState.modelErrors).length) showToast(L("No se pudo ajustar ningún modelo; revise los mensajes.", "No model could be fitted; check the messages."), true);
    }
  } catch (err) {
    showToast(err.message, true);
  }
}

function drawResponsePlots(mod, resp, idx, ctx) {
  const doe = appState.doe;
  const { pts, activeSum, aCol, bCol, cCol, i1, i2, i3, fixedVec, confPct } = ctx;
  const z0 = doe.zeroZ();

  // 1. Contorno Ternario 2D
  const z2d = pts.map(p => mod.predictOne(p.vec, z0));
  const validRows = appState.rows.filter(r => r[resp] !== null && r[resp] !== "" && r[resp] !== undefined && isFinite(Number(r[resp])));
  const runA = validRows.map(r => Number(r[aCol])), runB = validRows.map(r => Number(r[bCol])), runC = validRows.map(r => Number(r[cCol]));
  Plotly.newPlot(`plot-2d-${idx}`, [
    {
      type: "scatterternary",
      mode: "markers",
      a: pts.map(p => p.a),
      b: pts.map(p => p.b),
      c: pts.map(p => p.c),
      marker: {
        size: 6,
        color: z2d,
        colorscale: "Portland",
        showscale: true,
        colorbar: { title: { text: resp, font: { size: 11 } }, thickness: 14, len: 0.78, x: 1.04 }
      },
      hovertemplate: `${aCol}: %{a:.3f}<br>${bCol}: %{b:.3f}<br>${cCol}: %{c:.3f}<br><b>${resp}: %{marker.color:.3f}</b><extra></extra>`,
      name: "Superficie"
    },
    {
      type: "scatterternary",
      mode: "markers",
      a: runA.map((v, k) => v / Math.max(runA[k] + runB[k] + runC[k], 1e-9)),
      b: runB.map((v, k) => v / Math.max(runA[k] + runB[k] + runC[k], 1e-9)),
      c: runC.map((v, k) => v / Math.max(runA[k] + runB[k] + runC[k], 1e-9)),
      marker: { symbol: "diamond", size: 8, color: "#ffffff", line: { width: 1.6, color: "#1e1b4b" } },
      name: "Corridas DOE"
    }
  ], {
    margin: { t: 48, r: 78, b: 42, l: 42 },
    ternary: {
      sum: 1,
      domain: { x: [0.02, 0.90], y: [0.06, 0.88] },
      aaxis: { title: { text: aCol, font: { size: 12, color: "#1e293b" } }, min: 0, linewidth: 1.5, ticks: "outside", tickfont: { size: 10 } },
      baxis: { title: { text: bCol, font: { size: 12, color: "#1e293b" } }, min: 0, linewidth: 1.5, ticks: "outside", tickfont: { size: 10 } },
      caxis: { title: { text: cCol, font: { size: 12, color: "#1e293b" } }, min: 0, linewidth: 1.5, ticks: "outside", tickfont: { size: 10 } }
    },
    showlegend: false,
    paper_bgcolor: "white"
  }, PLOT_CONFIG);

  // 2. Superficie de Respuesta 3D
  const res3d = 46;
  const xGrid = Array.from({ length: res3d }, (_, k) => k / (res3d - 1));
  const yGrid = Array.from({ length: res3d }, (_, k) => (k / (res3d - 1)) * (Math.sqrt(3) / 2));
  const zMat = yGrid.map(yv =>
    xGrid.map(xv => {
      const u3 = (2 * yv) / Math.sqrt(3);
      const u2 = xv - 0.5 * u3;
      const u1 = 1 - u2 - u3;
      if (u1 < -1e-9 || u2 < -1e-9 || u3 < -1e-9) return null;
      const vec = fixedVec.slice();
      vec[i1] = u1 * activeSum;
      vec[i2] = u2 * activeSum;
      vec[i3] = u3 * activeSum;
      const prop = vec.map(v => v / doe.total);
      return doe.isFeasible(prop) ? mod.predictOne(vec, z0) : null;
    })
  );
  const sum3 = validRows.map((r, k) => Math.max(runA[k] + runB[k] + runC[k], 1e-9));

  Plotly.newPlot(`plot-3d-${idx}`, [
    {
      type: "surface",
      x: xGrid,
      y: yGrid,
      z: zMat,
      colorscale: "Portland",
      opacity: 0.94,
      colorbar: { thickness: 14, len: 0.72, title: { text: resp, font: { size: 11 } } }
    },
    {
      type: "scatter3d",
      mode: "markers",
      x: validRows.map((r, k) => (runB[k] + 0.5 * runC[k]) / sum3[k]),
      y: validRows.map((r, k) => ((Math.sqrt(3) / 2) * runC[k]) / sum3[k]),
      z: validRows.map(r => Number(r[resp])),
      marker: { size: 5.5, color: "#1e1b4b", line: { width: 1.2, color: "#ffffff" } },
      name: "Datos"
    }
  ], {
    margin: { t: 18, r: 18, b: 18, l: 18 },
    scene: {
      xaxis: { title: { text: `${aCol} → ${bCol}`, font: { size: 11 } } },
      yaxis: { title: { text: cCol, font: { size: 11 } } },
      zaxis: { title: { text: resp, font: { size: 11 } } }
    },
    showlegend: false,
    paper_bgcolor: "white"
  }, PLOT_CONFIG);

  // 3. Trazas de Cox (dirección de Cox desde el centroide)
  const coxColors = ["#e11d48", "#0d9488", "#f59e0b", "#2563eb", "#7c3aed", "#ea580c", "#0891b2", "#65a30d", "#db2777", "#475569"];
  const coxTraces = doe.names.map((cName, ci) => {
    const xs = [], ys = [];
    const refVal = fixedVec[ci];
    const otherSum = Math.max(doe.total - refVal, 1e-9);
    for (let s = 0; s <= 60; s++) {
      const xi = doe.lowersRaw[ci] + (s / 60) * (doe.uppersRaw[ci] - doe.lowersRaw[ci]);
      const vec = new Array(doe.q).fill(0);
      vec[ci] = xi;
      const rem = doe.total - xi;
      for (let j = 0; j < doe.q; j++) {
        if (j !== ci) vec[j] = fixedVec[j] * (rem / otherSum);
      }
      if (doe.isFeasible(vec.map(v => v / doe.total))) {
        xs.push(Number((xi - refVal).toFixed(4)));
        ys.push(mod.predictOne(vec, z0));
      }
    }
    return {
      type: "scatter",
      mode: "lines",
      x: xs,
      y: ys,
      name: `${cName} (Ref ${refVal.toFixed(2)})`,
      line: { color: coxColors[ci % coxColors.length], width: 2.8 }
    };
  });

  Plotly.newPlot(`plot-cox-${idx}`, coxTraces, {
    margin: { t: 22, r: 20, b: 90, l: 58 },
    xaxis: { title: { text: "Desviación desde Centroide (Δ)" }, zeroline: true, zerolinecolor: "#94a3b8", gridcolor: "#f1f5f9" },
    yaxis: { title: { text: resp }, gridcolor: "#f1f5f9" },
    legend: { orientation: "h", y: -0.3, x: 0.5, xanchor: "center", font: { size: 11 } },
    paper_bgcolor: "white",
    plot_bgcolor: "white"
  }, PLOT_CONFIG);

  // 4. Box-Cox
  if (mod.boxcox.applicable) {
    const bc = mod.boxcox;
    const ssMax = Math.max(...bc.ssList);
    Plotly.newPlot(`plot-bc-${idx}`, [
      { type: "scatter", mode: "lines", x: bc.lambdas, y: bc.ssList, line: { color: "#7c3aed", width: 2.8 }, name: "SC Residual" }
    ], {
      margin: { t: 24, r: 22, b: 48, l: 64 },
      xaxis: { title: { text: "Lambda (λ)" }, gridcolor: "#f1f5f9" },
      yaxis: { title: { text: "SC Residual" }, gridcolor: "#f1f5f9" },
      shapes: [
        { type: "line", x0: -2, x1: 2, y0: bc.threshold, y1: bc.threshold, line: { color: "#e11d48", dash: "dash", width: 1.5 } },
        { type: "line", x0: bc.bestLam, x1: bc.bestLam, y0: 0, y1: ssMax, line: { color: "#10b981", width: 2.0 } },
        { type: "line", x0: 1, x1: 1, y0: 0, y1: ssMax, line: { color: "#64748b", dash: "dot", width: 1.5 } }
      ],
      annotations: [
        { x: bc.bestLam, y: ssMax * 0.92, text: `λ*=${bc.bestLam}`, showarrow: false, xanchor: "left", xshift: 5, font: { size: 11, color: "#059669" } },
        { x: -1.9, y: bc.threshold, text: `IC ${confPct}%`, showarrow: false, yshift: 10, xanchor: "left", font: { size: 10, color: "#e11d48" } }
      ],
      showlegend: false,
      paper_bgcolor: "white",
      plot_bgcolor: "white"
    }, PLOT_CONFIG);
  } else {
    document.getElementById(`plot-bc-${idx}`).innerHTML = `<div class="p-8 text-center text-xs text-slate-400">Box-Cox requiere valores estrictamente positivos (y &gt; 0).</div>`;
  }

  // 5. Diagnóstico 6 paneles: dominios explícitos para que los títulos de ejes
  //    de la fila superior no se encimen con los títulos de la fila inferior.
  const diagFig = buildDiagnosticFigure(mod);
  Plotly.newPlot(`plot-diag-${idx}`, diagFig.data, diagFig.layout, PLOT_CONFIG);
}

function buildDiagnosticFigure(mod) {
  const d = mod.diag;
  const nPts = d.rExt.length;
  const sortedR = d.rExt.slice().sort((a, b) => a - b);
  const theoQ = sortedR.map((_, k) => MathStat.normInv((k + 0.5) / nPts));
  const minY = Math.min(...d.yReal, ...d.yPred);
  const maxY = Math.max(...d.yReal, ...d.yPred);
  const orderPairs = d.runOrder.map((ord, k) => ({ ord, r: d.rExt[k] })).sort((a, b) => a.ord - b.ord);
  const runIdxArr = Array.from({ length: nPts }, (_, k) => k + 1);
  const qLim = Math.max(2.4, ...theoQ.map(Math.abs), ...sortedR.map(Math.abs)) * 1.05;

  const colX = [[0.0, 0.28], [0.36, 0.64], [0.72, 1.0]];
  const rowY = { top: [0.62, 0.94], bottom: [0.08, 0.40] };
  const axisFont = { size: 10 };
  const ax = (title, dom, anchor, extra = {}) => ({ domain: dom, anchor, title: { text: title, font: axisFont, standoff: 6 }, automargin: false, gridcolor: "#f1f5f9", ...extra });

  const layout = {
    margin: { t: 30, r: 20, b: 46, l: 56 },
    showlegend: false,
    paper_bgcolor: "white",
    plot_bgcolor: "white",
    xaxis:  ax("Cuantil Normal", colX[0], "y"),
    yaxis:  ax("Outlier-t", rowY.top, "x"),
    xaxis2: ax("Predichos", colX[1], "y2"),
    yaxis2: ax("Outlier-t", rowY.top, "x2", { zeroline: true, zerolinecolor: "#94a3b8" }),
    xaxis3: ax("Orden de Corrida", colX[2], "y3"),
    yaxis3: ax("Outlier-t", rowY.top, "x3", { zeroline: true, zerolinecolor: "#94a3b8" }),
    xaxis4: ax("Reales", colX[0], "y4"),
    yaxis4: ax("Predichos", rowY.bottom, "x4"),
    xaxis5: ax("Observación", colX[1], "y5"),
    yaxis5: ax("Cook Dᵢ", rowY.bottom, "x5"),
    xaxis6: ax("Observación", colX[2], "y6"),
    yaxis6: ax("Leverage hᵢᵢ", rowY.bottom, "x6"),
    shapes: [
      { type: "line", xref: "x5", yref: "y5", x0: 0.5, x1: nPts + 0.5, y0: d.cooksThresh, y1: d.cooksThresh, line: { color: "#e11d48", dash: "dash", width: 1.3 } },
      { type: "line", xref: "x6", yref: "y6", x0: 0.5, x1: nPts + 0.5, y0: d.levThresh, y1: d.levThresh, line: { color: "#e11d48", dash: "dash", width: 1.3 } }
    ],
    annotations: []
  };
  const titles = ["1. Probabilidad Normal", "2. Residuales vs. Predichos", "3. Residuales vs. Corrida", "4. Predichos vs. Reales", "5. Distancia de Cook", "6. Leverage (hᵢᵢ)"];
  titles.forEach((t, k) => {
    const c = colX[k % 3];
    const r = k < 3 ? rowY.top : rowY.bottom;
    layout.annotations.push({ text: `<b>${t}</b>`, xref: "paper", yref: "paper", x: (c[0] + c[1]) / 2, y: r[1] + 0.015, xanchor: "center", yanchor: "bottom", showarrow: false, font: { size: 11, color: "#1e293b" } });
  });

  const data = [
    { x: theoQ, y: sortedR, mode: "markers", marker: { color: "#2563eb", size: 7 }, xaxis: "x", yaxis: "y" },
    { x: [-qLim, qLim], y: [-qLim, qLim], mode: "lines", line: { color: "#e11d48", dash: "dash", width: 1.4 }, xaxis: "x", yaxis: "y" },
    { x: d.yPred, y: d.rExt, mode: "markers", marker: { color: "#0d9488", size: 7 }, xaxis: "x2", yaxis: "y2" },
    { x: orderPairs.map(o => o.ord), y: orderPairs.map(o => o.r), mode: "lines+markers", marker: { color: "#7c3aed", size: 6 }, line: { color: "#7c3aed", width: 1.6 }, xaxis: "x3", yaxis: "y3" },
    { x: d.yReal, y: d.yPred, mode: "markers", marker: { color: "#ea580c", size: 7 }, xaxis: "x4", yaxis: "y4" },
    { x: [minY, maxY], y: [minY, maxY], mode: "lines", line: { color: "#0f172a", dash: "dash", width: 1.4 }, xaxis: "x4", yaxis: "y4" },
    { x: runIdxArr, y: d.cooksD, type: "bar", marker: { color: "#f59e0b" }, xaxis: "x5", yaxis: "y5" },
    { x: runIdxArr, y: d.leverage, type: "bar", marker: { color: "#059669" }, xaxis: "x6", yaxis: "y6" }
  ];
  return { data, layout };
}

// =========================================================================
// 10. OPTIMIZACIÓN MULTIOBJETIVO CON CONTROL INDIVIDUAL/CONJUNTO (PESTAÑA 04)
// =========================================================================
function saveCurrentGoalSpecs() {
  document.querySelectorAll("#goals-config-table tbody tr[data-resp]").forEach(tr => {
    appState.savedGoalSpecs[tr.dataset.resp] = {
      goal: tr.querySelector(".g-goal").value,
      low: Number(tr.querySelector(".g-low").value),
      target: Number(tr.querySelector(".g-target").value),
      high: Number(tr.querySelector(".g-high").value),
      weight: Number(tr.querySelector(".g-weight").value),
      importance: Number(tr.querySelector(".g-imp").value),
      _auto: tr.dataset.auto === "1"
    };
  });
}

function markGoalEdited(el) {
  const tr = el.closest("tr");
  if (tr) tr.dataset.auto = "0";
  saveCurrentGoalSpecs();
}

function clearOptimizationOutput(message = "Incluye al menos una respuesta para calcular el óptimo.") {
  appState.topSolutions = [];
  appState.confirmationRows = [];
  document.getElementById("opt-top5-table").innerHTML = `<p class="text-xs text-slate-400 italic py-2">${message}</p>`;
  document.getElementById("opt-confirmation-table").innerHTML = `<p class="text-xs text-slate-400 italic py-2">Sin modelos seleccionados en optimización.</p>`;
  ["plot-overlay-sweetspot", "plot-desirability-ternary", "plot-desirability-ramps"].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      try { Plotly.purge(el); } catch (_) {}
      el.innerHTML = "";
    }
  });
  const desirBadge = document.getElementById("opt-desir-badge");
  if (desirBadge) desirBadge.textContent = "";
  const rampsSub = document.getElementById("opt-ramps-subtitle");
  if (rampsSub) rampsSub.textContent = "";
}

function renderOptResponseSelectorBar() {
  const bar = document.getElementById("opt-response-selector-bar");
  if (!bar) return;

  const total = appState.responses.length;
  const included = appState.responses.filter(r => appState.optIncludedResponses.includes(r));
  const excluded = appState.responses
    .map((name, idx) => ({ name, idx }))
    .filter(item => !appState.optIncludedResponses.includes(item.name));

  let statusBadge = "";
  if (included.length === 0) {
    statusBadge = `<span class="font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">Sin respuestas activas en optimización</span>`;
  } else if (included.length === 1) {
    statusBadge = `<span class="font-bold px-2.5 py-1 rounded-full bg-blue-100 text-blue-800">Optimización individual (${escapeHtml(included[0])})</span>`;
  } else {
    statusBadge = `<span class="font-bold px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800">Optimización multiobjetivo (${included.length} de ${total} respuestas)</span>`;
  }

  let rightControls = "";
  if (excluded.length > 0) {
    const chips = excluded.map(item => `
      <button type="button" onclick="includeResponseInOpt(${item.idx})" class="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition shadow-xs cursor-pointer">
        + Incluir ${escapeHtml(item.name)}
      </button>
    `).join("");
    const allBtn = (excluded.length > 1 || included.length > 0)
      ? `<button type="button" onclick="includeAllResponsesInOpt()" class="px-2.5 py-1 rounded-lg bg-white hover:bg-indigo-50 text-indigo-800 border border-indigo-200 font-semibold text-xs transition cursor-pointer">Incluir todas</button>`
      : "";
    rightControls = `<div class="flex flex-wrap items-center gap-1.5"><span class="text-slate-500 font-medium mr-1">Disponibles para agregar:</span>${chips}${allBtn}</div>`;
  } else if (total > 1) {
    rightControls = `<span class="text-slate-500">Usa <strong>✕</strong> en una fila para quitar esa respuesta y evaluar el óptimo por separado.</span>`;
  } else {
    rightControls = `<span class="text-slate-500">Agrega más respuestas en la pestaña Datos para comparar en conjunto.</span>`;
  }

  bar.innerHTML = `<div class="flex items-center gap-2">${statusBadge}</div>${rightControls}`;
}

function excludeResponseFromOpt(respIdx) {
  if (respIdx < 0 || respIdx >= appState.responses.length) return;
  saveCurrentGoalSpecs();
  const respName = appState.responses[respIdx];
  appState.optIncludedResponses = appState.optIncludedResponses.filter(r => r !== respName);
  renderGoalsTable(true);

  if (appState.optIncludedResponses.length > 0) {
    runMultiObjectiveOptimization(false);
    const activeList = appState.responses.filter(r => appState.optIncludedResponses.includes(r));
    showToast(L(`'${respName}' excluida de optimización. Óptimo recalculado para: ${activeList.join(" + ")}.`, `'${respName}' excluded from optimization. Optimum recalculated for: ${activeList.join(" + ")}.`));
  } else {
    clearOptimizationOutput(L("Has excluido todas las respuestas. Haz clic en '+ Incluir' arriba para seleccionar qué parámetro optimizar.", "You have excluded all responses. Click '+ Include' above to choose what to optimize."));
    showToast(L(`'${respName}' excluida. Usa '+ Incluir' para seleccionar al menos una respuesta.`, `'${respName}' excluded. Use '+ Include' to select at least one response.`));
  }
}

function includeResponseInOpt(respIdx) {
  if (respIdx < 0 || respIdx >= appState.responses.length) return;
  saveCurrentGoalSpecs();
  const respName = appState.responses[respIdx];
  if (!appState.optIncludedResponses.includes(respName)) {
    appState.optIncludedResponses.push(respName);
    appState.optIncludedResponses = appState.responses.filter(r => appState.optIncludedResponses.includes(r));
  }
  renderGoalsTable(true);
  runMultiObjectiveOptimization(false);
  showToast(L(`'${respName}' incluida. Óptimo recalculado para: ${appState.optIncludedResponses.join(" + ")}.`, `'${respName}' included. Optimum recalculated for: ${appState.optIncludedResponses.join(" + ")}.`));
}

function includeAllResponsesInOpt() {
  saveCurrentGoalSpecs();
  appState.optIncludedResponses = appState.responses.slice();
  renderGoalsTable(true);
  runMultiObjectiveOptimization(false);
  showToast(L(`Todas las respuestas incluidas (${appState.optIncludedResponses.join(" + ")}).`, `All responses included (${appState.optIncludedResponses.join(" + ")}).`));
}

function renderGoalsTable(preserveExisting = false) {
  const table = document.getElementById("goals-config-table");
  if (preserveExisting) saveCurrentGoalSpecs();

  appState.optIncludedResponses = appState.optIncludedResponses.filter(r => appState.responses.includes(r));
  renderOptResponseSelectorBar();


  let html = `<thead class="bg-slate-50 border-b border-slate-200"><tr class="text-[11px] uppercase tracking-wider text-slate-600">
    <th class="py-2.5 px-3 text-left">Respuesta</th>
    <th class="py-2.5 px-2">Meta</th>
    <th class="py-2.5 px-2">Lím. Inferior</th>
    <th class="py-2.5 px-2">Objetivo (Target)</th>
    <th class="py-2.5 px-2">Lím. Superior</th>
    <th class="py-2.5 px-2">Peso (s)</th>
    <th class="py-2.5 px-2">Importancia</th>
    <th class="py-2.5 px-2">Quitar</th>
  </tr></thead><tbody class="divide-y divide-slate-100">`;

  const activeResponses = appState.responses
    .map((resp, idx) => ({ resp, idx }))
    .filter(item => appState.optIncludedResponses.includes(item.resp));

  if (!appState.responses.length) {
    html += `<tr><td colspan="8" class="py-5 text-xs text-slate-400 italic">No hay variables respuesta configuradas. Agrégalas en la pestaña Datos.</td></tr>`;
  } else if (!activeResponses.length) {
    html += `<tr><td colspan="8" class="py-5 text-xs text-slate-500">Todas las respuestas están excluidas. Haz clic en <strong>+ Incluir</strong> en la barra superior para agregar una o más respuestas a la optimización.</td></tr>`;
  }

  activeResponses.forEach(({ resp, idx }) => {
    const vals = appState.rows.map(r => r[resp]).filter(v => v !== null && v !== undefined && v !== "" && isFinite(Number(v))).map(Number);
    const autoMin = vals.length ? Number(Math.min(...vals).toFixed(4)) : 0;
    const autoMax = vals.length ? Number(Math.max(...vals).toFixed(4)) : 10;
    const autoMid = Number(((autoMin + autoMax) / 2).toFixed(4));
    const hasData = vals.length >= 2 && autoMax > autoMin;
    const saved = appState.savedGoalSpecs[resp];
    const d = (saved && !saved._auto) ? saved
      : { goal: saved ? saved.goal : "max", low: autoMin, target: autoMid, high: hasData ? autoMax : autoMin + 1, weight: 1.0, importance: 1.0, _auto: true };

    html += `<tr data-resp="${escapeHtml(resp)}" data-auto="${d._auto ? 1 : 0}">
      <td class="py-2 px-3 text-left font-bold text-slate-800">${escapeHtml(resp)}</td>
      <td class="py-2 px-2">
        <select onchange="markGoalEdited(this)" class="g-goal rounded-lg border border-slate-300 px-2 py-1 text-xs bg-white font-medium">
          <option value="max" ${d.goal === "max" ? "selected" : ""}>Maximizar</option>
          <option value="min" ${d.goal === "min" ? "selected" : ""}>Minimizar</option>
          <option value="target" ${d.goal === "target" ? "selected" : ""}>Objetivo</option>
          <option value="range" ${d.goal === "range" ? "selected" : ""}>Rango</option>
        </select>
      </td>
      <td class="py-2 px-2"><input type="number" step="any" value="${numAttr(d.low)}" onchange="markGoalEdited(this)" class="g-low w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs font-mono-code text-center" /></td>
      <td class="py-2 px-2"><input type="number" step="any" value="${numAttr(d.target)}" onchange="markGoalEdited(this)" class="g-target w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs font-mono-code text-center" /></td>
      <td class="py-2 px-2"><input type="number" step="any" value="${numAttr(d.high)}" onchange="markGoalEdited(this)" class="g-high w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs font-mono-code text-center" /></td>
      <td class="py-2 px-2"><input type="number" step="0.1" min="0.1" value="${numAttr(d.weight)}" onchange="markGoalEdited(this)" class="g-weight w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs font-mono-code text-center" /></td>
      <td class="py-2 px-2"><input type="number" step="0.1" min="0.1" value="${numAttr(d.importance)}" onchange="markGoalEdited(this)" class="g-imp w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs font-mono-code text-center" /></td>
      <td class="py-2 px-2 text-center">
        <button type="button" onclick="excludeResponseFromOpt(${idx})" class="w-7 h-7 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs transition cursor-pointer" title="Quitar de la optimización" aria-label="Quitar de la optimización">✕</button>
      </td>
    </tr>`;
  });
  html += `</tbody>`;
  table.innerHTML = html;
}

function runMultiObjectiveOptimization(notifyUser = true) {
  try {
    if (!Object.keys(appState.models).length) {
      if (appState.doe && appState.rows.length) runFullANOVAAndPlots(false);
      if (!Object.keys(appState.models).length) {
        clearOptimizationOutput(L("No hay modelos ajustados para optimizar.", "There are no fitted models to optimize."));
        if (notifyUser) showToast(L("No hay modelos ajustados para optimizar. Ingrese datos y ajuste el ANOVA (pestaña 03).", "There are no fitted models to optimize. Enter data and fit the ANOVA (tab 03)."), true);
      }
      return;
    }
    renderGoalsTable(true);

    const activeModels = {};
    const specs = {};
    const specErrors = [];
    document.querySelectorAll("#goals-config-table tbody tr[data-resp]").forEach(tr => {
      const r = tr.dataset.resp;
      if (!appState.models[r] || !appState.optIncludedResponses.includes(r)) return;
      const specObj = {
        goal: tr.querySelector(".g-goal").value,
        low: Number(tr.querySelector(".g-low").value),
        target: Number(tr.querySelector(".g-target").value),
        high: Number(tr.querySelector(".g-high").value),
        weight: Number(tr.querySelector(".g-weight").value),
        importance: Number(tr.querySelector(".g-imp").value)
      };
      const err = DerringerOptimizer.validateSpec(r, specObj);
      if (err) { specErrors.push(err); return; }
      activeModels[r] = appState.models[r];
      specs[r] = specObj;
    });

    if (specErrors.length) {
      clearOptimizationOutput(specErrors.join(" "));
      if (notifyUser) showToast(specErrors.join(" "), true);
      return;
    }

    const activeNames = Object.keys(activeModels);
    if (!activeNames.length) {
      clearOptimizationOutput(L("Incluya al menos una respuesta con modelo ajustado para calcular el punto óptimo.", "Include at least one response with a fitted model to compute the optimum."));
      if (notifyUser) showToast(L("Seleccione al menos una respuesta con modelo ajustado.", "Select at least one response with a fitted model."), true);
      return;
    }

    const alpha = getActiveAlpha();
    const confPct = Number(((1 - alpha) * 100).toFixed(1));
    const nConfirm = Math.min(50, Math.max(1, parseInt(document.getElementById("opt-n-confirm").value, 10) || 3));

    const doe = appState.doe;
    const opt = new DerringerOptimizer(doe, activeModels, specs);
    const top5 = opt.optimize(5);
    appState.topSolutions = top5;
    appState.optSpecsUsed = JSON.parse(JSON.stringify(specs));
    appState.optSettings = { nConfirm, alpha, confPct };
    if (!top5.length || top5[0].Deseabilidad_D <= 0) {
      clearOptimizationOutput(L("Ninguna formulación factible alcanza deseabilidad > 0 con las metas actuales. Revise los límites de las metas (deben estar dentro del rango que el modelo puede predecir).", "No feasible formulation reaches desirability > 0 with the current goals. Check the goal limits (they must lie within the range the model can predict)."));
      appState.topSolutions = top5;
      if (notifyUser) showToast(L("No se encontraron soluciones con D > 0.", "No solutions with D > 0 were found."), true);
      return;
    }

    const best = top5[0];
    const optPoint = {};
    const optVec = doe.names.map(n => {
      optPoint[n] = Number(best[n]);
      return Number(best[n]);
    });
    const optZ = doe.pvNames.length
      ? doe.processVars.map(pv => { const mid = (pv.low + pv.high) / 2, half = (pv.high - pv.low) / 2; return (Number(best[pv.name]) - mid) / half; })
      : [];

    const confirmRows = Object.entries(activeModels).map(([resp, mod]) => {
      const iv = mod.predictWithIntervals(optVec, nConfirm, alpha, optZ);
      const goalLbl = tr({ max: "Maximizar", min: "Minimizar", target: "Objetivo", range: "Rango" }[specs[resp].goal]);
      return {
        Respuesta: resp,
        Meta: goalLbl,
        Prediccion: iv.Prediccion_Optima,
        SE_Media: iv.SE_Media,
        [`IC_${confPct}%_Inf`]: iv.IC_Inf,
        [`IC_${confPct}%_Sup`]: iv.IC_Sup,
        [`IP_${confPct}%_Inf (n=${nConfirm})`]: iv.IP_Inf,
        [`IP_${confPct}%_Sup (n=${nConfirm})`]: iv.IP_Sup
      };
    });
    appState.confirmationRows = confirmRows;

    document.getElementById("opt-desir-badge").textContent = `Óptimo D = ${best.Deseabilidad_D}`;
    document.getElementById("opt-top5-table").innerHTML = renderTableHTML(top5, alpha);
    document.getElementById("opt-confirmation-table").innerHTML = renderTableHTML(confirmRows, alpha) +
      `<p class="mt-2 text-[11px] text-slate-500">${L(`IC: intervalo de confianza de la respuesta media. IP: intervalo de predicción para el promedio de n = ${nConfirm} corridas de confirmación. Si el promedio observado cae dentro del IP, el modelo queda confirmado.${optZ.length ? " Calculado en los niveles de proceso óptimos." : ""}`, `CI: confidence interval of the mean response. PI: prediction interval for the average of n = ${nConfirm} confirmation runs. If the observed average falls inside the PI, the model is confirmed.${optZ.length ? " Computed at the optimal process levels." : ""}`)}</p>`;
    updateConfidenceLabels();

    // Gráficos ternarios de Zona Factible y Deseabilidad (proceso en su nivel óptimo)
    const { sliceIdxs, sliceNames, fixedVec: centroidVec } = getActiveSliceInfo();
    // Para q > 3 el corte pasa por la formulación óptima (componentes fuera del corte fijos en el óptimo)
    const fixedVec = doe.q > 3 ? optVec.slice() : centroidVec;
    const { pts, activeSum } = getSliceGridPoints(doe, sliceIdxs, fixedVec, 64);
    const [aCol, bCol, cCol] = sliceNames;

    const sweetColors = [];
    const sweetText = [];
    const dVals = [];

    pts.forEach(p => {
      let allOk = true;
      for (const [resp, mod] of Object.entries(activeModels)) {
        if (!DerringerOptimizer.meetsSpec(mod.predictOne(p.vec, optZ), specs[resp])) { allOk = false; break; }
      }
      sweetColors.push(allOk ? "#10b981" : "#e2e8f0");
      sweetText.push(
        allOk
          ? (activeNames.length === 1 ? L(`Cumple meta (${activeNames[0]})`, `Meets goal (${activeNames[0]})`) : L("Cumple todas las metas", "Meets all goals"))
          : L("Fuera de especificación", "Out of specification")
      );
      dVals.push(opt.evaluate(p.vec, optZ).D);
    });

    const optA = optPoint[aCol] / activeSum;
    const optB = optPoint[bCol] / activeSum;
    const optC = optPoint[cCol] / activeSum;

    // 1. Overlay / Sweet Spot
    Plotly.newPlot("plot-overlay-sweetspot", [
      {
        type: "scatterternary",
        mode: "markers",
        a: pts.map(p => p.a),
        b: pts.map(p => p.b),
        c: pts.map(p => p.c),
        marker: { size: 6, color: sweetColors },
        text: sweetText,
        hovertemplate: `${aCol}: %{a:.3f}<br>${bCol}: %{b:.3f}<br>${cCol}: %{c:.3f}<br><b>%{text}</b><extra></extra>`,
        name: "Región"
      },
      {
        type: "scatterternary",
        mode: "markers+text",
        a: [optA], b: [optB], c: [optC],
        marker: { symbol: "star", size: 15, color: "#e11d48", line: { width: 1.5, color: "#ffffff" } },
        text: ["Óptimo"],
        textposition: "top center",
        textfont: { size: 11, color: "#0f172a" },
        name: "Óptimo"
      }
    ], {
      margin: { t: 48, r: 44, b: 44, l: 44 },
      ternary: {
        sum: 1,
        domain: { x: [0.04, 0.96], y: [0.06, 0.88] },
        aaxis: { title: { text: aCol, font: { size: 12 } }, min: 0, linewidth: 1.5, tickfont: { size: 10 } },
        baxis: { title: { text: bCol, font: { size: 12 } }, min: 0, linewidth: 1.5, tickfont: { size: 10 } },
        caxis: { title: { text: cCol, font: { size: 12 } }, min: 0, linewidth: 1.5, tickfont: { size: 10 } }
      },
      showlegend: false,
      paper_bgcolor: "white"
    }, PLOT_CONFIG);

    // 2. Mapa Ternario de Deseabilidad Global
    Plotly.newPlot("plot-desirability-ternary", [
      {
        type: "scatterternary",
        mode: "markers",
        a: pts.map(p => p.a),
        b: pts.map(p => p.b),
        c: pts.map(p => p.c),
        marker: {
          size: 6,
          color: dVals,
          colorscale: "Viridis",
          cmin: 0,
          cmax: 1,
          showscale: true,
          colorbar: { title: { text: "D", font: { size: 11 } }, thickness: 14, len: 0.78, x: 1.04 }
        },
        hovertemplate: `${aCol}: %{a:.3f}<br>${bCol}: %{b:.3f}<br>${cCol}: %{c:.3f}<br><b>Deseabilidad D: %{marker.color:.4f}</b><extra></extra>`,
        name: "Deseabilidad"
      },
      {
        type: "scatterternary",
        mode: "markers+text",
        a: [optA], b: [optB], c: [optC],
        marker: { symbol: "star", size: 15, color: "#e11d48", line: { width: 1.5, color: "#ffffff" } },
        text: [`D=${best.Deseabilidad_D}`],
        textposition: "top center",
        textfont: { size: 11, color: "#0f172a" },
        name: "Óptimo"
      }
    ], {
      margin: { t: 48, r: 78, b: 44, l: 44 },
      ternary: {
        sum: 1,
        domain: { x: [0.02, 0.90], y: [0.06, 0.88] },
        aaxis: { title: { text: aCol, font: { size: 12 } }, min: 0, linewidth: 1.5, tickfont: { size: 10 } },
        baxis: { title: { text: bCol, font: { size: 12 } }, min: 0, linewidth: 1.5, tickfont: { size: 10 } },
        caxis: { title: { text: cCol, font: { size: 12 } }, min: 0, linewidth: 1.5, tickfont: { size: 10 } }
      },
      showlegend: false,
      paper_bgcolor: "white"
    }, PLOT_CONFIG);

    // 3. Perfiles de Deseabilidad (Barras + Composición Óptima)
    const bestEval = opt.evaluate(optVec, optZ);
    const pvTxt = doe.pvNames.map(pv => `${pv}: ${best[pv]}`);
    const blendSummary = [...doe.names.map(n => `${n}: ${optPoint[n].toFixed(4)}`), ...pvTxt].join("  |  ");
    document.getElementById("opt-ramps-subtitle").textContent = blendSummary;

    const barX = [...activeNames, "GLOBAL (D)"];
    const barY = [...activeNames.map(r => Number(bestEval.ind[r].toFixed(4))), best.Deseabilidad_D];
    const barColors = [...activeNames.map(() => "#0d9488"), "#ea580c"];

    const compPalette = ["#0ea5e9", "#f59e0b", "#10b981", "#8b5cf6", "#e11d48", "#14b8a6", "#6366f1", "#ec4899", "#84cc16", "#f97316"];
    const compX = doe.names;
    const compY = doe.names.map(n => optPoint[n]);
    const compColors = compX.map((_, ci) => compPalette[ci % compPalette.length]);

    Plotly.newPlot("plot-desirability-ramps", [
      {
        type: "bar",
        x: compX,
        y: compY,
        text: compY.map(v => v.toFixed(4)),
        textposition: "outside",
        marker: { color: compColors },
        xaxis: "x",
        yaxis: "y",
        name: "Proporción Óptima"
      },
      {
        type: "bar",
        x: barX,
        y: barY,
        text: barY.map(v => v.toFixed(3)),
        textposition: "outside",
        marker: { color: barColors },
        xaxis: "x2",
        yaxis: "y2",
        name: "Deseabilidad"
      }
    ], {
      grid: { rows: 1, columns: 2, pattern: "independent", xgap: 0.14 },
      margin: { t: 44, r: 28, b: 64, l: 60 },
      showlegend: false,
      paper_bgcolor: "white",
      plot_bgcolor: "white",
      xaxis: { title: { text: "Componentes de la Mezcla" } },
      yaxis: { title: { text: "Proporción / Cantidad" }, range: [0, Math.max(...compY, 0) * 1.25 || doe.total], gridcolor: "#f1f5f9" },
      xaxis2: { title: { text: "Indicadores de Deseabilidad" } },
      yaxis2: { title: { text: "Deseabilidad (0 – 1)" }, range: [0, 1.18], gridcolor: "#f1f5f9" },
      annotations: [
        { text: "<b>Formulación Óptima</b>", xref: "x domain", yref: "y domain", x: 0.5, y: 1.09, showarrow: false, font: { size: 12, color: "#1e293b" } },
        { text: "<b>Deseabilidad Individual y Global (D)</b>", xref: "x2 domain", yref: "y2 domain", x: 0.5, y: 1.09, showarrow: false, font: { size: 12, color: "#1e293b" } }
      ]
    }, PLOT_CONFIG);

    if (notifyUser) showToast(L(`Óptimo calculado para ${activeNames.join(" + ")} (D = ${best.Deseabilidad_D}).`, `Optimum computed for ${activeNames.join(" + ")} (D = ${best.Deseabilidad_D}).`));
  } catch (err) {
    showToast(err.message, true);
  }
}

// =========================================================================
// 11. PROYECTOS (JSON), EXPORTACIÓN EXCEL E INFORMES PDF
// =========================================================================
const APP_VERSION = "1.1";

function todayStamp() {
  const d = new Date();
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function stripInternal(rows) {
  return (rows || []).map(r => {
    const o = {};
    Object.keys(r).forEach(k => { if (!k.startsWith("_")) o[k] = r[k]; });
    return o;
  });
}

// ---------- Guardar / abrir proyecto ----------
function saveProjectFile() {
  saveCurrentGoalSpecs();
  const doe = appState.doe;
  const project = {
    app: "MorDesigForm",
    version: APP_VERSION,
    savedAt: new Date().toISOString(),
    ingredients: appState.ingredients,
    processVars: appState.processVars,
    responses: appState.responses,
    optIncludedResponses: appState.optIncludedResponses,
    savedGoalSpecs: appState.savedGoalSpecs,
    designSettings: appState.designSettings || readDesignSettings(),
    doeSpec: doe ? {
      ingredients: doe.names.map((n, i) => ({ name: n, min: doe.lowersRaw[i], max: doe.uppersRaw[i] })),
      total: doe.total,
      seed: doe.seed,
      processVars: doe.processVars
    } : null,
    rows: appState.rows,
    ui: {
      poly: document.getElementById("anova-poly-select").value,
      alphaSel: document.getElementById("anova-alpha-select").value,
      customAlpha: document.getElementById("custom-alpha-input").value,
      backward: document.getElementById("anova-backward-chk").checked,
      nConfirm: document.getElementById("opt-n-confirm").value,
      slice: document.getElementById("ternary-slice-select").value
    }
  };
  downloadBlob(new Blob([JSON.stringify(project, null, 2)], { type: "application/json" }), `MorDesigForm_${L("Proyecto", "Project")}_${todayStamp()}.json`);
  showToast(L("Proyecto guardado (.json). Ábralo luego con 'Abrir proyecto'.", "Project saved (.json). Open it later with 'Open project'."));
}

function applyDesignSettingsToUI(st) {
  if (!st) return;
  const radio = document.querySelector(`input[name="design-type"][value="${st.designType}"]`);
  if (radio) radio.checked = true;
  onDesignTypeChange();
  document.getElementById("mixture-total").value = st.total;
  document.getElementById("opt-seed").value = st.seed;
  document.getElementById("design-degree").value = String(st.degree);
  document.getElementById("aug-center").checked = !!st.augCenter;
  document.getElementById("aug-axial").checked = !!st.augAxial;
  const rm = document.querySelector(`input[name="rep-mode"][value="${st.repMode}"]`);
  if (rm) rm.checked = true;
  document.getElementById("rep-all-count").value = String(st.repAll);
  ["Vertex", "Edge", "Center", "Axial"].forEach(k => {
    const el = document.getElementById(`rep-${k.toLowerCase()}`);
    if (el && st[`rep${k}`]) el.value = st[`rep${k}`];
  });
  document.getElementById("opt-randomize").checked = !!st.randomize;
  if (st.fdsModel) document.getElementById("fds-model-type").value = st.fdsModel;
  toggleRepModeUI();
}

// Valida y limpia un proyecto abierto desde archivo: solo tipos esperados, números como números,
// textos recortados. Así un archivo manipulado no puede inyectar código ni romper el estado.
function sanitizeProject(pj) {
  const fail = () => { throw new Error(L("El archivo no es un proyecto de MorDesigForm válido.", "The file is not a valid MorDesigForm project.")); };
  if (!pj || typeof pj !== "object" || pj.app !== "MorDesigForm") fail();
  const txt = (v, max = 60) => String(v ?? "").trim().slice(0, max);
  const num = (v, def = 0) => { const n = Number(v); return Number.isFinite(n) ? n : def; };
  const numOrNull = v => (v === null || v === undefined || v === "" ? null : (Number.isFinite(Number(v)) ? Number(v) : null));
  const arr = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
  const ing = arr(pj.ingredients, 10).map(i => ({ name: txt(i && i.name), min: num(i && i.min), max: num(i && i.max, 1) }));
  if (ing.length < 3) fail();
  const pvs = arr(pj.processVars, 2).map(v => ({ name: txt(v && v.name), low: num(v && v.low), high: num(v && v.high, 1) }));
  const responses = [...new Set(arr(pj.responses, 30).map(r => txt(r)).filter(Boolean))];
  const goals = {};
  const specsIn = pj.savedGoalSpecs && typeof pj.savedGoalSpecs === "object" ? pj.savedGoalSpecs : {};
  responses.forEach(r => {
    const g = specsIn[r];
    if (!g || typeof g !== "object") return;
    goals[r] = {
      goal: ["max", "min", "target", "range"].includes(g.goal) ? g.goal : "max",
      low: num(g.low), target: num(g.target), high: num(g.high, 1),
      weight: num(g.weight, 1), importance: num(g.importance, 1), _auto: !!g._auto
    };
  });
  let doeSpec = null;
  if (pj.doeSpec && typeof pj.doeSpec === "object") {
    const di = arr(pj.doeSpec.ingredients, 10).map(i => ({ name: txt(i && i.name), min: num(i && i.min), max: num(i && i.max, 1) }));
    if (di.length >= 3) {
      doeSpec = {
        ingredients: di, total: num(pj.doeSpec.total, 1), seed: Math.trunc(num(pj.doeSpec.seed, 42)),
        processVars: arr(pj.doeSpec.processVars, 2).map(v => ({ name: txt(v && v.name), low: num(v && v.low), high: num(v && v.high, 1) }))
      };
    }
  }
  const rows = doeSpec ? arr(pj.rows, 5000).map((r, k) => {
    const o = {
      Orden_Estandar: Math.trunc(num(r && r.Orden_Estandar, k + 1)),
      Orden_Corrida: Math.trunc(num(r && r.Orden_Corrida, k + 1)),
      Tipo_Punto: txt(r && r.Tipo_Punto, 80)
    };
    doeSpec.ingredients.forEach(i => { o[i.name] = num(r && r[i.name]); });
    doeSpec.processVars.forEach(v => { o[v.name] = num(r && r[v.name]); });
    responses.forEach(resp => { o[resp] = numOrNull(r && r[resp]); });
    return o;
  }) : [];
  const ui = pj.ui && typeof pj.ui === "object" ? pj.ui : {};
  const ds = pj.designSettings && typeof pj.designSettings === "object" ? pj.designSettings : null;
  return {
    app: "MorDesigForm",
    ingredients: ing,
    processVars: pvs,
    responses,
    optIncludedResponses: arr(pj.optIncludedResponses, 30).map(r => txt(r)).filter(r => responses.includes(r)),
    savedGoalSpecs: goals,
    designSettings: ds ? {
      designType: ["extreme_vertices", "simplex_centroid", "simplex_lattice"].includes(ds.designType) ? ds.designType : "extreme_vertices",
      designLabel: txt(ds.designLabel, 40), total: num(ds.total, 1), seed: Math.trunc(num(ds.seed, 42)),
      degree: Math.min(3, Math.max(1, Math.trunc(num(ds.degree, 2)))), augCenter: !!ds.augCenter, augAxial: !!ds.augAxial,
      repMode: ds.repMode === "by_type" ? "by_type" : "all",
      repAll: Math.min(5, Math.max(1, Math.trunc(num(ds.repAll, 2)))),
      repVertex: Math.min(5, Math.max(1, Math.trunc(num(ds.repVertex, 2)))), repEdge: Math.min(5, Math.max(1, Math.trunc(num(ds.repEdge, 1)))),
      repCenter: Math.min(8, Math.max(1, Math.trunc(num(ds.repCenter, 3)))), repAxial: Math.min(5, Math.max(1, Math.trunc(num(ds.repAxial, 1)))),
      randomize: !!ds.randomize, fdsModel: ["linear", "quadratic", "special_cubic"].includes(ds.fdsModel) ? ds.fdsModel : "quadratic"
    } : null,
    doeSpec,
    rows,
    ui: {
      poly: ["linear", "quadratic", "special_cubic", "full_cubic"].includes(ui.poly) ? ui.poly : "quadratic",
      alphaSel: ["0.05", "0.10", "custom"].includes(ui.alphaSel) ? ui.alphaSel : "0.05",
      customAlpha: String(Math.min(0.49, Math.max(0.001, num(ui.customAlpha, 0.01)))),
      backward: ui.backward !== false,
      nConfirm: Math.min(50, Math.max(1, Math.trunc(num(ui.nConfirm, 3)))),
      slice: /^\d+,\d+,\d+$/.test(String(ui.slice || "")) ? String(ui.slice) : "0,1,2"
    }
  };
}

function openProjectFile(input) {
  const file = input.files && input.files[0];
  input.value = "";
  if (!file) return;
  if (file.size > 20 * 1024 * 1024) {
    showToast(L("El archivo es demasiado grande para ser un proyecto (máx. 20 MB).", "The file is too large to be a project (max. 20 MB)."), true);
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const pj = sanitizeProject(JSON.parse(reader.result));
      appState.ingredients = pj.ingredients || appState.ingredients;
      appState.processVars = pj.processVars || [];
      appState.responses = pj.responses || [];
      appState.optIncludedResponses = pj.optIncludedResponses || appState.responses.slice();
      appState.savedGoalSpecs = pj.savedGoalSpecs || {};
      appState.designSettings = pj.designSettings || null;
      appState.models = {};
      appState.modelErrors = {};
      applyDesignSettingsToUI(pj.designSettings);
      if (pj.ui) {
        document.getElementById("anova-poly-select").value = pj.ui.poly || "quadratic";
        document.getElementById("anova-alpha-select").value = pj.ui.alphaSel || "0.05";
        document.getElementById("custom-alpha-input").value = pj.ui.customAlpha || "0.01";
        document.getElementById("custom-alpha-wrap").classList.toggle("hidden", pj.ui.alphaSel !== "custom");
        document.getElementById("anova-backward-chk").checked = pj.ui.backward !== false;
        document.getElementById("opt-n-confirm").value = pj.ui.nConfirm || 3;
      }
      renderIngredientsTable();
      renderProcessVars();

      if (pj.doeSpec && Array.isArray(pj.rows) && pj.rows.length) {
        const ds = pj.doeSpec;
        appState.doe = new MixtureDOE(ds.ingredients, ds.total, ds.seed, ds.processVars || []);
        appState.rows = pj.rows;
        populateSliceSelector();
        if (pj.ui && pj.ui.slice) {
          const sel = document.getElementById("ternary-slice-select");
          if ([...sel.options].some(o => o.value === pj.ui.slice)) sel.value = pj.ui.slice;
        }
        const fdsModel = (pj.designSettings && pj.designSettings.fdsModel) || "quadratic";
        appState.fds = appState.doe.evaluateFDS(appState.rows, fdsModel, 2000);
        renderFDSVisuals(appState.rows.length, appState.fds);
      } else {
        appState.doe = null;
        appState.rows = [];
        renderFDSPlaceholder();
      }
      renderExperimentalTable();
      renderGoalsTable(false);
      updateConfidenceLabels();
      if (appState.doe) runFullANOVAAndPlots(false);
      showToast(L(`Proyecto '${file.name}' abierto.`, `Project '${file.name}' opened.`));
    } catch (err) {
      showToast(L("No se pudo abrir el proyecto: ", "Could not open the project: ") + err.message, true);
    }
  };
  reader.readAsText(file);
}

// ---------- Excel ----------
function exportCompleteExcel() {
  try {
    if (typeof XLSX === "undefined") throw new Error(L("No se cargó la librería de Excel (revise su conexión a internet).", "The Excel library did not load (check your internet connection)."));
    if (!appState.rows.length) {
      showToast(L("No hay datos experimentales para exportar.", "There is no experimental data to export."), true);
      return;
    }
    const wb = XLSX.utils.book_new();
    const usedNames = new Set();
    const sheetEN = { Configuracion: "Settings", Matriz_DOE: "DOE_Matrix", Resumen_Modelos: "Model_Summary", Metas_Optimizacion: "Optimization_Goals", Optimizacion_Top5: "Optimization_Top5", Confirmacion_IC_IP: "Confirmation_CI_PI" };
    const trRows = rows => I18N.lang !== "en" ? rows : rows.map(r => {
      const o = {};
      Object.entries(r).forEach(([k, v]) => {
        const kk = tr(k.replace(/_/g, " "));
        o[kk === k.replace(/_/g, " ") ? k : kk.replace(/ /g, "_")] = typeof v === "string" ? tr(v) : v;
      });
      return o;
    });
    const addSheet = (rowsIn, nameIn) => {
      const rows = trRows(rowsIn);
      const name = I18N.lang === "en" ? (sheetEN[nameIn] || nameIn.replace(/^Coef_/, "Coef_").replace(/^Resid_/, "Resid_")) : nameIn;
      let base = name.replace(/[\\/*?:[\]]/g, "").slice(0, 31) || "Hoja";
      let nm = base, k = 2;
      while (usedNames.has(nm.toLowerCase())) { nm = `${base.slice(0, 28)}_${k++}`; }
      usedNames.add(nm.toLowerCase());
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.length ? rows : [{ Nota: "Sin datos" }]), nm);
    };

    const doe = appState.doe;
    const st = appState.designSettings || {};
    addSheet([
      { Campo: "Software", Valor: `MorDesigForm v${APP_VERSION}` },
      { Campo: L("Fecha", "Date"), Valor: new Date().toLocaleString(I18N.lang === "en" ? "en-US" : "es-PE") },
      { Campo: L("Tipo de diseño", "Design type"), Valor: st.designLabel || "" },
      { Campo: L("Grado", "Degree"), Valor: st.degree },
      { Campo: L("Total de la mezcla", "Mixture total"), Valor: doe ? doe.total : "" },
      { Campo: L("Semilla", "Seed"), Valor: doe ? doe.seed : "" },
      { Campo: L("Corridas", "Runs"), Valor: appState.rows.length },
      ...(doe ? doe.names.map((n, i) => ({ Campo: `${L("Componente", "Component")} ${n}`, Valor: `[${doe.lowersRaw[i]}, ${doe.uppersRaw[i]}]` })) : []),
      ...(doe ? doe.processVars.map(pv => ({ Campo: `${L("Proceso", "Process")} ${pv.name}`, Valor: `${L("bajo", "low")} ${pv.low} / ${L("alto", "high")} ${pv.high}` })) : [])
    ], "Configuracion");
    addSheet(appState.rows, "Matriz_DOE");

    const summary = [];
    Object.entries(appState.models).forEach(([resp, mod]) => {
      const fs = mod.fitStats;
      summary.push({ Respuesta: resp, Modelo: MODEL_LABELS[mod.modelType], N: fs.n, S: fs.S, R2_pct: fs.R2_pct, R2_aj_pct: fs.R2_adj_pct, R2_pred_pct: fs.R2_pred_pct, PRESS: fs.PRESS, CV_pct: fs.CV_pct, Adeq_Precision: fs.Adeq_Precision, Ecuacion_Real: `${resp} = ${mod.eqReal}`, Ecuacion_Pseudo: `${resp} = ${mod.eqPseudo}` });
    });
    if (summary.length) addSheet(summary, "Resumen_Modelos");

    Object.entries(appState.models).forEach(([resp, mod]) => {
      const tag = resp.replace(/[\\/*?:[\]]/g, "").slice(0, 18);
      addSheet(stripInternal(mod.smss), `SMSS_${tag}`);
      addSheet(stripInternal(mod.anova), `ANOVA_${tag}`);
      addSheet(stripInternal(mod.coefs), `Coef_${tag}`);
      addSheet(mod.diag.yReal.map((y, i) => ({ Orden_Corrida: mod.diag.runOrder[i], Real: y, Predicho: Number(mod.diag.yPred[i].toFixed(5)), Residual: Number(mod.diag.resid[i].toFixed(5)), Outlier_t: Number(mod.diag.rExt[i].toFixed(4)), Cook_D: Number(mod.diag.cooksD[i].toFixed(4)), Leverage: Number(mod.diag.leverage[i].toFixed(4)) })), `Resid_${tag}`);
    });

    if (Object.keys(appState.optSpecsUsed || {}).length) {
      addSheet(Object.entries(appState.optSpecsUsed).map(([r, s]) => ({ Respuesta: r, Meta: s.goal, Lim_Inferior: s.low, Objetivo: s.target, Lim_Superior: s.high, Peso_s: s.weight, Importancia: s.importance })), "Metas_Optimizacion");
    }
    if (appState.topSolutions.length) addSheet(stripInternal(appState.topSolutions), "Optimizacion_Top5");
    if (appState.confirmationRows.length) addSheet(stripInternal(appState.confirmationRows), "Confirmacion_IC_IP");

    XLSX.writeFile(wb, `MorDesigForm_${L("Reporte", "Report")}_${todayStamp()}.xlsx`);
    showToast(L("Archivo Excel descargado.", "Excel file downloaded."));
  } catch (err) {
    showToast(L("Error al exportar Excel: ", "Error exporting Excel: ") + err.message, true);
  }
}

// ---------- Informes PDF ----------
function togglePdfMenu(ev) {
  ev.stopPropagation();
  document.getElementById("pdf-menu").classList.toggle("hidden");
}
document.addEventListener("click", (ev) => {
  const menu = document.getElementById("pdf-menu");
  if (menu && !menu.contains(ev.target)) menu.classList.add("hidden");
});

class PdfReport {
  static async create(title, subtitle) {
    const { PDFDocument, StandardFonts } = PDFLib;
    const doc = await PDFDocument.create();
    doc.setTitle(title);
    doc.setAuthor("MorDesigForm");
    doc.setCreator(`MorDesigForm v${APP_VERSION}`);
    doc.setProducer("MorDesigForm");
    doc.setLanguage(I18N.lang);
    const r = new PdfReport(doc, title, subtitle);
    r.font = await doc.embedFont(StandardFonts.Helvetica);
    r.bold = await doc.embedFont(StandardFonts.HelveticaBold);
    r.mono = await doc.embedFont(StandardFonts.Courier);
    r.charset = new Set(r.font.getCharacterSet());
    r.newPage();
    return r;
  }

  constructor(doc, title, subtitle) {
    this.doc = doc;
    this.title = title;
    this.subtitle = subtitle || "";
    this.W = 595.28;
    this.H = 841.89;
    this.M = 46;
    this.pages = [];
    const { rgb } = PDFLib;
    this.c = {
      navy: rgb(0.118, 0.227, 0.541),
      indigo: rgb(0.118, 0.106, 0.294),
      text: rgb(0.059, 0.09, 0.165),
      muted: rgb(0.39, 0.45, 0.55),
      line: rgb(0.886, 0.91, 0.941),
      head: rgb(0.945, 0.957, 0.976),
      zebra: rgb(0.973, 0.98, 0.988),
      white: rgb(1, 1, 1),
      sig: rgb(0.263, 0.22, 0.792),
      red: rgb(0.745, 0.071, 0.235),
      green: rgb(0.016, 0.471, 0.341)
    };
  }

  clean(t) {
    const map = { "α": I18N.lang === "en" ? "alpha" : "alfa", "λ": "lambda", "Σ": I18N.lang === "en" ? "Sum" : "Suma", "ᵢ": "i", "≤": "<=", "≥": ">=", "−": "-", "→": "->", "√": "raiz ", "σ": "sigma", "χ": "chi", "Δ": "Delta", "✓": "", "✕": "x", "★": "*", "ⱼ": "j", "ₖ": "k", "Ⅰ": "I", "…": "..." };
    let s = String(t ?? "").replace(/[αλΣᵢ≤≥−→√σχΔ✓✕★ⱼₖⅠ…]/g, ch => map[ch] ?? "");
    let out = "";
    for (const ch of s) {
      if (ch === "\n" || ch === "\t") { out += " "; continue; }
      out += this.charset.has(ch.codePointAt(0)) ? ch : "?";
    }
    return out;
  }

  newPage() {
    const page = this.doc.addPage([this.W, this.H]);
    this.pages.push(page);
    this.page = page;
    page.drawRectangle({ x: 0, y: this.H - 30, width: this.W, height: 30, color: this.c.navy });
    page.drawText("MorDesigForm", { x: this.M, y: this.H - 20, size: 11, font: this.bold, color: this.c.white });
    const t = this.clean(this.title);
    const tw = this.font.widthOfTextAtSize(t, 8.5);
    page.drawText(t, { x: this.W - this.M - tw, y: this.H - 19, size: 8.5, font: this.font, color: this.c.white });
    this.y = this.H - 54;
  }

  ensure(h) {
    if (this.y - h < this.M + 18) this.newPage();
  }

  gap(h = 6) { this.y -= h; }

  wrap(text, font, size, maxW) {
    const words = this.clean(text).split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = "";
    words.forEach(w => {
      const tryLine = cur ? cur + " " + w : w;
      if (font.widthOfTextAtSize(tryLine, size) <= maxW) { cur = tryLine; return; }
      if (cur) lines.push(cur);
      // palabra más larga que el ancho: cortar por caracteres
      let rest = w;
      while (font.widthOfTextAtSize(rest, size) > maxW) {
        let k = rest.length;
        while (k > 1 && font.widthOfTextAtSize(rest.slice(0, k), size) > maxW) k--;
        lines.push(rest.slice(0, k));
        rest = rest.slice(k);
      }
      cur = rest;
    });
    if (cur) lines.push(cur);
    return lines.length ? lines : [""];
  }

  h1(t) {
    this.ensure(60);
    this.gap(6);
    this.page.drawText(this.clean(t), { x: this.M, y: this.y - 14, size: 15, font: this.bold, color: this.c.navy });
    this.y -= 22;
    this.page.drawLine({ start: { x: this.M, y: this.y }, end: { x: this.W - this.M, y: this.y }, thickness: 1.2, color: this.c.navy });
    this.y -= 12;
  }

  h2(t) {
    this.ensure(44);
    this.gap(4);
    this.wrap(t, this.bold, 11.5, this.W - 2 * this.M).forEach(line => {
      this.page.drawText(line, { x: this.M, y: this.y - 11, size: 11.5, font: this.bold, color: this.c.indigo });
      this.y -= 15;
    });
    this.y -= 3;
  }

  h3(t) {
    this.ensure(34);
    this.page.drawText(this.clean(t), { x: this.M, y: this.y - 9.5, size: 9.5, font: this.bold, color: this.c.text });
    this.y -= 15;
  }

  para(t, { size = 9.3, font = null, color = null, indent = 0 } = {}) {
    const f = font || this.font;
    const lh = size * 1.38;
    this.wrap(t, f, size, this.W - 2 * this.M - indent).forEach(line => {
      this.ensure(lh);
      this.page.drawText(line, { x: this.M + indent, y: this.y - size, size, font: f, color: color || this.c.text });
      this.y -= lh;
    });
    this.y -= 4;
  }

  bullets(list, size = 9) {
    list.forEach(item => {
      const lines = this.wrap(item, this.font, size, this.W - 2 * this.M - 12);
      lines.forEach((line, k) => {
        this.ensure(size * 1.38);
        if (k === 0) this.page.drawText("-", { x: this.M + 2, y: this.y - size, size, font: this.bold, color: this.c.navy });
        this.page.drawText(line, { x: this.M + 12, y: this.y - size, size, font: this.font, color: this.c.text });
        this.y -= size * 1.38;
      });
    });
    this.y -= 4;
  }

  cellText(col, val) {
    if (val === null || val === undefined || val === "") return "-";
    if ((col === "Valor_p" || col === "p_Falta_Ajuste") && typeof val === "number") return fmtP(val);
    return typeof val === "string" ? tr(val) : String(val);
  }

  table(rows, { maxFont = 8.4, minFont = 6.2, firstColW = null } = {}) {
    if (!rows || !rows.length) { this.para(L("Sin datos disponibles.", "No data available."), { color: this.c.muted }); return; }
    const cols = Object.keys(rows[0]).filter(c => !c.startsWith("_"));
    const AW = this.W - 2 * this.M;
    const pad = 4;
    const head = cols.map(c => this.clean(tr(c.replace(/_/g, " "))));
    const body = rows.map(r => cols.map(c => this.clean(this.cellText(c, r[c]))));
    const natural = (size) => cols.map((_, j) => {
      const hw = this.bold.widthOfTextAtSize(head[j], size);
      const bw = Math.max(...body.map(row => this.font.widthOfTextAtSize(row[j], size)));
      return Math.min(Math.max(hw, bw) + 2 * pad, j === 0 ? (firstColW || 210) : 170);
    });
    let size = maxFont;
    let widths = natural(size);
    while (widths.reduce((a, b) => a + b, 0) > AW && size > minFont) {
      size -= 0.3;
      widths = natural(size);
    }
    // Si aún no cabe, dividir en bloques de columnas repitiendo la primera
    const chunks = [];
    if (widths.reduce((a, b) => a + b, 0) <= AW) {
      chunks.push(cols.map((_, j) => j));
    } else {
      let cur = [0], wsum = widths[0];
      for (let j = 1; j < cols.length; j++) {
        if (wsum + widths[j] > AW) { chunks.push(cur); cur = [0]; wsum = widths[0]; }
        cur.push(j);
        wsum += widths[j];
      }
      chunks.push(cur);
    }

    const rowH = size * 1.85;
    chunks.forEach((idxs, ci) => {
      if (chunks.length > 1) this.para(L(`(Tabla, parte ${ci + 1} de ${chunks.length})`, `(Table, part ${ci + 1} of ${chunks.length})`), { size: 7.5, color: this.c.muted });
      let ws = idxs.map(j => widths[j]);
      const tot = ws.reduce((a, b) => a + b, 0);
      if (tot < AW && idxs.length > 1) ws = ws.map(w => w * Math.min(AW / tot, 1.6));
      const drawHeader = () => {
        this.ensure(rowH * 2);
        let x = this.M;
        const totalW = ws.reduce((a, b) => a + b, 0);
        this.page.drawRectangle({ x: this.M, y: this.y - rowH, width: totalW, height: rowH, color: this.c.head });
        idxs.forEach((j, k) => {
          const txt = this.fit(head[j], this.bold, size, ws[k] - 2 * pad);
          this.page.drawText(txt, { x: x + pad, y: this.y - rowH + size * 0.62, size, font: this.bold, color: this.c.text });
          x += ws[k];
        });
        this.y -= rowH;
      };
      drawHeader();
      body.forEach((row, ri) => {
        if (this.y - rowH < this.M + 18) { this.newPage(); drawHeader(); }
        let x = this.M;
        const totalW = ws.reduce((a, b) => a + b, 0);
        if (ri % 2 === 1) this.page.drawRectangle({ x: this.M, y: this.y - rowH, width: totalW, height: rowH, color: this.c.zebra });
        idxs.forEach((j, k) => {
          const col = cols[j];
          const raw = rows[ri][col];
          let color = this.c.text;
          if ((col === "Valor_p") && typeof raw === "number") color = raw < this.alpha ? this.c.sig : this.c.muted;
          if ((col === "p_Falta_Ajuste") && typeof raw === "number") color = raw < this.alpha ? this.c.red : this.c.green;
          const txt = this.fit(row[j], k === 0 ? this.bold : this.font, size, ws[k] - 2 * pad);
          this.page.drawText(txt, { x: x + pad, y: this.y - rowH + size * 0.62, size, font: k === 0 ? this.bold : this.font, color });
          x += ws[k];
        });
        this.page.drawLine({ start: { x: this.M, y: this.y - rowH }, end: { x: this.M + totalW, y: this.y - rowH }, thickness: 0.4, color: this.c.line });
        this.y -= rowH;
      });
      this.y -= 8;
    });
  }

  fit(text, font, size, maxW) {
    if (font.widthOfTextAtSize(text, size) <= maxW) return text;
    let t = text;
    while (t.length > 1 && font.widthOfTextAtSize(t + "...", size) > maxW) t = t.slice(0, -1);
    return t + "...";
  }

  async image(dataUrl, ratio, caption, maxH = 420) {
    if (!dataUrl) { this.para(L(`[Gráfico no disponible: ${caption}]`, `[Chart not available: ${caption}]`), { color: this.c.muted }); return; }
    const img = await this.doc.embedPng(dataUrl);
    const AW = this.W - 2 * this.M;
    let w = AW, h = AW * ratio;
    if (h > maxH) { h = maxH; w = h / ratio; }
    this.ensure(h + 22);
    const x = this.M + (AW - w) / 2;
    this.page.drawImage(img, { x, y: this.y - h, width: w, height: h });
    this.page.drawRectangle({ x, y: this.y - h, width: w, height: h, borderColor: this.c.line, borderWidth: 0.6 });
    this.y -= h + 4;
    if (caption) this.para(caption, { size: 8, color: this.c.muted });
  }

  async imagePair(items, maxH = 300) {
    const list = items.filter(Boolean);
    if (!list.length) return;
    if (list.length === 1) { await this.image(list[0].dataUrl, list[0].ratio, list[0].caption, maxH); return; }
    const AW = this.W - 2 * this.M, gapX = 14;
    const w = (AW - gapX) / 2;
    const h = Math.min(maxH, Math.max(...list.map(it => w * it.ratio)));
    const capLines = list.map(it => this.wrap(it.caption || "", this.font, 7.6, w));
    const capH = Math.max(...capLines.map(l => l.length)) * 10.5;
    this.ensure(h + capH + 12);
    for (let k = 0; k < list.length; k++) {
      const it = list[k];
      const x0 = this.M + k * (w + gapX);
      if (it.dataUrl) {
        const img = await this.doc.embedPng(it.dataUrl);
        let iw = w, ih = w * it.ratio;
        if (ih > h) { ih = h; iw = h / it.ratio; }
        const x = x0 + (w - iw) / 2;
        this.page.drawImage(img, { x, y: this.y - ih, width: iw, height: ih });
        this.page.drawRectangle({ x, y: this.y - ih, width: iw, height: ih, borderColor: this.c.line, borderWidth: 0.6 });
      }
      capLines[k].forEach((line, li) => {
        this.page.drawText(line, { x: x0, y: this.y - h - 11 - li * 10.5, size: 7.6, font: this.font, color: this.c.muted });
      });
    }
    this.y -= h + capH + 12;
  }

  finalize() {
    const n = this.pages.length;
    const stamp = this.clean(L(`Generado con MorDesigForm v${APP_VERSION} · ${new Date().toLocaleString("es-PE")}`, `Generated with MorDesigForm v${APP_VERSION} · ${new Date().toLocaleString("en-US")}`));
    this.pages.forEach((pg, i) => {
      pg.drawLine({ start: { x: this.M, y: this.M - 4 }, end: { x: this.W - this.M, y: this.M - 4 }, thickness: 0.5, color: this.c.line });
      pg.drawText(stamp, { x: this.M, y: this.M - 16, size: 7.5, font: this.font, color: this.c.muted });
      const t = L(`Página ${i + 1} de ${n}`, `Page ${i + 1} of ${n}`);
      const tw = this.font.widthOfTextAtSize(this.clean(t), 7.5);
      pg.drawText(this.clean(t), { x: this.W - this.M - tw, y: this.M - 16, size: 7.5, font: this.font, color: this.c.muted });
    });
  }
}

async function plotImage(id, width = 1100, height = 680) {
  const el = document.getElementById(id);
  if (!el || !el.data || typeof Plotly === "undefined") return null;
  try {
    return await Plotly.toImage(el, { format: "png", width, height, scale: 1.6 });
  } catch (_) {
    return null;
  }
}

function descriptiveRows() {
  return appState.responses.map(resp => {
    const v = appState.rows.map(r => r[resp]).filter(x => x !== null && x !== undefined && x !== "" && isFinite(Number(x))).map(Number);
    if (!v.length) return { Respuesta: resp, N: 0, Media: "-", DE: "-", Minimo: "-", Maximo: "-", CV_pct: "-" };
    const m = v.reduce((a, b) => a + b, 0) / v.length;
    const sd = v.length > 1 ? Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / (v.length - 1)) : 0;
    return { Respuesta: resp, N: v.length, Media: Number(m.toFixed(4)), DE: Number(sd.toFixed(4)), Minimo: Math.min(...v), Maximo: Math.max(...v), CV_pct: m !== 0 ? Number((sd / Math.abs(m) * 100).toFixed(2)) : "-" };
  });
}

async function pdfSectionData(rep, num) {
  const doe = appState.doe;
  const st = appState.designSettings || readDesignSettings();
  const en = I18N.lang === "en";
  rep.h1(L(`${num}. Diseño experimental y datos`, `${num}. Experimental design and data`));
  rep.h2(L(`${num}.1 Configuración del diseño`, `${num}.1 Design configuration`));
  const repTxt = st.repMode === "all"
    ? L(`${st.repAll} réplica(s) de todo el diseño`, `${st.repAll} replicate(s) of the whole design`)
    : L(`réplicas por tipo de punto (vértices ${st.repVertex}, centroides de arista ${st.repEdge}, centro ${st.repCenter}, axiales ${st.repAxial})`,
        `replicates by point type (vertices ${st.repVertex}, edge centroids ${st.repEdge}, center ${st.repCenter}, axial ${st.repAxial})`);
  const pvTxt = doe.processVars.map(p => `${p.name} (${p.low} / ${p.high})`).join(", ");
  rep.para(en
    ? `${/^[aeiou]/i.test(tr(st.designLabel)) ? "An" : "A"} ${tr(st.designLabel).toLowerCase()} design of degree ${st.degree} was generated for q = ${doe.q} components with mixture total ${doe.total}` +
      `${st.augCenter ? ", augmented with a center point" : ""}${st.augAxial ? " and axial points" : ""}, with ${repTxt}. ` +
      `The experiment has N = ${appState.rows.length} runs${st.randomize ? `, in randomized order (seed ${doe.seed})` : " in standard order (not randomized)"}.` +
      `${doe.processVars.length ? ` It was crossed factorially with ${doe.processVars.length} process variable(s): ${pvTxt}.` : ""}`
    : `Se generó un diseño de ${st.designLabel.toLowerCase()} de grado ${st.degree} para q = ${doe.q} componentes con total de mezcla ${doe.total}` +
      `${st.augCenter ? ", ampliado con punto central" : ""}${st.augAxial ? " y puntos axiales" : ""}, con ${repTxt}. ` +
      `El experimento tiene N = ${appState.rows.length} corridas${st.randomize ? `, en orden aleatorizado (semilla ${doe.seed})` : " en orden estándar (sin aleatorizar)"}.` +
      `${doe.processVars.length ? ` Se cruzó factorialmente con ${doe.processVars.length} variable(s) de proceso: ${pvTxt}.` : ""}`);
  rep.table(doe.names.map((n, i) => ({ Componente: n, Inferior_Li: doe.lowersRaw[i], Superior_Ui: doe.uppersRaw[i], Rango: Number((doe.uppersRaw[i] - doe.lowersRaw[i]).toFixed(4)) })));

  if (appState.fds) {
    const f = appState.fds;
    rep.h2(L(`${num}.2 Evaluación pre-experimental (Fraction of Design Space)`, `${num}.2 Pre-experimental evaluation (Fraction of Design Space)`));
    rep.para(L(
      `Curva FDS para el modelo ${MODEL_LABELS[f.modelType].toLowerCase()} (${f.nTerms} términos) sobre 2,000 puntos de la región factible. El error estándar relativo de predicción (SE/sigma) va de ${f.seMin} a ${f.seMax}; la mediana es ${f.se50} y el 80% del espacio tiene SE/sigma <= ${f.se80}. |X'X| = ${f.dOpt}.` + (f.warning ? ` Advertencia: ${f.warning}` : ""),
      `FDS curve for the ${modelLabel(f.modelType).toLowerCase()} model (${f.nTerms} terms) over 2,000 points of the feasible region. The relative standard error of prediction (SE/sigma) ranges from ${f.seMin} to ${f.seMax}; the median is ${f.se50} and 80% of the space has SE/sigma <= ${f.se80}. |X'X| = ${f.dOpt}.` + (f.warning ? ` Warning: ${f.warning}` : "")));
    rep.table([{ Corridas: appState.rows.length, SE_minimo: f.seMin, SE_mediana: f.se50, SE_P80: f.se80, SE_maximo: f.seMax, Determinante_XtX: f.dOpt }]);
    await rep.image(await plotImage("plot-fds", 1100, 560), 560 / 1100, L("Figura. Curva Fraction of Design Space (FDS).", "Figure. Fraction of Design Space (FDS) curve."));
  }

  rep.h2(L(`${num}.3 Matriz experimental y respuestas medidas`, `${num}.3 Experimental matrix and measured responses`));
  const matrix = appState.rows.map(r => {
    const o = { Est: r.Orden_Estandar, Corrida: r.Orden_Corrida, Tipo: r.Tipo_Punto };
    doe.names.forEach(n => { o[n] = Number(Number(r[n]).toFixed(4)); });
    doe.pvNames.forEach(p => { o[p] = r[p]; });
    appState.responses.forEach(resp => { o[resp] = r[resp] === null || r[resp] === undefined ? "" : r[resp]; });
    return o;
  });
  rep.table(matrix, { maxFont: 7.8 });
  if (appState.responses.length) {
    rep.h2(L(`${num}.4 Estadística descriptiva de las respuestas`, `${num}.4 Descriptive statistics of the responses`));
    rep.table(descriptiveRows());
  }
}

async function pdfSectionAnova(rep, num) {
  const s = appState.anovaSettings || {};
  const en = I18N.lang === "en";
  rep.h1(L(`${num}. Análisis de varianza (ANOVA) y gráficos`, `${num}. Analysis of variance (ANOVA) and charts`));
  const pl = s.polyType ? MODEL_LABELS[s.polyType] : "";
  rep.para(en
    ? `${tr(pl)} Scheffé canonical polynomial, fitted by ordinary least squares, with significance level alpha = ${s.alpha} (${s.confPct}% confidence). ` +
      `${s.useBackward ? "Backward elimination of non-significant interactions (p > alpha) was applied, keeping the linear terms and the model hierarchy." : "Full model, without term elimination."}` +
      `${appState.doe.processVars.length ? " Process variables enter coded (-1 = low, +1 = high) through component x process cross terms; charts are shown with the process at its center point." : ""}`
    : `Polinomio canónico de Scheffé ${pl.toLowerCase()}, ajustado por mínimos cuadrados ordinarios, con nivel de significancia alfa = ${s.alpha} (confianza ${s.confPct}%). ` +
      `${s.useBackward ? "Se aplicó eliminación hacia atrás de interacciones no significativas (p > alfa), conservando los términos lineales y la jerarquía del modelo." : "Modelo completo, sin eliminación de términos."}` +
      `${appState.doe.processVars.length ? " Las variables de proceso entran codificadas (-1 = bajo, +1 = alto) mediante términos cruzados componente x proceso; los gráficos se muestran con el proceso en su punto central." : ""}`);
  rep.alpha = s.alpha || 0.05;
  let k = 0;
  for (const [idx, resp] of appState.responses.entries()) {
    const mod = appState.models[resp];
    if (!mod) {
      if (appState.modelErrors[resp]) { k++; rep.h2(`${num}.${k} ${resp}`); rep.para(appState.modelErrors[resp], { color: rep.c.red }); }
      continue;
    }
    k++;
    const fs = mod.fitStats;
    rep.h2(L(`${num}.${k} Respuesta: ${resp}`, `${num}.${k} Response: ${resp}`));
    rep.table([{ N: fs.n, GL_residual: fs.dfRes, S: fs.S, R2_pct: fs.R2_pct, R2_aj_pct: fs.R2_adj_pct, R2_pred_pct: fs.R2_pred_pct, PRESS: fs.PRESS, CV_pct: fs.CV_pct, Adeq_Precision: fs.Adeq_Precision }]);
    rep.h3(L("Lectura de resultados", "Reading the results"));
    rep.bullets(interpretModel(mod, s.alpha));
    rep.h3(L("Ecuación ajustada (proporciones reales)", "Fitted equation (actual proportions)"));
    rep.para(`${resp} = ${mod.eqReal}`, { size: 8, font: rep.mono });
    rep.h3(L("Ecuación en L-pseudocomponentes", "Equation in L-pseudocomponents"));
    rep.para(`${resp} = ${mod.eqPseudo}`, { size: 8, font: rep.mono });
    rep.h3(L("A. Suma de cuadrados secuencial (SMSS)", "A. Sequential model sum of squares (SMSS)"));
    rep.table(mod.smss);
    rep.h3(L("B. Análisis de varianza", "B. Analysis of variance"));
    rep.table(mod.anova);
    rep.h3(L(`C. Coeficientes estimados, IC ${s.confPct}% y FIV`, `C. Estimated coefficients, ${s.confPct}% CI and VIF`));
    rep.table(mod.coefs);
    rep.h3(L("Gráficos", "Charts"));
    await rep.imagePair([
      { dataUrl: await plotImage(`plot-2d-${idx}`, 900, 760), ratio: 760 / 900, caption: L(`Figura. Contorno ternario 2D de ${resp}.`, `Figure. 2D ternary contour of ${resp}.`) },
      { dataUrl: await plotImage(`plot-3d-${idx}`, 900, 760), ratio: 760 / 900, caption: L(`Figura. Superficie de respuesta 3D de ${resp}.`, `Figure. 3D response surface of ${resp}.`) }
    ]);
    await rep.imagePair([
      { dataUrl: await plotImage(`plot-cox-${idx}`, 900, 680), ratio: 680 / 900, caption: L(`Figura. Trazas de Cox de ${resp} desde el centroide.`, `Figure. Cox traces of ${resp} from the centroid.`) },
      mod.boxcox.applicable ? { dataUrl: await plotImage(`plot-bc-${idx}`, 900, 680), ratio: 680 / 900, caption: L(`Figura. Box-Cox de ${resp}: ${mod.boxcox.recommendation}.`, `Figure. Box-Cox of ${resp}: ${tr(mod.boxcox.recommendation)}.`) } : null
    ]);
    await rep.image(await plotImage(`plot-diag-${idx}`, 1200, 860), 860 / 1200,
      L(`Figura. Diagnóstico de residuales e influencia de ${resp} (umbral Cook 4/n = ${mod.diag.cooksThresh}; umbral leverage 2p/n = ${mod.diag.levThresh}).`,
        `Figure. Residual and influence diagnostics of ${resp} (Cook threshold 4/n = ${mod.diag.cooksThresh}; leverage threshold 2p/n = ${mod.diag.levThresh}).`), 470);
  }
  if (!k) rep.para(L("No hay modelos ajustados. Ingrese mediciones en la Hoja de Datos.", "There are no fitted models. Enter measurements in the Data Sheet."), { color: rep.c.muted });
}

async function pdfSectionOptim(rep, num) {
  const os = appState.optSettings || {};
  rep.alpha = os.alpha || 0.05;
  rep.h1(L(`${num}. Optimización multiobjetivo (Derringer-Suich)`, `${num}. Multi-objective optimization (Derringer-Suich)`));
  const specs = appState.optSpecsUsed || {};
  const goalLbl = { max: "Maximizar", min: "Minimizar", target: "Objetivo", range: "Rango" };
  rep.para(L("Cada respuesta se transforma en una deseabilidad individual d (0 = inaceptable, 1 = ideal) y la formulación óptima maximiza la deseabilidad global D, media geométrica ponderada por la importancia de cada respuesta. La búsqueda combina 1,200 puntos de la región factible y los vértices extremos con refinamiento local.",
    "Each response is transformed into an individual desirability d (0 = unacceptable, 1 = ideal) and the optimal formulation maximizes the overall desirability D, the geometric mean weighted by the importance of each response. The search combines 1,200 points of the feasible region and the extreme vertices with local refinement."));
  rep.h2(L(`${num}.1 Metas`, `${num}.1 Goals`));
  rep.table(Object.entries(specs).map(([r, sp]) => ({ Respuesta: r, Meta: goalLbl[sp.goal], Lim_inferior: sp.low, Objetivo: sp.goal === "target" ? sp.target : "-", Lim_superior: sp.high, Peso_s: sp.weight, Importancia: sp.importance })));
  rep.h2(L(`${num}.2 Formulaciones óptimas`, `${num}.2 Optimal formulations`));
  rep.table(appState.topSolutions);
  const best = appState.topSolutions[0];
  if (best) {
    const comp = appState.doe.names.map(n => `${n} = ${best[n]}`).join(", ");
    const pv = appState.doe.pvNames.map(p => `${p} = ${best[p]}`).join(", ");
    const D = best.Deseabilidad_D;
    rep.para(L(
      `La mejor formulación es ${comp}${pv ? `, con ${pv}` : ""}, con deseabilidad global D = ${D}. ` + (D >= 0.8 ? "Es una solución muy satisfactoria." : D >= 0.6 ? "Es una solución aceptable." : "Es una solución de compromiso: revise si las metas son alcanzables a la vez."),
      `The best formulation is ${comp}${pv ? `, with ${pv}` : ""}, with overall desirability D = ${D}. ` + (D >= 0.8 ? "It is a very satisfactory solution." : D >= 0.6 ? "It is an acceptable solution." : "It is a compromise solution: check whether the goals can be met simultaneously.")));
  }
  rep.h2(L(`${num}.3 Intervalos de confirmación (IC / IP ${os.confPct}%)`, `${num}.3 Confirmation intervals (CI / PI ${os.confPct}%)`));
  rep.table(appState.confirmationRows);
  rep.para(L(`IC: intervalo de confianza de la respuesta media en el óptimo. IP: intervalo de predicción para el promedio de n = ${os.nConfirm} corridas de confirmación. El modelo se considera confirmado si el promedio observado en laboratorio cae dentro del IP.`,
    `CI: confidence interval of the mean response at the optimum. PI: prediction interval for the average of n = ${os.nConfirm} confirmation runs. The model is considered confirmed if the average observed in the laboratory falls inside the PI.`), { size: 8.5, color: rep.c.muted });
  rep.h2(L(`${num}.4 Gráficos de optimización`, `${num}.4 Optimization charts`));
  await rep.imagePair([
    { dataUrl: await plotImage("plot-overlay-sweetspot", 900, 760), ratio: 760 / 900, caption: L("Figura. Zona factible (sweet spot): en verde, las formulaciones que cumplen todas las metas; la estrella es el óptimo.", "Figure. Feasible zone (sweet spot): in green, the formulations that meet all goals; the star is the optimum.") },
    { dataUrl: await plotImage("plot-desirability-ternary", 900, 760), ratio: 760 / 900, caption: L("Figura. Mapa ternario de deseabilidad global D.", "Figure. Ternary map of overall desirability D.") }
  ]);
  await rep.image(await plotImage("plot-desirability-ramps", 1200, 520), 520 / 1200, L("Figura. Formulación óptima y deseabilidades individuales y global.", "Figure. Optimal formulation and individual and overall desirabilities."), 320);
}

async function generatePdfReport(kind) {
  document.getElementById("pdf-menu").classList.add("hidden");
  try {
    if (typeof PDFLib === "undefined") throw new Error(L("No se cargó la librería de PDF (revise su conexión a internet y recargue la página).", "The PDF library did not load (check your internet connection and reload the page)."));
    if (!appState.doe || !appState.rows.length) throw new Error(L("Primero genere un diseño (pestaña 01).", "First generate a design (tab 01)."));
    const hasModels = Object.keys(appState.models).length > 0;
    if (kind === "anova" && !hasModels && !Object.keys(appState.modelErrors).length) throw new Error(L("No hay modelos ajustados: ingrese datos y calcule el ANOVA (pestaña 03).", "There are no fitted models: enter data and compute the ANOVA (tab 03)."));
    if (kind === "optim" && !appState.topSolutions.length) throw new Error(L("No hay resultados de optimización: pulse 'Optimizar' en la pestaña 04.", "There are no optimization results: click 'Optimize' in tab 04."));

    const titles = {
      datos: L("Informe de Diseño y Datos", "Design and Data Report"),
      anova: L("Informe de ANOVA y Gráficos", "ANOVA and Charts Report"),
      optim: L("Informe de Optimización", "Optimization Report"),
      completo: L("Informe Completo", "Full Report")
    };
    showToast(L("Generando informe PDF… (puede tardar unos segundos)", "Generating PDF report… (this may take a few seconds)"));
    await new Promise(r => setTimeout(r, 30));

    const rep = await PdfReport.create(`${titles[kind]} - MorDesigForm`);
    rep.page.drawText(rep.clean(titles[kind]), { x: rep.M, y: rep.y - 22, size: 20, font: rep.bold, color: rep.c.navy });
    rep.y -= 32;
    const doe = appState.doe;
    const locale = I18N.lang === "en" ? "en-US" : "es-PE";
    const resps = appState.responses.join(", ");
    rep.para(L(
      `Diseño de experimentos de mezclas con ${doe.q} componentes (${doe.names.join(", ")}), ${appState.rows.length} corridas${appState.responses.length ? ` y ${appState.responses.length} respuesta(s): ${resps}` : ""}. Fecha: ${new Date().toLocaleDateString(locale)}.`,
      `Mixture design of experiments with ${doe.q} components (${doe.names.join(", ")}), ${appState.rows.length} runs${appState.responses.length ? ` and ${appState.responses.length} response(s): ${resps}` : ""}. Date: ${new Date().toLocaleDateString(locale)}.`), { color: rep.c.muted });
    rep.gap(4);

    let num = 1;
    if (kind === "datos" || kind === "completo") { await pdfSectionData(rep, num++); }
    if (kind === "anova" || (kind === "completo" && (hasModels || Object.keys(appState.modelErrors).length))) {
      if (kind === "completo") rep.newPage();
      await pdfSectionAnova(rep, num++);
    }
    if (kind === "optim" || (kind === "completo" && appState.topSolutions.length)) {
      if (kind === "completo") rep.newPage();
      await pdfSectionOptim(rep, num++);
    }
    rep.gap(8);
    rep.para(L("Nota metodológica: polinomios canónicos de Scheffé (Cornell, 2002), diseño de vértices extremos (McLean y Anderson, 1966), FDS (Zahran et al., 2003), Box-Cox (Box y Cox, 1964), trazas de Cox (Cox, 1971) y deseabilidad (Derringer y Suich, 1980). Todo el cálculo se realizó localmente en el navegador.",
      "Methodological note: Scheffé canonical polynomials (Cornell, 2002), extreme vertices design (McLean and Anderson, 1966), FDS (Zahran et al., 2003), Box-Cox (Box and Cox, 1964), Cox traces (Cox, 1971) and desirability (Derringer and Suich, 1980). All computation was performed locally in the browser."), { size: 7.8, color: rep.c.muted });
    rep.finalize();
    const bytes = await rep.doc.save();
    const fileTitle = titles[kind].normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, "_");
    downloadBlob(new Blob([bytes], { type: "application/pdf" }), `MorDesigForm_${fileTitle}_${todayStamp()}.pdf`);
    showToast(L(`${titles[kind]} descargado (${rep.pages.length} páginas).`, `${titles[kind]} downloaded (${rep.pages.length} pages).`));
  } catch (err) {
    showToast(L("No se pudo generar el PDF: ", "Could not generate the PDF: ") + err.message, true);
  }
}

// ---------- Inicio ----------
window.addEventListener("beforeunload", (ev) => {
  const hasData = appState.rows.some(r => appState.responses.some(resp => r[resp] !== null && r[resp] !== undefined));
  if (hasData) { ev.preventDefault(); ev.returnValue = ""; }
});

function anovaPlaceholderHTML() {
  return `<div class="card-surface p-8 text-center text-sm text-slate-500">${L("Genere un diseño (pestaña <strong>01</strong>) e ingrese sus mediciones (pestaña <strong>02</strong>) para calcular el ANOVA.", "Generate a design (tab <strong>01</strong>) and enter your measurements (tab <strong>02</strong>) to compute the ANOVA.")}</div>`;
}

function plotFail(el, e) {
  if (el) el.innerHTML = `<div class="h-full flex items-center justify-center p-6 text-center text-xs font-semibold text-rose-600">${escapeHtml(L("No se pudo dibujar este gráfico: ", "This chart could not be drawn: ") + ((e && e.message) || e))}</div>`;
}

// Los gráficos nunca deben detener el análisis: si Plotly falla o no cargó, se muestra un aviso en su lugar
function installPlotGuard() {
  if (typeof Plotly === "undefined") {
    window.Plotly = {
      newPlot(id) { plotFail(typeof id === "string" ? document.getElementById(id) : id, L("la librería Plotly no cargó (sin internet)", "the Plotly library did not load (no internet)")); return Promise.resolve(); },
      purge() {}, Plots: { resize() {} }, toImage() { return Promise.reject(new Error("Plotly")); }, __missing: true
    };
    return false;
  }
  if (Plotly.__mdfWrapped) return true;
  const orig = Plotly.newPlot.bind(Plotly);
  Plotly.newPlot = function (id, data, layout, config) {
    const el = typeof id === "string" ? document.getElementById(id) : id;
    try {
      trPlotObj(data);
      trPlotObj(layout);
      const pr = orig(id, data, layout, config);
      if (pr && typeof pr.catch === "function") pr.catch(e => plotFail(el, e));
      return pr;
    } catch (e) {
      plotFail(el, e);
      return Promise.resolve(el);
    }
  };
  Plotly.__mdfWrapped = true;
  return true;
}

window.addEventListener("DOMContentLoaded", () => {
  const plotsOk = installPlotGuard();
  document.documentElement.lang = I18N.lang;
  startI18nObserver();
  if (!plotsOk) {
    showToast(L("No se pudieron cargar las librerías gráficas. Verifique su conexión a internet y recargue la página.", "The charting libraries could not be loaded. Check your internet connection and reload the page."), true);
  }
  renderIngredientsTable();
  renderProcessVars();
  renderFDSPlaceholder();
  renderExperimentalTable();
  renderGoalsTable(false);
  clearOptimizationOutput(L("Genere un diseño, ingrese datos y ajuste los modelos para optimizar.", "Generate a design, enter data and fit the models to optimize."));
  document.getElementById("anova-results-root").innerHTML = anovaPlaceholderHTML();
  setLanguage(I18N.lang);
});
