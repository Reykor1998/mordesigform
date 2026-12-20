/* MorDesigForm v1.1 · motor.js
   Núcleo estadístico puro: álgebra lineal, distribuciones, diseño de mezclas, ANOVA de Scheffé y optimizador de Derringer-Suich. No toca la página (DOM); se puede probar en Node.
   Licencia MIT. */
"use strict";

// =========================================================================
// 1. UTILIDADES MATEMÁTICAS, ÁLGEBRA LINEAL Y DISTRIBUCIONES ESTADÍSTICAS
// =========================================================================
const MathStat = {
  // Generador pseudoaleatorio determinístico (Mulberry32)
  mulberry32(seed) {
    let a = seed >>> 0;
    return function() {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  },

  logGamma(z) {
    const g = 7;
    const p = [
      0.99999999999980993, 676.5203681218851, -1259.1392167224028,
      771.32342877765313, -176.61502916214059, 12.507343278686905,
      -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
    ];
    if (z < 0.5) {
      return Math.log(Math.PI / Math.sin(Math.PI * z)) - this.logGamma(1 - z);
    }
    z -= 1;
    let x = p[0];
    for (let i = 1; i < g + 2; i++) x += p[i] / (z + i);
    const t = z + g + 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  },

  betaCF(a, b, x) {
    const maxIter = 200;
    const eps = 3e-12;
    const fpMin = 1e-30;
    let qab = a + b, qap = a + 1, qam = a - 1;
    let c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < fpMin) d = fpMin;
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= maxIter; m++) {
      let m2 = 2 * m;
      let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < fpMin) d = fpMin;
      c = 1 + aa / c; if (Math.abs(c) < fpMin) c = fpMin;
      d = 1 / d;
      h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < fpMin) d = fpMin;
      c = 1 + aa / c; if (Math.abs(c) < fpMin) c = fpMin;
      d = 1 / d;
      let del = d * c;
      h *= del;
      if (Math.abs(del - 1) < eps) break;
    }
    return h;
  },

  regIncompleteBeta(x, a, b) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(
      this.logGamma(a + b) - this.logGamma(a) - this.logGamma(b) +
      a * Math.log(x) + b * Math.log(1 - x)
    );
    if (x < (a + 1) / (a + b + 2)) {
      return bt * this.betaCF(a, b, x) / a;
    }
    return 1 - bt * this.betaCF(b, a, 1 - x) / b;
  },

  // P-valor de cola derecha para distribución F(df1, df2)
  fPValue(fVal, df1, df2) {
    if (!isFinite(fVal) || fVal <= 0 || df1 <= 0 || df2 <= 0) return 1;
    const x = df2 / (df2 + df1 * fVal);
    return Math.max(0, Math.min(1, this.regIncompleteBeta(x, df2 / 2, df1 / 2)));
  },

  // P-valor bilateral para distribución t(df)
  tPValue(tVal, df) {
    if (!isFinite(tVal) || df <= 0) return 1;
    const x = df / (df + tVal * tVal);
    return Math.max(0, Math.min(1, this.regIncompleteBeta(x, df / 2, 0.5)));
  },

  // Cuantil normal inverso (Acklam)
  normInv(p) {
    if (p <= 0) return -6;
    if (p >= 1) return 6;
    const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.383577518672690e2, -3.066479806614716e1, 2.506628277459239e0];
    const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
    const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838e0, -2.549732539343734e0, 4.374664141464968e0, 2.938163982698783e0];
    const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996e0, 3.754408661907416e0];
    const pLow = 0.02425, pHigh = 1 - pLow;
    let q, r;
    if (p < pLow) {
      q = Math.sqrt(-2 * Math.log(p));
      return (((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
    } else if (p <= pHigh) {
      q = p - 0.5;
      r = q * q;
      return (((((a[0]*r+a[1])*r+a[2])*r+a[3])*r+a[4])*r+a[5])*q / (((((b[0]*r+b[1])*r+b[2])*r+b[3])*r+b[4])*r+1);
    } else {
      q = Math.sqrt(-2 * Math.log(1 - p));
      return -(((((c[0]*q+c[1])*q+c[2])*q+c[3])*q+c[4])*q+c[5]) / ((((d[0]*q+d[1])*q+d[2])*q+d[3])*q+1);
    }
  },

  // Cuantil t inverso bilateral (p = 1 - alpha/2) vía bisección exacta
  tInv(pUpper, df) {
    if (df <= 0) return 1.96;
    const targetAlpha = Math.max(1e-7, 2 * (1 - pUpper));
    let lo = 0, hi = 120;
    for (let i = 0; i < 65; i++) {
      const mid = 0.5 * (lo + hi);
      const pv = this.tPValue(mid, df);
      if (pv > targetAlpha) lo = mid;
      else hi = mid;
    }
    return 0.5 * (lo + hi);
  },

  // Operaciones matriciales
  transpose(A) {
    const m = A.length, n = A[0].length;
    const T = Array.from({ length: n }, () => new Array(m));
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) T[j][i] = A[i][j];
    return T;
  },

  matMul(A, B) {
    const m = A.length, k = A[0].length, n = B[0].length;
    const C = Array.from({ length: m }, () => new Array(n).fill(0));
    for (let i = 0; i < m; i++) {
      for (let t = 0; t < k; t++) {
        const a = A[i][t];
        if (a === 0) continue;
        for (let j = 0; j < n; j++) C[i][j] += a * B[t][j];
      }
    }
    return C;
  },

  matVec(A, v) {
    return A.map(row => row.reduce((s, val, j) => s + val * v[j], 0));
  },

  // Inversa segura con pivoteo parcial y regularización mínima si hay singularidad
  invertSymmetric(M) {
    const n = M.length;
    let ridge = 0;
    for (let attempt = 0; attempt < 5; attempt++) {
      const A = M.map((row, i) => row.map((v, j) => v + (i === j ? ridge : 0)));
      const I = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
      let ok = true;
      for (let col = 0; col < n; col++) {
        let piv = col;
        for (let r = col + 1; r < n; r++) {
          if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
        }
        if (Math.abs(A[piv][col]) < 1e-12) {
          ok = false;
          break;
        }
        [A[col], A[piv]] = [A[piv], A[col]];
        [I[col], I[piv]] = [I[piv], I[col]];
        const div = A[col][col];
        for (let j = 0; j < n; j++) { A[col][j] /= div; I[col][j] /= div; }
        for (let r = 0; r < n; r++) {
          if (r === col) continue;
          const f = A[r][col];
          for (let j = 0; j < n; j++) {
            A[r][j] -= f * A[col][j];
            I[r][j] -= f * I[col][j];
          }
        }
      }
      if (ok) return { inv: I, singular: attempt > 0 };
      ridge = ridge === 0 ? 1e-10 : ridge * 100;
    }
    return {
      inv: Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))),
      singular: true
    };
  },

  det(M) {
    const n = M.length;
    const A = M.map(r => r.slice());
    let d = 1;
    for (let col = 0; col < n; col++) {
      let piv = col;
      for (let r = col + 1; r < n; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
      if (Math.abs(A[piv][col]) < 1e-14) return 0;
      if (piv !== col) { [A[col], A[piv]] = [A[piv], A[col]]; d = -d; }
      d *= A[col][col];
      for (let r = col + 1; r < n; r++) {
        const f = A[r][col] / A[col][col];
        for (let j = col; j < n; j++) A[r][j] -= f * A[col][j];
      }
    }
    return d;
  },

  // Resolución OLS: beta = (X'X)^-1 X'y
  solveOLS(X, y) {
    const Xt = this.transpose(X);
    const XtX = this.matMul(Xt, X);
    const { inv: XtXinv, singular } = this.invertSymmetric(XtX);
    const Xty = this.matVec(Xt, y);
    const beta = this.matVec(XtXinv, Xty);
    return { beta, XtX, XtXinv, singular };
  }
};

// =========================================================================
// 2. MOTOR DE DISEÑO EXPERIMENTAL DE MEZCLAS (MixtureDOE)
// =========================================================================
const RESERVED_COLUMNS = ["Orden_Estandar", "Orden_Corrida", "Tipo_Punto"];
const MODEL_LABELS = {
  linear: "Lineal",
  quadratic: "Cuadrático",
  special_cubic: "Cúbico Especial",
  full_cubic: "Cúbico Completo"
};

