/* lysis-fig.js — the N4 lysis-model figure, drawn as a whole cell. Shared by
   the homepage (Research Focus) and journey.html (Fig 6): wires every
   <figure data-fig="sar">, drawing into its .sar-cell container.

   The model is Fig. 7 of the co-first-author paper
   (doi:10.1128/jb.00538-25; preprint doi:10.1101/2025.11.12.688109), shown on one E. coli cell so each lysis
   protein's effect on the cell is visible:
   - Rapid lysis: gp63 pinholes depolarize the inner membrane; the gp61 SAR
     endolysin is released and degrades the wall evenly, so the rod contracts
     from the poles and rounds; with enough wall gone the gp60/gp60a spanins
     act and the cell lyses explosively, releasing its progeny.
   - Lysis inhibition (LIN): under superinfection gp63 appears to be held off;
     the cell keeps elongating; the late gp62 holin, or spontaneous release,
     frees gp61; the cell rounds and lyses (asynchronous lysis). The paper marks this half as a proposed
     model, and the status text says so.

   Everything is computed from a handful of numbers (cell half-length and
   radius, how released the endolysin is, how burst the cell is, ...) that
   ease between steps, so the cell morphs continuously and every protein rides
   on the membrane as it changes shape. micro.js paints the cell itself (cut
   open: two lipid bilayers, the wall between them, the phages inside) on a
   canvas behind the SVG, which carries the lysis proteins and labels. Without JS the page shows a static
   picture of the rod (the <noscript> image). */
