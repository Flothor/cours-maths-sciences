/* Grapheur Maths-Sciences — fonctions f, g et suites (Un), (Vn) — M. Rocchietta
   Graphique, tableau de valeurs, racines (zéros), intersection, image, antécédent. Sans connexion. */
(function () {
  "use strict";

  /* ================= Lecture des expressions (sans eval) ================= */
  var FUNCS = { racine: Math.sqrt, sqrt: Math.sqrt, ln: Math.log, log: function (v) { return Math.log10(v); }, exp: Math.exp,
    abs: Math.abs, sin: Math.sin, cos: Math.cos, tan: Math.tan };
  function tokenize(src) {
    var s = src.replace(/\s+/g, "").replace(/−/g, "-").replace(/[×·]/g, "*").replace(/÷/g, "/").replace(/²/g, "^2").replace(/³/g, "^3")
      .replace(/π/g, "pi").replace(/√/g, "racine");
    var t = [], i = 0, m;
    while (i < s.length) {
      var r = s.slice(i);
      if ((m = r.match(/^\d+(?:[.,]\d+)?|^[.,]\d+/))) { t.push({ k: "num", v: parseFloat(m[0].replace(",", ".")) }); i += m[0].length; continue; }
      if ((m = r.match(/^(racine|sqrt|ln|log|exp|abs|sin|cos|tan)(?=\()/i))) { t.push({ k: "fn", v: m[1].toLowerCase() }); i += m[1].length; continue; }
      if ((m = r.match(/^racine/i))) { t.push({ k: "fn", v: "racine" }); i += 6; continue; } // √x sans parenthèse
      if ((m = r.match(/^(pi|[UV]n|[uv]n|[UV]|[uv]|x|n|e)/))) {
        var id = m[1]; t.push({ k: "id", v: id === "pi" ? "pi" : id === "e" ? "e" : id.charAt(0).toUpperCase() === "U" ? "U" : id.charAt(0).toUpperCase() === "V" ? "V" : id });
        i += id.length; continue;
      }
      if ("+-*/^()".indexOf(r[0]) >= 0) { t.push({ k: "op", v: r[0] }); i++; continue; }
      throw new Error("Caractère non reconnu : « " + r[0] + " »");
    }
    // multiplication implicite : 2x, x(x-6), (x+1)(x-2), 3√x, 2pi
    var out = [];
    for (var j = 0; j < t.length; j++) {
      var a = out[out.length - 1], b = t[j];
      var aEnd = a && (a.k === "num" || a.k === "id" || (a.k === "op" && a.v === ")"));
      var bStart = b.k === "num" || b.k === "id" || b.k === "fn" || (b.k === "op" && b.v === "(");
      if (aEnd && bStart) out.push({ k: "op", v: "*" });
      out.push(b);
    }
    return out;
  }
  function compile(src, vars) {
    var t = tokenize(src), p = 0;
    if (!t.length) throw new Error("Expression vide");
    function peek() { return t[p]; }
    function eat(v) { var k = t[p]; if (!k || k.v !== v) throw new Error("Il manque « " + v + " »"); p++; }
    function expr() { var n = term(); while (peek() && (peek().v === "+" || peek().v === "-")) { var o = t[p++].v, r = term(), l = n; n = o === "+" ? function (e) { return l(e) + r(e); } : function (e) { return l(e) - r(e); }; } return n; }
    function term() { var n = unary(); while (peek() && (peek().v === "*" || peek().v === "/")) { var o = t[p++].v, r = unary(), l = n; n = o === "*" ? function (e) { return l(e) * r(e); } : function (e) { return l(e) / r(e); }; } return n; }
    function unary() { if (peek() && peek().v === "-") { p++; var u = unary(); return function (e) { return -u(e); }; } if (peek() && peek().v === "+") { p++; return unary(); } return power(); }
    function power() { var b = atom(); if (peek() && peek().v === "^") { p++; var ex = unary(); return function (e) { return Math.pow(b(e), ex(e)); }; } return b; }
    function atom() {
      var k = t[p++]; if (!k) throw new Error("Expression incomplète");
      if (k.k === "num") { var v = k.v; return function () { return v; }; }
      if (k.k === "id") {
        if (k.v === "pi") return function () { return Math.PI; };
        if (k.v === "e") return function () { return Math.E; };
        if (vars.indexOf(k.v) < 0) throw new Error("Ici, utilise la variable " + vars.join(" ou ") + " (pas « " + k.v + " »)");
        var name = k.v; return function (e) { return e[name]; };
      }
      if (k.k === "fn") {
        var f = FUNCS[k.v], arg;
        if (peek() && peek().v === "(") { p++; arg = expr(); eat(")"); } else arg = power();
        return function (e) { return f(arg(e)); };
      }
      if (k.v === "(") { var n = expr(); eat(")"); return n; }
      throw new Error("Expression mal écrite près de « " + k.v + " »");
    }
    var fn = expr(); if (p < t.length) throw new Error("Expression mal écrite près de « " + t[p].v + " »");
    return fn;
  }

  /* ================= Outils ================= */
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function fmt(v, dig) {
    if (v === null || v === undefined || !isFinite(v)) return "non défini";
    if (Math.abs(v) < 1e-10) v = 0;
    var a = Math.abs(v);
    if (a !== 0 && (a >= 1e9 || a < 1e-4)) { var ex = Math.floor(Math.log10(a)), mt = v / Math.pow(10, ex); return (Math.round(mt * 1000) / 1000).toString().replace(".", ",") + "×10^" + ex; }
    var r = Number(v.toPrecision(dig || 7)); r = Math.round(r * 1e6) / 1e6;
    return r.toString().replace(".", ",").replace("-", "−");
  }
  function num(s) {
    s = (s || "").trim().replace(/\s/g, "").replace("−", "-").replace(",", ".");
    if (!s) return null;
    if (/^\+?(∞|inf|infini|\+∞)$/i.test(s)) return Infinity;
    if (/^-(∞|inf|infini)$/i.test(s)) return -Infinity;
    var v = Number(s); return isFinite(v) ? v : NaN;
  }
  function niceStep(span, n) { var raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), q = raw / p; return (q < 1.5 ? 1 : q < 3.5 ? 2 : q < 7.5 ? 5 : 10) * p; }
  var store = { get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  /* ================= Interface ================= */
  var COLORS = { f: "#C0392B", g: "#2E6FD1", U: "#C0392B", V: "#2E6FD1" };
  var KEY = "msc:grapheur";
  var S = { mode: "fct", tab: "expr", f: "", g: "", xmin: "", xmax: "", pas: "", U: { t: "exp", e: "", u1: "", r: "" }, V: { t: "exp", e: "", u1: "", r: "" }, nmax: "10" };
  try { var sv = JSON.parse(store.get(KEY) || "null"); if (sv) for (var k in sv) S[k] = sv[k]; } catch (e) {}
  function save() { store.set(KEY, JSON.stringify(S)); }

  var fab = el("button", "fab fab-gr", '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M5 18c3-9 6-12 8-12s3 4 6 2"/></svg>');
  fab.type = "button"; fab.setAttribute("aria-label", "Grapheur (courbes, tableau de valeurs)");
  var P = el("div", "gr"); P.setAttribute("role", "dialog"); P.setAttribute("aria-label", "Grapheur");
  P.innerHTML =
    '<div class="gr-head"><strong>Grapheur</strong><div class="gr-mode"><button type="button" data-mode="fct">Fonctions</button><button type="button" data-mode="suite">Suites</button></div><button type="button" class="gr-close" aria-label="Fermer">✕</button></div>' +
    '<div class="gr-tabs"><button type="button" data-tab="expr">Expressions</button><button type="button" data-tab="graph">Graphique</button><button type="button" data-tab="table">Tableau</button></div>' +
    '<div class="gr-body"></div>';
  document.body.appendChild(fab); document.body.appendChild(P);
  var body = P.querySelector(".gr-body");
  fab.addEventListener("click", function () { P.classList.toggle("open"); if (P.classList.contains("open")) render(); });
  P.querySelector(".gr-close").addEventListener("click", function () { P.classList.remove("open"); });
  P.querySelector(".gr-mode").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; S.mode = b.dataset.mode; cursor = null; results = null; save(); render(); });
  P.querySelector(".gr-tabs").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; S.tab = b.dataset.tab; save(); render(); });

  /* ----- modèle ----- */
  var cursor = null, results = null, zoom = 1, center = null;
  function build() {
    var M = { err: [], curves: [] };
    if (S.mode === "fct") {
      ["f", "g"].forEach(function (nm) {
        if (!S[nm].trim()) return;
        try { var c = compile(S[nm], ["x"]); M.curves.push({ name: nm, label: nm + "(x)", color: COLORS[nm], at: function (x) { var v = c({ x: x }); return isFinite(v) ? v : NaN; } }); }
        catch (e) { M.err.push(nm + "(x) : " + e.message); }
      });
      var a = num(S.xmin), b = num(S.xmax);
      if (a !== null && isNaN(a)) M.err.push("Intervalle : la valeur de départ n'est pas un nombre.");
      if (b !== null && isNaN(b)) M.err.push("Intervalle : la valeur de fin n'est pas un nombre.");
      if (a === null || isNaN(a)) a = -Infinity; if (b === null || isNaN(b)) b = Infinity;
      if (a >= b) { M.err.push("Intervalle : le début doit être plus petit que la fin."); a = -Infinity; b = Infinity; }
      M.a = a; M.b = b;
      var wa = isFinite(a) ? a : (isFinite(b) ? b - 10 : -10), wb = isFinite(b) ? b : (isFinite(a) ? a + 10 : 10);
      M.wa = wa; M.wb = wb;
      var st = num(S.pas); M.pas = st && st > 0 ? st : null;
    } else {
      ["U", "V"].forEach(function (nm) {
        var d = S[nm];
        try {
          if (d.t === "exp") {
            if (!d.e.trim()) return;
            var c = compile(d.e, ["n"]);
            M.curves.push({ name: nm, label: nm + "n", color: COLORS[nm], at: function (n) { var v = c({ n: n }); return isFinite(v) ? v : NaN; } });
          } else {
            if (!d.r.trim() && !d.u1.trim()) return;
            var u1 = num(d.u1); if (u1 === null || isNaN(u1)) throw new Error("écris le premier terme " + nm + "₁ (n = 1)");
            var rc = compile(d.r, [nm, "n"]), memo = [NaN, u1];
            M.curves.push({ name: nm, label: nm + "n", color: COLORS[nm], at: function (n) {
              for (var i = memo.length; i <= n; i++) { var e = { n: i - 1 }; e[nm] = memo[i - 1]; var v = rc(e); memo.push(isFinite(v) ? v : NaN); }
              return memo[n];
            } });
          }
        } catch (e) { M.err.push("(" + nm + "n) : " + e.message); }
      });
      var N = parseInt(S.nmax, 10); if (!(N >= 1)) N = 10; N = Math.min(N, 500); M.N = N; M.wa = 0; M.wb = N + 1;
    }
    return M;
  }

  /* ----- rendu ----- */
  function render() {
    P.querySelectorAll(".gr-mode button").forEach(function (b) { b.classList.toggle("on", b.dataset.mode === S.mode); });
    P.querySelectorAll(".gr-tabs button").forEach(function (b) { b.classList.toggle("on", b.dataset.tab === S.tab); });
    body.innerHTML = "";
    if (S.tab === "expr") renderExpr(); else if (S.tab === "graph") renderGraph(); else renderTable();
  }
  function field(label, key, ph, obj, extraCls) {
    var w = el("label", "gr-field " + (extraCls || "")); w.innerHTML = '<span>' + label + '</span>';
    var i = el("input"); i.value = (obj || S)[key] || ""; i.placeholder = ph || ""; i.autocomplete = "off"; i.spellcheck = false;
    i.addEventListener("input", function () { (obj || S)[key] = i.value; cursor = null; results = null; save(); check(); });
    w.appendChild(i); return w;
  }
  var errBox;
  function check() { var M = build(); errBox.textContent = M.err.join("  •  "); errBox.style.display = M.err.length ? "block" : "none"; }
  function renderExpr() {
    if (S.mode === "fct") {
      var f1 = field('<i class="sw" style="background:' + COLORS.f + '"></i>f(x) =', "f", "ex. −0,5x² + 3x  ou  -0,5x^2+3x");
      var f2 = field('<i class="sw" style="background:' + COLORS.g + '"></i>g(x) =', "g", "facultatif, ex. 4");
      body.appendChild(f1); body.appendChild(f2);
      var row = el("div", "gr-row");
      row.appendChild(el("span", "gr-lab", "Intervalle : x de"));
      row.appendChild(field("", "xmin", "−∞", null, "sm")); row.appendChild(el("span", "gr-lab", "à")); row.appendChild(field("", "xmax", "+∞", null, "sm"));
      body.appendChild(row);
      var r2 = el("div", "gr-row"); r2.appendChild(el("span", "gr-lab", "Pas (tableau) :")); r2.appendChild(field("", "pas", "1", null, "sm")); body.appendChild(r2);
      body.appendChild(el("p", "gr-help", "Intervalle : écris les valeurs de l'énoncé. S'il n'y en a pas, laisse vide (ou écris −∞ / +∞). Le pas est facultatif. Puissances : x^2 ou x², racine : √(x), multiplication : 3x ou 3*x."));
    } else {
      ["U", "V"].forEach(function (nm) {
        var d = S[nm], box = el("div", "gr-suite");
        var sel = el("div", "gr-row"); sel.innerHTML = '<span class="gr-lab"><i class="sw" style="background:' + COLORS[nm] + '"></i>(' + nm + '<sub>n</sub>)</span>';
        ["exp", "rec"].forEach(function (tp) { var b = el("button", "gr-chip" + (d.t === tp ? " on" : ""), tp === "exp" ? "Explicite" : "Récurrente"); b.type = "button"; b.onclick = function () { d.t = tp; save(); render(); }; sel.appendChild(b); });
        box.appendChild(sel);
        if (d.t === "exp") box.appendChild(field(nm + "<sub>n</sub> =", "e", nm === "U" ? "ex. 5 + (n − 1)×2" : "ex. 3×1,5^(n − 1)", d));
        else { box.appendChild(field(nm + "<sub>1</sub> =", "u1", "premier terme (n = 1)", d, "sm")); box.appendChild(field(nm + "<sub>n+1</sub> =", "r", nm === "U" ? "ex. " + nm + "n + 2" : "ex. 1,5×" + nm + "n", d)); }
        body.appendChild(box);
      });
      var row = el("div", "gr-row"); row.appendChild(el("span", "gr-lab", "n de 1 à")); row.appendChild(field("", "nmax", "10", null, "sm")); body.appendChild(row);
      body.appendChild(el("p", "gr-help", "Le premier terme est toujours U₁ (n = 1). En récurrente, écris Un+1 en fonction de Un (ex. Un + 2 ou 1,05Un)."));
    }
    errBox = el("div", "gr-err"); body.appendChild(errBox); check();
    var go = el("button", "gr-go", "Voir le graphique →"); go.type = "button"; go.onclick = function () { S.tab = "graph"; save(); render(); }; body.appendChild(go);
  }

  /* ----- graphique ----- */
  var cv, ctx, view, Mg;
  function renderGraph() {
    Mg = build();
    if (Mg.err.length || !Mg.curves.length) { body.appendChild(el("p", "gr-help", Mg.curves.length ? "Corrige d'abord : " + Mg.err.join(" • ") : "Écris d'abord une fonction (ou une suite) dans l'onglet Expressions.")); return; }
    var wrap = el("div", "gr-cv-wrap"); cv = el("canvas", "gr-cv"); wrap.appendChild(cv); body.appendChild(wrap);
    var leg = el("div", "gr-leg", "<span>Légende :</span>");
    Mg.curves.forEach(function (c) { leg.insertAdjacentHTML("beforeend", '<span><i style="background:' + c.color + '"></i>' + (S.mode === "fct" ? c.label : "(" + c.name + "<sub>n</sub>)") + "</span>"); });
    wrap.appendChild(leg);
    var info = el("div", "gr-info"); body.appendChild(info);
    var ctl = el("div", "gr-ctl");
    var pad = makePad(function (d) { move(d); });
    ctl.appendChild(pad);
    var calc = el("div", "gr-calc");
    if (S.mode === "fct") {
      calc.innerHTML = '<span class="gr-lab">Calculer :</span><button type="button" data-c="zero">Racines (Zéros)</button>' +
        (Mg.curves.length > 1 ? '<button type="button" data-c="inter">Intersection (f(x) = g(x))</button>' : "") +
        '<button type="button" data-c="image">Image</button><button type="button" data-c="ante">Antécédent</button>';
    }
    calc.insertAdjacentHTML("beforeend", '<span class="gr-zoom"><button type="button" data-z="in" aria-label="Zoom avant">＋</button><button type="button" data-z="out" aria-label="Zoom arrière">－</button><button type="button" data-z="reset">Recentrer</button></span>');
    ctl.appendChild(calc); body.appendChild(ctl);
    var ask = el("div", "gr-ask"); body.appendChild(ask);
    var res = el("div", "gr-res"); body.appendChild(res);
    calc.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      if (b.dataset.z) { if (b.dataset.z === "reset") { zoom = 1; center = null; } else { zoom *= b.dataset.z === "in" ? 0.5 : 2; center = cursor ? cursor.x : null; } draw(); return; }
      var c = curve();
      if (b.dataset.c === "zero") { showResults(findZeros(c.at), "Racines (Zéros) de " + c.label, c); ask.innerHTML = ""; }
      else if (b.dataset.c === "inter") { var f = Mg.curves[0], g = Mg.curves[1]; showResults(findZeros(function (x) { return f.at(x) - g.at(x); }), "Intersection de f et g (f(x) = g(x))", f); ask.innerHTML = ""; }
      else askValue(b.dataset.c, c);
    });
    function askValue(kind, c) {
      ask.innerHTML = '<label>' + (kind === "image" ? "Image de x =" : "Antécédent(s) de y =") + ' <input autocomplete="off" inputmode="decimal"></label><button type="button">OK</button><span class="gr-lab">(courbe ' + c.label + ')</span>';
      var inp = ask.querySelector("input"), ok = ask.querySelector("button"); inp.focus();
      function run() {
        var v = num(inp.value); if (v === null || !isFinite(v)) { inp.focus(); return; }
        if (kind === "image") {
          var y = c.at(v); results = { list: [{ x: v, y: y, c: c }], title: "Image de " + fmt(v) + " par " + c.name };
          res.innerHTML = '<strong>' + c.name + "(" + fmt(v) + ") = " + fmt(y) + "</strong>" + (isInDom(v) ? "" : " <em>(hors de l'intervalle)</em>");
          cursor = { c: c, x: v }; draw();
        } else showResults(findZeros(function (x) { return c.at(x) - v; }), "Antécédent(s) de " + fmt(v) + " par " + c.name, c, v);
      }
      ok.onclick = run; inp.onkeydown = function (e) { if (e.key === "Enter") run(); };
    }
    function showResults(xs, title, c, yv) {
      var cc = c;
      results = { title: title, list: xs.map(function (x) { return { x: x, y: yv != null ? yv : cc.at(x), c: cc }; }) };
      if (!xs.length) res.innerHTML = "<strong>" + title + " :</strong> aucune sur " + domLabel() + ".";
      else {
        res.innerHTML = "<strong>" + title + " :</strong> ";
        results.list.forEach(function (p, i) { var b = el("button", "gr-chip", "x = " + fmt(p.x, 6) + (title.indexOf("Intersection") === 0 ? " ; y = " + fmt(p.y, 6) : "")); b.type = "button"; b.onclick = function () { cursor = { c: cc, x: p.x, res: i }; draw(); }; res.appendChild(b); });
        cursor = { c: cc, x: results.list[0].x, res: 0 };
      }
      draw();
    }
    function domLabel() { return S.mode === "fct" ? "[" + (isFinite(Mg.a) ? fmt(Mg.a) : "−∞") + " ; " + (isFinite(Mg.b) ? fmt(Mg.b) : "+∞") + "]" : ""; }
    function isInDom(x) { return x >= Mg.a - 1e-12 && x <= Mg.b + 1e-12; }
    function curve() { return cursor ? cursor.c : Mg.curves[0]; }
    function findZeros(h) {
      // sur l'intervalle (ou la fenêtre si infini)
      var a = isFinite(Mg.a) ? Mg.a : view.x0, b = isFinite(Mg.b) ? Mg.b : view.x1, N = 4000, out = [], dx = (b - a) / N, prev = h(a), px = a;
      var scale = 0; for (var k = 0; k <= 200; k++) { var vv = Math.abs(h(a + (b - a) * k / 200)); if (isFinite(vv) && vv > scale) scale = vv; }
      var tol = 1e-9 * (1 + scale);
      function push(x) { if (!out.some(function (o) { return Math.abs(o - x) < dx * 1.5; })) out.push(Math.abs(x) < 1e-12 ? 0 : x); }
      if (isFinite(prev) && Math.abs(prev) <= tol) push(a);
      for (var i = 1; i <= N; i++) {
        var x = a + i * dx, v = h(x);
        if (isFinite(v) && isFinite(prev)) {
          if (Math.abs(v) <= tol) push(x);
          else if ((prev < 0) !== (v < 0) && Math.abs(prev) > tol) {
            var lo = px, hi = x, flo = prev;
            for (var it = 0; it < 80; it++) { var mid = (lo + hi) / 2, fm = h(mid); if (!isFinite(fm)) break; if ((fm < 0) === (flo < 0)) { lo = mid; flo = fm; } else hi = mid; }
            var r = (lo + hi) / 2; if (Math.abs(h(r)) < 1e-6 * (1 + scale)) push(r);
          }
        }
        prev = v; px = x;
      }
      // racines doubles (la courbe touche l'axe sans le traverser)
      for (var j = 1; j < N; j++) {
        var x0 = a + (j - 1) * dx, x1 = a + j * dx, x2 = a + (j + 1) * dx, v0 = Math.abs(h(x0)), v1 = Math.abs(h(x1)), v2 = Math.abs(h(x2));
        if (v1 < v0 && v1 < v2 && v1 < 1e-3 * (1 + scale)) {
          var l = x0, rr = x2;
          for (var g = 0; g < 100; g++) { var m1 = l + (rr - l) / 3, m2 = rr - (rr - l) / 3; if (Math.abs(h(m1)) < Math.abs(h(m2))) rr = m2; else l = m1; }
          var xm = (l + rr) / 2; if (Math.abs(h(xm)) < 1e-7 * (1 + scale)) push(Math.round(xm * 1e6) / 1e6);
        }
      }
      return out.sort(function (p, q) { return p - q; }).map(function (x) { return Math.abs(x - Math.round(x * 1e6) / 1e6) < 1e-9 ? Math.round(x * 1e6) / 1e6 : x; });
    }
    function move(d) {
      if (!Mg.curves.length) return;
      var c = curve();
      if (d === "up" || d === "down") { var i = Mg.curves.indexOf(c), n = Mg.curves[(i + (d === "up" ? -1 : 1) + Mg.curves.length) % Mg.curves.length]; cursor = { c: n, x: cursor ? cursor.x : (view.x0 + view.x1) / 2 }; draw(); return; }
      if (!cursor) cursor = { c: c, x: S.mode === "suite" ? 1 : (view.x0 + view.x1) / 2 };
      if (cursor.res != null && results && results.list.length > 1) { var k = cursor.res + (d === "right" ? 1 : -1); if (k >= 0 && k < results.list.length) { cursor = { c: c, x: results.list[k].x, res: k }; draw(); return; } }
      var step = S.mode === "suite" ? 1 : niceStep(view.x1 - view.x0, 100);
      var nx = S.mode === "suite" ? Math.round(cursor.x) + (d === "right" ? 1 : -1) : Math.round((cursor.x + (d === "right" ? step : -step)) / step) * step;
      if (S.mode === "suite") nx = Math.max(1, Math.min(Mg.N, nx));
      cursor = { c: c, x: nx }; draw();
    }
    window.addEventListener("resize", function () { if (P.classList.contains("open") && S.tab === "graph") draw(); });
    cv.addEventListener("click", function (e) {
      var r = cv.getBoundingClientRect(), x = view.x0 + (e.clientX - r.left) / r.width * (view.x1 - view.x0);
      if (S.mode === "suite") x = Math.max(1, Math.min(Mg.N, Math.round(x)));
      // courbe la plus proche
      var py = e.clientY - r.top, best = curve(), bd = Infinity;
      Mg.curves.forEach(function (c) { var yy = c.at(x), d = Math.abs(Y(yy) - py); if (d < bd) { bd = d; best = c; } });
      cursor = { c: best, x: x }; draw();
    });
    P.onkeydown = function (e) { if (S.tab !== "graph" || /INPUT/.test(e.target.tagName)) return; var m = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" }[e.key]; if (m) { e.preventDefault(); move(m); } };
    function Y(v) { return view.H - (v - view.y0) / (view.y1 - view.y0) * view.H; }
    function draw() {
      var r = cv.parentNode.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2), W = Math.max(280, r.width), H = Math.round(Math.min(W * 0.62, window.innerHeight * 0.45));
      cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
      ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var x0 = Mg.wa, x1 = Mg.wb;
      if (zoom !== 1 || center !== null) { var c0 = center !== null ? center : (x0 + x1) / 2, half = (x1 - x0) / 2 * zoom; x0 = c0 - half; x1 = c0 + half; }
      // échelle verticale automatique
      var ys = [];
      Mg.curves.forEach(function (c) {
        if (S.mode === "suite") for (var n = 1; n <= Mg.N; n++) ys.push(c.at(n));
        else for (var i = 0; i <= 400; i++) { var x = x0 + (x1 - x0) * i / 400; if (x >= Mg.a && x <= Mg.b) ys.push(c.at(x)); }
      });
      ys = ys.filter(isFinite).sort(function (a, b) { return a - b; });
      var y0 = ys.length ? ys[Math.floor(ys.length * 0.02)] : -5, y1 = ys.length ? ys[Math.ceil(ys.length * 0.98) - 1] : 5;
      if (y1 - y0 < 1e-9) { y0 -= 1; y1 += 1; }
      if (y0 > 0 && y0 < (y1 - y0) * 0.6) y0 = 0; if (y1 < 0 && -y1 < (y1 - y0) * 0.6) y1 = 0;
      var pad = (y1 - y0) * 0.1; y0 -= pad; y1 += pad;
      view = { x0: x0, x1: x1, y0: y0, y1: y1, W: W, H: H };
      function X(v) { return (v - x0) / (x1 - x0) * W; }
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
      // quadrillage et graduations
      var sx = S.mode === "suite" ? Math.max(1, niceStep(x1 - x0, 10)) : niceStep(x1 - x0, 10), sy = niceStep(y1 - y0, 7);
      ctx.lineWidth = 1; ctx.strokeStyle = "#ECEFF3"; ctx.fillStyle = "#6B7380"; ctx.font = "11px Inter, system-ui, sans-serif";
      var ax = Math.min(Math.max(Y(0), 0), H), ay = Math.min(Math.max(X(0), 0), W);
      for (var gx = Math.ceil(x0 / sx) * sx; gx <= x1; gx += sx) { var px = Math.round(X(gx)) + 0.5; ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, H); ctx.stroke(); if (Math.abs(gx) > sx / 2) ctx.fillText(fmt(gx, 4), px + 2, Math.min(H - 3, Math.max(12, ax + 12))); }
      for (var gy = Math.ceil(y0 / sy) * sy; gy <= y1; gy += sy) { var py = Math.round(Y(gy)) + 0.5; ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(W, py); ctx.stroke(); if (Math.abs(gy) > sy / 2) ctx.fillText(fmt(gy, 4), Math.min(W - 34, Math.max(2, ay + 3)), py - 2); }
      ctx.strokeStyle = "#1D2330"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(0, Math.round(ax) + 0.5); ctx.lineTo(W, Math.round(ax) + 0.5); ctx.moveTo(Math.round(ay) + 0.5, 0); ctx.lineTo(Math.round(ay) + 0.5, H); ctx.stroke();
      // zone hors intervalle grisée
      if (S.mode === "fct") { ctx.fillStyle = "rgba(29,35,48,.06)"; if (isFinite(Mg.a) && X(Mg.a) > 0) ctx.fillRect(0, 0, X(Mg.a), H); if (isFinite(Mg.b) && X(Mg.b) < W) ctx.fillRect(X(Mg.b), 0, W - X(Mg.b), H); }
      // courbes
      Mg.curves.forEach(function (c) {
        ctx.strokeStyle = c.color; ctx.fillStyle = c.color; ctx.lineWidth = 2.2;
        if (S.mode === "suite") { for (var n = 1; n <= Mg.N; n++) { var v = c.at(n); if (isFinite(v)) { ctx.beginPath(); ctx.arc(X(n), Y(v), 3.2, 0, 7); ctx.fill(); } } return; }
        ctx.beginPath(); var pen = false, lastY = null;
        for (var i = 0; i <= W * 2; i++) {
          var x = x0 + (x1 - x0) * i / (W * 2); if (x < Mg.a || x > Mg.b) { pen = false; continue; }
          var v = c.at(x), yy = Y(v);
          if (!isFinite(v) || Math.abs(yy) > H * 20 || (lastY !== null && Math.abs(yy - lastY) > H * 3)) { pen = false; lastY = null; continue; }
          if (pen) ctx.lineTo(X(x), yy); else { ctx.moveTo(X(x), yy); pen = true; } lastY = yy;
        }
        ctx.stroke();
      });
      // résultats
      if (results) results.list.forEach(function (p) { if (isFinite(p.y)) { ctx.fillStyle = "#1D2330"; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), 4.5, 0, 7); ctx.fill(); } });
      // curseur (comme sur une calculatrice : croix + valeurs)
      if (cursor) {
        var cy = cursor.c.at(cursor.x), cx = X(cursor.x);
        ctx.strokeStyle = "rgba(29,35,48,.45)"; ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, H); if (isFinite(cy)) { ctx.moveTo(0, Y(cy)); ctx.lineTo(W, Y(cy)); } ctx.stroke(); ctx.setLineDash([]);
        if (isFinite(cy)) { ctx.fillStyle = "#fff"; ctx.strokeStyle = cursor.c.color; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(cx, Y(cy), 6, 0, 7); ctx.fill(); ctx.stroke(); }
        info.innerHTML = S.mode === "suite"
          ? 'n = <b>' + fmt(cursor.x) + '</b><span class="gr-sep"></span>' + cursor.c.name + '<sub>' + fmt(cursor.x) + '</sub> = <b>' + fmt(cy) + "</b>"
          : 'x = <b>' + fmt(cursor.x, 6) + '</b><span class="gr-sep"></span>' + cursor.c.name + '(' + fmt(cursor.x, 6) + ') = <b>' + fmt(cy, 6) + "</b>";
      } else info.innerHTML = '<span class="gr-lab">Touche la courbe ou utilise les flèches pour lire des valeurs. ▲▼ : changer de courbe.</span>';
    }
    draw();
  }

  /* ----- tableau de valeurs ----- */
  function renderTable() {
    var M = build();
    if (!M.curves.length) { body.appendChild(el("p", "gr-help", M.err.length ? "Corrige d'abord : " + M.err.join(" • ") : "Écris d'abord une fonction (ou une suite) dans l'onglet Expressions.")); return; }
    var t = el("table", "gr-table"), h = "<tr><th>" + (S.mode === "fct" ? "x" : "n") + "</th>";
    M.curves.forEach(function (c) { h += '<th style="color:' + c.color + '">' + (S.mode === "fct" ? c.label : c.name + "<sub>n</sub>") + "</th>"; });
    t.innerHTML = h + "</tr>";
    var xs = [];
    if (S.mode === "suite") for (var n = 1; n <= M.N; n++) xs.push(n);
    else {
      var st = M.pas || 1, start = isFinite(M.a) ? M.a : 0, end = isFinite(M.b) ? M.b : start + 20 * st;
      for (var i = 0; i <= 200; i++) { var x = Math.round((start + i * st) * 1e9) / 1e9; if (x > end + 1e-9) break; xs.push(x); }
    }
    xs.forEach(function (x) { var tr = "<tr><td>" + fmt(x) + "</td>"; M.curves.forEach(function (c) { tr += "<td>" + fmt(c.at(x)) + "</td>"; }); t.insertAdjacentHTML("beforeend", tr + "</tr>"); });
    var w = el("div", "gr-table-wrap"); w.appendChild(t); body.appendChild(w);
    if (S.mode === "fct") body.appendChild(el("p", "gr-help", "Départ : " + (isFinite(M.a) ? fmt(M.a) : "0") + " ; pas : " + fmt(M.pas || 1) + ". Change l'intervalle ou le pas dans l'onglet Expressions."));
  }

  /* ----- croix directionnelle ronde ----- */
  function makePad(cb) {
    var d = el("div", "dpad");
    d.innerHTML = '<button type="button" data-d="up" aria-label="Haut"><svg viewBox="0 0 10 10"><path d="M2 7l3-4 3 4z"/></svg></button><button type="button" data-d="left" aria-label="Gauche"><svg viewBox="0 0 10 10"><path d="M7 2l-4 3 4 3z"/></svg></button><button type="button" data-d="right" aria-label="Droite"><svg viewBox="0 0 10 10"><path d="M3 2l4 3-4 3z"/></svg></button><button type="button" data-d="down" aria-label="Bas"><svg viewBox="0 0 10 10"><path d="M2 3l3 4 3-4z"/></svg></button><span class="dpad-c"></span>';
    d.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) cb(b.dataset.d); });
    return d;
  }
  window.__makePad = makePad;
})();
