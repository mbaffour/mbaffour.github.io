/* ==============================================================
   TAILFIBER — playable mini-game v2
   Real-phage character select, duration choice, 4 receptors,
   difficulty levels, stats tracking, biology results screen,
   virtual joystick for touch. The particles and cells are drawn by micro.js.
=============================================================== */
(function() {
    const wrap = document.getElementById('tfWrap');
    if (!wrap) return;
    const canvas = document.getElementById('tfCanvas');
    const ctx = canvas.getContext('2d');
    const Mi = window.Micro;
    const overlay = document.getElementById('tfOverlay');
    const overlayCard = document.getElementById('tfOverlayCard');
    const scoreEl = document.getElementById('tfScore');
    const lysesEl = document.getElementById('tfLyses');
    const timeEl  = document.getElementById('tfTime');
    const timeLabelEl = document.getElementById('tfTimeLabel');
    const hpFill  = document.getElementById('tfHpFill');
    const levelEl = document.getElementById('tfLevel');
    const pauseBtn = document.getElementById('tfPauseBtn');
    const fullBtn = document.getElementById('tfFullBtn');
    const fiberBtns = document.querySelectorAll('.tf-fiber-btn');
    const toast   = document.getElementById('tfToast');
    const joystick = document.getElementById('tfJoystick');
    const joyThumb = document.getElementById('tfJoyThumb');
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const RECEPTORS = {
        lps:  { name: 'LPS',  color: '#f4c430', glow: 'rgba(244,196,48,0.45)' },
        ompc: { name: 'OmpC', color: '#4cc97d', glow: 'rgba(76,201,125,0.45)' },
        lamb: { name: 'LamB', color: '#ff6b8a', glow: 'rgba(255,107,138,0.45)' },
        pili: { name: 'Pili', color: '#4cb8ff', glow: 'rgba(76,184,255,0.45)' },
        nfra: { name: 'NfrA', color: '#c084fc', glow: 'rgba(192,132,252,0.45)' }
    };
    const FIBER_KEYS = ['lps', 'ompc', 'lamb', 'pili'];

    // Phage characters — each with real-biology flavor
    const PHAGES = {
        generic: {
            name: 'φ-Generic', short: 'Generic',
            preferred: 'lps',
            speed: 1.0, hpMax: 100, burstBonus: 0, immuneRes: 1.0,
            bonus: '', lore: 'A versatile coliphage — no specialty, balanced stats. Good for learning.'
        },
        t4: {
            name: 'T4', short: 'T4',
            preferred: 'lps',
            speed: 0.95, hpMax: 110, burstBonus: 30, immuneRes: 0.9,
            bonus: 'Long tail fibers reversibly bind LPS; short tail fibers lock in at the baseplate.',
            lore: 'T4: large myovirus with contractile tail. Long tail fibers recognize LPS on E. coli; irreversible binding follows at the baseplate. Big, tough, hard to miss.'
        },
        lambda: {
            name: 'λ (Lambda)', short: 'λ',
            preferred: 'lamb',
            speed: 1.15, hpMax: 85, burstBonus: 10, immuneRes: 1.0,
            bonus: 'J-protein tip targets LamB (maltoporin); fast and precise adsorption.',
            lore: 'Lambda: temperate siphovirus. The J-protein at the tail tip binds LamB (maltoporin) on E. coli K-12. Fast, surgical, and sometimes goes lysogenic.'
        },
        n4: {
            name: 'N4', short: 'N4',
            preferred: 'nfra',
            speed: 0.9, hpMax: 100, burstBonus: 80, immuneRes: 1.0,
            bonus: 'Binds NfrA — a rare outer membrane receptor. Lysis-inhibited: bigger burst per lyse.',
            lore: 'N4: podovirus that uses NfrA on the outer membrane of E. coli as its primary receptor. Delays lysis to maximize burst size — each lyse scores bigger.'
        },
        icp1: {
            name: 'ICP1', short: 'ICP1',
            preferred: 'lps',
            speed: 1.10, hpMax: 95, burstBonus: 20, immuneRes: 0.65,
            bonus: 'Targets O-antigen (LPS) on V. cholerae. Anti-CRISPR genes cut immune damage.',
            lore: 'ICP1: myovirus that infects Vibrio cholerae O1 by binding the O-antigen of LPS. Carries anti-CRISPR genes — takes less damage from host defenses.'
        }
    };
    const LYSE = 0.42;   // seconds from a good dock to the burst
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    Object.values(RECEPTORS).forEach(r => { r.rgb = rgb(r.color); });
    const PHAGE_KEYS = ['generic', 't4', 'lambda', 'n4', 'icp1'];

    const DURATIONS = [
        { key: 30,   label: '30s' },
        { key: 60,   label: '1 min' },
        { key: 120,  label: '2 min' },
        { key: 300,  label: '5 min' },
        { key: 0,    label: '∞' }
    ];

    const TIPS = [
        'Match your tail fiber color to the receptor on the bacterium.',
        'Y-shapes are antibodies — neutralize on contact.',
        'Press 1/2/3/4 (or tap) to swap tail fiber type.',
        'Red blobs are macrophages — they engulf and damage you.',
        'Each correct dock = +100, +HP regen, and burst progeny.',
        'Level up every 30s — more receptor variety, faster antibodies.'
    ];

    /* ===== Sound and touch =====
       Every sound is synthesised with Web Audio (no files to load), and the
       context is only created inside the Play click, so nothing plays before
       the visitor asks. Haptics use navigator.vibrate (Android), or on iOS,
       which has no vibrate, the tap a native switch control gives when it
       toggles (iOS 18+). Both can be switched off; the choice is remembered. */
    function pref(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v === '1'; } catch (e) { return d; } }
    function savePref(k, v) { try { localStorage.setItem(k, v ? '1' : '0'); } catch (e) {} }
    const isIOS = /iP(hone|ad|od)/.test(navigator.platform) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const canVibrate = typeof navigator.vibrate === 'function';
    // desktop Chrome has navigator.vibrate but nothing to vibrate, so only offer haptics on touch screens
    const canHaptic = (canVibrate && matchMedia('(pointer: coarse)').matches) || isIOS;
    let soundOn = pref('tf-sound', true);
    let hapticsOn = pref('tf-haptics', true);

    const sfx = (function () {
        let ac = null, out = null, noiseBuf = null;
        function ensure() {
            if (ac) { if (ac.state === 'suspended') ac.resume(); return true; }
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return false;
            ac = new AC();
            const comp = ac.createDynamicsCompressor();
            comp.threshold.value = -14; comp.ratio.value = 4;
            out = ac.createGain(); out.gain.value = 0.55;
            out.connect(comp); comp.connect(ac.destination);
            noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.6, ac.sampleRate);
            const d = noiseBuf.getChannelData(0);
            for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
            return true;
        }
        function live() { return soundOn && ac && ac.state === 'running'; }
        // one enveloped oscillator, optionally gliding to another pitch
        function tone(freq, dur, opt = {}) {
            if (!live()) return;
            const t = ac.currentTime + (opt.at || 0);
            const o = ac.createOscillator(), g = ac.createGain();
            o.type = opt.type || 'sine';
            o.frequency.setValueAtTime(freq, t);
            if (opt.to) o.frequency.exponentialRampToValueAtTime(opt.to, t + dur);
            const v = opt.vol ?? 0.3;
            g.gain.setValueAtTime(0.0001, t);
            g.gain.exponentialRampToValueAtTime(v, t + (opt.attack || 0.006));
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            o.connect(g); g.connect(out);
            o.start(t); o.stop(t + dur + 0.02);
        }
        // a burst of filtered noise: splashes, thuds, whooshes
        function noise(dur, opt = {}) {
            if (!live()) return;
            const t = ac.currentTime + (opt.at || 0);
            const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
            s.buffer = noiseBuf;
            f.type = opt.filter || 'bandpass';
            f.frequency.setValueAtTime(opt.freq || 1200, t);
            if (opt.to) f.frequency.exponentialRampToValueAtTime(opt.to, t + dur);
            f.Q.value = opt.q || 1.2;
            g.gain.setValueAtTime(opt.vol ?? 0.25, t);
            g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
            s.connect(f); f.connect(g); g.connect(out);
            s.start(t); s.stop(t + dur + 0.02);
        }
        // a major pentatonic, so a long combo climbs and never sours
        const PENTA = [0, 2, 4, 7, 9];
        function note(step) { const o = Math.floor(step / 5), n = PENTA[step % 5]; return 392 * Math.pow(2, o + n / 12); }
        return {
            unlock: ensure,
            start()  { noise(0.5, { freq: 300, to: 2400, q: 0.8, vol: 0.18 }); tone(392, 0.12, { type: 'triangle', vol: 0.2, at: 0.18 }); tone(587, 0.18, { type: 'triangle', vol: 0.2, at: 0.28 }); },
            dock(combo) {
                const f = note(Math.min(combo, 14));
                tone(f, 0.16, { type: 'triangle', vol: 0.32 });
                tone(f * 2, 0.1, { type: 'sine', vol: 0.12, at: 0.03 });
                // the lysis: a wet splash, then progeny popping out
                noise(0.4, { freq: 2600, to: 400, q: 0.9, vol: 0.24, at: LYSE });
                for (let i = 0; i < 6; i++) tone(900 + Math.random() * 1400, 0.05, { vol: 0.07, at: LYSE + 0.05 + i * 0.035 + Math.random() * 0.02 });
            },
            wrong()  { tone(180, 0.18, { type: 'square', to: 90, vol: 0.13 }); noise(0.08, { freq: 400, q: 2, vol: 0.12 }); },
            hurt()   { tone(220, 0.22, { type: 'sawtooth', to: 70, vol: 0.16 }); noise(0.18, { freq: 900, to: 200, vol: 0.2 }); },
            engulf() { tone(90, 0.4, { type: 'sine', to: 45, vol: 0.45 }); noise(0.35, { filter: 'lowpass', freq: 500, to: 120, vol: 0.3 }); },
            warn()   { tone(660, 0.12, { type: 'square', vol: 0.09 }); tone(494, 0.16, { type: 'square', vol: 0.09, at: 0.15 }); },
            fiber(i) { tone(1100 + i * 180, 0.045, { type: 'sine', vol: 0.14 }); },
            level()  { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.22, at: i * 0.08 })); },
            beat()   { tone(70, 0.12, { vol: 0.35 }); tone(62, 0.12, { vol: 0.28, at: 0.16 }); },
            pause()  { tone(523, 0.08, { vol: 0.12 }); tone(392, 0.1, { vol: 0.12, at: 0.07 }); },
            resume() { tone(392, 0.08, { vol: 0.12 }); tone(523, 0.1, { vol: 0.12, at: 0.07 }); },
            win()    { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.2, at: i * 0.09 })); },
            lose()   { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.28, { type: 'triangle', vol: 0.2, at: i * 0.13 })); },
            best()   { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.12, { type: 'sine', vol: 0.16, at: 0.55 + i * 0.06 })); }
        };
    })();

    const haptic = (function () {
        let label = null;
        function iosTap() {
            if (!label) {
                label = document.createElement('label');
                label.setAttribute('aria-hidden', 'true');
                label.style.cssText = 'position:fixed;left:-200px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
                const sw = document.createElement('input');
                sw.type = 'checkbox'; sw.setAttribute('switch', ''); sw.tabIndex = -1;
                label.appendChild(sw); document.body.appendChild(label);
            }
            const had = document.activeElement;
            label.click();
            // clicking a label focuses its control; hand focus straight back to the game
            if (had && had !== document.activeElement && had.focus) had.focus({ preventScroll: true });
        }
        return function (pattern) {
            if (!hapticsOn) return;
            if (!canHaptic) return;
            if (canVibrate) { try { navigator.vibrate(pattern); } catch (e) {} return; }
            if (!isIOS) return;
            // iOS gives one fixed tick per toggle: play each "on" segment of the pattern as a tick
            const arr = Array.isArray(pattern) ? pattern : [pattern];
            let t = 0;
            for (let i = 0; i < arr.length; i += 2) { setTimeout(iosTap, t); t += arr[i] + (arr[i + 1] || 0); }
        };
    })();
    const BUZZ = { dock: 18, combo: [14, 30, 22], wrong: 45, hurt: [70, 40, 70], engulf: [160, 60, 90], fiber: 8, level: [20, 50, 20, 50, 40], warn: [30, 80, 30], beat: [35, 120, 25], over: [120, 70, 220] };

    let W, H, dpr, U = 1, backdrop = null;
    let lysing = [], fragments = [], stuck = [], motes = null, clockT = 0;
    let state = 'setup'; // setup | playing | paused | over
    let player, bacteria, antibodies, macrophages, particles;
    let score, hp, lyses, missed, neutralized, macHits, dockAttempts, timeLeft, elapsed;
    let level = 1;
    let chosenPhage = 'generic';
    let chosenDuration = 60;
    let spawnT, abSpawnT, macSpawnT, tipT, tipIdx, levelT;
    let lastT = 0, rafId = null;
    const keys = {};
    const pointer = { x: 0, y: 0, active: false };
    const joy = { active: false, dx: 0, dy: 0, cx: 0, cy: 0 };
    let currentFiber = 'lps';
    let shakeT = 0;
    let combo = 0, comboT = 0, bestCombo = 0, beatT = 0, floats = [];
    const soundBtn = document.getElementById('tfSoundBtn');
    const hapticBtn = document.getElementById('tfHapticBtn');

    function resize() {
        dpr = Math.min(2, devicePixelRatio || 1);
        const r = canvas.getBoundingClientRect();
        W = r.width; H = r.height;
        canvas.width = W * dpr; canvas.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        Mi.dpr = Math.min(2, dpr);
        U = Math.max(0.8, Math.min(1.45, Math.sqrt(W * H) / 540));   // drawn size follows the field
        backdrop = null;
        if (state !== 'playing' && W) render();
    }

    function rand(min, max) { return min + Math.random() * (max - min); }
    function dist2(a, b) { const dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy; }

    // ===== Entities =====
    function makePlayer() {
        const p = PHAGES[chosenPhage];
        return {
            x: W / 2, y: H / 2,
            vx: 0, vy: 0,
            size: 11 * U,
            speed: 0.42 * p.speed,
            friction: 0.92,
            rot: -Math.PI / 2, ang: Math.PI / 2,
            invuln: 0
        };
    }
    function activeReceptorsForLevel() {
        // Level 1: 3 receptors. Level 2: add Pili. Level 3+: add NfrA.
        if (level === 1) return ['lps', 'ompc', 'lamb'];
        if (level === 2) return ['lps', 'ompc', 'lamb', 'pili'];
        return ['lps', 'ompc', 'lamb', 'pili', 'nfra'];
    }
    const TOP = () => Math.min(W < 480 ? 165 : 130, H * 0.3), LOW = () => Math.min(105, H * 0.22);
    function makeBacterium() {
        const margin = 60;
        let x = rand(margin, W - margin);
        let y = rand(TOP(), H - LOW());   // clear of the HUD and the fiber buttons
        // not on top of the player or another cell, if there is room elsewhere
        for (let k = 0; k < 14 && ((player && Math.hypot(x - player.x, y - player.y) < 110 * U) || bacteria.some(b => Math.hypot(x - b.x, y - b.y) < 85 * U)); k++) { x = rand(margin, W - margin); y = rand(TOP(), H - LOW()); }
        const pool = activeReceptorsForLevel();
        const receptor = pool[Math.floor(Math.random() * pool.length)];
        return {
            x, y,
            vx: rand(-0.06, 0.06),
            vy: rand(-0.06, 0.06),
            len: rand(66, 80) * U,
            rad: 15 * U,
            v: Math.floor(Math.random() * 3), age: 0,
            rot: rand(0, Math.PI * 2),
            rotSpeed: rand(-0.002, 0.002),
            receptor,
            pulse: 0,
            hp: 1
        };
    }
    function makeAntibody() {
        const side = Math.floor(Math.random() * 4);
        let x, y, vx, vy;
        const sp = rand(0.30, 0.55) * (1 + (level - 1) * 0.18);
        if (side === 0)      { x = -20;     y = rand(0, H); vx = sp;  vy = rand(-0.1, 0.1); }
        else if (side === 1) { x = W + 20;  y = rand(0, H); vx = -sp; vy = rand(-0.1, 0.1); }
        else if (side === 2) { x = rand(0, W); y = -20;     vx = rand(-0.1, 0.1); vy = sp; }
        else                 { x = rand(0, W); y = H + 20;  vx = rand(-0.1, 0.1); vy = -sp; }
        return { x, y, vx, vy, size: 11 * U, rot: rand(0, Math.PI * 2), rotSpeed: rand(-0.02, 0.02) };
    }
    function makeMacrophage() {
        const x = Math.random() < 0.5 ? -40 : W + 40;
        const y = rand(40, H - 40);
        return { x, y, vx: 0, vy: 0, size: 30 * U, speed: 0.16 + level * 0.02, wobble: 0 };
    }
    function makeParticle(x, y, color, opts = {}) {
        return {
            x, y,
            vx: opts.vx ?? rand(-1.2, 1.2),
            vy: opts.vy ?? rand(-1.2, 1.2),
            size: opts.size ?? rand(2, 4),
            color,
            life: opts.life ?? rand(0.6, 1.2),
            age: 0,
            kind: opts.kind || 'spark',
            ang: rand(0, Math.PI * 2), spin: rand(-5, 5), v: Math.floor(Math.random() * 3), rgb: opts.rgb
        };
    }

    // ===== UI helpers =====
    function showToast(msg, ms = 2500) {
        toast.textContent = msg;
        toast.classList.add('show');
        clearTimeout(showToast._t);
        showToast._t = setTimeout(() => toast.classList.remove('show'), ms);
    }
    function setFiber(key) {
        if (key !== currentFiber) { sfx.fiber(Object.keys(RECEPTORS).indexOf(key)); haptic(BUZZ.fiber); }
        currentFiber = key;
        fiberBtns.forEach(b => b.classList.toggle('active', b.dataset.fiber === currentFiber));
        showToast(`Tail fiber: ${RECEPTORS[key].name}`, 1200);
    }
    function updateHP() {
        const pct = Math.max(0, (hp / PHAGES[chosenPhage].hpMax) * 100);
        hpFill.style.width = pct + '%';
        hpFill.classList.toggle('low', pct < 50);
        hpFill.classList.toggle('critical', pct < 25);
    }
    function setLevel(n) {
        if (level === n) return;
        level = n;
        levelEl.textContent = `LVL ${n}`;
        levelEl.classList.add('bump');
        sfx.level(); haptic(BUZZ.level);
        setTimeout(() => levelEl.classList.remove('bump'), 600);
        const msgs = {
            2: 'Level 2 — Type IV pili emerge. Faster antibodies.',
            3: 'Level 3 — NfrA receptors appear. Macrophages on patrol.',
            4: 'Level 4 — Maximum immune pressure.'
        };
        if (msgs[n]) showToast(msgs[n], 2800);
    }

    // ===== Screens (overlay content swap) =====
    function renderSetup() {
        const p = PHAGES[chosenPhage];
        overlayCard.innerHTML = `
            <div class="tf-setup">
                <h4 class="tf-setup-title">TailFiber</h4>
                <div class="tf-setup-sub">A scientifically-grounded phage simulator</div>

                <div class="tf-setup-group">
                    <label class="tf-setup-label">Pick your phage</label>
                    <div class="tf-phage-grid">
                        ${PHAGE_KEYS.map(k => `
                            <button class="tf-phage-opt ${k === chosenPhage ? 'active' : ''}" data-phage="${k}">
                                <span class="tf-phage-name">${PHAGES[k].short}</span>
                                <span class="tf-phage-stat">${PHAGES[k].preferred.toUpperCase()}</span>
                            </button>
                        `).join('')}
                    </div>
                    <div class="tf-phage-lore" id="tfPhageLore">${p.lore}</div>
                </div>

                <div class="tf-setup-group">
                    <label class="tf-setup-label">Duration</label>
                    <div class="tf-dur-grid">
                        ${DURATIONS.map(d => `
                            <button class="tf-dur-opt ${d.key === chosenDuration ? 'active' : ''}" data-dur="${d.key}">${d.label}</button>
                        `).join('')}
                    </div>
                </div>

                <div class="tf-overlay-keys">
                    <span><kbd>↑↓←→</kbd> move</span>
                    <span><kbd>1</kbd>–<kbd>5</kbd> fiber</span>
                    <span><kbd>P</kbd> pause</span>
                    <span><kbd>M</kbd> sound</span>
                </div>

                <div class="tf-feel">
                    <button type="button" class="tf-feel-opt" data-feel="sound" aria-pressed="${soundOn}">${soundOn ? '🔊' : '🔇'} Sound</button>
                    ${canHaptic ? `<button type="button" class="tf-feel-opt" data-feel="haptics" aria-pressed="${hapticsOn}">📳 Haptics</button>` : ''}
                </div>

                <button class="tf-btn-play" id="tfPlay">▶ Play</button>
            </div>
        `;

        // Wire up
        overlayCard.querySelectorAll('.tf-phage-opt').forEach(btn => {
            btn.addEventListener('click', () => {
                chosenPhage = btn.dataset.phage;
                overlayCard.querySelectorAll('.tf-phage-opt').forEach(b => b.classList.toggle('active', b.dataset.phage === chosenPhage));
                document.getElementById('tfPhageLore').textContent = PHAGES[chosenPhage].lore;
            });
        });
        overlayCard.querySelectorAll('.tf-dur-opt').forEach(btn => {
            btn.addEventListener('click', () => {
                chosenDuration = parseInt(btn.dataset.dur, 10);
                overlayCard.querySelectorAll('.tf-dur-opt').forEach(b => b.classList.toggle('active', parseInt(b.dataset.dur, 10) === chosenDuration));
            });
        });
        overlayCard.querySelectorAll('.tf-feel-opt').forEach(btn => {
            btn.addEventListener('click', () => { btn.dataset.feel === 'sound' ? toggleSound() : toggleHaptics(); });
        });
        document.getElementById('tfPlay').addEventListener('click', startGame);
    }

    /* the toggles live in two places (the HUD and the setup card); keep them in step */
    function syncFeel() {
        if (soundBtn) { soundBtn.textContent = soundOn ? '🔊' : '🔇'; soundBtn.setAttribute('aria-pressed', soundOn); soundBtn.setAttribute('aria-label', soundOn ? 'Sound on' : 'Sound off'); }
        if (hapticBtn) { hapticBtn.hidden = !canHaptic; hapticBtn.setAttribute('aria-pressed', hapticsOn); hapticBtn.classList.toggle('off', !hapticsOn); hapticBtn.setAttribute('aria-label', hapticsOn ? 'Haptics on' : 'Haptics off'); }
        overlayCard.querySelectorAll('.tf-feel-opt').forEach(b => {
            const on = b.dataset.feel === 'sound' ? soundOn : hapticsOn;
            b.setAttribute('aria-pressed', on);
            if (b.dataset.feel === 'sound') b.textContent = (on ? '🔊' : '🔇') + ' Sound';
        });
    }
    function toggleSound() {
        soundOn = !soundOn; savePref('tf-sound', soundOn); syncFeel();
        if (soundOn) { sfx.unlock(); sfx.fiber(2); }
        showToast(soundOn ? 'Sound on' : 'Sound off', 1000);
    }
    function toggleHaptics() {
        hapticsOn = !hapticsOn; savePref('tf-haptics', hapticsOn); syncFeel();
        if (hapticsOn) haptic(BUZZ.dock);
        showToast(hapticsOn ? 'Haptics on' : 'Haptics off', 1000);
    }

    function renderPaused() {
        overlayCard.innerHTML = `
            <h4 class="tf-overlay-title">Paused</h4>
            <p class="tf-overlay-text">Take a breath. Press <kbd>P</kbd> or click resume.</p>
            <button class="tf-btn-play" id="tfResume">▶ Resume</button>
            <button class="tf-btn-secondary" id="tfQuit" style="margin-top:0.5rem">↺ Quit run</button>
        `;
        document.getElementById('tfResume').addEventListener('click', resumeGame);
        document.getElementById('tfQuit').addEventListener('click', () => {
            state = 'setup';
            renderSetup();
        });
    }

    function renderResults() {
        const acc = dockAttempts > 0 ? Math.round((lyses / dockAttempts) * 100) : 0;
        const timePlayed = chosenDuration === 0
            ? `${Math.floor(elapsed)}s survived`
            : `${chosenDuration - Math.ceil(timeLeft)}s of ${chosenDuration}s`;
        const p = PHAGES[chosenPhage];
        const bestKey = `tf-best-${chosenPhage}-${chosenDuration}`;
        let best = 0; try { best = parseInt(localStorage.getItem(bestKey), 10) || 0; } catch (e) {}
        const isBest = score > 0 && score > best;
        if (isBest) { try { localStorage.setItem(bestKey, score); } catch (e) {} }

        // Educational explanation tuned to playstyle
        let bio;
        if (lyses === 0) {
            bio = `<strong>Adsorption failed</strong>. In real phage biology, this is what happens when the tail fibers can't recognize a host receptor. <strong>${p.short}</strong> prefers <strong>${RECEPTORS[p.preferred].name}</strong> — try keeping that fiber active and looking for matching bacteria.`;
        } else if (acc >= 80 && lyses >= 5) {
            bio = `<strong>High adsorption efficiency.</strong> ${lyses} successful dockings at ${acc}% accuracy means your tail fibers recognized the right receptors quickly — the kind of specificity that gives real phages narrow but devastating host ranges.`;
        } else if (missed > lyses) {
            bio = `<strong>Receptor mismatch.</strong> You attempted to dock on the wrong receptor more often than not. In nature this would just be a bounce — phage tail fibers are specific to one or two host molecules (LPS, OmpC, LamB, pili).`;
        } else if (neutralized >= 4) {
            bio = `<strong>Heavy neutralization.</strong> ${neutralized} antibody hits — IgG and IgM antibodies coat phages and prevent adsorption. Phage therapy in vivo has to contend with this.`;
        } else {
            bio = `<strong>Solid run.</strong> ${lyses} successful lyses with ${neutralized} antibody hits. ${p.short} ${p.bonus || 'kept docking despite the immune barriers'}.`;
        }

        overlayCard.innerHTML = `
            <h4 class="tf-overlay-title">${lyses >= 15 ? 'Phage Therapy Success' : lyses >= 8 ? 'Productive Infection' : 'Run Complete'}</h4>
            <p class="tf-overlay-text">${p.short} · ${timePlayed}</p>
            <p class="tf-best ${isBest ? 'new' : ''}">${isBest ? '★ New best score!' : `Best with ${p.short} at this length: ${best}`}</p>

            <div class="tf-results-grid">
                <div class="tf-result-cell"><span class="tf-result-key">Score</span><span class="tf-result-val">${score}</span></div>
                <div class="tf-result-cell"><span class="tf-result-key">Lyses</span><span class="tf-result-val">${lyses}</span></div>
                <div class="tf-result-cell"><span class="tf-result-key">Accuracy</span><span class="tf-result-val">${acc}%</span></div>
                <div class="tf-result-cell"><span class="tf-result-key">Mismatched docks</span><span class="tf-result-val">${missed}</span></div>
                <div class="tf-result-cell"><span class="tf-result-key">Antibody hits</span><span class="tf-result-val">${neutralized}</span></div>
                <div class="tf-result-cell"><span class="tf-result-key">Macrophage hits</span><span class="tf-result-val">${macHits}</span></div>
                <div class="tf-result-cell"><span class="tf-result-key">Best chain</span><span class="tf-result-val">×${bestCombo}</span></div>
            </div>

            <div class="tf-bio-explain">${bio}</div>

            <div class="tf-result-actions">
                <button class="tf-btn-play" id="tfReplay">▶ Play again</button>
                <button class="tf-btn-secondary" id="tfChange">↺ Change phage</button>
            </div>
        `;
        document.getElementById('tfReplay').addEventListener('click', startGame);
        if (isBest) sfx.best();
        document.getElementById('tfChange').addEventListener('click', () => {
            state = 'setup';
            renderSetup();
        });
    }

    // ===== Game lifecycle =====
    function startGame() {
        sfx.unlock(); sfx.start(); haptic(BUZZ.dock);
        player = makePlayer();
        const p = PHAGES[chosenPhage];
        bacteria = []; antibodies = []; macrophages = []; particles = [];
        lysing = []; fragments = []; stuck = [];
        score = 0; hp = p.hpMax; lyses = 0;
        missed = 0; neutralized = 0; macHits = 0; dockAttempts = 0;
        timeLeft = chosenDuration; elapsed = 0;
        level = 1;
        combo = 0; comboT = 0; bestCombo = 0; beatT = 0; floats = [];
        spawnT = 0; abSpawnT = 2; macSpawnT = 28;
        tipT = 5; tipIdx = 0; levelT = 30;
        currentFiber = p.preferred;
        fiberBtns.forEach(b => b.classList.toggle('active', b.dataset.fiber === currentFiber));
        updateHP();
        levelEl.textContent = 'LVL 1';
        scoreEl.textContent = '0';
        lysesEl.textContent = '0';
        timeLabelEl.textContent = chosenDuration === 0 ? 'TIME' : 'TIME';
        timeEl.textContent = chosenDuration === 0 ? '0' : chosenDuration;
        for (let i = 0; i < 4; i++) bacteria.push(makeBacterium());
        state = 'playing';
        overlay.classList.add('hidden');
        wrap.focus();
        lastT = performance.now();
        if (rafId) cancelAnimationFrame(rafId);
        tick(lastT);
    }
    function endGame() {
        state = 'over';
        if (lyses >= 8) sfx.win(); else sfx.lose();
        haptic(BUZZ.over);
        renderResults();
        overlay.classList.remove('hidden');
    }
    function pauseGame() {
        if (state !== 'playing') return;
        state = 'paused';
        sfx.pause();
        renderPaused();
        overlay.classList.remove('hidden');
    }
    function resumeGame() {
        state = 'playing';
        sfx.resume();
        overlay.classList.add('hidden');
        lastT = performance.now();
        tick(lastT);
    }

    function hurt(amount, source) {
        if (player.invuln > 0) return;
        const p = PHAGES[chosenPhage];
        const actual = amount * p.immuneRes;
        hp = Math.max(0, hp - actual);
        player.invuln = 0.6;
        wrap.classList.add('hurt');
        shakeT = 0.25;
        setTimeout(() => wrap.classList.remove('hurt'), 320);
        if (source === 'antibody') { neutralized++; sfx.hurt(); haptic(BUZZ.hurt); }
        else if (source === 'macrophage') { macHits++; sfx.engulf(); haptic(BUZZ.engulf); }
        if (combo >= 3) showToast(`Chain broken at ×${combo}`, 1200);
        combo = 0; comboT = 0;
        updateHP();
        if (hp <= 0) endGame();
    }

    // ===== Update loop =====
    function update(dt) {
        elapsed += dt;

        // Time
        if (chosenDuration > 0) {
            timeLeft -= dt;
            if (timeLeft <= 0) { timeLeft = 0; endGame(); return; }
            timeEl.textContent = Math.ceil(timeLeft);
        } else {
            timeEl.textContent = Math.floor(elapsed);
        }

        // Level progression every 30s
        levelT -= dt;
        if (levelT <= 0) {
            setLevel(level + 1);
            levelT = 30;
        }

        // Player input
        let dx = 0, dy = 0;
        if (keys['ArrowLeft']  || keys['a'] || keys['A']) dx -= 1;
        if (keys['ArrowRight'] || keys['d'] || keys['D']) dx += 1;
        if (keys['ArrowUp']    || keys['w'] || keys['W']) dy -= 1;
        if (keys['ArrowDown']  || keys['s'] || keys['S']) dy += 1;
        if (pointer.active) {
            const px = pointer.x - player.x;
            const py = pointer.y - player.y;
            const d = Math.hypot(px, py);
            if (d > 8) { dx += px / d; dy += py / d; }
        }
        if (joy.active) {
            dx += joy.dx;
            dy += joy.dy;
        }
        const mag = Math.hypot(dx, dy);
        if (mag > 0) {
            dx /= mag; dy /= mag;
            player.vx += dx * player.speed;
            player.vy += dy * player.speed;
        }
        player.vx *= player.friction;
        player.vy *= player.friction;
        player.x += player.vx;
        player.y += player.vy;
        const m = player.size;
        if (player.x < m) { player.x = m; player.vx *= -0.4; }
        if (player.x > W - m) { player.x = W - m; player.vx *= -0.4; }
        if (player.y < m) { player.y = m; player.vy *= -0.4; }
        if (player.y > H - m) { player.y = H - m; player.vy *= -0.4; }
        if (Math.abs(player.vx) > 0.05 || Math.abs(player.vy) > 0.05) {
            player.rot = Math.atan2(player.vy, player.vx);
        }
        // the tail leads, and swings round to face a cell that is close enough to dock
        let face = player.rot, near = 90 * U;
        bacteria.forEach(b => { const d = Math.hypot(b.x - player.x, b.y - player.y); if (d < near) { near = d; face = Math.atan2(b.y - player.y, b.x - player.x); } });
        const turn = Math.atan2(Math.sin(face + Math.PI - player.ang), Math.cos(face + Math.PI - player.ang));
        player.ang += turn * Math.min(1, dt * 11);
        player.invuln = Math.max(0, player.invuln - dt);

        // Bacteria: drift, gentle attraction toward player when near
        bacteria.forEach(b => {
            b.x += b.vx; b.y += b.vy; b.rot += b.rotSpeed; b.pulse += dt * 2;
            if (b.x < 20 || b.x > W - 20) b.vx *= -1;
            if (b.y < TOP()) b.vy = Math.abs(b.vy); else if (b.y > H - LOW()) b.vy = -Math.abs(b.vy);
            const px = player.x - b.x, py = player.y - b.y;
            const d = Math.hypot(px, py);
            if (d < 70 && d > 0) {
                b.vx += (px / d) * 0.004;
                b.vy += (py / d) * 0.004;
            }
            // Collision
            b.age += dt;
            // distance to the rod's surface, so the phage docks wherever it touches
            const hl = Math.max(0, b.len / 2 - b.rad), bc = Math.cos(b.rot), bs = Math.sin(b.rot);
            const along = Math.max(-hl, Math.min(hl, px * bc + py * bs));
            const sx = b.x + along * bc, sy = b.y + along * bs;
            if (Math.hypot(player.x - sx, player.y - sy) < player.size * 0.8 + b.rad) {
                dockAttempts++;
                if (b.receptor === currentFiber) {
                    const p = PHAGES[chosenPhage];
                    const burstBase = 100;
                    // docks in quick succession build a chain; a longer chain multiplies the burst
                    combo = comboT > 0 ? combo + 1 : 1; comboT = 3.2;
                    bestCombo = Math.max(bestCombo, combo);
                    const mult = combo >= 6 ? 3 : combo >= 3 ? 2 : 1;
                    const gain = (burstBase + p.burstBonus) * mult;
                    score += gain;
                    floats.push({ x: b.x, y: b.y - 14, text: '+' + gain, sub: mult > 1 ? `×${mult} chain` : '', color: RECEPTORS[b.receptor].color, age: 0, life: 1.1 });
                    sfx.dock(combo); haptic(combo >= 3 ? BUZZ.combo : BUZZ.dock);
                    if (combo === 3) showToast('Chain ×2: keep docking!', 1400);
                    if (combo === 6) showToast('Chain ×3: burst frenzy!', 1600);
                    lyses++;
                    scoreEl.textContent = score;
                    lysesEl.textContent = lyses;
                    hp = Math.min(p.hpMax, hp + 6); updateHP();
                    const burstCount = 18 + Math.min(20, Math.floor(p.burstBonus / 5));
                    lysing.push({ b, t: 0, n: burstCount, along, th: Math.atan2(player.y - sy, player.x - sx) - b.rot });
                    b.hp = 0;
                    if (lyses === 3) showToast('Tip: swap fibers with 1/2/3/4.', 2400);
                    if (lyses === 6) showToast('Tip: avoid the Y-shaped antibodies.', 2400);
                    if (lyses === 10) showToast('Excellent adsorption efficiency!', 2400);
                } else {
                    missed++;
                    const a = Math.atan2(player.y - sy, player.x - sx);
                    player.vx += Math.cos(a) * 2.2;
                    player.vy += Math.sin(a) * 2.2;
                    if (player.invuln <= 0) {
                        showToast(`Wrong fiber — need ${RECEPTORS[b.receptor].name}`, 1400);
                        player.invuln = 0.25;
                        sfx.wrong(); haptic(BUZZ.wrong);
                        combo = 0; comboT = 0;
                    }
                }
            }
        });
        bacteria = bacteria.filter(b => b.hp > 0);
        // cells are solid: they nudge each other apart instead of overlapping
        for (let i = 0; i < bacteria.length; i++) for (let j = i + 1; j < bacteria.length; j++) {
            const a = bacteria[i], b = bacteria[j], ex = b.x - a.x, ey = b.y - a.y, d = Math.hypot(ex, ey) || 1, gap = (a.len + b.len) * 0.52 - d;
            if (gap > 0) { const k = Math.min(1.2, gap * 0.03); a.x -= ex / d * k; a.y -= ey / d * k; b.x += ex / d * k; b.y += ey / d * k; }
        }

        // Spawn bacteria
        spawnT -= dt;
        const maxBact = 5 + Math.min(3, level - 1);
        if (spawnT <= 0 && bacteria.length < maxBact) {
            bacteria.push(makeBacterium());
            spawnT = rand(1.6, 2.8) - (level - 1) * 0.15;
        }

        // Antibodies — home toward player
        antibodies.forEach(a => {
            a.x += a.vx; a.y += a.vy; a.rot += a.rotSpeed;
            const px = player.x - a.x, py = player.y - a.y;
            const d = Math.hypot(px, py);
            if (d < 200) {
                a.vx += (px / d) * 0.005;
                a.vy += (py / d) * 0.005;
            }
            const r = (player.size + a.size) * 0.7;
            if (dist2(player, a) < r * r) {
                hurt(12, 'antibody');
                a.dead = true;
                stuck.push({ a: Math.atan2(a.y - player.y, a.x - player.x), t: 0 });
            }
        });
        antibodies = antibodies.filter(a => !a.dead && a.x > -60 && a.x < W + 60 && a.y > -60 && a.y < H + 60);
        abSpawnT -= dt;
        if (abSpawnT <= 0) {
            antibodies.push(makeAntibody());
            const intensity = Math.min(1, elapsed / 90);
            abSpawnT = Math.max(0.6, rand(1.4, 3.5) - intensity * 1.2 - (level - 1) * 0.3);
        }

        // Macrophages — from level 3 onwards, or 60s in
        macSpawnT -= dt;
        const macActive = level >= 3 || elapsed > 55;
        if (macSpawnT <= 0 && macrophages.length < 2 && macActive) {
            macrophages.push(makeMacrophage());
            macSpawnT = rand(22, 34) - (level - 1) * 2;
            showToast('⚠ Macrophage incoming!', 2200);
            sfx.warn(); haptic(BUZZ.warn);
        }
        macrophages.forEach(mac => {
            const px = player.x - mac.x, py = player.y - mac.y;
            const d = Math.hypot(px, py);
            if (d > 0) { mac.vx = (px / d) * mac.speed; mac.vy = (py / d) * mac.speed; }
            mac.x += mac.vx; mac.y += mac.vy;
            mac.wobble += dt * 3;
            const r = (player.size + mac.size) * 0.7;
            if (dist2(player, mac) < r * r) hurt(18, 'macrophage');
        });

        // Particles
        particles.forEach(p => {
            p.age += dt;
            p.x += p.vx; p.y += p.vy;
            p.vx *= 0.96; p.vy *= 0.96; p.ang += p.spin * dt; p.spin *= 0.985;
        });
        stepLysis(dt);
        particles = particles.filter(p => p.age < p.life);

        // Cycling tips
        tipT -= dt;
        if (tipT <= 0) {
            showToast(TIPS[tipIdx % TIPS.length], 3200);
            tipIdx++;
            tipT = 18;
        }

        shakeT = Math.max(0, shakeT - dt);

        // the chain lapses if you stop docking
        if (comboT > 0) { comboT -= dt; if (comboT <= 0) combo = 0; }
        // a heartbeat, felt and heard, when HP is critical
        if (hp / PHAGES[chosenPhage].hpMax < 0.25) {
            beatT -= dt;
            if (beatT <= 0) { sfx.beat(); haptic(BUZZ.beat); beatT = 0.95; }
        } else beatT = 0;
        floats.forEach(f => { f.age += dt; f.y -= 22 * dt; });
        floats = floats.filter(f => f.age < f.life);
    }

    /* A good dock plays out as a real infection, sped up: the genome goes in, the
       rod rounds up as its wall is cut, then it tears and the progeny come out. */
    function stepLysis(dt) {
        lysing.forEach(l => {
            l.t += dt; l.b.x += l.b.vx * 0.5; l.b.y += l.b.vy * 0.5;
            if (l.t < LYSE || l.done) return;
            l.done = true;
            const b = l.b, tint = PHAGE_LOOK[chosenPhage].tint;
            for (let i = 0; i < l.n; i++) {
                const a = rand(0, Math.PI * 2), sp = rand(0.8, 4.4) * U, r0 = rand(0, b.rad * 0.8);
                particles.push(makeParticle(b.x + Math.cos(a) * r0, b.y + Math.sin(a) * r0, '', { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(1.0, 2.1), kind: 'phage', size: rand(4.2, 5.4) * U, rgb: tint }));
            }
            for (let i = 0; i < 9; i++) {
                const a = i / 9 * Math.PI * 2 + rand(-0.25, 0.25);
                fragments.push({ x: b.x + Math.cos(a) * b.rad, y: b.y + Math.sin(a) * b.rad, a, vx: Math.cos(a) * rand(0.8, 2.4) * U, vy: Math.sin(a) * rand(0.8, 2.4) * U, spin: rand(-2.5, 2.5), r: b.rad * rand(0.7, 1.05), len: rand(0.25, 0.55), t: 0, life: rand(0.9, 1.6) });
            }
        });
        lysing = lysing.filter(l => l.t < LYSE + 1.1);
        fragments.forEach(f => { f.t += dt; f.x += f.vx; f.y += f.vy; f.vx *= 0.955; f.vy *= 0.955; f.a += f.spin * dt; });
        fragments = fragments.filter(f => f.t < f.life);
        stuck.forEach(q => { q.t += dt; });
        stuck = stuck.filter(q => q.t < 2.2).slice(-5);
    }

    // ===== Render =====
    const CELL = [132, 146, 104];
    // head colour, and head radius relative to the player's size
    const PHAGE_LOOK = {
        generic: { tint: [232, 200, 120], k: 0.86 }, t4: { tint: [244, 196, 48], k: 0.74 }, lambda: { tint: [226, 176, 120], k: 0.84 },
        n4: { tint: [246, 190, 62], k: 1.08 }, icp1: { tint: [216, 202, 150], k: 0.8 }
    };

    /* The field: a slide of medium with other cells far out of focus, darkening
       toward the edge of the lens. Painted once per size; it slides a little as you swim. */
    function makeBackdrop() {
        const q = 0.75, pad = 24, w = W + pad * 2, h = H + pad * 2, c = document.createElement('canvas'), g = c.getContext('2d');
        let k = 11; const seeded = () => (k = (k * 1664525 + 1013904223) >>> 0) / 4294967296;
        c.width = w * q; c.height = h * q; g.scale(q, q);
        g.fillStyle = '#060d0b'; g.fillRect(0, 0, w, h);
        Mi.glow(g, w * 0.36, h * 0.24, Math.max(w, h) * 0.72, [58, 104, 88], 0.62);
        Mi.glow(g, w * 0.86, h * 0.86, Math.max(w, h) * 0.5, [96, 84, 40], 0.3);
        for (let L = 0; L < 2; L++) {
            const n = Math.round((L ? 7 : 13) * Math.max(0.6, W * H / 330000));
            for (let i = 0; i < n; i++) {
                const r = (L ? 24 : 15) * U * (0.8 + seeded() * 0.5);
                Mi.rod(g, seeded() * w, seeded() * h, seeded() * 6.28, r * 1.5, r, { tint: L ? [92, 122, 92] : [62, 92, 80], blur: r * (L ? 0.36 : 0.5), alpha: L ? 0.26 : 0.34, v: i });
            }
        }
        const v = g.createRadialGradient(w / 2, h * 0.46, Math.min(w, h) * 0.36, w / 2, h / 2, Math.hypot(w, h) * 0.56);
        v.addColorStop(0, 'rgba(2,5,4,0)'); v.addColorStop(1, 'rgba(2,5,4,0.72)');
        g.fillStyle = v; g.fillRect(0, 0, w, h);
        motes = Array.from({ length: 34 }, () => ({ x: seeded(), y: seeded(), z: 0.3 + seeded() * 0.7, p: seeded() * 6.28 }));
        return { c, pad };
    }
    function drawBackdrop() {
        if (!backdrop) backdrop = makeBackdrop();
        const mx = player ? player.x / W - 0.5 : 0, my = player ? player.y / H - 0.5 : 0, P = backdrop.pad, k = reduceMotion ? 0 : 24;
        ctx.drawImage(backdrop.c, -P - mx * k, -P - my * k, W + P * 2, H + P * 2);
        motes.forEach(m => {
            const x = ((m.x * W + clockT * 7 * m.z + Math.sin(clockT * 0.5 + m.p) * 9 - mx * 60 * m.z) % W + W) % W, y = ((m.y * H + Math.cos(clockT * 0.4 + m.p) * 12 - my * 60 * m.z) % H + H) % H;
            Mi.glow(ctx, x, y, (2 + 5 * (1 - m.z)) * U, [206, 226, 190], 0.16 + 0.24 * m.z);
        });
    }
    const shadow = (x, y, r, a) => Mi.glow(ctx, x + 5 * U, y + 8 * U, r, [0, 4, 3], a);

    function drawPlayer() {
        const look = PHAGE_LOOK[chosenPhage], R = player.size * look.k, tip = Mi.tip(chosenPhage) * R;
        const c = RECEPTORS[currentFiber].rgb, ux = Math.cos(player.ang), uy = Math.sin(player.ang);
        // the hit point sits between head and tail tip, so the whole particle feels solid
        const hx = player.x + ux * tip * 0.42, hy = player.y + uy * tip * 0.42;
        shadow(player.x, player.y, tip * 0.95, 0.55);
        Mi.glow(ctx, player.x, player.y, tip * 1.25, look.tint, 0.13);
        Mi.glow(ctx, hx - ux * tip, hy - uy * tip, R * 1.7, c, 0.5 + 0.12 * Math.sin(clockT * 6));
        const blink = player.invuln > 0 && Math.floor(player.invuln * 20) % 2 === 0;
        Mi.phage(ctx, chosenPhage, hx, hy, player.ang + (reduceMotion ? 0 : Math.sin(clockT * 5) * 0.05), R, { tint: look.tint, tip: c, alpha: blink ? 0.45 : 1 });
        // antibodies that hit stay on the capsid for a while
        stuck.forEach(q => { const a = q.a; Mi.igg(ctx, hx + Math.cos(a) * R * 1.75, hy + Math.sin(a) * R * 1.75, a, 9 * U, { alpha: 1 - Math.max(0, q.t - 1.4) / 0.8 }); });
    }

    function drawPili(b, half) {
        const c = RECEPTORS.pili.rgb;
        ctx.save(); ctx.lineCap = 'round';
        for (let i = 0; i < 12; i++) {
            const top = i % 2 ? 1 : -1, u = (i / 11) * 2 - 1, bx = u * (half + b.rad * 0.5), by = top * b.rad * Math.sqrt(Math.max(0.1, 1 - Math.pow(Math.max(0, Math.abs(bx) - half) / b.rad, 2)));
            const L = (13 + (i * 7 % 9)) * U, w = Math.sin(clockT * 2.2 + i * 1.7 + b.pulse * 0.2) * 5 * U;
            for (let k = 0; k < 2; k++) {
                ctx.strokeStyle = k ? `rgba(${c.map(v => Math.round(v * 0.5 + 127)).join()},0.75)` : `rgba(${c.join()},0.8)`; ctx.lineWidth = (k ? 0.6 : 1.7) * U;
                ctx.beginPath(); ctx.moveTo(bx, by * 0.92); ctx.quadraticCurveTo(bx + u * 5 * U, by + top * L * 0.5, bx + u * 9 * U + w, by + top * L); ctx.stroke();
            }
        }
        ctx.restore();
    }
    function drawBacterium(b) {
        const rec = RECEPTORS[b.receptor], half = Math.max(0, b.len / 2 - b.rad), pop = Math.min(1, (b.age ?? 1) / 0.6);
        ctx.save(); ctx.globalAlpha = pop;
        shadow(b.x, b.y, b.len * 0.72, 0.6);
        Mi.glow(ctx, b.x, b.y, b.len * 0.92, rec.rgb, 0.2 + 0.05 * Math.sin(b.pulse));
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
        Mi.flagella(ctx, -half - b.rad * 0.85, 0, Math.PI, b.len * 0.85, 4.2 * U, clockT + b.pulse * 0.1, 1.1 * U, 'rgba(188,198,150,0.42)');
        if (b.receptor === 'pili') drawPili(b, half);
        ctx.restore();
        Mi.rod(ctx, b.x, b.y, b.rot, half, b.rad, { tint: Mi.mix(CELL, rec.rgb, 0.14), rec: b.receptor, dot: rec.rgb, v: b.v });
        label(rec.name, b.x, b.y - b.rad - (Math.abs(Math.sin(b.rot)) * half) - 9, rec.color);
        ctx.restore();
    }
    function label(t, x, y, c) {
        ctx.font = `600 ${Math.round(10 * Math.min(1.15, U + 0.1))}px JetBrains Mono, monospace`; ctx.textAlign = 'center';
        ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(4,9,7,0.8)';
        ctx.strokeText(t, x, y); ctx.fillStyle = c; ctx.fillText(t, x, y);
    }
    function drawLysing(l) {
        const b = l.b, rec = RECEPTORS[b.receptor], look = PHAGE_LOOK[chosenPhage], k = Math.min(1, l.t / LYSE), half = Math.max(0, b.len / 2 - b.rad);
        if (k < 1) {
            // rounding up, with progeny showing through as the envelope thins
            const e = k * k * (3 - 2 * k), h = half * (1 - e), r = b.rad * (1 + 0.42 * e), jit = reduceMotion ? 0 : k * 1.3 * U;
            const x = b.x + (Math.random() - 0.5) * jit, y = b.y + (Math.random() - 0.5) * jit;
            shadow(x, y, b.len * 0.7, 0.6);
            Mi.glow(ctx, x, y, r * (1.8 + e), [255, 196, 110], 0.3 + 0.5 * e);
            Mi.rod(ctx, x, y, b.rot, h, r, { tint: Mi.mix(CELL, [120, 60, 50], 0.3), v: b.v, alpha: 1 - e * 0.55 });
            for (let i = 0; i < 9 * e; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 9) * r * 0.66; Mi.phage(ctx, 'n4', x + Math.cos(a) * q + Math.cos(b.rot) * h * Math.cos(a), y + Math.sin(a) * q + Math.sin(b.rot) * h * Math.cos(a), a * 3, 3.6 * U, { tint: look.tint, v: i }); }
            Mi.rod(ctx, x, y, b.rot, h, r, { tint: Mi.mix(CELL, [244, 150, 110], 0.4), rec: b.receptor, dot: rec.rgb, v: b.v, glass: 0.16 });
            // the phage that did it, its capsid emptying
            const sx = b.x + Math.cos(b.rot) * l.along * (1 - e), sy = b.y + Math.sin(b.rot) * l.along * (1 - e), th = l.th + b.rot, R = player.size * look.k;
            Mi.phage(ctx, chosenPhage, sx + Math.cos(th) * r, sy + Math.sin(th) * r, th, R, { at: 'tip', tint: look.tint, tip: rec.rgb, ghost: k > 0.35 });
        } else {
            // cytoplasm spilling out, and the pressure front ahead of it
            const u = (l.t - LYSE) / 1.1, o = 1 - Math.pow(1 - u, 3);
            Mi.glow(ctx, b.x, b.y, b.rad * (2 + 6.5 * o), [255, 224, 160], 0.85 * Math.pow(1 - u, 3));
            Mi.glow(ctx, b.x - 6 * U, b.y + 4 * U, b.rad * (1.8 + 3.6 * o), [168, 150, 96], 0.42 * (1 - u));
            Mi.glow(ctx, b.x + 9 * U, b.y - 5 * U, b.rad * (1.5 + 3 * o), [132, 128, 84], 0.36 * (1 - u));
            if (!reduceMotion) { ctx.strokeStyle = `rgba(255,240,205,${(0.26 * Math.pow(1 - u, 2)).toFixed(3)})`; ctx.lineWidth = 5 * U * (1 - u) + 0.5; ctx.beginPath(); ctx.arc(b.x, b.y, b.rad * (1.3 + 5.2 * o), 0, Math.PI * 2); ctx.stroke(); }
        }
    }

    function drawAntibody(a) {
        shadow(a.x, a.y, a.size * 1.5, 0.5);
        Mi.glow(ctx, a.x, a.y, a.size * 2, [178, 150, 246], 0.16);
        Mi.igg(ctx, a.x, a.y, a.rot, a.size);
    }

    function drawMacrophage(m) {
        const s = m.size * (1 + 0.03 * Math.sin(m.wobble));
        shadow(m.x, m.y, s * 2, 0.75);
        Mi.glow(ctx, m.x, m.y, s * 2.2, [196, 50, 66], 0.22);
        Mi.macrophage(ctx, m.x, m.y, m.wobble * 0.06, s, clockT);
    }

    function drawParticle(p) {
        const t = p.age / p.life, a = 1 - Math.pow(t, 3);
        if (p.kind === 'phage') Mi.phage(ctx, chosenPhage, p.x, p.y, p.ang, p.size * PHAGE_LOOK[chosenPhage].k, { tint: p.rgb, alpha: a, v: p.v });
        else Mi.glow(ctx, p.x, p.y, p.size * 2, [255, 230, 170], a);
    }

    function render() {
        // Screen shake is the one motion here that a reduced-motion visitor
        // cannot avoid by not playing — it fires on every hit. reduceMotion was
        // computed at the top of the file and then never used; this is what it
        // was for. Both axes, or the frame still jitters vertically.
        const shake = reduceMotion ? 0 : shakeT;
        const sx = shake > 0 ? (Math.random() - 0.5) * shake * 14 : 0;
        const sy = shake > 0 ? (Math.random() - 0.5) * shake * 14 : 0;
        ctx.setTransform(dpr, 0, 0, dpr, sx * dpr, sy * dpr);
        ctx.imageSmoothingQuality = 'high';
        drawBackdrop();
        if (state === 'setup' || !player) { DECOR.forEach(d => drawBacterium({ ...d, x: d.x * W, y: d.y * H, len: 74 * U, rad: 15 * U })); return; }
        lysing.forEach(drawLysing);
        bacteria.forEach(drawBacterium);
        fragments.forEach(f => Mi.shard(ctx, f.x, f.y, f.a, f.r, f.len, [150, 158, 112], 1 - f.t / f.life));
        macrophages.forEach(drawMacrophage);
        antibodies.forEach(drawAntibody);
        particles.forEach(drawParticle);
        drawPlayer();
        floats.forEach(drawFloat);
        if (combo >= 2 && comboT > 0) drawChain();
    }
    const DECOR = [
        { x: 0.24, y: 0.2, rot: 0.2, pulse: 0, receptor: 'lps', v: 0 }, { x: 0.78, y: 0.16, rot: -0.4, pulse: 1, receptor: 'ompc', v: 1 },
        { x: 0.8, y: 0.88, rot: 0.6, pulse: 2, receptor: 'lamb', v: 2 }, { x: 0.18, y: 0.86, rot: 0.3, pulse: 1.5, receptor: 'pili', v: 1 }
    ];
    function drawFloat(f) {
        const t = f.age / f.life, a = t < 0.15 ? t / 0.15 : 1 - Math.max(0, (t - 0.55) / 0.45);
        ctx.save();
        ctx.globalAlpha = Math.max(0, a);
        ctx.textAlign = 'center';
        ctx.font = '700 15px JetBrains Mono, monospace';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8, 12, 6, 0.85)';
        ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
        if (f.sub) { ctx.font = '600 10px JetBrains Mono, monospace'; ctx.strokeText(f.sub, f.x, f.y + 14); ctx.fillStyle = '#fff3c4'; ctx.fillText(f.sub, f.x, f.y + 14); }
        ctx.restore();
    }
    // the live chain, under the player: a count and a draining ring
    function drawChain() {
        const k = Math.max(0, comboT / 3.2), c = RECEPTORS[currentFiber].color;
        ctx.save();
        ctx.strokeStyle = c; ctx.globalAlpha = 0.75; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(player.x, player.y, player.size * 3, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1; ctx.font = '700 11px JetBrains Mono, monospace'; ctx.textAlign = 'center';
        ctx.fillStyle = c; ctx.fillText('×' + combo, player.x, player.y - player.size * 3 - 6);
        ctx.restore();
    }

    function tick(t) {
        if (state !== 'playing') return;
        const dt = Math.min(0.05, (t - lastT) / 1000);
        lastT = t;
        clockT += dt;
        update(dt);
        render();
        rafId = requestAnimationFrame(tick);
    }

    // ===== Input =====
    /* The game lives in the middle of a long page, so its key handlers must not
       act unless it actually has focus. Bound to document (a canvas game needs
       keys wherever the pointer is inside it) they previously swallowed the
       arrow keys for the WHOLE page the moment a game started: scrolling by
       keyboard died, and a/s/d/w could not be typed into the ⌘K search. That is
       a WCAG 2.1.2 keyboard trap. Fullscreen always counts as focused. */
    function gameHasFocus() {
        return wrap.contains(document.activeElement) || wrap.classList.contains('tf-fullscreen');
    }
    function isTypingTarget(t) {
        return !!t && (t.isContentEditable ||
            t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
    }
    function gameShouldHandle(e) {
        return gameHasFocus() && !isTypingTarget(e.target);
    }

    function onKeyDown(e) {
        if (!gameShouldHandle(e)) return;
        const k = e.key;
        if (k === 'm' || k === 'M') { toggleSound(); return; }
        if ((k === 'h' || k === 'H') && canHaptic) { toggleHaptics(); return; }
        if (state === 'playing') {
            if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d','W','A','S','D'].includes(k)) {
                keys[k] = true; e.preventDefault(); return;
            }
            if (k === '1') { setFiber('lps'); return; }
            if (k === '2') { setFiber('ompc'); return; }
            if (k === '3') { setFiber('lamb'); return; }
            if (k === '4') { setFiber('pili'); return; }
            if (k === '5') { setFiber('nfra'); return; }
            if (k === 'p' || k === 'P') { pauseGame(); return; }
        } else if (state === 'paused') {
            if (k === 'p' || k === 'P') { resumeGame(); }
        }
    }
    // Note: keyup is NOT focus-gated. If focus leaves mid-press the keydown was
    // already recorded, and skipping the keyup would leave that key stuck down
    // and the phage gliding on its own when the visitor comes back.
    function onKeyUp(e) { keys[e.key] = false; }
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);

    /* Stop the game running off-screen: it kept a rAF loop and a canvas redraw
       going while the visitor read the rest of the page, which is wasted battery
       on a phone. pauseGame() already no-ops unless state === 'playing'. */
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
            entries.forEach(function (en) { if (!en.isIntersecting) pauseGame(); });
        }, { threshold: 0 }).observe(wrap);
    }
    // Same for a backgrounded tab.
    document.addEventListener('visibilitychange', function () {
        if (document.hidden) pauseGame();
    });

    function updatePointer(e) {
        const r = canvas.getBoundingClientRect();
        const t = e.touches ? e.touches[0] : e;
        pointer.x = t.clientX - r.left;
        pointer.y = t.clientY - r.top;
    }
    wrap.addEventListener('mousedown', (e) => {
        if (state !== 'playing') return;
        if (e.target.closest('.tf-pause-btn, .tf-fiber-btn, .tf-joystick, .tf-feel-btn')) return;
        pointer.active = true; updatePointer(e); e.preventDefault();
    });
    wrap.addEventListener('mousemove', (e) => { if (pointer.active) updatePointer(e); });
    wrap.addEventListener('mouseup', () => { pointer.active = false; });
    wrap.addEventListener('mouseleave', () => { pointer.active = false; });

    // Joystick (touch)
    function joyStart(e) {
        const t = e.touches ? e.touches[0] : e;
        const r = joystick.getBoundingClientRect();
        joy.cx = r.left + r.width / 2;
        joy.cy = r.top + r.height / 2;
        joy.active = true;
        joystick.classList.add('active');
        joyMove(e);
        e.preventDefault();
    }
    function joyMove(e) {
        if (!joy.active) return;
        const t = e.touches ? e.touches[0] : e;
        let dx = t.clientX - joy.cx;
        let dy = t.clientY - joy.cy;
        const max = 32;
        const d = Math.hypot(dx, dy);
        if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
        joyThumb.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
        joy.dx = dx / max;
        joy.dy = dy / max;
        e.preventDefault();
    }
    function joyEnd() {
        joy.active = false;
        joy.dx = 0; joy.dy = 0;
        joystick.classList.remove('active');
        joyThumb.style.transform = 'translate(-50%, -50%)';
    }
    joystick.addEventListener('touchstart', joyStart, { passive: false });
    joystick.addEventListener('touchmove',  joyMove,  { passive: false });
    joystick.addEventListener('touchend',   joyEnd);
    joystick.addEventListener('touchcancel',joyEnd);
    joystick.addEventListener('mousedown',  joyStart);
    window.addEventListener('mousemove',    (e) => { if (joy.active) joyMove(e); });
    window.addEventListener('mouseup',      joyEnd);

    // Non-joystick touch on the play field for drag-to-move
    wrap.addEventListener('touchstart', (e) => {
        if (state !== 'playing') return;
        if (e.target.closest('.tf-pause-btn, .tf-fiber-btn, .tf-joystick, .tf-feel-btn')) return;
        pointer.active = true; updatePointer(e); e.preventDefault();
    }, { passive: false });
    wrap.addEventListener('touchmove', (e) => {
        if (!pointer.active) return;
        updatePointer(e); e.preventDefault();
    }, { passive: false });
    wrap.addEventListener('touchend', () => { pointer.active = false; });

    // Fiber buttons (works during play)
    fiberBtns.forEach(b => b.addEventListener('click', () => {
        if (state === 'playing') setFiber(b.dataset.fiber);
    }));

    // Sound / haptics buttons in the HUD
    if (soundBtn) soundBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleSound(); });
    if (hapticBtn) hapticBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleHaptics(); });

    // Pause button
    pauseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (state === 'playing') pauseGame();
        else if (state === 'paused') resumeGame();
    });

    // Fullscreen toggle (CSS-driven, with body lock + resize)
    function toggleFullscreen() {
        const on = wrap.classList.toggle('tf-fullscreen');
        document.body.classList.toggle('tf-locked', on);
        fullBtn.textContent = on ? '⊠' : '⛶';
        fullBtn.title = on ? 'Exit fullscreen [F or Esc]' : 'Fullscreen [F]';
        // Try the real Fullscreen API too (graceful no-op if blocked)
        if (on) {
            try { wrap.requestFullscreen?.({ navigationUI: 'hide' }).catch(()=>{}); } catch {}
        } else {
            try { if (document.fullscreenElement) document.exitFullscreen?.(); } catch {}
        }
        // Schedule a resize after layout settles
        requestAnimationFrame(() => requestAnimationFrame(resize));
    }
    fullBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleFullscreen(); });
    // Sync class if user exits via browser ESC out of native fullscreen
    document.addEventListener('fullscreenchange', () => {
        if (!document.fullscreenElement && wrap.classList.contains('tf-fullscreen')) {
            wrap.classList.remove('tf-fullscreen');
            document.body.classList.remove('tf-locked');
            fullBtn.textContent = '⛶';
            requestAnimationFrame(resize);
        }
    });
    // Keyboard: F to toggle, ESC to exit.
    // The old gate was `wrap.matches(':hover') || state !== 'setup'`, and state
    // is only reset to 'setup' when a new game starts — so after playing once,
    // pressing "f" ANYWHERE on the page (including in the ⌘K search box) threw
    // the game into fullscreen. Same focus rule as the movement keys.
    document.addEventListener('keydown', (e) => {
        if (e.key === 'f' || e.key === 'F') {
            if (gameShouldHandle(e)) { toggleFullscreen(); e.preventDefault(); }
        } else if (e.key === 'Escape' && wrap.classList.contains('tf-fullscreen')) {
            toggleFullscreen();
        }
    });

    // read-only peek for the site's automated play-through test
    wrap.tfPeek = () => ({ state, score, combo, lyses, hp, currentFiber, player, bacteria });

    // Resize
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    resize();

    // Init UI
    updateHP();
    scoreEl.textContent = '0';
    lysesEl.textContent = '0';
    timeEl.textContent = chosenDuration === 0 ? '0' : chosenDuration;
    levelEl.textContent = 'LVL 1';
    renderSetup();
    syncFeel();

})();