class MixtureDOE {
  constructor(ingredients, total = 1.0, seed = 42, processVars = []) {
    if (ingredients.length < 3) throw new Error(L("Se requieren al menos 3 componentes.", "At least 3 components are required."));
    if (ingredients.length > 10) throw new Error(L("Se admiten como máximo 10 componentes.", "At most 10 components are allowed."));
    this.total = Number(total) > 0 ? Number(total) : 1.0;
    this.names = ingredients.map(i => String(i.name || "").trim());
    if (this.names.some(n => !n)) throw new Error(L("Todos los componentes deben tener nombre.", "All components must have a name."));
    const lower = this.names.map(n => n.toLowerCase());
    if (new Set(lower).size !== lower.length) throw new Error(L("Los nombres de los componentes no pueden repetirse.", "Component names cannot be repeated."));
    if (this.names.some(n => RESERVED_COLUMNS.includes(n))) throw new Error(L("Nombre de componente reservado; elija otro nombre.", "Reserved component name; choose another name."));
    this.q = this.names.length;
    this.lowersRaw = ingredients.map(i => Number(i.min));
    this.uppersRaw = ingredients.map(i => Number(i.max));
    if ([...this.lowersRaw, ...this.uppersRaw].some(v => !isFinite(v))) throw new Error(L("Los límites deben ser números válidos.", "Bounds must be valid numbers."));
    // Normalizamos internamente a proporciones [0, 1]
    this.lowers = this.lowersRaw.map(v => v / this.total);
    this.uppers = this.uppersRaw.map(v => v / this.total);
    this.seed = Number(seed) || 42;

    // Variables de proceso (se codifican a -1 / +1 para el modelo)
    this.processVars = (processVars || []).map(pv => ({
      name: String(pv.name || "").trim(),
      low: Number(pv.low),
      high: Number(pv.high)
    }));
    this.processVars.forEach(pv => {
      if (!pv.name) throw new Error(L("Cada variable de proceso debe tener nombre.", "Each process variable must have a name."));
      if (!isFinite(pv.low) || !isFinite(pv.high) || pv.high <= pv.low) {
        throw new Error(L(`Variable de proceso '${pv.name}': el nivel alto debe ser mayor que el bajo.`, `Process variable '${pv.name}': the high level must be greater than the low level.`));
      }
      if (lower.includes(pv.name.toLowerCase()) || RESERVED_COLUMNS.includes(pv.name)) {
        throw new Error(L(`La variable de proceso '${pv.name}' no puede llamarse igual que un componente.`, `Process variable '${pv.name}' cannot have the same name as a component.`));
      }
    });
    if (new Set(this.processVars.map(p => p.name.toLowerCase())).size !== this.processVars.length) {
      throw new Error(L("Las variables de proceso no pueden repetir nombre.", "Process variable names cannot be repeated."));
    }
    this.pvNames = this.processVars.map(p => p.name);
    this.warnings = [];

    const sumL = this.lowers.reduce((a, b) => a + b, 0);
    const sumU = this.uppers.reduce((a, b) => a + b, 0);
    if (this.lowers.some((l, i) => l < -1e-9 || this.uppers[i] > 1 + 1e-9 || l > this.uppers[i])) {
      throw new Error(L("Cada límite debe cumplir 0 ≤ Lᵢ ≤ Uᵢ ≤ Total.", "Each bound must satisfy 0 ≤ Lᵢ ≤ Uᵢ ≤ Total."));
    }
    if (sumL > 1 + 1e-6 || sumU < 1 - 1e-6) {
      throw new Error(L(`Restricciones inconsistentes: Σ Lᵢ = ${(sumL * this.total).toFixed(4)}, Σ Uᵢ = ${(sumU * this.total).toFixed(4)}. Deben acotar ${this.total}.`, `Inconsistent constraints: Σ Lᵢ = ${(sumL * this.total).toFixed(4)}, Σ Uᵢ = ${(sumU * this.total).toFixed(4)}. They must enclose ${this.total}.`));
    }
  }

  // Codificación de variables de proceso: bajo = -1, centro = 0, alto = +1
  codeZ(row) {
    return this.processVars.map(pv => {
      const mid = (pv.low + pv.high) / 2, half = (pv.high - pv.low) / 2;
      const v = Number(row[pv.name]);
      return half > 0 && isFinite(v) ? (v - mid) / half : 0;
    });
  }

  decodeZ(z) {
    return this.processVars.map((pv, k) => (pv.low + pv.high) / 2 + (z[k] || 0) * (pv.high - pv.low) / 2);
  }

  zeroZ() {
    return this.processVars.map(() => 0);
  }

  matrix(Xprop, Zrows, modelType, activeTerms = null) {
    return ScheffeANOVA.buildMatrix(Xprop, this.names, modelType, activeTerms, Zrows, this.pvNames);
  }

  toPseudo(xProp) {
    const denom = 1.0 - this.lowers.reduce((a, b) => a + b, 0);
    if (denom <= 1e-9) return xProp.slice();
    return xProp.map((v, i) => (v - this.lowers[i]) / denom);
  }

  fromPseudo(u) {
    const denom = 1.0 - this.lowers.reduce((a, b) => a + b, 0);
    return u.map((val, i) => this.lowers[i] + val * denom);
  }

  isFeasible(x) {
    const s = x.reduce((a, b) => a + b, 0);
    if (Math.abs(s - 1.0) > 1e-4) return false;
    return x.every((v, i) => v >= this.lowers[i] - 1e-6 && v <= this.uppers[i] + 1e-6);
  }

  computeExtremeVertices() {
    if (this._vertCache) return this._vertCache.map(v => v.slice());
    const q = this.q;
    const vertices = [];
    const addUnique = (vec) => {
      const r = vec.map(v => Number(v.toFixed(6)));
      if (!vertices.some(existing => existing.every((val, i) => Math.abs(val - r[i]) < 1e-5))) {
        vertices.push(r);
      }
    };

    // Algoritmo XVERT (McLean y Anderson, 1966): q-1 componentes en sus cotas, el restante libre
    for (let freeIdx = 0; freeIdx < q; freeIdx++) {
      const fixedIdx = [];
      for (let i = 0; i < q; i++) if (i !== freeIdx) fixedIdx.push(i);
      const totalCombos = 1 << (q - 1);

      for (let mask = 0; mask < totalCombos; mask++) {
        const x = new Array(q).fill(0);
        let sumFixed = 0;
        for (let b = 0; b < q - 1; b++) {
          const idx = fixedIdx[b];
          const val = (mask & (1 << b)) ? this.uppers[idx] : this.lowers[idx];
          x[idx] = val;
          sumFixed += val;
        }
        const rem = 1.0 - sumFixed;
        if (rem >= this.lowers[freeIdx] - 1e-7 && rem <= this.uppers[freeIdx] + 1e-7) {
          x[freeIdx] = Math.max(this.lowers[freeIdx], Math.min(this.uppers[freeIdx], rem));
          const norm = x.reduce((a, b) => a + b, 0);
          addUnique(x.map(v => v / norm));
        }
      }
    }

    if (!vertices.length) throw new Error(L("No se hallaron vértices factibles con los límites indicados.", "No feasible vertices were found with the given bounds."));

    let out = vertices;
    // Orden cíclico si q == 3
    if (q === 3 && vertices.length > 2) {
      const coords = vertices.map(v => ({
        v,
        cx: v[1] + 0.5 * v[2],
        cy: (Math.sqrt(3) / 2) * v[2]
      }));
      const mx = coords.reduce((s, o) => s + o.cx, 0) / coords.length;
      const my = coords.reduce((s, o) => s + o.cy, 0) / coords.length;
      coords.sort((a, b) => Math.atan2(a.cy - my, a.cx - mx) - Math.atan2(b.cy - my, b.cx - mx));
      out = coords.map(o => o.v);
    }
    this._vertCache = out.map(v => v.slice());
    return out;
  }

