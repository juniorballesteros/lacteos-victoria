/* Fusión segura de listas entre varios dispositivos (vendedores, conductores y dueño).
   En vez de que el último en guardar borre lo de los demás, se combinan los cambios:
   - lo nuevo de cada quien se conserva
   - lo borrado por alguien se borra
   - el inventario y los abonos se suman como diferencias (no se pisan) */

export const MERGE_CFG = {
    salesHistory:  { front: true },
    productionLogs:{ front: true },
    returnsLog:    { front: true },
    expenses:      { front: true },
    dailyMilkLogs: { front: true },
    clients:       { front: false },
    products:      { front: false, nums: ['kilos', 'blocks', 'stockUnits'] },
    clientDebts:   { front: false, nums: ['paidAmount'] }
};

export function hashItem(o) {
    const s = JSON.stringify(o);
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return h;
}

function toArray(v) {
    if (Array.isArray(v)) return v.filter(x => x != null);
    if (v && typeof v === 'object') return Object.values(v).filter(x => x != null);
    return [];
}

function hasIds(arr) { return arr.every(i => i && i.id !== undefined && i.id !== null); }

/* Foto compacta de cómo estaba la lista la última vez que la nube la confirmó */
export function makeBase(list, cfg) {
    const arr = toArray(list);
    const base = { ids: [], hash: {}, nums: {}, removed: [] };
    arr.forEach(it => {
        if (!it || it.id === undefined) return;
        base.ids.push(it.id);
        base.hash[it.id] = hashItem(it);
        if (cfg && cfg.nums) {
            const n = {};
            cfg.nums.forEach(f => { if (typeof it[f] === 'number') n[f] = it[f]; });
            base.nums[it.id] = n;
        }
    });
    return base;
}

function mergeItem(srv, mine, base, cfg) {
    // Si yo no toqué este registro, se queda lo que haya en la nube
    if (base && base.hash && base.hash[mine.id] === hashItem(mine)) return srv;
    const out = { ...mine };
    if (cfg.nums && base && base.nums && base.nums[mine.id]) {
        cfg.nums.forEach(f => {
            const b = base.nums[mine.id][f];
            if (typeof mine[f] === 'number' && typeof b === 'number') {
                const s = typeof srv[f] === 'number' ? srv[f] : b;
                out[f] = Math.round((s + (mine[f] - b)) * 1000) / 1000;
            }
        });
        if (cfg.nums.includes('paidAmount') && typeof out.totalAmount === 'number' && typeof out.paidAmount === 'number') {
            out.paidAmount = Math.min(out.totalAmount, Math.max(0, out.paidAmount));
            out.status = out.paidAmount >= out.totalAmount ? 'pagado' : (out.status === 'pagado' ? 'pendiente' : out.status);
        }
    }
    return out;
}

/* server = lo que hay en la nube, mine = mi lista local, base = foto de antes de mis cambios */
export function mergeLists(server, mine, base, cfg) {
    const srv = toArray(server);
    const mn = toArray(mine);
    cfg = cfg || {};
    if (!hasIds(srv) || !hasIds(mn)) return mn;           // sin identificadores no se puede fusionar: gana lo local

    const b = base && base.ids ? base : { ids: [], hash: {}, nums: {}, removed: [] };
    const baseIds = new Set(b.ids);
    const removed = new Set(b.removed || []);          // solo se borra lo que alguien borró de verdad
    const mineMap = new Map(mn.map(i => [i.id, i]));
    const srvIds = new Set(srv.map(i => i.id));

    const out = [];
    srv.forEach(it => {
        if (removed.has(it.id) && !mineMap.has(it.id)) return;   // yo lo borré a propósito
        const m = mineMap.get(it.id);
        out.push(m ? mergeItem(it, m, b, cfg) : it);
    });
    const adds = mn.filter(m => !srvIds.has(m.id) && !baseIds.has(m.id));   // mis registros nuevos
    return cfg.front ? [...adds, ...out] : [...out, ...adds];
}
