/* MorDesigForm v1.1 · i18n.js
   Idioma español / inglés: diccionario, traducción de la página, de los gráficos y de los mensajes.
   Licencia MIT. */
"use strict";

// =========================================================================
// 5b. IDIOMA (ESPAÑOL / INGLÉS)
// =========================================================================
const I18N = { lang: "es" };
try {
  const saved = localStorage.getItem("mdf-lang");
  I18N.lang = saved === "en" || saved === "es" ? saved : ((navigator.language || "es").toLowerCase().startsWith("es") ? "es" : "en");
} catch (_) { /* almacenamiento no disponible */ }
const L = (es, en) => (I18N.lang === "en" ? en : es);

const EN_DICT = {
  // Cabecera y navegación
  "Diseño de Mezclas y Optimización": "Mixture Design & Optimization",
  "Abrir proyecto": "Open project", "Guardar proyecto": "Save project", "Exportar Excel (.xlsx)": "Export Excel (.xlsx)",
  "Informes PDF": "PDF reports", "1. Informe de Diseño y Datos": "1. Design & Data report", "2. Informe de ANOVA y Gráficos": "2. ANOVA & Charts report",
  "3. Informe de Optimización": "3. Optimization report", "Informe completo (1 + 2 + 3)": "Full report (1 + 2 + 3)",
  "Diseño": "Design", "Datos": "Data", "ANOVA y Gráficos": "ANOVA & Charts", "Optimización": "Optimization",
  // Pestaña 1
  "Cómo empezar": "Getting started",
  "Defina componentes y límites": "Define components and bounds", "Pulse «Aceptar» para generar el diseño": "Click «Accept» to generate the design",
  "En «Datos» agregue sus respuestas y pegue las mediciones": "In «Data» add your responses and paste the measurements",
  "Revise el ANOVA y optimice": "Review the ANOVA and optimize",
  "Crear Diseño de Mezcla": "Create Mixture Design", "Define el tipo de diseño, grado y esquema de réplicas.": "Choose the design type, degree and replication scheme.",
  "Paso 1": "Step 1", "Tipo de Diseño": "Design Type", "Centroide simplex": "Simplex centroid", "Reticular simplex": "Simplex lattice", "Vértices extremos": "Extreme vertices",
  "(3 a 10 comp.)": "(3 to 10 comp.)", "Número de componentes": "Number of components", "Total de la mezcla (Σ xᵢ)": "Mixture total (Σ xᵢ)",
  "3 componentes": "3 components", "4 componentes": "4 components", "5 componentes": "5 components", "6 componentes": "6 components", "7 componentes": "7 components",
  "8 componentes": "8 components", "9 componentes": "9 components", "10 componentes": "10 components",
  "Diseños...": "Designs...", "Variables de proceso...": "Process variables...", "Opciones...": "Options...",
  "Grado del diseño": "Design degree", "1 (Solo Vértices)": "1 (Vertices only)", "2 (Vértices + Aristas)": "2 (Vertices + Edges)", "3 (Vértices + Aristas + Caras)": "3 (Vertices + Edges + Faces)",
  "1 (Retícula Grado 1)": "1 (Lattice degree 1)", "2 (Retícula Grado 2)": "2 (Lattice degree 2)", "3 (Retícula Grado 3)": "3 (Lattice degree 3)",
  "2 (Vértices + Binarios)": "2 (Vertices + Binary blends)", "3 (Vértices + Binarios + Ternarios)": "3 (Vertices + Binary + Ternary blends)",
  "Ampliar el diseño con punto central": "Augment the design with a center point", "Ampliar el diseño con puntos axiales": "Augment the design with axial points",
  "Replicar puntos del diseño": "Replicate design points", "Número de réplicas para todo el diseño:": "Number of replicates for the whole design:",
  "Número de réplicas por tipo de punto:": "Number of replicates by point type:", "Vértices": "Vertices", "Cent. Arista": "Edge cent.", "Punto Central": "Center Point", "Axiales": "Axial",
  "Factores de proceso (opcional, máx. 2)": "Process factors (optional, max. 2)", "+ Agregar factor": "+ Add factor", "Sin variables de proceso configuradas.": "No process variables configured.",
  "Bajo": "Low", "Alto": "High", "Temperatura": "Temperature", "Tiempo": "Time",
  "Aleatorizar el orden de las corridas": "Randomize the run order", "Semilla aleatoria": "Random seed", "Modelo para evaluación FDS": "Model for FDS evaluation",
  "Lineal": "Linear", "Cuadrático": "Quadratic", "Cúbico Especial": "Special Cubic", "Cúbico Completo": "Full Cubic", "Cuadrático (Interacciones Binarias)": "Quadratic (Binary Interactions)",
  "Componentes y Límites": "Components and Bounds", "Establece los límites inferiores (Lᵢ) y superiores (Uᵢ).": "Set the lower (Lᵢ) and upper (Uᵢ) bounds.",
  "+ Ingrediente": "+ Ingredient", "Comp.": "Comp.", "Nombre": "Name", "Inferior (Lᵢ)": "Lower (Lᵢ)", "Superior (Uᵢ)": "Upper (Uᵢ)", "Rango Δ": "Range Δ", "Quitar": "Remove",
  "Aceptar — Generar Diseño y Evaluar FDS": "Accept — Generate Design and Evaluate FDS", "Ver Hoja de Datos →": "View Data Sheet →",
  "Curva Fraction of Design Space (FDS)": "Fraction of Design Space (FDS) curve", "Error estándar relativo de predicción sobre la región factible.": "Relative standard error of prediction over the feasible region.",
  "2,000 puntos simulados": "2,000 simulated points", "Corridas Totales": "Total Runs", "SE Mínimo": "Min SE", "SE Mediana (50%)": "Median SE (50%)", "SE Percentil 80%": "SE 80th percentile",
  "D-Optimalidad |X'X|": "D-optimality |X'X|", "Configure los componentes y límites, y pulse": "Set up the components and bounds, and click", "para ver la curva.": "to see the curve.",
  "q:": "q:", "Σ Lᵢ:": "Σ Lᵢ:", "Σ Uᵢ:": "Σ Uᵢ:",
  // Pestaña 2
  "Hoja de Datos Experimentales": "Experimental Data Sheet",
  "Edita directamente las celdas o pega columnas desde una hoja de cálculo (Ctrl+V). Usa ✕ para eliminar respuestas.": "Edit the cells directly or paste columns from a spreadsheet (Ctrl+V). Use ✕ to delete responses.",
  "Nueva respuesta (ej. Color)": "New response (e.g. Color)", "+ Respuesta": "+ Response", "Analizar ANOVA →": "Analyze ANOVA →",
  "Est.": "Std.", "Est": "Std", "Corrida": "Run", "Tipo de Punto": "Point Type", "Agregue una respuesta ↑": "Add a response ↑", "Eliminar respuesta": "Delete response",
  "Genere un diseño en la pestaña 01 (o abra un proyecto guardado) para ver la hoja de datos.": "Generate a design in tab 01 (or open a saved project) to see the data sheet.",
  // Tipos de punto
  "Vértice Extremo": "Extreme Vertex", "Centroide Arista": "Edge Centroid", "Centroide Cara": "Face Centroid", "Punto Axial": "Axial Point",
  "Vértice": "Vertex", "Mezcla Binaria": "Binary Blend", "Mezcla Ternaria": "Ternary Blend", "Vértice Retícula": "Lattice Vertex", "Arista Retícula": "Lattice Edge", "Interior Retícula": "Lattice Interior",
  // Pestaña 3
  "Polinomio de Scheffé": "Scheffé polynomial", "Nivel de Significancia (α)": "Significance level (α)", "α = 0.05 (Confianza 95%)": "α = 0.05 (95% confidence)",
  "α = 0.10 (Confianza 90%)": "α = 0.10 (90% confidence)", "Otro α (Personalizado)...": "Other α (custom)...", "Corte Ternario (3 Comp.)": "Ternary slice (3 comp.)", "Recalcular": "Recalculate",
  "Depurar términos de interacción no significativos (p > α)": "Remove non-significant interaction terms (p > α)",
  "Genere un diseño (pestaña": "Generate a design (tab", ") e ingrese sus mediciones (pestaña": ") and enter your measurements (tab", ") para calcular el ANOVA.": ") to compute the ANOVA.",
  "Ingrese mediciones numéricas en la pestaña": "Enter numeric measurements in tab", "02 Datos": "02 Data", "para calcular el ANOVA.": "to compute the ANOVA.",
  "Regresión para Mezclas:": "Mixture Regression:", "Modelo:": "Model:", "Resumen del Modelo": "Model Summary", "S (Desv. Est.)": "S (Std. Dev.)", "R-cuad. (ajust.)": "R-sq. (adj.)",
  "R-cuad. (pred.)": "R-sq. (pred.)", "PRESS": "PRESS", "C.V. (%)": "C.V. (%)", "Lectura de resultados": "Reading the results",
  "Ecuación (Proporciones Reales)": "Equation (Actual Proportions)", "Ecuación (Proporciones Reales; proceso codificado −1 / +1)": "Equation (Actual Proportions; process coded −1 / +1)",
  "Ecuación (L-Pseudocomponentes)": "Equation (L-Pseudocomponents)",
  "A. Suma de Cuadrados Secuencial (SMSS)": "A. Sequential Model Sum of Squares (SMSS)", "B. Análisis de Varianza (ANOVA)": "B. Analysis of Variance (ANOVA)",
  "Interactivo": "Interactive", "Efecto desde centroide": "Effect from centroid", "Outlier-t · Cook · Leverage": "Outlier-t · Cook · Leverage", "No aplicable": "Not applicable",
  "Box-Cox requiere valores estrictamente positivos (y > 0).": "Box-Cox requires strictly positive values (y > 0).",
  // Encabezados de tablas
  "Modelo": "Model", "SC Sec": "Seq SS", "GL": "DF", "CM": "MS", "Valor F": "F-value", "Valor p": "p-value", "p Falta Ajuste": "Lack-of-fit p", "R2 pct": "R2 pct", "R2 Aj pct": "Adj R2 pct",
  "Fuente": "Source", "SC": "SS", "F": "F", "Termino": "Term", "Coef Real": "Actual Coef", "Coef Pseudo": "Pseudo Coef", "EE Coef": "SE Coef", "Valor T": "T-value", "FIV": "VIF",
  "Términos Lineales": "Linear Terms", "Interacciones No Lineales": "Non-linear Interactions", "Mezcla × Proceso": "Mixture × Process", "Error Residual": "Residual Error",
  "Falta de Ajuste (Lack-of-Fit)": "Lack of Fit", "Error Puro (Réplicas)": "Pure Error (Replicates)", "Total Corregido": "Corrected Total",
  "Aliado": "Aliased", "No estimable": "Not estimable", "No estimable con este diseño": "Not estimable with this design",
  "Solucion": "Solution", "Deseabilidad D": "Desirability D", "Respuesta": "Response", "Meta": "Goal", "Prediccion": "Prediction", "SE Media": "SE Mean",
  "Componente": "Component", "Inferior Li": "Lower Li", "Superior Ui": "Upper Ui", "Rango": "Range", "Corridas": "Runs", "SE minimo": "Min SE", "SE mediana": "Median SE",
  "SE P80": "SE P80", "SE maximo": "Max SE", "Determinante XtX": "Determinant XtX", "Tipo": "Type", "Media": "Mean", "DE": "SD", "Minimo": "Min", "Maximo": "Max", "CV pct": "CV pct",
  "GL residual": "Residual DF", "R2 aj pct": "Adj R2 pct", "R2 pred pct": "Pred R2 pct", "Adeq Precision": "Adeq Precision", "Lim inferior": "Lower limit", "Objetivo": "Target",
  "Lim superior": "Upper limit", "Peso s": "Weight s", "Importancia": "Importance", "Lim Inferior": "Lower Limit", "Lim Superior": "Upper Limit",
  "Maximizar": "Maximize", "Minimizar": "Minimize", "Rango ": "Range ",
  // Pestaña 4
  "Optimización Multiobjetivo (Derringer-Suich)": "Multi-objective Optimization (Derringer-Suich)",
  "Ajusta metas, excluye respuestas para optimizar individualmente o inclúyelas todas en conjunto.": "Set goals, exclude responses to optimize them individually, or include them all together.",
  "Corridas (n):": "Runs (n):", "Optimizar": "Optimize", "Lím. Inferior": "Lower Limit", "Objetivo (Target)": "Target", "Lím. Superior": "Upper Limit", "Peso (s)": "Weight (s)",
  "Quitar de la optimización": "Remove from optimization", "Incluir todas": "Include all", "Disponibles para agregar:": "Available to add:",
  "Sin respuestas activas en optimización": "No active responses in optimization", "Usa": "Use", "en una fila para quitar esa respuesta y evaluar el óptimo por separado.": "on a row to remove that response and evaluate the optimum separately.",
  "Agrega más respuestas en la pestaña Datos para comparar en conjunto.": "Add more responses in the Data tab to compare them together.",
  "No hay variables respuesta configuradas. Agrégalas en la pestaña Datos.": "No response variables configured. Add them in the Data tab.",
  "Todas las respuestas están excluidas. Haz clic en": "All responses are excluded. Click", "en la barra superior para agregar una o más respuestas a la optimización.": "in the top bar to add one or more responses to the optimization.",
  "+ Incluir": "+ Include", "Top 5 Formulaciones Óptimas": "Top 5 Optimal Formulations", "Validación piloto": "Pilot validation",
  "Zona Factible (Sweet Spot)": "Feasible Zone (Sweet Spot)", "Superposición": "Overlay", "Mapa Ternario de Deseabilidad Global (D)": "Ternary Map of Overall Desirability (D)",
  "Perfiles de Deseabilidad y Formulación Óptima": "Desirability Profiles and Optimal Formulation",
  "Sin modelos seleccionados en optimización.": "No models selected for optimization.",
  "Genere un diseño, ingrese datos y ajuste los modelos para optimizar.": "Generate a design, enter data and fit the models to optimize.",
  "Ingrese datos y ajuste los modelos para optimizar.": "Enter data and fit the models to optimize.",
  "Ajuste al menos un modelo (pestaña 03) para optimizar.": "Fit at least one model (tab 03) to optimize.",
  "No hay modelos ajustados para optimizar.": "There are no fitted models to optimize.",
  "Incluya al menos una respuesta con modelo ajustado para calcular el punto óptimo.": "Include at least one response with a fitted model to compute the optimum.",
  "Has excluido todas las respuestas. Haz clic en '+ Incluir' arriba para seleccionar qué parámetro optimizar.": "You have excluded all responses. Click '+ Include' above to choose what to optimize.",
  "Ninguna formulación factible alcanza deseabilidad > 0 con las metas actuales. Revise los límites de las metas (deben estar dentro del rango que el modelo puede predecir).": "No feasible formulation reaches desirability > 0 with the current goals. Check the goal limits (they must lie within the range the model can predict).",
  "Cumple todas las metas": "Meets all goals", "Fuera de especificación": "Out of specification", "Óptimo": "Optimum", "Región": "Region",
  // Gráficos
  "SE / σ": "SE / σ", "Fracción del Espacio de Diseño (%)": "Fraction of Design Space (%)", "Error Estándar Relativo (SE / σ)": "Relative Standard Error (SE / σ)",
  "Superficie": "Surface", "Corridas DOE": "DOE runs", "Desviación desde Centroide (Δ)": "Deviation from Centroid (Δ)", "Lambda (λ)": "Lambda (λ)", "SC Residual": "Residual SS",
  "Cuantil Normal": "Normal Quantile", "Predichos": "Predicted", "Orden de Corrida": "Run Order", "Reales": "Actual", "Observación": "Observation",
  "1. Probabilidad Normal": "1. Normal Probability", "2. Residuales vs. Predichos": "2. Residuals vs. Predicted", "3. Residuales vs. Corrida": "3. Residuals vs. Run",
  "4. Predichos vs. Reales": "4. Predicted vs. Actual", "5. Distancia de Cook": "5. Cook's Distance", "6. Leverage (hᵢᵢ)": "6. Leverage (hᵢᵢ)",
  "Componentes de la Mezcla": "Mixture Components", "Proporción / Cantidad": "Proportion / Amount", "Indicadores de Deseabilidad": "Desirability Indicators",
  "Deseabilidad (0 – 1)": "Desirability (0 – 1)", "Formulación Óptima": "Optimal Formulation", "Deseabilidad Individual y Global (D)": "Individual and Overall Desirability (D)",
  "Proporción Óptima": "Optimal Proportion", "Deseabilidad": "Desirability",
  "Orden Estandar": "Standard Order", "Orden Corrida": "Run Order", "Tipo Punto": "Point Type", "Campo": "Field", "Valor": "Value",
  "N": "N", "S": "S", "R2 aj pct": "Adj R2 pct", "Ecuacion Real": "Actual Equation", "Ecuacion Pseudo": "Pseudo Equation", "Real": "Actual", "Predicho": "Predicted",
  "Residual": "Residual", "Outlier t": "Outlier t", "Cook D": "Cook D", "Leverage": "Leverage", "Peso s ": "Weight s",
  "Nombre del componente": "Component name", "Quitar componente": "Remove component", "Nombre de la variable de proceso": "Process variable name",
  "Quitar variable de proceso": "Remove process variable", "Idioma / Language": "Language / Idioma",
  "Aviso de privacidad": "Privacy notice",
  // Pie de página
  "MorDesigForm v1.1 · Análisis Estadístico de Diseños de Mezclas y Optimización Multiobjetivo · Todo el cálculo se realiza en su navegador: sus datos no se envían a ningún servidor.":
    "MorDesigForm v1.1 · Statistical Analysis of Mixture Designs and Multi-objective Optimization · All computation runs in your browser: your data is never sent to any server.",
  "MorDesigForm no pide registro y no recopila datos personales. Los datos experimentales que usted ingresa se procesan solo en su navegador y no se envían a ningún servidor.":
    "MorDesigForm requires no registration and collects no personal data. The experimental data you enter are processed only in your browser and are never sent to any server.",
  "No se usan cookies. El navegador guarda únicamente su preferencia de idioma (almacenamiento local), que puede borrar cuando quiera desde la configuración del navegador.":
    "No cookies are used. The browser stores only your language preference (local storage), which you can delete at any time from your browser settings.",
  "Para mostrar la página se descargan librerías y tipografías desde jsDelivr, Plotly y Google Fonts, y el sitio se aloja en Cloudflare. Estos proveedores reciben datos técnicos de la conexión (dirección IP y navegador) según sus propias políticas.":
    "To display the page, libraries and fonts are downloaded from jsDelivr, Plotly and Google Fonts, and the site is hosted on Cloudflare. These providers receive technical connection data (IP address and browser) under their own policies.",
  "Responsable y contacto (Ley N.° 29733):": "Data controller and contact (Peruvian Law No. 29733):"
};