  generateDesign(opts = {}) {
    const {
      designType = "extreme_vertices",
      degree = 2,
      augCenter = true,
      augAxial = true,
      repMode = "all",
      repAll = 2,
      repVertex = 2,
      repEdge = 1,
      repCenter = 3,
      repAxial = 1,
      randomize = false
    } = opts;
    this.warnings = [];

    const vertices = this.computeExtremeVertices();
    const centroid = new Array(this.q).fill(0);
    vertices.forEach(v => v.forEach((val, i) => { centroid[i] += val / vertices.length; }));
    const cSum = centroid.reduce((a, b) => a + b, 0);
    const normCentroid = centroid.map(v => Number((v / cSum).toFixed(6)));

    const basePoints = [];
    let infeasibleCount = 0;
    const pushUniqueBase = (vec, typeCode, typeLabel) => {
      const norm = vec.reduce((a, b) => a + b, 0);
      const clean = vec.map(v => Number((v / norm).toFixed(6)));
      if (!this.isFeasible(clean)) { infeasibleCount++; return false; }
      if (!basePoints.some(p => p.vec.every((val, i) => Math.abs(val - clean[i]) < 1e-4))) {
        basePoints.push({ vec: clean, typeCode, typeLabel });
        return true;
      }
      return false;
    };

    const subsets = (k) => {
      const out = [];
      const rec = (start, acc) => {
        if (acc.length === k) { out.push(acc.slice()); return; }
        for (let i = start; i < this.q; i++) { acc.push(i); rec(i + 1, acc); acc.pop(); }
      };
      rec(0, []);
      return out;
    };

    if (designType === "simplex_lattice") {
      // Retícula {q, m} en L-pseudocomponentes (Scheffé, 1958)
      const m = Math.max(1, Number(degree));
      const genComb = (idx, rem, current) => {
        if (idx === this.q - 1) {
          current.push(rem);
          const u = current.map(c => c / m);
          const x = this.fromPseudo(u);
          const nonZero = u.filter(v => v > 1e-6).length;
          const code = nonZero === 1 ? "vertex" : (nonZero === 2 ? "edge" : "center");
          const lbl = nonZero === 1 ? "Vértice Retícula" : (nonZero === 2 ? "Arista Retícula" : "Interior Retícula");
          pushUniqueBase(x, code, lbl);
          current.pop();
          return;
        }
        for (let k = 0; k <= rem; k++) {
          current.push(k);
          genComb(idx + 1, rem - k, current);
          current.pop();
        }
      };
      genComb(0, m, []);
      if (!basePoints.length) vertices.forEach(v => pushUniqueBase(v, "vertex", "Vértice Extremo"));
    } else if (designType === "simplex_centroid") {
      // Centroide simplex (Scheffé, 1963) en L-pseudocomponentes:
      // grado 1 = vértices, 2 = + mezclas binarias 1/2, 3 = + mezclas ternarias 1/3
      const maxK = Math.min(Math.max(1, Number(degree) || 1), this.q);
      const lbl = { 1: "Vértice", 2: "Mezcla Binaria", 3: "Mezcla Ternaria" };
      const code = { 1: "vertex", 2: "edge", 3: "edge" };
      for (let k = 1; k <= maxK; k++) {
        subsets(k).forEach(S => {
          const u = new Array(this.q).fill(0);
          S.forEach(i => { u[i] = 1 / k; });
          pushUniqueBase(this.fromPseudo(u), code[k], lbl[k]);
        });
      }
      if (!basePoints.length) vertices.forEach(v => pushUniqueBase(v, "vertex", "Vértice Extremo"));
    } else {
      // Vértices Extremos Restringidos
      vertices.forEach(v => pushUniqueBase(v, "vertex", "Vértice Extremo"));

      if (degree >= 2 && vertices.length >= 2) {
        if (this.q === 3) {
          for (let i = 0; i < vertices.length; i++) {
            const v1 = vertices[i];
            const v2 = vertices[(i + 1) % vertices.length];
            pushUniqueBase(v1.map((val, k) => 0.5 * (val + v2[k])), "edge", "Centroide Arista");
          }
        } else {
          for (let i = 0; i < vertices.length; i++) {
            for (let j = i + 1; j < vertices.length; j++) {
              let sharedBounds = 0;
              for (let k = 0; k < this.q; k++) {
                if (
                  (Math.abs(vertices[i][k] - this.lowers[k]) < 1e-4 && Math.abs(vertices[j][k] - this.lowers[k]) < 1e-4) ||
                  (Math.abs(vertices[i][k] - this.uppers[k]) < 1e-4 && Math.abs(vertices[j][k] - this.uppers[k]) < 1e-4)
                ) sharedBounds++;
              }
              if (sharedBounds >= this.q - 2) {
                pushUniqueBase(vertices[i].map((val, k) => 0.5 * (val + vertices[j][k])), "edge", "Centroide Arista");
              }
            }
          }
        }
      }

      if (degree >= 3 && vertices.length >= 3) {
        for (let i = 0; i < vertices.length; i++) {
          for (let j = i + 1; j < vertices.length; j++) {
            for (let k = j + 1; k < vertices.length; k++) {
              pushUniqueBase(
                vertices[i].map((val, c) => (val + vertices[j][c] + vertices[k][c]) / 3),
                "edge", "Centroide Cara"
              );
            }
          }
        }
      }
    }

    if (augCenter) {
      pushUniqueBase(normCentroid, "center", "Punto Central");
    }
    if (augAxial) {
      // Puntos axiales: punto medio entre cada vértice y el centroide (Cornell, 2002)
      const step = Math.max(1, Math.floor(vertices.length / Math.min(vertices.length, this.q)));
      let added = 0;
      for (let i = 0; i < vertices.length && added < this.q; i += step) {
        const ax = vertices[i].map((val, k) => 0.5 * (val + normCentroid[k]));
        pushUniqueBase(ax, "axial", "Punto Axial");
        added++;
      }
    }

    if (infeasibleCount > 0 && designType !== "extreme_vertices") {
      this.warnings.push(L(`${infeasibleCount} punto(s) del diseño ${designType === "simplex_lattice" ? "reticular" : "centroide"} quedaron fuera de los límites Uᵢ y se descartaron. Con límites superiores activos se recomienda el diseño de vértices extremos.`, `${infeasibleCount} ${designType === "simplex_lattice" ? "lattice" : "centroid"} design point(s) fell outside the upper bounds Uᵢ and were discarded. With active upper bounds the extreme vertices design is recommended.`));
    }

    // Aplicar esquema de réplicas
    let expanded = [];
    if (repMode === "all") {
      const nRep = Math.max(1, Number(repAll) || 1);
      for (let r = 0; r < nRep; r++) {
        basePoints.forEach(pt => {
          expanded.push({
            vec: pt.vec.slice(),
            typeLabel: r === 0 ? pt.typeLabel : `${pt.typeLabel} (R${r + 1})`
          });
        });
      }
    } else {
      const repMap = {
        vertex: Math.max(1, Number(repVertex) || 1),
        edge: Math.max(1, Number(repEdge) || 1),
        center: Math.max(1, Number(repCenter) || 1),
        axial: Math.max(1, Number(repAxial) || 1)
      };
      basePoints.forEach(pt => {
        const k = repMap[pt.typeCode] || 1;
        for (let r = 0; r < k; r++) {
          expanded.push({
            vec: pt.vec.slice(),
            typeLabel: r === 0 ? pt.typeLabel : `${pt.typeLabel} (R${r + 1})`
          });
        }
      });
    }

    // Cruce factorial 2^k con variables de proceso (si existen)
    let pvCombos = [{}];
    this.processVars.forEach(pv => {
      const next = [];
      pvCombos.forEach(c => {
        next.push({ ...c, [pv.name]: pv.low });
        next.push({ ...c, [pv.name]: pv.high });
      });
      pvCombos = next;
    });

    const rows = [];
    let stdIdx = 1;
    pvCombos.forEach(pvObj => {
      expanded.forEach(pt => {
        const row = {
          Orden_Estandar: stdIdx,
          Orden_Corrida: stdIdx,
          Tipo_Punto: pt.typeLabel
        };
        this.names.forEach((name, i) => {
          row[name] = Number((pt.vec[i] * this.total).toFixed(6));
        });
        Object.entries(pvObj).forEach(([k, v]) => { row[k] = v; });
        rows.push(row);
        stdIdx++;
      });
    });

    if (randomize) {
      const rand = MathStat.mulberry32(this.seed);
      const order = rows.map((_, i) => i + 1);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }
      rows.forEach((r, i) => { r.Orden_Corrida = order[i]; });
      rows.sort((a, b) => a.Orden_Corrida - b.Orden_Corrida);
    }

