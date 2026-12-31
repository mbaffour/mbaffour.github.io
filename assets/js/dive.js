/* dive.js — "Inside one infection": a pinned, scroll-driven scene under the hero.
 *
 * The section is tall; its stage sticks to the viewport while you scroll through
 * it, and scroll progress p (0 → 1) is the timeline:
 *   0.00  the eyepiece opens to fill the screen
 *   0.08  an N4 particle lands             0.18  it injects its genome
 *   0.30  progeny assemble, the rod grows  0.44  more phages arrive: lysis inhibition
 *   0.60  pinholes, the rod contracts from the poles into a sphere
 *   0.74  the burst                        0.86  the question, and a way on
 * The focal cell follows p, so scrolling back plays it backwards. The one exception is the
 * burst: lysis is explosive, so once the scroll reaches it, it goes off in real time.
 * The culture around it drifts with time, so the field stays alive when you stop.
 * Reduced motion: no pinning; every caption is shown with one still frame.
 */
(function () {
    var sec = document.getElementById('dive');
    if (!sec) return;
    var canvas = sec.querySelector('.dive-canvas'), ctx = canvas.getContext('2d');
    var beats = [].slice.call(sec.querySelectorAll('.dive-beat'));
    var clock = sec.querySelector('.dive-clock'), bar = sec.querySelector('.dive-progress span');
    var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var AT = beats.map(function (b) { return +b.getAttribute('data-at'); });

    function clamp(x, a, b) { return x < (a || 0) ? (a || 0) : x > (b == null ? 1 : b) ? (b == null ? 1 : b) : x; }
    function seg(p, a, b) { return clamp((p - a) / (b - a)); }
    function ease(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
    function out(x) { return 1 - Math.pow(1 - x, 3); }
    function lerp(a, b, k) { return a + (b - a) * k; }
    function step(x) { return Math.round(x * 8) / 8; }   // tints move in eighths, so each is baked once
    function rng(s) { return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
    var CREAM = [245, 237, 216], GOLD = [244, 196, 48], CORAL = [244, 105, 127], GREEN = [63, 191, 110];
    var Mi = window.Micro;
    // every N4 virion in focus (the first to land, the superinfecting ones, the
    // progeny built inside and released) is the same particle: one size, one colour
    var VIRION = 5.5;
    function rgba(c, o) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + clamp(o).toFixed(3) + ')'; }
    function mix(a, b, t) { return [0, 1, 2].map(function (i) { return Math.round(a[i] + (b[i] - a[i]) * t); }); }

    /* ---------- fixed cast, generated once ---------- */
    var r = rng(4);
    var amb = [], free = [], prog = [], shards = [], pins = [];
    for (var i = 0; i < 16; i++) amb.push({ x: r() * 2 - 1, y: r() * 2 - 1, a: r() * 3.14, L: 90 + r() * 70, d: 0.35 + r() * 0.5, ph: r() * 6.28 });
    for (i = 0; i < 46; i++) free.push({ x: r() * 2 - 1, y: r() * 2 - 1, ph: r() * 6.28, sp: 0.5 + r(), d: 0.4 + r() * 0.6 });
    for (i = 0; i < 52; i++) prog.push({ fx: r() * 2 - 1, fy: (r() * 2 - 1) * 0.72, dir: r() * 6.283, dist: 0.55 + r() * 0.75, spin: r() * 6 });
    prog.forEach(function (g, k) { g.z = (k * 0.618) % 1; });   // how far each comes toward the viewer
    for (i = 0; i < 14; i++) shards.push({ a: i / 14 * 6.283 + (r() - 0.5) * 0.3, s: 0.7 + r() * 0.6, len: 0.25 + r() * 0.3 });
    for (i = 0; i < 14; i++) pins.push({ f: r() * 1.8 - 0.9, side: r() < 0.5 ? -1 : 1, at: 0.60 + i * 0.0028 });
    // the focal cell's phages: where on the surface (axis fraction, outward angle) and when they land
    var LANDERS = [
        { f: 0.32, th: -Math.PI / 2, t0: 0.08, t1: 0.17, inj: 0.20, main: true },
        { f: -0.62, th: -Math.PI / 2 - 0.25, t0: 0.44, t1: 0.49, inj: 0.50 },
        { f: 0.85, th: Math.PI / 2 + 0.2, t0: 0.48, t1: 0.53, inj: 0.54 },
        { f: -0.1, th: Math.PI / 2, t0: 0.52, t1: 0.57, inj: 0.58 }
    ];

    /* ---------- geometry ---------- */
    var W = 0, H = 0, U = 1, DPR = 1;
    function size() {
        var b = canvas.getBoundingClientRect();
        DPR = Math.min(1.75, window.devicePixelRatio || 1);   // a soft image: more pixels would not show
        W = b.width; H = b.height;
        canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
        U = Math.min(W, H) / 700;
        Mi.dpr = DPR; medium = null;
    }
    function capsule(h, rr) {
        ctx.beginPath();
        ctx.arc(h, 0, rr, -Math.PI / 2, Math.PI / 2);
        ctx.arc(-h, 0, rr, Math.PI / 2, Math.PI * 1.5);
        ctx.closePath();
    }
    // a phage with its appendage tips at (x, y), its head along (nx, ny), drawn by
    // micro.js. N4 is a podophage: a short, wide tail with small appendages. No
    // long tail, no baseplate, at every size it's drawn.
    function phage(x, y, nx, ny, s, tone, hollow, o) {
        o = o || {};
        Mi.phage(ctx, 'n4', x, y, Math.atan2(ny, nx), s * 1.12, { at: 'tip', tint: tone, ghost: hollow, bake: s > 5.8 * U ? VIRION * 1.12 * 1.9 * U : 0, alpha: o.alpha, blur: o.blur, v: o.v });
    }

    /* The medium: light falling through a thick specimen, with cells far below the
       focal plane. Painted once per size, at half resolution (it is all blur). */
    var medium = null;
    function paintMedium() {
        medium = document.createElement('canvas');
        var k = 0.5, q = rng(9), mw = W * 1.24, mh = H * 1.24, m = Math.max(mw, mh), g;
        medium.width = mw * k; medium.height = mh * k; g = medium.getContext('2d'); g.scale(k, k);
        g.fillStyle = '#070604'; g.fillRect(0, 0, mw, mh);
        Mi.glow(g, mw * 0.42, mh * 0.34, m * 0.62, [112, 84, 40], 0.5);
        Mi.glow(g, mw * 0.8, mh * 0.8, m * 0.45, [62, 74, 44], 0.38);
        for (var i = 0; i < 26; i++) { var rr = (30 + q() * 34) * U; Mi.rod(g, q() * mw, q() * mh, q() * 6.28, rr * 1.6, rr, { tint: [128, 112, 74], blur: rr * 0.5, alpha: 0.1 + q() * 0.16, v: i }); }
    }

    // the chromosome: loops of supercoiled DNA, not an oval
    function nucleoid(h, rr, s, t, a) {
        for (var k = 0; k < 3; k++) {
            ctx.beginPath();
            for (var i = 0; i <= 150; i++) {
                var u = i / 150 * 6.283, q = u * (7 + k * 2) + k * 2 + t * 0.12;
                var x = Math.cos(u) * (h * 0.62 + rr * 0.2) + Math.sin(q) * 9 * s, y = Math.sin(u) * rr * (0.3 + k * 0.07) + Math.cos(q * 1.3) * 7 * s;
                i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
            }
            ctx.lineWidth = 2.6 * s; ctx.strokeStyle = rgba([70, 50, 20], 0.5 * a); ctx.stroke();
            ctx.lineWidth = 1.2 * s; ctx.strokeStyle = rgba([222, 196, 132], (0.34 + k * 0.1) * a); ctx.stroke();
        }
    }

    /* ---------- one frame ---------- */
    function draw(p, t, boom) {
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        ctx.fillStyle = '#050402'; ctx.fillRect(0, 0, W, H);
        var cx = W / 2, cy = H / 2;
        // the eyepiece opens from the hero's circle to the whole screen
        var R = lerp(Math.min(W, H) * 0.38, Math.hypot(W, H) / 2 + 30, ease(seg(p, 0, 0.08)));
        ctx.save();
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.283); ctx.clip();
        if (!medium) paintMedium();
        ctx.imageSmoothingQuality = 'high';
        var mz = 1 + 0.16 * p, mx = Math.sin(t * 0.06) * W * 0.03, my = Math.cos(t * 0.05) * H * 0.03;
        ctx.drawImage(medium, cx - W * 0.62 * mz + mx, cy - H * 0.62 * mz + my, W * 1.24 * mz, H * 1.24 * mz);

        var Z = 1 + 0.75 * ease(seg(p, 0.06, 0.32)) - 0.45 * ease(seg(p, 0.72, 0.88));
        var spread = Math.max(W, H) * 0.62;

        // the culture around the focal cell: out of the focal plane, drifting with time
        amb.forEach(function (c) {
            var z = 1 + (Z - 1) * c.d;
            var x = cx + (c.x * spread + Math.sin(t * 0.05 + c.ph) * 26 * U) * z, y = cy + (c.y * spread * 0.7 + Math.cos(t * 0.04 + c.ph) * 20 * U) * z;
            if (Math.hypot(x - cx, y - cy) < 190 * U * Z) return;   // keep the focal cell clear
            // the further from the focal plane, the softer
            var ar = 30 * U * z * 0.8, aa = c.a + Math.sin(t * 0.03 + c.ph) * 0.2;
            Mi.rod(ctx, x, y, aa, c.L / 2 * U * z * 0.8, ar, { tint: [186, 172, 134], blur: ar * (0.72 - c.d * 0.6), alpha: 0.2 + 0.45 * c.d, v: Math.round(c.ph) });
        });
        free.forEach(function (f) {
            var z = 1 + (Z - 1) * f.d;
            var x = cx + (f.x * spread + Math.sin(t * 0.21 * f.sp + f.ph) * 40 * U) * z, y = cy + (f.y * spread * 0.7 + Math.cos(t * 0.17 * f.sp + f.ph * 1.3) * 34 * U) * z;
            var a = t * 0.3 * f.sp + f.ph;
            phage(x, y, Math.cos(a), Math.sin(a), 6 * U * Math.sqrt(z), CREAM, false, { alpha: 0.3 + 0.55 * f.d, blur: (1 - f.d) * 4.5 * U, v: Math.round(f.ph) });
        });

        // the focal cell
        var elong = ease(seg(p, 0.30, 0.60)), round = ease(seg(p, 0.64, 0.74)), bu = boom == null ? seg(p, 0.74, 0.86) : boom;
        var A = -0.32 + Math.sin(t * 0.25) * 0.025, s = U * Z;
        var h = (160 * (1 + 0.32 * elong) / 2) * (1 - round) * s, rr = 36 * (1 + 0.32 * round) * s;
        var ox = cx + Math.sin(t * 0.2) * 6 * U, oy = cy + Math.cos(t * 0.17) * 5 * U;
        var ca = Math.cos(A), sa = Math.sin(A);
        function W2(lx, ly) { return [ox + lx * ca - ly * sa, oy + lx * sa + ly * ca]; }
        function surf(f, th, off) {
            var q = W2(f * h + Math.cos(th) * (rr + off), Math.sin(th) * (rr + off));
            return { x: q[0], y: q[1], nx: Math.cos(th + A), ny: Math.sin(th + A) };
        }
        var infected = seg(p, 0.20, 0.60), tone = mix(CREAM, CORAL, step(0.15 + 0.6 * infected + 0.25 * round)), BAKE = 80 * U;
        var nProg = Math.round(prog.length * clamp(0.35 * seg(p, 0.28, 0.44) + 0.65 * seg(p, 0.44, 0.66)));
        var cellAlpha = 1 - seg(bu, 0.02, 0.2);
        if (cellAlpha > 0) {
            // back to front: glow, the dim far wall, what is inside, then the near wall as wet glass
            Mi.glow(ctx, ox, oy, (h + rr) * 1.75, p > 0.2 ? mix(GOLD, CORAL, step(infected)) : GOLD, 0.2 + 0.14 * infected + 0.2 * round);
            Mi.glow(ctx, ox + 14 * s, oy + 22 * s, (h + rr) * 1.25, [0, 0, 0], 0.55 * cellAlpha);
            Mi.rod(ctx, ox, oy, A, h, rr, { tint: mix([104, 88, 58], [122, 58, 56], step(infected)), bake: BAKE, alpha: 0.82 * cellAlpha, v: 1 });
            ctx.save(); ctx.translate(ox, oy); ctx.rotate(A); ctx.globalAlpha = cellAlpha;
            // cytoplasm in depth, and the nucleoid, which the infection takes apart
            capsule(h, rr * 0.97); var cy1 = ctx.createLinearGradient(0, -rr, 0, rr);
            cy1.addColorStop(0, 'rgba(10,7,4,0.15)'); cy1.addColorStop(0.55, 'rgba(10,7,4,0.5)'); cy1.addColorStop(1, 'rgba(10,7,4,0.72)');
            ctx.fillStyle = cy1; ctx.fill();
            var nuc = 1 - seg(p, 0.24, 0.42);
            if (nuc > 0) nucleoid(h, rr, s, t, nuc);
            // the injected genome, threading in from the first phage
            var dna = seg(p, 0.19, 0.29) * (1 - seg(p, 0.31, 0.37));
            if (dna > 0) {
                var L0 = LANDERS[0], sx = L0.f * h, sy = -rr, n = Math.floor(40 * seg(p, 0.19, 0.29));
                ctx.beginPath(); ctx.moveTo(sx, sy);
                for (var k = 1; k <= n; k++) { var u = k / 40; ctx.lineTo(sx - u * h * 0.9 + Math.sin(u * 22) * 7 * s, sy + u * rr * 1.3 + Math.cos(u * 17) * 6 * s); }
                // a duplex, lit from above: dark edge, body, highlight
                [[4.2, [92, 62, 10], 0.7], [2.6, GOLD, 0.95], [0.9, [255, 246, 210], 0.9]].forEach(function (q) { ctx.lineWidth = q[0] * s; ctx.strokeStyle = rgba(q[1], q[2] * dna); ctx.stroke(); });
            }
            // progeny assembling: whole virions, the same particle that lands outside
            for (var j = 0; j < nProg; j++) {
                var g = prog[j], gx = g.fx * (h + rr * 0.45), gy = g.fy * rr * 0.86, ga = g.spin, vs = VIRION * s;
                phage(gx - Math.cos(ga) * vs * 1.36, gy - Math.sin(ga) * vs * 1.36, Math.cos(ga), Math.sin(ga), vs, mix([150, 116, 40], GOLD, 0.4 + 0.3 * (j % 3)), false, { v: j });
            }
            ctx.restore();
            // the near wall
            Mi.rod(ctx, ox, oy, A, h, rr, { tint: tone, glass: 0.07, bake: BAKE, alpha: cellAlpha, v: 1 });
            ctx.save(); ctx.translate(ox, oy); ctx.rotate(A); ctx.globalAlpha = cellAlpha;
            // pinholes opening in the membrane
            pins.forEach(function (q) {
                var k2 = seg(p, q.at, q.at + 0.012) * (1 - seg(bu, 0, 0.1));
                if (k2 <= 0) return;
                Mi.glow(ctx, q.f * h, q.side * rr * 0.97, 11 * s * k2, GOLD, 0.55);
                ctx.beginPath(); ctx.ellipse(q.f * h, q.side * rr * 0.97, 3.4 * s * k2, 2.3 * s * k2, 0, 0, 6.283);
                ctx.fillStyle = '#050302'; ctx.fill();
                ctx.lineWidth = 1.1 * s; ctx.strokeStyle = 'rgba(255,226,150,0.95)'; ctx.stroke();
            });
            ctx.restore();
        }
        // lysis inhibition: each superinfecting phage that lands sends out a green ring
        LANDERS.forEach(function (L, idx) {
            if (!idx) return;
            var k3 = seg(p, L.t1, L.t1 + 0.045);
            if (k3 <= 0 || k3 >= 1) return;
            ctx.save(); ctx.translate(ox, oy); ctx.rotate(A);
            capsule(h, rr + (10 + k3 * 40) * s);
            ctx.lineWidth = 3 * s * (1 - k3); ctx.strokeStyle = rgba(GREEN, 0.9 * (1 - k3)); ctx.stroke();
            ctx.restore();
            var q2 = surf(L.f, L.th, 60 * s);
            ctx.font = '600 ' + Math.round(20 * s) + 'px "JetBrains Mono", monospace'; ctx.textAlign = 'center';
            ctx.fillStyle = rgba(GREEN, 1 - k3); ctx.fillText('LIN', q2.x, q2.y);
        });
        // the landing phages
        LANDERS.forEach(function (L) {
            if (p < L.t0) return;
            var k4 = ease(seg(p, L.t0, L.t1));
            var dest = surf(L.f, L.th, 0);
            var x, y, nx, ny, al = 1;
            if (bu > 0) {
                // after the burst the empty capsids drift off
                var d = out(bu) * 160 * s;
                x = dest.x + dest.nx * d; y = dest.y + dest.ny * d; nx = dest.nx; ny = dest.ny; al = 1 - seg(bu, 0.3, 1);
            } else {
                var far = 520 * U, side = (L.main ? 1 : -1) * 120 * U;
                var sx2 = dest.x + dest.nx * far - dest.ny * side, sy2 = dest.y + dest.ny * far + dest.nx * side;
                x = lerp(sx2, dest.x, k4) + Math.sin(k4 * 9) * (1 - k4) * 30 * U; y = lerp(sy2, dest.y, k4) + Math.cos(k4 * 7) * (1 - k4) * 24 * U;
                var wob = (1 - k4) * Math.sin(t * 2 + L.f * 5) * 0.8;
                nx = Math.cos(Math.atan2(dest.ny, dest.nx) + wob); ny = Math.sin(Math.atan2(dest.ny, dest.nx) + wob);
            }
            Mi.glow(ctx, x + nx * 9 * s, y + ny * 9 * s, 26 * s, GOLD, 0.3 * al);
            phage(x, y, nx, ny, VIRION * s, GOLD, p > L.inj, { alpha: al });
        });
        // the burst: a flash, the envelope in pieces, the progeny released
        if (bu > 0) {
            var o1 = out(bu), fl = 1 - seg(bu, 0, 0.35);
            // cytoplasm spilling out and thinning, lit by the rupture
            Mi.glow(ctx, ox, oy, rr + o1 * 420 * s, GOLD, 0.5 * fl);
            Mi.glow(ctx, ox, oy, rr * (1.2 + 1.6 * o1), [255, 240, 205], 0.9 * fl * fl);
            for (var cl = 0; cl < 7; cl++) { var ca2 = cl * 0.898 + 0.4; Mi.glow(ctx, ox + Math.cos(ca2) * o1 * 90 * s, oy + Math.sin(ca2) * o1 * 90 * s, rr * (0.9 + 2.2 * o1), [150, 104, 70], 0.26 * (1 - bu)); }
            shards.forEach(function (q, k) {
                var d = o1 * 260 * s * q.s, qa = q.a + o1 * (k % 2 ? 1.1 : -1.1) * q.s;
                Mi.shard(ctx, ox + Math.cos(q.a) * (rr + d), oy + Math.sin(q.a) * (rr + d), qa, 40 * s, q.len, CORAL, 0.95 * (1 - seg(bu, 0.35, 1)));
            });
            prog.forEach(function (g) {
                var start = [g.fx * rr * 0.6, g.fy * rr * 0.6], dd = out(bu) * g.dist * 290 * s;
                var px = ox + start[0] + Math.cos(g.dir) * dd + Math.sin(t * 0.6 + g.spin) * 10 * U * bu;
                var py = oy + start[1] + Math.sin(g.dir) * dd + Math.cos(t * 0.5 + g.spin) * 10 * U * bu;
                var a2 = g.spin + bu * 4 + t * 0.2;
                phage(px, py, Math.cos(a2), Math.sin(a2), VIRION * s * (0.8 + 0.7 * g.z * o1), GOLD, false, { v: Math.round(g.spin), blur: g.z > 0.8 && o1 > 0.5 ? 1.8 * U : 0 });
            });
        }
        ctx.restore();
        // lens falloff
        var vg = ctx.createRadialGradient(cx, cy, Math.min(W, H) * 0.42, cx, cy, Math.hypot(W, H) * 0.56);
        vg.addColorStop(0, 'rgba(3,2,1,0)'); vg.addColorStop(1, 'rgba(3,2,1,0.7)');
        ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
        // the eyepiece rim, until it has opened past the screen
        var rimA = 1 - seg(p, 0.05, 0.08);
        if (rimA > 0) {
            ctx.lineWidth = 2; ctx.strokeStyle = rgba(GOLD, 0.5 * rimA);
            ctx.beginPath(); ctx.arc(cx, cy, R + 6, 0, 6.283); ctx.stroke();
            ctx.lineWidth = 1; ctx.strokeStyle = rgba(GOLD, 0.35 * rimA);
            for (var tk = 0; tk < 72; tk++) {
                var an = tk / 72 * 6.283, l1 = tk % 6 ? 6 : 12;
                ctx.beginPath(); ctx.moveTo(cx + Math.cos(an) * (R - l1), cy + Math.sin(an) * (R - l1)); ctx.lineTo(cx + Math.cos(an) * R, cy + Math.sin(an) * R); ctx.stroke();
            }
        }
    }

    /* ---------- captions, clock, progress ---------- */
    var CLOCK = [[0.08, 0], [0.18, 2], [0.30, 20], [0.44, 60], [0.60, 175], [0.74, 180]];
    function minutes(p) {
        if (p <= CLOCK[0][0]) return 0;
        for (var k = 1; k < CLOCK.length; k++) if (p <= CLOCK[k][0]) return lerp(CLOCK[k - 1][1], CLOCK[k][1], (p - CLOCK[k - 1][0]) / (CLOCK[k][0] - CLOCK[k - 1][0]));
        return 180;   // the burst takes no time on this clock
    }
    var lastBeat = -1;
    function chrome(p) {
        var cur = 0;
        AT.forEach(function (a, k) { if (p >= a) cur = k; });
        if (cur !== lastBeat) {
            beats.forEach(function (b, k) { b.classList.toggle('on', k === cur); b.classList.toggle('past', k < cur); });
            lastBeat = cur;
        }
        var m = Math.round(minutes(p));
        if (clock) clock.innerHTML = '<b>' + Math.floor(m / 60) + ':' + ('0' + (m % 60)).slice(-2) + '</b><span> after infection</span>';
        if (bar) bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
    }

    /* ---------- run ---------- */
    size();
    if (reduce) {
        sec.classList.add('dive-static');
        size(); draw(0.66, 0); beats.forEach(function (b) { b.classList.add('on'); });
        window.addEventListener('resize', function () { size(); draw(0.66, 0); });
        return;
    }
    var pS = 0, was = 0, boom = 0, BURST = 1300, running = false, t0 = performance.now();
    function progress() {
        var b = sec.getBoundingClientRect(), span = b.height - window.innerHeight;
        return span > 0 ? clamp(-b.top / span) : 0;
    }
    function frame(now) {
        if (!running) return;
        var p = progress();
        var dt = Math.min(now - (was || now - 16), 250); was = now;
        pS += (p - pS) * (1 - Math.exp(-dt / 110));   // by the clock, so slow devices keep up
        if (Math.abs(p - pS) < 0.0005) pS = p;
        boom = clamp(boom + (pS >= 0.74 ? dt / BURST : -dt / 300));
        draw(pS, (now - t0) / 1000, boom);
        chrome(pS);
        requestAnimationFrame(frame);
    }
    new IntersectionObserver(function (es) {
        var on = es[0].isIntersecting && !document.hidden;
        if (on && !running) { running = true; was = 0; pS = progress(); boom = pS >= 0.86 ? 1 : 0; requestAnimationFrame(frame); }
        else if (!on) running = false;
    }).observe(sec);
    document.addEventListener('visibilitychange', function () { if (document.hidden) running = false; });
    window.addEventListener('resize', function () { size(); });
    draw(0, 0); chrome(0);
    // bake every sprite the scroll will need while the visitor is still reading the hero
    var idle = window.requestIdleCallback || function (f) { setTimeout(f, 60); }, warm = 0;
    (function bake() {
        if (running || warm > 1) { if (!running) draw(0, 0); return; }
        draw(warm, 0); warm += 0.02; idle(bake);
    })();
    // a caption's link scrolls into view when focused from the keyboard
    beats.forEach(function (b) {
        b.addEventListener('focusin', function () {
            var at = +b.getAttribute('data-at'), top = sec.offsetTop + at * (sec.offsetHeight - window.innerHeight) + 4;
            window.scrollTo(0, top);
        });
    });
})();
