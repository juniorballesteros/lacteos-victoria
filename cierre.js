/* Cierre por día, semana y quincena, con faltantes de dinero. Solo LEE los datos de la app. */
import { buildReporte } from './reporte.js';
const n = v => Number(v) || 0;
const r2 = v => Math.round(v * 100) / 100;
const $ = v => (v < 0 ? '-$' : '$') + Math.abs(Math.round(v)).toLocaleString('es-CO');

export function buildCierre(st, from, to, toISO, hoy, falt = []) {
    const dias = {}, gastos = [], prod = {}, faltantes = [];
    const T = { vendido: 0, fiado: 0, efectivo: 0, nequi: 0, gastos: 0, leche: 0, gEf: 0, gNq: 0, litros: 0, falt: 0, fEf: 0, fNq: 0 };
    const dia = raw => {
        const f = toISO(raw);
        if (!f || f < from || f > to) return null;
        return dias[f] || (dias[f] = { f, vendido: 0, fiado: 0, efectivo: 0, nequi: 0, gastos: 0, leche: 0, litros: 0, falt: 0 });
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
    (falt || []).forEach(x => {
        const d = dia(x.date); if (!d) return;
        add(d, 'falt', n(x.amount));
        T[x.method === 'Nequi' ? 'fNq' : 'fEf'] += n(x.amount);
        faltantes.push({ id: x.id, f: d.f, method: x.method === 'Nequi' ? 'Nequi' : 'Efectivo', note: x.note || '', amount: n(x.amount) });
    });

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
        faltantes: faltantes.sort((a, b) => a.f.localeCompare(b.f)),
        productos: Object.values(prod).map(p => [p[0], r2(p[1]), r2(p[2]), r2(p[3])]),
        dias: Object.values(dias).sort((a, b) => a.f.localeCompare(b.f))
    };
}

/* dia | sem (lunes a domingo) | q (quincena) */
export function rango(tipo, f) {
    if (tipo === 'dia') return [f, f];
    if (tipo === 'sem') {
        const d = new Date(f + 'T12:00:00Z'), dow = (d.getUTCDay() + 6) % 7;
        d.setUTCDate(d.getUTCDate() - dow);
        const a = d.toISOString().slice(0, 10);
        d.setUTCDate(d.getUTCDate() + 6);
        return [a, d.toISOString().slice(0, 10)];
    }
    const [y, m, d] = f.split('-').map(Number), mes = f.slice(0, 8);
    return d <= 15 ? [mes + '01', mes + '15'] : [mes + '16', mes + new Date(y, m, 0).getDate()];
}

