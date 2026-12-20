/* Prueba automática del motor estadístico de MorDesigForm.
   Uso:  node tests/prueba-motor.js
   Compara el motor con valores de referencia calculados de forma independiente
   (numpy + scipy) sobre el mismo conjunto de datos. Sale con código 1 si algo falla. */
"use strict";
const path = require("path");
const i18n = require(path.join(__dirname, "../public/js/i18n.js"));
Object.assign(global, { L: i18n.L, tr: i18n.tr, modelLabel: i18n.modelLabel, I18N: i18n.I18N });
i18n.I18N.lang = "es";
const { MathStat, MixtureDOE, ScheffeANOVA, DerringerOptimizer } = require(path.join(__dirname, "../public/js/motor.js"));

let fallos = 0, total = 0;
const ok = (cond, msg) => { total++; if (!cond) { fallos++; console.log("  FALLA:", msg); } };
const cerca = (a, b, tol, msg) => ok(Math.abs(a - b) <= tol, `${msg}: obtenido ${a}, esperado ${b}`);
const grupo = (t) => console.log("•", t);

// ---- 1. Distribuciones (contra scipy) ----
grupo("Distribuciones F y t");
cerca(MathStat.fPValue(79.63, 4, 15), 6.443e-10, 2e-11, "p de F(4,15)=79.63");
cerca(MathStat.tInv(0.975, 15), 2.13145, 1e-4, "t crítico 0.975, gl 15");
cerca(MathStat.tInv(0.975, 16), 2.11991, 1e-4, "t crítico 0.975, gl 16");
cerca(MathStat.tPValue(2.938, 15), 0.0102, 2e-4, "p bilateral t=2.938 gl 15");

// ---- 2. Diseño de vértices extremos (3 componentes) ----
grupo("Generación del diseño");
const ing = [{ name: "A", min: 0, max: 1 }, { name: "B", min: 0, max: 1 }, { name: "C", min: 0, max: 1 }];
const doe = new MixtureDOE(ing, 1, 42, []);
const rows = doe.generateDesign({ designType: "extreme_vertices", degree: 2, augCenter: true, augAxial: true, repMode: "all", repAll: 2 });
ok(rows.length === 20, `20 corridas (obtenido ${rows.length})`);
ok(rows.every(r => Math.abs(r.A + r.B + r.C - 1) < 1e-5), "cada corrida suma 1");

// mismos datos que el ejemplo de validación
const rand = MathStat.mulberry32(123);
const gauss = () => { const u1 = Math.max(rand(), 1e-9), u2 = rand(); return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); };
rows.forEach(r => {
  const [x1, x2, x3] = [r.A, r.B, r.C];
  r.Textura = Number((2.05 * x1 + 1.42 * x2 + 1.88 * x3 + 0.88 * x1 * x2 + 0.34 * x2 * x3 + 0.042 * gauss()).toFixed(3));
  r.Jugosidad = Number((6.95 * x1 + 7.85 * x2 + 6.45 * x3 + 1.65 * x1 * x3 + 1.15 * x2 * x3 - 2.4 * x1 * x2 * x3 + 0.14 * gauss()).toFixed(2));
});

// ---- 3. ANOVA de Scheffé (contra numpy/scipy) ----
grupo("ANOVA, coeficientes y diagnósticos");
const mT = new ScheffeANOVA(doe, "quadratic").fitBackward(rows, "Textura", 0.05);
ok(mT.activeTerms.join(",") === "A,B,C,A*B,B*C", `términos de Textura (obtenido ${mT.activeTerms.join(",")})`);
[2.0524, 1.4382, 1.8549, 0.9481, 0.3991].forEach((b, j) => cerca(mT.betaReal[j], b, 6e-4, `coef ${mT.activeTerms[j]}`));
cerca(mT.fitStats.R2, 0.955, 6e-4, "R² Textura");
cerca(mT.fitStats.S, 0.04323, 1e-5, "S Textura");
cerca(mT.fitStats.PRESS, 0.0488, 6e-4, "PRESS Textura");
cerca(mT.fitStats.p_LOF, 0.6035, 2e-4, "p falta de ajuste Textura");
cerca(mT.coefs[4]._rawP, 0.0102, 2e-4, "p de B*C");

