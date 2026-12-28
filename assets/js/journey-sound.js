/* journey-sound.js — the soundtrack for journey.html, made in the browser.
 *
 * Nothing is downloaded and nothing plays until the reader presses a sound
 * button. One slow palm-wine groove (100 bpm, C major) runs through the page;
 * each chapter brings its own instruments and place: surf at Cape Coast, the
 * talking drum, wind in Texas, a loom, a lab at night, fontomfrom. The mix
 * follows whichever picture is nearest the middle of the screen. */
(function () {
    'use strict';
    var AC = window.AudioContext || window.webkitAudioContext;
    var STEP = 0.15, BAR = 2.4;                                  // 16 steps to a bar; the drum pictures loop on the same bar
    function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
    function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }

    var MIX = {   // which layers play in each chapter
        voyage: { wind: 0.30, pad: 0.55, guitar: 0.50, kal: 0.30 },
        coast:  { waves: 1.00, guitar: 0.62, bass: 0.45, mel: 0.30 },
        drum:   { talk: 1.00, bell: 0.35, shak: 0.45, bass: 0.40 },
        texas:  { wind: 0.60, crick: 0.35, guitar: 0.70, pad: 0.30, mel: 0.25 },
        lin:    { deep: 0.62, pad: 0.40, kal: 0.16 },
        kente:  { kal: 0.80, loom: 0.55, bass: 0.40, pad: 0.25 },
        curve:  { pad: 0.40, kal: 0.42, bass: 0.35, hum: 0.50 },
        flag:   { drums: 1.00, bell: 0.50, shak: 0.50, guitar: 0.55, bass: 0.55, mel: 0.60 },
        road:   { engine: 0.40, guitar: 0.72, bass: 0.65, shak: 0.50, bell: 0.28, mel: 0.52, pad: 0.25 }
    };
    var LAYERS = ['waves', 'wind', 'crick', 'deep', 'hum', 'engine', 'pad', 'guitar', 'kal', 'bass', 'bell', 'shak', 'talk', 'drums', 'loom', 'mel'];
    // the tune: C, F, C, G, one bar each
    var CHORD = [[60, 64, 67, 72], [60, 65, 69, 72], [55, 64, 67, 72], [59, 62, 67, 74]], ROOT = [36, 41, 36, 43];
    var PICK = [0, -1, 2, -1, 1, 2, -1, 3, -1, 2, 0, -1, 3, -1, 2, 1];
    var TUNE = [{ 0: 76, 3: 79, 6: 81, 10: 79 }, { 0: 77, 3: 81, 6: 84, 10: 81 }, { 0: 79, 4: 76, 8: 74, 11: 72 }, { 2: 74, 5: 76, 8: 79, 12: 71 }];
    var KAL = { 0: 3, 3: 1, 5: 2, 8: 0, 10: 3, 13: 2 }, BELL = [0, 3, 6, 10, 12];
    var TALK = { 2: [250, 190], 5: [180, 260], 7: [260, 205], 11: [170, 285] };       // the strikes seen in Fig 2, pitch bent by the squeeze
    var TALL = [0, 3, 6, 10, 12], SHORT = [2, 5, 8, 11, 14, 15];                       // the strikes seen in Fig 8

    function Engine(ctx) {
        var sr = ctx.sampleRate, bus = {}, plucks = {}, master = ctx.createGain(), comp = ctx.createDynamicsCompressor(), wet = ctx.createConvolver(), send = ctx.createGain();
        comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = 0.006; comp.release.value = 0.2; master.gain.value = 0.0001;
        var lim = ctx.createDynamicsCompressor(); lim.threshold.value = -7; lim.ratio.value = 20; lim.knee.value = 0; lim.attack.value = 0.001; lim.release.value = 0.09;
        master.connect(comp); comp.connect(lim); lim.connect(ctx.destination);
        function noise(sec, brown) { var b = ctx.createBuffer(1, sr * sec, sr), d = b.getChannelData(0), l = 0, i; for (i = 0; i < d.length; i++) { var w = Math.random() * 2 - 1; l = (l + 0.02 * w) / 1.02; d[i] = brown ? l * 3.5 : w; } for (i = 0; i < 2000; i++) { var k = i / 2000; d[i] = d[i] * k + d[d.length - 2000 + i] * (1 - k); } return b; }
        var white = noise(3), brown = noise(5, true), ir = ctx.createBuffer(2, sr * 1.7, sr);
        [0, 1].forEach(function (c) { var d = ir.getChannelData(c), l = 0; for (var i = 0; i < d.length; i++) { l += ((Math.random() * 2 - 1) - l) * 0.45; d[i] = l * Math.pow(1 - i / d.length, 2.8); } });
        wet.buffer = ir; send.gain.value = 0.34; send.connect(wet); wet.connect(master);
        LAYERS.forEach(function (n) { var g = bus[n] = ctx.createGain(); g.gain.value = 0; g.connect(master); if (!/engine|hum|deep|bass/.test(n)) g.connect(send); });

        function loop(buf, type, f, q, dest, gain) { var s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = buf; s.loop = true; s.loopEnd = buf.duration - 2000 / sr; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = gain; s.connect(b); b.connect(g); g.connect(dest); s.start(0, Math.random() * 2); return { f: b.frequency, g: g.gain }; }
        function env(dest, t, peak, a, d) { var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(dest); return g; }
        function osc(type, f, t, len, dest, f2, glide) { var o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + (glide || len)); o.connect(dest); o.start(t); o.stop(t + len + 0.05); }
        function hiss(t, len, type, f, q, peak, dest) { var s = ctx.createBufferSource(), b = ctx.createBiquadFilter(); s.buffer = white; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(env(dest, t, peak, 0.002, len)); s.start(t, Math.random() * 2, len + 0.1); }
        // places that hold a sound: surf, wind, a room, a road
        var surf = loop(brown, 'lowpass', 420, 0.3, bus.waves, 0.5), wash = loop(white, 'bandpass', 1500, 0.35, bus.waves, 0.02), breeze = loop(brown, 'bandpass', 520, 0.8, bus.wind, 0.9), gust = loop(white, 'bandpass', 900, 1.4, bus.wind, 0.03);
        loop(brown, 'lowpass', 140, 0.7, bus.engine, 0.22); loop(brown, 'lowpass', 190, 0.7, bus.deep, 0.10); loop(brown, 'lowpass', 260, 0.5, bus.hum, 0.08);
        function drone(f, type, g, dest) { var o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.value = f; a.gain.value = g; o.connect(a); a.connect(dest); o.start(); }
        drone(60, 'sine', 0.05, bus.hum); drone(120, 'sine', 0.018, bus.hum); drone(65.4, 'sine', 0.10, bus.deep); drone(98.3, 'sine', 0.05, bus.deep); drone(43, 'triangle', 0.22, bus.engine); drone(86.7, 'triangle', 0.07, bus.engine);

        function pluck(m) {   // a plucked string: a burst of noise going round a short delay
            if (plucks[m]) return plucks[m];
            var f = hz(m), N = Math.round(sr / f), len = Math.floor(sr * 1.9), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0), r = new Float32Array(N), i, l = 0, k = 0;
            for (i = 0; i < N; i++) { l += ((Math.random() * 2 - 1) - l) * 0.55; r[i] = l; } var damp = Math.pow(0.001, 1 / (f * 1.9));
            for (i = 0; i < len; i++) { var n = (k + 1) % N, v = r[k]; r[k] = damp * (0.5 * v + 0.5 * r[n]); d[i] = v * Math.min(1, (len - i) / 3000); k = n; }
            return (plucks[m] = b);
        }
        function string(m, t, v, dest, pan) { var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = pluck(m); g.gain.value = v; s.connect(g); if (ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(dest); } else g.connect(dest); s.start(t); }
        function tine(m, t, v) { var f = hz(m); osc('sine', f, t, 1.3, env(bus.kal, t, v, 0.003, 1.2)); osc('sine', f * 2.01, t, 0.5, env(bus.kal, t, v * 0.22, 0.002, 0.4)); osc('sine', f * 5.4, t, 0.12, env(bus.kal, t, v * 0.16, 0.001, 0.09)); }
        function skin(t, f, v, len, dest) { osc('sine', f * 1.7, t, len, env(dest, t, v, 0.002, len), f, 0.05); hiss(t, 0.035, 'bandpass', f * 9, 0.8, v * 0.5, dest); }
        var self = { ctx: ctx, bus: bus, master: master, mix: null };

        self.step = function (n, t) {   // everything that falls on one sixteenth
            var s = n % 16, bar = Math.floor(n / 16) % 4, ch = CHORD[bar], mx = self.mix || {}, hum = (Math.random() - 0.5) * 0.008, i; t = Math.max(t, ctx.currentTime) + 0.004;
            if (mx.guitar && PICK[s] >= 0) string(ch[PICK[s]], t + Math.abs(hum), 0.42 + (s % 4 === 0 ? 0.10 : 0), bus.guitar, -0.35);
            if (mx.mel && TUNE[bar][s]) { string(TUNE[bar][s], t, 0.52, bus.mel, 0.35); string(TUNE[bar][s] - (bar === 1 ? 4 : 3), t + 0.012, 0.24, bus.mel, 0.45); }
            if (mx.bass && (s === 0 || s === 6 || s === 10)) { var bm = ROOT[bar] + (s === 6 ? 7 : s === 10 ? 12 : 0); osc('triangle', hz(bm), t, 0.5, env(bus.bass, t, 0.34, 0.006, 0.45)); osc('sine', hz(bm), t, 0.5, env(bus.bass, t, 0.30, 0.006, 0.45)); }
            if (mx.kal && KAL[s] != null) tine(ch[KAL[s]] + 12, t, 0.24);
            if (mx.pad && s === 0) ch.slice(0, 3).forEach(function (m, j) { var g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.075, t + 0.9); g.gain.linearRampToValueAtTime(0.0001, t + BAR + 0.9); g.connect(bus.pad); osc('triangle', hz(m) * (1 + (j - 1) * 0.002), t, BAR + 0.9, g); osc('sine', hz(m - 12), t, BAR + 0.9, g); });
            if (mx.bell && BELL.indexOf(s) >= 0) { osc('square', 587 * (s % 6 ? 1 : 1.5), t, 0.2, env(bus.bell, t, 0.035, 0.001, 0.17)); osc('sine', 1610, t, 0.25, env(bus.bell, t, 0.05, 0.001, 0.22)); }
            if (mx.shak && s % 2 === 0) hiss(t, s % 4 ? 0.05 : 0.09, 'highpass', 5200, 0.5, s % 4 ? 0.07 : 0.11, bus.shak);
            if (mx.talk && TALK[s]) { var k = TALK[s]; osc('sine', k[0], t, 0.42, env(bus.talk, t, 0.5, 0.003, 0.38), k[1], 0.2); osc('triangle', k[0] * 1.5, t, 0.2, env(bus.talk, t, 0.12, 0.002, 0.15), k[1] * 1.5, 0.2); hiss(t, 0.03, 'bandpass', 1900, 0.7, 0.3, bus.talk); }
            if (mx.drums) { if (TALL.indexOf(s) >= 0) skin(t, s === 0 ? 74 : 92, s === 0 ? 0.75 : 0.5, 0.42, bus.drums); if (SHORT.indexOf(s) >= 0) skin(t, s % 5 ? 168 : 205, 0.3, 0.2, bus.drums); }
            if (mx.loom && (s === 0 || s === 8)) { hiss(t, 0.05, 'bandpass', 780, 2, 0.5, bus.loom); hiss(t + 0.13, 0.04, 'bandpass', 1250, 2.5, 0.3, bus.loom); }
            if (mx.crick && s % 8 < 3) for (i = 0; i < 3; i++) osc('sine', 4300 + bar * 40, t + i * 0.035, 0.02, env(bus.crick, t + i * 0.035, 0.02, 0.004, 0.018));
            if (mx.deep && (s === 0 || s === 3)) osc('sine', 58, t, 0.4, env(bus.deep, t, s ? 0.16 : 0.26, 0.015, 0.34), 42, 0.2);
        };
        // surf timed to the picture: a roller breaks every 5.2 s
        self.air = function (t, sceneT) {
            var u = ((sceneT * 1.15 + 2.2) % 6) / 1.15, P = 6 / 1.15, w = u < 3.4 ? Math.exp(-u / 1.15) : Math.pow((u - 3.4) / (P - 3.4), 2.2), h = u < 0.35 ? u / 0.35 : Math.exp(-(u - 0.35) / 1.3);
            surf.g.linearRampToValueAtTime(0.16 + 0.50 * w, t + 0.1); surf.f.linearRampToValueAtTime(260 + 620 * w, t + 0.1); wash.g.linearRampToValueAtTime(0.012 + 0.10 * h, t + 0.1); wash.f.linearRampToValueAtTime(900 + 2300 * h, t + 0.1);
            var g = 0.5 + 0.5 * Math.sin(sceneT * 0.55) * Math.sin(sceneT * 0.23 + 1); breeze.f.linearRampToValueAtTime(330 + 420 * g, t + 0.1); breeze.g.linearRampToValueAtTime(0.4 + 0.8 * g, t + 0.1); gust.g.linearRampToValueAtTime(0.01 + 0.03 * g, t + 0.1);
        };
        self.to = function (name, t, sec) { var m = self.mix = MIX[name] || MIX.lin; LAYERS.forEach(function (n) { var g = bus[n].gain; if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t); else g.cancelScheduledValues(t); g.setTargetAtTime(m[n] || 0, t, (sec || 1.4) / 3); }); };
        self.hit = function (what, t) {   // answers to a click
            var i, d = master;
            if (what === 'dock') { osc('sine', 300, t, 0.2, env(d, t, 0.3, 0.004, 0.18), 520, 0.1); [72, 79].forEach(function (m, j) { osc('sine', hz(m), t + 0.7 + j * 0.09, 0.9, env(d, t + 0.7 + j * 0.09, 0.09, 0.02, 0.8)); }); }
            if (what === 'burst') { osc('sine', 60, t, 0.95, env(d, t, 0.14, 0.85, 0.1), 210, 0.95); skin(t + 0.95, 52, 0.5, 0.7, d); hiss(t + 0.95, 0.9, 'lowpass', 1500, 0.5, 0.3, d); for (i = 0; i < 22; i++) osc('sine', 500 + Math.random() * 1300, t + 1.0 + Math.random() * 1.5, 0.1, env(d, t + 1.0 + i * 0.065, 0.05, 0.003, 0.08)); }
            if (what === 'leap') { osc('triangle', 260, t, 0.4, env(d, t, 0.16, 0.01, 0.36), 900, 0.3); [84, 88, 91].forEach(function (m, j) { osc('sine', hz(m), t + 0.62 + j * 0.06, 0.4, env(d, t + 0.62 + j * 0.06, 0.09, 0.003, 0.35)); }); }
            if (what === 'run') {   // keys, then the curve itself as a rising and falling note
                for (i = 0; i < 26; i++) hiss(t + i * 0.08 + Math.random() * 0.02, 0.018, 'bandpass', 2400 + Math.random() * 1600, 1.2, 0.2, d);
                var o = ctx.createOscillator(), g = ctx.createGain(), a = t + 2.3; o.type = 'triangle'; o.frequency.setValueAtTime(196, a); o.frequency.exponentialRampToValueAtTime(784, a + 2.28); o.frequency.exponentialRampToValueAtTime(130, a + 3.3); g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(0.09, a + 0.2); g.gain.setValueAtTime(0.09, a + 2.9); g.gain.linearRampToValueAtTime(0.0001, a + 3.7); o.connect(g); g.connect(d); g.connect(send); o.start(a); o.stop(a + 3.8);
                skin(a + 2.28, 80, 0.5, 0.4, d); [72, 76, 79, 84].forEach(function (m, j) { osc('sine', hz(m), t + 6.2 + j * 0.09, 0.7, env(d, t + 6.2 + j * 0.09, 0.1, 0.003, 0.65)); });
            }
        };
        return self;
    }

    var api = window.JourneySound = { on: false, Engine: Engine, time: function () { return 0; }, hit: function () {} };
    if (!AC) return;
    var eng = null, timer = 0, next = 0, base = 0, scene = '', btns = [];
    function current() { return window.JourneyScenes && window.JourneyScenes.active() || { name: 'voyage', t: 0 }; }
    function pump() {
        var c = eng.ctx, a = current();
        if (a.name !== scene) { scene = a.name; eng.to(scene, c.currentTime); }
        if (c.currentTime - (base + next * STEP) > 0.5) next = Math.ceil((c.currentTime - base) / STEP);       // woke from a pause: skip, don't cram
        while (base + next * STEP < c.currentTime + 0.22) { eng.step(next, base + next * STEP); next++; }
        eng.air(c.currentTime, a.t);
    }
    function set(on) {
        if (on && !eng) { try { eng = Engine(new AC()); } catch (e) { return; } base = eng.ctx.currentTime + 0.1; }
        if (!eng) return;
        api.on = on; clearInterval(timer);
        var g = eng.master.gain, t = eng.ctx.currentTime; g.cancelScheduledValues(t);
        if (on) { eng.ctx.resume(); scene = ''; g.setTargetAtTime(0.8, t, 0.25); timer = setInterval(pump, 60); pump(); }
        else { g.setTargetAtTime(0, t, 0.12); setTimeout(function () { if (!api.on) eng.ctx.suspend(); }, 700); }
        btns.forEach(function (b) { b.setAttribute('aria-pressed', on); if (b.dataset.words) b.querySelector('span').textContent = on ? 'Sound is on' : 'Play with sound'; });
    }
    api.time = function () { return eng ? eng.ctx.currentTime - base : 0; };
    api.hit = function (w) { if (api.on) eng.hit(w, eng.ctx.currentTime + 0.02); };
    document.addEventListener('visibilitychange', function () { if (!eng || !api.on) return; if (document.hidden) { clearInterval(timer); eng.ctx.suspend(); } else { eng.ctx.resume(); timer = setInterval(pump, 60); } });

    var ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path class="snd-wave" d="M16.5 8.5a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12"/><path class="snd-off" d="M17 9.5l5 5M22 9.5l-5 5"/></svg>';
    function button(cls, words) { var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.innerHTML = ICON + (words ? '<span>Play with sound</span>' : ''); if (words) b.dataset.words = 1; else { b.setAttribute('aria-label', 'Sound'); b.title = 'Sound on or off'; } b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', function () { set(!api.on); }); btns.push(b); return b; }
    var tt = document.getElementById('themeToggle'), cta = document.querySelector('.intro-cta');
    if (tt) tt.parentNode.insertBefore(button('theme-toggle snd'), tt);
    if (cta) cta.insertBefore(button('snd-play', true), cta.firstChild);
})();