    return rows;
  }

  // Muestreo uniforme de la región factible {Σx = 1, Lᵢ ≤ xᵢ ≤ Uᵢ}.
  // 1) Rechazo sobre el símplex de L-pseudocomponentes (exacto y uniforme).
  // 2) Si la aceptación es muy baja (límites Uᵢ estrechos), hit-and-run (uniforme asintótico).
  sampleFeasibleSpace(nSamples = 2000, seedOffset = 7) {
    const q = this.q;
    const L = this.lowers, U = this.uppers;
    const R = 1 - L.reduce((a, b) => a + b, 0);
    const rand = MathStat.mulberry32(this.seed + seedOffset);
    if (R <= 1e-9) return Array.from({ length: nSamples }, () => L.slice());

    const samples = [];
    let attempts = 0;
    const maxAttempts = nSamples * 60;
    while (samples.length < nSamples && attempts < maxAttempts) {
      attempts++;
      const e = [];
      let s = 0;
      for (let i = 0; i < q; i++) { const g = -Math.log(Math.max(rand(), 1e-12)); e.push(g); s += g; }
      const x = e.map((v, i) => L[i] + R * v / s);
      if (x.every((v, i) => v <= U[i] + 1e-12)) samples.push(x);
      if (attempts === 3000 && samples.length < 0.03 * attempts) break;
    }
    if (samples.length >= nSamples) return samples;

    // Hit-and-run sobre el politopo
    const verts = this.computeExtremeVertices();
    let x = new Array(q).fill(0);
    verts.forEach(v => v.forEach((val, i) => { x[i] += val / verts.length; }));
    const gauss = () => {
      const u1 = Math.max(rand(), 1e-12), u2 = rand();
      return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
    };
    const step = () => {
      let d = Array.from({ length: q }, gauss);
      const m = d.reduce((a, b) => a + b, 0) / q;
      d = d.map(v => v - m);
      const nrm = Math.sqrt(d.reduce((a, b) => a + b * b, 0));
      if (nrm < 1e-12) return;
      d = d.map(v => v / nrm);
      let tMin = -Infinity, tMax = Infinity;
      for (let i = 0; i < q; i++) {
        if (d[i] > 1e-12) {
          tMax = Math.min(tMax, (U[i] - x[i]) / d[i]);
          tMin = Math.max(tMin, (L[i] - x[i]) / d[i]);
        } else if (d[i] < -1e-12) {
          tMax = Math.min(tMax, (L[i] - x[i]) / d[i]);
          tMin = Math.max(tMin, (U[i] - x[i]) / d[i]);
        }
      }
      if (!(tMax > tMin) || !isFinite(tMax) || !isFinite(tMin)) return;
      const t = tMin + (tMax - tMin) * rand();
      x = x.map((v, i) => Math.max(L[i], Math.min(U[i], v + t * d[i])));
    };
    for (let b = 0; b < 300; b++) step();
    const thin = Math.max(4, 2 * q);
    while (samples.length < nSamples) {
      for (let s = 0; s < thin; s++) step();
      samples.push(x.slice());
    }
    return samples;
  }

  evaluateFDS(rows, modelType = "quadratic", nSamples = 2000) {
    const Xprop = rows.map(r => this.names.map(n => Number(r[n]) / this.total));
    const Zrows = rows.map(r => this.codeZ(r));
    const { M: Mexp } = this.matrix(Xprop, Zrows, modelType);
    const p = Mexp[0].length;
    const Xt = MathStat.transpose(Mexp);
    const XtX = MathStat.matMul(Xt, Mexp);
    const { inv: XtXinv, singular } = MathStat.invertSymmetric(XtX);
    const detVal = MathStat.det(XtX);
    let warning = "";
    if (rows.length <= p) {
      warning = L(`El diseño tiene ${rows.length} corridas y el modelo ${MODEL_LABELS[modelType]} necesita más de ${p}: no se podrá estimar el error.`, `The design has ${rows.length} runs and the ${modelLabel(modelType)} model needs more than ${p}: the error cannot be estimated.`);
    } else if (singular) {
      warning = L(`El modelo ${MODEL_LABELS[modelType]} no es estimable con este diseño (términos aliados). Agregue puntos o elija un modelo de menor grado.`, `The ${modelLabel(modelType)} model is not estimable with this design (aliased terms). Add points or choose a lower-degree model.`);
    }

    const samples = this.sampleFeasibleSpace(nSamples);
    const randZ = MathStat.mulberry32(this.seed + 11);
    const Zspace = samples.map(() => this.processVars.map(() => 2 * randZ() - 1));
    const { M: Mspace } = this.matrix(samples, Zspace, modelType);

    const seList = Mspace.map(row => {
      const tmp = MathStat.matVec(XtXinv, row);
      const v = row.reduce((acc, val, j) => acc + val * tmp[j], 0);
      return Math.sqrt(Math.max(v, 0));
    });
    seList.sort((a, b) => a - b);

    const n = seList.length;
    const pct = (pp) => seList[Math.min(n - 1, Math.floor((pp / 100) * n))];
    return {
      fractions: seList.map((_, i) => (i / Math.max(n - 1, 1)) * 100),
      seValues: seList,
      seMin: Number(seList[0].toFixed(4)),
      se50: Number(pct(50).toFixed(4)),
      se80: Number(pct(80).toFixed(4)),
      seMax: Number(seList[n - 1].toFixed(4)),
      dOpt: Math.abs(detVal) > 1e-6 ? Number(detVal.toFixed(6)) : Number(detVal.toExponential(3)),
      nTerms: p,
      modelType,
      warning
    };
  }
}

// =========================================================================
// 3. MOTOR ESTADÍSTICO DE SCHEFFÉ, ANOVA, BOX-COX Y BACKWARD ELIMINATION
// =========================================================================
class ScheffeANOVA {
  constructor(doe, modelType = "quadratic") {
    this.doe = doe;
    this.modelType = modelType;
    this.activeTerms = [];
    this.termMeta = [];
    this.droppedTerms = [];
    this.betaReal = [];
    this.betaPseudo = [];
    this.XtXinvReal = [];
    this.fitStats = {};
    this.smss = [];
    this.anova = [];
    this.coefs = [];
    this.boxcox = {};
    this.diag = {};
    this.eqReal = "";
    this.eqPseudo = "";
    this.alpha = 0.05;
    this.sigmaRaw = 0;
  }