(function () {
    'use strict';
    var NS = 'http://www.w3.org/2000/svg';
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var W = 800, H = 360, CX = 345, CY = 186;
    // Half-length of the straight sides, and radius. The round cell is only a little wider than the rod:
    // the preprint sees the rod contract from the poles as gp61 degrades the wall evenly, not balloon.
    var ROD = { L: 150, R: 62 }, ROUND = { L: 0, R: 84 }, GROW = 38;   // GROW: extra half-length as an inhibited cell keeps elongating
    var PERI = 7, OM = 14;                                    // cell wall and outer membrane offsets from the inner membrane

    // Where things sit on the inner membrane, as fractions of its perimeter
    var T_LYS = [0.03, 0.15, 0.27, 0.39, 0.53, 0.65, 0.77, 0.89];
    var T_PIN = [0.09, 0.21, 0.33, 0.47, 0.59, 0.71, 0.83, 0.95];
    var T_G62 = [0.12, 0.45, 0.74];
    var T_SPAN = [0.06, 0.36, 0.56, 0.86];
    var T_SIN = [0.07, 0.16, 0.25, 0.62];                     // superinfecting phages, docked on the outer membrane
    var PROGENY = [[-.78, -.35], [-.55, .4], [-.32, -.5], [-.12, .15], [.08, -.38], [.28, .45],
                   [.46, -.12], [.66, .32], [.82, -.4], [-.92, .05], [.2, -.02], [-.4, -.05], [.6, -.52], [-.05, .58]];

    var PATHS = {
        rapid: [
            { pins: 0, status: 'A rod-shaped cell full of new phages · gp61 tethered in the inner membrane, inactive', tag: 'INFECTED · LYSIS PROTEINS MADE' },
            { pins: 1, status: 'gp63 pinholin opens pinholes · the inner membrane depolarizes', tag: 'gp63 PINHOLES · MEMBRANE DEPOLARIZED' },
            { pins: 1, rel: 1, status: 'gp61 released and active · it degrades the wall evenly, and the rod contracts from the poles and rounds', tag: 'gp61 DEGRADES THE WALL · ROD → ROUND' },
            { pins: 1, rel: 1, span: 1, burst: 1, status: 'With enough wall gone, the gp60/gp60a spanins act · explosive lysis releases the phages (rapid, synchronous lysis)', tag: 'SPANINS · EXPLOSIVE LYSIS' }
        ],
        lin: [
            { status: 'A rod-shaped cell full of new phages · gp61 tethered in the inner membrane, inactive', tag: 'INFECTED · LYSIS PROTEINS MADE' },
            { sin: 1, held: 1, grow: 1, status: 'Superinfection → lysis inhibition · gp63 held off; the cell stays a rod and keeps elongating', tag: 'SUPERINFECTION · gp63 HELD OFF' },
            { sin: 1, held: 1, grow: 1, g62: 1, status: 'Proposed: the late gp62 holin opens the inner membrane (holins alone leave the rod shape unchanged)', tag: 'PROPOSED · LATE gp62 HOLIN' },
            { sin: 1, held: 1, grow: 1, g62: 1, rel: 1, status: 'Proposed: gp61 released (by gp62, or spontaneously) · the wall is degraded and the rod contracts to round', tag: 'PROPOSED · gp61 DEGRADES THE WALL' },
            { sin: 1, held: 1, grow: 1, g62: 1, rel: 1, span: 1, burst: 1, status: 'Spanins act · explosive lysis releases the phages (exit from LIN, asynchronous lysis)', tag: 'SPANINS · EXPLOSIVE LYSIS' }
        ]
    };
    // How each quantity moves when it changes: [duration, delay] in seconds
    var TIMING = { pins: [0.5, 0], held: [0.4, 0], sin: [0.6, 0], grow: [1.4, 0.3], g62: [0.5, 0],
                   rel: [0.8, 0], round: [1.3, 0.55], span: [0.6, 0], burst: [1.3, 0.7] };

    function el(tag, attrs, parent) {
        var e = document.createElementNS(NS, tag);
        for (var k in attrs) e.setAttribute(k, attrs[k]);
        if (parent) parent.appendChild(e);
        return e;
    }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

    // Capsule (stadium) outline: straight sides of half-length L, round ends of radius R
    function capsule(L, R) {
        return 'M' + (CX - L) + ' ' + (CY - R) + ' H' + (CX + L) +
            ' A' + R + ' ' + R + ' 0 0 1 ' + (CX + L) + ' ' + (CY + R) + ' H' + (CX - L) +
            ' A' + R + ' ' + R + ' 0 0 1 ' + (CX - L) + ' ' + (CY - R) + ' Z';
    }
    // Point at fraction t of the perimeter (clockwise from top-left), pushed `off` along the outward normal
    function onCell(t, L, R, off) {
        var P = 4 * L + 2 * Math.PI * R, s = ((t % 1) + 1) % 1 * P, x, y, nx, ny, a;
        if (s < 2 * L) { x = CX - L + s; y = CY - R; nx = 0; ny = -1; }
        else if ((s -= 2 * L) < Math.PI * R) { a = -Math.PI / 2 + s / R; nx = Math.cos(a); ny = Math.sin(a); x = CX + L + R * nx; y = CY + R * ny; }
        else if ((s -= Math.PI * R) < 2 * L) { x = CX + L - s; y = CY + R; nx = 0; ny = 1; }
        else { s -= 2 * L; a = Math.PI / 2 + s / R; nx = Math.cos(a); ny = Math.sin(a); x = CX - L + R * nx; y = CY + R * ny; }
        return { x: x + nx * off, y: y + ny * off, nx: nx, ny: ny, deg: Math.atan2(ny, nx) * 180 / Math.PI };
    }
    function place(g, p, rotDeg) { g.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + ') rotate(' + rotDeg.toFixed(1) + ')'); }

    var uid = 0;
    function mixHex(a, b, t) {
        if (b.length === 4) b = '#' + b[1] + b[1] + b[2] + b[2] + b[3] + b[3];
        return '#' + [1, 3, 5].map(function (i) { return ('0' + Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t).toString(16)).slice(-2); }).join('');
    }
    /* ---------- the painted layer ---------- */
    var Mi = window.Micro, GOLD = [244, 196, 48];
    function h1(i, k) { var q = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return q - Math.floor(q); }
    function capsulePath(c, L, R) { c.beginPath(); c.arc(CX + L, CY, R, -Math.PI / 2, Math.PI / 2); c.arc(CX - L, CY, R, Math.PI / 2, Math.PI * 1.5); c.closePath(); }
    // one membrane, cut: two rows of lipid heads with their tails between
    function bilayer(c, L, R, col, b, seed) {
        var n = Math.round((4 * L + 2 * Math.PI * R) / 4.6), i, p, q, d;
        c.save(); c.globalAlpha = 1 - 0.9 * b * b;
        c.lineWidth = 5; c.strokeStyle = 'rgba(' + col.map(function (x) { return Math.round(x * 0.42); }).join() + ',' + (1 - b).toFixed(2) + ')';
        if (b < 1) { capsulePath(c, L, R); c.stroke(); }
        for (i = 0; i < n; i++) {
            d = b * (18 + 95 * h1(i, seed)); p = onCell(i / n, L, R, 2.6 + d); q = onCell(i / n, L, R, -2.6 + d * 0.92);
            var jx = b * (h1(i, seed + 2) - 0.5) * 50, jy = b * (h1(i, seed + 5) - 0.5) * 50;
            Mi.ball(c, q.x + jx, q.y + jy, 2.3, col); Mi.ball(c, p.x + jx, p.y + jy, 2.3, col);
        }
        c.restore();
    }
    function paint(g, v, L, R, now) {
        var w = g.host.clientWidth; if (!w) return;
        var dpr = Math.min(2, window.devicePixelRatio || 1), k = w / W * dpr, cv = g.cv, c = cv.getContext('2d'), b = v.burst, i, p;
        if (cv.width !== Math.round(W * k)) { cv.width = Math.round(W * k); cv.height = Math.round(H * k); }
        Mi.dpr = Math.max(1, k);                                  // sprites are sized in figure units
        c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H); c.imageSmoothingQuality = 'high';
        var RO = R + OM;
        c.save(); c.globalAlpha = 1 - b;
        Mi.glow(c, CX + 6, CY + 22, L + RO * 1.5, [20, 12, 6], 0.4);
        Mi.rod(c, CX, CY, 0, L, RO + 3, { tint: [150, 128, 92], v: 1 });   // the outer surface, seen past the cut
        c.restore();
        // periplasm, then cytoplasm: darker with depth, warmer once infected
        c.save(); c.globalAlpha = 1 - b;
        capsulePath(c, L, RO); c.fillStyle = 'rgba(58,44,24,0.94)'; c.fill();
        capsulePath(c, L, R);
        var gr = c.createLinearGradient(0, CY - R, 0, CY + R); gr.addColorStop(0, '#170d0a'); gr.addColorStop(0.55, '#33201a'); gr.addColorStop(1, '#4a2f24');
        c.fillStyle = gr; c.fill(); c.clip();
        for (i = 0; i < 260; i++) Mi.ball(c, CX + (h1(i, 3) * 2 - 1) * (L + R), CY + (h1(i, 7) * 2 - 1) * R, 1 + h1(i, 9) * 1.7, i % 3 ? [92, 62, 48] : [116, 84, 54]);   // crowded cytoplasm
        c.restore();
        // the wall: a net of glycan strands, thinning as gp61 cuts it
        var wall = (1 - 0.85 * v.rel) * (1 - b);
        if (wall > 0.02) {
            var n = Math.round((4 * L + 2 * Math.PI * R) / 5), a;
            c.lineWidth = 1.1; c.globalAlpha = wall;
            for (a = 0; a < 2; a++) { c.strokeStyle = a ? '#d9c48e' : '#a98f58'; c.beginPath(); for (i = 0; i <= n; i++) { p = onCell(i / n, L, R, PERI + ((i + a) % 2 ? 1.9 : -1.9)); i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); } c.stroke(); }
            c.globalAlpha = 1;
        }
        if (b > 0 && b < 1) { Mi.glow(c, CX, CY, R + b * 230, GOLD, 0.5 * (1 - b)); Mi.glow(c, CX, CY, R * (1 + b), [255, 238, 200], 0.8 * Math.pow(1 - b, 3)); }
        g.phages.forEach(function (f) { Mi.phage(c, 'n4', f.x, f.y, f.a, 8, { tint: [236, 184, 62], v: f.v }); });
        bilayer(c, L, R, v.pins * (1 - v.rel) > 0.5 ? [206, 168, 128] : [214, 160, 108], b, 1);
        bilayer(c, L, RO, [196, 178, 132], b, 4);
        // gp61: an enzyme on a leash; let go, its cleft opens and it starts cutting
        var chomp = v.rel > 0.5 ? (reduce ? 0.8 : 0.25 + 0.75 * Math.abs(Math.sin(now / 160))) : 0;
        if (b < 1) { c.globalAlpha = 1 - b; T_LYS.forEach(function (t, i) { p = onCell(t, L, R, 6 + 2 * v.rel); Mi.enzyme(c, p.x, p.y, p.deg * Math.PI / 180 + (v.rel && !reduce ? Math.sin(now / 420 + i * 2) * 0.5 * v.rel : 0), 6.6, chomp, GOLD); }); c.globalAlpha = 1; }
        if (v.sin > 0) T_SIN.forEach(function (t, i) { p = onCell(t, L, R, OM + 3 + (1 - v.sin) * 46 + b * 70); Mi.phage(c, 'n4', p.x, p.y, Math.atan2(p.ny, p.nx), 8.5, { at: 'tip', tint: [225, 214, 190], ghost: v.held > 0.9, alpha: v.sin * (1 - b), v: i }); });
    }

    function build(host) {
        var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-hidden': 'true', focusable: 'false' });
        var g = { host: host, phages: [], cv: document.createElement('canvas') };
        host.style.position = 'relative'; svg.style.position = 'relative';
        g.cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none';
        host.appendChild(g.cv);
        // proteins get a rounded, lit look in their own colours
        var defs = el('defs', {}, svg);
        [['pin', '#1f9249'], ['g62', '#c41e3a']].forEach(function (q) {
            var lg = el('linearGradient', { id: 'sar-' + q[0] + '-' + (++uid), x1: 0, x2: 1, y1: 0, y2: 0 }, defs);
            [[0, 0.45, '#fff'], [0.35, 0, '#fff'], [1, 0.55, '#000']].forEach(function (z) { el('stop', { offset: z[0], 'stop-color': z[1] ? mixHex(q[1], z[2], z[1]) : q[1] }, lg); });
            g[q[0] + 'Fill'] = 'url(#' + lg.id + ')';
        });
        g.peri = el('path', { class: 'sar-peri' }, svg);           // periplasm band (outer membrane → inner membrane)
        g.cyto = el('path', { class: 'sar-cyto' }, svg);
        g.om = el('path', { class: 'sar-om' }, svg);
        g.pg = el('path', { class: 'sar-pg' }, svg);
        g.im = el('path', { class: 'sar-im' }, svg);
        g.labels = el('g', { class: 'sar-labels' }, svg);
        g.lab = ['OUTER MEMBRANE', 'CELL WALL', 'INNER MEMBRANE'].map(function (txt) {
            return { line: el('path', { class: 'sar-leader' }, g.labels),
                     text: el('text', { class: 'sym sar-lab', 'text-anchor': 'start' }, g.labels) };
        });
        g.lab.forEach(function (l, i) { l.text.textContent = ['OUTER MEMBRANE', 'CELL WALL', 'INNER MEMBRANE'][i]; });
        function marks(ts, make) { return ts.map(function (t) { var m = el('g', {}, svg); make(m); return { t: t, g: m }; }); }
        g.pins = marks(T_PIN, function (m) {
            el('rect', { x: -3, y: -9, width: 2.5, height: 18, rx: 1, class: 'sar-pin' }, m);
            el('rect', { x: 0.5, y: -9, width: 2.5, height: 18, rx: 1, class: 'sar-pin' }, m);
        });
        g.held = marks(T_PIN, function (m) { el('rect', { x: -2.5, y: -9, width: 5, height: 18, rx: 1.5, class: 'sar-pin-held' }, m); });
        g.g62 = marks(T_G62, function (m) {
            el('rect', { x: -7, y: -10, width: 3, height: 20, rx: 1, class: 'sar-g62' }, m);
            el('rect', { x: 4, y: -10, width: 3, height: 20, rx: 1, class: 'sar-g62' }, m);
        });
        g.span = marks(T_SPAN, function (m) { el('path', { d: 'M0 -1 V-' + OM, class: 'sar-span' }, m); });
        g.lys = marks(T_LYS, function (m) {
            el('path', { d: 'M-5 0 H-14', class: 'sar-tether' }, m);   // the SAR anchor, into the inner membrane
            var body = el('g', { class: 'sar-lys-body' }, m);
            el('path', { class: 'sar-pac', d: PAC_SHUT }, body);
            el('circle', { cx: -2.2, cy: -3, r: 1.1, class: 'sar-eye' }, body);
        });
        g.progeny = PROGENY.map(function () {
            var m = el('g', {}, svg);
            el('path', { d: 'M6 -2 L3 3.2 L-3 3.2 L-6 -2 L-3 -7.2 L3 -7.2 Z M-2.3 3.2 L-1.8 6.5 L1.8 6.5 L2.3 3.2 M-1.8 6.5 l-2.1 1.8 M1.8 6.5 l2.1 1.8', class: 'sar-phage' }, m);
            return m;
        });
        g.sin = marks(T_SIN, function (m) {
            el('path', { d: 'M6 -10.3 L3 -5.1 L-3 -5.1 L-6 -10.3 L-3 -15.5 L3 -15.5 Z M-2.3 -5.1 L-1.8 -1.8 L1.8 -1.8 L2.3 -5.1 M-1.8 -1.8 l-2.1 1.8 M1.8 -1.8 l2.1 1.8', class: 'sar-sinphage' }, m);
        });
        g.tag = el('text', { class: 'sym sar-stage', x: W / 2, y: H - 10, 'text-anchor': 'middle' }, svg);
        // painted on the canvas instead
        [g.peri, g.cyto, g.om, g.pg, g.im].concat(g.progeny).forEach(function (e) { e.style.display = 'none'; });
        g.sin.forEach(function (m) { m.g.style.display = 'none'; });
        g.lys.forEach(function (m) { m.g.querySelector('.sar-lys-body').style.display = 'none'; });
        [].forEach.call(svg.querySelectorAll('.sar-pin,.sar-pin-held'), function (e) { e.style.fill = g.pinFill; });
        [].forEach.call(svg.querySelectorAll('.sar-g62'), function (e) { e.style.fill = g.g62Fill; });
        [].forEach.call(svg.querySelectorAll('.sar-span'), function (e) { e.style.stroke = '#f2e6c4'; });
        host.appendChild(svg);
        return g;
    }

    // Pac-Man mouths, drawn at the origin facing +x (rotated onto the membrane normal)
    function pac(half) {
        var r = 6, a = half * Math.PI / 180;
        return 'M0 0 L' + (r * Math.cos(a)).toFixed(2) + ' ' + (-r * Math.sin(a)).toFixed(2) +
            ' A' + r + ' ' + r + ' 0 1 0 ' + (r * Math.cos(a)).toFixed(2) + ' ' + (r * Math.sin(a)).toFixed(2) + ' Z';
    }
    var PAC_SHUT = pac(0.5), PAC_OPEN = pac(38);

    function draw(g, v, now) {
        var L = lerp(ROD.L + GROW * v.grow, ROUND.L, v.round), R = lerp(ROD.R, ROUND.R, v.round);
        var b = v.burst, swell = 1 + 0.12 * b;
        g.im.setAttribute('d', capsule(L, R));
        g.pg.setAttribute('d', capsule(L, R + PERI));
        g.om.setAttribute('d', capsule(L, (R + OM) * swell));
        g.peri.setAttribute('d', capsule(L, R + OM));
        g.cyto.setAttribute('d', capsule(L, R));
        // the wall fades as gp61 cuts it; at the burst the whole envelope tears and fades
        g.pg.style.opacity = (1 - 0.8 * v.rel) * (1 - b);
        g.im.style.opacity = 1 - 0.75 * b;
        g.om.style.opacity = 1 - 0.85 * b;
        g.om.style.strokeDasharray = b > 0 ? (40 - 30 * b) + ' ' + (60 * b) : 'none';
        g.peri.style.opacity = 1 - b; g.cyto.style.opacity = 1 - b;

        // layer labels on the right-hand end of the cell
        [[-0.62, OM], [-0.15, PERI], [0.4, 0]].forEach(function (spec, i) {
            var a = spec[0], r = R + spec[1], px = CX + L + r * Math.cos(a), py = CY + r * Math.sin(a);
            var ty = CY - 46 + i * 46, tx = 640;
            g.lab[i].line.setAttribute('d', 'M' + px.toFixed(1) + ' ' + py.toFixed(1) + ' L' + (tx - 8) + ' ' + ty);
            g.lab[i].text.setAttribute('x', tx); g.lab[i].text.setAttribute('y', ty + 3.5);
        });
        g.labels.style.opacity = 1 - b;

        g.pins.forEach(function (m) { var p = onCell(m.t, L, R, 0); place(m.g, p, p.deg + 90); m.g.style.opacity = v.pins * (1 - b); });
        g.held.forEach(function (m) { var p = onCell(m.t, L, R, 0); place(m.g, p, p.deg + 90); m.g.style.opacity = 0.8 * v.held * (1 - b); });
        g.g62.forEach(function (m) { var p = onCell(m.t, L, R, 0); place(m.g, p, p.deg + 90); m.g.style.opacity = v.g62 * (1 - b); });
        g.span.forEach(function (m) { var p = onCell(m.t, L, R, 0); place(m.g, p, p.deg + 90); m.g.style.opacity = (0.35 + 0.65 * v.span) * (1 - b); });

        // gp61: tethered just outside the inner membrane; released, it lifts into the periplasm and chomps
        var chompOpen = Math.abs(Math.sin(now / 160));
        g.lys.forEach(function (m, i) {
            var p = onCell(m.t, L, R, 6 + 2 * v.rel);
            place(m.g, p, p.deg);
            m.g.firstChild.style.opacity = 1 - v.rel;
            var mouth = v.rel > 0.5 ? (reduce ? 38 : 6 + 32 * chompOpen) : 0.5;
            m.g.querySelector('.sar-pac').setAttribute('d', pac(mouth));
            m.g.style.opacity = 1 - b;
        });

        // progeny: packed inside the cell until the burst throws them out
        g.progeny.forEach(function (m, i) {
            var u = PROGENY[i][0], w = PROGENY[i][1];
            var ix = CX + u * (L + 0.62 * R), iy = CY + w * 0.62 * R;
            var a = Math.atan2(w, u * 1.4), k = 1 + (i % 3) * 0.08;
            var ox = CX + Math.cos(a) * 255 * k, oy = CY + Math.sin(a) * 118 * k;
            var t = ease(Math.min(1, Math.max(0, b * 1.25 - (i % 5) * 0.05)));
            g.phages[i] = { x: lerp(ix, ox, t), y: lerp(iy, oy, t), a: i * 2.1 + t * (i % 2 ? 2.4 : -2.4), v: i };
            m.setAttribute('transform', 'translate(' + lerp(ix, ox, t).toFixed(1) + ',' + lerp(iy, oy, t).toFixed(1) + ') rotate(' + (t * (i % 2 ? 40 : -40)).toFixed(1) + ')');
        });

        // superinfecting phages dock on the outer membrane, tails toward the cell
        g.sin.forEach(function (m) { var p = onCell(m.t, L, R, OM); place(m.g, p, p.deg + 90); m.g.style.opacity = v.sin * (1 - b); });
        paint(g, v, L, R, now);
    }

    function wire(f) {
        var host = f.querySelector('.sar-cell');
        if (!host) return;
        var g = build(host);
        var btn = f.querySelector('.fig-act'), status = f.querySelector('.fig-status'), modes = Array.prototype.slice.call(f.querySelectorAll('.fig-mode'));
        var keys = ['pins', 'held', 'sin', 'grow', 'g62', 'rel', 'round', 'span', 'burst'];
        var v = {}, anim = {};
        keys.forEach(function (k) { v[k] = 0; });
        var mode = 'rapid', step = 0, raf = null, visible = true;

        function target(st) {
            return { pins: st.pins || 0, held: st.held || 0, sin: st.sin || 0, grow: st.grow || 0, g62: st.g62 || 0,
                     rel: st.rel || 0, round: st.rel || 0, span: st.span || 0, burst: st.burst || 0 };
        }
        function go(st, instant) {
            var t = target(st), now = performance.now();
            keys.forEach(function (k) {
                if (instant || reduce) { v[k] = t[k]; delete anim[k]; return; }
                if (t[k] === v[k] && !anim[k]) return;
                // moving backwards (replay/reset) is quick and undelayed
                var back = t[k] < v[k], tm = TIMING[k];
                anim[k] = { from: v[k], to: t[k], t0: now + (back ? 0 : tm[1] * 1000), dur: (back ? 0.35 : tm[0]) * 1000 };
            });
            g.tag.textContent = st.tag;
            status.textContent = (step + 1) + '/' + PATHS[mode].length + ' · ' + st.status;
            btn.textContent = step === PATHS[mode].length - 1 ? 'Replay' : 'Next step';
            modes.forEach(function (m) { m.setAttribute('aria-pressed', String(m.getAttribute('data-mode') === mode)); });
            kick();
        }
        function frame(now) {
            raf = null;
            var busy = false;
            keys.forEach(function (k) {
                var a = anim[k];
                if (!a) return;
                var p = (now - a.t0) / a.dur;
                if (p >= 1) { v[k] = a.to; delete anim[k]; }
                else { busy = true; if (p > 0) v[k] = lerp(a.from, a.to, ease(p)); }
            });
            draw(g, v, now);
            // keep ticking while anything moves, or while released endolysins chomp on screen
            if (busy || (v.rel > 0.5 && v.burst < 1 && !reduce && visible)) kick();
        }
        function kick() { if (!raf) raf = requestAnimationFrame(frame); }

        if ('IntersectionObserver' in window) {
            new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) kick(); }).observe(f);
        }
        window.addEventListener('resize', kick);
        function next() { step = (step + 1) % PATHS[mode].length; go(PATHS[mode][step], step === 0); }
        modes.forEach(function (m) {
            m.addEventListener('click', function () { mode = m.getAttribute('data-mode'); step = 0; go(PATHS[mode][0], true); });
        });
        btn.addEventListener('click', next);
        host.addEventListener('click', next);
        go(PATHS[mode][0], true);
        draw(g, v, performance.now());
        f.querySelector('.fig-ctl').hidden = false;
    }

    function init() {
        Array.prototype.forEach.call(document.querySelectorAll('figure[data-fig="sar"]'), wire);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
