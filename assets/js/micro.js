/* micro.js — a small renderer that makes the site's phages, cells and antibodies
 * look like electron micrographs instead of icons. No library, no images.
 *
 * Each particle is a real 3D shape (a signed distance field). It is ray-marched
 * once into a buffer of surface normals, materials and contact shadow, then lit
 * into sprites. A particle turning on screen keeps the light where it is: the
 * same buffer is re-lit for each heading, so nothing is ray-marched twice.
 *
 *   Micro.phage(ctx, type, x, y, ang, R, opt)   head radius R, head along ang
 *        type  n4 | t4 | lambda | icp1 | generic
 *        opt   { tint, tip, at: 'head' | 'tip', ghost, blur, alpha, v }
 *   Micro.rod(ctx, x, y, ang, h, r, opt)        a cell: half-length h, radius r
 *        opt   { tint, dot, glass, blur, alpha, v, light }
 *   Micro.igg(ctx, x, y, ang, R, opt)           an antibody
 *   Micro.macrophage(ctx, x, y, ang, R, t)      a white cell
 *   Micro.glow(ctx, x, y, r, rgb, a)            soft light
 * Pass bake (the largest size it will reach) for anything that zooms, so it is
 * baked once. Sizes are CSS pixels; Micro.dpr sets how finely sprites are baked. */
