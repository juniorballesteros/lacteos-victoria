/* Reporte diario y cuadre de stock. Solo LEE los datos, no cambia nada. */
const n = v => Number(v) || 0;
const r2 = v => Math.round(v * 100) / 100;
const iso = v => { const s = String(v || ''); if (/^\d{4}-\d\d-\d\d/.test(s)) return s.slice(0, 10); const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : ''; };
const key = s => String(s || '').trim().toLowerCase();

export function buildReporte(st, dia, hoy = dia) {
    const mov = [];   // [fecha, tipo, producto, bloques, kg, und, litros, detalle]
    const add = (f, t, p = '', b = 0, k = 0, u = 0, l = 0, d = '', ts = 0) => mov.push([iso(f), t, p, r2(b), r2(k), r2(u), r2(l), d, ts]);
    (st.dailyMilkLogs || []).forEach(m => add(m.date, 'Leche recibida', '', 0, 0, 0, n(m.liters), m.providerName));
    (st.yieldLogs || []).forEach(y => add(y.date, 'Rendimiento', y.productName, 0, 0, 0, n(y.liters), `Salieron ${n(y.totalWeight)} ${y.yieldType || ''}`));
    (st.productionLogs || []).forEach(e => {
        const d = String(e.detail || ''), x = re => n((d.match(re) || [])[1]);
        add(e.date, 'Entrada a bodega', e.productName, x(/\+([\d.]+) blq/), x(/([\d.]+) kg/), x(/\+([\d.]+) unidades/), 0, '', n(e.id));
    });
    (st.salesHistory || []).filter(s => !s.isAbono).forEach(s => (s.items || []).forEach(i => {
        if (i.isReturn && !s.returnStockDeducted) return;
        const p = (st.products || []).find(q => q.id === i.id);
        add(s.rawDate || s.date, i.isReturn ? 'Salida por devolución' : 'Venta', p ? p.name : i.name, n(i.blocksEquivalent), n(i.kilos), n(i.units), 0, [s.clientName, s.sellerName].filter(Boolean).join(' / '), n(s.txId || s.id));
    }));
    (st.returnsLog || []).filter(r => r.mode !== 'cruce' && (r.restock || r.stockDeducted)).forEach(r => {
        const k = r.saleType === 'kilos';
        add(r.date, r.restock ? 'Devolución que volvió' : 'Salida por devolución', r.productName, n(r.blocks), k ? n(r.qty) : 0, k ? 0 : n(r.qty), 0, r.clientName, n(r.id));
    });

    // Saldo del día: se parte de lo que HAY hoy y se devuelve en el tiempo, sin sumar todo el historial
    const fecha = dia || hoy;
    const saldo = [];
    (st.products || []).forEach(p => {
        // Solo cuenta lo registrado desde que se creó este producto (si se borró y se volvió a crear, lo anterior no aplica)
        const creado = new Date(n(p.id));
        if (fecha < `${creado.getFullYear()}-${String(creado.getMonth() + 1).padStart(2, '0')}-${String(creado.getDate()).padStart(2, '0')}`) return;
        const suyos = mov.filter(m => key(m[2]) === key(p.name) && m[8] >= n(p.id));
        const signo = m => /Entrada|volvió/.test(m[1]) ? 1 : /Venta|Salida/.test(m[1]) ? -1 : 0;
        const medidas = p.saleType === 'kilos' ? [['bloques', 3, p.blocks], ['kg', 4, p.kilos]] : [['und', 5, p.stockUnits]];
        medidas.forEach(([u, c, hay]) => {
            let despues = 0, entro = 0, salio = 0;
            suyos.forEach(m => {
                const v = signo(m) * m[c];
                if (m[0] > fecha) despues += v;
                else if (m[0] === fecha) { if (v > 0) entro += v; else salio -= v; }
            });
            const quedo = n(hay) - despues;
            const fila = [p.name, u, r2(quedo - entro + salio), r2(entro), r2(salio), r2(quedo)];
            if (fila.slice(2).some(Boolean)) saldo.push(fila);
        });
    });

    const sel = mov.filter(m => !dia || m[0] === dia).sort((a, b) => b[0].localeCompare(a[0]));
    const dias = {};
    sel.forEach(m => {
        const d = dias[m[0]] = dias[m[0]] || { leche: 0, usada: 0, eb: 0, ek: 0, eu: 0, vb: 0, vk: 0, vu: 0 };
        if (m[1] === 'Leche recibida') d.leche += m[6];
        else if (m[1] === 'Rendimiento') d.usada += m[6];
        else { const t = /Entrada|volvió/.test(m[1]) ? 'e' : 'v'; d[t + 'b'] += m[3]; d[t + 'k'] += m[4]; d[t + 'u'] += m[5]; }
    });
    const resumen = Object.entries(dias).map(([f, d]) => [f, r2(d.leche), r2(d.usada), r2(d.leche - d.usada), r2(d.eb), r2(d.ek), r2(d.eu), r2(d.vb), r2(d.vk), r2(d.vu)]);
    return { mov: sel.map(m => m.slice(0, 8)), resumen, saldo, fecha };
}

