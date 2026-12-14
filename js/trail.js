/* La flèche de SAM qui traverse la page d'accueil.
   - Elle part de la flèche du logo SAM en haut de page (le logo « s'étire »).
   - Elle garde l'épaisseur du logo, avance avec le scroll et change de couleur en dégradé continu.
   - Elle fait le tour de SAM puis des quatre applis (vraies boucles qui se croisent).
   - À la fin, elle redessine le logo SAM en entier.
   Le tracé est une suite de courbes de Bézier (Hermite) aux tangentes continues : aucun angle. */
import { MARKS } from "./marks.js?v=1";

const NS = "http://www.w3.org/2000/svg";
/* Repère du logo SAiM (viewBox 0..100) : groupe translate(5.72 0.14) scale(0.9457), trait 8.46 */
const G = { tx: 5.72, ty: 0.14, s: 0.9457, sw: 8.46 };
const TIP = [66.24, 24.41], WINGS = [[56.26, 25.07], [61.30, 15.72]];
const GRAD = [13.09, 15.72, 80.57, 89.74];
const LOGO_D = MARKS.saim.p.match(/d="([^"]+)"/)[1];

const hex = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16));
const lerp = (a, b, t) => a + (b - a) * t;
const mixc = (a, b, t) => [0, 1, 2].map(i => lerp(a[i], b[i], t));
const css = c => `rgb(${c.map(v => Math.round(v)).join(",")})`;