// Frases con valores variables (expresiones regulares)
const EN_RULES = [
  [/^(.+) \(R(\d+)\)$/, (m, base, r) => `${tr(base)} (R${r})`],
  [/^(Contorno Ternario 2D|Superficie de Respuesta 3D|Trazas de Cox|Diagnóstico Box-Cox|Diagnóstico de Residuales e Influencia \(6 Paneles\)) — (.+)$/, (m, a, r) => `${{ "Contorno Ternario 2D": "2D Ternary Contour", "Superficie de Respuesta 3D": "3D Response Surface", "Trazas de Cox": "Cox Traces", "Diagnóstico Box-Cox": "Box-Cox Diagnostic", "Diagnóstico de Residuales e Influencia (6 Paneles)": "Residual & Influence Diagnostics (6 Panels)" }[a]} — ${r}`],
  [/^· α = ([\d.]+) \(Confianza ([\d.]+)%\) · GL Residuales: (\d+) · N = (\d+)$/, "· α = $1 ($2% confidence) · Residual DF: $3 · N = $4"],
  [/^α = ([\d.]+) · Confianza ([\d.]+)%$/, "α = $1 · $2% confidence"],
  [/^IC ([\d.]+)%$/, "CI $1%"],
  [/^IC ([\d.]+)% (Inf|Sup)$/, (m, c, s) => `CI ${c}% ${s === "Inf" ? "Low" : "High"}`],
  [/^IP ([\d.]+)% (Inf|Sup) \(n=(\d+)\)$/, (m, c, s, n) => `PI ${c}% ${s === "Inf" ? "Low" : "High"} (n=${n})`],
  [/^Intervalos de Confirmación \(IC \/ IP ([\d.]+)%\)$/, "Confirmation Intervals (CI / PI $1%)"],
  [/^C\. Coeficientes Estimados, IC ([\d.]+)% y FIV$/, "C. Estimated Coefficients, $1% CI and VIF"],
  [/^Adeq Precision = ([\d.]+) \(Óptimo > 4\)$/, "Adeq Precision = $1 (Optimal > 4)"],
  [/^Adeq Precision = ([\d.]+) \(< 4\)$/, "Adeq Precision = $1 (< 4)"],
  [/^R-cuad\. \((.+)\)$/, "R-sq. ($1)"],
  [/^Óptimo D = (.+)$/, "Optimum D = $1"],
  [/^Optimización individual \((.+)\)$/, "Single-response optimization ($1)"],
  [/^Optimización multiobjetivo \((\d+) de (\d+) respuestas\)$/, "Multi-objective optimization ($1 of $2 responses)"],
  [/^\+ Incluir (.+)$/, "+ Include $1"],
  [/^✓ Restricciones válidas \(Acotan (.+)\)$/, "✓ Valid constraints (bound $1)"],
  [/^✕ Ajusta límites para acotar (.+)$/, "✕ Adjust the bounds to enclose $1"],
  [/^Términos depurados \(p > (.+)\):$/, "Removed terms (p > $1):"],
  [/^Regresión \((.+)\)$/, (m, a) => `Regression (${tr(a)})`],
  [/^Lineal \(\+ proceso\)$/, "Linear (+ process)"],
  [/^Pred (.+)$/, "Pred $1"],
  [/^Modelo (Lineal|Cuadrático|Cúbico Especial|Cúbico Completo) · (\d+) términos$/, (m, a, n) => `${tr(a)} model · ${n} terms`],
  [/^Cumple meta \((.+)\)$/, "Meets goal ($1)"],
  [/^N ≤ p \((.+)\)$/, "N ≤ p ($1)"],
  [/^Sin transformación \(λ=1 en IC ([\d.]+)%\)$/, "No transformation (λ=1 within $1% CI)"],
  [/^Logaritmo ln\(y\) \(λ ≈ 0\)$/, "Logarithm ln(y) (λ ≈ 0)"],
  [/^Raíz cuadrada √y \(λ ≈ 0\.5\)$/, "Square root √y (λ ≈ 0.5)"],
  [/^Inversa 1\/y \(λ ≈ -1\)$/, "Inverse 1/y (λ ≈ -1)"],
  [/^Potencia y\^(.+)$/, "Power y^$1"],
  [/^Corte ternario (.+); los demás componentes fijos en el centroide\.$/, "Ternary slice $1; the other components are fixed at the centroid."],
  [/^Gráficos con las variables de proceso fijas en su punto central: (.+)\.$/, "Charts with the process variables fixed at their center point: $1."]
];