const mJ = new ScheffeANOVA(doe, "quadratic").fitBackward(rows, "Jugosidad", 0.05);
ok(mJ.activeTerms.join(",") === "A,B,C,A*C", `términos de Jugosidad (obtenido ${mJ.activeTerms.join(",")})`);
[6.8793, 7.8946, 6.5826, 1.9829].forEach((b, j) => cerca(mJ.betaReal[j], b, 6e-4, `coef ${mJ.activeTerms[j]}`));
cerca(mJ.fitStats.R2, 0.8717, 6e-4, "R² Jugosidad");
cerca(mJ.fitStats.p_LOF, 0.3884, 2e-4, "p falta de ajuste Jugosidad");

// ---- 4. Casos que deben fallar con mensaje claro ----
grupo("Errores controlados");
const lanza = (fn, frag, msg) => { try { fn(); ok(false, msg + " (no lanzó error)"); } catch (e) { ok(e.message.includes(frag), `${msg}: "${e.message}"`); } };
lanza(() => new MixtureDOE([{ name: "A", min: .9, max: 1 }, { name: "B", min: .2, max: 1 }, { name: "C", min: 0, max: 1 }]), "Restricciones inconsistentes", "límites que no acotan 1");
lanza(() => new MixtureDOE([{ name: "A", min: 0, max: 1 }, { name: "a", min: 0, max: 1 }, { name: "C", min: 0, max: 1 }]), "repetirse", "nombres repetidos");
lanza(() => new ScheffeANOVA(doe, "full_cubic").fit(rows.slice(0, 8), "Textura", 0.05), "", "cúbico completo con 8 datos");

// ---- 5. Muestreo uniforme y factibilidad ----
grupo("Región factible y FDS");
const doe5 = new MixtureDOE([{ name: "A", min: .3, max: .6 }, { name: "B", min: .1, max: .3 }, { name: "C", min: .05, max: .2 }, { name: "D", min: .05, max: .15 }, { name: "E", min: 0, max: .2 }], 1, 42, []);
const S5 = doe5.sampleFeasibleSpace(1500);
ok(S5.every(x => doe5.isFeasible(x)), "todas las muestras son factibles (5 componentes con límites)");
const fds = doe.evaluateFDS(rows, "quadratic", 2000);
ok(fds.seMin > 0 && fds.seMin <= fds.se50 && fds.se50 <= fds.se80 && fds.se80 <= fds.seMax, "curva FDS ordenada");

// ---- 6. Variables de proceso ----
grupo("Variables de proceso");
const doeP = new MixtureDOE(ing, 1, 42, [{ name: "Temp", low: 70, high: 90 }]);
const rP = doeP.generateDesign({ designType: "simplex_centroid", degree: 2, repAll: 2 });
const randP = MathStat.mulberry32(9);
rP.forEach(r => { const z = (r.Temp - 80) / 10; r.Y = 2 * r.A + 3 * r.B + 1 * r.C + 4 * r.A * r.B + 0.8 * r.A * z - 0.5 * r.C * z + 0.02 * (randP() - 0.5); });
const mP = new ScheffeANOVA(doeP, "quadratic").fit(rP, "Y", 0.05);
const coef = n => mP.betaReal[mP.activeTerms.indexOf(n)];
cerca(coef("A*Temp"), 0.8, 0.02, "efecto A×Temp recuperado");
cerca(coef("C*Temp"), -0.5, 0.02, "efecto C×Temp recuperado");

// ---- 7. Optimizador ----
grupo("Optimización de Derringer-Suich");
const opt = new DerringerOptimizer(doe, { Textura: mT }, { Textura: { goal: "max", low: 1.4, high: 2.2, target: 2, weight: 1, importance: 1 } });
const top = opt.optimize(5);
ok(top.length >= 1 && top[0].Deseabilidad_D > 0, "encuentra solución con D > 0");
ok(doe.isFeasible([top[0].A, top[0].B, top[0].C]), "la solución óptima es factible");
ok(top.every((t, k) => k === 0 || t.Deseabilidad_D <= top[k - 1].Deseabilidad_D + 1e-9), "soluciones ordenadas por D");

console.log(`\n${total - fallos}/${total} comprobaciones correctas`);
process.exit(fallos ? 1 : 0);
