/* v24: títulos que aparecen desde desenfoque y tarjetas en cascada. No lee ni cambia datos. */
(function () {
    'use strict';
    var app = document.getElementById('main-app');
    var views = Array.prototype.slice.call(document.querySelectorAll('section[id^="view-"]'));
    if (!app || !views.length) return;
    var NAMES = { cuentas: 'Cuentas por cobrar', ventas: 'Nueva venta', historial: 'Historial de caja',
        inventario: 'Inventario en bodega', leche: 'Acopio de leche', vehiculos: 'Control de vehículos',
        gastos: 'Gastos del negocio', contabilidad: 'Balance mensual' };
    var title = document.createElement('h2');
    title.className = 'v24-title hidden';
    views[0].parentNode.insertBefore(title, views[0]);
    var last = '', timer = 0;

    function fxOn() { return !document.documentElement.classList.contains('fx-off'); }
    // Nunca animar contenedores de elementos fijos (el desenfoque los descolocaría)
    function safe(el) {
        return [el].concat(Array.prototype.slice.call(el.querySelectorAll('*'))).every(function (n) {
            return getComputedStyle(n).position !== 'fixed';
        });
    }
    function clean() {
        Array.prototype.forEach.call(document.querySelectorAll('.v24-in'), function (el) { el.classList.remove('v24-in'); });
    }
    function cascade(view) {
        clearTimeout(timer); clean();
        if (!fxOn()) return;
        var list = [];
        Array.prototype.forEach.call(view.children, function (c) {
            var grid = c.classList.contains('grid') || c.classList.contains('hoy-grid');
            list = list.concat(grid ? Array.prototype.slice.call(c.children) : [c]);
        });
        list.filter(function (el) { return el.offsetParent !== null && safe(el); }).forEach(function (el, i) {
            el.style.setProperty('--i', Math.min(i, 8));
            el.classList.add('v24-in');
        });
        timer = setTimeout(clean, 1500);
    }
    function sync() {
        var view = views.filter(function (v) { return !v.classList.contains('hidden'); })[0];
        var id = view && !app.classList.contains('hidden') ? view.id : '';
        if (id === last) return;
        last = id;
        var name = NAMES[id.replace('view-', '')];
        title.classList.toggle('hidden', !name);
        title.textContent = '';
        (name || '').split(' ').forEach(function (w, i) {
            var s = document.createElement('span');
            s.textContent = w; s.style.setProperty('--i', i);
            title.appendChild(s); title.appendChild(document.createTextNode(' '));
        });
        var hoy = document.getElementById('hoy-title');
        if (hoy) hoy.classList.toggle('v24-word', id === 'view-hoy');
        if (view && id) cascade(view);
    }
    var obs = new MutationObserver(sync);
    views.concat(app).forEach(function (el) { obs.observe(el, { attributes: true, attributeFilter: ['class'] }); });
    sync();
})();