function tr(s) {
  if (I18N.lang !== "en" || s === null || s === undefined) return s;
  const str = String(s);
  const t = str.trim().replace(/\s+/g, " ");
  if (!t) return str;
  let out = null;
  if (Object.prototype.hasOwnProperty.call(EN_DICT, t)) out = EN_DICT[t];
  else {
    for (const [rx, rep] of EN_RULES) {
      if (rx.test(t)) { out = t.replace(rx, rep); break; }
    }
  }
  if (out === null) return str;
  const lead = str.match(/^\s*/)[0], trail = str.match(/\s*$/)[0];
  return lead + out + trail;
}

function modelLabel(t) { return tr(MODEL_LABELS[t] || t); }

// ---- Traducción del DOM estático (guarda el original en español para volver) ----
const I18N_ORIG = new WeakMap();
const I18N_SET = new WeakMap();
function i18nTextNode(n) {
  const cur = n.data;
  if (I18N_SET.get(n) !== cur) I18N_ORIG.set(n, cur);
  const orig = I18N_ORIG.get(n);
  const want = I18N.lang === "en" ? tr(orig) : orig;
  if (want !== cur) { n.data = want; }
  I18N_SET.set(n, want);
}
function i18nAttr(el, attr) {
  const key = `i18n${attr.replace(/-/g, "")}`;
  const cur = el.getAttribute(attr);
  if (cur === null) return;
  if (el.dataset[key + "Set"] !== cur) el.dataset[key] = cur;
  const want = I18N.lang === "en" ? tr(el.dataset[key]) : el.dataset[key];
  if (want !== cur) el.setAttribute(attr, want);
  el.dataset[key + "Set"] = want;
}
function translateDom(root) {
  if (!root) return;
  if (root.nodeType === 3) { if (!root.parentElement || !root.parentElement.closest("script,style,.js-plotly-plot,[data-noi18n]")) i18nTextNode(root); return; }
  if (root.nodeType !== 1 || root.closest("script,style,.js-plotly-plot,[data-noi18n]")) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (n.parentElement && n.parentElement.closest("script,style,.js-plotly-plot,[data-noi18n]")) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
  });
  let n;
  while ((n = w.nextNode())) if (/[A-Za-zÁÉÍÓÚáéíóúñÑ]/.test(n.data)) i18nTextNode(n);
  [root, ...root.querySelectorAll("[placeholder],[title],[aria-label]")].forEach(el => {
    ["placeholder", "title", "aria-label"].forEach(attr => { if (el.hasAttribute && el.hasAttribute(attr)) i18nAttr(el, attr); });
  });
}
let i18nObserver = null;
function startI18nObserver() {
  if (i18nObserver) return;
  i18nObserver = new MutationObserver(muts => {
    muts.forEach(m => {
      if (m.type === "childList") m.addedNodes.forEach(nd => translateDom(nd));
      else if (m.type === "characterData") translateDom(m.target);
      else if (m.type === "attributes") translateDom(m.target);
    });
  });
  i18nObserver.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["placeholder", "title", "aria-label"] });
}