  // Construye la matriz de modelo de Scheffé (sin intercepto).
  // Si hay variables de proceso z (codificadas -1..+1) se agregan los términos cruzados xᵢ·zₖ.
  static buildMatrix(Xprop, names, modelType, activeTerms = null, Zrows = null, pvNames = []) {
    const q = names.length;
    const all = [];
    for (let i = 0; i < q; i++) {
      all.push({ name: names[i], comps: [i], order: 1, kind: "lin", gen: x => x[i] });
    }
    if (["quadratic", "special_cubic", "full_cubic"].includes(modelType)) {
      for (let i = 0; i < q; i++) {
        for (let j = i + 1; j < q; j++) {
          all.push({ name: `${names[i]}*${names[j]}`, comps: [i, j], order: 2, kind: "mix", gen: x => x[i] * x[j] });
        }
      }
    }
    if (["special_cubic", "full_cubic"].includes(modelType) && q >= 3) {
      for (let i = 0; i < q; i++) {
        for (let j = i + 1; j < q; j++) {
          for (let k = j + 1; k < q; k++) {
            all.push({ name: `${names[i]}*${names[j]}*${names[k]}`, comps: [i, j, k], order: 3, kind: "mix", gen: x => x[i] * x[j] * x[k] });
          }
        }
      }
    }
    if (modelType === "full_cubic") {
      for (let i = 0; i < q; i++) {
        for (let j = i + 1; j < q; j++) {
          all.push({ name: `${names[i]}*${names[j]}*(${names[i]}-${names[j]})`, comps: [i, j], order: 3, kind: "mix", gen: x => x[i] * x[j] * (x[i] - x[j]) });
        }
      }
    }
    (pvNames || []).forEach((pv, k) => {
      for (let i = 0; i < q; i++) {
        all.push({ name: `${names[i]}*${pv}`, comps: [i], order: 2, kind: "proc", pv: k, gen: (x, z) => x[i] * ((z && z[k]) || 0) });
      }
    });

    const selectedIdx = activeTerms
      ? activeTerms.map(t => all.findIndex(a => a.name === t)).filter(i => i >= 0)
      : all.map((_, i) => i);

    const meta = selectedIdx.map(i => all[i]);
    const M = Xprop.map((row, r) => {
      const z = Zrows ? Zrows[r] : null;
      return meta.map(m => m.gen(row, z));
    });
    return { M, terms: meta.map(m => m.name), meta };
  }

  static rowsToArrays(doe, rows, respName) {
    const validRows = rows.filter(r => {
      const v = r[respName];
      return v !== null && v !== undefined && v !== "" && isFinite(Number(v)) &&
        doe.names.every(n => isFinite(Number(r[n])));
    });
    return {
      validRows,
      Xprop: validRows.map(r => doe.names.map(name => Number(r[name]) / doe.total)),
      Zrows: validRows.map(r => doe.codeZ(r)),
      y: validRows.map(r => Number(r[respName]))
    };
  }

  computePureError(Xprop, Zrows, y) {
    const groups = new Map();
    Xprop.forEach((row, idx) => {
      const key = row.map(v => v.toFixed(4)).join("|") + "#" + (Zrows[idx] || []).map(v => v.toFixed(4)).join("|");
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(y[idx]);
    });
    let ssPE = 0, dfPE = 0;
    groups.forEach(vals => {
      if (vals.length > 1) {
        const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
        ssPE += vals.reduce((s, v) => s + (v - mean) ** 2, 0);
        dfPE += vals.length - 1;
      }
    });
    return { ssPE, dfPE };
  }

  computeSMSS(Xprop, Zrows, y) {
    const n = y.length;
    const meanY = y.reduce((a, b) => a + b, 0) / n;
    const ssTot = y.reduce((s, v) => s + (v - meanY) ** 2, 0);
    const { ssPE, dfPE } = this.computePureError(Xprop, Zrows, y);
    const candidates = ["linear", "quadratic", "special_cubic", "full_cubic"];
    const hasPV = this.doe.processVars.length > 0;

    const out = [];
    let prevSSReg = 0, prevP = 0, first = true;

    for (const mType of candidates) {
      const { M } = this.doe.matrix(Xprop, Zrows, mType);
      const p = M[0].length;
      const label = MODEL_LABELS[mType] + (hasPV && mType === "linear" ? " (+ proceso)" : "");
      if (mType !== "linear" && p === prevP) continue; // sin términos nuevos (p. ej. q < 3)
      if (n <= p) {
        out.push({ Modelo: label, SC_Sec: "—", GL: "—", CM: "—", Valor_F: "—", Valor_p: "No estimable", p_Falta_Ajuste: null, R2_pct: "—", R2_Aj_pct: `N ≤ p (${n} ≤ ${p})` });
        continue;
      }

      const { beta, singular } = MathStat.solveOLS(M, y);
      if (singular) {
        out.push({ Modelo: label, SC_Sec: "—", GL: "—", CM: "—", Valor_F: "—", Valor_p: "Aliado", p_Falta_Ajuste: null, R2_pct: "—", R2_Aj_pct: "No estimable con este diseño" });
        continue;
      }

      const yHat = MathStat.matVec(M, beta);
      const ssRes = y.reduce((s, v, i) => s + (v - yHat[i]) ** 2, 0);
      const ssReg = Math.max(ssTot - ssRes, 0);
      const dfRes = n - p;

      let ssSrc, dfSrc;
      if (first) {
        ssSrc = ssReg;
        dfSrc = Math.max(p - 1, 1);
      } else {
        ssSrc = Math.max(ssReg - prevSSReg, 0);
        dfSrc = Math.max(p - prevP, 1);
      }

      const msSrc = ssSrc / dfSrc;
      const msRes = ssRes / dfRes;
      const fVal = msRes > 1e-14 ? msSrc / msRes : 0;
      const pVal = MathStat.fPValue(fVal, dfSrc, dfRes);

      const ssLOF = Math.max(ssRes - ssPE, 0);
      const dfLOF = Math.max(dfRes - dfPE, 0);
      let pLOF = null;
      if (dfLOF > 0 && dfPE > 0 && ssPE > 1e-14) {
        const fLOF = (ssLOF / dfLOF) / (ssPE / dfPE);
        pLOF = Number(MathStat.fPValue(fLOF, dfLOF, dfPE).toFixed(4));
      }

      const r2 = ssTot > 1e-14 ? 1 - ssRes / ssTot : 1;
      const r2Adj = 1 - (1 - r2) * (n - 1) / dfRes;

      out.push({
        Modelo: label,
        SC_Sec: Number(ssSrc.toFixed(4)),
        GL: dfSrc,
        CM: Number(msSrc.toFixed(4)),
        Valor_F: Number(fVal.toFixed(3)),
        Valor_p: Number(pVal.toFixed(4)),
        p_Falta_Ajuste: pLOF,
        R2_pct: `${(r2 * 100).toFixed(2)}%`,
        R2_Aj_pct: `${(r2Adj * 100).toFixed(2)}%`
      });

      prevSSReg = ssReg;
      prevP = p;
      first = false;
    }
    this.smss = out;
    return out;
  }

  computeBoxCox(Xprop, Zrows, y, alpha = 0.05) {
    if (y.some(v => v <= 0)) {
      this.boxcox = { applicable: false, msg: "Box-Cox requiere valores positivos (y > 0)." };
      return this.boxcox;
    }
    const { M } = this.doe.matrix(Xprop, Zrows, this.modelType, this.activeTerms);
    const n = y.length;
    const yGeom = Math.exp(y.reduce((s, v) => s + Math.log(v), 0) / n);
    const lambdas = [];
    const ssList = [];

    for (let k = -40; k <= 40; k++) {
      const lam = Number((k * 0.05).toFixed(2));
      lambdas.push(lam);
      const z = y.map(val =>
        Math.abs(lam) < 1e-6
          ? yGeom * Math.log(val)
          : (Math.pow(val, lam) - 1) / (lam * Math.pow(yGeom, lam - 1))
      );
      const { beta } = MathStat.solveOLS(M, z);
      const zHat = MathStat.matVec(M, beta);
      const ss = z.reduce((s, val, i) => s + (val - zHat[i]) ** 2, 0);
      ssList.push(ss);
    }

    let minIdx = 0;
    for (let i = 1; i < ssList.length; i++) if (ssList[i] < ssList[minIdx]) minIdx = i;
    const bestLam = lambdas[minIdx];
    const minSS = ssList[minIdx];

    // IC por razón de verosimilitud: SS(λ) ≤ SS_min · exp(χ²₁,₁₋α / n)
    const zCrit = MathStat.normInv(1 - alpha / 2);
    const chi2Crit = zCrit * zCrit;
    const threshold = minSS * Math.exp(chi2Crit / Math.max(n, 2));

    // Intervalo contiguo alrededor del mínimo
    let lo = minIdx, hi = minIdx;
    while (lo > 0 && ssList[lo - 1] <= threshold) lo--;
    while (hi < ssList.length - 1 && ssList[hi + 1] <= threshold) hi++;
    const ciLow = lambdas[lo];
    const ciHigh = lambdas[hi];

    let rec = `Potencia y^${bestLam.toFixed(2)}`;
    if (ciLow <= 1 && 1 <= ciHigh) rec = `Sin transformación (λ=1 en IC ${((1 - alpha) * 100).toFixed(0)}%)`;
    else if (ciLow <= 0 && 0 <= ciHigh) rec = "Logaritmo ln(y) (λ ≈ 0)";
    else if (ciLow <= 0.5 && 0.5 <= ciHigh) rec = "Raíz cuadrada √y (λ ≈ 0.5)";
    else if (ciLow <= -1 && -1 <= ciHigh) rec = "Inversa 1/y (λ ≈ -1)";

    this.boxcox = {
      applicable: true,
      lambdas,
      ssList,
      bestLam,
      ciLow,
      ciHigh,
      threshold,
      recommendation: rec
    };
    return this.boxcox;
  }

