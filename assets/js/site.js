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
  var SPAN_CLASSES = { fr: 1, n: 1, d: 1, sq: 1, rs: 1, rad: 1, var: 1 };

  // Nettoie le contenu sauvegardé : seules nos propres balises sont conservées.
  var TABLE_CLASSES = { utab: 1, stab: 1 };
  var TD_CLASSES = { lab: 1, xv: 1, sg: 1, z: 1, sp: 1 };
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
        } else if (tag === "TABLE" && TABLE_CLASSES[c.className]) {
          keep = document.createElement("table"); keep.className = c.className;
          if (c.className === "stab") keep.setAttribute("contenteditable", "false");
        } else if (tag === "TBODY") { clean(c, out); continue; }
        else if (tag === "TR" && node.tagName && (node.tagName === "TABLE" || node.tagName === "TBODY")) keep = document.createElement("tr");
        else if (tag === "TD" && node.tagName === "TR") {
          keep = document.createElement("td");
          if (TD_CLASSES[c.className]) keep.className = c.className;
          var v = c.getAttribute("data-v"); if (v && /^(\+|−|0|‖)?$/.test(v)) { keep.setAttribute("data-v", v); }
          if (c.className === "xv") keep.setAttribute("contenteditable", "true");
          if (c.className === "sg" || c.className === "z") { keep.textContent = v || ""; out.appendChild(keep); continue; }
        } else if (tag === "DIV" || tag === "P") { out.appendChild(document.createElement("br")); clean(c, out); continue; }
        if (keep) { clean(c, keep); out.appendChild(keep); } else clean(c, out);
      }
      return out;
    }
    var frag = clean(tpl.content, document.createDocumentFragment());
    var wrap = document.createElement("div"); wrap.appendChild(frag);
    return wrap.innerHTML;
  }

  /* ---------- Tableau de signes (cases cliquables) ---------- */
  // n = nombre de valeurs remarquables (racines). Ligne x : borne, [intervalle], racine, …, borne.
  function makeSignTable(label, n) {
    var t = el("table", "stab"); t.setAttribute("contenteditable", "false");
    var r1 = el("tr"), r2 = el("tr");
    var l1 = el("td", "lab"), l2 = el("td", "lab");
    l1.textContent = "x"; l2.textContent = label || "Signe de f(x)";
    l2.setAttribute("contenteditable", "true");
    r1.appendChild(l1); r2.appendChild(l2);
    function xcell() { var c = el("td", "xv"); c.setAttribute("contenteditable", "true"); return c; }
    function sp() { return el("td", "sp"); }
    r1.appendChild(xcell()); r2.appendChild(sp());
    for (var i = 0; i <= n; i++) {
      r1.appendChild(sp()); r2.appendChild(el("td", "sg"));
      if (i < n) { r1.appendChild(xcell()); r2.appendChild(el("td", "z")); }
    }
    r1.appendChild(xcell()); r2.appendChild(sp());
    t.appendChild(r1); t.appendChild(r2);
    return t;
  }
  function stabCount(t) { return t.rows[1].querySelectorAll("td.z").length; }
  function stabResize(t, delta) {
    var n = Math.max(0, Math.min(4, stabCount(t) + delta));
    var lab = t.rows[1].cells[0].textContent;
    var nt = makeSignTable(lab, n);
    // on garde ce qui était déjà rempli (bornes, valeurs, signes) autant que possible
    var ox = t.rows[0].querySelectorAll("td.xv"), nx = nt.rows[0].querySelectorAll("td.xv");
    nx[0].textContent = ox[0] ? ox[0].textContent : ""; nx[nx.length - 1].textContent = ox.length ? ox[ox.length - 1].textContent : "";
    for (var i = 1; i < nx.length - 1 && i < ox.length - 1; i++) nx[i].textContent = ox[i].textContent;
    var os = t.rows[1].querySelectorAll("td.sg"), ns = nt.rows[1].querySelectorAll("td.sg");
    for (var j = 0; j < ns.length && j < os.length; j++) { ns[j].textContent = os[j].textContent; if (os[j].getAttribute("data-v")) ns[j].setAttribute("data-v", os[j].getAttribute("data-v")); }
    var oz = t.rows[1].querySelectorAll("td.z"), nz = nt.rows[1].querySelectorAll("td.z");
    for (var k = 0; k < nz.length && k < oz.length; k++) { nz[k].textContent = oz[k].textContent; if (oz[k].getAttribute("data-v")) nz[k].setAttribute("data-v", oz[k].getAttribute("data-v")); }
    t.parentNode.replaceChild(nt, t);
    return nt;
  }
  var CYCLE = { sg: ["", "+", "−"], z: ["", "0", "‖"] };
  // Barre de réglage affichée sous un tableau de signes
  function stabControls(t) {
    var c = el("div", "stab-ctl");
    c.innerHTML = '<span>Valeurs de x :</span><button type="button" data-st="-1" aria-label="Une valeur en moins">−</button><button type="button" data-st="1" aria-label="Une valeur en plus">+</button><span class="stab-help">Clique sur une case pour mettre + ou −, et sur un trait pour mettre 0.</span>';
    return c;
  }
  document.addEventListener("click", function (e) {
    var cell = e.target.closest ? e.target.closest("table.stab td.sg, table.stab td.z") : null;
    if (cell && cell.closest(".ans-off")) return;
    if (cell) {
      var cyc = CYCLE[cell.className], cur = cell.getAttribute("data-v") || "";
      var nv = cyc[(cyc.indexOf(cur) + 1) % cyc.length];
      cell.setAttribute("data-v", nv); cell.textContent = nv;
      var host = cell.closest(".ans, .stab-host"); if (host && host._changed) host._changed();
      return;
    }
    var b = e.target.closest ? e.target.closest(".stab-ctl button[data-st]") : null;
    if (b && b.closest(".ans-off")) return;
    if (b) {
      var wrapc = b.closest(".stab-box"); var t = wrapc && wrapc.querySelector("table.stab");
      if (t) { stabResize(t, parseInt(b.getAttribute("data-st"), 10)); var h = wrapc.closest(".ans, .stab-host"); if (h && h._changed) h._changed(); }
    }
  });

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
      ["sub", "U<sub>1</sub>", "Indice (ex. U₁, H₂O)"],
      ["sup", "10<sup>3</sup>", "Exposant (ex. 10³, x²)"],
      ["sqrt", "√", "Racine carrée"],
      ["x", "<span class=\"var\">\uD835\uDC65</span>", "Inconnue x"],
      ["y", "<span class=\"var\">\uD835\uDC66</span>", "Inconnue y"]
    ];
    if (!box.classList.contains("cell")) {
      tools.push(["table", '<svg width="22" height="18" viewBox="0 0 22 18" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="1" y="1" width="20" height="16" rx="2"/><path d="M1 7h20M1 12h20M8 1v16M15 1v16"/></svg>', "Insérer un tableau"]);
      tools.push(["stab", '<span style="font-size:12px;font-weight:600">± tab.</span>', "Insérer un tableau de signes"]);
    }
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
      if (kind === "x" || kind === "y") {
        if (!r.collapsed) r.deleteContents();
        var vs = el("span", "var"); vs.textContent = kind === "x" ? "\uD835\uDC65" : "\uD835\uDC66"; r.insertNode(vs); var tx = document.createTextNode(ZW); vs.parentNode.insertBefore(tx, vs.nextSibling); placeCaret(tx, 1); ed.focus(); changed(); return;
      }
      if (kind === "table" || kind === "stab") {
        var blk;
        if (kind === "table") {
          blk = el("table", "utab");
          for (var i = 0; i < 2; i++) { var tr = el("tr"); for (var j = 0; j < 3; j++) { var td = el("td"); td.appendChild(document.createTextNode(ZW)); tr.appendChild(td); } blk.appendChild(tr); }
        } else blk = makeSignTable("Signe de f(x)", 2);
        // le tableau va à la fin de la ligne en cours, sur sa propre ligne (jamais dans un autre tableau)
        var inT = closest(r.startContainer, "table");
        if (inT) { r = document.createRange(); r.setStartAfter(inT); }
        r.collapse(false); var br1 = document.createElement("br");
        r.insertNode(br1); br1.parentNode.insertBefore(blk, br1.nextSibling);
        var tail = document.createTextNode(ZW); blk.parentNode.insertBefore(tail, blk.nextSibling);
        ed.focus();
        var first = blk.querySelector(kind === "table" ? "td" : "td.xv");
        var ft = first.firstChild || first.appendChild(document.createTextNode(""));
        placeCaret(ft, ft.nodeValue.length);
        showTableTools(); changed(); return;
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

    var tbar = el("div", "tab-bar");
    tbar.innerHTML = '<span>Tableau :</span><button type="button" data-tt="row">+ ligne</button><button type="button" data-tt="col">+ colonne</button><button type="button" data-tt="delrow">− ligne</button><button type="button" data-tt="delcol">− colonne</button><button type="button" data-tt="del">Supprimer</button>';
    var sbar = el("div", "tab-bar");
    sbar.innerHTML = '<span>Tableau de signes :</span><button type="button" data-tt="s-1">− valeur</button><button type="button" data-tt="s1">+ valeur</button><button type="button" data-tt="sdel">Supprimer</button><span class="stab-help">Clique sur une case : + ou − ; sur un trait : 0.</span>';
    box.appendChild(tbar); box.appendChild(sbar);
    var curTable = null;
    function showTableTools() {
      var s0 = window.getSelection(); var node = s0.rangeCount ? s0.anchorNode : null;
      var t = node ? closest(node, "table") : null;
      if (!t && lastRange) t = closest(lastRange.startContainer, "table");
      curTable = t;
      tbar.style.display = t && t.classList.contains("utab") ? "flex" : "none";
      sbar.style.display = t && t.classList.contains("stab") ? "flex" : "none";
    }
    document.addEventListener("selectionchange", function () { var s1 = window.getSelection(); if (s1.rangeCount && inEd(s1.anchorNode)) showTableTools(); });
    ed.addEventListener("click", function (e) { var t = e.target.closest && e.target.closest("table"); if (t && inEd(t)) { curTable = t; tbar.style.display = t.classList.contains("utab") ? "flex" : "none"; sbar.style.display = t.classList.contains("stab") ? "flex" : "none"; } });
    function cellAt() { var s2 = window.getSelection(); var n2 = s2.rangeCount ? s2.anchorNode : (lastRange && lastRange.startContainer); return n2 ? closest(n2, "td") : null; }
    [tbar, sbar].forEach(function (tb) {
      tb.addEventListener("pointerdown", function (e) { if (e.target.closest("button")) e.preventDefault(); });
      tb.addEventListener("mousedown", function (e) { if (e.target.closest("button")) e.preventDefault(); });
      tb.addEventListener("click", function (e) {
        var b = e.target.closest("button"); if (!b || !curTable) return;
        var k = b.getAttribute("data-tt"), t = curTable, td = cellAt();
        var ri = td ? td.parentNode.rowIndex : t.rows.length - 1, ci = td ? td.cellIndex : t.rows[0].cells.length - 1;
        function blank() { var c = el("td"); c.appendChild(document.createTextNode(ZW)); return c; }
        if (k === "row") { var nr = t.insertRow(ri + 1); for (var i = 0; i < t.rows[0].cells.length; i++) nr.appendChild(blank()); }
        else if (k === "col") { for (var j = 0; j < t.rows.length; j++) { var row = t.rows[j]; row.insertBefore(blank(), row.cells[ci + 1] || null); } }
        else if (k === "delrow" && t.rows.length > 1) t.deleteRow(ri);
        else if (k === "delcol" && t.rows[0].cells.length > 1) { for (var m = 0; m < t.rows.length; m++) t.rows[m].deleteCell(Math.min(ci, t.rows[m].cells.length - 1)); }
        else if (k === "del" || k === "sdel") { t.remove(); curTable = null; tbar.style.display = sbar.style.display = "none"; }
        else if (k === "s1" || k === "s-1") { curTable = stabResize(t, k === "s1" ? 1 : -1); }
        changed();
      });
    });
    box._changed = function () { changed(); };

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

  /* Tableaux de signes des fiches (convertis depuis Word : 2 lignes « x » / « Signe de … ») → tableau cliquable */
  var stabHosts = [];
  Array.prototype.forEach.call(document.querySelectorAll(".doc table.data"), function (tb) {
    if (tb.rows.length !== 2 || tb.rows[0].cells.length < 2) return;
    var a = tb.rows[0].cells[0].textContent.replace(/\s+/g, " ").trim(), b = tb.rows[1].cells[0].textContent.replace(/\s+/g, " ").trim();
    if (a !== "x" || !/^Signe de/i.test(b)) return;
    var cellAns = tb.querySelector(".ans[data-id]"); if (!cellAns) return;
    var id = "stab-" + cellAns.getAttribute("data-id");
    var host = el("div", "stab-host"); var boxw = el("div", "stab-box");
    var saved = load(KEY + id), t = null;
    if (saved) { var tmp = el("div"); tmp.innerHTML = sanitize(saved); t = tmp.querySelector("table.stab"); }
    if (!t) t = makeSignTable(b, 2);
    t.rows[1].cells[0].removeAttribute("contenteditable");
    boxw.appendChild(t); boxw.appendChild(stabControls(t)); host.appendChild(boxw);
    var wrap = tb.closest(".tbl-wrap") || tb; wrap.parentNode.replaceChild(host, wrap);
    boxw.addEventListener("input", function () { host._changed(); });
    host._changed = function () { markSaved("Enregistrement…"); clearTimeout(saveTimer); saveTimer = setTimeout(function () { saveAll(); markSaved("✓ Enregistré sur cet appareil"); }, 500); };
    host._save = function () { var tt = boxw.querySelector("table.stab"); var filled = tt.textContent.replace(/​/g, "").replace(b, "").replace(/^x/, "").trim(); store(KEY + id, filled ? tt.outerHTML : null); };
    host._clear = function () { var tt = boxw.querySelector("table.stab"); var nt = makeSignTable(b, 2); nt.rows[1].cells[0].removeAttribute("contenteditable"); tt.parentNode.replaceChild(nt, tt); store(KEY + id, null); };
    stabHosts.push(host);
  });
  /* Questions « tracer / dessiner… sur le schéma ci-dessous » → on dessine directement sur l'image */
  var drawHosts = [];
  Array.prototype.forEach.call(document.querySelectorAll(".doc .q"), function (q) {
    var qt = q.querySelector(".q-text"); if (!qt) return;
    var tx = qt.textContent;
    if (!/ci-dessous|ci-contre/i.test(tx) || !/\b(trac|dessin|schématis|représent|complét)/i.test(tx)) return;
    var nx = q.nextElementSibling, img = nx && nx.querySelector("img");
    if (!img || nx.textContent.trim()) return;
    var ans = q.querySelector(".ans[data-id]"); if (!ans) return;
    var id = "draw-" + ans.getAttribute("data-id");
    var host = el("div", "draw-host"), stage = el("div", "draw-stage"), cv = el("canvas", "draw-cv");
    var tools = el("div", "draw-tools");
    tools.innerHTML = '<span>Dessine sur le schéma :</span>' +
      '<button type="button" data-c="#1F4FA3" class="on" aria-label="Stylo bleu"><i style="background:#1F4FA3"></i></button>' +
      '<button type="button" data-c="#C62828" aria-label="Stylo rouge"><i style="background:#C62828"></i></button>' +
      '<button type="button" data-c="#1D2330" aria-label="Stylo noir"><i style="background:#1D2330"></i></button>' +
      '<button type="button" data-w="toggle" aria-label="Épaisseur">Trait fin</button>' +
      '<button type="button" data-a="undo">↶ Annuler</button><button type="button" data-a="clear">Tout effacer</button>';
    var im2 = img.cloneNode(); im2.removeAttribute("style"); im2.className = "draw-img";
    stage.appendChild(im2); stage.appendChild(cv); host.appendChild(stage); host.appendChild(tools);
    ans.parentNode.replaceChild(host, ans); nx.remove();
    var strokes = [], color = "#1F4FA3", wide = false, cur = null, penSeen = false;
    try { strokes = JSON.parse(load(KEY + id) || "[]"); } catch (x) { strokes = []; }
    var ctx = cv.getContext("2d");
    function size() {
      var r = im2.getBoundingClientRect(); if (!r.width) return;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      cv.style.width = r.width + "px"; cv.style.height = r.height + "px";
      redraw();
    }
    function line(st) {
      var W = cv.width, H = cv.height, pts = st.p; if (!pts.length) return;
      ctx.strokeStyle = st.c; ctx.lineWidth = (st.w || 2.5) * W / 600; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath(); ctx.moveTo(pts[0][0] * W, pts[0][1] * H);
      if (pts.length === 1) ctx.lineTo(pts[0][0] * W + 0.1, pts[0][1] * H);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * W, pts[i][1] * H);
      ctx.stroke();
    }
    function redraw() { ctx.clearRect(0, 0, cv.width, cv.height); strokes.forEach(line); }
    function pos(e) { var r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 1000) / 1000, Math.round((e.clientY - r.top) / r.height * 1000) / 1000]; }
    function locked() { return host.classList.contains("ans-off"); }
    cv.addEventListener("pointerdown", function (e) {
      if (locked()) return;
      if (e.pointerType === "pen") penSeen = true;
      if (penSeen && e.pointerType === "touch") return; // la paume ne dessine pas quand on utilise un stylet
      e.preventDefault(); cv.setPointerCapture(e.pointerId);
      cur = { c: color, w: wide ? 5 : 2.5, p: [pos(e)] }; strokes.push(cur); redraw();
    });
    cv.addEventListener("pointermove", function (e) { if (!cur) return; e.preventDefault(); cur.p.push(pos(e)); redraw(); });
    function up() { if (!cur) return; cur = null; host._changed(); }
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    tools.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b || locked()) return;
      if (b.dataset.c) { color = b.dataset.c; tools.querySelectorAll("[data-c]").forEach(function (x) { x.classList.toggle("on", x === b); }); }
      else if (b.dataset.w) { wide = !wide; b.textContent = wide ? "Trait épais" : "Trait fin"; }
      else if (b.dataset.a === "undo") { strokes.pop(); redraw(); host._changed(); }
      else if (b.dataset.a === "clear") { strokes = []; redraw(); host._changed(); }
    });
    if (im2.complete) size(); else im2.addEventListener("load", size);
    window.addEventListener("resize", size);
    host._changed = function () { markSaved("Enregistrement…"); clearTimeout(saveTimer); saveTimer = setTimeout(function () { saveAll(); markSaved("✓ Enregistré sur cet appareil"); }, 400); };
    host._save = function () { store(KEY + id, strokes.length ? JSON.stringify(strokes) : null); };
    host._clear = function () { strokes = []; redraw(); store(KEY + id, null); };
    host._resize = size;
    drawHosts.push(host);
  });
  var answers = Array.prototype.slice.call(document.querySelectorAll(".ans[data-id]"));
  function saveAll() { answers.forEach(function (a) { a._save && a._save(); }); }
  answers.forEach(setupAnswer);
  answers = answers.concat(stabHosts, drawHosts);
  window.addEventListener("pagehide", saveAll);
  saveState = document.querySelector(".save-state");

  var clearBtn = document.querySelector("[data-action=clear]");
  if (clearBtn) clearBtn.addEventListener("click", function () {
    if (window.__eval && document.body.classList.contains("eval-on")) return;
    if (window.confirm("Effacer toutes tes réponses de cette page ?")) { answers.forEach(function (a) { a._clear(); }); markSaved("Réponses effacées"); }
  });

  /* ================= Mode évaluation ================= */
  var EV = null; // état de l'évaluation en cours (null = mode normal)
  var EVKEY = KEY + "__eval";
  var docArticle = document.querySelector("article.doc");
  if (docArticle && answers.length) setupEval();

  function setupEval() {
    try { EV = JSON.parse(load(EVKEY) || "null"); } catch (x) { EV = null; }
    if (EV && Date.now() - EV.start > 12 * 3600e3) { EV = null; store(EVKEY, null); }
    // numéro d'exercice de chaque zone de réponse (d'après les titres « Exercice 3 », « Exercice d'entrée »…)
    var cur = "E", exos = []; // avant le 1er « Exercice n » : mise en route / exercice d'entrée = E
    var walker = document.createTreeWalker(docArticle, NodeFilter.SHOW_ELEMENT);
    for (var n = walker.currentNode; n; n = walker.nextNode()) {
      if (/^H[1-4]$/.test(n.tagName)) {
        var tx = n.textContent.replace(/\s+/g, " ").trim(), m = tx.match(/^Exercice\s+(\d+)/i);
        if (m) cur = m[1]; else if (/^Exercice d.entr/i.test(tx)) cur = "E";
        if ((m || /^Exercice d.entr/i.test(tx)) && exos.indexOf(cur) < 0) exos.push(cur);
      } else if (n.classList && (n.classList.contains("ans") || n.classList.contains("stab-host") || n.classList.contains("draw-host")) && !n.closest(".ans .ans")) { n._exo = cur; if (exos.indexOf(cur) < 0) exos.push(cur); }
    }
    var bar = el("div", "eval-bar");
    docArticle.parentNode.insertBefore(bar, docArticle);
    var dlg = el("div", "modal"); dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true");
    var box = el("div", "modal-box"); dlg.appendChild(box); document.body.appendChild(dlg);
    function closeDlg() { dlg.classList.remove("open"); }
    function openDlg(html, onOk, okLabel, cancel) {
      box.innerHTML = html + '<div class="err" role="alert"></div><div class="modal-actions">' + (cancel ? '<button type="button" class="btn ghost" data-x>Annuler</button>' : "") + '<button type="button" class="btn primary" data-ok>' + (okLabel || "OK") + "</button></div>";
      dlg.classList.add("open");
      var bx = box.querySelector("[data-x]"); if (bx) bx.onclick = closeDlg;
      box.querySelector("[data-ok]").onclick = function () { if (!onOk || onOk(box) !== false) closeDlg(); };
      var inp = box.querySelector("input"); if (inp) { inp.focus(); inp.onkeydown = function (e) { if (e.key === "Enter") box.querySelector("[data-ok]").click(); }; }
    }
    function exoLabel(list) { return list === "TOUT" ? "toute la fiche" : (list.length > 1 ? "exos " : "exo ") + list.map(function (x) { return x === "E" ? "E (mise en route / entrée)" : x; }).join(", "); }
    function fmt(ms) { var t = Math.max(0, Math.round(ms / 1000)); var mm = Math.floor(t / 60), ss = t % 60; return mm + ":" + (ss < 10 ? "0" : "") + ss; }
    function dur(ms) { var t = Math.round(ms / 1000); return t < 60 ? t + " s" : Math.floor(t / 60) + " min " + (t % 60 ? (t % 60) + " s" : ""); }
    function saveEv() { store(EVKEY, EV ? JSON.stringify(EV) : null); }
    function inScope(a) { return EV && (EV.exos === "TOUT" || EV.exos.indexOf(a._exo) >= 0); }
    function active() { return EV && !EV.ended; }

    function apply() {
      answers.forEach(function (a) {
        var on = !EV || (active() && inScope(a));
        a.classList.toggle("ans-off", !on);
        a.querySelectorAll(".ed").forEach(function (e) { e.setAttribute("contenteditable", on ? "true" : "false"); });
        a.querySelectorAll("td.xv").forEach(function (c) { c.setAttribute("contenteditable", on ? "true" : "false"); });
      });
      body.classList.toggle("eval-on", !!EV);
      if (clearBtn) clearBtn.setAttribute("aria-disabled", EV ? "true" : "false");
      render();
    }
    function render() {
      if (!EV) {
        bar.className = "eval-bar";
        bar.innerHTML = '<button type="button" class="btn ghost eval-start">Mode évaluation</button><span>Seulement si ton professeur te donne un code au tableau.</span>';
        bar.querySelector(".eval-start").onclick = askCode;
        return;
      }
      var used = (EV.ended || Date.now()) - EV.start, left = EV.dur * 60000 - used;
      var nb = EV.exits.length;
      if (active()) {
        bar.className = "eval-bar on" + (left < 5 * 60000 ? " late" : "");
        bar.innerHTML = '<strong>Mode évaluation</strong><span>' + exoLabel(EV.exos) + '</span><span class="ev-time">⏱ ' + fmt(left) + '</span><span>Sorties de page : ' + nb + ' / 1 autorisée</span><button type="button" class="btn ghost ev-end">Terminer</button>';
        bar.querySelector(".ev-end").onclick = function () {
          openDlg("<h2>Terminer l'évaluation ?</h2><p>Tu ne pourras plus modifier tes réponses. Ensuite, récupère ton PDF et dépose-le.</p>", function () { finish("terminée par l'élève"); }, "Terminer", true);
        };
      } else {
        bar.className = "eval-bar done" + (EV.locked ? " locked" : "");
        bar.innerHTML = '<strong>' + (EV.locked ? "Copie verrouillée" : "Évaluation terminée") + '</strong><span>' + (EV.locked ? "tu as quitté la page " + nb + " fois" : EV.reason) + '</span><span>Récupère ton PDF puis dépose-le.</span>' + '<button type="button" class="btn ghost ev-quit">Revenir au mode normal</button>';
        var q = bar.querySelector(".ev-quit");
        if (q) q.onclick = function () {
          var msg = EV.pdf ? "Ton PDF d'évaluation est déjà créé. La page redevient modifiable, sans timer."
            : "<strong>Attention : tu n'as pas encore créé ton PDF d'évaluation.</strong> Si tu reviens au mode normal, le tampon « Évaluation » ne sera plus sur ton PDF. Crée d'abord ton PDF si ton professeur te l'a demandé.";
          openDlg("<h2>Revenir au mode normal ?</h2><p>" + msg + "</p>", function () { EV = null; saveEv(); apply(); }, "Revenir au mode normal", true);
        };
      }
    }
    function askCode() {
      openDlg('<h2>Mode évaluation</h2><p>Écris le code donné par ton professeur, par exemple <strong>3-4/40</strong> (exercices 3 et 4, 40 minutes).</p>' +
        '<p><strong>Règles :</strong> seuls les exercices du code sont modifiables, et leurs réponses repartent de zéro. Si tu quittes la page (autre site, autre appli, écran d\'accueil), tu as <strong>un seul avertissement</strong> : à la 2<sup>e</sup> sortie, ta copie est <strong>verrouillée</strong>. Tout est écrit sur ton PDF.</p>' +
        '<label for="ev-code">Code</label><input id="ev-code" autocomplete="off" autocapitalize="characters" placeholder="Ex. 3-4/40">',
        function (b) {
          var raw = b.querySelector("#ev-code").value.trim().toUpperCase().replace(/\s+/g, ""), e = b.querySelector(".err");
          var m = raw.match(/^([A-Z0-9,;\-]+)\/(\d{1,3})(MIN)?$/);
          if (!m) { e.textContent = "Code non reconnu. Exemple : 3-4/40"; return false; }
          var mins = parseInt(m[2], 10); if (mins < 5 || mins > 240) { e.textContent = "La durée doit être entre 5 et 240 minutes."; return false; }
          var list;
          if (m[1] === "TOUT") list = "TOUT";
          else {
            list = m[1].split(/[,;\-]+/).filter(Boolean).map(function (x) { return x === "ENTREE" ? "E" : x.replace(/^0+(?=\d)/, ""); });
            var bad = list.filter(function (x) { return exos.indexOf(x) < 0; });
            if (!list.length || bad.length) { e.textContent = "Cette fiche n'a pas d'exercice " + (bad[0] || "") + ". Exercices : " + (exos.length ? exos.map(function (x) { return x === "E" ? "E (entrée)" : x; }).join(", ") : "aucun numéro (utilise TOUT)") + "."; return false; }
          }
          EV = { code: raw, exos: list, dur: mins, start: Date.now(), exits: [], locked: false, ended: null, reason: "", pdf: false };
          answers.forEach(function (a) { if (inScope(a)) a._clear(); });
          saveEv(); saveAll(); apply();
        }, "Commencer", true);
    }
    function finish(reason, locked) {
      if (!active()) return;
      EV.ended = Date.now(); EV.reason = reason; if (locked) EV.locked = true;
      saveAll(); saveEv(); apply();
    }
    // sorties de page
    var leftAt = EV && EV.hiddenAt && active() ? EV.hiddenAt : null;
    function leave() { if (!active() || leftAt) return; leftAt = Date.now(); EV.hiddenAt = leftAt; saveEv(); }
    function back() {
      if (!active() || !leftAt) return;
      var d = Date.now() - leftAt, t0 = leftAt; leftAt = null; delete EV.hiddenAt;
      if (d < 2000) { saveEv(); return; }
      EV.exits.push({ t: t0, d: d }); saveEv();
      if (EV.exits.length >= 2) {
        finish("copie verrouillée", true);
        openDlg("<h2>Copie verrouillée</h2><p>Tu as quitté la page une 2<sup>e</sup> fois (" + dur(d) + "). Tes réponses ne sont plus modifiables. Récupère ton PDF et dépose-le : ton professeur verra les sorties.</p>", null, "J'ai compris");
      } else {
        render();
        openDlg("<h2>⚠ Tu as quitté la page</h2><p>Sortie de " + dur(d) + ". C'est ton <strong>seul avertissement</strong> : à la prochaine sortie, ta copie sera verrouillée. Cette sortie est notée sur ton PDF.</p>", null, "J'ai compris");
      }
    }
    document.addEventListener("visibilitychange", function () { if (document.hidden) leave(); else back(); });
    window.addEventListener("blur", leave);
    window.addEventListener("focus", back);
    window.addEventListener("pagehide", leave);
    if (leftAt) setTimeout(back, 300); // retour après avoir fermé / rechargé la page
    setInterval(function () {
      if (!active()) return;
      if (Date.now() - EV.start >= EV.dur * 60000) { finish("temps écoulé"); openDlg("<h2>Temps écoulé</h2><p>Tes réponses ne sont plus modifiables. Récupère ton PDF et dépose-le.</p>", null, "OK"); }
      else if (!leftAt) render();
    }, 1000);
    // lien avec le PDF
    window.__eval = {
      active: active,
      beforePdf: function () { if (active()) finish("terminée (PDF créé)"); },
      afterPdf: function () { if (EV) { EV.pdf = true; saveEv(); render(); } },
      stamp: function () {
        if (!EV) return null;
        var used = Math.min((EV.ended || Date.now()) - EV.start, EV.dur * 60000);
        var hm = new Date(EV.start).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
        var tot = EV.exits.reduce(function (s, x) { return s + x.d; }, 0);
        var l1 = "ÉVALUATION " + exoLabel(EV.exos) + " — code " + EV.code + " — début " + hm + " — temps utilisé " + dur(used) + " (prévu " + EV.dur + " min) — sorties de page : " + EV.exits.length + (EV.exits.length ? " (" + dur(tot) + ")" : "");
        return { line: l1, locked: EV.locked ? "COPIE VERROUILLÉE après " + EV.exits.length + " sorties de page" : "" };
      }
    };
    apply();
  }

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
      var evn = form.querySelector(".ev-note"); if (evn) evn.remove();
      if (window.__eval && window.__eval.active()) { evn = el("p", "ev-note"); evn.innerHTML = "<strong>Attention :</strong> créer le PDF termine ton évaluation, tu ne pourras plus modifier tes réponses."; form.insertBefore(evn, form.querySelector(".err")); }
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
      if (window.__eval) window.__eval.beforePdf();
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
    body.classList.add("pdf-capture");
    drawHosts.forEach(function (h) { h._resize(); });
    function restore() {
      body.classList.remove("pdf-capture");
      setTimeout(function () { drawHosts.forEach(function (h) { h._resize(); }); }, 50);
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
            cdoc.querySelectorAll(".ans-bar,.tab-bar,.stab-ctl").forEach(function (b) { b.remove(); });
            cdoc.querySelectorAll("table.stab td.xv:empty, table.stab td.sg:empty").forEach(function (c) { c.textContent = "\u00A0"; });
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
        var stamp = window.__eval ? window.__eval.stamp() : null;
        slices.forEach(function (s, idx) {
          if (idx) pdf.addPage();
          var h = s[1] - s[0];
          var part = document.createElement("canvas"); part.width = r.canvas.width; part.height = h;
          part.getContext("2d").drawImage(r.canvas, 0, s[0], r.canvas.width, h, 0, 0, r.canvas.width, h);
          pdf.addImage(part.toDataURL("image/jpeg", 0.92), "JPEG", mx, mTop, usableW, h / pxPerMm);
          pdf.setFontSize(9); pdf.setTextColor(90);
          pdf.text(pdf.splitTextToSize(code.header + "   —   " + title + "   —   " + date, pageW - 2 * mx)[0], mx, 10);
          pdf.text("Page " + (idx + 1) + " / " + slices.length, pageW - mx, pageH - 7, { align: "right" });
          if (stamp) {
            pdf.setTextColor(200, 0, 0); pdf.setFontSize(8.5);
            pdf.text(pdf.splitTextToSize(stamp.line + (stamp.locked ? "   —   " + stamp.locked : ""), pageW - 2 * mx), mx, 14);
          }
        });
        restore();
        var fileBase = code.file;
        var evSuffix = stamp ? "_EVAL" : "";
        pdf.save(fileBase + "_" + slug + evSuffix + ".pdf");
        if (window.__eval) window.__eval.afterPdf();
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