// ---- Traducción de los textos de los gráficos ----
function trPlotText(s) {
  if (I18N.lang !== "en" || typeof s !== "string") return s;
  const m = s.match(/^<b>(.*)<\/b>$/);
  if (m) return `<b>${tr(m[1])}</b>`;
  return tr(s);
}
function trPlotObj(o) {
  if (I18N.lang !== "en" || !o || typeof o !== "object") return o;
  if (Array.isArray(o)) { o.forEach(trPlotObj); return o; }
  Object.keys(o).forEach(k => {
    const v = o[k];
    if ((k === "text" && typeof v === "string") || k === "name") o[k] = trPlotText(v);
    else if (k === "title" && typeof v === "string") o[k] = trPlotText(v);
    else if (k === "text" && Array.isArray(v) && v.every(x => typeof x === "string")) o[k] = v.map(trPlotText);
    else if (k === "hovertemplate" && typeof v === "string") o[k] = v.replace("Deseabilidad D:", "Desirability D:");
    else if (v && typeof v === "object" && !(ArrayBuffer.isView(v))) {
      if (!["x", "y", "z", "a", "b", "c", "color"].includes(k)) trPlotObj(v);
    }
  });
  return o;
}

function setLanguage(lang) {
  I18N.lang = lang === "en" ? "en" : "es";
  try { localStorage.setItem("mdf-lang", I18N.lang); } catch (_) { /* nada */ }
  document.documentElement.lang = I18N.lang;
  document.title = L("MorDesigForm — Diseño de Experimentos de Mezclas, ANOVA de Scheffé y Optimización", "MorDesigForm — Mixture Design of Experiments, Scheffé ANOVA and Optimization");
  document.querySelectorAll("[data-lang-btn]").forEach(b => {
    b.classList.toggle("lang-active", b.dataset.langBtn === I18N.lang);
    b.setAttribute("aria-pressed", b.dataset.langBtn === I18N.lang ? "true" : "false");
  });
  translateDom(document.body);
  // Volver a dibujar el contenido dinámico en el nuevo idioma
  updateBoundsValidation();
  renderProcessVars();
  onDesignTypeChange();
  updateConfidenceLabels();
  renderExperimentalTable();
  if (appState.doe && appState.fds) renderFDSVisuals(appState.rows.length, appState.fds); else renderFDSPlaceholder();
  renderGoalsTable(true);
  if (appState.doe && appState.rows.length && appState.responses.some(r => appState.rows.some(row => row[r] !== null && row[r] !== undefined))) {
    runFullANOVAAndPlots(false);
  } else {
    clearOptimizationOutput(L("Genere un diseño, ingrese datos y ajuste los modelos para optimizar.", "Generate a design, enter data and fit the models to optimize."));
    document.getElementById("anova-results-root").innerHTML = anovaPlaceholderHTML();
  }
  translateDom(document.body);
}