  fit(rows, respName, alpha = 0.05, activeTerms = null) {
    this.alpha = alpha;
    const { validRows, Xprop, Zrows, y } = ScheffeANOVA.rowsToArrays(this.doe, rows, respName);
    const n = validRows.length;
    if (n < this.doe.q + 1) {
      throw new Error(L(`Se requieren al menos ${this.doe.q + 1} mediciones válidas en '${respName}' (hay ${n}).`, `At least ${this.doe.q + 1} valid measurements are required in '${respName}' (there are ${n}).`));
    }
    this.respName = respName;

    if (activeTerms === null || !this.smss.length) this.computeSMSS(Xprop, Zrows, y);

    const xPseudo = Xprop.map(r => this.doe.toPseudo(r));
    const { M: Mreal, terms, meta } = this.doe.matrix(Xprop, Zrows, this.modelType, activeTerms);
    const { M: Mpseudo } = this.doe.matrix(xPseudo, Zrows, this.modelType, activeTerms);
    this.activeTerms = terms;
    this.termMeta = meta;
    const p = Mreal[0].length;
    const label = MODEL_LABELS[this.modelType];
    if (n <= p) {
      throw new Error(L(`'${respName}': el modelo ${label} tiene ${p} términos y solo hay ${n} mediciones válidas (se necesitan al menos ${p + 1}). Elija un modelo de menor grado o agregue corridas.`, `'${respName}': the ${tr(label)} model has ${p} terms and there are only ${n} valid measurements (at least ${p + 1} are needed). Choose a lower-degree model or add runs.`));
    }

    const olsReal = MathStat.solveOLS(Mreal, y);
    if (olsReal.singular) {
      throw new Error(L(`'${respName}': el modelo ${label} no es estimable con este diseño (términos aliados). Elija un modelo de menor grado o amplíe el diseño.`, `'${respName}': the ${tr(label)} model is not estimable with this design (aliased terms). Choose a lower-degree model or augment the design.`));
    }
    const olsPseudo = MathStat.solveOLS(Mpseudo, y);
    this.betaReal = olsReal.beta;
    this.betaPseudo = olsPseudo.beta;
    this.XtXinvReal = olsReal.XtXinv;

    this.eqReal = terms
      .map((t, i) => `${i > 0 ? (this.betaReal[i] >= 0 ? "+ " : "− ") : (this.betaReal[i] < 0 ? "−" : "")}${Math.abs(this.betaReal[i]).toFixed(4)}·(${t})`)
      .join(" ");
    this.eqPseudo = terms
      .map((t, i) => `${i > 0 ? (this.betaPseudo[i] >= 0 ? "+ " : "− ") : (this.betaPseudo[i] < 0 ? "−" : "")}${Math.abs(this.betaPseudo[i]).toFixed(4)}·[P:${t}]`)
      .join(" ");

    const yHat = MathStat.matVec(Mreal, this.betaReal);
    const resid = y.map((v, i) => v - yHat[i]);
    const meanY = y.reduce((a, b) => a + b, 0) / n;
    const ssTot = y.reduce((s, v) => s + (v - meanY) ** 2, 0);
    const dfTot = n - 1;
    const ssRes = resid.reduce((s, e) => s + e * e, 0);
    const dfRes = n - p;
    const ssReg = Math.max(ssTot - ssRes, 0);
    const dfReg = Math.max(p - 1, 1);
    const msRes = ssRes / dfRes;

    const ssOf = (termList) => {
      const { M } = this.doe.matrix(Xprop, Zrows, this.modelType, termList);
      const o = MathStat.solveOLS(M, y);
      const yh = MathStat.matVec(M, o.beta);
      return Math.max(ssTot - y.reduce((s, v, i) => s + (v - yh[i]) ** 2, 0), 0);
    };
    const fRow = (fuente, ss, df) => {
      const ms = ss / df;
      const f = msRes > 1e-14 ? ms / msRes : 0;
      return { Fuente: fuente, SC: Number(ss.toFixed(4)), GL: df, CM: Number(ms.toFixed(4)), F: Number(f.toFixed(3)), Valor_p: Number(MathStat.fPValue(f, df, dfRes).toFixed(4)) };
    };

    // Descomposición: lineal → no lineal de mezcla → mezcla×proceso
    const linTerms = meta.filter(m => m.kind === "lin").map(m => m.name);
    const mixTerms = meta.filter(m => m.kind === "mix").map(m => m.name);
    const procTerms = meta.filter(m => m.kind === "proc").map(m => m.name);
    const ssLin = ssOf(linTerms);
    const dfLin = this.doe.q - 1;
    const ssLinMix = mixTerms.length ? ssOf([...linTerms, ...mixTerms]) : ssLin;

    const anovaRows = [ fRow(`Regresión (${label})`, ssReg, dfReg), fRow("  Términos Lineales", ssLin, dfLin) ];
    if (mixTerms.length) anovaRows.push(fRow("  Interacciones No Lineales", Math.max(ssLinMix - ssLin, 0), mixTerms.length));
    if (procTerms.length) anovaRows.push(fRow("  Mezcla × Proceso", Math.max(ssReg - ssLinMix, 0), procTerms.length));
    anovaRows.push({ Fuente: "Error Residual", SC: Number(ssRes.toFixed(4)), GL: dfRes, CM: Number(msRes.toFixed(4)), F: null, Valor_p: null });

    const { ssPE, dfPE } = this.computePureError(Xprop, Zrows, y);
    const ssLOF = Math.max(ssRes - ssPE, 0);
    const dfLOF = Math.max(dfRes - dfPE, 0);
    let pLOFraw = null;
    if (dfLOF > 0) {
      const msLOF = ssLOF / dfLOF;
      let fLOF = null, pLOF = null;
      if (dfPE > 0 && ssPE > 1e-14) {
        const fRaw = msLOF / (ssPE / dfPE);
        pLOFraw = MathStat.fPValue(fRaw, dfLOF, dfPE);
        fLOF = Number(fRaw.toFixed(3));
        pLOF = Number(pLOFraw.toFixed(4));
      }
      anovaRows.push({ Fuente: "  Falta de Ajuste (Lack-of-Fit)", SC: Number(ssLOF.toFixed(4)), GL: dfLOF, CM: Number(msLOF.toFixed(4)), F: fLOF, Valor_p: pLOF });
    }
    if (dfPE > 0) {
      anovaRows.push({ Fuente: "  Error Puro (Réplicas)", SC: Number(ssPE.toFixed(4)), GL: dfPE, CM: Number((ssPE / dfPE).toFixed(4)), F: null, Valor_p: null });
    }
    anovaRows.push({ Fuente: "Total Corregido", SC: Number(ssTot.toFixed(4)), GL: dfTot, CM: null, F: null, Valor_p: null });
    this.anova = anovaRows;
    const pReg = MathStat.fPValue(msRes > 1e-14 ? (ssReg / dfReg) / msRes : 0, dfReg, dfRes);

    // Coeficientes, EE, T, p, IC (1-alpha) y FIV
    const tCrit = MathStat.tInv(1 - alpha / 2, dfRes);
    const seReal = terms.map((_, j) => Math.sqrt(Math.max(msRes * olsReal.XtXinv[j][j], 0)));

    // FIV sobre la matriz de L-pseudocomponentes con columnas normalizadas
    const colNorms = terms.map((_, j) => {
      const s = Mpseudo.reduce((acc, r) => acc + r[j] * r[j], 0);
      return Math.sqrt(Math.max(s, 1e-12));
    });
    const Mnorm = Mpseudo.map(r => r.map((v, j) => v / colNorms[j]));
    const corrMat = MathStat.matMul(MathStat.transpose(Mnorm), Mnorm);
    const { inv: corrInv } = MathStat.invertSymmetric(corrMat);

    const confLabel = Number(((1 - alpha) * 100).toFixed(1));
    this.coefs = terms.map((term, j) => {
      const isLin = meta[j].kind === "lin";
      const tVal = seReal[j] > 1e-12 ? this.betaReal[j] / seReal[j] : 0;
      const pVal = MathStat.tPValue(tVal, dfRes);
      return {
        Termino: term,
        Coef_Real: Number(this.betaReal[j].toFixed(4)),
        Coef_Pseudo: Number(this.betaPseudo[j].toFixed(4)),
        EE_Coef: Number(seReal[j].toFixed(4)),
        Valor_T: isLin ? "*" : Number(tVal.toFixed(3)),
        Valor_p: isLin ? "*" : Number(pVal.toFixed(4)),
        [`IC_${confLabel}%_Inf`]: Number((this.betaReal[j] - tCrit * seReal[j]).toFixed(4)),
        [`IC_${confLabel}%_Sup`]: Number((this.betaReal[j] + tCrit * seReal[j]).toFixed(4)),
        FIV: Number(Math.max(1, corrInv[j][j]).toFixed(2)),
        _rawP: pVal,
        _isLinear: isLin,
        _meta: meta[j]
      };
    });

    // Matriz sombrero, PRESS, R2_pred y Adeq Precision
    const hRaw = Mreal.map(row => {
      const tmp = MathStat.matVec(this.XtXinvReal, row);
      return row.reduce((acc, val, j) => acc + val * tmp[j], 0);
    });
    const hDiag = hRaw.map(h => Math.max(0, Math.min(0.9999, h)));
    const highLev = hRaw.some(h => h > 0.9999);
    const press = resid.reduce((s, e, i) => {
      const pe = e / (1 - hDiag[i]);
      return s + pe * pe;
    }, 0);

    const r2 = ssTot > 1e-14 ? 1 - ssRes / ssTot : 1;
    const r2Adj = 1 - (1 - r2) * (n - 1) / dfRes;
    const r2Pred = ssTot > 1e-14 ? 1 - press / ssTot : 0;
    const sVal = Math.sqrt(Math.max(msRes, 0));
    this.sigmaRaw = sVal;
    const cvPct = Math.abs(meanY) > 1e-9 ? (sVal / Math.abs(meanY)) * 100 : 0;
    const yMax = Math.max(...yHat), yMin = Math.min(...yHat);
    const adeqPrec = sVal > 1e-12 ? (yMax - yMin) / Math.sqrt((p * msRes) / n) : 99.9;

    this.fitStats = {
      S: Number(sVal.toFixed(5)),
      R2: Number(r2.toFixed(4)),
      R2_pct: Number((r2 * 100).toFixed(2)),
      R2_adj_pct: Number((r2Adj * 100).toFixed(2)),
      PRESS: highLev ? "N/D" : Number(press.toFixed(4)),
      R2_pred_pct: highLev ? "N/D" : Number((r2Pred * 100).toFixed(2)),
      CV_pct: Number(cvPct.toFixed(2)),
      Adeq_Precision: Number(adeqPrec.toFixed(2)),
      p_Modelo: pReg,
      p_LOF: pLOFraw,
      dfRes,
      dfPE,
      n,
      p,
      meanY
    };

    // Diagnósticos de influencia
    const rInt = resid.map((e, i) => e / Math.max(sVal * Math.sqrt(1 - hDiag[i]), 1e-12));
    const rExt = rInt.map(ri => {
      const den = dfRes - ri * ri;
      return dfRes > 1 && den > 1e-9 ? ri * Math.sqrt((dfRes - 1) / den) : ri;
    });
    const cooksD = rInt.map((ri, i) => ((ri * ri) / p) * (hDiag[i] / (1 - hDiag[i])));

    this.diag = {
      yReal: y,
      yPred: yHat,
      resid,
      rExt,
      cooksD,
      leverage: hDiag,
      runOrder: validRows.map(r => Number(r.Orden_Corrida)),
      cooksThresh: Number((4 / n).toFixed(4)),
      levThresh: Number(((2 * p) / n).toFixed(4))
    };

    this.computeBoxCox(Xprop, Zrows, y, alpha);
    return this;
  }