window.Micro = (function () {
    'use strict';
    var M = { dpr: Math.min(2, window.devicePixelRatio || 1) };
    var TAU = Math.PI * 2, BINS = 16;

    function canvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }
    function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
    function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }

    /* ---------- noise ---------- */
    function hash(x, y, z) {
        var h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0;
        h = Math.imul(h ^ (h >>> 13), 1103515245);
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    }
    function noise(x, y, z) {
        var X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = x - X, v = y - Y, w = z - Z;
        u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
        function l(a, b, t) { return a + (b - a) * t; }
        return l(l(l(hash(X, Y, Z), hash(X + 1, Y, Z), u), l(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v),
                 l(l(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), l(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w);
    }
    function fbm(x, y, z) { return noise(x, y, z) * 0.6 + noise(x * 2.1 + 7, y * 2.1, z * 2.1) * 0.28 + noise(x * 4.3, y * 4.3 + 3, z * 4.3) * 0.12; }

    /* ---------- shapes: the SDFs return a distance and leave the material in `mat` ---------- */
    var mat = 0;   // 0 capsid, 1 tail, 2 fibres, 3 fibre tips / receptors
    function seg(px, py, pz, ax, ay, az, bx, by, bz, r) {
        var dx = bx - ax, dy = by - ay, dz = bz - az, qx = px - ax, qy = py - ay, qz = pz - az;
        var t = clamp((qx * dx + qy * dy + qz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
        qx -= dx * t; qy -= dy * t; qz -= dz * t;
        return Math.sqrt(qx * qx + qy * qy + qz * qz) - r;
    }
    // icosahedron face normals, turned so a vertex (the tail's five-fold axis) lies on x
    var FACES = (function () {
        var p = (1 + Math.sqrt(5)) / 2, V = [], F = [], s = Math.hypot(1, p);
        [[0, 1, p], [0, 1, -p], [0, -1, p], [0, -1, -p]].forEach(function (a) { V.push(a, [a[1], a[2], a[0]], [a[2], a[0], a[1]]); });
        V = V.map(function (v) { return v.map(function (c) { return c / s; }); });
        for (var i = 0; i < 12; i++) for (var j = i + 1; j < 12; j++) for (var k = j + 1; k < 12; k++) {
            var d = function (a, b) { return Math.hypot(V[a][0] - V[b][0], V[a][1] - V[b][1], V[a][2] - V[b][2]); };
            if (d(i, j) < 1.06 && d(j, k) < 1.06 && d(i, k) < 1.06) {
                var n = [0, 1, 2].map(function (q) { return V[i][q] + V[j][q] + V[k][q]; }), l = Math.hypot(n[0], n[1], n[2]);
                F.push(n.map(function (c) { return c / l; }));
            }
        }
        // rotate about z so the vertex (p,0,1)-like axis in the x-y plane meets x
        var v0 = V.filter(function (v) { return Math.abs(v[2]) < 1e-6 && v[0] > 0 && v[1] > 0; })[0], a = -Math.atan2(v0[1], v0[0]), c = Math.cos(a), t = Math.sin(a);
        return F.map(function (n) { return [n[0] * c - n[1] * t, n[0] * t + n[1] * c, n[2]]; });
    })();
    function icosa(x, y, z, r) {
        var m = -9;
        for (var i = 0; i < FACES.length; i++) { var f = FACES[i], d = x * f[0] + y * f[1] + z * f[2]; if (d > m) m = d; }
        return Math.max(m - r * 0.815, (Math.sqrt(x * x + y * y + z * z) - r * 0.985) * 0.9);
    }
    function ring(px, py, pz, x0, x1, r, amp, freq) {   // a ribbed tube along x
        var q = Math.sqrt(py * py + pz * pz), xc = clamp(px, x1, x0), e = Math.abs(px - xc);
        var rr = r + (amp ? amp * Math.cos(px * freq + Math.atan2(pz, py) * 2) : 0);
        var d = q - rr;
        return e > 0 ? Math.sqrt(e * e + Math.max(d, 0) * Math.max(d, 0)) : d * 0.8;
    }
    // fibres: per type, a list of [a, b, radius, material] segments in 3D
    function fan(n, roll, f) { var o = []; for (var i = 0; i < n; i++) { var a = roll + i / n * TAU; f(Math.cos(a), Math.sin(a), o, i); } return o; }
    function legs(base, kneeX, kneeR, footX, footR, r) {
        return function (c, s, o) {
            o.push([base, c * 0.3, s * 0.3, kneeX, c * kneeR, s * kneeR, r, 2]);
            o.push([kneeX, c * kneeR, s * kneeR, footX, c * footR, s * footR, r * 0.9, 2]);
            o.push([footX + 0.22, c * footR * 0.97, s * footR * 0.97, footX, c * footR, s * footR, r * 1.9, 3]);
        };
    }
    var TYPES = {
        // N4: podovirus. A short non-contractile tail with twelve stubby appendages at the collar
        n4: { x0: -1.95, x1: 1.15, y: 1.15, tip: 1.78, head: 0, roll: 0.26,
            tail: function (x, y, z) { return Math.min(ring(x, y, z, -0.75, -1.3, 0.3, 0.02, 20), ring(x, y, z, -1.3, -1.72, 0.17, 0, 0), ring(x, y, z, -0.82, -0.98, 0.42, 0, 0)); },
            legs: fan(12, 0.13, function (c, s, o) { o.push([-0.9, c * 0.36, s * 0.36, -1.24, c * 0.52, s * 0.52, 0.06, 2]); o.push([-1.24, c * 0.52, s * 0.52, -1.42, c * 0.47, s * 0.47, 0.075, 3]); }) },
        // T4: prolate head, contractile sheath, baseplate, six kinked long fibres
        t4: { x0: -3.95, x1: 1.6, y: 2.0, tip: 3.45, head: 0.42, roll: 0.3,
            tail: function (x, y, z) { return Math.min(ring(x, y, z, -0.85, -1.15, 0.16, 0, 0), ring(x, y, z, -1.12, -1.24, 0.36, 0, 0), ring(x, y, z, -1.2, -3.0, 0.25, 0.035, 24), ring(x, y, z, -3.0, -3.22, 0.46, 0, 0), ring(x, y, z, -3.2, -3.45, 0.1, 0, 0)); },
            legs: fan(6, 0.5, legs(-3.08, -2.1, 1.35, -3.7, 1.8, 0.055)) },
        // λ: siphovirus. Long, thin, flexible, non-contractile tail ending in the gpJ fibre
        lambda: { x0: -4.15, x1: 1.15, y: 1.15, tip: 3.9, head: 0, roll: 0.3,
            tail: function (x, y, z) { var b = 0.16 * Math.sin((x + 1) * 1.5); return Math.min(ring(x, y - b, z, -0.85, -3.45, 0.14, 0.022, 26), ring(x, y - b, z, -3.4, -3.62, 0.2, 0, 0)); },
            legs: [[-3.55, 0.1, 0, -3.9, 0.12, 0, 0.05, 3], [-3.45, 0.2, 0, -3.62, 0.52, 0.15, 0.035, 2], [-3.45, 0.02, 0, -3.62, -0.3, -0.12, 0.035, 2]] },
        // ICP1: myovirus. Isometric head, long contractile tail, short fibres
        icp1: { x0: -3.75, x1: 1.15, y: 1.25, tip: 3.3, head: 0, roll: 0.3,
            tail: function (x, y, z) { return Math.min(ring(x, y, z, -0.85, -1.1, 0.18, 0, 0), ring(x, y, z, -1.1, -2.95, 0.27, 0.03, 22), ring(x, y, z, -2.95, -3.12, 0.44, 0, 0)); },
            legs: fan(6, 0.5, legs(-3.02, -2.75, 0.85, -3.4, 1.0, 0.06)) },
        generic: { x0: -3.05, x1: 1.15, y: 1.75, tip: 2.6, head: 0, roll: 0.3,
            tail: function (x, y, z) { return Math.min(ring(x, y, z, -0.85, -1.05, 0.17, 0, 0), ring(x, y, z, -1.05, -2.25, 0.24, 0.03, 24), ring(x, y, z, -2.25, -2.42, 0.42, 0, 0)); },
            legs: fan(6, 0.5, legs(-2.32, -1.6, 1.12, -2.8, 1.5, 0.055)) }
    };
    function phageSDF(T, turn) {
        var L = T.legs, cr = Math.cos(turn), sr = Math.sin(turn);
        return function (x, y, z) {
            var Y = y * cr - z * sr, Z = y * sr + z * cr;
            var hx = T.head ? x - clamp(x, 0, T.head) : x, d = icosa(hx, Y, Z, 1), m = 0;
            if (x < -0.6) {
                var t = T.tail(x, Y, Z); if (t < d) { d = t; m = 1; }
                for (var i = 0; i < L.length; i++) { var s = L[i], q = seg(x, Y, Z, s[0], s[1], s[2], s[3], s[4], s[5], s[6]); if (q < d) { d = q; m = s[7]; } }
            }
            mat = m; return d;
        };
    }
    // IgG: two Fab arms and an Fc stem, each a pair of globular domain pairs, on a thin hinge
    var IGG = (function () {
        var D = [];
        function pair(x, y, z, dx, dy, m) { D.push([x + dx, y + dy, z + 0.1, 0.27, m], [x - dx, y - dy, z - 0.1, 0.27, m]); }
        pair(-0.42, 0, 0, 0, 0.2, 0); pair(-0.92, 0, 0, 0, 0.2, 0);
        [1, -1].forEach(function (s) { pair(0.32, s * 0.42, 0.1 * s, -0.13, s * 0.14, 1); pair(0.72, s * 0.84, 0.16 * s, -0.13, s * 0.14, 3); });
        return D;
    })();
    function iggSDF(x, y, z) {
        var d = 9, m = 0, i, b;
        for (i = 0; i < IGG.length; i++) {
            b = IGG[i]; var q = Math.sqrt((x - b[0]) * (x - b[0]) + (y - b[1]) * (y - b[1]) + (z - b[2]) * (z - b[2])) - b[3];
            var h = clamp(0.5 + 0.5 * (d - q) / 0.13, 0, 1); if (q < d) m = b[4];
            d = d + (q - d) * h - 0.13 * h * (1 - h);
        }
        var g = Math.min(seg(x, y, z, -0.3, 0, 0, 0.2, 0.3, 0.08, 0.07), seg(x, y, z, -0.3, 0, 0, 0.2, -0.3, -0.08, 0.07));
        if (g < d) { d = g; m = 2; }
        mat = m; return d;
    }

    /* ---------- one ray per pixel, straight down z ---------- */
    function march(sdf, x0, x1, yr, zr, px, bump) {
        var w = Math.ceil((x1 - x0) * px) + 4, h = Math.ceil(2 * yr * px) + 4, n = w * h;
        var g = { w: w, h: h, ox: -x0 * px + 2, oy: h / 2, N: new Float32Array(n * 3), A: new Float32Array(n), O: new Float32Array(n), I: new Uint8Array(n) };
        var e = 0.6 / px;
        for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
            var x = (i + 0.5 - g.ox) / px, y = (j + 0.5 - g.oy) / px, z = zr, best = 9, bz = 0, k, d;
            for (k = 0; k < 48 && z > -zr; k++) {
                d = sdf(x, y, z);
                if (d < best) { best = d; bz = z; }
                if (d < 0.004) break;
                z -= Math.max(d, 0.012);
            }
            var a = clamp(1.05 - best * px, 0, 1);
            if (a <= 0) continue;
            z = bz; sdf(x, y, z);
            var id = j * w + i; g.I[id] = mat; g.A[id] = a;
            var nx = sdf(x + e, y, z) - sdf(x - e, y, z), ny = sdf(x, y + e, z) - sdf(x, y - e, z), nz = sdf(x, y, z + e) - sdf(x, y, z - e);
            var l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
            // contact shadow: how much room is there just off the surface
            var o = clamp(sdf(x + nx * 0.12, y + ny * 0.12, z + nz * 0.12) / 0.12, 0, 1) * 0.5 + clamp(sdf(x + nx * 0.35, y + ny * 0.35, z + nz * 0.35) / 0.35, 0, 1) * 0.5;
            if (bump && g.I[id] === 0) {
                var b0 = bump(x, y, z), b1 = bump(x + e, y, z), b2 = bump(x, y + e, z), b3 = bump(x, y, z + e);
                nx -= (b1 - b0) / e; ny -= (b2 - b0) / e; nz -= (b3 - b0) / e;
                l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; o *= 0.72 + 0.28 * clamp(b0 * 14 + 0.5, 0, 1);
            }
            g.N[id * 3] = nx; g.N[id * 3 + 1] = ny; g.N[id * 3 + 2] = Math.max(nz, 0); g.O[id] = o;
        }
        return g;
    }
    // capsomers: domes packed on each capsid face
    function capsomers(head) {
        return function (x, y, z) {
            var X = x; if (head) x -= clamp(x, 0, head);
            var m = -9, f = FACES[0], i;
            for (i = 0; i < FACES.length; i++) { var d = x * FACES[i][0] + y * FACES[i][1] + z * FACES[i][2]; if (d > m) { m = d; f = FACES[i]; } }
            var ux = -f[1], uy = f[0], l = Math.hypot(ux, uy) || 1; ux /= l; uy /= l;
            var vx = -f[2] * uy, vy = f[2] * ux, vz = f[0] * uy - f[1] * ux, s = 21;
            x = X; var a = (x * ux + y * uy) * s, b = (x * vx + y * vy + z * vz) * s;
            return 0.0085 * (Math.cos(a) + Math.cos(a * 0.5 + b * 0.866) + Math.cos(a * 0.5 - b * 0.866));
        };
    }

    /* ---------- light a buffer into a sprite ---------- */
    // key light from the upper left, cool fill from below, and the bright grazing edge an SEM gives
    function light(g, ang, pal, opt) {
        opt = opt || {};
        var c = canvas(g.w, g.h), x = c.getContext('2d'), im = x.createImageData(g.w, g.h), D = im.data;
        var ca = Math.cos(-ang), sa = Math.sin(-ang);
        function rot(v) { return [v[0] * ca - v[1] * sa, v[0] * sa + v[1] * ca, v[2]]; }
        var K = rot([-0.5, -0.62, 0.605]), F = rot([0.55, 0.6, 0.58]), H = rot([-0.28, -0.346, 0.896]);
        for (var i = 0; i < g.A.length; i++) {
            var a = g.A[i]; if (!a) continue;
            var nx = g.N[i * 3], ny = g.N[i * 3 + 1], nz = g.N[i * 3 + 2], p = pal[g.I[i]] || pal[0], o = g.O[i];
            var k = nx * K[0] + ny * K[1] + nz * K[2], f = Math.max(0, nx * F[0] + ny * F[1] + nz * F[2]);
            var s = Math.pow(Math.max(0, nx * H[0] + ny * H[1] + nz * H[2]), p.gloss || 34) * (p.spec == null ? 0.42 : p.spec);
            var rim = Math.pow(1 - nz, 2.6), dif = Math.pow(Math.max(0, k * 0.88 + 0.12), 1.25) * 1.12, amb = 0.055 + 0.05 * nz;
            var lit = (dif + amb) * (0.35 + 0.65 * o), T = g.T ? g.T[i] : 1, em = p.glow || 0;
            for (var q = 0; q < 3; q++) {
                var b = p.c[q] / 255; b *= b;                                   // into linear light
                var v = b * T * (lit + em) + b * f * 0.2 * o * (q === 2 ? 1.35 : q ? 1 : 0.75) + s * o + rim * (0.16 + b * 0.55) * (0.4 + 0.6 * o);
                D[i * 4 + q] = 255 * Math.sqrt(v / (1 + v * 0.32) * 1.12);
            }
            var al = a;
            if (opt.glass != null) al = a * clamp(opt.glass + (1 - opt.glass) * Math.pow(1 - nz, 1.7) * 1.15 + s * 0.8 + (p.solid || 0), 0, 1);
            D[i * 4 + 3] = 255 * al;
        }
        x.putImageData(im, 0, 0);
        return opt.blur ? blur(c, opt.blur) : c;
    }
    // out-of-focus copy: shrink, then let the browser's smoothing spread it back out (works where ctx.filter doesn't)
    function blur(c, r) {
        var pad = Math.ceil(r * 2.5), w = c.width + pad * 2, h = c.height + pad * 2, a = canvas(w, h), x = a.getContext('2d');
        x.drawImage(c, pad, pad);
        var im = x.getImageData(0, 0, w, h), d = im.data, n = w * h, i, k;
        for (i = 0; i < n; i++) { k = d[i * 4 + 3] / 255; d[i * 4] *= k; d[i * 4 + 1] *= k; d[i * 4 + 2] *= k; }
        var buf = new Float32Array(d), tmp = new Float32Array(buf.length), R = Math.max(1, Math.round(r));
        function pass(src, dst, len, step, lines, lstep) {
            for (var L = 0; L < lines; L++) for (var ch = 0; ch < 4; ch++) {
                var o = L * lstep * 4 + ch, sum = 0, j;
                for (j = -R; j <= R; j++) sum += j >= 0 && j < len ? src[o + j * step * 4] : 0;
                for (j = 0; j < len; j++) { dst[o + j * step * 4] = sum / (2 * R + 1); sum += (j + R + 1 < len ? src[o + (j + R + 1) * step * 4] : 0) - (j - R >= 0 ? src[o + (j - R) * step * 4] : 0); }
            }
        }
        for (k = 0; k < 2; k++) { pass(buf, tmp, w, 1, h, w); pass(tmp, buf, h, w, w, 1); }
        for (i = 0; i < n; i++) { k = buf[i * 4 + 3] / 255 || 1; d[i * 4] = buf[i * 4] / k; d[i * 4 + 1] = buf[i * 4 + 1] / k; d[i * 4 + 2] = buf[i * 4 + 2] / k; d[i * 4 + 3] = buf[i * 4 + 3]; }
        x.putImageData(im, 0, 0); a.pad = pad;
        return a;
    }

    /* ---------- caches ---------- */
    var bufs = {}, sprites = {};
    function cached(store, key, make) { return store[key] || (store[key] = make()); }
    var SIZES = [6, 9, 13, 18, 26, 38, 56, 90, 140, 220];
    function bucket(px) { for (var i = 0; i < SIZES.length; i++) if (px <= SIZES[i] * 1.08) return SIZES[i]; return SIZES[SIZES.length - 1]; }
    function bin(a) { return ((Math.round(a / TAU * BINS) % BINS) + BINS) % BINS; }
    function shade(c, k) { return [c[0] * k, c[1] * k, c[2] * k]; }
    function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
    M.mix = mix;
    function stamp(ctx, s, g, k, x, y, ang, alpha, sx) {
        var p = s.pad || 0;
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        if (alpha != null) ctx.globalAlpha *= alpha;
        ctx.drawImage(s, -(g.ox + p) * k, -(g.oy + p) * k, s.width * k, s.height * k);
        ctx.restore();
    }

    var GOLD = [244, 196, 48];
    M.phage = function (ctx, type, x, y, ang, R, o) {
        o = o || {};
        var T = TYPES[type] || TYPES.generic, S = bucket(Math.max(R, o.bake || 0) * M.dpr), v = (o.v || 0) % 3, tint = o.tint || GOLD, tip = o.tip || null, b = bin(ang);
        var g = cached(bufs, type + S + '/' + v, function () { return march(phageSDF(T, T.roll + v * 0.21), T.x0, T.x1, T.y, 1.9, S, S > 11 ? capsomers(T.head) : null); });
        var bl = o.blur ? Math.max(1, Math.round(o.blur * S / R)) : 0;
        var s = cached(sprites, type + S + '/' + v + b + tint + tip + (o.ghost ? 'g' : '') + bl, function () {
            return light(g, b / BINS * TAU, [
                { c: tint, spec: 0.35 }, { c: shade(mix(tint, [190, 178, 160], 0.45), 0.92), spec: 0.3 },
                { c: mix(tint, [225, 214, 196], 0.5), spec: 0.25, solid: 0.5 }, { c: tip || mix(tint, [255, 255, 255], 0.25), spec: 0.3, glow: tip ? 0.7 : 0, solid: 1 }
            ], { glass: o.ghost ? 0.1 : null, blur: bl });
        });
        var off = o.at === 'tip' ? T.tip * R : 0;
        stamp(ctx, s, g, R / S, x + Math.cos(ang) * off, y + Math.sin(ang) * off, ang, o.alpha);
    };
    M.tip = function (type) { return (TYPES[type] || TYPES.generic).tip; };

    M.igg = function (ctx, x, y, ang, R, o) {
        o = o || {};
        var S = bucket(R * M.dpr), b = bin(ang), tint = o.tint || [178, 150, 246];
        var g = cached(bufs, 'igg' + S, function () { return march(iggSDF, -1.35, 1.2, 1.35, 0.7, S, function (x, y, z) { return 0.028 * noise(x * 9 + 5, y * 9, z * 9); }); });
        var s = cached(sprites, 'igg' + S + '/' + b + tint, function () {
            return light(g, b / BINS * TAU, [{ c: shade(tint, 0.8) }, { c: tint }, { c: shade(tint, 0.6) }, { c: mix(tint, [255, 150, 190], 0.55), glow: 0.25 }]);
        });
        stamp(ctx, s, g, R / S, x, y, ang, o.alpha);
    };

    /* ---------- cells: a capsule is exact, so no marching ---------- */
    // baked at half-length HB and radius 1; drawn in three slices so any length is seamless
    var HB = 1.5;
    function rodBuffer(S, v, dots) {
        var w = Math.ceil((HB + 1.12) * 2 * S) + 4, h = Math.ceil(2.24 * S) + 4, n = w * h, e = 0.05;
        var g = { w: w, h: h, ox: w / 2, oy: h / 2, N: new Float32Array(n * 3), A: new Float32Array(n), O: new Float32Array(n), I: new Uint8Array(n), T: new Float32Array(n) };
        var sd = v * 17.3 + 2;
        function skin(x, y, z) {   // wrinkled outer membrane
            var a = fbm(x * 2.6 + sd, y * 4.4, z * 4.4), r = 1 - Math.abs(2 * noise(x * 3.4 + sd, y * 7, z * 7 + 9) - 1);
            return a * 0.15 + r * r * 0.03;
        }
        for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
            var x = (i + 0.5 - g.ox) / S, y = (j + 0.5 - g.oy) / S, qx = x - clamp(x, -HB, HB), r = Math.hypot(qx, y), id = j * w + i;
            var a = clamp((1 - r) * S + 0.5, 0, 1); if (!a) continue;
            var nz = Math.sqrt(Math.max(0, 1 - r * r)), nx = qx, ny = y, z = nz, b0 = skin(x, y, z), m = 0;
            nx -= (skin(x + e, y, z) - b0) / e; ny -= (skin(x, y + e, z) - b0) / e; var nzz = nz - (skin(x, y, z + e) - b0) / e;
            var o = 0.62 + 0.75 * clamp(b0 * 6.5, 0, 0.55);
            if (dots) {   // receptors standing on the surface: nearest jittered lattice point
                var f = dots.f, X = Math.floor(x * f), Y = Math.floor(y * f), Z = Math.floor(z * f), bd = 9, bx = 0, by = 0, bz = 0;
                for (var p = -1; p < 2; p++) for (var q = -1; q < 2; q++) for (var s = -1; s < 2; s++) {
                    if (hash(X + p + v * 31, Y + q, Z + s + 5) > dots.p) continue;
                    var cx = X + p + 0.08 + 0.84 * hash(X + p, Y + q + 11, Z + s), cy = Y + q + 0.08 + 0.84 * hash(X + p + 3, Y + q, Z + s), cz = Z + s + 0.08 + 0.84 * hash(X + p, Y + q, Z + s + 7);
                    var lx = clamp(cx / f, -HB, HB), L = Math.hypot(cx / f - lx, cy / f, cz / f);
                    if (L < 0.75) continue;                       // keep only points that sit near the surface
                    cx = lx + (cx / f - lx) / L; cy = cy / f / L; cz = cz / f / L;
                    var dd = Math.hypot(x - cx, y - cy, z - cz);
                    if (dd < bd) { bd = dd; bx = x - cx; by = y - cy; bz = z - cz; }
                }
                if (bd < dots.r) { m = 3; nx = nx * 0.35 + bx / dots.r; ny = ny * 0.35 + by / dots.r; nzz = nz * 0.75 + bz / dots.r; o = 1; }
                else if (bd < dots.r * 1.6) o *= 0.55 + 0.45 * (bd / dots.r - 1) / 0.6;
            }
            var l = Math.hypot(nx, ny, nzz) || 1;
            g.N[id * 3] = nx / l; g.N[id * 3 + 1] = ny / l; g.N[id * 3 + 2] = Math.max(0, nzz / l);
            g.A[id] = a; g.O[id] = o * (0.55 + 0.45 * smooth(nz * 1.6)); g.I[id] = m; g.T[id] = 0.78 + 0.5 * b0 * 2.2;
        }
        return g;
    }
    // receptor looks: how densely they sit and how far they stand out
    var DOTS = { lps: { f: 6.4, p: 0.5, r: 0.058 }, ompc: { f: 4.4, p: 0.3, r: 0.085 }, lamb: { f: 3.1, p: 0.24, r: 0.125 }, nfra: { f: 2.3, p: 0.24, r: 0.165 }, pili: { f: 3, p: 0.2, r: 0.08 } };
    M.rod = function (ctx, x, y, ang, h, r, o) {
        o = o || {};
        var S = bucket(Math.max(r, o.bake || 0) * M.dpr), v = (o.v || 0) % 3, la = o.light == null ? ang : o.light, b = bin(la), tint = o.tint || [150, 160, 112], rec = o.rec || '';
        var g = cached(bufs, 'rod' + S + '/' + v + rec, function () { return rodBuffer(S, v, DOTS[rec]); });
        var bl = o.blur ? Math.max(1, Math.round(o.blur * S / r)) : 0;
        var s = cached(sprites, 'rod' + S + '/' + v + rec + b + tint + o.dot + o.glass + bl, function () {
            return light(g, b / BINS * TAU, [{ c: tint, spec: o.glass == null ? 0.2 : 0.5, gloss: 26 }, 0, 0, { c: o.dot || tint, glow: 0.45, spec: 0.5, solid: 0.6 }], { glass: o.glass, blur: bl });
        });
        var k = r / S, p = s.pad || 0, W = s.width, H = s.height, src = s, dw = W * k;
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        if (o.alpha != null) ctx.globalAlpha *= o.alpha;
        if (Math.abs(h / r - HB) < 0.45) dw *= (h / r + 1) / (HB + 1);   // close enough: a slight stretch
        else {
            // otherwise keep the ends round and stretch only the middle, joined on whole pixels so no seam shows
            var cut = Math.round(1.12 * S) + 2 + p, m = Math.round(2 * h / k);
            if (!scratch) scratch = canvas(8, 8);
            src = scratch; src.width = cut * 2 + m; src.height = H;
            var q = src.getContext('2d');
            q.drawImage(s, 0, 0, cut, H, 0, 0, cut, H);
            if (m) q.drawImage(s, cut, 0, W - 2 * cut, H, cut, 0, m, H);
            q.drawImage(s, W - cut, 0, cut, H, cut + m, 0, cut, H);
            dw = src.width * k;
        }
        ctx.drawImage(src, 0, 0, src.width, H, -dw / 2, -H / 2 * k, dw, H * k);
        ctx.restore();
    };
    var scratch = null;

    /* ---------- a macrophage: ruffled membrane over a soft body ---------- */
    M.macrophage = function (ctx, x, y, ang, R, t) {
        var S = bucket(R * M.dpr);
        var g = cached(bufs, 'mac' + S, function () {
            function ridge(x, y, z) { var a = 1 - Math.abs(2 * noise(x * 2.3 + 4, y * 2.3, z * 2.3) - 1), b = 1 - Math.abs(2 * noise(x * 5.2, y * 5.2 + 8, z * 5.2) - 1); return a * a * 0.16 + b * b * 0.07; }
            return march(function (x, y, z) {
                var a = Math.atan2(y, x), l = Math.hypot(x, y, z * 1.25) || 1;
                mat = 0;
                return (l - 0.86 - Math.min(1, (x * x + y * y) * 1.6) * (0.12 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 7 + z * 4)) - ridge(x / l, y / l, z / l)) * 0.62;
            }, -1.35, 1.35, 1.35, 1.2, S, function (x, y, z) { return 0.05 * fbm(x * 7, y * 7, z * 7); });
        });
        var b = bin(ang), s = cached(sprites, 'mac' + S + '/' + b, function () { return light(g, b / BINS * TAU, [{ c: [206, 84, 92], spec: 0.3, gloss: 20 }]); });
        // filopodia feeling ahead of it
        ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round';
        for (var i = 0; i < 13; i++) {
            var a = i / 13 * TAU + ang * 0.6, w = Math.sin(t * 1.7 + i * 2.1), L = R * (1.28 + 0.2 * w), bend = 0.16 * Math.sin(t * 1.1 + i);
            ctx.strokeStyle = 'rgba(176,74,84,' + (0.55 + 0.2 * w).toFixed(2) + ')'; ctx.lineWidth = R * 0.085;
            ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * 0.8, Math.sin(a) * R * 0.8);
            ctx.quadraticCurveTo(Math.cos(a) * R * 1.1, Math.sin(a) * R * 1.1, Math.cos(a + bend) * L, Math.sin(a + bend) * L); ctx.stroke();
        }
        ctx.restore();
        stamp(ctx, s, g, R / S, x, y, ang);
    };

    /* ---------- light and small debris ---------- */
    M.glow = function (ctx, x, y, r, c, a) {
        if (a <= 0 || r <= 0) return;
        var s = cached(sprites, 'glow' + c, function () {
            var k = canvas(128, 128), q = k.getContext('2d'), gr = q.createRadialGradient(64, 64, 0, 64, 64, 64), t = 'rgba(' + c.map(Math.round).join() + ',';
            [[0, 1], [0.15, 0.78], [0.35, 0.4], [0.6, 0.13], [0.8, 0.035], [1, 0]].forEach(function (p) { gr.addColorStop(p[0], t + p[1] + ')'); });
            q.fillStyle = gr; q.fillRect(0, 0, 128, 128); return k;
        });
        ctx.save(); ctx.globalAlpha *= Math.min(1, a); ctx.drawImage(s, x - r, y - r, r * 2, r * 2); ctx.restore();
    };
    // a torn, curled sheet of envelope: ragged edges, lit on its outer face
    M.shard = function (ctx, x, y, ang, r, len, c, a) {
        if (a <= 0) return;
        var n = 14, i, u, k = Math.round(len * 1000), T = r * 0.2;
        function rag(i, q) { return (hash(i, k, q) - 0.5) * r * 0.11; }
        ctx.save(); ctx.translate(x - Math.cos(ang) * r, y - Math.sin(ang) * r); ctx.rotate(ang); ctx.globalAlpha *= a;
        ctx.beginPath();
        for (i = 0; i <= n; i++) { u = (i / n * 2 - 1) * len; ctx.lineTo(Math.cos(u) * (r + rag(i, 1) * 0.4), Math.sin(u) * (r + rag(i, 1) * 0.4)); }
        for (i = n; i >= 0; i--) { u = (i / n * 2 - 1) * len; var w = T * Math.sqrt(Math.max(0, 1 - Math.pow(i / n * 2 - 1, 2))) + rag(i, 2); ctx.lineTo(Math.cos(u) * (r - w), Math.sin(u) * (r - w)); }
        ctx.closePath();
        var g = ctx.createRadialGradient(0, 0, r - T * 1.2, 0, 0, r * 1.02);
        g.addColorStop(0, 'rgba(' + shade(c, 0.3).map(Math.round).join() + ',0.5)'); g.addColorStop(0.7, 'rgba(' + shade(c, 0.6).map(Math.round).join() + ',0.85)');
        g.addColorStop(1, 'rgba(' + mix(c, [255, 255, 255], 0.3).map(Math.round).join() + ',0.95)');
        ctx.fillStyle = g; ctx.fill(); ctx.restore();
    };
    // a small ball (a lipid head, a droplet, a bead of protein)
    M.ball = function (ctx, x, y, r, c) {
        var s = cached(sprites, 'ball' + c, function () {
            var k = canvas(32, 32), q = k.getContext('2d'), g = q.createRadialGradient(11, 10, 1, 16, 16, 15.5);
            g.addColorStop(0, 'rgb(' + mix(c, [255, 255, 255], 0.65).map(Math.round).join() + ')'); g.addColorStop(0.4, 'rgb(' + c.map(Math.round).join() + ')'); g.addColorStop(1, 'rgb(' + shade(c, 0.28).map(Math.round).join() + ')');
            q.fillStyle = g; q.beginPath(); q.arc(16, 16, 15, 0, TAU); q.fill(); return k;
        });
        ctx.drawImage(s, x - r, y - r, r * 2, r * 2);
    };
    // a globular enzyme with an active-site cleft facing +x; open 0..1 opens the cleft
    M.enzyme = function (ctx, x, y, ang, R, open, tint) {
        var S = bucket(R * M.dpr), k = Math.round(open * 4), b = bin(ang);
        var g = cached(bufs, 'enz' + S + k, function () {
            var half = 0.05 + k * 0.13, c = Math.cos(half), n = Math.sin(half);
            return march(function (x, y, z) {
                mat = 0;
                var l = Math.sqrt(x * x + y * y + z * z), d = l - 0.9 - 0.13 * Math.sin(x * 5 + 1) * Math.sin(y * 5.5) * Math.cos(z * 5);
                var cut = c * Math.abs(y) - n * (x - 0.05);            // the cleft: a wedge
                if (-cut + 0.03 > d) mat = 1;
                return Math.max(d, -cut + 0.03) * 0.8;
            }, -1.2, 1.2, 1.2, 1.2, S, function (x, y, z) { return 0.04 * noise(x * 6, y * 6 + 3, z * 6); });
        });
        var s = cached(sprites, 'enz' + S + k + '/' + b + tint, function () { return light(g, b / BINS * TAU, [{ c: tint, spec: 0.4 }, { c: mix(tint, [255, 90, 60], 0.45), glow: 0.25 }]); });
        stamp(ctx, s, g, R / S, x, y, ang);
    };
    // a bundle of flagella, beating as a travelling wave
    M.flagella = function (ctx, x, y, ang, L, amp, t, w, col) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (var f = 0; f < 3; f++) {
            ctx.lineWidth = w * (f ? 0.7 : 1); ctx.beginPath();
            for (var i = 0; i <= 22; i++) { var u = i / 22, py = Math.sin(u * 11 - t * 9 + f * 0.5) * amp * Math.min(1, u * 3) + (f - 1) * amp * 0.5 * (1 - u); i ? ctx.lineTo(u * L * (1 - f * 0.12), py) : ctx.moveTo(0, py); }
            ctx.stroke();
        }
        ctx.restore();
    };
    return M;
})();