let toastTimer = null;
function showToast(msg, isError = false) {
  const box = document.getElementById("toast-box");
  box.textContent = msg;
  box.className = `fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-xl text-xs sm:text-sm font-semibold text-white shadow-xl transition-all ${isError ? "bg-rose-600" : "bg-slate-900"}`;
  box.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => box.classList.add("hidden"), 4200);
}

function switchTab(num) {
  for (let i = 1; i <= 4; i++) {
    document.getElementById(`panel-${i}`).classList.toggle("active", i === num);
    document.getElementById(`tab-btn-${i}`).classList.toggle("active", i === num);
  }
  // Redimensionar gráficos Plotly dentro de la pestaña activa
  setTimeout(() => {
    const panel = document.getElementById(`panel-${num}`);
    panel.querySelectorAll(".js-plotly-plot").forEach(el => {
      try { Plotly.Plots.resize(el); } catch (_) {}
    });
  }, 60);
}

function switchSubTab(name) {
  ["designs", "process", "options"].forEach(k => {
    document.getElementById(`subpanel-${k}`).classList.toggle("hidden", k !== name);
    document.getElementById(`subtab-btn-${k}`).classList.toggle("active", k === name);
  });
}

function toggleRepModeUI() {
  const mode = document.querySelector('input[name="rep-mode"]:checked').value;
  const box = document.getElementById("rep-by-type-box");
  const sel = document.getElementById("rep-all-count");
  if (mode === "all") {
    box.classList.add("opacity-50", "pointer-events-none");
    sel.disabled = false;
  } else {
    box.classList.remove("opacity-50", "pointer-events-none");
    sel.disabled = true;
  }
}