  // Eliminación hacia atrás: conserva los términos lineales y respeta la jerarquía
  // (no elimina xᵢxⱼ mientras siga en el modelo un término de mayor orden que lo contenga).
  fitBackward(rows, respName, alpha = 0.05) {
    this.droppedTerms = [];
    this.fit(rows, respName, alpha, null);

    for (let guard = 0; guard < 200; guard++) {
      const activeMix = this.coefs.filter(c => c._meta.kind === "mix").map(c => c._meta);
      const candidates = this.coefs.filter(c => {
        if (c._isLinear) return false;
        const m = c._meta;
        if (m.kind !== "mix") return true;
        return !activeMix.some(o => o !== m && o.order > m.order && m.comps.every(ci => o.comps.includes(ci)));
      });
      if (!candidates.length) break;

      let worst = candidates[0];
      for (const c of candidates) if (c._rawP > worst._rawP) worst = c;
      if (worst._rawP > alpha) {
        this.droppedTerms.push({ term: worst.Termino, p: Number(worst._rawP.toFixed(4)) });
        const remaining = this.activeTerms.filter(t => t !== worst.Termino);
        this.fit(rows, respName, alpha, remaining);
      } else {
        break;
      }
    }
    return this;
  }

  predictOne(xRaw, zCoded = null) {
    const xProp = xRaw.map(v => v / this.doe.total);
    const z = zCoded || this.doe.zeroZ();
    const { M } = this.doe.matrix([xProp], [z], this.modelType, this.activeTerms);
    return M[0].reduce((acc, v, j) => acc + v * this.betaReal[j], 0);
  }

  predictWithIntervals(xRaw, nConfirm = 3, alpha = 0.05, zCoded = null) {
    const xProp = xRaw.map(v => v / this.doe.total);
    const z = zCoded || this.doe.zeroZ();
    const { M } = this.doe.matrix([xProp], [z], this.modelType, this.activeTerms);
    const m0 = M[0];
    const yHat = m0.reduce((acc, v, j) => acc + v * this.betaReal[j], 0);
    const s = this.sigmaRaw;
    const tCrit = MathStat.tInv(1 - alpha / 2, this.fitStats.dfRes);
    const tmp = MathStat.matVec(this.XtXinvReal, m0);
    const vf = Math.max(0, m0.reduce((acc, v, j) => acc + v * tmp[j], 0));
    const seMean = s * Math.sqrt(vf);
    // IP para la media de n corridas de confirmación
    const sePred = s * Math.sqrt((1 / Math.max(1, nConfirm)) + vf);

    return {
      Prediccion_Optima: Number(yHat.toFixed(4)),
      SE_Media: Number(seMean.toFixed(4)),
      IC_Inf: Number((yHat - tCrit * seMean).toFixed(4)),
      IC_Sup: Number((yHat + tCrit * seMean).toFixed(4)),
      IP_Inf: Number((yHat - tCrit * sePred).toFixed(4)),
      IP_Sup: Number((yHat + tCrit * sePred).toFixed(4))
    };
  }
}

// =========================================================================
// 4. OPTIMIZADOR MULTIOBJETIVO (DERRINGER-SUICH)
// =========================================================================
class DerringerOptimizer {
  constructor(doe, models, specs) {
    this.doe = doe;
    this.models = models;
    this.specs = specs;
    this.nPV = doe.processVars.length;
  }

