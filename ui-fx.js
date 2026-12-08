/* =====================================================================
   v20 — Interfaz: modo oscuro, hojas arrastrables, filas nuevas, carrito con
   deslizar-para-quitar, gráficas que se dibujan, pantallas con dirección,
   deslizar entre secciones, vibración y resplandor en tarjetas.
   Solo apariencia y gestos: no toca la lógica ni los datos de la app.
   ===================================================================== */
(function () {
    'use strict';
    var root = document.documentElement;
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
    var coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    var phone = window.matchMedia && matchMedia('(max-width: 767px)');
    function fxOn() { return !root.classList.contains('fx-off'); }
    function $(id) { return document.getElementById(id); }
    function buzz(p) { if (!fxOn() || !coarse || !navigator.vibrate) return; try { navigator.vibrate(p); } catch (_) {} }

    /* ---------------- Modo oscuro ---------------- */
    var THEME_KEY = 'valle_theme';
    function syncThemeBtn() {
        var b = $('theme-btn-top'), dark = root.classList.contains('dark');
        if (b) {
            b.setAttribute('aria-pressed', dark ? 'true' : 'false');
            b.setAttribute('aria-label', dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro');
        }
        var meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', dark ? '#022c22' : '#065f46');
    }
    function applyTheme(dark) {
        root.classList.toggle('dark', !!dark);
        try { localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light'); } catch (_) {}
        syncThemeBtn();
    }
    window.toggleTheme = function (ev) {
        var dark = !root.classList.contains('dark');
        var b = $('theme-btn-top'), r = b ? b.getBoundingClientRect() : null;
        var x = ev && ev.clientX ? ev.clientX : (r ? r.left + r.width / 2 : innerWidth / 2);
        var y = ev && ev.clientY ? ev.clientY : (r ? r.top + r.height / 2 : 0);
        if (document.startViewTransition && fxOn()) {
            try {
                var t = document.startViewTransition(function () { applyTheme(dark); });
                t.ready.then(function () {
                    var rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
                    root.animate({ clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + rad + 'px at ' + x + 'px ' + y + 'px)'] },
                        { duration: 650, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' });
                }).catch(function () {});
                return;
            } catch (_) { /* si falla, cambia sin animación */ }
        }
        applyTheme(dark);
    };
    syncThemeBtn();

    /* ---------------- Pantallas con dirección + deslizar para cambiar ---------------- */
    var ORDER = ['hoy', 'cuentas', 'ventas', 'historial', 'inventario', 'leche', 'vehiculos', 'gastos', 'contabilidad'];
    var mainEl = document.querySelector('main');
    var lastIdx = -1;
    function currentModule() {
        var s = mainEl && mainEl.querySelector(':scope > section:not(.hidden)');
        return s && s.id ? s.id.replace(/^view-/, '') : '';
    }
    if (mainEl) {
        lastIdx = ORDER.indexOf(currentModule());
        new MutationObserver(function () {
            var idx = ORDER.indexOf(currentModule());
            if (idx < 0 || idx === lastIdx) return;
            mainEl.setAttribute('data-dir', idx > lastIdx ? 'next' : 'prev');
            lastIdx = idx;
        }).observe(mainEl, { attributes: true, attributeFilter: ['class'], subtree: true });
    }

    var sx = 0, sy = 0, st = 0, sTarget = null;
    var MODALS = '#custom-dialog-modal, #more-sheet, #modal-receipt, #modal-cierre, #modal-config, #modal-report';
    var NOSWIPE = '.overflow-x-auto, table, input, textarea, select, canvas, [data-noswipe], #cart-items, .chart-box, ' + MODALS;
    document.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 1) { sTarget = null; return; }
        var t = e.touches[0]; sx = t.clientX; sy = t.clientY; st = Date.now();
        sTarget = e.target;
    }, { passive: true });
    document.addEventListener('touchend', function (e) {
        if (!sTarget || !phone || !phone.matches || !mainEl) { sTarget = null; return; }
        var tg = sTarget; sTarget = null;
        var t = e.changedTouches && e.changedTouches[0]; if (!t) return;
        var dx = t.clientX - sx, dy = t.clientY - sy;
        if (Math.abs(dx) < 90 || Math.abs(dy) > 55 || Math.abs(dx) < Math.abs(dy) * 2 || Date.now() - st > 900) return;
        if (!tg.closest || !tg.closest('main') || tg.closest(NOSWIPE)) return;
        var open = document.querySelector('#custom-dialog-modal:not(.hidden), #more-sheet:not(.hidden), #modal-receipt:not(.hidden), #modal-cierre:not(.hidden), #modal-config:not(.hidden), #modal-report:not(.hidden)');
        if (open) return;
        var i = ORDER.indexOf(currentModule());
        var n = i + (dx < 0 ? 1 : -1);
        if (i < 0 || n < 0 || n >= ORDER.length || typeof window.switchModule !== 'function') return;
        window.switchModule(ORDER[n]);
        buzz(8);
        window.scrollTo(0, 0);
    }, { passive: true });

    /* ---------------- Hojas de ventanas: asa + arrastrar para cerrar ---------------- */
    var SHEETS = [
        ['more-sheet', '.more-sheet-card', function () { window.closeMoreSheet && window.closeMoreSheet(); }],
        ['custom-dialog-modal', '#cd-card', function () {
            var c = $('cd-cancel-btn'), ok = $('cd-confirm-btn');
            if (c && c.offsetParent && !c.classList.contains('hidden')) c.click(); else if (ok) ok.click();
        }],
        ['modal-receipt', ':scope > div', function () { window.closeReceiptModal && window.closeReceiptModal(); }],
        ['modal-cierre', ':scope > div', function () { window.closeCierreDia && window.closeCierreDia(); }],
        ['modal-config', ':scope > div', function () { window.closeConfigModal && window.closeConfigModal(); }],
        ['modal-report', ':scope > div', function () { window.closeReportModal && window.closeReportModal(); }]
    ];
    SHEETS.forEach(function (def) {
        var modal = $(def[0]); if (!modal) return;
        var card = modal.querySelector(def[1]); if (!card) return;
        var grip = document.createElement('div');
        grip.className = 'v20-grip'; grip.setAttribute('aria-hidden', 'true');
        card.appendChild(grip);
        if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
        var y0 = 0, dy = 0, t0 = 0, active = false;
        grip.addEventListener('pointerdown', function (e) {
            if (!grip.offsetParent) return;
            active = true; y0 = e.clientY; dy = 0; t0 = Date.now();
            card.classList.remove('v20-settle'); card.classList.add('v20-dragging');
            try { grip.setPointerCapture(e.pointerId); } catch (_) {}
        });
        grip.addEventListener('pointermove', function (e) {
            if (!active) return;
            dy = Math.max(0, e.clientY - y0);
            card.style.transform = 'translateY(' + dy + 'px)';
        });
        function end() {
            if (!active) return; active = false;
            card.classList.remove('v20-dragging'); card.classList.add('v20-settle');
            var speed = dy / Math.max(1, Date.now() - t0);
            if (dy > 110 || (dy > 40 && speed > 0.6)) {
                card.style.transform = 'translateY(100%)';
                setTimeout(function () {
                    def[2]();
                    card.classList.remove('v20-settle'); card.style.transform = '';
                }, 230);
            } else {
                card.style.transform = '';
                setTimeout(function () { card.classList.remove('v20-settle'); }, 300);
            }
        }
        grip.addEventListener('pointerup', end);
        grip.addEventListener('pointercancel', end);
    });

    /* ---------------- Filas nuevas: entran con un destello ---------------- */
    var LISTS = ['sales-history-table-body', 'returns-list', 'expenses-table-body', 'daily-milk-table-body', 'providers-table-body',
        'milk-payments-table-body', 'production-history-list', 'inventory-table-body', 'yield-table-body',
        'client-detailed-invoices-table-body', 'client-summary-table-body', 'biz-extra-list', 'biz-debts-list', 'team-list',
        'monthly-detailed-transactions-body', 'cart-items', 'client-zones-list', 'client-prices-list'];
    function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return h; }
    function keyOf(el) { return hash(el.outerHTML.replace(/ v20-new/g, '').replace(/ style="[^"]*"/g, '')); }
    LISTS.forEach(function (id) {
        var box = $(id); if (!box) return;
        var seen = null, flashed = {};
        new MutationObserver(function () {
            var kids = Array.prototype.slice.call(box.children);
            var counts = {}, keys = kids.map(function (k) { var h = keyOf(k); counts[h] = (counts[h] || 0) + 1; return h; });
            var prev = seen; seen = {}; var used = {};
            var fresh = [];
            keys.forEach(function (h, i) {
                seen[h] = (seen[h] || 0) + 1;
                used[h] = (used[h] || 0) + 1;
                if (prev && used[h] > (prev[h] || 0)) fresh.push(kids[i]);
            });
            var now = Date.now();
            if (prev && fxOn() && box.offsetParent) {
                // si la tabla se vuelve a dibujar enseguida, las filas que aún están destellando continúan su animación
                kids.forEach(function (el, i) {
                    var f = flashed[keys[i]];
                    if (f && fresh.indexOf(el) < 0 && now - f < 950 && !el.classList.contains('v20-new')) {
                        el.style.animationDelay = (-(now - f)) + 'ms';
                        el.classList.add('v20-new');
                        setTimeout(function () { el.classList.remove('v20-new'); el.style.animationDelay = ''; }, 1000 - (now - f));
                    }
                });
            }
            if (!prev || !fxOn() || document.hidden || !box.offsetParent || !fresh.length || fresh.length > 40) return;
            fresh.forEach(function (el, i) {
                if (el.classList.contains('v20-new')) return;
                flashed[keyOf(el)] = now + Math.min(i * 35, 300);
                el.style.animationDelay = Math.min(i * 35, 300) + 'ms';
                el.classList.add('v20-new');
                var cleaned = false;
                function clean() {
                    if (cleaned) return; cleaned = true;
                    el.classList.remove('v20-new'); el.style.animationDelay = '';
                    el.removeEventListener('animationend', onEnd);
                }
                function onEnd(ev) { if (ev.target === el && ev.animationName === 'v20-newrow') clean(); }
                el.addEventListener('animationend', onEnd);
                setTimeout(clean, 1600 + Math.min(i * 35, 300));      // por si la sección se oculta antes de terminar
            });
        }).observe(box, { childList: true });
    });

    /* ---------------- Carrito: quitar con animación y deslizando ---------------- */
    document.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('button[onclick^="removeFromCart("]');
        if (!b || b.__v20go || !fxOn()) return;
        var item = b.closest('#cart-items > div'); if (!item) return;
        e.stopImmediatePropagation(); e.preventDefault();
        item.classList.add('v20-out');
        setTimeout(function () { b.__v20go = true; b.click(); b.__v20go = false; }, 230);
    }, true);

    var cart = $('cart-items');
    if (cart) {
        var cx = 0, cy = 0, citem = null, cdx = 0, lock = '';
        cart.addEventListener('touchstart', function (e) {
            citem = e.target.closest && e.target.closest('#cart-items > div');
            if (!citem || e.touches.length !== 1) { citem = null; return; }
            cx = e.touches[0].clientX; cy = e.touches[0].clientY; cdx = 0; lock = '';
        }, { passive: true });
        cart.addEventListener('touchmove', function (e) {
            if (!citem) return;
            var dx = e.touches[0].clientX - cx, dy = e.touches[0].clientY - cy;
            if (!lock) { if (Math.abs(dx) > 10 || Math.abs(dy) > 10) lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; else return; }
            if (lock !== 'x') return;
            if (e.cancelable) e.preventDefault();
            cdx = Math.min(0, dx);
            citem.classList.add('v20-swiping');
            citem.style.transform = 'translateX(' + cdx + 'px)';
            citem.style.opacity = String(Math.max(.35, 1 - Math.abs(cdx) / 260));
        }, { passive: false });
        cart.addEventListener('touchend', function () {
            if (!citem) return;
            var it = citem; citem = null;
            if (lock === 'x' && cdx < -90) {
                var btn = it.querySelector('button[onclick^="removeFromCart("]');
                it.classList.remove('v20-swiping'); it.style.transform = ''; it.style.opacity = '';
                it.classList.add('v20-out');
                setTimeout(function () { if (btn) { btn.__v20go = true; btn.click(); btn.__v20go = false; } }, 230);
                buzz(12);
            } else if (lock === 'x') {
                it.classList.remove('v20-swiping'); it.style.transform = ''; it.style.opacity = '';
            }
        }, { passive: true });
    }

    /* ---------------- Gráficas: se dibujan al abrir o cuando cambian los datos ---------------- */
    function drawCharts() {
        if (!fxOn()) return;
        var boxes = document.querySelectorAll('.chart-box');
        boxes.forEach(function (b) {
            b.classList.add('v20-draw');
            clearTimeout(b.__v20t);
            b.__v20t = setTimeout(function () { b.classList.remove('v20-draw'); }, 2000);
        });
    }
    var vc = $('view-contabilidad');
    if (vc) {
        var wasHid = vc.classList.contains('hidden');
        new MutationObserver(function () {
            var h = vc.classList.contains('hidden');
            if (wasHid && !h) drawCharts();
            wasHid = h;
        }).observe(vc, { attributes: true, attributeFilter: ['class'] });
    }
    ['chart-sales-days', 'chart-yield-lots'].forEach(function (id) {
        var c = $(id); if (!c) return;
        var last = null;
        new MutationObserver(function () {
            var h = hash(c.innerHTML);
            if (last !== null && h !== last && c.offsetParent) drawCharts();
            last = h;
        }).observe(c, { childList: true });
    });

    /* ---------------- Formularios: sacudida si falta un dato ---------------- */
    function shake(el) {
        if (!el || !fxOn()) return;
        el.classList.remove('v20-shake'); void el.offsetWidth; el.classList.add('v20-shake');
        setTimeout(function () { el.classList.remove('v20-shake'); }, 520);
    }
    document.addEventListener('invalid', function (e) { shake(e.target); buzz([30, 40, 30]); }, true);
    var cdErr = $('cd-error');
    // Solo cuando el error pasa de oculto a visible (si no, la sacudida se llama a sí misma y traba la app)
    if (cdErr) new MutationObserver(function (list) {
        var appeared = list.some(function (m) { return /(^|\s)hidden(\s|$)/.test(m.oldValue || ''); });
        if (appeared && !cdErr.classList.contains('hidden')) { shake(cdErr); buzz([30, 40, 30]); }
    }).observe(cdErr, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    var toasts = $('toast-root');
    if (toasts) new MutationObserver(function (list) {
        list.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.classList && n.classList.contains('toast-red')) buzz([40, 50, 40]); }); });
    }).observe(toasts, { childList: true });

    /* ---------------- Vibración al tocar y al registrar una venta ---------------- */
    document.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' || !e.target.closest) return;
        var b = e.target.closest('button, .bn-btn');
        if (b && !b.disabled) buzz(8);
    }, { passive: true });
    var rec = $('modal-receipt');
    if (rec) {
        var rh = rec.classList.contains('hidden');
        new MutationObserver(function () {
            var h = rec.classList.contains('hidden');
            if (rh && !h) {
                var a = $('receipt-printable-area');
                if (!a || a.textContent.indexOf('COPIA') === -1) buzz([25, 45, 25]);
            }
            rh = h;
        }).observe(rec, { attributes: true, attributeFilter: ['class'] });
    }

    /* ---------------- Tarjetas: resplandor y efecto 3D con el cursor ---------------- */
    var CARD = '#main-app .bg-white.rounded-2xl, #main-app .chart-box, #main-app .seller-card, #main-app .hoy-card, #main-app #product-grid > div';
    var TILT = '.hoy-card[class*="c-"], #product-grid > div';
    var raf = 0, lastEv = null, tilted = null;
    function clearTilt(el) { if (el) { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); } }
    if (fine) {
        document.addEventListener('pointermove', function (e) {
            if (e.pointerType !== 'mouse' || !fxOn()) return;
            lastEv = e;
            if (raf) return;
            raf = requestAnimationFrame(function () {
                raf = 0;
                var ev = lastEv, t = ev.target.closest ? ev.target.closest(CARD) : null;
                if (tilted && tilted !== t) { clearTilt(tilted); tilted = null; }
                if (!t) return;
                var r = t.getBoundingClientRect();
                t.style.setProperty('--sx', (ev.clientX - r.left) + 'px');
                t.style.setProperty('--sy', (ev.clientY - r.top) + 'px');
                if (t.matches(TILT)) {
                    var rx = ((ev.clientY - (r.top + r.height / 2)) / (r.height / 2)) * -6;
                    var ry = ((ev.clientX - (r.left + r.width / 2)) / (r.width / 2)) * 8;
                    t.style.setProperty('--rx', rx.toFixed(2) + 'deg');
                    t.style.setProperty('--ry', ry.toFixed(2) + 'deg');
                    tilted = t;
                }
            });
        }, { passive: true });
        document.addEventListener('pointerleave', function () { clearTilt(tilted); tilted = null; });
    }

    window.uiFx = { isDark: function () { return root.classList.contains('dark'); }, order: ORDER };
})();