export function startTrail(hero, still) {
  const home = document.getElementById("home"), box = home.querySelector(".trail");
  const front = home.querySelector(".trail-front") || (() => { const d = document.createElement("div"); d.className = "trail-front"; d.setAttribute("aria-hidden", "true"); home.appendChild(d); return d; })();
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const pal = () => {
    const p = dark.matches ? ["#E4596D", "#B9A4F2", "#8DB4EE"] : ["#A3172C", "#5B3FA0", "#1F4E8C"];
    return { adm: hex(p[0]), scr: hex(p[1]), mie: hex(p[2]) };
  };
  /* Couleur du dégradé du logo en t (0 = bordeaux, .5 = violet, 1 = bleu) */
  const logoCol = (P, t) => { t = Math.max(0, Math.min(1, t)); return t < .5 ? mixc(P.adm, P.scr, t * 2) : mixc(P.scr, P.mie, t * 2 - 1); };
  const logoT = ([x, y]) => { const [x1, y1, x2, y2] = GRAD, dx = x2 - x1, dy = y2 - y1; return ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy); };

  let svg, head, chunks = [], X = [], Y = [], C = [], L = [], Z = [], gB, gF, gS, total = 0, shown = 0, target = 0, vis = -1, part = -1, wings, sc = 1, w0 = 20, ymax = [];

  function build() {
    const hb = home.getBoundingClientRect(), W = home.clientWidth, H = home.scrollHeight;
    const rel = el => { const r = el.getBoundingClientRect(); return { x: r.left - hb.left, y: r.top - hb.top, w: r.width, h: r.height }; };
    const P = pal();
    /* Logo du haut (celui de SAM) et logo de fin : même taille, donc même épaisseur */
    const hs = rel(hero.querySelector("svg") || hero), endEl = home.querySelector("[data-end]");
    const toPage = (b, [u, v]) => [b.x + (G.tx + G.s * u) * b.w / 100, b.y + (G.ty + G.s * v) * b.h / 100];
    w0 = G.sw * G.s * hs.w / 100;

    /* Le logo, échantillonné en coordonnées du logo */
    const tmp = document.createElementNS(NS, "path"); tmp.setAttribute("d", LOGO_D);
    const probe = document.createElementNS(NS, "svg"); probe.style.cssText = "position:absolute;width:0;height:0"; probe.appendChild(tmp); document.body.appendChild(probe);
    const LL = tmp.getTotalLength(), logo = [];
    for (let l = 0; l <= LL; l += .45) { const q = tmp.getPointAtLength(l); logo.push([q.x, q.y]); }
    const qe = tmp.getPointAtLength(LL); logo.push([qe.x, qe.y]);
    probe.remove();
    const unit = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], m = Math.hypot(dx, dy) || 1; return [dx / m, dy / m]; };
    const endDir = unit(logo[logo.length - 4], logo[logo.length - 1]);
    const startDir = unit(logo[0], logo[3]);
    /* Branches de la flèche dans le repère (direction, normale) de la pointe */
    const nrm = d => [-d[1], d[0]];
    wings = WINGS.map(w => { const v = [w[0] - TIP[0], w[1] - TIP[1]], n = nrm(endDir); return [v[0] * endDir[0] + v[1] * endDir[1], v[0] * n[0] + v[1] * n[1]]; });
    sc = G.s * hs.w / 100;

    /* ---- Les points de passage : [x, y, tangente, couleur, plan] ----
       plan « b » : derrière le contenu ; « f » : devant (avec une ombre), pour la profondeur.
       Le trait sort franchement de la page (XL / XR) et revient, au lieu de longer les bords. */
    const off = w0 * 1.5 + 40, XL = -off, XR = W + off, mobile = W < 880;
    const N = [], last = () => N[N.length - 1];
    const node = (x, y, t, c, z = "b") => N.push([x, y, t, c, z]);
    const tip = toPage(hs, TIP), cTip = logoCol(P, logoT(TIP));
    node(tip[0], tip[1], endDir, cTip);
    let side = "L";
    const secs = [...home.querySelectorAll("[data-route]")];
    let appIdx = 0;
    secs.forEach(s => {
      const r = rel(s), kind = s.dataset.route, col = P[s.dataset.color] || P.scr;
      if (s.classList.contains("hero")) {
        /* Le trait sort du logo vers la droite, descend dans la marge vide puis passe sous les applis et sort à gauche */
        let cr = 0; s.querySelectorAll("h1,.lead,.cta,.hero-apps,.hero-sam").forEach(e => { const b = rel(e); cr = Math.max(cr, b.x + b.w); });
        const room = W - cr, x1 = room > w0 * 5 ? cr + room * .45 : W - w0;
        node(x1, tip[1] + 170, [.45, .9], mixc(cTip, P.scr, .5));
        node(XR, tip[1] + 360, [1, .35], P.scr);
        side = "R";
      } else if (s.classList.contains("app")) {
        /* Le trait revient par un bord, plonge dans l'illustration (derrière ou devant), puis ressort par l'autre bord */
        const V = rel(s.querySelector(".app-visual")), T = rel(s.querySelector(".app-text"));
        const fromL = side === "L", d = fromL ? 1 : -1, z = appIdx++ % 2 ? "f" : "b";
        const visR = V.x > T.x + 40, single = mobile || Math.abs(V.x - T.x) < 40;
        const yIn = single ? V.y - 80 : Math.max(last()[1] + 50, r.y + 40);
        node(fromL ? XL : XR, yIn, [d, 0], col);
        if (!single && visR === !fromL) {
          /* L'illustration est du côté d'où vient le trait : il fait un crochet dedans et ressort du même côté */
          const o = visR ? 1 : -1;
          node(V.x + V.w * (visR ? .32 : .68), V.y - 6, [-o * .25, .97], col, z);
          node(V.x + V.w * (visR ? .55 : .45), V.y + V.h * .72, [o * .8, .6], col, z);
          node(visR ? XR : XL, V.y + V.h + 40, [o, .2], col);
          side = visR ? "R" : "L";
        } else {
          /* Il traverse l'illustration en diagonale et sort par l'autre bord */
          node(V.x + V.w * (fromL ? .3 : .7), V.y - 6, [d * .55, .83], col, z);
          node(V.x + V.w * (fromL ? .72 : .28), V.y + V.h * .62, [d * .6, .8], col, z);
          node(fromL ? XR : XL, V.y + V.h + 60, [d, .25], col);
          side = fromL ? "R" : "L";
        }
      } else if (kind === "loop") {
        /* Une vraie boucle autour de l'élément : entrée par le haut, un tour complet, le trait se recroise */
        const t = rel(s.querySelector("[data-loop]"));
        const cx = t.x + t.w / 2, cy = t.y + t.h / 2, gap = mobile ? w0 * .8 + 8 : w0 + 24;
        const r0 = Math.min(Math.max(t.w, t.h) / 2 + gap, W / 2 - w0);
        const prev = last(), offPage = prev[0] < 0 || prev[0] > W;
        if (offPage) node(prev[0], Math.max(prev[1] + 40, cy - r0 - 10), [side === "L" ? 1 : -1, 0], logoCol(P, 0));
        const cw = (offPage ? side === "L" : prev[0] <= cx), steps = 24, sweep = 450;
        for (let k = 0; k <= steps; k++) {
          const f = k / steps, a = (-90 + (cw ? 1 : -1) * sweep * f) * Math.PI / 180;
          const rr = r0 * (.93 + .12 * f), ccy = cy + lerp(-.05, .07, f) * r0;
          const tg = cw ? [-Math.sin(a), Math.cos(a)] : [Math.sin(a), -Math.cos(a)];
          node(cx + rr * Math.cos(a), ccy + rr * Math.sin(a), tg, logoCol(P, f));
        }
        side = cw ? "R" : "L";
        /* Du contenu sous la boucle (sur téléphone) : le trait sort de la page pour ne pas le traverser */
        if (r.y + r.h - (cy + r0) > 160) { node(cw ? XR : XL, cy + r0 + 70, [cw ? 1 : -1, .3], logoCol(P, 1)); }
      } else if (s.classList.contains("plans-sec")) {
        /* Sort par le côté le plus proche puis passe derrière les cartes d'abonnement */
        const C = rel(s.querySelector(".plans")), p = last();
        const toR = p[0] > W / 2 || p[0] > W;
        if (!(p[0] < 0 || p[0] > W)) node(toR ? XR : XL, r.y + 50, [toR ? 1 : -1, .25], col);
        side = toR ? "R" : "L";
        node(side === "R" ? XR : XL, C.y + C.h * .42, [side === "R" ? -1 : 1, 0], col);
        node(side === "R" ? XL : XR, C.y + C.h * .5, [side === "R" ? -1 : 1, .05], col);
        side = side === "R" ? "L" : "R";
      } else if (kind === "end") {
        /* Il revient par la gauche et redessine le logo SAM, en entrant par l'œil gauche */
        const e = rel(endEl), p0 = toPage(e, logo[0]);
        if (side === "R") { node(XR, e.y - 60, [-1, 0], P.mie); node(e.x - e.w * .25, e.y + e.h * .1, [-.3, 1], P.mie); }
        else node(XL, p0[1] - 10, [1, 0], P.mie);
        node(p0[0], p0[1], startDir, logoCol(P, logoT(logo[0])));
      }
    });

    /* ---- Courbes entre les points (Bézier à tangentes imposées) puis échantillonnage ---- */
    X = []; Y = []; C = []; L = []; Z = [];
    const push = (x, y, c, z = "b") => { if (X.length) { const l = L[L.length - 1] + Math.hypot(x - X[X.length - 1], y - Y[Y.length - 1]); if (l - L[L.length - 1] < .3) return; L.push(l); } else L.push(0); X.push(x); Y.push(y); C.push(c); Z.push(z); };
    for (let i = 0; i < N.length - 1; i++) {
      const [x1, y1, t1, c1, z1] = N[i], [x2, y2, t2, c2] = N[i + 1];
      const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy);
      let h1 = d * .38, h2 = d * .38;
      /* Sur les grandes traversées horizontales, des poignées verticales trop longues feraient onduler le trait */
      if (Math.abs(t1[1]) > .9 && dy * t1[1] > 0) h1 = Math.min(h1, Math.abs(dy) * .55);
      if (Math.abs(t2[1]) > .9 && dy * t2[1] > 0) h2 = Math.min(h2, Math.abs(dy) * .55);
      const ax = x1 + t1[0] * h1, ay = y1 + t1[1] * h1, bx = x2 - t2[0] * h2, by = y2 - t2[1] * h2;
      const n = Math.max(4, Math.ceil((d + h1 + h2) / 3));
      for (let k = i ? 1 : 0; k <= n; k++) {
        const t = k / n, u = 1 - t;
        push(u * u * u * x1 + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * x2, u * u * u * y1 + 3 * u * u * t * ay + 3 * u * t * t * by + t * t * t * y2, mixc(c1, c2, t), z1);
      }
    }
    /* ---- Le logo de fin, redessiné par le même trait ---- */
    const e = rel(endEl);
    logo.forEach(p => { const q = toPage(e, p); push(q[0], q[1], logoCol(P, logoT(p))); });
    total = L[L.length - 1];
    ymax = []; let m = -1e9; Y.forEach(y => { m = Math.max(m, y); ymax.push(m); });

    /* ---- Dessin : petits morceaux de trait, chacun de sa couleur, pour un dégradé continu.
       Deux calques : derrière le contenu (.trail) et devant (.trail-front), avec une ombre douce. */
    const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
    const sheet = () => { const v = mk("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}` }); return v; };
    const stroke = { fill: "none", "stroke-width": w0.toFixed(2), "stroke-linecap": "round", "stroke-linejoin": "round" };
    box.innerHTML = ""; front.innerHTML = "";
    svg = sheet(); const svgF = sheet();
    const fl = mk("filter", { id: "trail-shadow", x: "-10%", y: "-10%", width: "120%", height: "120%" });
    fl.appendChild(mk("feGaussianBlur", { stdDeviation: (w0 * .45).toFixed(1) }));
    const defs = mk("defs", {}); defs.appendChild(fl); svgF.appendChild(defs);
    gB = mk("g", stroke); gS = mk("g", Object.assign({}, stroke, { stroke: dark.matches ? "rgba(0,0,0,.55)" : "rgba(23,32,43,.22)", filter: "url(#trail-shadow)", transform: `translate(0 ${(w0 * .45).toFixed(1)})` })); gF = mk("g", stroke);
    svg.appendChild(gB); svgF.append(gS, gF);
    chunks = [];
    const K = 6;
    for (let i0 = 0; i0 < X.length - 1; i0 += K) {
      const i1 = Math.min(X.length - 1, i0 + K), mid = (i0 + i1) >> 1, f = Z[mid] === "f";
      let d = ""; for (let i = i0; i <= i1; i++) d += (i === i0 ? "M" : "L") + X[i].toFixed(1) + " " + Y[i].toFixed(1);
      const el = mk("path", { d, stroke: css(C[mid]) }); el.style.display = "none"; el.dataset.d = d;
      let sh = null;
      if (f) { sh = mk("path", { d }); sh.style.display = "none"; gS.appendChild(sh); gF.appendChild(el); } else gB.appendChild(el);
      chunks.push({ el, sh, i0, i1, f });
    }
    head = mk("path", stroke);
    gB.appendChild(head); box.appendChild(svg); front.appendChild(svgF);
    hero.classList.add("has-trail");
    vis = -1; part = -1;
    computeTarget(); if (still) shown = total; else shown = Math.min(shown, total);
    paint(true);
  }

  const idxAt = l => { let lo = 0, hi = L.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (L[m] <= l) lo = m; else hi = m - 1; } return lo; };

  function computeTarget() {
    if (still) { target = total; return; }
    if (!L.length) return;
    const doc = document.documentElement;
    if (scrollY + innerHeight >= doc.scrollHeight - 4) { target = total; return; }
    if (scrollY < 4) { target = 0; return; }
    const y = scrollY + innerHeight * .62 - (home.getBoundingClientRect().top + scrollY);
    let lo = 0, hi = ymax.length - 1;
    if (y <= ymax[0]) { target = 0; return; }
    while (lo < hi) { const m = (lo + hi) >> 1; if (ymax[m] < y) lo = m + 1; else hi = m; }
    target = L[lo];
  }

  function paint(force) {
    if (!chunks.length) return;
    const i = idxAt(shown);
    const f = i < L.length - 1 ? (shown - L[i]) / ((L[i + 1] - L[i]) || 1) : 0;
    const ex = i < X.length - 1 ? lerp(X[i], X[i + 1], f) : X[i], ey = i < Y.length - 1 ? lerp(Y[i], Y[i + 1], f) : Y[i];
    /* morceaux entièrement tracés */
    let nv = 0; while (nv < chunks.length && chunks[nv].i1 <= i) nv++;
    const show = (k, on) => { const c = chunks[k]; c.el.setAttribute("d", c.el.dataset.d); c.el.style.display = on ? "" : "none"; if (c.sh) { c.sh.setAttribute("d", c.el.dataset.d); c.sh.style.display = on ? "" : "none"; } };
    if (force || vis < 0) chunks.forEach((c, k) => show(k, k < nv));
    else {
      if (part >= 0) show(part, part < nv);
      for (let k = Math.min(vis, nv); k < Math.max(vis, nv); k++) show(k, k < nv);
    }
    vis = nv; part = -1;
    /* morceau en cours */
    if (nv < chunks.length && shown > .5) {
      const c = chunks[nv];
      let d = ""; for (let k = c.i0; k <= i; k++) d += (k === c.i0 ? "M" : "L") + X[k].toFixed(1) + " " + Y[k].toFixed(1);
      d += (d ? "L" : "M") + ex.toFixed(1) + " " + ey.toFixed(1);
      c.el.setAttribute("d", d); c.el.style.display = ""; part = nv;
      if (c.sh) { c.sh.setAttribute("d", d); c.sh.style.display = ""; }
    }
    /* la pointe de flèche, tournée dans le sens du trait */
    const j0 = idxAt(Math.max(0, shown - 4)), j1 = Math.min(X.length - 1, idxAt(shown) + 1);
    let dx = shown < 4 ? X[2] - X[0] : ex - X[j0], dy = shown < 4 ? Y[2] - Y[0] : ey - Y[j0];
    if (shown >= total - .5) { dx = X[X.length - 1] - X[X.length - 4]; dy = Y[Y.length - 1] - Y[Y.length - 4]; }
    const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
    const nx = -dy, ny = dx, Pt = ([u, v]) => `${(ex + (u * dx + v * nx) * sc).toFixed(1)} ${(ey + (u * dy + v * ny) * sc).toFixed(1)}`;
    head.setAttribute("stroke", css(C[Math.min(j1, C.length - 1)]));
    /* la pointe suit le calque du trait (derrière ou devant) */
    const hg = Z[Math.min(i, Z.length - 1)] === "f" ? gF : gB; if (head.parentNode !== hg) hg.appendChild(head);
    head.setAttribute("d", `M${Pt(wings[0])}L${ex.toFixed(1)} ${ey.toFixed(1)}L${Pt(wings[1])}`);
  }

  let raf = 0;
  const loop = () => {
    const diff = target - shown;
    if (Math.abs(diff) < .5) { shown = target; paint(); raf = 0; return; }
    shown += diff * .12; paint(); raf = requestAnimationFrame(loop);
  };
  const kick = () => { computeTarget(); if (!raf) raf = requestAnimationFrame(loop); };
  addEventListener("scroll", kick, { passive: true });
  let rt; const rebuild = () => { clearTimeout(rt); rt = setTimeout(() => { build(); kick(); }, 150); };
  addEventListener("resize", rebuild);
  if (dark.addEventListener) dark.addEventListener("change", rebuild);
  if ("ResizeObserver" in window) new ResizeObserver(rebuild).observe(home);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(() => { build(); kick(); }));
}