  static validateSpec(resp, spec) {
    const L = Number(spec.low), U = Number(spec.high), T = Number(spec.target);
    if (!isFinite(L) || !isFinite(U)) return I18N.lang === "en" ? `'${resp}': the limits must be numeric.` : `'${resp}': los límites deben ser numéricos.`;
    if (U <= L) return I18N.lang === "en" ? `'${resp}': the upper limit must be greater than the lower limit.` : `'${resp}': el límite superior debe ser mayor que el inferior.`;
    if (spec.goal === "target" && (!isFinite(T) || T < L || T > U)) return I18N.lang === "en" ? `'${resp}': the target must lie between the lower and upper limits.` : `'${resp}': el objetivo debe estar entre el límite inferior y el superior.`;
    return "";
  }

  static desirabilityI(val, spec) {
    const L = Number(spec.low), U = Number(spec.high);
    const s = Math.max(0.05, Number(spec.weight) || 1);
    if (U <= L) return Math.abs(val - L) < 1e-6 ? 1 : 0;

    if (spec.goal === "max") {
      if (val <= L) return 0;
      if (val >= U) return 1;
      return Math.pow((val - L) / (U - L), s);
    }
    if (spec.goal === "min") {
      if (val <= L) return 1;
      if (val >= U) return 0;
      return Math.pow((U - val) / (U - L), s);
    }
    if (spec.goal === "target") {
      const T = Number(spec.target);
      if (val < L || val > U) return 0;
      if (val <= T) return Math.pow((val - L) / Math.max(T - L, 1e-9), s);
      return Math.pow((U - val) / Math.max(U - T, 1e-9), s);
    }
    if (spec.goal === "range") {
      return (val >= L && val <= U) ? 1 : 0;
    }
    return 0;
  }

  // ¿La predicción cumple la especificación? (para la zona factible / sweet spot)
  static meetsSpec(val, spec) {
    const L = Number(spec.low), U = Number(spec.high);
    if (spec.goal === "max") return val >= L;
    if (spec.goal === "min") return val <= U;
    return val >= L && val <= U;
  }

  evaluate(xRaw, z = null) {
    let logSum = 0;
    let wSum = 0;
    const ind = {};
    const preds = {};

    for (const [resp, mod] of Object.entries(this.models)) {
      const pred = mod.predictOne(xRaw, z);
      preds[resp] = pred;
      const d = DerringerOptimizer.desirabilityI(pred, this.specs[resp]);
      const w = Math.max(0.05, Number(this.specs[resp].importance) || 1);
      ind[resp] = d;
      logSum += w * Math.log(Math.max(d, 1e-12));
      wSum += w;
    }

    const anyZero = Object.values(ind).some(v => v <= 1e-9);
    const D = anyZero ? 0 : Math.exp(logSum / Math.max(wSum, 1e-9));
    return { D, ind, preds };
  }

  // Proyección sobre el símplex restringido { Σx = total, Lᵢ ≤ xᵢ ≤ Uᵢ }
  projectFeasible(xRaw) {
    const L = this.doe.lowersRaw, U = this.doe.uppersRaw;
    const tot = this.doe.total;
    let x = xRaw.map((v, i) => Math.max(L[i], Math.min(U[i], v)));

    for (let iter = 0; iter < 60; iter++) {
      const diff = tot - x.reduce((a, b) => a + b, 0);
      if (Math.abs(diff) < 1e-10) break;
      const free = [];
      for (let i = 0; i < x.length; i++) {
        if ((diff > 0 && x[i] < U[i] - 1e-12) || (diff < 0 && x[i] > L[i] + 1e-12)) free.push(i);
      }
      if (!free.length) break;
      const delta = diff / free.length;
      free.forEach(i => { x[i] = Math.max(L[i], Math.min(U[i], x[i] + delta)); });
    }
    return x;
  }

  refinePoint(startX, startZ) {
    let bestX = this.projectFeasible(startX);
    let bestZ = startZ.slice();
    let bestEval = this.evaluate(bestX, bestZ);
    let step = 0.08 * this.doe.total;
    let stepZ = 0.5;
    const q = this.doe.q;

    for (let round = 0; round < 10; round++) {
      let improved = true;
      let guard = 0;
      while (improved && guard < 40) {
        improved = false;
        guard++;
        for (let i = 0; i < q; i++) {
          for (let j = 0; j < q; j++) {
            if (i === j) continue;
            const cand = bestX.slice();
            cand[i] += step;
            cand[j] -= step;
            const proj = this.projectFeasible(cand);
            const ev = this.evaluate(proj, bestZ);
            if (ev.D > bestEval.D + 1e-10) {
              bestX = proj;
              bestEval = ev;
              improved = true;
            }
          }
        }
        for (let k = 0; k < this.nPV; k++) {
          for (const sgn of [1, -1]) {
            const zc = bestZ.slice();
            zc[k] = Math.max(-1, Math.min(1, zc[k] + sgn * stepZ));
            const ev = this.evaluate(bestX, zc);
            if (ev.D > bestEval.D + 1e-10) {
              bestZ = zc;
              bestEval = ev;
              improved = true;
            }
          }
        }
      }
      step *= 0.45;
      stepZ *= 0.45;
    }
    return { x: bestX, z: bestZ, ...bestEval };
  }

  optimize(topN = 5) {
    const tot = this.doe.total;
    const vertices = this.doe.computeExtremeVertices().map(v => v.map(c => c * tot));
    const samples = this.doe.sampleFeasibleSpace(this.nPV ? 600 : 1200).map(v => v.map(c => c * tot));
    const pool = [...vertices, ...samples];

    let zGrid = [[]];
    for (let k = 0; k < this.nPV; k++) {
      const next = [];
      zGrid.forEach(z => [-1, -0.5, 0, 0.5, 1].forEach(lv => next.push([...z, lv])));
      zGrid = next;
    }

    const scored = [];
    pool.forEach(x => zGrid.forEach(z => scored.push({ x, z, ...this.evaluate(x, z) })));
    scored.sort((a, b) => b.D - a.D);

    const close = (a, b, za, zb, tolX, tolZ) =>
      a.every((v, i) => Math.abs(v - b[i]) < tolX) && za.every((v, k) => Math.abs(v - zb[k]) < tolZ);

    const seeds = [];
    for (const item of scored) {
      if (seeds.length >= 24) break;
      if (!seeds.some(s => close(s.x, item.x, s.z, item.z, 0.04 * tot, 0.3))) seeds.push(item);
    }
    if (!seeds.length && scored.length) seeds.push(scored[0]);

    const refined = seeds.map(s => this.refinePoint(s.x, s.z));
    refined.sort((a, b) => b.D - a.D);

    const unique = [];
    for (const sol of refined) {
      if (!unique.some(u => close(u.x, sol.x, u.z, sol.z, 0.015 * tot, 0.1))) unique.push(sol);
      if (unique.length >= topN) break;
    }
    // Si varias semillas convergieron al mismo óptimo, se completan alternativas distintas
    for (let i = 0; i < scored.length && unique.length < topN && i < 400; i++) {
      const it = scored[i];
      if (it.D <= 0) break;
      if (unique.some(u => close(u.x, it.x, u.z, it.z, 0.05 * tot, 0.3))) continue;
      unique.push({ x: this.projectFeasible(it.x), z: it.z.slice(), D: it.D, ind: it.ind, preds: it.preds });
    }
    unique.sort((a, b) => b.D - a.D);

    this.lastSolutions = unique;
    return unique.map((sol, idx) => {
      const row = { Solucion: idx + 1 };
      this.doe.names.forEach((name, i) => { row[name] = Number(sol.x[i].toFixed(4)); });
      const zReal = this.doe.decodeZ(sol.z);
      this.doe.pvNames.forEach((pv, k) => { row[pv] = Number(zReal[k].toFixed(3)); });
      Object.entries(sol.preds).forEach(([r, val]) => { row[`Pred_${r}`] = Number(val.toFixed(4)); });
      row.Deseabilidad_D = Number(sol.D.toFixed(4));
      return row;
    });
  }
}


// Exportación para pruebas en Node
if (typeof module !== "undefined") module.exports = { MathStat, MixtureDOE, ScheffeANOVA, DerringerOptimizer, MODEL_LABELS, RESERVED_COLUMNS };
