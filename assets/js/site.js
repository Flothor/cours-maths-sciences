/* Site des cours — moteur commun (zones de réponse, sauvegarde, calculatrice, PDF, dépôt)
   Aucune donnée ne quitte l'appareil : tout est enregistré dans le navigateur de l'élève. */
(function () {
  "use strict";
  var body = document.body;
  var PAGE = body.getAttribute("data-page") || location.pathname;
  var KEY = "msc:v1:" + PAGE + ":";
  var ROOT = body.getAttribute("data-root") || "./";

  function store(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  /* ================= Zones de réponse ================= */
  var ZW = "​";
  var ALLOWED = { SUB: 1, SUP: 1, BR: 1 };
  var SPAN_CLASSES = { fr: 1, n: 1, d: 1, sq: 1, rs: 1, rad: 1 };

  // Nettoie le contenu sauvegardé : seules nos propres balises sont conservées.
  function sanitize(html) {
    var tpl = document.createElement("template");
    tpl.innerHTML = html;
    function clean(node, out) {
      for (var c = node.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) { out.appendChild(document.createTextNode(c.nodeValue)); continue; }
        if (c.nodeType !== 1) continue;
        var tag = c.tagName, keep = null;
        if (ALLOWED[tag]) keep = document.createElement(tag.toLowerCase());
        else if (tag === "SPAN" && SPAN_CLASSES[c.className]) {
          keep = document.createElement("span"); keep.className = c.className;
          if (c.className === "fr" || c.className === "sq") keep.setAttribute("contenteditable", "false");
          if (c.className === "n" || c.className === "d" || c.className === "rad") keep.setAttribute("contenteditable", "true");
          if (c.className === "rs") { keep.textContent = "√"; out.appendChild(keep); continue; }
        } else if (tag === "DIV" || tag === "P") { out.appendChild(document.createElement("br")); clean(c, out); continue; }
        if (keep) { clean(c, keep); out.appendChild(keep); } else clean(c, out);
      }
      return out;
    }
    var frag = clean(tpl.content, document.createDocumentFragment());
    var wrap = document.createElement("div"); wrap.appendChild(frag);
    return wrap.innerHTML;
  }

  var saveTimer = null, saveState = null;
  function markSaved(txt) { if (saveState) saveState.textContent = txt; }

  function setupAnswer(box) {
    var id = box.getAttribute("data-id");
    var lines = box.getAttribute("data-lines") || "2";
    var bar = el("div", "ans-bar");
    bar.setAttribute("role", "toolbar");
    bar.setAttribute("aria-label", "Outils d'écriture");
    var tools = [
      ["frac", '<span class="fr-ico"><span>a</span><i></i><span>b</span></span>', "Fraction"],
      ["sub", "x<sub>1</sub>", "Indice"],
      ["sup", "x<sup>2</sup>", "Exposant"],
      ["sqrt", "√", "Racine carrée"]
    ];
    tools.forEach(function (t) {
      var b = el("button", null, t[1]);
      b.type = "button"; b.setAttribute("data-tool", t[0]);
      b.setAttribute("aria-label", t[2]); b.title = t[2];
      bar.appendChild(b);
    });
    var ed = el("div", "ed");
    ed.setAttribute("contenteditable", "true");
    ed.setAttribute("role", "textbox");
    ed.setAttribute("aria-multiline", "true");
    ed.setAttribute("aria-label", box.getAttribute("data-label") || "Ta réponse");
    ed.setAttribute("data-ph", "Écris ta réponse ici");
    ed.setAttribute("spellcheck", "false");
    ed.style.setProperty("--lines", lines);
    var saved = load(KEY + id);
    if (saved) ed.innerHTML = sanitize(saved);
    box.appendChild(ed); box.appendChild(bar);

    var lastRange = null;
    function inEd(node) { return node && (node === ed || ed.contains(node)); }
    document.addEventListener("selectionchange", function () {
      var s = window.getSelection();
      if (s.rangeCount && inEd(s.anchorNode)) lastRange = s.getRangeAt(0).cloneRange();
    });

    function placeCaret(node, offset) {
      var r = document.createRange(); r.setStart(node, offset); r.collapse(true);
      var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); lastRange = r.cloneRange();
    }
    function caretAfter(node) {
      var t = node.nextSibling;
      if (!t || t.nodeType !== 3) { t = document.createTextNode(ZW); node.parentNode.insertBefore(t, node.nextSibling); }
      else if (t.nodeValue.charAt(0) !== ZW) t.nodeValue = ZW + t.nodeValue;
      placeCaret(t, 1);
    }
    function getRange() {
      var s = window.getSelection();
      if (s.rangeCount && inEd(s.anchorNode)) return s.getRangeAt(0);
      if (lastRange && inEd(lastRange.startContainer)) return lastRange;
      var r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); return r;
    }
    function closest(node, sel) {
      while (node && node !== ed) { if (node.nodeType === 1 && node.matches(sel)) return node; node = node.parentNode; }
      return null;
    }

    function insertTool(kind) {
      var r = getRange();
      var here = r.startContainer;
      // Bouton indice/exposant pressé alors qu'on est déjà dedans : on en sort.
      if (kind === "sub" || kind === "sup") {
        var inside = closest(here, kind);
        if (inside) { caretAfter(inside); changed(); return; }
      }
      var picked = r.collapsed ? "" : r.toString();
      if (!r.collapsed) r.deleteContents();
      var node, focusIn;
      if (kind === "frac") {
        node = el("span", "fr"); node.setAttribute("contenteditable", "false");
        var n = el("span", "n"), d = el("span", "d");
        n.setAttribute("contenteditable", "true"); d.setAttribute("contenteditable", "true");
        n.textContent = picked; node.appendChild(n); node.appendChild(d);
        focusIn = picked ? d : n;
      } else if (kind === "sqrt") {
        node = el("span", "sq"); node.setAttribute("contenteditable", "false");
        var rs = el("span", "rs", "√"), rad = el("span", "rad");
        rad.setAttribute("contenteditable", "true"); rad.textContent = picked;
        node.appendChild(rs); node.appendChild(rad); focusIn = rad;
      } else {
        node = document.createElement(kind);
        node.textContent = picked || ZW; focusIn = node;
      }
      r.insertNode(node);
      // un espace invisible après le bloc pour pouvoir continuer à écrire derrière
      var after = document.createTextNode(ZW);
      node.parentNode.insertBefore(after, node.nextSibling);
      if (focusIn.nodeType === 1 && focusIn.getAttribute("contenteditable") === "true") focusIn.focus();
      var t = focusIn.firstChild;
      if (!t) { t = document.createTextNode(""); focusIn.appendChild(t); }
      placeCaret(t, t.nodeValue.length);
      changed();
    }

    bar.addEventListener("pointerdown", function (e) { if (e.target.closest("button")) e.preventDefault(); });
    bar.addEventListener("mousedown", function (e) { if (e.target.closest("button")) e.preventDefault(); });
    bar.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      insertTool(b.getAttribute("data-tool"));
    });

    ed.addEventListener("keydown", function (e) {
      var s = window.getSelection(); if (!s.rangeCount) return;
      var node = s.anchorNode;
      var slot = closest(node, ".n,.d,.rad");
      var subsup = closest(node, "sub,sup");
      var atEnd = function (container) {
        var r = s.getRangeAt(0); var tail = document.createRange();
        tail.selectNodeContents(container); tail.setStart(r.endContainer, r.endOffset);
        return tail.toString().replace(/​/g, "") === "";
      };
      if (slot && (e.key === "Enter" || e.key === "Tab" || (e.key === "ArrowRight" && atEnd(slot)) || (e.key === "ArrowDown" && slot.className === "n"))) {
        e.preventDefault();
        var holder = slot.parentNode;
        if (slot.className === "n" && e.key !== "ArrowRight") { var d = holder.querySelector(".d"); d.focus(); var t = d.firstChild || d.appendChild(document.createTextNode("")); placeCaret(t, t.nodeValue.length); }
        else { ed.focus(); caretAfter(holder); }
        return;
      }
      if (slot && e.key === "Backspace") {
        var holder2 = slot.parentNode;
        if (holder2.textContent.replace(/[​√]/g, "") === "") { e.preventDefault(); var prev = holder2.previousSibling; ed.focus(); holder2.remove(); if (prev && prev.nodeType === 3) placeCaret(prev, prev.nodeValue.length); else placeCaret(ed, 0); changed(); }
        return;
      }
      if (subsup && (e.key === "Enter" || (e.key === "ArrowRight" && atEnd(subsup)))) { e.preventDefault(); caretAfter(subsup); return; }
    });
    ed.addEventListener("input", changed);
    function changed() {
      markSaved("Enregistrement…");
      clearTimeout(saveTimer);
      saveTimer = setTimeout(function () { saveAll(); markSaved("✓ Enregistré sur cet appareil"); }, 500);
    }
    box._save = function () {
      var html = ed.innerHTML;
      var txt = ed.textContent.replace(/​/g, "").trim();
      store(KEY + id, txt ? html : null);
    };
    box._clear = function () { ed.innerHTML = ""; store(KEY + id, null); };
  }

  var answers = Array.prototype.slice.call(document.querySelectorAll(".ans[data-id]"));
  function saveAll() { answers.forEach(function (a) { a._save && a._save(); }); }
  answers.forEach(setupAnswer);
  window.addEventListener("pagehide", saveAll);
  saveState = document.querySelector(".save-state");

  var clearBtn = document.querySelector("[data-action=clear]");
  if (clearBtn) clearBtn.addEventListener("click", function () {
    if (window.confirm("Effacer toutes tes réponses de cette page ?")) { answers.forEach(function (a) { a._clear(); }); markSaved("Réponses effacées"); }
  });

  /* ================= Calculatrice ================= */
  var fab = document.querySelector(".fab"), calc = document.querySelector(".calc");
  if (fab && calc) setupCalc();

  function setupCalc() {
    var exprEl = calc.querySelector(".calc-expr"), resEl = calc.querySelector(".calc-res");
    var root, cs, ci, ans = null, justEvaluated = false;
    /* curseur : cs = case (slot) courante, ci = position dans cs.items */
    function reset() { root = { items: [], owner: null }; cs = root; ci = 0; resEl.innerHTML = ""; }
    reset();
    function slotsOf(it) { return it.t === "frac" ? [it.n, it.d] : it.t === "sqrt" ? [it.a] : it.t === "p10" ? [it.e] : []; }
    function mk(t) { var it = { t: t }; slotsOf0(it); return it; }
    function slotsOf0(it) {
      if (it.t === "frac") { it.n = { items: [], owner: it }; it.d = { items: [], owner: it }; }
      else if (it.t === "sqrt") it.a = { items: [], owner: it };
      else if (it.t === "p10") it.e = { items: [], owner: it };
    }
    function parentOf(it) { var found = null; (function walk(sl) { sl.items.forEach(function (x) { if (x === it) found = sl; slotsOf(x).forEach(walk); }); })(root); return found; }
    function goBefore(it) { var p = parentOf(it); cs = p; ci = p.items.indexOf(it); }
    function goAfter(it) { var p = parentOf(it); cs = p; ci = p.items.indexOf(it) + 1; }
    function isEmpty(it) { return slotsOf(it).every(function (sl) { return !sl.items.length; }); }

    fab.addEventListener("click", function () {
      var open = calc.classList.toggle("open");
      fab.setAttribute("aria-expanded", open ? "true" : "false");
    });
    calc.querySelector("[data-close]").addEventListener("click", function () { calc.classList.remove("open"); fab.setAttribute("aria-expanded", "false"); fab.focus(); });

    var OPS = { "+": 1, "−": 1, "×": 1, "÷": 1 }, NAV = { left: 1, right: 1, up: 1, down: 1, del: 1 };
    calc.querySelector(".calc-keys").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      press(b.getAttribute("data-k"));
    });
    calc.addEventListener("keydown", function (e) {
      var map = { "*": "×", "/": "÷", "-": "−", ".": ",", "Enter": "=", "Backspace": "del", "Escape": "ac",
        "ArrowLeft": "left", "ArrowRight": "right", "ArrowUp": "up", "ArrowDown": "down" };
      var k = map[e.key] || e.key;
      if (/^[0-9+×÷−,()=]$/.test(k) || k === "del" || k === "ac" || NAV[k]) { e.preventDefault(); press(k); }
    });

    function insert(it) { cs.items.splice(ci, 0, it); ci++; }
    function moveLeft() {
      if (ci > 0) {
        var it = cs.items[ci - 1], sl = slotsOf(it);
        if (sl.length) { cs = sl[sl.length - 1]; ci = cs.items.length; } else ci--;
      } else if (cs.owner) {
        var o = cs.owner, sls = slotsOf(o), k = sls.indexOf(cs);
        if (k > 0) { cs = sls[k - 1]; ci = cs.items.length; } else goBefore(o);
      }
    }
    function moveRight() {
      if (ci < cs.items.length) {
        var it = cs.items[ci], sl = slotsOf(it);
        if (sl.length) { cs = sl[0]; ci = 0; } else ci++;
      } else if (cs.owner) {
        var o = cs.owner, sls = slotsOf(o), k = sls.indexOf(cs);
        if (k < sls.length - 1) { cs = sls[k + 1]; ci = 0; } else goAfter(o);
      }
    }
    function moveVert(up) {
      /* 1) dans une fraction : passer du dénominateur au numérateur (ou l'inverse) */
      var sl = cs;
      while (sl && sl.owner) {
        var o = sl.owner;
        if (o.t === "frac" && sl === (up ? o.d : o.n)) { var to = up ? o.n : o.d; cs = to; ci = Math.min(ci, to.items.length); return; }
        sl = parentOf(o);
      }
      /* 2) juste à côté d'une fraction : y entrer */
      var prev = cs.items[ci - 1], next = cs.items[ci];
      var f = prev && prev.t === "frac" ? prev : next && next.t === "frac" ? next : null;
      if (f) { cs = up ? f.n : f.d; ci = f === prev ? cs.items.length : 0; }
    }
    function backspace() {
      if (ci > 0) {
        var it = cs.items[ci - 1];
        if (slotsOf(it).length && !isEmpty(it)) { moveLeft(); return; } /* entre dans la case au lieu de tout effacer */
        cs.items.splice(ci - 1, 1); ci--;
      } else if (cs.owner) {
        var o = cs.owner, sls = slotsOf(o), k = sls.indexOf(cs);
        if (isEmpty(o)) { var p = parentOf(o), idx = p.items.indexOf(o); p.items.splice(idx, 1); cs = p; ci = idx; }
        else if (k > 0) { cs = sls[k - 1]; ci = cs.items.length; }
        else goBefore(o);
      }
    }

    function press(k) {
      if (justEvaluated) {
        justEvaluated = false;
        if (OPS[k] || k === "sq" || k === "p10") { reset(); if (ans) insert({ t: "ans" }); }
        else if (!NAV[k] && k !== "=") reset();
      }
      switch (k) {
        case "ac": reset(); break;
        case "del": backspace(); break;
        case "left": moveLeft(); break;
        case "right": moveRight(); break;
        case "up": moveVert(true); break;
        case "down": moveVert(false); break;
        case "frac": var f = mk("frac"); insert(f); cs = f.n; ci = 0; break;
        case "sqrt": var r = mk("sqrt"); insert(r); cs = r.a; ci = 0; break;
        case "p10": var p = mk("p10"); insert(p); cs = p.e; ci = 0; break;
        case "sq": insert({ t: "sq" }); break;
        case "ans": insert({ t: "ans" }); break;
        case "=": evaluate(); break;
        default: insert({ t: "ch", v: k });
      }
      render();
    }

    function render() {
      var C = '<span class="cur"></span>';
      function r(slot) {
        var h = "";
        slot.items.forEach(function (it, i) {
          if (slot === cs && i === ci) h += C;
          if (it.t === "ch") h += it.v === "×" || it.v === "÷" || it.v === "+" || it.v === "−" ? " " + it.v + " " : it.v;
          else if (it.t === "ans") h += "Rép";
          else if (it.t === "sq") h += "<sup>2</sup>";
          else if (it.t === "frac") h += '<span class="fr"><span class="n">' + r(it.n) + '</span><span class="d">' + r(it.d) + "</span></span>";
          else if (it.t === "sqrt") h += '<span class="sq"><span class="rs">√</span><span class="rad">' + r(it.a) + "</span></span>";
          else if (it.t === "p10") h += " × 10<sup>" + r(it.e) + "</sup>";
        });
        if (slot === cs && ci === slot.items.length) h += C;
        if (!slot.items.length && slot !== cs && slot !== root) h += "&#9633;";
        return h;
      }
      exprEl.innerHTML = r(root);
      var c = exprEl.querySelector(".cur");
      if (c) { var L = c.offsetLeft, W = exprEl.clientWidth; if (L < exprEl.scrollLeft + 10 || L > exprEl.scrollLeft + W - 10) exprEl.scrollLeft = Math.max(0, L - W / 2); }
    }
    render();

    function serialize(slot) {
      var s = "";
      slot.items.forEach(function (it) {
        if (it.t === "ch") s += ({ "×": "*", "÷": "/", "−": "-", ",": "." })[it.v] || it.v;
        else if (it.t === "ans") s += "A";
        else if (it.t === "sq") s += "^2";
        else if (it.t === "frac") s += "((" + serialize(it.n) + ")/(" + serialize(it.d) + "))";
        else if (it.t === "sqrt") s += "r(" + serialize(it.a) + ")";
        else if (it.t === "p10") s += "*10^(" + serialize(it.e) + ")";
      });
      return s;
    }

    /* --- arithmétique exacte (fractions) avec repli décimal --- */
    function gcd(a, b) { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b) { var t = a % b; a = b; b = t; } return a; }
    function Q(n, d) { if (d === undefined) d = 1n; if (d === 0n) throw new Error("div0"); if (d < 0n) { n = -n; d = -d; } var g = gcd(n, d) || 1n; return { n: n / g, d: d / g }; }
    function F(x) { return { f: x }; }
    function num(v) { return v.f !== undefined ? v.f : Number(v.n) / Number(v.d); }
    function add(a, b) { return a.f === undefined && b.f === undefined ? Q(a.n * b.d + b.n * a.d, a.d * b.d) : F(num(a) + num(b)); }
    function neg(a) { return a.f === undefined ? Q(-a.n, a.d) : F(-a.f); }
    function mul(a, b) { return a.f === undefined && b.f === undefined ? Q(a.n * b.n, a.d * b.d) : F(num(a) * num(b)); }
    function div(a, b) { if (num(b) === 0) throw new Error("div0"); return a.f === undefined && b.f === undefined ? Q(a.n * b.d, a.d * b.n) : F(num(a) / num(b)); }
    function isqrt(n) { if (n < 2n) return n; var x = BigInt(Math.floor(Math.sqrt(Number(n)))); while (x * x > n) x--; while ((x + 1n) * (x + 1n) <= n) x++; return x; }
    function sqrtv(a) {
      if (num(a) < 0) throw new Error("neg");
      if (a.f === undefined) { var rn = isqrt(a.n), rd = isqrt(a.d); if (rn * rn === a.n && rd * rd === a.d) return Q(rn, rd); }
      return F(Math.sqrt(num(a)));
    }
    function powv(a, b) {
      if (b.f === undefined && b.d === 1n && b.n >= -400n && b.n <= 400n && a.f === undefined) {
        var e = b.n, neg2 = e < 0n; if (neg2) e = -e;
        var r = Q(a.n ** e, a.d ** e); return neg2 ? div(Q(1n), r) : r;
      }
      return F(Math.pow(num(a), num(b)));
    }

    function parse(src) {
      var i = 0;
      function peek() { return src[i]; }
      function number() {
        var m = /^[0-9]*\.?[0-9]+|^[0-9]+\.?/.exec(src.slice(i));
        if (!m) throw new Error("syntax");
        i += m[0].length;
        var parts = m[0].split("."), dec = parts[1] || "";
        return Q(BigInt((parts[0] || "0") + dec), 10n ** BigInt(dec.length));
      }
      function primary() {
        var c = peek();
        if (c === "(") { i++; var v = expr(); if (peek() !== ")") throw new Error("paren"); i++; return v; }
        if (c === "r") { i++; if (peek() !== "(") throw new Error("syntax"); i++; var a = expr(); if (peek() !== ")") throw new Error("paren"); i++; return sqrtv(a); }
        if (c === "A") { i++; if (!ans) throw new Error("ans"); return ans; }
        if (/[0-9.]/.test(c || "")) return number();
        throw new Error("syntax");
      }
      function power() { var b = primary(); while (peek() === "^") { i++; b = powv(b, unary()); } return b; }
      function unary() { if (peek() === "-") { i++; return neg(unary()); } if (peek() === "+") { i++; return unary(); } return power(); }
      function term() {
        var v = unary();
        for (;;) {
          var c = peek();
          if (c === "*") { i++; v = mul(v, unary()); }
          else if (c === "/") { i++; v = div(v, unary()); }
          else if (c === "(" || c === "r" || c === "A" || /[0-9.]/.test(c || "")) v = mul(v, power()); // multiplication implicite
          else return v;
        }
      }
      function expr() { var v = term(); for (;;) { var c = peek(); if (c === "+") { i++; v = add(v, term()); } else if (c === "-") { i++; v = add(v, neg(term())); } else return v; } }
      var out = expr(); if (i < src.length) throw new Error("syntax"); return out;
    }

    function fmtDec(x) {
      if (!isFinite(x)) return "Erreur";
      if (x === 0) return "0";
      var ax = Math.abs(x);
      if (ax >= 1e-4 && ax < 1e10) return String(parseFloat(x.toPrecision(10))).replace(".", ",");
      var e = Math.floor(Math.log10(ax)), m = parseFloat((x / Math.pow(10, e)).toPrecision(6));
      if (Math.abs(m) >= 10) { m /= 10; e++; }
      return String(m).replace(".", ",") + " × 10<sup>" + e + "</sup>";
    }
    function evaluate() {
      if (!root.items.length) return;
      try {
        var v = parse(serialize(root));
        ans = v; justEvaluated = true;
        var dec = fmtDec(num(v));
        if (v.f === undefined && v.d !== 1n && v.d <= 1000000n && (v.n < 0n ? -v.n : v.n) <= 1000000000n) {
          var sign = v.n < 0n ? "−" : "", an = v.n < 0n ? -v.n : v.n;
          resEl.innerHTML = sign + '<span class="fr"><span class="n">' + an + '</span><span class="d">' + v.d + "</span></span>";
          resEl.innerHTML += "<small>≈ " + dec + "</small>";
        } else {
          var x = num(v), near = v.f !== undefined && Math.abs(x - Math.round(x)) < 1e-9 * Math.max(1, Math.abs(x));
          resEl.innerHTML = (v.f === undefined || near ? "" : "≈ ") + (near ? fmtDec(Math.round(x)) : dec);
        }
      } catch (err) {
        var msg = { div0: "Division par 0", neg: "Racine d'un nombre négatif", ans: "Pas encore de réponse" }[err.message] || "Erreur de saisie";
        resEl.innerHTML = '<span style="color:#B3261E;font-size:16px">' + msg + "</span>";
      }
    }
  }

  /* ================= Récupérer mon travail (PDF) ================= */
  var pdfBtn = document.querySelector("[data-action=pdf]");
  var modal = document.querySelector(".modal");
  /* Classe déduite de l'adresse de la page (ex. …/bac-pro/premiere/1ctrm/… → P-CTRM) */
  function classeDePage() {
    var seg = location.pathname.split("/").map(function (x) { return decodeURIComponent(x).toLowerCase(); });
    var i = seg.indexOf("bac-pro");
    if (i >= 0 && seg[i + 2]) {
      var niv = { seconde: "S", premiere: "P", terminale: "T" }[seg[i + 1]];
      if (niv) return niv + "-" + seg[i + 2].replace(/^[0-9]+/, "").toUpperCase();
    }
    i = seg.indexOf("cap"); if (i >= 0 && seg[i + 1] && seg[i + 1].indexOf(".html") < 0) return "CAP-" + seg[i + 1].toUpperCase();
    i = seg.indexOf("bts"); if (i >= 0 && seg[i + 1] && seg[i + 1].indexOf(".html") < 0) return "BTS-" + seg[i + 1].toUpperCase();
    return "";
  }
  if (pdfBtn && modal) {
    var form = modal.querySelector("form");
    form.innerHTML =
      '<h2 id="mt">Récupérer mon travail</h2>' +
      '<p>Ces informations seront écrites en haut du PDF et dans le nom du fichier. Ton nom complet n\'est jamais demandé.</p>' +
      '<label for="f-num">Ton numéro (dans la liste de la classe)</label>' +
      '<input id="f-num" inputmode="numeric" autocomplete="off" maxlength="2" placeholder="Ex. 7">' +
      '<label for="f-nom" style="margin-top:10px">Les 2 premières lettres de ton nom</label>' +
      '<input id="f-nom" autocomplete="off" maxlength="2" placeholder="Ex. RO" style="text-transform:uppercase">' +
      '<label for="f-pre" style="margin-top:10px">Les 2 premières lettres de ton prénom</label>' +
      '<input id="f-pre" autocomplete="off" maxlength="2" placeholder="Ex. FL" style="text-transform:uppercase">' +
      '<label for="f-cla" style="margin-top:10px">Ta classe</label>' +
      '<input id="f-cla" autocomplete="off" placeholder="Ex. P-CTRM" style="text-transform:uppercase">' +
      '<div class="err" role="alert"></div>' +
      '<div class="modal-actions"><button type="button" class="btn ghost" data-cancel>Annuler</button><button type="submit" class="btn primary">Créer le PDF</button></div>';
    var fNum = form.querySelector("#f-num"), fNom = form.querySelector("#f-nom"), fPre = form.querySelector("#f-pre"), fCla = form.querySelector("#f-cla"), err = form.querySelector(".err");
    var classePage = classeDePage();
    if (classePage) { fCla.value = classePage; fCla.readOnly = true; fCla.style.background = "#F1F3F5"; }
    function lettres(v) { return v.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z]/g, "").toUpperCase(); }
    pdfBtn.addEventListener("click", function () {
      var saved = {}; try { saved = JSON.parse(load("msc:eleve") || "{}"); } catch (x) {}
      fNum.value = saved.num || ""; fNom.value = saved.nom || ""; fPre.value = saved.pre || "";
      if (!classePage) fCla.value = saved.cla || "";
      err.textContent = "";
      modal.classList.add("open"); fNum.focus();
    });
    modal.querySelector("[data-cancel]").addEventListener("click", function () { modal.classList.remove("open"); pdfBtn.focus(); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var n = parseInt(fNum.value, 10), nom = lettres(fNom.value), pre = lettres(fPre.value);
      var cla = (classePage || fCla.value.trim().toUpperCase().replace(/[^A-Z0-9-]+/g, "-")).replace(/^-+|-+$/g, "");
      if (!(n >= 1 && n <= 99) || String(n) !== fNum.value.trim().replace(/^0+(?=\d)/, "")) { err.textContent = "Écris ton numéro (un nombre, par exemple 7)."; fNum.focus(); return; }
      if (nom.length !== 2) { err.textContent = "Écris exactement 2 lettres pour ton nom."; fNom.focus(); return; }
      if (pre.length !== 2) { err.textContent = "Écris exactement 2 lettres pour ton prénom."; fPre.focus(); return; }
      if (!cla) { err.textContent = "Écris ta classe."; fCla.focus(); return; }
      var num = (n < 10 ? "0" : "") + n;
      store("msc:eleve", JSON.stringify({ num: String(n), nom: nom, pre: pre, cla: cla }));
      modal.classList.remove("open");
      makePdf({ header: "Élève n° " + num + "  —  " + nom + " " + pre + "  —  " + cla, file: cla + "_" + num + "_" + nom + "_" + pre });
    });
  }

  function loadScript(src) {
    return new Promise(function (ok, ko) { var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = function () { ko(new Error("load " + src)); }; document.head.appendChild(s); });
  }

  function makePdf(code) {
    saveAll();
    var label = pdfBtn.innerHTML;
    pdfBtn.setAttribute("aria-disabled", "true"); pdfBtn.textContent = "Création du PDF…";
    var docEl = document.querySelector(".doc");
    var title = body.getAttribute("data-title") || document.title;
    var slug = body.getAttribute("data-slug") || "travail";
    var blanks = [];
    document.querySelectorAll(".ed").forEach(function (e) {
      if (!e.textContent.replace(/\u200B/g, "").trim()) { blanks.push([e, e.innerHTML, e.getAttribute("data-ph")]); e.removeAttribute("data-ph"); e.innerHTML = '<em style="color:#9AA1AA">(pas de réponse)</em>'; }
    });
    // largeur fixe pendant la capture (html2canvas mesure l'élément réel)
    var oldW = docEl.style.width, oldMax = docEl.style.maxWidth;
    docEl.style.width = "820px"; docEl.style.maxWidth = "820px";
    function restore() {
      blanks.forEach(function (b) { b[0].innerHTML = b[1]; b[0].setAttribute("data-ph", b[2]); });
      docEl.style.width = oldW; docEl.style.maxWidth = oldMax;
    }
    var p = window.html2canvas ? Promise.resolve() : loadScript(ROOT + "assets/vendor/html2canvas.min.js");
    p.then(function () { return window.jspdf ? null : loadScript(ROOT + "assets/vendor/jspdf.umd.min.js"); })
      .then(function () {
        var W = 820, cuts = [];
        var area = docEl.offsetHeight * W / Math.max(docEl.offsetWidth, 1) * W;
        var scale = Math.min(2, Math.sqrt(14e6 / Math.max(area, 1)));
        return window.html2canvas(docEl, {
          scale: scale, backgroundColor: "#ffffff", useCORS: true, logging: false, windowWidth: 1100,
          onclone: function (cdoc) {
            cdoc.body.classList.add("pdf-mode"); cdoc.body.style.background = "#fff";
            var d = cdoc.querySelector(".doc");
            d.style.border = "0"; d.style.borderRadius = "0";
            cdoc.querySelectorAll(".ans-bar").forEach(function (b) { b.remove(); });
            cdoc.querySelectorAll(".ed").forEach(function (e) { e.removeAttribute("data-ph"); e.style.minHeight = "0"; if (!e.textContent.replace(/​/g, "").trim()) e.innerHTML = "<em style=\"color:#9AA1AA\">(pas de réponse)</em>"; });
            var top = d.getBoundingClientRect().top;
            Array.prototype.forEach.call(d.querySelectorAll(":scope > *, .q"), function (b) {
              var prev = b.previousElementSibling, prev2 = prev && prev.previousElementSibling;
              var isHead = function (e) { return e && /^H[1-4]$/.test(e.tagName); };
              if (isHead(prev) || (isHead(prev2) && prev.tagName === "P")) return; // titre + énoncé restent avec la 1re question
              var rr = b.getBoundingClientRect(); cuts.push(rr.top - top);
            });
            cuts.sort(function (a, b) { return a - b; });
          }
        }).then(function (canvas) { return { canvas: canvas, cuts: cuts, cssW: W }; });
      })
      .then(function (r) {
        var jsPDF = window.jspdf.jsPDF;
        var pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
        var pageW = 210, pageH = 297, mx = 12, mTop = 18, mBot = 14;
        var usableW = pageW - 2 * mx, usableH = pageH - mTop - mBot;
        var pxPerMm = r.canvas.width / usableW;               // pixels du canvas par mm
        var ratio = r.canvas.width / r.cssW;                  // pixels du canvas par px CSS
        var pagePx = usableH * pxPerMm;
        var cutsPx = r.cuts.map(function (c) { return Math.round(c * ratio); }).concat([r.canvas.height]);
        var y = 0, slices = [];
        while (y < r.canvas.height - 2) {
          var limit = y + pagePx, best = null;
          cutsPx.forEach(function (c) { if (c > y + pagePx * 0.3 && c <= limit) best = c; });
          if (best === null) best = Math.min(limit, r.canvas.height);
          slices.push([y, best]); y = best;
        }
        var date = new Date().toLocaleDateString("fr-FR");
        slices.forEach(function (s, idx) {
          if (idx) pdf.addPage();
          var h = s[1] - s[0];
          var part = document.createElement("canvas"); part.width = r.canvas.width; part.height = h;
          part.getContext("2d").drawImage(r.canvas, 0, s[0], r.canvas.width, h, 0, 0, r.canvas.width, h);
          pdf.addImage(part.toDataURL("image/jpeg", 0.92), "JPEG", mx, mTop, usableW, h / pxPerMm);
          pdf.setFontSize(9); pdf.setTextColor(90);
          pdf.text(code.header + "   —   " + title + "   —   " + date, mx, 10);
          pdf.text("Page " + (idx + 1) + " / " + slices.length, pageW - mx, pageH - 7, { align: "right" });
        });
        restore();
        var fileBase = code.file;
        pdf.save(fileBase + "_" + slug + ".pdf");
        pdfBtn.removeAttribute("aria-disabled"); pdfBtn.innerHTML = label;
        markSaved("✓ PDF créé : " + fileBase + "_" + slug + ".pdf");
      })
      .catch(function (e) {
        restore();
        pdfBtn.removeAttribute("aria-disabled"); pdfBtn.innerHTML = label;
        window.alert("Le PDF n'a pas pu être créé. Réessaie, ou préviens ton professeur.\n(" + e.message + ")");
      });
  }
})();
