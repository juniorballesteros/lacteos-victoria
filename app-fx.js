/* Fondo animado suave de la aplicación (solo apariencia). Se puede apagar en Configuración. */
(function () {
    'use strict';
    var KEY = 'valle_bg_fx';
    var canvas = document.getElementById('app-canvas');
    var appEl = document.getElementById('main-app');
    if (!canvas || !appEl || !canvas.getContext) return;

    var ctx = canvas.getContext('2d');
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var saveData = !!(navigator.connection && navigator.connection.saveData);
    var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
    var api = window.appFx = { frames: 0, running: false, bubbles: 0 };

    function enabled() {
        try { return localStorage.getItem(KEY) !== 'off'; } catch (_) { return true; }
    }
    api.enabled = enabled;

    var W = 0, H = 0, dpr = 1, t = 0, last = 0, raf = 0;
    var bubbles = [];
    var mouse = { x: -9999, y: -9999, nx: 0.5 };

    function canRun() {
        return enabled() && !reduce && !saveData && !document.hidden && !appEl.classList.contains('hidden');
    }

    function makeBubble(randomY) {
        var r = 5 + Math.random() * 18;
        return { x: Math.random() * W, y: randomY ? Math.random() * H : H + r + Math.random() * 80, r: r,
                 vy: 0.12 + Math.random() * 0.34, sway: 6 + Math.random() * 14, phase: Math.random() * 6.28, vx: 0 };
    }

    function resize() {
        dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        // Se mide el propio lienzo (queda pegado a la pantalla visible)
        var rect = canvas.getBoundingClientRect();
        var nw = Math.max(1, Math.round(rect.width || window.innerWidth));
        var nh = Math.max(1, Math.round(rect.height || window.innerHeight));
        var soft = W > 0 && nw === W && Math.abs(nh - H) < 240;   // barra del navegador que sube/baja: no reiniciar
        var oldH = H;
        W = nw; H = nh;
        canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (soft) {
            for (var j = 0; j < bubbles.length; j++) bubbles[j].y = Math.min(H + bubbles[j].r, bubbles[j].y + (H - oldH));
            return;
        }
        var n = W < 700 ? 7 : 14;
        bubbles = [];
        for (var i = 0; i < n; i++) bubbles.push(makeBubble(true));
        api.bubbles = bubbles.length;
    }

    function glow(cx, cy, r, rgb, a) {
        var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
        g.addColorStop(1, 'rgba(' + rgb + ',0)');
        ctx.fillStyle = g;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }

    function wave(base, amp, len, speed, shift, color) {
        ctx.beginPath(); ctx.moveTo(0, H);
        for (var x = 0; x <= W + 16; x += 16) {
            ctx.lineTo(x, base + Math.sin((x + shift) / len + t * speed) * amp + Math.sin((x + shift) / (len * 0.5) - t * speed * 1.4) * amp * 0.3);
        }
        ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
    }

    function draw(dt) {
        ctx.clearRect(0, 0, W, H);
        // Resplandores de color que se mueven lento
        glow(W * (0.18 + 0.10 * Math.sin(t * 0.13)), H * (0.20 + 0.08 * Math.cos(t * 0.11)), Math.max(W, H) * 0.45, '16,185,129', 0.17);
        glow(W * (0.85 + 0.07 * Math.cos(t * 0.10)), H * (0.25 + 0.10 * Math.sin(t * 0.15)), Math.max(W, H) * 0.42, '14,165,233', 0.14);
        glow(W * (0.55 + 0.12 * Math.sin(t * 0.09)), H * (0.95 + 0.05 * Math.cos(t * 0.12)), Math.max(W, H) * 0.40, '245,158,11', 0.10);

        var par = (mouse.nx - 0.5) * 50;
        wave(H * 0.90, 12, 170, 0.35, par * 0.6, 'rgba(16,185,129,.10)');
        wave(H * 0.95, 14, 130, 0.50, par, 'rgba(13,148,136,.12)');

        for (var i = 0; i < bubbles.length; i++) {
            var b = bubbles[i];
            b.y -= b.vy * dt * 60;
            b.x += Math.sin(t * 0.7 + b.phase) * b.sway * 0.012 + b.vx; b.vx *= 0.94;
            var dx = b.x - mouse.x, dy = b.y - mouse.y, d2 = dx * dx + dy * dy, R = 110;
            if (d2 < R * R) { var d = Math.sqrt(d2) || 1, f = (1 - d / R) * 1.8; b.vx += (dx / d) * f * 0.3; b.y += (dy / d) * f; }
            if (b.y < -b.r - 10) { bubbles[i] = makeBubble(false); continue; }
            if (b.x < -b.r) b.x = W + b.r; else if (b.x > W + b.r) b.x = -b.r;
            ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.2832);
            ctx.fillStyle = 'rgba(16,185,129,.07)'; ctx.fill();
            ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(5,150,105,.26)'; ctx.stroke();
            ctx.beginPath(); ctx.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.22, 0, 6.2832);
            ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill();
        }
    }

    function frame(ts) {
        if (!canRun()) { api.running = false; ctx.clearRect(0, 0, W, H); return; }
        raf = requestAnimationFrame(frame);
        if (ts - last < 33) return;            // máximo ~30 cuadros por segundo (ahorra batería)
        var dt = Math.min(0.06, (ts - last) / 1000 || 0.033);
        last = ts; t += dt; draw(dt); api.frames++;
    }

    function start() {
        if (api.running || !canRun()) return;
        if (!W) resize();
        api.running = true; last = performance.now(); raf = requestAnimationFrame(frame);
    }

    api.setEnabled = function (on) {
        try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (_) {}
        if (on) start(); else { api.running = false; cancelAnimationFrame(raf); ctx.clearRect(0, 0, W, H); }
    };

    if (fine) {
        window.addEventListener('pointermove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; mouse.nx = e.clientX / Math.max(1, W); }, { passive: true });
        document.addEventListener('pointerleave', function () { mouse.x = mouse.y = -9999; mouse.nx = 0.5; });
    }
    window.addEventListener('resize', function () { resize(); start(); });
    document.addEventListener('visibilitychange', start);
    new MutationObserver(start).observe(appEl, { attributes: true, attributeFilter: ['class'] });
    start();
})();