export function mountCierre(getState, toISO, csvCell, download, hoy, onChange = () => {}) {
    const view = document.getElementById('view-contabilidad');
    if (!view) return () => {};
    const box = document.createElement('div');
    box.className = 'bg-white p-5 rounded-2xl border border-emerald-100 shadow-sm mb-4';
    const cls = 'px-3 py-2 rounded-xl border border-slate-200 text-sm';
    box.innerHTML = `<h3 class="font-bold text-emerald-950 text-sm uppercase mb-3">Cierre por día, semana y quincena</h3>
      <div class="flex flex-wrap gap-2 mb-3"><select data-k="per" aria-label="Periodo" class="${cls}"><option value="dia">Día</option><option value="sem">Semana (lun a dom)</option><option value="q">Quincena</option></select>
      <input data-k="fecha" type="date" aria-label="Fecha del cierre" class="${cls}">
      <button type="button" data-a="excel" class="text-xs bg-emerald-700 text-white font-bold px-3 py-2 rounded-xl">Descargar Excel</button></div>
      <div class="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-3"><p class="font-bold text-xs text-amber-900 mb-2">Plata que falta (perdida o no aparece)</p>
      <div class="flex flex-wrap gap-2"><input data-k="ffecha" type="date" aria-label="Fecha del faltante" class="${cls}">
      <input data-k="fmonto" type="number" min="0" step="any" inputmode="decimal" placeholder="Valor $" aria-label="Valor faltante" class="${cls} w-28">
      <select data-k="fmet" aria-label="Método" class="${cls}"><option>Efectivo</option><option>Nequi</option></select>
      <input data-k="fnota" type="text" maxlength="80" placeholder="Nota (opcional)" aria-label="Nota" class="${cls} w-40">
      <button type="button" data-a="falt" class="text-xs bg-amber-600 text-white font-bold px-3 py-2 rounded-xl">Registrar faltante</button></div></div><div></div>`;
    view.prepend(box);
    const q = k => box.querySelector(`[data-k="${k}"]`);
    const sel = q('per'), input = q('fecha'), out = box.lastElementChild;
    input.value = hoy(); q('ffecha').value = hoy();
    const secciones = () => {
        const [a, b] = rango(sel.value, input.value || hoy());
        const c = buildCierre(getState(), a, b, toISO, hoy(), getState().faltantes || []), T = c.T;
        const resumen = [['Total vendido', T.vendido], ['Quedó fiado', T.fiado], ['Cobrado en efectivo (con abonos)', T.efectivo], ['Cobrado por Nequi (con abonos)', T.nequi],
            ['Gastos', T.gastos], ['Pagos de leche', T.leche],
            ['Debe haber en efectivo', T.efectivo - T.gEf], ['Debe haber en Nequi', T.nequi - T.gNq],
            ['Faltante en efectivo', T.fEf], ['Faltante en Nequi', T.fNq],
            ['HAY REALMENTE en efectivo', T.efectivo - T.gEf - T.fEf], ['HAY REALMENTE en Nequi', T.nequi - T.gNq - T.fNq],
            ['HAY REALMENTE en total', T.efectivo + T.nequi - T.gEf - T.gNq - T.fEf - T.fNq]].map(r => [r[0], $(r[1])]);
        resumen.push(['Leche recibida (L)', r2(T.litros)]);
        return { a, b, c, lista: [
            ['Resumen', ['Concepto', 'Valor'], resumen],
            ['Día por día', ['Fecha', 'Vendido', 'Fiado', 'Cobrado', 'Gastos', 'Leche', 'Faltante', 'Queda'],
                c.dias.map(d => [d.f, ...[d.vendido, d.fiado, d.efectivo + d.nequi, d.gastos, d.leche, d.falt, d.efectivo + d.nequi - d.gastos - d.leche - d.falt].map($)])],
            ['Qué se vendió', ['Producto', 'Bloques', 'Kg', 'Und'], c.productos],
            ['Qué se gastó', ['Fecha', 'Concepto', 'Valor'], c.gastos.map(g => [g[0], g[1], $(g[2])])],
            ['Faltantes de dinero', ['Fecha', 'Método', 'Nota', 'Valor'], c.faltantes.map(x => [x.f, x.method, x.note, $(x.amount)])],
            ['Bodega: lo que entró, salió y debe quedar', ['Producto', 'Medida', 'Había', 'Entró', 'Salió', 'Debe quedar'], c.stock]
        ] };
    };
    const esc = v => String(v).replace(/[&<>"']/g, x => `&#${x.charCodeAt(0)};`);
    const tr = (r, t, extra = '') => `<tr class="border-b border-slate-100">${r.map(v => `<${t} class="py-1 px-2 text-left whitespace-nowrap">${esc(v)}</${t}>`).join('')}${extra}</tr>`;
    const render = () => {
        const s = secciones();
        out.innerHTML = `<p class="text-xs text-slate-500">Del ${s.a} al ${s.b}</p>` + s.lista.map(([t, h, rows]) => {
            const f = t === 'Faltantes de dinero';
            const body = rows.length ? rows.map((r, i) => tr(r, 'td', f ? `<td class="py-1 px-2"><button type="button" data-del="${esc(s.c.faltantes[i].id)}" class="text-xs text-red-600 font-bold">Quitar</button></td>` : '')).join('') : '<tr><td class="py-2 px-2">No hay registros.</td></tr>';
            return `<p class="font-bold text-xs mt-3 text-slate-700">${t}</p><div class="overflow-x-auto"><table class="text-xs text-slate-700">${tr(h, 'th', f ? '<th></th>' : '')}${body}</table></div>`;
        }).join('');
    };
    sel.onchange = input.onchange = render;
    q('ffecha').onchange = () => {};
    box.querySelector('[data-a="falt"]').onclick = () => {
        const monto = Number(q('fmonto').value);
        if (!(monto > 0) || !q('ffecha').value) { q('fmonto').focus(); return; }
        const st = getState();
        st.faltantes = [...(st.faltantes || []), { id: 'f' + Date.now() + Math.random().toString(36).slice(2, 6), date: q('ffecha').value, amount: monto, method: q('fmet').value, note: q('fnota').value.trim() }];
        onChange();
        q('fmonto').value = ''; q('fnota').value = '';
        input.value = q('ffecha').value;   // para ver el periodo donde quedó el faltante
        render();
    };
    out.onclick = e => {
        const b = e.target.closest && e.target.closest('[data-del]');
        if (!b) return;
        const st = getState(), id = b.getAttribute('data-del');
        st.faltantes = (st.faltantes || []).filter(x => x.id !== id);
        onChange();
        render();
    };
    box.querySelector('[data-a="excel"]').onclick = () => {
        const s = secciones();
        const filas = s.lista.flatMap(([t, h, rows]) => [[t], h, ...rows, []]);
        download(`cierre-${s.a}_${s.b}.csv`, '\uFEFF' + filas.map(f => f.map(csvCell).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
    };
    render();
    return render;
}
