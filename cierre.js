/* Cierre por día y por quincena. Solo LEE los datos. */
import { buildReporte } from './reporte.js?v=31';
const n = v => Number(v) || 0;
const r2 = v => Math.round(v * 100) / 100;
const $ = v => (v < 0 ? '-$' : '$') + Math.abs(Math.round(v)).toLocaleString('es-CO');

export function buildCierre(st, from, to, toISO, hoy) {
    const dias = {}, gastos = [], prod = {};
    const T = { vendido: 0, fiado: 0, efectivo: 0, nequi: 0, gastos: 0, leche: 0, gEf: 0, gNq: 0, litros: 0 };
    const dia = raw => {
        const f = toISO(raw);
        if (!f || f < from || f > to) return null;
        return dias[f] || (dias[f] = { f, vendido: 0, fiado: 0, efectivo: 0, nequi: 0, gastos: 0, leche: 0, litros: 0 });
    };
    const add = (d, k, v) => { d[k] += v; T[k] += v; };
    (st.salesHistory || []).forEach(s => {
        const d = dia(s.rawDate || s.date); if (!d) return;
        if (!s.isAbono) {
            add(d, 'vendido', n(s.totalVentaOriginal ?? n(s.total) + n(s.fiado)));
            add(d, 'fiado', n(s.fiado));
            (s.items || []).filter(i => !i.isReturn).forEach(i => {
                const p = prod[i.name] || (prod[i.name] = [i.name, 0, 0, 0]);
                p[1] += n(i.blocksEquivalent); p[2] += n(i.kilos); p[3] += n(i.units);
            });
        }
        if (s.total > 0) add(d, s.paymentMethod === 'Nequi' ? 'nequi' : 'efectivo', n(s.total));
    });
    (st.expenses || []).forEach(e => {
        const d = dia(e.date); if (!d || e.deductedInInvoice) return;
        const leche = e.paymentId || String(e.name || '').startsWith('Pago Quincena Leche');
        add(d, leche ? 'leche' : 'gastos', n(e.amount));
        T[e.method === 'Nequi' ? 'gNq' : 'gEf'] += n(e.amount);
        gastos.push([d.f, e.name, n(e.amount)]);
    });
    (st.dailyMilkLogs || []).forEach(m => { const d = dia(m.date); if (d) add(d, 'litros', n(m.liters)); });

    // Bodega del periodo: lo que había el primer día, lo que entró y salió, y lo que quedó el último
    const stock = {};
    const fin = to < hoy ? to : hoy;
    for (let t = new Date(from + 'T12:00:00Z'); t.toISOString().slice(0, 10) <= fin; t.setUTCDate(t.getUTCDate() + 1)) {
        buildReporte(st, t.toISOString().slice(0, 10), hoy).saldo.forEach(([p, u, habia, entro, salio, quedo]) => {
            const x = stock[p + u] || (stock[p + u] = [p, u, habia, 0, 0, 0]);
            x[3] = r2(x[3] + entro); x[4] = r2(x[4] + salio); x[5] = quedo;
        });
    }
    return {
        T, stock: Object.values(stock), gastos: gastos.sort((a, b) => a[0].localeCompare(b[0])),
        productos: Object.values(prod).map(p => [p[0], r2(p[1]), r2(p[2]), r2(p[3])]),
        dias: Object.values(dias).sort((a, b) => a.f.localeCompare(b.f))
    };
}

export function rango(tipo, f) {
    if (tipo === 'dia') return [f, f];
    const [y, m, d] = f.split('-').map(Number), mes = f.slice(0, 8);
    return d <= 15 ? [mes + '01', mes + '15'] : [mes + '16', mes + new Date(y, m, 0).getDate()];
}

export function mountCierre(getState, toISO, csvCell, download, hoy) {
    const view = document.getElementById('view-contabilidad');
    if (!view) return () => {};
    const box = document.createElement('div');
    box.className = 'bg-white p-5 rounded-2xl border border-emerald-100 shadow-sm mb-4';
    box.innerHTML = `<h3 class="font-bold text-emerald-950 text-sm uppercase mb-3">Cierre por día y quincena</h3>
      <div class="flex flex-wrap gap-2 mb-3"><select aria-label="Periodo" class="px-3 py-2 rounded-xl border border-slate-200 text-sm"><option value="dia">Día</option><option value="q">Quincena</option></select>
      <input type="date" aria-label="Fecha del cierre" class="px-3 py-2 rounded-xl border border-slate-200 text-sm">
      <button type="button" class="text-xs bg-emerald-700 text-white font-bold px-3 py-2 rounded-xl">Descargar Excel</button></div><div></div>`;
    view.prepend(box);
    const sel = box.querySelector('select'), input = box.querySelector('input'), out = box.lastElementChild;
    input.value = hoy();
    const secciones = () => {
        const [a, b] = rango(sel.value, input.value || hoy());
        const c = buildCierre(getState(), a, b, toISO, hoy()), T = c.T;
        const resumen = [['Total vendido', T.vendido], ['Quedó fiado', T.fiado], ['Cobrado en efectivo (con abonos)', T.efectivo], ['Cobrado por Nequi (con abonos)', T.nequi],
            ['Gastos', T.gastos], ['Pagos de leche', T.leche], ['Debe haber en efectivo', T.efectivo - T.gEf], ['Debe haber en Nequi', T.nequi - T.gNq]].map(r => [r[0], $(r[1])]);
        resumen.push(['Leche recibida (L)', r2(T.litros)]);
        return { a, b, lista: [
            ['Resumen', ['Concepto', 'Valor'], resumen],
            ['Día por día', ['Fecha', 'Vendido', 'Fiado', 'Cobrado', 'Gastos', 'Leche', 'Queda'],
                c.dias.map(d => [d.f, ...[d.vendido, d.fiado, d.efectivo + d.nequi, d.gastos, d.leche, d.efectivo + d.nequi - d.gastos - d.leche].map($)])],
            ['Qué se vendió', ['Producto', 'Bloques', 'Kg', 'Und'], c.productos],
            ['Qué se gastó', ['Fecha', 'Concepto', 'Valor'], c.gastos.map(g => [g[0], g[1], $(g[2])])],
            ['Bodega: lo que entró, salió y debe quedar', ['Producto', 'Medida', 'Había', 'Entró', 'Salió', 'Debe quedar'], c.stock]
        ] };
    };
    const esc = v => String(v).replace(/[&<>"]/g, x => `&#${x.charCodeAt(0)};`);
    const tr = (r, t) => `<tr class="border-b border-slate-100">${r.map(v => `<${t} class="py-1 px-2 text-left whitespace-nowrap">${esc(v)}</${t}>`).join('')}</tr>`;
    const render = () => {
        const s = secciones();
        out.innerHTML = `<p class="text-xs text-slate-500">Del ${s.a} al ${s.b}</p>` + s.lista.map(([t, h, rows]) =>
            `<p class="font-bold text-xs mt-3 text-slate-700">${t}</p><div class="overflow-x-auto"><table class="text-xs text-slate-700">${tr(h, 'th')}${rows.length ? rows.map(r => tr(r, 'td')).join('') : '<tr><td class="py-2 px-2">No hay registros.</td></tr>'}</table></div>`).join('');
    };
    sel.onchange = input.onchange = render;
    box.querySelector('button').onclick = () => {
        const s = secciones();
        const filas = s.lista.flatMap(([t, h, rows]) => [[t], h, ...rows, []]);
        download(`cierre-${s.a}_${s.b}.csv`, '\uFEFF' + filas.map(f => f.map(csvCell).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
    };
    render();
    return render;
}
