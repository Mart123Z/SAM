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
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const pal = () => {
    const p = dark.matches ? ["#E4596D", "#B9A4F2", "#8DB4EE"] : ["#A3172C", "#5B3FA0", "#1F4E8C"];
    return { adm: hex(p[0]), scr: hex(p[1]), mie: hex(p[2]) };
  };
  /* Couleur du dégradé du logo en t (0 = bordeaux, .5 = violet, 1 = bleu) */
  const logoCol = (P, t) => { t = Math.max(0, Math.min(1, t)); return t < .5 ? mixc(P.adm, P.scr, t * 2) : mixc(P.scr, P.mie, t * 2 - 1); };
  const logoT = ([x, y]) => { const [x1, y1, x2, y2] = GRAD, dx = x2 - x1, dy = y2 - y1; return ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy); };

  let svg, head, chunks = [], X = [], Y = [], C = [], L = [], total = 0, shown = 0, target = 0, vis = -1, part = -1, wings, sc = 1, w0 = 20, ymax = [];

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

    /* ---- Les points de passage : [x, y, tangente, couleur] ---- */
    const wrapW = Math.min(1180, W - (W < 700 ? 56 : 40)), gut = (W - wrapW) / 2;
    const SL = Math.max(w0 / 2 + 1, gut / 2), SR = W - SL;
    const N = [];
    const tip = toPage(hs, TIP);
    N.push([tip[0], tip[1], endDir, logoCol(P, logoT(TIP))]);
    const secs = [...home.querySelectorAll("[data-route]")];
    secs.forEach((s, i) => {
      const r = rel(s), kind = s.dataset.route, col = P[s.dataset.color] || P.scr, pad = Math.min(70, r.h * .18);
      if (kind === "R" || kind === "L") {
        const x = kind === "R" ? SR : SL;
        if (i === 0) N.push([x, Math.max(tip[1] + 260, r.y + r.h * .45), [0, 1], mixc(logoCol(P, logoT(TIP)), P.scr, .5)]);
        else N.push([x, r.y + pad, [0, 1], col]);
        N.push([x, r.y + r.h - pad, [0, 1], col]);
      } else if (kind === "loop") {
        /* Une vraie boucle : le trait descend le long du bord droit, fait le tour et se recroise */
        const t = rel(s.querySelector("[data-loop]"));
        const cx = t.x + t.w / 2, cy = t.y + t.h / 2, gap = W < 700 ? w0 * .7 + 6 : w0 + 22;
        const r0 = Math.min(Math.max(t.w, t.h) / 2 + gap, W / 2 - SL);
        const a0 = -40, a1 = 360, steps = 20;
        for (let k = 0; k <= steps; k++) {
          const f = k / steps, a = (a0 + (a1 - a0) * f) * Math.PI / 180;
          const rr = r0 * (0.94 + .1 * f), ccy = cy + lerp(-.06, .06, f) * r0;
          /* tangente du cercle parcouru dans le sens horaire à l'écran (angle croissant) */
          N.push([cx + rr * Math.cos(a), ccy + rr * Math.sin(a), [-Math.sin(a), Math.cos(a)], logoCol(P, f)]);
        }
        /* Du contenu sous la boucle (sur téléphone) : le trait le contourne par le bord droit */
        if (r.y + r.h - (cy + r0) > 160) { N.push([SR, cy + r0 + 70, [0, 1], logoCol(P, 1)]); N.push([SR, r.y + r.h - pad, [0, 1], logoCol(P, 1)]); }
      } else if (kind === "end") {
        const e = rel(endEl), p0 = toPage(e, logo[0]);
        N.push([p0[0], p0[1], startDir, logoCol(P, logoT(logo[0]))]);
      }
    });

    /* ---- Courbes entre les points (Bézier à tangentes imposées) puis échantillonnage ---- */
    X = []; Y = []; C = []; L = [];
    const push = (x, y, c) => { if (X.length) { const l = L[L.length - 1] + Math.hypot(x - X[X.length - 1], y - Y[Y.length - 1]); if (l - L[L.length - 1] < .3) return; L.push(l); } else L.push(0); X.push(x); Y.push(y); C.push(c); };
    for (let i = 0; i < N.length - 1; i++) {
      const [x1, y1, t1, c1] = N[i], [x2, y2, t2, c2] = N[i + 1];
      const dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy);
      let h1 = d * .38, h2 = d * .38;
      /* Sur les grandes traversées horizontales, des poignées verticales trop longues feraient onduler le trait */
      if (Math.abs(t1[1]) > .9 && dy * t1[1] > 0) h1 = Math.min(h1, Math.abs(dy) * .55);
      if (Math.abs(t2[1]) > .9 && dy * t2[1] > 0) h2 = Math.min(h2, Math.abs(dy) * .55);
      const ax = x1 + t1[0] * h1, ay = y1 + t1[1] * h1, bx = x2 - t2[0] * h2, by = y2 - t2[1] * h2;
      const n = Math.max(4, Math.ceil((d + h1 + h2) / 3));
      for (let k = i ? 1 : 0; k <= n; k++) {
        const t = k / n, u = 1 - t;
        push(u * u * u * x1 + 3 * u * u * t * ax + 3 * u * t * t * bx + t * t * t * x2, u * u * u * y1 + 3 * u * u * t * ay + 3 * u * t * t * by + t * t * t * y2, mixc(c1, c2, t));
      }
    }
    /* ---- Le logo de fin, redessiné par le même trait ---- */
    const e = rel(endEl);
    logo.forEach(p => { const q = toPage(e, p); push(q[0], q[1], logoCol(P, logoT(p))); });
    total = L[L.length - 1];
    ymax = []; let m = -1e9; Y.forEach(y => { m = Math.max(m, y); ymax.push(m); });

    /* ---- Dessin : petits morceaux de trait, chacun de sa couleur, pour un dégradé continu ---- */
    box.innerHTML = "";
    svg = document.createElementNS(NS, "svg");
    svg.setAttribute("width", W); svg.setAttribute("height", H); svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const g = document.createElementNS(NS, "g");
    g.setAttribute("fill", "none"); g.setAttribute("stroke-width", w0.toFixed(2)); g.setAttribute("stroke-linecap", "round"); g.setAttribute("stroke-linejoin", "round");
    chunks = [];
    const K = 6;
    for (let i0 = 0; i0 < X.length - 1; i0 += K) {
      const i1 = Math.min(X.length - 1, i0 + K), el = document.createElementNS(NS, "path");
      el.setAttribute("stroke", css(C[(i0 + i1) >> 1]));
      el.style.display = "none";
      let d = ""; for (let i = i0; i <= i1; i++) d += (i === i0 ? "M" : "L") + X[i].toFixed(1) + " " + Y[i].toFixed(1);
      el.dataset.d = d; el.setAttribute("d", d);
      g.appendChild(el); chunks.push({ el, i0, i1 });
    }
    head = document.createElementNS(NS, "path");
    head.setAttribute("fill", "none"); head.setAttribute("stroke-width", w0.toFixed(2)); head.setAttribute("stroke-linecap", "round"); head.setAttribute("stroke-linejoin", "round");
    g.appendChild(head); svg.appendChild(g); box.appendChild(svg);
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
    const show = (k, on) => { const c = chunks[k]; c.el.setAttribute("d", c.el.dataset.d); c.el.style.display = on ? "" : "none"; };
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
    }
    /* la pointe de flèche, tournée dans le sens du trait */
    const j0 = idxAt(Math.max(0, shown - 4)), j1 = Math.min(X.length - 1, idxAt(shown) + 1);
    let dx = shown < 4 ? X[2] - X[0] : ex - X[j0], dy = shown < 4 ? Y[2] - Y[0] : ey - Y[j0];
    if (shown >= total - .5) { dx = X[X.length - 1] - X[X.length - 4]; dy = Y[Y.length - 1] - Y[Y.length - 4]; }
    const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m;
    const nx = -dy, ny = dx, Pt = ([u, v]) => `${(ex + (u * dx + v * nx) * sc).toFixed(1)} ${(ey + (u * dy + v * ny) * sc).toFixed(1)}`;
    head.setAttribute("stroke", css(C[Math.min(j1, C.length - 1)]));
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