const H_RES = ['Fecha', 'Leche recibida (L)', 'Leche trabajada (L)', 'Leche sin trabajar (L)', 'Entraron bloques', 'Entraron kg', 'Entraron und', 'Salieron bloques', 'Salieron kg', 'Salieron und'];
const H_MOV = ['Fecha', 'Movimiento', 'Producto', 'Bloques', 'Kg', 'Und', 'Litros', 'Detalle'];
const H_SAL = ['Producto', 'Medida', 'Había al empezar', 'Entró', 'Salió', 'Quedó'];

export function mountReporte(getState, csvCell, download, hoy) {
    const view = document.getElementById('view-inventario');
    if (!view) return () => {};
    const box = document.createElement('div');
    box.className = 'bg-white p-5 rounded-2xl border border-emerald-100 shadow-sm';
    box.innerHTML = `<h3 class="font-bold text-emerald-950 text-sm uppercase mb-3">Reporte diario de bodega</h3>
      <div class="flex flex-wrap gap-2 mb-3"><input type="date" aria-label="Día del reporte" class="px-3 py-2 rounded-xl border border-slate-200 text-sm">
      <button type="button" data-a="todos" class="text-xs bg-emerald-100 text-emerald-800 font-bold px-3 py-2 rounded-xl">Todos los días</button>
      <button type="button" data-a="excel" class="text-xs bg-emerald-700 text-white font-bold px-3 py-2 rounded-xl">Descargar Excel</button></div><div></div>`;
    view.appendChild(box);
    const input = box.querySelector('input'), out = box.lastElementChild;
    input.value = hoy();
    const tabla = (titulo, head, rows) => {
        const esc = v => String(v).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
        const tr = (r, t) => `<tr class="border-b border-slate-100">${r.map(c => `<${t} class="py-1 px-2 text-left whitespace-nowrap">${esc(c)}</${t}>`).join('')}</tr>`;
        return `<p class="font-bold text-xs mt-3 text-slate-700">${titulo}</p><div class="overflow-x-auto"><table class="text-xs text-slate-700">${tr(head, 'th')}${rows.length ? rows.map(r => tr(r, 'td')).join('') : '<tr><td class="py-2 px-2">No hay registros.</td></tr>'}</table></div>`;
    };
    const render = () => {
        const r = buildReporte(getState(), input.value, hoy());
        out.innerHTML = tabla('Resumen por día', H_RES, r.resumen) + tabla(`Bodega del ${r.fecha}`, H_SAL, r.saldo);
    };
    input.onchange = render;
    box.querySelector('[data-a="todos"]').onclick = () => { input.value = ''; render(); };
    box.querySelector('[data-a="excel"]').onclick = () => {
        const r = buildReporte(getState(), input.value, hoy());
        const filas = [['RESUMEN POR DÍA'], H_RES, ...r.resumen, [], ['MOVIMIENTOS'], H_MOV, ...r.mov, [], [`BODEGA DEL ${r.fecha}`], H_SAL, ...r.saldo];
        download(`reporte-${input.value || 'todos'}.csv`, '\uFEFF' + filas.map(f => f.map(csvCell).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
    };
    render();
    return render;
}