function onDesignTypeChange() {
  const type = document.querySelector('input[name="design-type"]:checked').value;
  const deg = document.getElementById("design-degree");
  if (type === "simplex_lattice") {
    deg.options[0].text = "1 (Retícula Grado 1)";
    deg.options[1].text = "2 (Retícula Grado 2)";
    deg.options[2].text = "3 (Retícula Grado 3)";
  } else if (type === "simplex_centroid") {
    deg.options[0].text = "1 (Solo Vértices)";
    deg.options[1].text = "2 (Vértices + Binarios)";
    deg.options[2].text = "3 (Vértices + Binarios + Ternarios)";
  } else {
    deg.options[0].text = "1 (Solo Vértices)";
    deg.options[1].text = "2 (Vértices + Aristas)";
    deg.options[2].text = "3 (Vértices + Aristas + Caras)";
  }
}

function getActiveAlpha() {
  const sel = document.getElementById("anova-alpha-select").value;
  if (sel === "custom") {
    const val = parseFloat(document.getElementById("custom-alpha-input").value);
    return (!isNaN(val) && val > 0 && val < 0.5) ? val : 0.05;
  }
  return parseFloat(sel) || 0.05;
}

function updateConfidenceLabels() {
  const alpha = getActiveAlpha();
  const confPct = Number(((1 - alpha) * 100).toFixed(1));
  const pill = document.getElementById("active-conf-pill");
  if (pill) pill.textContent = `α = ${alpha} · Confianza ${confPct}%`;
  const customBadge = document.getElementById("custom-conf-badge");
  if (customBadge) customBadge.textContent = `IC ${confPct}%`;
  const confH = document.getElementById("opt-confirm-heading");
  if (confH) confH.textContent = `Intervalos de Confirmación (IC / IP ${confPct}%)`;
}

function onAlphaSelectChange() {
  const isCustom = document.getElementById("anova-alpha-select").value === "custom";
  document.getElementById("custom-alpha-wrap").classList.toggle("hidden", !isCustom);
  updateConfidenceLabels();
  runFullANOVAAndPlots(true);
}


if (typeof module !== "undefined") module.exports = { I18N, L, tr, modelLabel };
