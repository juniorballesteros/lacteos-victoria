// Importar los SDKs necesarios de Firebase (versión modular 13.2.0)
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js";
import { getDatabase, ref, set, get, update, onValue, runTransaction } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-database.js";
import { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";
// @ts-ignore
import { checkPassword, requestReset } from "./auth.js?v=32";

// Credenciales oficiales de tu proyecto en Firebase
const firebaseConfig = {
    apiKey: "AIzaSyAXWC6FgkeLlOtzH4_gPTwkRQzKrbAPCkE",
    authDomain: "lacteosvictoria-2b574.firebaseapp.com",
    databaseURL: "https://lacteosvictoria-2b574-default-rtdb.firebaseio.com",
    projectId: "lacteosvictoria-2b574",
    storageBucket: "lacteosvictoria-2b574.appfirebasestorage.app",
    messagingSenderId: "1010099938727",
    appId: "1:1010099938727:web:4ad61b1e0ae7cb98768282",
    measurementId: "G-NB2W7V2TGB"
};

// @ts-ignore (la versión ?v= en la ruta fuerza a descargar el archivo nuevo)
import { APP_VERSION, NOVEDADES } from "./novedades.js?v=32";
// @ts-ignore
import { BRAND } from "./config.js?v=32";
// @ts-ignore
import { MERGE_CFG, makeBase, mergeLists } from "./merge.js?v=32";
import { mountCierre } from "./cierre.js?v=32";
import { mountReporte } from "./reporte.js?v=32";

// Inicializar Firebase y Base de Datos
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const auth = getAuth(app);
auth.languageCode = 'es';
const authApi = {
    signIn: async (e, p) => (await signInWithEmailAndPassword(auth, e, p)).user,
    create: async (e, p) => (await createUserWithEmailAndPassword(auth, e, p)).user,
    sendReset: (e) => sendPasswordResetEmail(auth, e),
    signOut: () => signOut(auth)
};

// Claves de almacenamiento en Firebase
const DEFAULT_STORAGE_KEY = 'lacteos_app_master_db';
const USERS_REGISTRY_KEY = 'lacteos_users_registry';
const LOCAL_USERS_CACHE_KEY = 'lacteos_local_users_cache_v4';
const PRIMARY_OWNER_EMAIL = 'ballesterosjunior3@gmail.com';
const DEFAULT_CLIENT_ZONES = ['Ubaté', 'Bogotá', 'Lenguazaque'];



// ===================== v11: AVISOS, CONEXIÓN, SIN SEÑAL, NOVEDADES =====================
const LOW_STOCK = { kilos: 5, units: 5, blocks: 2 };
let pendingStockAlert = '';
const PENDING_PREFIX = 'lacteos_pending_v1:';
const CACHE_PREFIX = 'lacteos_cache_v1:';
const SEEN_VERSION_KEY = 'lacteos_seen_version';
const TICKET_KEY = 'lacteos_ticket_width';
let isOnline = true;
let unsubscribeConnection = null;
let pendingReplayDone = false;
const lastServer = {};
const inflight = {};
let checkoutVisible = false;
let posFilter = 'todos';
let lastCierreText = '';
let lastFocusedBeforeModal = null;

function normText(v) {
    return String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function showToast(message, tone = 'emerald') {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast' + (tone === 'amber' ? ' toast-amber' : tone === 'red' ? ' toast-red' : '');
    el.textContent = message;
    root.appendChild(el);
    setTimeout(() => {
        el.style.transition = 'opacity .25s';
        el.style.opacity = '0';
        setTimeout(() => el.remove(), 280);
    }, 3200);
}


// ----- Marca: nombre de la app (config.js) y nombre de la empresa del dueño -----
const LAST_COMPANY_KEY = 'lacteos_last_company';

function rememberCompany(name) {
    const clean = String(name || '').trim();
    if (!clean) return;
    try { localStorage.setItem(LAST_COMPANY_KEY, clean); } catch (_) {}
    document.title = `${clean} — Sistema de Gestión`;
}

function applyBrandToLogin() {
    let last = '';
    try { last = (localStorage.getItem(LAST_COMPANY_KEY) || '').trim(); } catch (_) {}
    const name = last || BRAND.appName;
    const titleEl = document.getElementById('display-company-title');
    if (titleEl) titleEl.textContent = name;
    const tagEl = document.getElementById('display-tagline');
    if (tagEl) tagEl.textContent = BRAND.tagline;
    document.title = `${name} — Sistema de Gestión`;
}


// ===================== v14: REPORTAR UN PROBLEMA (WhatsApp) Y FONDO =====================
const recentErrors = [];
function pushRecentError(msg) {
    recentErrors.push(String(msg).slice(0, 140));
    if (recentErrors.length > 3) recentErrors.shift();
}
window.addEventListener('error', (e) => pushRecentError(`${e.message} (línea ${e.lineno})`));
window.addEventListener('unhandledrejection', (e) => pushRecentError('Promesa: ' + ((e.reason && e.reason.message) || e.reason)));

const SECTION_NAMES = {
    hoy: 'Hoy', cuentas: 'Cuentas por Cobrar', ventas: 'Ventas (POS)', historial: 'Historial de Caja',
    inventario: 'Inventario', leche: 'Acopio de Leche', vehiculos: 'Rendimiento', gastos: 'Gastos', contabilidad: 'Balance Mensual'
};
let reportType = 'Algo falla';

function currentSectionName() {
    const v = document.querySelector('main > section:not(.hidden)');
    const key = v ? v.id.replace('view-', '') : '';
    return SECTION_NAMES[key] || key || 'Desconocida';
}

function describeDevice() {
    const ua = navigator.userAgent || '';
    let os = 'Dispositivo';
    let m;
    if ((m = ua.match(/Android\s([\d.]+)/))) os = 'Android ' + m[1];
    else if (/iPhone|iPad/.test(ua)) os = 'iOS';
    else if (/Windows NT/.test(ua)) os = 'Windows';
    else if (/Mac OS X/.test(ua)) os = 'Mac';
    else if (/Linux/.test(ua)) os = 'Linux';
    let br = 'navegador';
    if (/Edg\//.test(ua)) br = 'Edge';
    else if (/OPR\//.test(ua)) br = 'Opera';
    else if (/Chrome\//.test(ua)) br = 'Chrome';
    else if (/Firefox\//.test(ua)) br = 'Firefox';
    else if (/Safari\//.test(ua)) br = 'Safari';
    const mode = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) ? 'app instalada' : 'navegador';
    return `${os} · ${br} (${mode}) · ${window.innerWidth}x${window.innerHeight}`;
}

function buildReportMessage() {
    const text = (document.getElementById('report-text').value || '').trim();
    const tech = document.getElementById('report-tech').checked;
    const role = state.currentUserRole === 'conductor' ? 'Conductor' : (state.currentUserRole === 'vendedor' ? 'Vendedor' : 'Dueño');
    const lines = [
        `*Reporte — ${BRAND.appName}*`,
        `Tipo: ${reportType}`,
        `Empresa: ${state.companyName}`,
        `Usuario: ${state.currentUserEmail || 'sin sesión'} (${role})`,
        `Pantalla: ${currentSectionName()}`
    ];
    if (tech) {
        lines.push(`Versión: ${APP_VERSION} · ${isOnline ? 'En línea' : 'Sin señal'}`);
        lines.push(`Dispositivo: ${describeDevice()}`);
        lines.push(`Fecha: ${new Date().toLocaleString('es-CO')}`);
        if (recentErrors.length) lines.push(`Errores recientes: ${recentErrors.join(' | ')}`);
    }
    lines.push('', 'Descripción:', text);
    return lines.join('\n');
}

function openReportModal() {
    const modal = document.getElementById('modal-report');
    if (!modal) return;
    rememberFocus();
    document.getElementById('report-text').value = '';
    updateReportCount();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    document.getElementById('report-text').focus();
}

function closeReportModal() {
    const modal = document.getElementById('modal-report');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    restoreFocus();
}

function setReportType(btn) {
    reportType = btn.dataset.rtype;
    document.querySelectorAll('#modal-report [data-rtype]').forEach(b => {
        const on = b === btn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
}

function updateReportCount() {
    const t = document.getElementById('report-text');
    const c = document.getElementById('report-count');
    if (t && c) c.textContent = `${t.value.length}/1200`;
}

function reportIsValid() {
    const text = (document.getElementById('report-text').value || '').trim();
    if (text.length < 5) {
        showToast('Cuéntanos un poco más qué está pasando', 'amber');
        document.getElementById('report-text').focus();
        return false;
    }
    return true;
}

function sendReportWhatsApp() {
    if (!reportIsValid()) return;
    const url = `https://wa.me/${BRAND.supportWhatsApp}?text=${encodeURIComponent(buildReportMessage())}`;
    const w = window.open(url, '_blank', 'noopener');
    if (!w) window.location.href = url;
    closeReportModal();
    showToast('Se abrió WhatsApp: toca "Enviar" para mandarnos el reporte');
}

async function copyReport() {
    if (!reportIsValid()) return;
    const msg = buildReportMessage().replace(/\*/g, '');
    try {
        await navigator.clipboard.writeText(msg);
        showToast('Mensaje copiado: pégalo en WhatsApp');
    } catch (_) {
        const ta = document.createElement('textarea');
        ta.value = msg; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); showToast('Mensaje copiado: pégalo en WhatsApp'); } catch (__) { showToast('No se pudo copiar', 'amber'); }
        ta.remove();
    }
}

function setAppBackground(on) {
    if (window.appFx) window.appFx.setEnabled(on);
    showToast(on ? 'Animaciones activadas' : 'Animaciones apagadas');
}

function syncBgToggle() {
    const el = document.getElementById('bg-fx-toggle');
    if (el) el.checked = window.appFx ? window.appFx.enabled() : true;
}


// ===================== v15: VENDEDOR DE RUTA, EQUIPO Y CUADRE =====================
function isStaffRole() { return state.currentUserRole === 'conductor' || state.currentUserRole === 'vendedor'; }

function displayNameFromEmail(e) {
    const n = String(e || '').split('@')[0].replace(/[._\-]+/g, ' ').trim();
    return n ? n.replace(/\b\w/g, c => c.toUpperCase()) : 'Vendedor';
}

// Quién hizo cada venta (para que el dueño sepa qué sale y cuánto debe entregar cada uno)
function sellerTag() {
    if (state.currentUserRole === 'vendedor') {
        return { seller: state.currentUserEmail || '', sellerName: state.currentUserName || displayNameFromEmail(state.currentUserEmail) };
    }
    return { seller: state.currentUserEmail || '', sellerName: 'Dueño' };
}

function round1(n) { return Math.round((n || 0) * 10) / 10; }
const fmtMoney = n => `$${Math.round(n || 0).toLocaleString('es-CO')}`;

function qtyText(bucket) {
    const parts = Object.entries(bucket).map(([name, q]) => {
        const p = [];
        if (q.kilos) p.push(`${round1(q.kilos)} kg`);
        if (q.units) p.push(`${q.units} und`);
        return p.length ? `${name} ${p.join(' + ')}` : '';
    }).filter(Boolean);
    return parts.length ? parts.join(' · ') : '—';
}

function sellerStatsForDay(day) {
    const map = new Map();
    state.salesHistory.forEach(sale => {
        if (toISODate(sale.rawDate || sale.date) !== day) return;
        const key = sale.seller || '__dueno';
        let g = map.get(key);
        if (!g) { g = { key, name: sale.sellerName || 'Dueño / Caja', n: 0, vendido: 0, efectivo: 0, nequi: 0, fiado: 0, abonos: 0, out: {}, back: {} }; map.set(key, g); }
        if (sale.isAbono) {
            if (sale.total > 0) g.abonos += sale.total;
        } else {
            g.n++;
            g.vendido += (sale.totalVentaOriginal != null) ? sale.totalVentaOriginal : ((sale.total || 0) + (sale.fiado || 0));
            g.fiado += sale.fiado || 0;
            (sale.items || []).forEach(it => {
                const bucket = it.isReturn ? g.back : g.out;
                const e = bucket[it.name] || (bucket[it.name] = { kilos: 0, units: 0 });
                if (it.saleType === 'kilos') e.kilos += Number(it.kilos) || 0; else e.units += Number(it.units) || 0;
            });
        }
        if (sale.total > 0) { if (sale.paymentMethod === 'Nequi') g.nequi += sale.total; else g.efectivo += sale.total; }
    });
    return [...map.values()].sort((a, b) => b.vendido - a.vendido);
}

function sellerReportText(g, day) {
    const long = new Date(day + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return `*Cierre de ruta — ${state.companyName}*\n`
        + `Vendedor: ${g.name}\n${long}\n\n`
        + `Ventas: ${g.n} · Vendido: ${fmtMoney(g.vendido)}\n`
        + `Efectivo a entregar: ${fmtMoney(g.efectivo)}\n`
        + `Nequi: ${fmtMoney(g.nequi)} · Quedó fiado: ${fmtMoney(g.fiado)}\n\n`
        + `Salió: ${qtyText(g.out)}\n`
        + `Devoluciones: ${qtyText(g.back)}`;
}

let lastSellerCierre = '';
function renderSellerSummary() {
    const box = document.getElementById('seller-summary');
    if (!box || state.currentUserRole !== 'vendedor') return;
    const day = getLocalDateString();
    const g = sellerStatsForDay(day).find(x => x.key === (state.currentUserEmail || '')) ||
        { key: state.currentUserEmail, name: state.currentUserName || 'Vendedor', n: 0, vendido: 0, efectivo: 0, nequi: 0, fiado: 0, abonos: 0, out: {}, back: {} };
    lastSellerCierre = sellerReportText(g, day);
    box.innerHTML = `
        <div class="flex items-center justify-between gap-2 mb-3">
            <div><p class="text-xs font-bold text-emerald-700 uppercase">Mi resumen de hoy</p><p class="text-sm font-bold text-emerald-950">${esc(g.name)}</p></div>
            <button type="button" onclick="shareSellerCierre()" class="text-sm bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-2 rounded-xl">Enviar cierre</button>
        </div>
        <div class="seller-grid">
            <div><span>Vendido</span><b>${fmtMoney(g.vendido)}</b></div>
            <div><span>A entregar (efectivo)</span><b>${fmtMoney(g.efectivo)}</b></div>
            <div><span>Nequi</span><b>${fmtMoney(g.nequi)}</b></div>
            <div><span>Fiado</span><b>${fmtMoney(g.fiado)}</b></div>
        </div>
        <p class="text-xs text-slate-600 mt-3"><b>Salió:</b> ${esc(qtyText(g.out))}</p>
        <p class="text-xs text-slate-600 mt-1"><b>Devoluciones:</b> ${esc(qtyText(g.back))}</p>`;
}

function shareSellerCierre() {
    if (!lastSellerCierre) renderSellerSummary();
    window.open('https://wa.me/?text=' + encodeURIComponent(lastSellerCierre), '_blank', 'noopener');
}

function renderSellersCard(day) {
    const box = document.getElementById('hoy-sellers-card');
    const list = document.getElementById('hoy-sellers');
    if (!box || !list) return;
    const groups = sellerStatsForDay(day);
    const hasTeam = (state.team || []).some(t => t.role === 'vendedor' && t.status !== 'removed');
    const hasStaffSales = groups.some(g => g.key !== '__dueno' && g.key !== (state.currentUserEmail || ''));
    box.classList.toggle('hidden', !(hasTeam || hasStaffSales));
    list.innerHTML = groups.length ? groups.map(g => `
        <details class="seller-row">
            <summary>
                <span class="seller-name">${esc(g.name)}</span>
                <span class="seller-meta">${g.n} ${g.n === 1 ? 'venta' : 'ventas'} · ${fmtMoney(g.vendido)}</span>
                <span class="seller-cash">Entrega ${fmtMoney(g.efectivo)}</span>
            </summary>
            <div class="seller-detail">
                <div class="seller-grid">
                    <div><span>Efectivo</span><b>${fmtMoney(g.efectivo)}</b></div>
                    <div><span>Nequi</span><b>${fmtMoney(g.nequi)}</b></div>
                    <div><span>Fiado</span><b>${fmtMoney(g.fiado)}</b></div>
                    <div><span>Abonos</span><b>${fmtMoney(g.abonos)}</b></div>
                </div>
                <p><b>Salió:</b> ${esc(qtyText(g.out))}</p>
                <p><b>Devoluciones (entró):</b> ${esc(qtyText(g.back))}</p>
            </div>
        </details>`).join('') : '<p class="text-sm text-slate-500">Todavía no hay ventas este día.</p>';
}

// ----- Equipo de ventas (el dueño aprueba o bloquea) -----
let staffKickShown = false;
let prevPendingTeam = null;

function enforceStaffAccess() {
    if (!isStaffRole() || staffKickShown) return;
    const key = emailToFirebaseKey(state.currentUserEmail || '');
    const me = (state.team || []).find(t => emailToFirebaseKey(t.email) === key);
    if (me && me.status && me.status !== 'active') {
        staffKickShown = true;
        logout();
        appAlert('El dueño desactivó tu acceso. Si crees que es un error, habla con él.', { title: 'Acceso Desactivado', tone: 'red' })
            .then(() => { staffKickShown = false; });
    }
}

function renderTeamList() {
    const list = document.getElementById('team-list');
    const section = document.getElementById('team-section');
    if (!list || !section) return;
    if (isStaffRole()) { section.classList.add('hidden'); return; }
    const members = (state.team || []).filter(t => t.status !== 'removed');
    section.classList.remove('hidden');
    if (!members.length) {
        list.innerHTML = '<p class="text-xs text-slate-500">Aún no tienes vendedores. Pídeles que se registren como "Vendedor de Ruta" con tu correo y aparecerán aquí para que los apruebes.</p>';
        return;
    }
    const label = { pending: ['Pendiente', 'bg-amber-100 text-amber-800'], active: ['Activo', 'bg-emerald-100 text-emerald-800'], blocked: ['Bloqueado', 'bg-red-100 text-red-700'] };
    list.innerHTML = members.map(m => {
        const k = emailToFirebaseKey(m.email);
        const [txt, cls] = label[m.status] || label.active;
        const role = m.role === 'conductor' ? 'Conductor' : 'Vendedor';
        const btns = m.status === 'active'
            ? `<button type="button" onclick="setTeamStatus('${k}','blocked')" class="team-btn bg-red-100 text-red-700">Bloquear</button>`
            : `<button type="button" onclick="setTeamStatus('${k}','active')" class="team-btn bg-emerald-600 text-white">${m.status === 'pending' ? 'Aprobar' : 'Activar'}</button>`;
        return `<div class="team-row"><div class="min-w-0"><p class="font-bold text-slate-800 text-sm truncate">${esc(m.name || displayNameFromEmail(m.email))} <span class="text-[11px] font-semibold text-slate-500">· ${role}</span></p><p class="text-[11px] text-slate-500 truncate">${esc(m.email)}</p></div><div class="flex items-center gap-2 flex-none"><span class="px-2 py-1 rounded-full text-[11px] font-bold ${cls}">${txt}</span>${btns}<button type="button" onclick="setTeamStatus('${k}','removed')" class="team-btn bg-slate-100 text-slate-600" aria-label="Quitar de la lista">✕</button></div></div>`;
    }).join('');
}

async function setTeamStatus(emailKey, status) {
    const m = (state.team || []).find(t => emailToFirebaseKey(t.email) === emailKey);
    if (!m || !currentWorkspaceKey) return;
    if (status === 'blocked' || status === 'removed') {
        const ok = await appConfirm(status === 'blocked'
            ? `¿Bloquear a ${m.name || m.email}? No podrá entrar a la app hasta que lo actives de nuevo.`
            : `¿Quitar a ${m.name || m.email} de la lista? Quedará sin acceso.`, { title: 'Confirmar', tone: 'amber', confirmText: 'Sí, continuar' });
        if (!ok) return;
    }
    try {
        await update(ref(db, `${currentWorkspaceKey}/team/${emailKey}`), { status });
        const u = await fetchRegisteredUser(m.email);
        if (u) { u.status = status === 'removed' ? 'blocked' : status; await persistRegisteredUser(u); }
        showToast(status === 'active' ? `${m.name || m.email} ya puede entrar` : status === 'blocked' ? 'Acceso bloqueado' : 'Quitado de la lista');
    } catch (err) {
        console.error('Error actualizando equipo:', err);
        appAlert('No se pudo actualizar. Revisa tu conexión e intenta de nuevo.', { title: 'Sin Conexión', tone: 'red' });
    }
}

// ----- Guardado sin señal: cambios pendientes + copia local de los datos -----
function readPending(key = currentWorkspaceKey) {
    if (!key) return {};
    let p = {};
    try { p = JSON.parse(localStorage.getItem(PENDING_PREFIX + key) || '{}') || {}; } catch (_) { return {}; }
    // Pendientes guardados por versiones anteriores (lista completa) → formato de fusión
    Object.keys(p).forEach(k => {
        if (MERGE_CFG[k] && Array.isArray(p[k])) p[k] = { m: 1, value: p[k], base: makeBase([], MERGE_CFG[k]) };
    });
    return p;
}

function writePending(obj, key = currentWorkspaceKey) {
    if (!key) return;
    try {
        if (Object.keys(obj).length) localStorage.setItem(PENDING_PREFIX + key, JSON.stringify(obj));
        else localStorage.removeItem(PENDING_PREFIX + key);
    } catch (err) {
        console.warn('No se pudo guardar el respaldo local de cambios pendientes:', err);
    }
    updateSyncPill();
}

function cacheKeysForRole() {
    // El conductor solo guarda en el teléfono lo que necesita para registrar leche
    if (state.currentUserRole === 'conductor') return ['milkProviders', 'dailyMilkLogs'];
    if (state.currentUserRole === 'vendedor') return ['products', 'clients', 'clientDebts', 'salesHistory'];
    return SYNC_KEYS;
}

function writeWorkspaceCache() {
    if (!currentWorkspaceKey) return;
    try {
        const o = {};
        cacheKeysForRole().forEach(k => { o[k] = (MERGE_CFG[k] && lastServer[k] !== undefined) ? lastServer[k] : state[k]; });
        if (state.currentUserRole === 'vendedor') {
            const me = state.currentUserEmail;
            o.salesHistory = toArr(lastServer.salesHistory).filter(s => s && s.seller === me);
        }
        localStorage.setItem(CACHE_PREFIX + currentWorkspaceKey, JSON.stringify(o));
    } catch (_) { /* si no cabe, la app sigue funcionando en línea */ }
}

function deepClone(o) { return (o === undefined || o === null) ? o : JSON.parse(JSON.stringify(o)); }

function toArr(v) {
    if (Array.isArray(v)) return v;
    if (v && typeof v === 'object') return Object.values(v);
    return [];
}

// Lista = lo que hay en la nube + mis cambios que aún no se han enviado
function overlayKey(k, serverVal) {
    const p = readPending()[k];
    // Siempre copias nuevas: lo que se muestra nunca comparte objetos con "lo que hay en la nube"
    if (p && p.m) return deepClone(mergeLists(serverVal, p.value, p.base, MERGE_CFG[k]));
    return deepClone(toArr(serverVal));
}

function hydrateFromCache(key) {
    try {
        const raw = localStorage.getItem(CACHE_PREFIX + key);
        const pending = readPending(key);
        if (!raw && !Object.keys(pending).length) return false;
        const c = raw ? JSON.parse(raw) : {};
        SYNC_KEYS.forEach(k => {
            if (c[k] === undefined || c[k] === null) return;
            if (MERGE_CFG[k]) lastServer[k] = deepClone(c[k]);
            state[k] = MERGE_CFG[k] ? deepClone(toArr(c[k])) : c[k];
        });
        Object.keys(pending).forEach(k => {
            if (!SYNC_KEYS.includes(k) || pending[k] === null) return;
            if (MERGE_CFG[k]) { if (pending[k].m) state[k] = overlayKey(k, lastServer[k]); }
            else state[k] = pending[k];
        });
        snapshotSyncState();
        return true;
    } catch (_) { return false; }
}

// ----- Envío seguro de listas compartidas (fusión en la nube) -----
function flushKey(ws, key) {
    if (inflight[key] || !isOnline || ws !== currentWorkspaceKey) return;
    const p = readPending(ws)[key];
    if (!p || !p.m) return;
    inflight[key] = true;
    const sentJson = JSON.stringify(p.value);
    const cfg = MERGE_CFG[key];
    runTransaction(ref(db, `${ws}/${key}`), (cur) => mergeLists(cur, p.value, p.base, cfg), { applyLocally: false })
        .then((res) => {
            inflight[key] = false;
            if (ws !== currentWorkspaceKey) return;
            if (res && res.snapshot) lastServer[key] = deepClone(res.snapshot.val());
            const cur = readPending(ws);
            const c = cur[key];
            if (c && c.m) {
                if (JSON.stringify(c.value) === sentJson) delete cur[key];
                else {
                    // lo enviado ya está en la nube; se conservan los borrados hechos mientras se enviaba
                    const nuevos = (c.base.removed || []).filter(id => !(p.base.removed || []).includes(id));
                    c.base = { ...makeBase(p.value, cfg), removed: nuevos };
                }
            }
            writePending(cur, ws);
            rebuildMergeState();
            if (cur[key]) flushKey(ws, key);
        })
        .catch((err) => {
            inflight[key] = false;
            console.error('No se pudo enviar ' + key + ':', err);
        });
}

function flushAllMerge() {
    const ws = currentWorkspaceKey;
    if (!ws) return;
    Object.keys(readPending(ws)).forEach(k => { if (MERGE_CFG[k]) flushKey(ws, k); });
}

function rebuildMergeState() {
    Object.keys(MERGE_CFG).forEach(k => {
        if (lastServer[k] !== undefined) state[k] = overlayKey(k, lastServer[k]);
    });
    snapshotSyncState();
    writeWorkspaceCache();
    refreshAllVisibleTables();
}

function replayPendingIfAny() {
    if (pendingReplayDone || !currentWorkspaceKey) return;
    pendingReplayDone = true;
    const ws = currentWorkspaceKey;
    const pending = readPending(ws);
    const keys = Object.keys(pending).filter(k => SYNC_KEYS.includes(k) && !MERGE_CFG[k]);
    if (!keys.length) return;
    const payload = {};
    const sentJson = {};
    keys.forEach(k => { payload[k] = pending[k]; sentJson[k] = JSON.stringify(pending[k] ?? null); });
    update(ref(db, ws), payload).then(() => {
        const cur = readPending(ws);
        keys.forEach(k => { if (JSON.stringify(cur[k] ?? null) === sentJson[k]) delete cur[k]; });
        writePending(cur, ws);
        showToast('Se enviaron los cambios que hiciste sin señal');
    }).catch(err => {
        console.error('No se pudieron enviar los cambios pendientes:', err);
        pendingReplayDone = false;
    });
}

function updateSyncPill() {
    const pill = document.getElementById('sync-status');
    const txt = document.getElementById('sync-text');
    if (!pill || !txt) return;
    const n = currentWorkspaceKey ? Object.keys(readPending()).length : 0;
    let cls = 'sync-ok', t = 'En línea';
    if (!isOnline) { cls = 'sync-off'; t = n ? 'Sin señal · guardado en el teléfono' : 'Sin señal'; }
    else if (n) { cls = 'sync-pending'; t = 'Guardando…'; }
    pill.className = 'sync-pill ' + cls;
    txt.textContent = t;
}

// ----- Novedades: se muestran una sola vez por versión -----
async function showReleaseNotes(force = false) {
    const latest = NOVEDADES[0];
    if (!latest) return;
    try {
        if (!force && localStorage.getItem(SEEN_VERSION_KEY) === APP_VERSION) return;
        if (!force) localStorage.setItem(SEEN_VERSION_KEY, APP_VERSION);
    } catch (_) { if (!force) return; }
    if (force) closeConfigModal();
    await appAlert(latest.cambios.map(c => '• ' + c).join('\n\n'), {
        title: `${latest.titulo} (versión ${latest.version})`,
        tone: 'emerald',
        badgeText: 'NOVEDADES',
        buttonText: '¡Entendido!'
    });
}

// ----- Ancho de tirilla -----
function getTicketWidth() {
    try { return localStorage.getItem(TICKET_KEY) === '80' ? '80' : '58'; } catch (_) { return '58'; }
}

function applyTicketWidth() {
    const w = getTicketWidth();
    document.documentElement.style.setProperty('--ticket-w', w + 'mm');
    let st = document.getElementById('print-page-style');
    if (!st) { st = document.createElement('style'); st.id = 'print-page-style'; document.head.appendChild(st); }
    st.textContent = '@page { margin: 0; }';
    const sel = document.getElementById('ticket-width-select');
    if (sel) sel.value = w;
}

function setTicketWidth(v) {
    try { localStorage.setItem(TICKET_KEY, v === '80' ? '80' : '58'); } catch (_) {}
    applyTicketWidth();
    showToast(`Tirilla de ${getTicketWidth()} mm guardada`);
}

// ----- Accesibilidad: foco dentro de ventanas y cierre con Esc -----
function trapTab(ev, container) {
    const f = [...container.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])')]
        .filter(e => !e.disabled && e.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
    else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
}

function rememberFocus() { lastFocusedBeforeModal = document.activeElement; }
function restoreFocus() {
    const el = lastFocusedBeforeModal;
    lastFocusedBeforeModal = null;
    if (el && el.focus && document.contains(el)) { try { el.focus(); } catch (_) {} }
}

document.addEventListener('keydown', (ev) => {
    const dlg = document.getElementById('custom-dialog-modal');
    if (dlg && !dlg.classList.contains('hidden')) return;
    const open = ['more-sheet', 'modal-report', 'modal-config', 'modal-receipt', 'modal-cierre']
        .map(id => document.getElementById(id))
        .find(m => m && !m.classList.contains('hidden'));
    if (!open) return;
    if (ev.key === 'Escape') {
        ev.preventDefault();
        if (open.id === 'more-sheet') closeMoreSheet();
        else if (open.id === 'modal-report') closeReportModal();
        else if (open.id === 'modal-config') closeConfigModal();
        else if (open.id === 'modal-cierre') closeCierreDia();
        else closeReceiptModal();
    } else if (ev.key === 'Tab') {
        trapTab(ev, open);
    }
});

// ----- Etiquetas de tablas (para verlas como tarjetas en el celular) y botones sin texto -----
let enhanceQueued = false;
function enhanceDom() {
    enhanceQueued = false;
    document.querySelectorAll('table').forEach(t => {
        const ths = t.querySelectorAll('thead th');
        if (!ths.length || t.closest('#receipt-printable-area')) return;
        t.classList.add('rc');
        const labels = [...ths].map(h => h.textContent.trim());
        t.querySelectorAll('tbody tr:not([data-lbl])').forEach(tr => {
            tr.setAttribute('data-lbl', '1');
            let i = 0;
            [...tr.children].forEach(td => {
                if (td.tagName !== 'TD' || td.hasAttribute('colspan')) return;
                if (!td.hasAttribute('data-label')) td.setAttribute('data-label', labels[i] || '');
                i++;
            });
        });
    });
    document.querySelectorAll('button:not([aria-label])').forEach(b => {
        if (b.textContent.trim()) return;
        const t = b.getAttribute('title');
        if (t) b.setAttribute('aria-label', t);
    });
}

new MutationObserver(() => {
    if (!enhanceQueued) { enhanceQueued = true; requestAnimationFrame(enhanceDom); }
}).observe(document.documentElement, { childList: true, subtree: true });


// ---------- Utilidades de seguridad y fechas ----------
function esc(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function toISODate(raw) {
    const str = String(raw || '').trim();
    let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(str);
    if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    return '';
}

function bytesToHex(bytes) {
    return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function hashPassword(password, salt) {
    if (!window.crypto || !window.crypto.subtle) {
        throw new Error('El navegador no permite cifrar contraseñas. Abre la app desde https:// o localhost.');
    }
    const data = new TextEncoder().encode(`${salt}:${password}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return bytesToHex(new Uint8Array(digest));
}

async function buildPasswordFields(password) {
    const saltBytes = new Uint8Array(16);
    crypto.getRandomValues(saltBytes);
    const salt = bytesToHex(saltBytes);
    return { salt, passwordHash: await hashPassword(password, salt) };
}

// Devuelve true si la clave es correcta. Migra cuentas antiguas (clave en texto plano) a hash.
async function verifyAndUpgradePassword(userRecord, password) {
    if (userRecord.passwordHash && userRecord.salt) {
        return (await hashPassword(password, userRecord.salt)) === userRecord.passwordHash;
    }
    if (userRecord.password !== undefined && userRecord.password === password) {
        const fields = await buildPasswordFields(password);
        userRecord.salt = fields.salt;
        userRecord.passwordHash = fields.passwordHash;
        delete userRecord.password;
        await persistRegisteredUser(userRecord);
        return true;
    }
    return false;
}

let currentWorkspaceKey = null;
let unsubscribeWorkspaceListener = null;

const SYNC_KEYS = ['companyName', 'clients', 'products', 'productionLogs', 'salesHistory', 'expenses',
    'milkProviders', 'dailyMilkLogs', 'milkPayments', 'yieldLogs', 'clientDebts', 'returnsLog', 'milkEditLog',
    'bizDebts', 'extraIncome', 'faltantes'];
let lastSyncedJSON = {};

// ---------- Sesión persistente: dura hasta la medianoche (hora local) ----------
const SESSION_KEY = 'lacteos_session_v1';
let sessionExpiresAt = 0;

function endOfTodayMs() {
    const d = new Date();
    d.setHours(24, 0, 0, 0);
    return d.getTime();
}

function saveSession(email, expiresAt) {
    try { localStorage.setItem(SESSION_KEY, JSON.stringify({ email, expiresAt })); } catch (_) {}
}

function clearSession() {
    sessionExpiresAt = 0;
    try { localStorage.removeItem(SESSION_KEY); } catch (_) {}
}

function readValidSession() {
    try {
        const saved = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
        if (saved && saved.email && saved.expiresAt > Date.now()) return saved;
    } catch (_) {}
    clearSession();
    return null;
}

function staffAccountIsActive(u) {
    if (!u || (u.role !== 'vendedor' && u.role !== 'conductor')) return true;
    return !u.status || u.status === 'active';
}

async function restoreSession() {
    const saved = readValidSession();
    if (!saved) return;
    try {
        const user = await fetchRegisteredUser(saved.email);
        if (!user || !staffAccountIsActive(user)) { clearSession(); return; }
        enterAuthenticatedSession(user, saved.expiresAt);
    } catch (err) {
        console.warn("No se pudo restaurar la sesión:", err);
    }
}

// Si la app estuvo en segundo plano y ya pasó la medianoche, vuelve a pedir correo y clave
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (sessionExpiresAt && Date.now() >= sessionExpiresAt) {
        logout();
        appAlert("Tu sesión del día terminó. Ingresa de nuevo con tu correo y contraseña.", {
            title: "Sesión Finalizada",
            tone: "amber"
        });
    }
});

function snapshotSyncState() {
    SYNC_KEYS.forEach(k => { lastSyncedJSON[k] = JSON.stringify(state[k] ?? null); });
}

function createEmptyAppState() {
    return {
        companyName: BRAND.defaultCompany,
        currentUserRole: 'admin',
        currentUserEmail: null,
        team: [],
        currentUserName: '',
        clients: [],
        products: [],
        productionLogs: [],
        salesHistory: [],
        expenses: [],
        milkProviders: [],
        dailyMilkLogs: [],
        milkPayments: [],
        yieldLogs: [],
        clientDebts: [],
        returnsLog: [],
        milkEditLog: [],
        bizDebts: [],
        extraIncome: [],
        faltantes: [],
        cart: []
    };
}

// ESTADO GENERAL DE LA APLICACIÓN
let state = createEmptyAppState();
let renderReporte = () => {};

let currentDayMilkData = { totalLiters: 0, totalCost: 0, avgCostPerLiter: 0, remainingLiters: 0 };
let expandedDebtIds = new Set();
let isRegisterMode = false;
let lastReceiptData = null;

// ===================== SISTEMA DE VENTANAS PRIVADAS DE LECTURA OBLIGATORIA =====================
const DIALOG_TONES = {
    emerald: {
        headerBg: 'bg-emerald-900',
        border: 'border-emerald-600',
        badgeBg: 'bg-emerald-700/80 text-emerald-100',
        badgeText: 'REGISTRO Y CONFIRMACIÓN',
        btnBg: 'bg-emerald-600 hover:bg-emerald-700 text-white'
    },
    amber: {
        headerBg: 'bg-amber-800',
        border: 'border-amber-500',
        badgeBg: 'bg-amber-950/60 text-amber-200',
        badgeText: 'REVISAR CON ATENCIÓN',
        btnBg: 'bg-amber-600 hover:bg-amber-700 text-white'
    },
    red: {
        headerBg: 'bg-red-900',
        border: 'border-red-600',
        badgeBg: 'bg-red-950/70 text-red-200',
        badgeText: 'ACCIÓN IRREVERSIBLE',
        btnBg: 'bg-red-600 hover:bg-red-700 text-white'
    },
    sky: {
        headerBg: 'bg-sky-900',
        border: 'border-sky-600',
        badgeBg: 'bg-sky-700/80 text-sky-100',
        badgeText: 'ACOPIO Y CONTROL',
        btnBg: 'bg-sky-600 hover:bg-sky-700 text-white'
    }
};

function ensureCustomDialogDOM() {
    let modal = document.getElementById('custom-dialog-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'custom-dialog-modal';
    modal.className = 'fixed inset-0 bg-slate-950/80 backdrop-blur-sm hidden items-center justify-center p-4 z-50';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'cd-title');
    modal.innerHTML = `
        <div id="cd-card" class="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden border-2 border-emerald-600">
            <div id="cd-header" class="bg-emerald-900 p-5 text-white">
                <div class="flex items-center justify-between gap-2 mb-1.5">
                    <span id="cd-company-tag" class="text-[11px] font-black uppercase tracking-wider text-white/80">VALLE LÁCTEO</span>
                    <span id="cd-badge" class="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-emerald-700/80 text-emerald-100">AVISO</span>
                </div>
                <h3 id="cd-title" class="text-xl sm:text-2xl font-black leading-snug">Título</h3>
            </div>
            <div class="p-5 sm:p-6 space-y-4 max-h-[78vh] overflow-y-auto">
                <div id="cd-message" class="text-base sm:text-[17px] text-slate-800 font-semibold leading-relaxed whitespace-pre-line"></div>
                <div id="cd-fields" class="space-y-3"></div>
                <div id="cd-error" class="hidden bg-red-50 border-2 border-red-300 text-red-800 text-sm font-bold px-4 py-3 rounded-xl"></div>
                <div id="cd-actions" class="pt-2 flex flex-col-reverse sm:flex-row gap-2.5">
                    <button type="button" id="cd-cancel-btn" class="flex-1 py-3.5 px-4 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 font-black text-base transition-colors">
                        Cancelar
                    </button>
                    <button type="button" id="cd-confirm-btn" class="flex-1 py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-base shadow-lg transition-colors">
                        Aceptar
                    </button>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    return modal;
}

function showCustomDialog({
    title = 'Aviso del Sistema',
    message = '',
    tone = 'emerald',
    badgeText = '',
    fieldsHtml = '',
    showCancel = true,
    confirmText = 'Aceptar',
    cancelText = 'Cancelar',
    onRender = null,
    onConfirm = null
}) {
    return new Promise((resolve) => {
        const prevFocus = document.activeElement;
        const modal = ensureCustomDialogDOM();
        const card = document.getElementById('cd-card');
        const header = document.getElementById('cd-header');
        const companyTag = document.getElementById('cd-company-tag');
        const badgeEl = document.getElementById('cd-badge');
        const titleEl = document.getElementById('cd-title');
        const msgEl = document.getElementById('cd-message');
        const fieldsEl = document.getElementById('cd-fields');
        const errorEl = document.getElementById('cd-error');
        const cancelBtn = document.getElementById('cd-cancel-btn');
        const confirmBtn = document.getElementById('cd-confirm-btn');

        const style = DIALOG_TONES[tone] || DIALOG_TONES.emerald;

        card.className = `bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden border-2 ${style.border}`;
        header.className = `${style.headerBg} p-5 text-white`;
        companyTag.innerText = (state.companyName || BRAND.defaultCompany).toUpperCase();
        badgeEl.className = `text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full ${style.badgeBg}`;
        badgeEl.innerText = badgeText || style.badgeText;
        titleEl.innerText = title;

        if (message) {
            msgEl.innerText = message;
            msgEl.classList.remove('hidden');
        } else {
            msgEl.innerText = '';
            msgEl.classList.add('hidden');
        }

        fieldsEl.innerHTML = fieldsHtml || '';
        if (fieldsHtml) fieldsEl.classList.remove('hidden');
        else fieldsEl.classList.add('hidden');

        errorEl.innerText = '';
        errorEl.classList.add('hidden');

        cancelBtn.innerText = cancelText;
        if (showCancel) cancelBtn.classList.remove('hidden');
        else cancelBtn.classList.add('hidden');

        confirmBtn.innerText = confirmText;
        confirmBtn.className = `flex-1 py-3.5 px-4 rounded-xl font-black text-base shadow-lg transition-colors ${style.btnBg}`;

        modal.classList.remove('hidden');
        modal.classList.add('flex');

        const setError = (errText) => {
            if (!errText) {
                errorEl.innerText = '';
                errorEl.classList.add('hidden');
            } else {
                errorEl.innerText = errText;
                errorEl.classList.remove('hidden');
            }
        };

        let closed = false;
        const cleanup = (result) => {
            if (closed) return;
            closed = true;
            document.removeEventListener('keydown', keyHandler);
            modal.classList.add('hidden');
            modal.classList.remove('flex');
            fieldsEl.innerHTML = '';
            if (prevFocus && prevFocus.focus && document.contains(prevFocus)) { try { prevFocus.focus(); } catch (_) {} }
            resolve(result);
        };

        const handleConfirmClick = () => {
            setError('');
            if (onConfirm) {
                const outcome = onConfirm(setError);
                if (outcome === false) return;
                cleanup(outcome);
            } else {
                cleanup(true);
            }
        };

        const handleCancelClick = () => {
            cleanup(showCancel ? false : true);
        };

        const keyHandler = (ev) => {
            if (ev.key === 'Escape') {
                ev.preventDefault();
                handleCancelClick();
            } else if (ev.key === 'Tab') {
                trapTab(ev, modal);
            } else if (ev.key === 'Enter' && document.activeElement?.tagName !== 'TEXTAREA' && document.activeElement !== cancelBtn) {
                ev.preventDefault();
                handleConfirmClick();
            }
        };

        confirmBtn.onclick = handleConfirmClick;
        cancelBtn.onclick = handleCancelClick;
        modal.onclick = (ev) => {
            if (ev.target === modal && showCancel) handleCancelClick();
        };
        document.addEventListener('keydown', keyHandler);

        if (onRender) {
            onRender(setError);
        } else {
            const firstInput = fieldsEl.querySelector('input, select');
            if (firstInput) {
                firstInput.focus();
                if (firstInput.select) firstInput.select();
            } else {
                confirmBtn.focus();
            }
        }
    });
}

function appAlert(message, { title = 'Atención', tone = 'amber', badgeText = 'AVISO IMPORTANTE', buttonText = 'Entendido' } = {}) {
    return showCustomDialog({
        title,
        message,
        tone,
        badgeText,
        showCancel: false,
        confirmText: buttonText
    });
}

function appConfirm(message, { title = 'Confirmar Operación', tone = 'amber', badgeText = 'CONFIRMACIÓN', confirmText = 'Sí, Confirmar', cancelText = 'Cancelar' } = {}) {
    return showCustomDialog({
        title,
        message,
        tone,
        badgeText,
        showCancel: true,
        confirmText,
        cancelText
    });
}

function appPrompt(message, {
    title = 'Ingresar Dato',
    tone = 'emerald',
    badgeText = 'INGRESO DE DATOS',
    label = '',
    defaultValue = '',
    inputType = 'text',
    placeholder = '',
    confirmText = 'Guardar',
    cancelText = 'Cancelar',
    validate = null
} = {}) {
    const stepAttr = inputType === 'number' ? 'step="any"' : '';
    const fieldsHtml = `
        <div>
            ${label ? `<label for="cd-single-input" class="block text-xs font-black text-slate-700 uppercase mb-1.5">${esc(label)}</label>` : ''}
            <input id="cd-single-input" type="${esc(inputType)}" ${stepAttr} value="${esc(defaultValue)}" placeholder="${esc(placeholder)}"
                class="w-full px-4 py-3.5 rounded-xl border-2 border-slate-300 focus:border-emerald-600 focus:outline-none text-lg font-mono font-bold text-slate-900 bg-slate-50">
        </div>
    `;
    return showCustomDialog({
        title,
        message,
        tone,
        badgeText,
        fieldsHtml,
        showCancel: true,
        confirmText,
        cancelText,
        onConfirm: (setError) => {
            const val = document.getElementById('cd-single-input')?.value ?? '';
            if (validate) {
                const err = validate(val);
                if (err) {
                    setError(err);
                    return false;
                }
            }
            return val;
        }
    }).then(res => (res === false ? null : res));
}

function openPosItemModal(product, client, isReturn) {
    const isKilos = product.saleType === 'kilos';
    const unitName = isKilos ? 'kilos' : 'unidades';
    const inCart = state.cart.filter(i => i.id === product.id)
        .reduce((acc, i) => acc + (isKilos ? i.kilos : i.units), 0);
    const available = parseFloat(((isKilos ? product.kilos : product.stockUnits) - inCart).toFixed(2));
    const basePrice = getBasePrice(product);
    const suggested = getClientPrice(client, product);
    const priceLabel = isKilos ? 'Precio por Kilo ($)' : 'Precio por Unidad ($)';

    const infoBanner = isReturn
        ? `<div class="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3.5 text-sm text-amber-950 space-y-1">
               <p class="font-black">Comprador: ${esc(client.name)} · Disponible en bodega: ${available} ${unitName}</p>
               <p class="text-xs font-semibold text-amber-800">Esta devolución se descuenta del total de la factura, sale del stock disponible y se registra en Gastos como pérdida.</p>
           </div>`
        : `<div class="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-3.5 text-sm text-emerald-950">
               <p class="font-black">Comprador: ${esc(client.name)}</p>
               <p class="text-xs font-bold text-emerald-800 mt-0.5">Stock disponible para vender: ${available} ${unitName}${isKilos ? ` (${product.blocks || 0} bloques en bodega)` : ''}</p>
           </div>`;

    const blocksFieldHtml = isKilos
        ? `<div>
               <label for="cd-pos-blocks" class="block text-xs font-black text-slate-700 uppercase mb-1">Bloques físicos equivalentes</label>
               <input id="cd-pos-blocks" type="number" min="0" step="any" value="${Math.min(1, blocksLeft(product))}"
                   class="w-full px-4 py-3 rounded-xl border-2 border-slate-300 focus:border-emerald-600 focus:outline-none text-lg font-mono font-bold bg-slate-50">
           </div>`
        : '';

    const savePriceCheckboxHtml = !isReturn
        ? `<label class="flex items-start gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3 cursor-pointer">
               <input id="cd-pos-save-price" type="checkbox" class="mt-1 w-4 h-4 accent-emerald-600">
               <span class="text-xs font-bold text-slate-700">Guardar este precio como tarifa fija de <b>${esc(client.name)}</b> para futuras ventas de este producto.</span>
           </label>`
        : '';

    const fieldsHtml = `
        ${infoBanner}
        <div class="grid grid-cols-1 ${isKilos ? 'sm:grid-cols-2' : ''} gap-3">
            <div>
                <label for="cd-pos-qty" class="block text-xs font-black text-slate-700 uppercase mb-1">Cantidad (${unitName})</label>
                <input id="cd-pos-qty" type="number" min="0.01" step="any" value="1"
                    class="w-full px-4 py-3 rounded-xl border-2 border-slate-300 focus:border-emerald-600 focus:outline-none text-lg font-mono font-bold bg-slate-50">
            </div>
            ${blocksFieldHtml}
        </div>
        <div>
            <label for="cd-pos-price" class="block text-xs font-black text-slate-700 uppercase mb-1">${priceLabel}</label>
            <input id="cd-pos-price" type="number" min="1" step="any" value="${suggested}"
                class="w-full px-4 py-3 rounded-xl border-2 border-slate-300 focus:border-emerald-600 focus:outline-none text-lg font-mono font-bold bg-slate-50">
            <p class="text-xs text-slate-500 font-semibold mt-1">Tarifa actual del cliente: $${suggested.toLocaleString('es-CO')} · Precio base general: $${basePrice.toLocaleString('es-CO')}</p>
        </div>
        ${savePriceCheckboxHtml}
        <div class="${isReturn ? 'bg-amber-950 text-amber-100' : 'bg-slate-900 text-white'} rounded-2xl p-4 flex items-center justify-between">
            <span class="text-xs font-black uppercase tracking-wide">${isReturn ? 'Total a descontar por devolución:' : 'Subtotal de este producto:'}</span>
            <span id="cd-pos-live-total" class="text-xl font-mono font-black ${isReturn ? 'text-amber-300' : 'text-emerald-400'}">${signedMoney(isReturn ? -suggested : suggested)}</span>
        </div>
    `;

    return showCustomDialog({
        title: `${isReturn ? '↩ Devolución' : 'Vender'}: ${product.name}`,
        tone: isReturn ? 'amber' : 'emerald',
        badgeText: isReturn ? 'DEVOLUCIÓN DE MERCANCÍA' : 'VENTA POS',
        fieldsHtml,
        showCancel: true,
        confirmText: isReturn ? 'Agregar Devolución' : 'Agregar a la Venta',
        onRender: () => {
            const qtyEl = document.getElementById('cd-pos-qty');
            const priceEl = document.getElementById('cd-pos-price');
            const saveChk = document.getElementById('cd-pos-save-price');
            const liveTotalEl = document.getElementById('cd-pos-live-total');

            const updatePreview = () => {
                const q = parseNumericInput(qtyEl.value);
                const pr = parseNumericInput(priceEl.value);
                const sub = Math.round(q * pr);
                liveTotalEl.innerText = signedMoney(isReturn ? -sub : sub);
                if (saveChk) {
                    saveChk.checked = (pr > 0 && pr !== suggested);
                }
            };

            qtyEl.addEventListener('input', updatePreview);
            priceEl.addEventListener('input', updatePreview);
            qtyEl.focus();
            qtyEl.select();
        },
        onConfirm: (setError) => {
            const qty = parseNumericInput(document.getElementById('cd-pos-qty')?.value);
            if (qty <= 0 || qty > available + 1e-9) {
                setError(qty > 0 ? `No hay suficiente: solo quedan ${available} ${unitName}.` : 'Escribe una cantidad mayor a 0.');
                document.getElementById('cd-error')?.scrollIntoView({ block: 'nearest' });
                return false;
            }
            const blocks = isKilos ? parseNumericInput(document.getElementById('cd-pos-blocks')?.value) : 0;
            if (isKilos && blocks < 0) {
                setError('La cantidad de bloques no puede ser negativa.');
                return false;
            }
            if (isKilos && blocks > blocksLeft(product) + 1e-9) {
                setError(`No hay suficientes bloques: solo quedan ${blocksLeft(product)}.`);
                return false;
            }
            const price = parseNumericInput(document.getElementById('cd-pos-price')?.value);
            if (price <= 0) {
                setError('El precio debe ser mayor a $0.');
                return false;
            }
            const saveClientPrice = !isReturn && Boolean(document.getElementById('cd-pos-save-price')?.checked);
            return { qty, blocks, price, saveClientPrice };
        }
    }).then(res => (res === false ? null : res));
}

function openAbonoModal(debt) {
    const saldo = Math.max(0, debt.totalAmount - debt.paidAmount);
    const fieldsHtml = `
        <div class="bg-emerald-50 border-2 border-emerald-200 rounded-2xl p-4 space-y-1">
            <p class="text-sm font-black text-emerald-950">Cliente: ${esc(debt.clientName)}</p>
            <p class="text-xs font-semibold text-slate-600">Factura del ${esc(debt.date)} · ${esc(debt.concept)}</p>
            <p class="text-base font-black text-amber-800 font-mono pt-1">Saldo pendiente: $${saldo.toLocaleString('es-CO')}</p>
        </div>
        <div>
            <label for="cd-abono-amount" class="block text-xs font-black text-slate-700 uppercase mb-1">Valor del Abono ($)</label>
            <input id="cd-abono-amount" type="number" min="1" max="${saldo}" step="any" value="${saldo}"
                class="w-full px-4 py-3.5 rounded-xl border-2 border-slate-300 focus:border-emerald-600 focus:outline-none text-lg font-mono font-bold bg-slate-50">
        </div>
        <div>
            <label for="cd-abono-method" class="block text-xs font-black text-slate-700 uppercase mb-1">Método de Ingreso del Dinero</label>
            <select id="cd-abono-method" class="w-full px-4 py-3.5 rounded-xl border-2 border-slate-300 focus:border-emerald-600 focus:outline-none text-base font-bold bg-slate-50">
                <option value="Efectivo">Efectivo</option>
                <option value="Nequi">Nequi</option>
            </select>
        </div>
    `;

    return showCustomDialog({
        title: 'Registrar Abono a Factura',
        tone: 'emerald',
        badgeText: 'CUENTAS POR COBRAR',
        fieldsHtml,
        showCancel: true,
        confirmText: 'Confirmar Abono',
        onConfirm: (setError) => {
            const abono = parseNumericInput(document.getElementById('cd-abono-amount')?.value);
            if (isNaN(abono) || abono <= 0) {
                setError('Ingresa un valor válido mayor a $0.');
                return false;
            }
            if (abono > saldo) {
                setError(`El abono no puede superar el saldo pendiente ($${saldo.toLocaleString('es-CO')}).`);
                return false;
            }
            const method = document.getElementById('cd-abono-method')?.value || 'Efectivo';
            return { abono, method };
        }
    }).then(res => (res === false ? null : res));
}

function openEditMilkModal(log) {
    const paidBanner = log.paid
        ? `<p class="text-xs font-bold text-amber-900 bg-amber-100 border border-amber-300 rounded-xl px-3 py-2 mt-2">Este registro ya estaba Liquidado: al cambiar los litros se recalculará automáticamente el pago y el gasto.</p>`
        : '';

    const fieldsHtml = `
        <div class="bg-sky-50 border-2 border-sky-200 rounded-2xl p-4">
            <p class="text-sm font-black text-sky-950">Proveedor: ${esc(log.providerName)}</p>
            <p class="text-xs font-bold text-slate-600 mt-0.5">Fecha de entrega: ${esc(log.date)} · Litros actuales: <span class="font-mono text-sky-900">${log.liters} L</span></p>
            ${paidBanner}
        </div>
        <div>
            <label for="cd-milk-liters" class="block text-xs font-black text-slate-700 uppercase mb-1">Litros Correctos (L)</label>
            <input id="cd-milk-liters" type="number" min="0.1" step="any" value="${log.liters}"
                class="w-full px-4 py-3.5 rounded-xl border-2 border-slate-300 focus:border-amber-600 focus:outline-none text-lg font-mono font-bold bg-slate-50">
            <p class="text-xs text-slate-500 mt-1">Ej: si entraron ${log.liters} L y vendiste 20 L por fuera, escribe ${Math.max(0, log.liters - 20)}.</p>
        </div>
        <div>
            <label for="cd-milk-note" class="block text-xs font-black text-slate-700 uppercase mb-1">Motivo del cambio o destino de los litros</label>
            <input id="cd-milk-note" type="text" placeholder="Ej: Se vendieron 20 L a Don Carlos"
                class="w-full px-4 py-3 rounded-xl border-2 border-slate-300 focus:border-amber-600 focus:outline-none text-base font-semibold bg-slate-50">
        </div>
    `;

    return showCustomDialog({
        title: 'Corregir Litros de Acopio',
        tone: 'amber',
        badgeText: 'AJUSTE DE ACOPIO',
        fieldsHtml,
        showCancel: true,
        confirmText: 'Guardar Corrección',
        onConfirm: (setError) => {
            const liters = parseNumericInput(document.getElementById('cd-milk-liters')?.value);
            if (!(liters > 0)) {
                setError('Los litros deben ser mayores a 0. Si no entró leche ese día, usa el botón Eliminar.');
                return false;
            }
            if (liters === log.liters) {
                setError('La cantidad ingresada es igual a la actual. Cambia el valor o pulsa Cancelar.');
                return false;
            }
            const note = (document.getElementById('cd-milk-note')?.value || '').trim();
            return { liters, note };
        }
    }).then(res => (res === false ? null : res));
}

function getLocalDateString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function emailToFirebaseKey(email) {
    return email.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
}

function getOwnerWorkspaceKey(ownerEmail) {
    const cleanEmail = (ownerEmail || '').trim().toLowerCase();
    if (cleanEmail === PRIMARY_OWNER_EMAIL) {
        return DEFAULT_STORAGE_KEY;
    }
    return `lacteos_owner_${emailToFirebaseKey(cleanEmail)}`;
}

function resolveWorkspaceForOwner(email, companyName) {
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanCompany = (companyName || '').trim();

    if (cleanEmail === PRIMARY_OWNER_EMAIL) {
        return {
            workspaceKey: DEFAULT_STORAGE_KEY,
            resolvedCompanyName: cleanCompany || BRAND.legacyCompany
        };
    }

    return {
        workspaceKey: getOwnerWorkspaceKey(cleanEmail),
        resolvedCompanyName: cleanCompany || 'Mi Empresa Láctea'
    };
}

function getLocalUsersCache() {
    try {
        return JSON.parse(localStorage.getItem(LOCAL_USERS_CACHE_KEY) || '{}');
    } catch (_) {
        return {};
    }
}

function saveUserToLocalCache(emailKey, userRecord) {
    try {
        const cache = getLocalUsersCache();
        cache[emailKey] = userRecord;
        localStorage.setItem(LOCAL_USERS_CACHE_KEY, JSON.stringify(cache));
    } catch (err) {
        console.warn("No se pudo guardar respaldo local de usuario:", err);
    }
}

async function fetchRegisteredUser(email) {
    const emailKey = emailToFirebaseKey(email);
    try {
        const snap = await get(ref(db, `${USERS_REGISTRY_KEY}/${emailKey}`));
        if (snap.exists()) {
            const userData = snap.val();
            saveUserToLocalCache(emailKey, userData);
            return userData;
        }
    } catch (err) {
        console.warn("Consultando respaldo local por fallo de red en registro:", err);
    }
    const localCache = getLocalUsersCache();
    return localCache[emailKey] || null;
}

async function persistRegisteredUser(userRecord) {
    const emailKey = emailToFirebaseKey(userRecord.email);
    saveUserToLocalCache(emailKey, userRecord);
    await set(ref(db, `${USERS_REGISTRY_KEY}/${emailKey}`), userRecord);
}

function refreshAllVisibleTables() {
    const appNameEl = document.getElementById('app-company-name');
    const receiptCompanyEl = document.getElementById('receipt-company');
    if (appNameEl) appNameEl.innerText = state.companyName;
    if (receiptCompanyEl) receiptCompanyEl.innerText = state.companyName.toUpperCase();

    if (document.getElementById('main-app') && !document.getElementById('main-app').classList.contains('hidden')) {
        renderHoy();
        renderSellerSummary();
        if (document.getElementById('modal-config') && !document.getElementById('modal-config').classList.contains('hidden')) renderTeamList();
        updateSyncPill();
        updateCartBar();
        renderClientSelect();
        renderPastDebtClientSelect();
        renderProductsPOS();
        {
            const pb = document.getElementById('prev-invoices-box');
            if (!(pb && pb.contains(document.activeElement))) renderPrevInvoices();
            calculateChange();
        }
        renderInventoryTable();
        renderProductionHistory();
        renderReporte();
        renderSalesHistory();
        renderExpensesTable();
        renderMilkProvidersSelect();
        renderProvidersTable();
        renderMilkPaymentsTable();
        renderDailyMilkTable();
        renderYieldTable();
        renderMonthlyBalance();
        renderClientAccountsTable();
        renderReturnsList();
        const yieldForm = document.getElementById('yield-form');
        if (!(yieldForm && yieldForm.contains(document.activeElement))) {
            onYieldDateChange();
            onYieldProductSelectChange();
        }
    }
}

function subscribeToWorkspace(workspaceKey, accountRecord) {
    if (unsubscribeWorkspaceListener) {
        unsubscribeWorkspaceListener();
        unsubscribeWorkspaceListener = null;
    }

    currentWorkspaceKey = workspaceKey;
    pendingReplayDone = false;
    prevPendingTeam = null;
    Object.keys(lastServer).forEach(k => delete lastServer[k]);
    Object.keys(inflight).forEach(k => delete inflight[k]);
    const dbRef = ref(db, workspaceKey);

    // Mostrar de inmediato lo último que se guardó en este teléfono (sirve sin señal)
    window.VisualFx?.loading(true);
    if (hydrateFromCache(workspaceKey)) window.VisualFx?.loading(false);

    if (unsubscribeConnection) { unsubscribeConnection(); unsubscribeConnection = null; }
    isOnline = false;
    updateSyncPill();
    let firstConnectionEvent = true;
    unsubscribeConnection = onValue(ref(db, '.info/connected'), (snap) => {
        const wasOnline = isOnline;
        isOnline = snap.val() === true;
        updateSyncPill();
        if (isOnline) { replayPendingIfAny(); flushAllMerge(); }
        if (firstConnectionEvent) { firstConnectionEvent = false; if (!isOnline) return; }
        else if (wasOnline && !isOnline) showToast('Sin señal: sigue trabajando, todo se guarda en el teléfono', 'amber');
        else if (!wasOnline && isOnline) showToast('Conexión recuperada');
    });

    unsubscribeWorkspaceListener = onValue(dbRef, (snapshot) => {
        const parsed = snapshot.val();
        window.VisualFx?.loading(false);
        if (parsed) {
            let resolvedName = parsed.companyName || accountRecord.companyName || BRAND.defaultCompany;
            if (workspaceKey === DEFAULT_STORAGE_KEY && resolvedName.trim().toLowerCase() === 'pipe') {
                resolvedName = BRAND.legacyCompany;
                set(ref(db, `${DEFAULT_STORAGE_KEY}/companyName`), BRAND.legacyCompany).catch(() => {});
            }

            state.companyName = resolvedName;
            rememberCompany(resolvedName);
            Object.keys(MERGE_CFG).forEach(k => { lastServer[k] = parsed[k] === undefined ? null : deepClone(parsed[k]); state[k] = overlayKey(k, parsed[k]); });
            state.milkProviders = parsed.milkProviders || [];
            state.milkPayments = parsed.milkPayments || [];
            state.yieldLogs = parsed.yieldLogs || [];
            state.milkEditLog = parsed.milkEditLog || [];
            state.bizDebts = toArr(parsed.bizDebts);
            state.extraIncome = toArr(parsed.extraIncome);
            state.faltantes = toArr(parsed.faltantes);
            state.team = parsed.team ? Object.values(parsed.team) : [];
            const pendNow = state.team.filter(t => t.status === 'pending').length;
            if (!isStaffRole() && prevPendingTeam !== null && pendNow > prevPendingTeam) showToast('Un vendedor pidió acceso: apruébalo en Configuración', 'amber');
            prevPendingTeam = pendNow;
            setTimeout(enforceStaffAccess, 0);
            state.clientDebts = state.clientDebts.map(d => {
                const iso = toISODate(d.date);
                return iso && iso !== d.date ? { ...d, date: iso } : d;
            });
            snapshotSyncState();
            writeWorkspaceCache();
        } else {
            const fresh = createEmptyAppState();
            fresh.companyName = accountRecord.companyName || 'Mi Empresa Láctea';
            fresh.currentUserRole = accountRecord.role || 'admin';
            fresh.currentUserEmail = accountRecord.email;
            state = fresh;
            lastSyncedJSON = {};
            saveData();
        }

        refreshAllVisibleTables();
    });
}

function saveData() {
    if (!currentWorkspaceKey) return;
    setTimeout(() => renderReporte(), 0);
    const ws = currentWorkspaceKey;

    const changes = {};
    const sentJson = {};
    let mergeDirty = false;
    const pending = readPending(ws);

    SYNC_KEYS.forEach(k => {
        const json = JSON.stringify(state[k] ?? null);
        if (json === lastSyncedJSON[k]) return;
        if (MERGE_CFG[k] && Array.isArray(state[k])) {
            // Listas compartidas: se guardan junto a "cómo estaban antes" para fusionarlas en la nube
            const prev = pending[k] && pending[k].m ? pending[k] : null;
            let before = null;
            try { before = JSON.parse(lastSyncedJSON[k] || 'null'); } catch (_) { before = null; }
            const nowIds = new Set(state[k].map(i => i && i.id));
            const removedNow = toArr(before).filter(i => i && i.id !== undefined && !nowIds.has(i.id)).map(i => i.id);
            const base = prev ? { ...prev.base } : makeBase(before, MERGE_CFG[k]);
            base.removed = Array.from(new Set([...(base.removed || []), ...removedNow]));
            pending[k] = { m: 1, value: state[k], base };
            mergeDirty = true;
        } else {
            changes[k] = state[k] ?? null;
            sentJson[k] = json;
            pending[k] = changes[k];
        }
        lastSyncedJSON[k] = json;
    });
    if (!mergeDirty && Object.keys(changes).length === 0) return;

    // Primero se guarda en el teléfono; se borra de pendientes cuando la nube confirma
    writePending(pending, ws);
    writeWorkspaceCache();

    if (mergeDirty) Object.keys(MERGE_CFG).forEach(k => { if (pending[k] && pending[k].m) flushKey(ws, k); });

    if (Object.keys(changes).length) {
        update(ref(db, ws), changes).then(() => {
            const cur = readPending(ws);
            Object.keys(sentJson).forEach(k => { if (JSON.stringify(cur[k] ?? null) === sentJson[k]) delete cur[k]; });
            writePending(cur, ws);
        }).catch((error) => {
            console.error("Error al sincronizar con Firebase:", error);
            appAlert("No se pudo guardar en la nube, pero quedó guardado en este teléfono y se reintentará al volver la conexión.", {
                title: "Guardado Sin Conexión",
                tone: "amber"
            });
        });
    }
}

document.addEventListener('DOMContentLoaded', () => {
    ensureCustomDialogDOM();
    if (window.lucide) lucide.createIcons();
    updateDateDisplay();

    applyBrandToLogin();

    const pastDebtDateEl = document.getElementById('past-debt-date');
    if (pastDebtDateEl) pastDebtDateEl.value = getLocalDateString();

    applyTicketWidth();
    applyBrandToLogin();
    const checkout = document.getElementById('checkout-card');
    if (checkout && 'IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
            checkoutVisible = entries.some(e => e.isIntersecting);
            updateCartBar();
        }, { threshold: 0.2 }).observe(checkout);
    }
    let resizeTimer = null;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            const v = document.getElementById('view-contabilidad');
            if (v && !v.classList.contains('hidden')) renderMonthlyBalance();
        }, 200);
    });
    window.addEventListener('online', updateSyncPill);
    window.addEventListener('offline', updateSyncPill);

    restoreSession();
});


// ===================== v11: POS (filtros, pago rápido, barra del total) =====================
function setPosFilter(f) {
    posFilter = f;
    document.querySelectorAll('.pos-tools .chip').forEach(c => {
        const on = c.dataset.filter === f;
        c.classList.toggle('active', on);
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    renderProductsPOS();
}

function quickPay(kind) {
    const input = document.getElementById('received-amount');
    if (!input) return;
    if (kind === 'exact') {
        const t = getCartTotals().totalNeto + getPosPayTotal();
        input.value = t > 0 ? String(t) : '';
    } else if (kind === 'clear') {
        input.value = '';
    } else {
        input.value = String(kind);
    }
    calculateChange();
}

function updateCartBar() {
    const bar = document.getElementById('cart-bar');
    if (!bar) return;
    const n = state.cart.length;
    const view = document.getElementById('view-ventas');
    const inVentas = !!view && !view.classList.contains('hidden');
    const show = n > 0 && inVentas && !checkoutVisible && state.currentUserRole !== 'conductor';
    bar.classList.toggle('hidden', !show);
    if (n > 0) {
        document.getElementById('cart-bar-count').textContent = `${n} ${n === 1 ? 'producto' : 'productos'}`;
        document.getElementById('cart-bar-total').textContent = signedMoney(getCartTotals().totalNeto);
    }
}

function scrollToCheckout() {
    const el = document.getElementById('checkout-card');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function openMoreSheet() {
    const sheet = document.getElementById('more-sheet');
    if (!sheet) return;
    rememberFocus();
    sheet.classList.remove('hidden');
    const first = sheet.querySelector('button');
    if (first) first.focus();
}

function closeMoreSheet() {
    const sheet = document.getElementById('more-sheet');
    if (!sheet || sheet.classList.contains('hidden')) return;
    sheet.classList.add('hidden');
    restoreFocus();
}

function goModule(m) {
    const sheet = document.getElementById('more-sheet');
    if (sheet) sheet.classList.add('hidden');
    lastFocusedBeforeModal = null;
    switchModule(m);
}

// ===================== v11: PANTALLA "HOY" Y CIERRE DE CAJA =====================
function setHoyToday() {
    const el = document.getElementById('hoy-date');
    if (el) { el.value = getLocalDateString(); renderHoy(); }
}

function renderHoy() {
    const view = document.getElementById('view-hoy');
    const dEl = document.getElementById('hoy-date');
    if (!view || !dEl || view.classList.contains('hidden')) return;
    if (!dEl.value) dEl.value = getLocalDateString();
    const day = dEl.value;
    const isToday = day === getLocalDateString();
    const money = n => `$${Math.round(n || 0).toLocaleString('es-CO')}`;
    const sameDay = raw => toISODate(raw) === day;

    let vendido = 0, nVentas = 0, efectivo = 0, nequi = 0, abonos = 0, fiado = 0;
    state.salesHistory.forEach(sale => {
        if (!sameDay(sale.rawDate || sale.date)) return;
        if (sale.isAbono) {
            if (sale.total > 0) abonos += sale.total;
        } else {
            nVentas++;
            vendido += (sale.totalVentaOriginal != null) ? sale.totalVentaOriginal : ((sale.total || 0) + (sale.fiado || 0));
            fiado += sale.fiado || 0;
        }
        if (sale.total > 0) {
            if (sale.paymentMethod === 'Nequi') nequi += sale.total; else efectivo += sale.total;
        }
    });

    let gastos = 0;
    state.expenses.forEach(e => {
        if (e.paymentId || e.deductedInInvoice || String(e.name || '').startsWith('Pago Quincena Leche')) return;
        if (sameDay(e.date)) gastos += e.amount || 0;
    });
    let pagosLeche = 0;
    state.milkPayments.forEach(p => { if (sameDay(p.date)) pagosLeche += p.totalPaid || 0; });

    let cartera = 0;
    const debtors = new Set();
    state.clientDebts.forEach(d => {
        if (d.status !== 'pendiente') return;
        const saldo = Math.max(0, (d.totalAmount || 0) - (d.paidAmount || 0));
        if (saldo > 0) { cartera += saldo; debtors.add(String(d.clientId)); }
    });

    let litros = 0, entregas = 0;
    state.dailyMilkLogs.forEach(l => { if (sameDay(l.date)) { litros += l.liters || 0; entregas++; } });

    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const long = new Date(day + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    set('hoy-title', isToday ? 'Resumen de hoy' : 'Resumen del día');
    set('hoy-subtitle', long);
    set('hoy-vendido', money(vendido));
    set('hoy-vendido-sub', `${nVentas} ${nVentas === 1 ? 'venta' : 'ventas'}${fiado > 0 ? ' · fiado ' + money(fiado) : ''}`);
    set('hoy-cobrado', money(efectivo + nequi));
    set('hoy-cobrado-sub', `Efectivo ${money(efectivo)} · Nequi ${money(nequi)}`);
    set('hoy-cartera', money(cartera));
    set('hoy-cartera-sub', `${debtors.size} ${debtors.size === 1 ? 'cliente debe' : 'clientes deben'}`);
    set('hoy-leche', `${(Math.round(litros * 10) / 10).toLocaleString('es-CO')} L`);
    window.VisualFx?.tank(litros, state.dailyMilkLogs);
    set('hoy-leche-sub', `${entregas} ${entregas === 1 ? 'entrega' : 'entregas'}`);

    const neto = efectivo - gastos - pagosLeche;
    const rows = [
        ['Vendido (neto de devoluciones)', money(vendido)],
        ['Cobrado en efectivo', money(efectivo)],
        ['Cobrado por Nequi', money(nequi)],
        ['Incluye abonos a deudas', money(abonos)],
        ['Quedó fiado', money(fiado)],
        ['Gastos del día', '-' + money(gastos)],
        ['Pagos de leche del día', '-' + money(pagosLeche)]
    ];
    const cierre = document.getElementById('hoy-cierre');
    if (cierre) {
        cierre.innerHTML = rows.map(r => `<div class="cierre-row"><span>${esc(r[0])}</span><b>${esc(r[1])}</b></div>`).join('')
            + `<div class="cierre-row total"><span>Efectivo neto del día</span><b>${esc(money(neto))}</b></div>`;
    }
    lastCierreText = `*Cierre de caja — ${state.companyName}*\n${long}\n\n`
        + rows.map(r => `${r[0]}: ${r[1]}`).join('\n')
        + `\n\n*Efectivo neto del día: ${money(neto)}*`;

    renderSellersCard(day);
    const pendingTeam = (state.team || []).filter(t => t.status === 'pending');
    const alertBox = document.getElementById('hoy-team-alert');
    if (alertBox) {
        alertBox.classList.toggle('hidden', pendingTeam.length === 0);
        alertBox.innerHTML = pendingTeam.length ? `<span>🧑‍🌾 ${pendingTeam.length === 1 ? '1 vendedor pidió' : pendingTeam.length + ' vendedores pidieron'} acceso: <b>${esc(pendingTeam.map(t => t.name || t.email).join(', '))}</b></span><button type="button" onclick="openConfigModal()">Revisar</button>` : '';
    }

    const low = document.getElementById('hoy-lowstock');
    if (low) {
        if (state.products.length === 0) {
            low.innerHTML = '<p class="text-sm text-slate-500">Aún no hay productos en inventario.</p>';
        } else {
            const items = state.products.filter(p => stockInfo(p).level !== 'ok');
            low.innerHTML = items.length
                ? items.slice(0, 8).map(p => `<div class="low-row"><span>${esc(p.name)}</span><span>${stockInfo(p).level === 'out' ? 'Agotado' : stockInfo(p).text}</span></div>`).join('')
                : '<p class="text-sm text-slate-500">Todo el inventario está por encima del mínimo.</p>';
        }
    }
}

function shareCierre() {
    if (!lastCierreText) renderHoy();
    window.open('https://wa.me/?text=' + encodeURIComponent(lastCierreText), '_blank', 'noopener');
}

async function copyCierre() {
    if (!lastCierreText) renderHoy();
    const plain = lastCierreText.replace(/\*/g, '');
    try {
        await navigator.clipboard.writeText(plain);
        showToast('Cierre de caja copiado');
    } catch (_) {
        const ta = document.createElement('textarea');
        ta.value = plain; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); showToast('Cierre de caja copiado'); } catch (__) { showToast('No se pudo copiar', 'amber'); }
        ta.remove();
    }
}

// ===================== v11: GRÁFICAS (SVG propio, funcionan sin internet) =====================
function compactMoney(v) {
    const a = Math.abs(v), sign = v < 0 ? '-' : '';
    if (a >= 1e6) return sign + (a / 1e6).toFixed(1).replace('.0', '') + ' M';
    if (a >= 1e3) return sign + Math.round(a / 1e3) + ' mil';
    return sign + Math.round(a);
}

function svgBarChart(containerId, items, emptyText) {
    const box = document.getElementById(containerId);
    if (!box) return;
    if (!items.length || items.every(i => !i.value)) {
        box.innerHTML = `<p class="chart-empty">${esc(emptyText)}</p>`;
        return;
    }
    const W = Math.max(280, Math.round(box.clientWidth || 640)), H = 230, pad = 8, top = 22, bottom = 30;
    const maxV = Math.max(0, ...items.map(i => i.value));
    const minV = Math.min(0, ...items.map(i => i.value));
    const range = (maxV - minV) || 1;
    const plotH = H - top - bottom;
    const y = v => top + (maxV - v) / range * plotH;
    const bw = (W - pad * 2) / items.length;
    const step = Math.ceil(items.length / Math.max(1, Math.floor(W / 36)));
    const showVals = bw >= 38;
    let out = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(items.length + ' barras')}">`;
    out += `<line x1="${pad}" x2="${W - pad}" y1="${y(0)}" y2="${y(0)}" stroke="#cbd5e1" stroke-width="1"/>`;
    items.forEach((it, i) => {
        const x = pad + i * bw + bw * 0.15, w = bw * 0.7;
        const y0 = y(0), y1 = y(it.value);
        const h = Math.max(Math.abs(y1 - y0), it.value ? 2 : 0);
        const yy = it.value >= 0 ? y0 - h : y0;
        out += `<rect style="--i:${i}" x="${x.toFixed(1)}" y="${yy.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${it.value >= 0 ? '#059669' : '#dc2626'}"><title>${esc(it.label)}: $${Math.round(it.value).toLocaleString('es-CO')}</title></rect>`;
        if (showVals && it.value) {
            out += `<text x="${(x + w / 2).toFixed(1)}" y="${(it.value >= 0 ? yy - 4 : yy + h + 12).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="#334155">${esc(compactMoney(it.value))}</text>`;
        }
        if (i % step === 0) {
            out += `<text x="${(x + w / 2).toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="12" fill="#64748b">${esc(it.label)}</text>`;
        }
    });
    box.innerHTML = out + '</svg>';
}

function renderBalanceCharts(month) {
    const [yy, mm] = month.split('-').map(Number);
    if (!yy || !mm) return;
    const days = new Date(yy, mm, 0).getDate();
    const perDay = Array.from({ length: days }, (_, i) => ({ label: String(i + 1), value: 0 }));
    state.salesHistory.forEach(sale => {
        const iso = toISODate(sale.rawDate || sale.date);
        if (iso.slice(0, 7) !== month || !(sale.total > 0)) return;
        const d = parseInt(iso.slice(8, 10), 10);
        if (perDay[d - 1]) perDay[d - 1].value += sale.total;
    });
    svgBarChart('chart-sales-days', perDay, 'No hay ventas cobradas en este mes.');

    const lots = state.yieldLogs
        .filter(l => toISODate(l.date).slice(0, 7) === month)
        .sort((a, b) => toISODate(a.date).localeCompare(toISODate(b.date)))
        .slice(-14)
        .map(l => ({ label: toISODate(l.date).slice(8, 10), value: l.gananciaNetaLote || 0 }));
    svgBarChart('chart-yield-lots', lots, 'No hay lotes registrados en este mes.');
}

function updateDateDisplay() {
    const now = new Date();
    const dateEl = document.getElementById('current-date');
    if (dateEl) dateEl.innerText = now.toLocaleDateString('es-CO');
}

function handleRegisterRoleChange() {
    const roleSelect = document.getElementById('user-role-input');
    const companyLabel = document.getElementById('company-name-label');
    const companyInput = document.getElementById('company-name-input');
    const companyHint = document.getElementById('company-name-hint');
    if (!roleSelect) return;

    const nameField = document.getElementById('staff-name-field');
    const isStaffSel = roleSelect.value === 'conductor' || roleSelect.value === 'vendedor';
    if (nameField) nameField.classList.toggle('hidden', !(isStaffSel && isRegisterMode));
    if (isStaffSel) {
        if (companyLabel) companyLabel.innerText = 'Correo del Dueño de la Empresa';
        if (companyInput) {
            companyInput.type = 'email';
            companyInput.value = '';
            companyInput.placeholder = 'Ej: dueno@correo.com';
        }
        if (companyHint) companyHint.innerText = roleSelect.value === 'vendedor'
            ? 'Escribe el correo del dueño. Tu cuenta quedará pendiente hasta que él te apruebe.'
            : 'Escribe el correo con el que está registrado el dueño para conectarte solo a su módulo de Acopio de Leche.';
    } else {
        if (companyLabel) companyLabel.innerText = 'Nombre de tu Empresa / Quesera';
        if (companyInput) {
            companyInput.type = 'text';
            companyInput.value = '';
            companyInput.placeholder = 'Ej: Quesera El Prado';
        }
        if (companyHint) companyHint.innerText = 'Cada correo de dueño crea una empresa 100% independiente, sin importar el nombre que elijas.';
    }
}

function checkPasswordStrength(password) {
    const bar = document.getElementById('strength-bar');
    const label = document.getElementById('strength-label');
    if (!bar || !label) return;

    if (!password || password.length === 0) {
        bar.className = 'bg-red-500 h-full w-1/4 transition-all duration-300';
        label.className = 'text-red-500 font-bold';
        label.innerText = 'Débil';
        return;
    }

    let score = 0;
    if (password.length >= 6) score++;
    if (password.length >= 9) score++;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    if (score <= 2) {
        bar.className = 'bg-red-500 h-full w-1/3 transition-all duration-300';
        label.className = 'text-red-500 font-bold';
        label.innerText = 'Débil';
    } else if (score <= 3) {
        bar.className = 'bg-amber-500 h-full w-2/3 transition-all duration-300';
        label.className = 'text-amber-600 font-bold';
        label.innerText = 'Media';
    } else {
        bar.className = 'bg-emerald-500 h-full w-full transition-all duration-300';
        label.className = 'text-emerald-600 font-bold';
        label.innerText = 'Fuerte';
    }
}

function switchAuthTab(mode) {
    isRegisterMode = mode === 'register';
    const tabLogin = document.getElementById('tab-login');
    const tabRegister = document.getElementById('tab-register');
    const roleField = document.getElementById('role-selection-field');
    const companyField = document.getElementById('company-name-field');
    const companyInput = document.getElementById('company-name-input');
    const strengthContainer = document.getElementById('password-strength-container');
    const authBtn = document.getElementById('auth-btn');
    document.getElementById('forgot-btn')?.classList.toggle('hidden', mode === 'register');

    if (isRegisterMode) {
        if (tabRegister) tabRegister.className = "flex-1 py-2 text-sm font-bold rounded-lg transition-all bg-white text-emerald-800 shadow-sm";
        if (tabLogin) tabLogin.className = "flex-1 py-2 text-sm font-bold rounded-lg transition-all text-emerald-600 hover:text-emerald-900";
        if (roleField) roleField.classList.remove('hidden');
        if (companyField) companyField.classList.remove('hidden');
        if (companyInput) companyInput.required = true;
        if (strengthContainer) strengthContainer.classList.remove('hidden');
        if (authBtn) {
            authBtn.innerHTML = '<span>Crear Cuenta y Entrar</span><i data-lucide="user-plus" class="w-5 h-5"></i>';
        }
        handleRegisterRoleChange();
    } else {
        if (tabLogin) tabLogin.className = "flex-1 py-2 text-sm font-bold rounded-lg transition-all bg-white text-emerald-800 shadow-sm";
        if (tabRegister) tabRegister.className = "flex-1 py-2 text-sm font-bold rounded-lg transition-all text-emerald-600 hover:text-emerald-900";
        if (roleField) roleField.classList.add('hidden');
        if (companyField) companyField.classList.add('hidden');
        const nf = document.getElementById('staff-name-field'); if (nf) nf.classList.add('hidden');
        if (companyInput) companyInput.required = false;
        if (strengthContainer) strengthContainer.classList.add('hidden');
        if (authBtn) {
            authBtn.innerHTML = '<span>Ingresar al Sistema</span><i data-lucide="arrow-right" class="w-5 h-5"></i>';
        }
    }

    if (window.lucide) lucide.createIcons();
}

function enterAuthenticatedSession(accountRecord, restoredExpiresAt) {
    if (restoredExpiresAt) {
        sessionExpiresAt = restoredExpiresAt;
    } else {
        sessionExpiresAt = endOfTodayMs();
        saveSession(accountRecord.email, sessionExpiresAt);
    }
    state = createEmptyAppState();
    state.companyName = accountRecord.companyName || BRAND.defaultCompany;
    rememberCompany(state.companyName);
    state.currentUserRole = accountRecord.role || 'admin';
    state.currentUserEmail = accountRecord.email;
    state.currentUserName = accountRecord.displayName || displayNameFromEmail(accountRecord.email);

    const appNameEl = document.getElementById('app-company-name');
    const receiptCompanyEl = document.getElementById('receipt-company');
    if (appNameEl) appNameEl.innerText = state.companyName;
    if (receiptCompanyEl) receiptCompanyEl.innerText = state.companyName.toUpperCase();

    subscribeToWorkspace(accountRecord.workspaceKey, accountRecord);

    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('main-app').classList.remove('hidden');

    applyUserRoleInterface();
    refreshAllVisibleTables();
    if (window.lucide) lucide.createIcons();
    setTimeout(() => showReleaseNotes(), 700);
}

async function handleForgotPassword() {
    const input = document.getElementById('email-input');
    const btn = document.getElementById('forgot-btn');
    const email = input.value.trim().toLowerCase();
    if (!email || !input.checkValidity()) {
        await appAlert('Escribe tu correo en la casilla y vuelve a tocar "¿Olvidaste tu contraseña?".', { title: 'Falta el correo', tone: 'amber' });
        input.focus();
        return;
    }
    btn.disabled = true;
    try {
        if (!(await fetchRegisteredUser(email))) {
            await appAlert('Este correo no está registrado.', { title: 'Cuenta No Registrada', tone: 'amber' });
            return;
        }
        const random = bytesToHex(crypto.getRandomValues(new Uint8Array(24)));
        await requestReset(authApi, email, random);
        await appAlert(`Enviamos un enlace a ${email}. Ábrelo, crea tu contraseña nueva (mínimo 6 caracteres) y vuelve a ingresar. Revisa también la carpeta de spam.`, { title: 'Revisa tu correo' });
    } catch (err) {
        console.error('Error recuperando contraseña:', err);
        await appAlert(err.code === 'auth/operation-not-allowed'
            ? 'Falta activar "Correo/Contraseña" en Firebase → Authentication.'
            : 'No se pudo enviar el correo. Revisa tu conexión e intenta más tarde.', { title: 'No se envió', tone: 'red' });
    } finally {
        btn.disabled = false;
    }
}
window.handleForgotPassword = handleForgotPassword;

async function handleAuthSubmit(e) {
    e.preventDefault();
    const emailInput = document.getElementById('email-input');
    const passwordInput = document.getElementById('password-input');
    const authBtn = document.getElementById('auth-btn');

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value.trim();
    if (!email || !password) return;

    const originalBtnHtml = authBtn ? authBtn.innerHTML : '';
    if (authBtn) {
        authBtn.disabled = true;
        authBtn.innerHTML = '<span>Verificando en la nube...</span>';
    }

    try {
        const existingUser = await fetchRegisteredUser(email);

        if (isRegisterMode) {
            if (existingUser) {
                await appAlert("Este correo ya está registrado. Cambia a la pestaña 'Iniciar Sesión' para ingresar con tu clave.", {
                    title: "Correo Ya Registrado",
                    tone: "amber"
                });
                switchAuthTab('login');
                return;
            }

            const roleSelect = document.getElementById('user-role-input');
            const companyNameInput = document.getElementById('company-name-input');
            const role = roleSelect ? roleSelect.value : 'admin';
            const rawInput = companyNameInput ? companyNameInput.value.trim() : '';

            let workspaceKey = '';
            let resolvedCompanyName = '';
            let linkedOwnerEmail = null;

            const isStaffReg = role === 'conductor' || role === 'vendedor';
            const staffName = (document.getElementById('staff-name-input')?.value || '').trim();
            if (isStaffReg) {
                const ownerEmail = rawInput.toLowerCase();
                if (!ownerEmail) {
                    await appAlert("Escribe el correo del Dueño de la empresa donde trabajas.", {
                        title: "Dato Requerido",
                        tone: "amber"
                    });
                    return;
                }

                if (ownerEmail === PRIMARY_OWNER_EMAIL) {
                    workspaceKey = DEFAULT_STORAGE_KEY;
                    resolvedCompanyName = BRAND.legacyCompany;
                    linkedOwnerEmail = PRIMARY_OWNER_EMAIL;
                } else {
                    const ownerUser = await fetchRegisteredUser(ownerEmail);
                    if (!ownerUser || ownerUser.role !== 'admin') {
                        await appAlert("No existe ningún Dueño registrado con ese correo. Verifica el correo del dueño e intenta de nuevo.", {
                            title: "Dueño No Encontrado",
                            tone: "red"
                        });
                        return;
                    }
                    workspaceKey = getOwnerWorkspaceKey(ownerEmail);
                    resolvedCompanyName = ownerUser.companyName || 'Mi Empresa Láctea';
                    linkedOwnerEmail = ownerEmail;
                }
            } else {
                if (!rawInput && email !== PRIMARY_OWNER_EMAIL) {
                    await appAlert("Escribe el nombre de tu Empresa o Quesera para crear tu cuenta independiente.", {
                        title: "Nombre de Empresa Requerido",
                        tone: "amber"
                    });
                    return;
                }
                const resolved = resolveWorkspaceForOwner(email, rawInput);
                workspaceKey = resolved.workspaceKey;
                resolvedCompanyName = resolved.resolvedCompanyName;
                linkedOwnerEmail = email;
            }

            if (password.length < 6) {
                await appAlert('La contraseña debe tener mínimo 6 caracteres.', { title: 'Contraseña muy corta', tone: 'amber' });
                return;
            }

            const newAccount = {
                email,
                ...(await buildPasswordFields(password)),
                role,
                companyName: resolvedCompanyName,
                workspaceKey,
                ownerEmail: linkedOwnerEmail,
                displayName: isStaffReg ? (staffName || displayNameFromEmail(email)) : undefined,
                status: role === 'vendedor' ? 'pending' : 'active',
                createdAt: new Date().toISOString()
            };
            Object.keys(newAccount).forEach(k => { if (newAccount[k] === undefined) delete newAccount[k]; });

            try { await authApi.create(email, password); newAccount.authLinked = true; }
            catch (err) { console.warn('Cuenta sin enlazar a Authentication:', err.code); }

            await persistRegisteredUser(newAccount);
            if (isStaffReg) {
                await set(ref(db, `${workspaceKey}/team/${emailToFirebaseKey(email)}`), {
                    email, name: newAccount.displayName, role, status: newAccount.status, createdAt: newAccount.createdAt
                });
            }
            if (role === 'vendedor') {
                await appAlert('Tu cuenta quedó creada y está pendiente de aprobación. Avísale al dueño para que te apruebe en Configuración → Equipo de ventas. Cuando lo haga, entra con tu correo y contraseña.', {
                    title: 'Cuenta Pendiente', tone: 'amber', badgeText: 'ESPERANDO APROBACIÓN'
                });
                switchAuthTab('login');
                return;
            }
            enterAuthenticatedSession(newAccount);
        } else {
            if (existingUser) {
                const result = await checkPassword(authApi, existingUser, password, verifyAndUpgradePassword);
                if (!result.ok) {
                    await appAlert("Contraseña incorrecta para este correo. Verifica e intenta nuevamente.", {
                        title: "Acceso Denegado",
                        tone: "red"
                    });
                    return;
                }
                if (!staffAccountIsActive(existingUser)) {
                    await appAlert(existingUser.status === 'pending'
                        ? 'Tu cuenta todavía está pendiente de aprobación. Pídele al dueño que te apruebe en Configuración → Equipo de ventas.'
                        : 'El dueño desactivó tu acceso. Habla con él para que lo active de nuevo.', {
                        title: existingUser.status === 'pending' ? 'Cuenta Pendiente' : 'Acceso Desactivado',
                        tone: 'amber'
                    });
                    return;
                }
                if (result.link) {
                    existingUser.authLinked = true;
                    await persistRegisteredUser(existingUser);
                }
                if (existingUser.role === 'admin') {
                    const expectedKey = getOwnerWorkspaceKey(email);
                    if (existingUser.workspaceKey !== expectedKey) {
                        existingUser.workspaceKey = expectedKey;
                        if (email === PRIMARY_OWNER_EMAIL && !existingUser.companyName) {
                            existingUser.companyName = BRAND.legacyCompany;
                        }
                        await persistRegisteredUser(existingUser);
                    }
                }
                enterAuthenticatedSession(existingUser);
                return;
            }

            if (email === PRIMARY_OWNER_EMAIL) {
                const ownerAccount = {
                    email: PRIMARY_OWNER_EMAIL,
                    ...(await buildPasswordFields(password)),
                    role: 'admin',
                    companyName: BRAND.legacyCompany,
                    workspaceKey: DEFAULT_STORAGE_KEY,
                    createdAt: new Date().toISOString()
                };
                await persistRegisteredUser(ownerAccount);
                enterAuthenticatedSession(ownerAccount);
                return;
            }

            await appAlert("Este correo no está registrado. Toca la pestaña 'Registrarse' para crear tu cuenta nueva.", {
                title: "Cuenta No Registrada",
                tone: "amber"
            });
        }
    } catch (err) {
        console.error("Error de autenticación:", err);
        await appAlert(err.code === 'auth/too-many-requests' ? 'Demasiados intentos. Espera unos minutos o recupera tu contraseña.' : "No se pudo conectar con la nube. Revisa tu conexión a internet e intenta de nuevo.", {
            title: "Sin Conexión",
            tone: "red"
        });
    } finally {
        if (authBtn) {
            authBtn.disabled = false;
            authBtn.innerHTML = originalBtnHtml;
            if (window.lucide) lucide.createIcons();
        }
    }
}

function applyUserRoleInterface() {
    const navModules = document.getElementById('main-nav-modules');
    const headerRoleBadge = document.getElementById('header-role-badge');
    const configBtnTop = document.getElementById('config-btn-top');

    const isSeller = state.currentUserRole === 'vendedor';
    ['client-edit-btn', 'client-delete-btn'].forEach(id => { const b = document.getElementById(id); if (b) b.classList.toggle('hidden', isSeller); });
    const sumBox = document.getElementById('seller-summary'); if (sumBox) sumBox.classList.toggle('hidden', !isSeller);

    if (isSeller) {
        if (navModules) navModules.classList.add('hidden');
        const bnS = document.getElementById('bottom-nav'); if (bnS) bnS.classList.add('hidden');
        document.body.classList.remove('has-bottom-nav');
        if (headerRoleBadge) headerRoleBadge.innerText = `Vendedor: ${state.currentUserName} (${state.currentUserEmail})`;
        if (configBtnTop) configBtnTop.classList.add('hidden');
        switchModule('ventas');
        renderSellerSummary();
    } else if (state.currentUserRole === 'conductor') {
        if (navModules) navModules.classList.add('hidden');
        const bnC = document.getElementById('bottom-nav'); if (bnC) bnC.classList.add('hidden');
        document.body.classList.remove('has-bottom-nav');
        if (headerRoleBadge) headerRoleBadge.innerText = `Conductor de Ruta (${state.currentUserEmail})`;
        if (configBtnTop) configBtnTop.classList.add('hidden');

        switchModule('leche');
        switchMilkTab('registro');
        const tabProv = document.getElementById('milk-tab-proveedores');
        const tabPagos = document.getElementById('milk-tab-pagos');
        if (tabProv) tabProv.classList.add('hidden');
        if (tabPagos) tabPagos.classList.add('hidden');
    } else {
        if (navModules) navModules.classList.remove('hidden');
        const bnA = document.getElementById('bottom-nav'); if (bnA) bnA.classList.remove('hidden');
        document.body.classList.add('has-bottom-nav');
        if (headerRoleBadge) headerRoleBadge.innerText = `Panel de Administración (${state.currentUserEmail || 'Dueño'})`;
        if (configBtnTop) configBtnTop.classList.remove('hidden');

        const tabProv = document.getElementById('milk-tab-proveedores');
        const tabPagos = document.getElementById('milk-tab-pagos');
        if (tabProv) tabProv.classList.remove('hidden');
        if (tabPagos) tabPagos.classList.remove('hidden');
        switchModule('hoy');
    }
}

function logout() {
    clearSession();
    signOut(auth).catch(() => {});
    if (unsubscribeWorkspaceListener) {
        unsubscribeWorkspaceListener();
        unsubscribeWorkspaceListener = null;
    }
    if (unsubscribeConnection) { unsubscribeConnection(); unsubscribeConnection = null; }
    if (currentWorkspaceKey) { try { localStorage.removeItem(CACHE_PREFIX + currentWorkspaceKey); } catch (_) {} }
    currentWorkspaceKey = null;
    document.body.classList.remove('has-bottom-nav');
    const bn = document.getElementById('bottom-nav'); if (bn) bn.classList.add('hidden');
    closeMoreSheet();
    state = createEmptyAppState();

    const passwordInput = document.getElementById('password-input');
    if (passwordInput) passwordInput.value = '';

    applyBrandToLogin();

    document.getElementById('main-app').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
}

let editingClientId = null;

function resetClientForm() {
    editingClientId = null;
    const title = document.getElementById('new-client-title');
    if (title) title.innerText = 'Agregar Comprador';
    ['new-client-name', 'new-client-phone', 'new-client-zone'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    const form = document.getElementById('new-client-form');
    if (form) form.classList.add('hidden');
    renderClientPricesList(null);
}

function toggleNewClientForm() {
    const form = document.getElementById('new-client-form');
    if (!form) return;
    if (!form.classList.contains('hidden')) { resetClientForm(); return; }
    editingClientId = null;
    const title = document.getElementById('new-client-title');
    if (title) title.innerText = 'Agregar Comprador';
    renderClientPricesList(null);
    form.classList.remove('hidden');
    const zoneFilter = document.getElementById('client-zone-filter');
    const zoneInput = document.getElementById('new-client-zone');
    if (zoneFilter && zoneInput && zoneFilter.value && zoneFilter.value !== '__sin_zona__') {
        zoneInput.value = zoneFilter.value;
    }
}

function renderClientPricesList(client) {
    const box = document.getElementById('client-prices-list');
    if (!box) return;
    if (!client) { box.innerHTML = ''; box.classList.add('hidden'); return; }
    const rows = Object.keys(client.prices || {}).map(key => {
        const p = state.products.find(x => 'p_' + x.id === key);
        return p ? `<div class="flex items-center justify-between text-xs bg-white border border-emerald-100 rounded-lg px-3 py-1.5">
            <span><b>${esc(p.name)}</b>: $${Number(client.prices[key]).toLocaleString('es-CO')} <span class="text-slate-400">(base $${getBasePrice(p).toLocaleString('es-CO')})</span></span>
            <button type="button" onclick="removeClientPrice(${client.id}, ${p.id})" class="text-red-600 font-bold">Quitar</button></div>` : '';
    }).join('');
    box.innerHTML = `<p class="text-xs font-bold text-emerald-900 uppercase">Precios especiales de este comprador</p>` +
        (rows || '<p class="text-[11px] text-slate-500">No tiene precios especiales guardados: paga el precio base.</p>');
    box.classList.remove('hidden');
}

function removeClientPrice(clientId, productId) {
    const client = state.clients.find(c => c.id === clientId);
    if (!client || !client.prices) return;
    delete client.prices['p_' + productId];
    saveData();
    renderClientPricesList(client);
    renderProductsPOS();
}

function editClient() {
    const client = getSelectedClient();
    if (!client) {
        appAlert("Primero selecciona un comprador en la lista antes de editar.", {
            title: "Selecciona un Comprador",
            tone: "amber"
        });
        return;
    }
    editingClientId = client.id;
    document.getElementById('new-client-name').value = client.name;
    const phoneEl = document.getElementById('new-client-phone');
    if (phoneEl) phoneEl.value = client.phone || '';
    const zoneEl = document.getElementById('new-client-zone');
    if (zoneEl) zoneEl.value = normalizeZoneText(client.zone);
    const title = document.getElementById('new-client-title');
    if (title) title.innerText = 'Editar Comprador';
    renderClientPricesList(client);
    document.getElementById('new-client-form').classList.remove('hidden');
}

async function deleteClient() {
    const client = getSelectedClient();
    if (!client) {
        await appAlert("Primero selecciona un comprador en la lista antes de eliminarlo.", {
            title: "Selecciona un Comprador",
            tone: "amber"
        });
        return;
    }
    const saldo = state.clientDebts
        .filter(d => d.clientId === client.id)
        .reduce((acc, d) => acc + Math.max(0, d.totalAmount - d.paidAmount), 0);
    if (saldo > 0) {
        await appAlert(`${client.name} todavía tiene un saldo pendiente de $${saldo.toLocaleString('es-CO')}. Cobra o ajusta esa deuda antes de eliminarlo.`, {
            title: "Comprador con Saldo Pendiente",
            tone: "amber"
        });
        return;
    }
    const ok = await appConfirm(`¿Eliminar al comprador "${client.name}"?\n\nSus ventas y facturas pagadas anteriores se conservan en el historial.`, {
        title: "Eliminar Comprador",
        tone: "red",
        confirmText: "Sí, Eliminar"
    });
    if (!ok) return;

    state.clients = state.clients.filter(c => c.id !== client.id);
    saveData();
    renderClientSelect();
    renderPastDebtClientSelect();
    onClientSelectChange();
}

function normalizeZoneText(raw) {
    const clean = String(raw || '').trim().replace(/\s+/g, ' ');
    if (!clean) return '';
    const lower = clean.toLowerCase();
    if (lower === 'ubate' || lower === 'ubaté') return 'Ubaté';
    if (lower === 'bogota' || lower === 'bogotá') return 'Bogotá';
    if (lower === 'lenguazaque') return 'Lenguazaque';
    return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function getAllClientZones() {
    const seen = new Map();
    DEFAULT_CLIENT_ZONES.forEach(z => seen.set(z.toLowerCase(), z));
    state.clients.forEach(c => {
        const z = normalizeZoneText(c.zone);
        if (z && !seen.has(z.toLowerCase())) {
            seen.set(z.toLowerCase(), z);
        }
    });
    return Array.from(seen.values());
}

function updateZoneSuggestionsAndFilter() {
    const zones = getAllClientZones();

    const datalist = document.getElementById('client-zones-list');
    if (datalist) {
        datalist.innerHTML = zones.map(z => `<option value="${esc(z)}"></option>`).join('');
    }

    const filterSelect = document.getElementById('client-zone-filter');
    if (filterSelect) {
        const hasUnassigned = state.clients.some(c => !normalizeZoneText(c.zone));
        let html = '<option value="">Todas las zonas</option>';
        zones.forEach(z => {
            const count = state.clients.filter(c => normalizeZoneText(c.zone).toLowerCase() === z.toLowerCase()).length;
            html += `<option value="${esc(z)}">${esc(z)} (${count})</option>`;
        });
        if (hasUnassigned) {
            const unassignedCount = state.clients.filter(c => !normalizeZoneText(c.zone)).length;
            html += `<option value="__sin_zona__">Sin zona asignada (${unassignedCount})</option>`;
        }
        rebuildSelect(filterSelect, html);
    }
}

async function saveClient() {
    const name = document.getElementById('new-client-name').value.trim();
    const phoneEl = document.getElementById('new-client-phone');
    const phone = phoneEl ? phoneEl.value.trim() : '';
    const zoneEl = document.getElementById('new-client-zone');
    const zone = normalizeZoneText(zoneEl ? zoneEl.value : '');
    if (!name) {
        await appAlert("Escribe el nombre del comprador o local comercial.", {
            title: "Nombre Requerido",
            tone: "amber"
        });
        return;
    }

    const duplicate = state.clients.find(c => c.id !== editingClientId && c.name.trim().toLowerCase() === name.toLowerCase());
    if (duplicate) {
        const ok = await appConfirm(`Ya existe un comprador llamado "${duplicate.name}".\n\n¿Deseas crear otro registro con el mismo nombre?`, {
            title: "Comprador Duplicado",
            tone: "amber",
            confirmText: "Sí, Crear Igual"
        });
        if (!ok) return;
    }

    let target;
    if (editingClientId) {
        target = state.clients.find(c => c.id === editingClientId);
        if (!target) { resetClientForm(); return; }
        const oldName = target.name;
        target.name = name;
        target.phone = phone;
        target.zone = zone;
        if (oldName !== name) {
            state.clientDebts.forEach(d => { if (d.clientId === target.id) d.clientName = name; });
            const oldNameShared = state.clients.some(c => c.id !== target.id && c.name === oldName);
            if (!oldNameShared) state.salesHistory.forEach(s => { if (s.clientName === oldName) s.clientName = name; });
        }
    } else {
        target = { id: Date.now(), name, phone, zone };
        state.clients.push(target);
    }

    saveData();
    showToast('Comprador guardado');

    updateZoneSuggestionsAndFilter();
    const filterSelect = document.getElementById('client-zone-filter');
    if (filterSelect && filterSelect.value && filterSelect.value !== '__sin_zona__'
        && filterSelect.value.toLowerCase() !== zone.toLowerCase()) {
        filterSelect.value = zone || '';
    }
    renderClientSelect();
    renderPastDebtClientSelect();
    document.getElementById('client-select').value = target.id;
    onClientSelectChange();
    renderClientAccountsTable();
    renderSalesHistory();
    renderMonthlyBalance();
    resetClientForm();
}

function rebuildSelect(select, html) {
    const previous = select.value;
    select.innerHTML = html;
    if (previous && Array.from(select.options).some(o => o.value === previous)) {
        select.value = previous;
    }
}

function clientOptionsHtml(placeholder, zoneFilter = '') {
    let list = state.clients;
    if (zoneFilter === '__sin_zona__') {
        list = list.filter(c => !normalizeZoneText(c.zone));
    } else if (zoneFilter) {
        const target = zoneFilter.toLowerCase();
        list = list.filter(c => normalizeZoneText(c.zone).toLowerCase() === target);
    }

    return `<option value="">${placeholder}</option>` + list.map(c => {
        const zone = normalizeZoneText(c.zone);
        return `<option value="${esc(c.id)}">${esc(c.name)}${zone ? ' · ' + esc(zone) : ''}</option>`;
    }).join('');
}

function renderClientSelect() {
    updateZoneSuggestionsAndFilter();
    const select = document.getElementById('client-select');
    if (!select) return;
    const filterSelect = document.getElementById('client-zone-filter');
    const selectedZone = filterSelect ? filterSelect.value : '';
    const placeholder = selectedZone && selectedZone !== '__sin_zona__'
        ? `-- Selecciona comprador de ${selectedZone} --`
        : '-- Selecciona un comprador registrado --';
    rebuildSelect(select, clientOptionsHtml(placeholder, selectedZone));
}

function renderPastDebtClientSelect() {
    const select = document.getElementById('past-debt-client-select');
    if (!select) return;
    rebuildSelect(select, clientOptionsHtml('-- Selecciona cliente --'));
}

async function addPastDebt(e) {
    e.preventDefault();
    const clientId = document.getElementById('past-debt-client-select').value;
    const dateVal = document.getElementById('past-debt-date').value;
    const concept = document.getElementById('past-debt-concept').value.trim();
    const amount = parseFloat(document.getElementById('past-debt-amount').value) || 0;

    if (!clientId || !dateVal || !concept || amount <= 0) {
        await appAlert("Completa cliente, fecha, concepto y un valor mayor a $0.", {
            title: "Datos Incompletos",
            tone: "amber"
        });
        return;
    }

    const client = state.clients.find(c => c.id == clientId);
    if (!client) return;

    state.clientDebts.push({
        id: Date.now(),
        clientId: client.id,
        clientName: client.name,
        date: dateVal,
        concept: `Saldo Anterior: ${concept}`,
        items: [],
        totalAmount: amount,
        paidAmount: 0,
        status: 'pendiente'
    });

    saveData();
    document.getElementById('past-debt-form').reset();
    const dateInput = document.getElementById('past-debt-date');
    if (dateInput) dateInput.value = getLocalDateString();

    renderClientAccountsTable();
    renderMonthlyBalance();
    showToast(`Deuda de $${amount.toLocaleString('es-CO')} registrada para ${client.name}`);
}

function toggleDebtDetails(debtId) {
    const detailRow = document.getElementById(`debt-detail-row-${debtId}`);
    const toggleBtn = document.getElementById(`debt-toggle-btn-${debtId}`);
    if (!detailRow) return;

    if (expandedDebtIds.has(debtId)) {
        expandedDebtIds.delete(debtId);
        if (document.documentElement.classList.contains('fx-off')) {
            detailRow.classList.add('hidden');
        } else {
            detailRow.classList.add('v20-closing');
            setTimeout(() => { detailRow.classList.add('hidden'); detailRow.classList.remove('v20-closing'); }, 220);
        }
        if (toggleBtn) {
            toggleBtn.innerText = toggleBtn.dataset.closedLabel || 'Ver mercancía';
        }
    } else {
        expandedDebtIds.add(debtId);
        detailRow.classList.remove('v20-closing');
        detailRow.classList.remove('hidden');
        if (toggleBtn) {
            toggleBtn.innerText = 'Ocultar';
        }
    }
}

// MÓDULO 1: CUENTAS POR COBRAR (v18: facturas por día + totalizado por comprador)
function shortText(s, n) {
    const x = String(s || '');
    return x.length > n ? x.slice(0, n - 1) + '…' : x;
}

function longDayLabel(iso) {
    const [y, m, d] = String(iso || '').split('-').map(Number);
    if (!y) return 'Sin fecha';
    const s = new Date(y, m - 1, d).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return s.charAt(0).toUpperCase() + s.slice(1);
}

function setDebtFilter(kind) {
    const f = document.getElementById('deb-from');
    const t = document.getElementById('deb-to');
    if (!f || !t) return;
    const hoy = getLocalDateString();
    if (kind === 'hoy') { f.value = hoy; t.value = hoy; }
    else if (kind === 'ayer') { const ay = addDaysISO(hoy, -1); f.value = ay; t.value = ay; }
    else { f.value = ''; t.value = ''; }
    renderClientAccountsTable();
}

function debtInvoiceRowsHtml(debt) {
        const saldoPendiente = Math.max(0, debt.totalAmount - debt.paidAmount);
        const statusBadge = debt.status === 'pagado'
            ? '<span class="v20-badge v20-badge-paid px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">Cancelado</span>'
            : '<span class="v20-badge v20-badge-pend px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">Pendiente</span>';

        const itemsList = Array.isArray(debt.items) ? debt.items : [];
        const hasItems = itemsList.length > 0;
        const isExpanded = expandedDebtIds.has(debt.id);
        const closedLabel = hasItems ? `Ver mercancía (${itemsList.length})` : 'Ver detalle';
        const buttonLabel = isExpanded ? 'Ocultar' : closedLabel;

        let detailContentHtml = '';
        if (hasItems) {
            const totalOriginalVenta = debt.totalVentaOriginal || debt.totalAmount;
            const abonoInicial = debt.abonoInicial || 0;

            const itemRowsHtml = itemsList.map(item => {
                const cantidadTexto = item.saleType === 'kilos'
                    ? `${item.kilos} kg${item.blocksEquivalent ? ` (${item.blocksEquivalent} blq)` : ''}`
                    : `${item.units} und`;
                const precioUnitario = item.price || 0;
                const subtotalItem = cartLineAmount(item);

                return `
                    <tr class="border-b border-slate-100">
                        <td class="py-1.5 px-3 font-bold text-slate-800">${item.isReturn ? '↩ Devolución: ' : ''}${esc(item.name)}</td>
                        <td class="py-1.5 px-3 font-mono text-slate-700">${cantidadTexto}</td>
                        <td class="py-1.5 px-3 text-right font-mono text-slate-600">$${precioUnitario.toLocaleString('es-CO')}</td>
                        <td class="py-1.5 px-3 text-right font-mono font-bold ${item.isReturn ? 'text-amber-700' : 'text-slate-900'}">${signedMoney(subtotalItem)}</td>
                    </tr>`;
            }).join('');

            detailContentHtml = `
                <div class="bg-white rounded-xl p-3 border border-emerald-200 space-y-2">
                    <div class="flex flex-wrap justify-between items-center border-b border-slate-100 pb-2 gap-2">
                        <span class="text-xs font-bold text-emerald-900 uppercase">Mercancía vendida el ${esc(debt.date)} — ${esc(debt.clientName)}</span>
                        <span class="text-xs font-mono font-bold text-slate-700">Total Neto Factura: $${totalOriginalVenta.toLocaleString('es-CO')}</span>
                    </div>
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-xs">
                            <thead>
                                <tr class="bg-emerald-50 text-emerald-900">
                                    <th class="py-1.5 px-3 font-bold">Producto</th>
                                    <th class="py-1.5 px-3 font-bold">Cantidad</th>
                                    <th class="py-1.5 px-3 font-bold text-right">Precio Unit.</th>
                                    <th class="py-1.5 px-3 font-bold text-right">Subtotal</th>
                                </tr>
                            </thead>
                            <tbody>${itemRowsHtml}</tbody>
                        </table>
                    </div>
                    <div class="flex flex-wrap justify-end gap-4 pt-1 text-xs font-mono">
                        ${abonoInicial > 0 ? `<span class="text-slate-600">Pagó al comprar: <strong>$${abonoInicial.toLocaleString('es-CO')}</strong></span>` : ''}
                        <span class="text-slate-700">Fiado inicial: <strong>$${debt.totalAmount.toLocaleString('es-CO')}</strong></span>
                        <span class="text-emerald-700">Abonado: <strong>$${debt.paidAmount.toLocaleString('es-CO')}</strong></span>
                        <span class="text-amber-800 font-bold">Debe: $${saldoPendiente.toLocaleString('es-CO')}</span>
                    </div>
                </div>`;
        } else {
            detailContentHtml = `
                <div class="bg-white rounded-xl p-3 border border-slate-200 flex flex-wrap justify-between items-center gap-2 text-xs">
                    <div>
                        <p class="font-bold text-slate-800">${esc(debt.concept)}</p>
                        <p class="text-slate-500 mt-0.5">Fecha: ${debt.date} • Registro sin desglose de productos del POS</p>
                    </div>
                    <div class="font-mono space-x-3">
                        <span class="text-slate-700">Valor: <strong>$${debt.totalAmount.toLocaleString('es-CO')}</strong></span>
                        <span class="text-emerald-700">Abonado: <strong>$${debt.paidAmount.toLocaleString('es-CO')}</strong></span>
                        <span class="text-amber-800 font-bold">Saldo: $${saldoPendiente.toLocaleString('es-CO')}</span>
                    </div>
                </div>`;
        }

        return `
            <tr class="border-b border-emerald-50 hover:bg-emerald-50/20">
                <td class="py-3 px-4 font-mono text-xs text-slate-500">${debt.date}${window.VisualFx?.age(toISODate(debt.date), debt.status === 'pendiente') || ''}</td>
                <td class="py-3 px-4 font-bold text-slate-900">${esc(debt.clientName)}</td>
                <td class="py-3 px-4 text-slate-700 text-xs">${esc(debt.concept)}</td>
                <td class="py-3 px-4 text-right font-mono font-bold text-slate-800">$${debt.totalAmount.toLocaleString('es-CO')}</td>
                <td class="py-3 px-4 text-right font-mono text-emerald-700">$${debt.paidAmount.toLocaleString('es-CO')}</td>
                <td class="py-3 px-4 text-right font-mono font-black text-amber-800">$${saldoPendiente.toLocaleString('es-CO')}</td>
                <td class="py-3 px-4 text-center">${statusBadge}</td>
                <td class="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                    <button type="button" id="debt-toggle-btn-${debt.id}" data-closed-label="${closedLabel}" onclick="toggleDebtDetails(${debt.id})" class="text-xs bg-sky-100 hover:bg-slate-200 text-sky-800 font-bold px-2.5 py-1 rounded-lg">${buttonLabel}</button>
                    ${saldoPendiente > 0 ? `<button type="button" onclick="promptPaySpecificDebt(${debt.id})" class="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1 rounded-lg shadow-sm">Abonar Factura</button>` : ''}
                    <button type="button" onclick="deleteDebtRecord(${debt.id})" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1 rounded-lg">Eliminar</button>
                </td>
            </tr>
            <tr id="debt-detail-row-${debt.id}" class="${isExpanded ? '' : 'hidden'}">
                <td colspan="8" class="p-3 bg-slate-50 border-b border-slate-200">
                    ${detailContentHtml}
                </td>
            </tr>`;
}

function renderClientAccountsTable() {
    const summaryTbody = document.getElementById('client-summary-table-body');
    const detailedTbody = document.getElementById('client-detailed-invoices-table-body');
    if (!summaryTbody || !detailedTbody) return;

    const money = n => `$${Math.round(n || 0).toLocaleString('es-CO')}`;
    const saldoOf = d => Math.max(0, d.totalAmount - d.paidAmount);
    const dayOf = d => toISODate(d.date) || String(d.date || '');

    // Tarjetas de arriba: siempre cuentan TODA la cartera (no dependen del filtro)
    let totalCartera = 0;
    const debtors = new Set();
    state.clientDebts.forEach(d => {
        const s = saldoOf(d);
        if (s > 0) { totalCartera += s; debtors.add(d.clientId); }
    });
    document.getElementById('stat-total-deudas').innerText = money(totalCartera);
    document.getElementById('stat-clients-debtors').innerText = debtors.size;

    if (state.clientDebts.length === 0) {
        summaryTbody.innerHTML = '<tr><td colspan="6" class="text-center py-6 text-slate-400 font-medium">No hay cuentas por cobrar registradas. ¡Todos al día!</td></tr>';
        detailedTbody.innerHTML = '<tr><td colspan="8" class="text-center py-6 text-slate-400 font-medium">No hay facturas registradas.</td></tr>';
        const lbl0 = document.getElementById('deb-filter-label');
        if (lbl0) lbl0.textContent = '';
        return;
    }

    // ---------- Facturas fiadas, agrupadas por día ----------
    const from = (document.getElementById('deb-from') || {}).value || '';
    const to = (document.getElementById('deb-to') || {}).value || '';
    const mode = (document.getElementById('deb-status') || {}).value || 'todas';

    const lbl = document.getElementById('deb-filter-label');
    if (lbl) {
        const fm = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
        let txt = 'Mostrando todas las fechas';
        if (from && to) txt = from === to ? `Mostrando solo el ${fm(from)}` : `Mostrando del ${fm(from)} al ${fm(to)}`;
        else if (from) txt = `Mostrando desde el ${fm(from)}`;
        else if (to) txt = `Mostrando hasta el ${fm(to)}`;
        lbl.textContent = txt + (mode === 'pendientes' ? ' · solo lo que se debe' : '');
    }

    const shown = state.clientDebts.filter(d => {
        const iso = dayOf(d);
        if (from && iso < from) return false;
        if (to && iso > to) return false;
        if (mode === 'pendientes' && saldoOf(d) <= 0) return false;
        return true;
    });

    if (shown.length === 0) {
        detailedTbody.innerHTML = '<tr><td colspan="8" class="text-center py-6 text-slate-400 font-medium">No hay facturas fiadas en las fechas elegidas.</td></tr>';
    } else {
        const days = {};
        shown.forEach(d => { (days[dayOf(d)] = days[dayOf(d)] || []).push(d); });
        let html = '';
        let gFiado = 0, gAbonado = 0, gSaldo = 0;
        Object.keys(days).sort((x, y) => y.localeCompare(x)).forEach(day => {
            const list = days[day].sort((x, y) => y.id - x.id);
            const dFiado = list.reduce((acc, d) => acc + d.totalAmount, 0);
            const dAbonado = list.reduce((acc, d) => acc + d.paidAmount, 0);
            const dSaldo = list.reduce((acc, d) => acc + saldoOf(d), 0);
            gFiado += dFiado; gAbonado += dAbonado; gSaldo += dSaldo;
            html += `
                <tr class="bg-emerald-100/70 border-y border-emerald-200">
                    <td colspan="8" class="py-2.5 px-4">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <span class="font-black text-emerald-950 text-xs uppercase">${esc(longDayLabel(day))} · ${list.length} ${list.length === 1 ? 'factura' : 'facturas'}</span>
                            <span class="text-xs font-mono font-bold text-slate-700">Fiado: ${money(dFiado)} · Abonado: ${money(dAbonado)} · <span class="text-amber-800">Debe: ${money(dSaldo)}</span></span>
                        </div>
                    </td>
                </tr>`;
            list.forEach(d => { html += debtInvoiceRowsHtml(d); });
        });
        html += `
            <tr class="bg-slate-900 text-white">
                <td colspan="3" class="py-3 px-4 font-black uppercase text-xs">Total de lo que ves (${shown.length} ${shown.length === 1 ? 'factura' : 'facturas'})</td>
                <td class="py-3 px-4 text-right font-mono font-bold" data-label="Valor">${money(gFiado)}</td>
                <td class="py-3 px-4 text-right font-mono font-bold text-emerald-300" data-label="Abonado">${money(gAbonado)}</td>
                <td class="py-3 px-4 text-right font-mono font-black text-amber-300" data-label="Saldo">${money(gSaldo)}</td>
            </tr>`;
        detailedTbody.innerHTML = html;
    }

    // ---------- Totalizado por comprador (todo lo que se debe) ----------
    const groups = {};
    state.clientDebts.forEach(d => {
        const s = saldoOf(d);
        if (s <= 0) return;
        const g = groups[d.clientId] = groups[d.clientId] || { clientId: d.clientId, name: d.clientName, debts: [], fiado: 0, abonado: 0, saldo: 0 };
        g.debts.push(d);
        g.fiado += d.totalAmount;
        g.abonado += d.paidAmount;
        g.saldo += s;
    });
    const rows = Object.values(groups).sort((x, y) => y.saldo - x.saldo);

    if (rows.length === 0) {
        summaryTbody.innerHTML = '<tr><td colspan="6" class="text-center py-6 text-slate-400 font-medium">No hay facturas pendientes. ¡Todos al día!</td></tr>';
    } else {
        let html = '';
        let tFiado = 0, tAbonado = 0, tSaldo = 0;
        rows.forEach(g => {
            tFiado += g.fiado; tAbonado += g.abonado; tSaldo += g.saldo;
            const lines = g.debts
                .sort((x, y) => dayOf(x).localeCompare(dayOf(y)) || x.id - y.id)
                .map(d => `<li class="flex justify-between gap-3 py-0.5">
                    <span class="text-slate-700" title="${esc(d.concept)}"><span class="font-mono font-bold text-slate-500">${esc(fmtDM(dayOf(d)))}</span> ${esc(shortText(d.concept, 70))}</span>
                    <span class="font-mono font-bold text-amber-800 whitespace-nowrap">${money(saldoOf(d))}${d.paidAmount > 0 ? ` <span class="text-[10px] text-slate-500 font-semibold">(de ${money(d.totalAmount)})</span>` : ''}</span>
                </li>`).join('');
            html += `
                <tr class="border-b border-amber-100 align-top hover:bg-amber-50/30">
                    <td class="py-3 px-4 font-bold text-slate-900" data-label="Comprador">${esc(g.name)}<span class="block text-[11px] font-semibold text-slate-500">${g.debts.length} ${g.debts.length === 1 ? 'factura' : 'facturas'}</span></td>
                    <td class="py-3 px-4" data-label=""><ul class="text-xs text-left w-full sm:min-w-[260px] divide-y divide-slate-100">${lines}</ul></td>
                    <td class="py-3 px-4 text-right font-mono font-bold text-slate-800" data-label="Fiado">${money(g.fiado)}</td>
                    <td class="py-3 px-4 text-right font-mono text-emerald-700" data-label="Abonado">${money(g.abonado)}</td>
                    <td class="py-3 px-4 text-right font-mono font-black text-amber-800" data-label="Debe">${money(g.saldo)}</td>
                    <td class="py-3 px-4 text-right"><button type="button" onclick="sendWhatsAppReminder(${g.clientId})" class="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg whitespace-nowrap">Cobrar por WhatsApp</button></td>
                </tr>`;
        });
        html += `
            <tr class="bg-amber-900 text-white">
                <td colspan="2" class="py-3 px-4 font-black uppercase text-xs">Total general · ${rows.length} ${rows.length === 1 ? 'comprador' : 'compradores'}</td>
                <td class="py-3 px-4 text-right font-mono font-bold" data-label="Fiado">${money(tFiado)}</td>
                <td class="py-3 px-4 text-right font-mono font-bold text-emerald-300" data-label="Abonado">${money(tAbonado)}</td>
                <td class="py-3 px-4 text-right font-mono font-black text-amber-200 text-base" data-label="Debe">${money(tSaldo)}</td>
            </tr>`;
        summaryTbody.innerHTML = html;
    }
}

async function promptPaySpecificDebt(debtId) {
    const debt = state.clientDebts.find(d => d.id === debtId);
    if (!debt) return;

    const result = await openAbonoModal(debt);
    if (!result) return;

    const { abono, method: metP } = result;

    debt.paidAmount = Math.min(debt.totalAmount, debt.paidAmount + abono);
    if (debt.paidAmount >= debt.totalAmount) {
        debt.status = 'pagado';
    }

    state.salesHistory.unshift({
        ...sellerTag(),
        id: Date.now(),
        date: new Date().toLocaleString('es-CO'),
        rawDate: getLocalDateString(),
        clientName: debt.clientName,
        paymentMethod: metP,
        items: [{ name: `Abono a Factura (${debt.date} - ${debt.concept})`, saleType: 'unidad', units: 1, price: abono }],
        total: abono,
        isAbono: true,
        debtId: debt.id
    });

    saveData();
    renderClientAccountsTable();
    renderSalesHistory();
    renderMonthlyBalance();
    window.VisualFx?.check('Abono registrado');
}

async function deleteDebtRecord(id) {
    const ok = await appConfirm("¿Eliminar este registro de cuenta por cobrar?\n\nSi vino de una venta y quieres devolver el stock a bodega, usa el botón 'Anular' en Historial Caja.", {
        title: "Eliminar Cuenta por Cobrar",
        tone: "red",
        confirmText: "Sí, Eliminar"
    });
    if (!ok) return;

    expandedDebtIds.delete(id);
    state.clientDebts = state.clientDebts.filter(d => d.id !== id);
    saveData();
    renderClientAccountsTable();
    renderMonthlyBalance();
}

function addExpense(e) {
    e.preventDefault();
    const date = document.getElementById('exp-date-entry').value;
    const name = document.getElementById('exp-name-entry').value.trim();
    const amount = parseFloat(document.getElementById('exp-amount-entry').value) || 0;

    if (!date || !name || amount <= 0) {
        appAlert("Completa la fecha, el concepto y un valor mayor a $0.", {
            title: "Datos Incompletos",
            tone: "amber"
        });
        return;
    }

    state.expenses.unshift({ id: Date.now(), date, name, amount });
    saveData();
    showToast('Gasto registrado');

    document.getElementById('expense-form').reset();
    document.getElementById('exp-date-entry').value = getLocalDateString();
    renderExpensesTable();
    renderSalesHistory();
    renderMonthlyBalance();
}

function clearExpenseFilter() {
    const f = document.getElementById('exp-filter-date');
    if (f) f.value = '';
    renderExpensesTable();
}

function renderExpensesTable() {
    const tbody = document.getElementById('expenses-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    const money = n => `$${Math.round(n || 0).toLocaleString('es-CO')}`;
    const filterEl = document.getElementById('exp-filter-date');
    const onlyDay = filterEl && filterEl.value ? filterEl.value : '';
    const label = document.getElementById('exp-range-label');
    if (label) label.innerText = onlyDay
        ? 'Mostrando solo: ' + new Date(onlyDay + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
        : 'Mostrando todos los días, del más reciente al más antiguo';

    const list = state.expenses.filter(e => !onlyDay || toISODate(e.date) === onlyDay);
    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center py-6 text-slate-400 font-medium">${onlyDay ? 'No hay gastos en ese día.' : 'No hay gastos.'}</td></tr>`;
        return;
    }

    // Agrupar por día (el día más reciente primero)
    const groups = {};
    list.forEach(e => { const d = toISODate(e.date) || String(e.date || ''); (groups[d] = groups[d] || []).push(e); });
    const days = Object.keys(groups).sort().reverse();
    let grand = 0;
    let html = '';

    days.forEach(day => {
        const items = groups[day].slice().sort((a, b) => (b.id || 0) - (a.id || 0));
        const dayTotal = items.reduce((a, e) => a + (e.deductedInInvoice ? 0 : (e.amount || 0)), 0);
        grand += dayTotal;
        const long = /^\d{4}-\d{2}-\d{2}$/.test(day)
            ? new Date(day + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
            : day;
        html += `
            <tr class="bg-red-50 border-y border-red-100">
                <td colspan="2" class="py-2.5 px-4 font-black text-red-950 text-xs uppercase">${esc(long)} <span class="font-semibold text-slate-500 normal-case">· ${items.length} ${items.length === 1 ? 'gasto' : 'gastos'}</span></td>
                <td colspan="2" class="py-2.5 px-4 text-right font-mono font-black text-red-700">Gastos del día: -${money(dayTotal)}</td>
            </tr>`;
        items.forEach(exp => {
            const badge = exp.deductedInInvoice
                ? ' <span class="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-sans font-bold">Descontada en factura (no suma)</span>'
                : '';
            html += `
            <tr class="border-b border-red-50 hover:bg-red-50/30">
                <td class="py-3 px-4 font-mono text-xs text-slate-500">${esc(exp.date)}</td>
                <td class="py-3 px-4 font-bold text-slate-800">${esc(exp.name)}${badge}</td>
                <td class="py-3 px-4 text-right font-mono font-black text-red-600">-$${(exp.amount || 0).toLocaleString('es-CO')}</td>
                <td class="py-3 px-4 text-right"><button onclick="deleteExpense(${exp.id})" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1 rounded-lg">Eliminar</button></td>
            </tr>`;
        });
    });

    html += `
        <tr class="bg-red-950 text-white">
            <td colspan="2" class="py-3 px-4 font-black uppercase text-xs">${onlyDay ? 'Total del día' : `Total general (${days.length} ${days.length === 1 ? 'día' : 'días'})`}</td>
            <td colspan="2" class="py-3 px-4 text-right font-mono font-black text-lg text-red-200">-${money(grand)}</td>
        </tr>`;
    tbody.innerHTML = html;
}

async function deleteExpense(id) {
    const target = state.expenses.find(exp => exp.id === id);
    if (target && (target.returnId || target.txId)) {
        await appAlert("Esta pérdida por devolución viene de una venta registrada en POS. Para deshacerla usa 'Anular' en 'Historial Caja', así también se devuelve el stock a bodega.", {
            title: "Registro Vinculado a Venta",
            tone: "amber"
        });
        return;
    }
    if (target && (target.paymentId || target.name.startsWith('Pago Quincena Leche'))) {
        await appAlert("Este egreso corresponde a un pago de leche. Para revertirlo usa el botón 'Anular Pago' en Módulo 4 → Historial de Pagos, así también se desbloquean los litros.", {
            title: "Registro Vinculado a Acopio",
            tone: "amber"
        });
        return;
    }
    const ok = await appConfirm(`¿Eliminar el gasto "${target ? target.name : ''}" por $${target ? target.amount.toLocaleString('es-CO') : '0'}?`, {
        title: "Eliminar Gasto",
        tone: "red",
        confirmText: "Sí, Eliminar"
    });
    if (!ok) return;

    state.expenses = state.expenses.filter(exp => exp.id !== id);
    saveData();
    renderExpensesTable();
    renderSalesHistory();
    renderMonthlyBalance();
}

function switchMilkTab(tabName) {
    const secReg = document.getElementById('milk-section-registro');
    const secProv = document.getElementById('milk-section-proveedores');
    const secPagos = document.getElementById('milk-section-pagos');
    const btnReg = document.getElementById('milk-tab-registro');
    const btnProv = document.getElementById('milk-tab-proveedores');
    const btnPagos = document.getElementById('milk-tab-pagos');

    if (tabName === 'registro') {
        if (secReg) secReg.classList.remove('hidden');
        if (secProv) secProv.classList.add('hidden');
        if (secPagos) secPagos.classList.add('hidden');
        if (btnReg) btnReg.className = "px-4 py-2 bg-sky-600 text-white font-bold text-sm rounded-xl shadow-sm transition-all whitespace-nowrap";
        if (btnProv) btnProv.className = "px-4 py-2 bg-slate-100 text-slate-700 font-bold text-sm rounded-xl hover:bg-slate-200 transition-all whitespace-nowrap";
        if (btnPagos) btnPagos.className = "px-4 py-2 bg-slate-100 text-slate-700 font-bold text-sm rounded-xl hover:bg-slate-200 transition-all whitespace-nowrap";
    } else if (tabName === 'proveedores') {
        if (isStaffRole()) return;
        if (secReg) secReg.classList.add('hidden');
        if (secProv) secProv.classList.remove('hidden');
        if (secPagos) secPagos.classList.add('hidden');
        if (btnProv) btnProv.className = "px-4 py-2 bg-sky-600 text-white font-bold text-sm rounded-xl shadow-sm transition-all whitespace-nowrap";
        if (btnReg) btnReg.className = "px-4 py-2 bg-slate-100 text-slate-700 font-bold text-sm rounded-xl hover:bg-slate-200 transition-all whitespace-nowrap";
        if (btnPagos) btnPagos.className = "px-4 py-2 bg-slate-100 text-slate-700 font-bold text-sm rounded-xl hover:bg-slate-200 transition-all whitespace-nowrap";
    } else if (tabName === 'pagos') {
        if (isStaffRole()) return;
        if (secReg) secReg.classList.add('hidden');
        if (secProv) secProv.classList.add('hidden');
        if (secPagos) secPagos.classList.remove('hidden');
        if (btnPagos) btnPagos.className = "px-4 py-2 bg-sky-600 text-white font-bold text-sm rounded-xl shadow-sm transition-all whitespace-nowrap";
        if (btnReg) btnReg.className = "px-4 py-2 bg-slate-100 text-slate-700 font-bold text-sm rounded-xl hover:bg-slate-200 transition-all whitespace-nowrap";
        if (btnProv) btnProv.className = "px-4 py-2 bg-slate-100 text-slate-700 font-bold text-sm rounded-xl hover:bg-slate-200 transition-all whitespace-nowrap";
        renderMilkPaymentsTable();
    }
}

function addMilkProvider(e) {
    e.preventDefault();
    if (isStaffRole()) return;
    const name = document.getElementById('prov-name').value.trim();
    const pricePerLiter = parseFloat(document.getElementById('prov-price').value) || 0;

    if (!name || pricePerLiter <= 0) return;

    state.milkProviders.push({ id: Date.now(), name, pricePerLiter });
    saveData();
    showToast('Proveedor agregado');
    document.getElementById('provider-form').reset();
    renderMilkProvidersSelect();
    renderProvidersTable();
}

function renderMilkProvidersSelect() {
    const select = document.getElementById('daily-milk-provider-select');
    if (!select) return;
    rebuildSelect(select, '<option value="">-- Elige un proveedor --</option>' +
        state.milkProviders.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join(''));
}

function renderProvidersTable() {
    const tbody = document.getElementById('providers-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (state.milkProviders.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-6 text-slate-400 font-medium">No hay proveedores.</td></tr>';
        const statProv = document.getElementById('stat-milk-providers');
        if (statProv) statProv.innerText = '0';
        return;
    }

    const statProv = document.getElementById('stat-milk-providers');
    if (statProv) statProv.innerText = state.milkProviders.length;

    state.milkProviders.forEach(prov => {
        let totalLiters = 0;
        let oldestUnpaid = '';
        state.dailyMilkLogs.forEach(log => {
            if (log.providerId === prov.id && !log.paid) {
                totalLiters += log.liters;
                const d = toISODate(log.date);
                if (!oldestUnpaid || d < oldestUnpaid) oldestUnpaid = d;
            }
        });
        totalLiters = parseFloat(totalLiters.toFixed(2));

        const totalToPay = totalLiters * prov.pricePerLiter;
        tbody.innerHTML += `
            <tr class="border-b border-sky-50 hover:bg-sky-50/40">
                <td class="py-3 px-4 font-bold text-slate-800">${esc(prov.name)}</td>
                <td class="py-3 px-4 font-mono text-slate-600">$${prov.pricePerLiter.toLocaleString('es-CO')}</td>
                <td class="py-3 px-4 font-mono text-sky-800 font-bold">${totalLiters} Litros${oldestUnpaid ? `<span class="block text-[11px] font-sans font-semibold text-slate-500">desde el ${fmtDM(oldestUnpaid)}</span>` : ''}</td>
                <td class="py-3 px-4 text-right font-mono font-black text-emerald-700">$${totalToPay.toLocaleString('es-CO')}</td>
                <td class="py-3 px-4 text-right space-x-1">
                    <button onclick="payProviderQuincena(${prov.id})" class="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg shadow-sm">Pagar</button>
                    <button onclick="editProviderPrice(${prov.id})" class="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-2 py-1.5 rounded-lg">Precio</button>
                    <button onclick="deleteProvider(${prov.id})" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1.5 rounded-lg">X</button>
                </td>
            </tr>`;
    });
}

function fmtDM(iso) {
    const p = String(iso || '').split('-');
    return p.length === 3 ? `${p[2]}/${p[1]}` : String(iso || '');
}

function addDaysISO(iso, n) {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(y, m - 1, d + n);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function endOfMonthISO(iso) {
    const [y, m] = iso.split('-').map(Number);
    const dt = new Date(y, m, 0);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

// Litros pendientes de un proveedor dentro de un rango de fechas (ambas incluidas)
function milkRangeStats(provId, from, to) {
    const unpaid = state.dailyMilkLogs.filter(l => l.providerId === provId && !l.paid);
    const inRange = unpaid.filter(l => { const d = toISODate(l.date); return d >= from && d <= to; });
    const sum = arr => parseFloat(arr.reduce((a, l) => a + (Number(l.liters) || 0), 0).toFixed(2));
    const perDay = {};
    inRange.forEach(l => { const d = toISODate(l.date); perDay[d] = parseFloat(((perDay[d] || 0) + (Number(l.liters) || 0)).toFixed(2)); });
    return { unpaid, inRange, liters: sum(inRange), restLiters: parseFloat((sum(unpaid) - sum(inRange)).toFixed(2)), perDay };
}

function openMilkPayRangeModal(prov) {
    const unpaid = state.dailyMilkLogs.filter(l => l.providerId === prov.id && !l.paid);
    const dates = unpaid.map(l => toISODate(l.date)).filter(Boolean).sort();
    const minD = dates[0], maxD = dates[dates.length - 1];
    const price = prov.pricePerLiter || 0;
    const m$ = n => `$${Math.round(n).toLocaleString('es-CO')}`;

    const fieldsHtml = `
        <div class="bg-sky-50 border-2 border-sky-200 rounded-2xl p-3">
            <p class="text-sm font-black text-sky-950">${esc(prov.name)} · ${m$(price)} por litro</p>
            <p class="text-xs font-semibold text-slate-600 mt-0.5">Tiene leche sin pagar desde el ${fmtDM(minD)} hasta el ${fmtDM(maxD)}.</p>
        </div>
        <div>
            <p class="block text-xs font-black text-slate-700 uppercase mb-1">¿Qué días vas a pagar?</p>
            <div class="grid grid-cols-2 gap-2">
                <div><label for="cd-pay-from" class="block text-[11px] font-bold text-slate-500 mb-0.5">Desde</label>
                    <input id="cd-pay-from" type="date" value="${minD}" class="w-full px-3 py-3 rounded-xl border-2 border-slate-300 focus:border-sky-600 focus:outline-none font-mono font-bold text-sm"></div>
                <div><label for="cd-pay-to" class="block text-[11px] font-bold text-slate-500 mb-0.5">Hasta</label>
                    <input id="cd-pay-to" type="date" value="${maxD}" class="w-full px-3 py-3 rounded-xl border-2 border-slate-300 focus:border-sky-600 focus:outline-none font-mono font-bold text-sm"></div>
            </div>
            <div class="flex flex-wrap gap-2 mt-2">
                <button type="button" class="chip" data-pay-chip="all">Todo lo pendiente</button>
                <button type="button" class="chip" data-pay-chip="15">Primeros 15 días</button>
                <button type="button" class="chip" data-pay-chip="eom">Hasta fin de mes</button>
            </div>
        </div>
        <div id="cd-pay-preview" class="rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-3"></div>`;

    return showCustomDialog({
        title: 'Pagar leche a ' + prov.name,
        tone: 'emerald',
        badgeText: 'PAGO DE ACOPIO',
        fieldsHtml,
        showCancel: true,
        confirmText: 'Registrar Pago',
        onRender: (setError) => {
            const fromEl = document.getElementById('cd-pay-from');
            const toEl = document.getElementById('cd-pay-to');
            const prev = document.getElementById('cd-pay-preview');
            const refresh = () => {
                setError('');
                const from = fromEl.value, to = toEl.value;
                if (!from || !to || from > to) {
                    prev.innerHTML = '<p class="text-sm font-bold text-red-700">Revisa las fechas: "Desde" debe ser antes de "Hasta".</p>';
                    return;
                }
                const s = milkRangeStats(prov.id, from, to);
                const days = Object.keys(s.perDay).sort();
                prev.innerHTML = s.liters > 0 ? `
                    <p class="text-[11px] font-black text-emerald-800 uppercase">Se paga ahora</p>
                    <p class="text-2xl font-black text-emerald-900 font-mono">${m$(s.liters * price)}</p>
                    <p class="text-xs font-semibold text-slate-700">${s.liters} L × ${m$(price)} · ${days.length} ${days.length === 1 ? 'día' : 'días'} (${fmtDM(days[0])} al ${fmtDM(days[days.length - 1])})</p>
                    <p class="text-xs font-bold text-amber-800 mt-1">Queda pendiente: ${s.restLiters} L (${m$(s.restLiters * price)})</p>
                    <div class="mt-2 max-h-32 overflow-y-auto text-xs text-slate-600 grid grid-cols-2 gap-x-8">${days.map(d => `<div class="flex justify-between border-b border-emerald-100 py-0.5"><span>${fmtDM(d)}</span><b class="font-mono">${s.perDay[d]} L</b></div>`).join('')}</div>`
                    : '<p class="text-sm font-bold text-amber-800">No hay litros sin pagar en esas fechas.</p>';
            };
            fromEl.addEventListener('input', refresh);
            toEl.addEventListener('input', refresh);
            document.querySelectorAll('#cd-fields [data-pay-chip]').forEach(btn => btn.addEventListener('click', () => {
                const kind = btn.dataset.payChip;
                fromEl.value = minD;
                if (kind === 'all') toEl.value = maxD;
                else if (kind === '15') { const t = addDaysISO(minD, 14); toEl.value = t > maxD ? maxD : t; }
                else { const t = endOfMonthISO(minD); toEl.value = t > maxD ? maxD : t; }
                refresh();
            }));
            refresh();
            document.getElementById('cd-confirm-btn').focus();
        },
        onConfirm: (setError) => {
            const from = document.getElementById('cd-pay-from').value;
            const to = document.getElementById('cd-pay-to').value;
            if (!from || !to || from > to) { setError('Revisa las fechas: "Desde" debe ser antes de "Hasta".'); return false; }
            if (milkRangeStats(prov.id, from, to).liters <= 0) { setError('No hay litros sin pagar de ' + prov.name + ' entre esas fechas.'); return false; }
            return { from, to };
        }
    }).then(res => (res === false ? null : res));
}

async function payProviderQuincena(providerId) {
    const prov = state.milkProviders.find(p => p.id === providerId);
    if (!prov) return;

    const pendingAll = state.dailyMilkLogs.filter(l => l.providerId === prov.id && !l.paid);
    if (!pendingAll.length || pendingAll.reduce((a, l) => a + (Number(l.liters) || 0), 0) <= 0) {
        await appAlert(`${prov.name} no tiene litros pendientes por pagar en este momento.`, {
            title: "Sin Saldo Pendiente",
            tone: "sky"
        });
        return;
    }

    const range = await openMilkPayRangeModal(prov);
    if (!range) return;

    const stats = milkRangeStats(prov.id, range.from, range.to);
    if (stats.liters <= 0) return;
    const totalLiters = stats.liters;
    const totalToPay = Math.round(totalLiters * prov.pricePerLiter);
    const idsToPay = new Set(stats.inRange.map(l => l.id));

    const paymentDate = getLocalDateString();
    const paymentId = Date.now();
    const expenseId = paymentId + 1;

    state.milkPayments.unshift({
        id: paymentId,
        expenseId,
        date: paymentDate,
        providerId: prov.id,
        providerName: prov.name,
        liters: totalLiters,
        pricePerLiter: prov.pricePerLiter,
        totalPaid: totalToPay,
        fromDate: range.from,
        toDate: range.to
    });

    state.expenses.unshift({
        id: expenseId,
        paymentId,
        date: paymentDate,
        name: `Pago Quincena Leche: ${prov.name} (${totalLiters} L)`,
        amount: totalToPay
    });

    state.dailyMilkLogs = state.dailyMilkLogs.map(log =>
        (idsToPay.has(log.id) && !log.paid)
            ? { ...log, paid: true, paidDate: paymentDate, paymentId }
            : log
    );

    saveData();
    renderProvidersTable();
    renderMilkPaymentsTable();
    renderDailyMilkTable();
    renderExpensesTable();
    renderSalesHistory();
    renderMonthlyBalance();
    showToast(`Pago registrado: ${totalLiters} L del ${fmtDM(range.from)} al ${fmtDM(range.to)}` + (stats.restLiters > 0 ? ` · quedan ${stats.restLiters} L pendientes` : ''));
}

function syncPaymentAfterMilkLogChange(paymentId) {
    if (!paymentId) return;
    const payment = state.milkPayments.find(p => p.id === paymentId);
    if (!payment) return;

    const remainingLiters = state.dailyMilkLogs
        .filter(l => l.paymentId === paymentId)
        .reduce((acc, l) => acc + (Number(l.liters) || 0), 0);

    const expIdx = state.expenses.findIndex(e =>
        e.paymentId === paymentId ||
        (payment.expenseId && e.id === payment.expenseId)
    );

    if (remainingLiters <= 0) {
        state.milkPayments = state.milkPayments.filter(p => p.id !== paymentId);
        if (expIdx !== -1) state.expenses.splice(expIdx, 1);
    } else {
        payment.liters = parseFloat(remainingLiters.toFixed(2));
        payment.totalPaid = Math.round(payment.liters * (Number(payment.pricePerLiter) || 0));
        if (expIdx !== -1) {
            state.expenses[expIdx].amount = payment.totalPaid;
            state.expenses[expIdx].name = `Pago Quincena Leche: ${payment.providerName} (${payment.liters} L)`;
        }
    }
}

function renderMilkPaymentsTable() {
    const tbody = document.getElementById('milk-payments-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (state.milkPayments.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-6 text-slate-400 font-medium">No hay pagos de leche registrados todavía.</td></tr>';
        return;
    }

    state.milkPayments.forEach(payment => {
        tbody.innerHTML += `
            <tr class="border-b border-sky-50 hover:bg-sky-50/30">
                <td class="py-3 px-4 font-mono text-xs text-slate-500">${payment.date}</td>
                <td class="py-3 px-4 font-bold text-slate-800">${esc(payment.providerName)}${payment.fromDate ? `<span class="block text-[11px] font-semibold text-slate-500">Días pagados: ${fmtDM(payment.fromDate)} al ${fmtDM(payment.toDate)}</span>` : ''}</td>
                <td class="py-3 px-4 font-mono text-sky-800 font-bold">${payment.liters} Litros</td>
                <td class="py-3 px-4 font-mono text-slate-600">$${(payment.pricePerLiter || 0).toLocaleString('es-CO')}</td>
                <td class="py-3 px-4 text-right font-mono font-black text-emerald-700">$${payment.totalPaid.toLocaleString('es-CO')}</td>
                <td class="py-3 px-4 text-right"><button onclick="deleteMilkPayment(${payment.id})" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2.5 py-1 rounded-lg">Anular Pago</button></td>
            </tr>`;
    });
}

async function deleteMilkPayment(id) {
    const payment = state.milkPayments.find(p => p.id === id);
    if (!payment) return;

    const msg = `¿Anular este pago de $${(payment.totalPaid || 0).toLocaleString('es-CO')} a ${payment.providerName} (${payment.liters} L)?\n\n` +
        `• Los litros vuelven a quedar pendientes por pagar.\n` +
        `• Se desbloquean en "Registro Diario de Litros" por si necesitas editarlos o eliminarlos.\n` +
        `• Se elimina el egreso en gastos y balance.`;
    const ok = await appConfirm(msg, {
        title: "Anular Pago a Proveedor",
        tone: "red",
        confirmText: "Sí, Anular Pago"
    });
    if (!ok) return;

    state.dailyMilkLogs = state.dailyMilkLogs.map(log => {
        const matchesById = log.paymentId && log.paymentId === payment.id;
        const matchesLegacy = !log.paymentId && log.paid &&
            (payment.providerId ? log.providerId === payment.providerId : log.providerName === payment.providerName) &&
            log.paidDate === payment.date;

        if (matchesById || matchesLegacy) {
            const updated = { ...log };
            delete updated.paid;
            delete updated.paidDate;
            delete updated.paymentId;
            return updated;
        }
        return log;
    });

    state.expenses = state.expenses.filter(e => {
        if (e.paymentId && e.paymentId === payment.id) return false;
        if (payment.expenseId && e.id === payment.expenseId) return false;
        if (e.date === payment.date && e.name === `Pago Quincena Leche: ${payment.providerName} (${payment.liters} L)`) return false;
        return true;
    });

    state.milkPayments = state.milkPayments.filter(p => p.id !== id);

    saveData();
    renderProvidersTable();
    renderMilkPaymentsTable();
    renderDailyMilkTable();
    renderExpensesTable();
    renderSalesHistory();
    renderMonthlyBalance();
}

async function editProviderPrice(id) {
    const prov = state.milkProviders.find(p => p.id === id);
    if (!prov) return;

    const np = await appPrompt(`Actualiza el valor pagado por litro de leche para este proveedor:`, {
        title: `Tarifa: ${prov.name}`,
        tone: "amber",
        badgeText: "CAMBIO DE TARIFA",
        label: "Nuevo precio por litro ($)",
        defaultValue: String(prov.pricePerLiter),
        inputType: "number",
        confirmText: "Actualizar Tarifa",
        validate: (val) => (parseNumericInput(val) > 0 ? '' : 'Ingresa un precio válido mayor a $0.')
    });
    if (np === null) return;

    prov.pricePerLiter = parseNumericInput(np);
    saveData();
    renderMilkProvidersSelect();
    renderProvidersTable();
    renderDailyMilkTable();
}

async function deleteProvider(id) {
    const pendingLiters = state.dailyMilkLogs
        .filter(l => l.providerId === id && !l.paid)
        .reduce((acc, l) => acc + (Number(l.liters) || 0), 0);
    if (pendingLiters > 0) {
        await appAlert(`Este proveedor tiene ${pendingLiters} litros sin pagar. Primero usa 'Pagar' (o cierra la quincena) y luego lo puedes eliminar.`, {
            title: "Litros Pendientes por Pagar",
            tone: "amber"
        });
        return;
    }
    const ok = await appConfirm("¿Eliminar este proveedor?\n\nSu historial de entregas anteriores se conserva para los cálculos de costos.", {
        title: "Eliminar Proveedor",
        tone: "red",
        confirmText: "Sí, Eliminar"
    });
    if (!ok) return;

    state.milkProviders = state.milkProviders.filter(p => p.id !== id);
    saveData();
    renderMilkProvidersSelect();
    renderProvidersTable();
    renderDailyMilkTable();
}

function addDailyMilk(e) {
    e.preventDefault();
    const dateInput = document.getElementById('daily-milk-date');
    const providerSelect = document.getElementById('daily-milk-provider-select');
    const litersInput = document.getElementById('daily-milk-liters');

    if (!dateInput || !providerSelect || !litersInput) return;

    const date = dateInput.value;
    const providerId = parseInt(providerSelect.value);
    const liters = parseFloat(litersInput.value) || 0;

    if (!date || !providerId || liters <= 0) return;

    const provider = state.milkProviders.find(p => p.id === providerId);
    if (!provider) return;

    state.dailyMilkLogs.unshift({
        id: Date.now(),
        date,
        providerId,
        providerName: provider.name,
        liters,
        pricePerLiter: provider.pricePerLiter,
        registeredBy: state.currentUserEmail || 'Conductor'
    });

    saveData();
    showToast('Leche registrada');
    litersInput.value = '';
    renderDailyMilkTable();
    renderProvidersTable();
    if (document.getElementById('yield-date')?.value === toISODate(date)) {
        onYieldDateChange();
    }
}

function getMilkViewDate() {
    const el = document.getElementById('milk-view-date');
    if (el && !el.value) el.value = getLocalDateString();
    return el ? el.value : getLocalDateString();
}

function setMilkViewToday() {
    const el = document.getElementById('milk-view-date');
    if (el) el.value = getLocalDateString();
    renderDailyMilkTable();
}

function renderDailyMilkTable() {
    const tbody = document.getElementById('daily-milk-table-body');
    if (!tbody) return;
    const isAdmin = !isStaffRole();
    const todayStr = getLocalDateString();
    const day = getMilkViewDate();
    const money = n => `$${Math.round(n).toLocaleString('es-CO')}`;

    let litersToday = 0, costToday = 0;
    state.dailyMilkLogs.forEach(l => {
        if (toISODate(l.date) === todayStr) { litersToday += l.liters; costToday += l.liters * l.pricePerLiter; }
    });
    const statMilkToday = document.getElementById('stat-milk-today');
    const statMilkCost = document.getElementById('stat-milk-cost');
    if (statMilkToday) statMilkToday.innerText = `${litersToday} L`;
    if (statMilkCost) statMilkCost.innerText = money(costToday);

    const label = document.getElementById('milk-view-label');
    if (label) {
        const [y, m, d] = day.split('-').map(Number);
        label.innerText = (day === todayStr ? 'Hoy · ' : '') +
            new Date(y, m - 1, d).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    }

    const dayLogs = state.dailyMilkLogs.filter(l => toISODate(l.date) === day);

    const pendingLiters = {};
    state.dailyMilkLogs.forEach(l => { if (!l.paid) pendingLiters[l.providerId] = (pendingLiters[l.providerId] || 0) + l.liters; });

    const rows = [];
    const seen = new Set();
    state.milkProviders.forEach(p => { seen.add(p.id); rows.push({ id: p.id, name: p.name, price: p.pricePerLiter }); });
    dayLogs.forEach(l => { if (!seen.has(l.providerId)) { seen.add(l.providerId); rows.push({ id: l.providerId, name: l.providerName, price: l.pricePerLiter }); } });

    let totalDayLiters = 0, totalDayValue = 0, totalPendingValue = 0;
    const summaryRows = rows.map(r => {
        const logs = dayLogs.filter(l => l.providerId === r.id);
        const dl = logs.reduce((a, l) => a + l.liters, 0);
        const dv = logs.reduce((a, l) => a + l.liters * l.pricePerLiter, 0);
        const pl = pendingLiters[r.id] || 0;
        const pv = pl * r.price;
        totalDayLiters += dl; totalDayValue += dv; totalPendingValue += pv;
        return `<tr class="border-b border-sky-50">
            <td class="py-2.5 px-4 font-bold text-slate-800">${esc(r.name)}</td>
            <td class="py-2.5 px-4 font-mono font-bold ${dl > 0 ? 'text-sky-800' : 'text-slate-400'}">${dl > 0 ? dl + ' L' : '—'}</td>
            ${isAdmin ? `<td class="py-2.5 px-4 font-mono text-slate-700">${dl > 0 ? money(dv) : '—'}</td>
            <td class="py-2.5 px-4 text-right font-mono ${pl > 0 ? 'font-black text-emerald-700' : 'text-slate-400'}">${pl > 0 ? pl + ' L · ' + money(pv) : '—'}</td>` : ''}
        </tr>`;
    }).join('');

    const summaryBox = document.getElementById('milk-day-summary');
    if (summaryBox) {
        summaryBox.innerHTML = rows.length === 0
            ? '<p class="text-center text-slate-400 text-sm py-4">Aún no hay proveedores registrados.</p>'
            : `<div class="overflow-x-auto"><table class="w-full text-left text-sm">
                <thead><tr class="bg-sky-50 text-sky-900 border-b border-sky-100">
                    <th class="py-2 px-4 font-bold">Proveedor</th>
                    <th class="py-2 px-4 font-bold">Litros del día</th>
                    ${isAdmin ? '<th class="py-2 px-4 font-bold">Valor del día</th><th class="py-2 px-4 font-bold text-right">Pendiente por pagar (todos los días)</th>' : ''}
                </tr></thead>
                <tbody>${summaryRows}</tbody>
                <tfoot><tr class="bg-slate-50 font-black text-slate-900">
                    <td class="py-2.5 px-4">Total del día</td>
                    <td class="py-2.5 px-4 font-mono text-sky-800">${totalDayLiters} L</td>
                    ${isAdmin ? `<td class="py-2.5 px-4 font-mono">${money(totalDayValue)}</td>
                    <td class="py-2.5 px-4 text-right font-mono text-emerald-700">${money(totalPendingValue)}</td>` : ''}
                </tr></tfoot></table></div>` +
              (isAdmin ? `<p class="text-xs text-slate-500 mt-2">💰 Lo que se les debe a todos los proveedores (litros sin pagar de todos los días): <b class="text-emerald-700">${money(totalPendingValue)}</b></p>` : '');
    }

    renderMilkEditLog();
    tbody.innerHTML = '';
    if (dayLogs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center py-6 text-slate-400 font-medium">No hay entregas registradas este día.</td></tr>';
        return;
    }
    dayLogs.forEach(log => {
        const edited = log.originalLiters !== undefined && log.originalLiters !== log.liters
            ? ` <span title="${esc(log.editNote || 'Sin motivo')}" class="text-[10px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-sans cursor-help">Editado (antes ${log.originalLiters} L)</span>` : '';
        const paid = log.paid ? ' <span class="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-sans">Liquidado</span>' : '';
        const canModify = !log.paid || isAdmin;
        const actions = canModify
            ? (isAdmin ? `<button onclick="editDailyMilk(${log.id})" class="text-xs bg-sky-100 hover:bg-sky-200 text-sky-800 font-bold px-2 py-1 rounded-lg">Editar</button> ` : '') +
              `<button onclick="deleteDailyMilk(${log.id})" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1 rounded-lg">Eliminar</button>`
            : '';
        tbody.innerHTML += `
            <tr class="border-b border-sky-50">
                <td class="py-3 px-4 font-mono text-xs text-slate-500">${esc(log.date)}</td>
                <td class="py-3 px-4 font-bold text-slate-800">${esc(log.providerName)} <span class="text-[10px] text-slate-400">(${esc(log.registeredBy)})</span></td>
                <td class="py-3 px-4 font-mono text-sky-800 font-bold">${log.liters} Litros${edited}${paid}</td>
                <td class="py-3 px-4 text-right whitespace-nowrap">${actions}</td>
            </tr>`;
    });
}

async function deleteDailyMilk(id) {
    const log = state.dailyMilkLogs.find(l => l.id === id);
    if (!log) return;
    if (log.paid && isStaffRole()) {
        await appAlert("Este registro ya fue liquidado (pagado) y solo el dueño puede modificarlo.", {
            title: "Registro Liquidado",
            tone: "amber"
        });
        return;
    }
    const confirmMsg = log.paid
        ? `Este registro de ${log.liters} L de ${log.providerName} (${log.date}) ya estaba marcado como LIQUIDADO.\n\n¿Eliminarlo de todas formas?\n• Se restará de los litros del día y del Módulo 5 (Rendimiento).\n• Se ajustará o anulará automáticamente el pago y gasto asociado.`
        : `¿Eliminar la entrega de ${log.liters} L de ${log.providerName} (${log.date})?`;
    const ok = await appConfirm(confirmMsg, {
        title: log.paid ? "Eliminar Registro Liquidado" : "Eliminar Entrega de Leche",
        tone: "red",
        confirmText: "Sí, Eliminar"
    });
    if (!ok) return;

    state.milkEditLog.unshift({
        id: Date.now(), at: new Date().toISOString(), type: 'eliminado', entregaDate: log.date,
        providerId: log.providerId, providerName: log.providerName,
        before: log.liters, after: 0,
        note: log.paid ? 'Registro liquidado eliminado' : 'Registro eliminado',
        by: state.currentUserEmail || ''
    });

    const linkedPaymentId = log.paymentId;
    state.dailyMilkLogs = state.dailyMilkLogs.filter(l => l.id !== id);

    if (linkedPaymentId) {
        syncPaymentAfterMilkLogChange(linkedPaymentId);
    } else if (log.paid && log.paidDate) {
        const legacyPay = state.milkPayments.find(p =>
            (p.providerId ? p.providerId === log.providerId : p.providerName === log.providerName) &&
            p.date === log.paidDate
        );
        if (legacyPay) {
            const newLiters = Math.max(0, (Number(legacyPay.liters) || 0) - (Number(log.liters) || 0));
            const expIdx = state.expenses.findIndex(e =>
                e.date === legacyPay.date &&
                e.name === `Pago Quincena Leche: ${legacyPay.providerName} (${legacyPay.liters} L)`
            );
            if (newLiters <= 0) {
                state.milkPayments = state.milkPayments.filter(p => p.id !== legacyPay.id);
                if (expIdx !== -1) state.expenses.splice(expIdx, 1);
            } else {
                legacyPay.liters = newLiters;
                legacyPay.totalPaid = Math.round(newLiters * (Number(legacyPay.pricePerLiter) || 0));
                if (expIdx !== -1) {
                    state.expenses[expIdx].amount = legacyPay.totalPaid;
                    state.expenses[expIdx].name = `Pago Quincena Leche: ${legacyPay.providerName} (${newLiters} L)`;
                }
            }
        }
    }

    saveData();
    renderDailyMilkTable();
    renderProvidersTable();
    renderMilkPaymentsTable();
    renderExpensesTable();
    renderSalesHistory();
    renderMonthlyBalance();
    if (document.getElementById('yield-date')?.value === toISODate(log.date)) {
        onYieldDateChange();
    }
}

async function editDailyMilk(id) {
    if (isStaffRole()) {
        await appAlert("Solo el dueño puede corregir los litros registrados.", {
            title: "Permiso Restringido",
            tone: "amber"
        });
        return;
    }
    const log = state.dailyMilkLogs.find(l => l.id === id);
    if (!log) return;

    const result = await openEditMilkModal(log);
    if (!result) return;

    const { liters, note } = result;
    const oldLiters = log.liters;

    state.milkEditLog.unshift({
        id: Date.now(), at: new Date().toISOString(), type: 'editado', entregaDate: log.date,
        providerId: log.providerId, providerName: log.providerName,
        before: oldLiters, after: liters, note, by: state.currentUserEmail || ''
    });
    if (log.originalLiters === undefined) log.originalLiters = oldLiters;
    log.liters = liters;
    log.editNote = note;
    log.editedAt = getLocalDateString();
    log.editedBy = state.currentUserEmail || '';

    if (log.paymentId) {
        syncPaymentAfterMilkLogChange(log.paymentId);
    } else if (log.paid && log.paidDate) {
        const legacyPay = state.milkPayments.find(p =>
            (p.providerId ? p.providerId === log.providerId : p.providerName === log.providerName) &&
            p.date === log.paidDate
        );
        if (legacyPay) {
            const diff = liters - oldLiters;
            const newLiters = Math.max(0, (Number(legacyPay.liters) || 0) + diff);
            const expIdx = state.expenses.findIndex(e =>
                e.date === legacyPay.date &&
                e.name === `Pago Quincena Leche: ${legacyPay.providerName} (${legacyPay.liters} L)`
            );
            legacyPay.liters = newLiters;
            legacyPay.totalPaid = Math.round(newLiters * (Number(legacyPay.pricePerLiter) || 0));
            if (expIdx !== -1) {
                state.expenses[expIdx].amount = legacyPay.totalPaid;
                state.expenses[expIdx].name = `Pago Quincena Leche: ${legacyPay.providerName} (${newLiters} L)`;
            }
        }
    }

    saveData();
    renderDailyMilkTable();
    renderProvidersTable();
    renderMilkPaymentsTable();
    renderExpensesTable();
    renderSalesHistory();
    renderMonthlyBalance();
    if (document.getElementById('yield-date')?.value === toISODate(log.date)) {
        onYieldDateChange();
    }
}

async function resetQuincena() {
    if (isStaffRole()) return;
    const ok = await appConfirm("¿Cerrar la quincena sin registrar pago?\n\nLos litros pendientes dejan de sumar al acumulado (se conservan en el historial). Esto NO registra ningún gasto: usa el botón 'Pagar' en cada proveedor para pagar.", {
        title: "Cerrar Quincena sin Pagar",
        tone: "amber",
        confirmText: "Sí, Cerrar Quincena"
    });
    if (!ok) return;

    const closeDate = getLocalDateString();
    state.dailyMilkLogs = state.dailyMilkLogs.map(log => log.paid ? log : { ...log, paid: true, paidDate: closeDate });
    saveData();
    renderDailyMilkTable();
    renderProvidersTable();
}

function parseNumericInput(rawVal) {
    if (rawVal === null || rawVal === undefined) return 0;
    if (typeof rawVal === 'number') return isNaN(rawVal) ? 0 : rawVal;
    let str = String(rawVal).trim().replace(/\$/g, '').replace(/\s+/g, '');
    if (!str) return 0;
    if (/^-?\d{1,3}(\.\d{3})+$/.test(str)) {
        str = str.replace(/\./g, '');
    } else if (str.includes(',') && !str.includes('.')) {
        str = str.replace(',', '.');
    } else if (str.includes('.') && str.includes(',')) {
        str = str.replace(/\./g, '').replace(',', '.');
    }
    const num = parseFloat(str);
    return isNaN(num) ? 0 : num;
}

function getYieldUnitSuffix(type) {
    if (type === 'libras') return 'lb';
    if (type === 'unidades') return 'und';
    return 'kg';
}

function getEffectiveMilkPricePerLiter(milkLog) {
    if (!milkLog) return 0;
    if (milkLog.pricePerLiter && Number(milkLog.pricePerLiter) > 0) {
        return Number(milkLog.pricePerLiter);
    }
    const prov = state.milkProviders.find(p => p.id === milkLog.providerId || p.name === milkLog.providerName);
    return prov && prov.pricePerLiter ? Number(prov.pricePerLiter) : 0;
}

function getGlobalProvidersAvgPrice() {
    const valid = state.milkProviders.filter(p => Number(p.pricePerLiter) > 0);
    if (valid.length === 0) return 0;
    const sum = valid.reduce((acc, p) => acc + Number(p.pricePerLiter), 0);
    return sum / valid.length;
}

function handleYieldTypeChange(preserveCustomTarget = false) {
    const typeEl = document.getElementById('yield-type');
    const type = typeEl ? typeEl.value : 'kilos';
    const weightLabel = document.getElementById('yield-weight-label');
    const priceLabel = document.getElementById('yield-price-label');
    const targetLabel = document.getElementById('yield-target-label');
    const targetInput = document.getElementById('yield-custom-target');
    const weightInput = document.getElementById('yield-weight-val');
    const priceInput = document.getElementById('yield-sale-price');

    if (type === 'kilos') {
        if (weightLabel) weightLabel.innerText = 'Peso Total Obtenido (Kilos)';
        if (priceLabel) priceLabel.innerText = 'Precio de Venta por Kilo ($)';
        if (targetLabel) targetLabel.innerText = 'Tu Meta / Promedio (kg/cant)';
        if (targetInput && !preserveCustomTarget) targetInput.value = '8.25';
        if (weightInput) weightInput.placeholder = 'Ej: 85.5';
        if (priceInput) priceInput.placeholder = 'Ej: 18000';
    } else if (type === 'libras') {
        if (weightLabel) weightLabel.innerText = 'Peso Total Obtenido (Libras)';
        if (priceLabel) priceLabel.innerText = 'Precio de Venta por Libra ($)';
        if (targetLabel) targetLabel.innerText = 'Tu Meta / Promedio (lb/cant)';
        if (targetInput && !preserveCustomTarget) targetInput.value = '16.5';
        if (weightInput) weightInput.placeholder = 'Ej: 170';
        if (priceInput) priceInput.placeholder = 'Ej: 9500';
    } else {
        if (weightLabel) weightLabel.innerText = 'Cantidad Total Obtenida (Unidades)';
        if (priceLabel) priceLabel.innerText = 'Precio de Venta por Unidad ($)';
        if (targetLabel) targetLabel.innerText = 'Tu Meta / Promedio (und/cant)';
        if (targetInput && !preserveCustomTarget) targetInput.value = '12';
        if (weightInput) weightInput.placeholder = 'Ej: 48';
        if (priceInput) priceInput.placeholder = 'Ej: 8000';
    }

    if (preserveCustomTarget && targetInput) {
        if (type === 'libras' && (!targetInput.value || Number(targetInput.value) === 8.25)) {
            targetInput.value = '16.5';
        } else if (type === 'kilos' && (!targetInput.value || Number(targetInput.value) === 16.5)) {
            targetInput.value = '8.25';
        } else if (type === 'unidades' && (!targetInput.value || Number(targetInput.value) === 8.25 || Number(targetInput.value) === 16.5)) {
            targetInput.value = '12';
        }
    }

    const nameInput = document.getElementById('yield-product-name');
    updateYieldTopCardForSelectedProduct(nameInput ? nameInput.value : '');
    updateYieldLivePreview();
}

function onYieldProductSelectChange() {
    const select = document.getElementById('yield-product-select');
    const nameInput = document.getElementById('yield-product-name');
    const typeSelect = document.getElementById('yield-type');
    const targetInput = document.getElementById('yield-custom-target');

    if (!select || !nameInput) return;

    const val = select.value;
    if (val === 'Personalizado') {
        nameInput.value = '';
        nameInput.focus();
        updateYieldTopCardForSelectedProduct('');
        updateYieldLivePreview();
        return;
    }

    nameInput.value = val;

    const searchKey = val.toLowerCase().trim();
    const lastLogForProduct = state.yieldLogs.find(l => (l.productName || '').toLowerCase().trim() === searchKey);

    if (lastLogForProduct) {
        if (typeSelect) typeSelect.value = lastLogForProduct.yieldType || 'kilos';
        if (targetInput && lastLogForProduct.customTarget !== undefined) {
            targetInput.value = lastLogForProduct.customTarget;
        }
        handleYieldTypeChange(true);
    } else {
        if (val.toLowerCase().includes('libra')) {
            if (typeSelect) typeSelect.value = 'libras';
            if (targetInput) targetInput.value = '16.5';
        } else if (val.toLowerCase().includes('unidad')) {
            if (typeSelect) typeSelect.value = 'unidades';
            if (targetInput) targetInput.value = '12';
        } else if (val.toLowerCase().includes('criollo')) {
            if (typeSelect) typeSelect.value = 'kilos';
            if (targetInput) targetInput.value = '8.0';
        } else if (val.toLowerCase().includes('pasteurizado')) {
            if (typeSelect) typeSelect.value = 'kilos';
            if (targetInput) targetInput.value = '8.25';
        } else if (val.toLowerCase().includes('cuajada')) {
            if (typeSelect) typeSelect.value = 'kilos';
            if (targetInput) targetInput.value = '9.0';
        } else {
            if (typeSelect) typeSelect.value = 'kilos';
            if (targetInput) targetInput.value = '8.25';
        }
        handleYieldTypeChange(true);
    }

    updateYieldTopCardForSelectedProduct(nameInput.value);
    updateYieldLivePreview();
}

function onYieldProductNameInput() {
    const nameInput = document.getElementById('yield-product-name');
    updateYieldTopCardForSelectedProduct(nameInput ? nameInput.value : '');
    updateYieldLivePreview();
}

function onYieldTargetInput() {
    const nameInput = document.getElementById('yield-product-name');
    updateYieldTopCardForSelectedProduct(nameInput ? nameInput.value : '');
    updateYieldLivePreview();
}

function updateYieldTopCardForSelectedProduct(productName) {
    const statPromedioEl = document.getElementById('stat-yield-promedio');
    if (!statPromedioEl) return;

    const currentTypeEl = document.getElementById('yield-type');
    const currentType = currentTypeEl ? currentTypeEl.value : 'kilos';
    const currentUnit = `${getYieldUnitSuffix(currentType)}/cant`;
    const targetInput = document.getElementById('yield-custom-target');
    const targetVal = targetInput ? parseNumericInput(targetInput.value) : 0;

    if (!productName || productName.trim() === '') {
        statPromedioEl.innerText = `${targetVal || 0} ${currentUnit} (Meta)`;
        return;
    }

    const searchKey = productName.toLowerCase().trim();
    const logsOfProduct = state.yieldLogs.filter(l => {
        const pName = (l.productName || '').toLowerCase().trim();
        const sameUnit = (l.yieldType || 'kilos') === currentType;
        return sameUnit && (pName === searchKey || pName.includes(searchKey) || searchKey.includes(pName));
    });

    if (logsOfProduct.length === 0) {
        statPromedioEl.innerText = `${targetVal || 0} ${currentUnit} (Meta)`;
    } else {
        let totalWeightSum = 0;
        let totalCantinasSum = 0;
        logsOfProduct.forEach(l => {
            const liters = Number(l.liters) || 0;
            const cant = liters > 0 ? (liters / 40) : (Number(l.cantinasExactas) || 0);
            totalWeightSum += (Number(l.totalWeight) || 0);
            totalCantinasSum += cant;
        });
        const promedioReal = totalCantinasSum > 0 ? (totalWeightSum / totalCantinasSum).toFixed(2) : '0.00';
        statPromedioEl.innerText = `${promedioReal} ${currentUnit} (Meta: ${targetVal || 0})`;
    }
}

function updateYieldLivePreview() {
    const liters = parseNumericInput(document.getElementById('yield-liters')?.value);
    const milkCost = parseNumericInput(document.getElementById('yield-milk-cost')?.value);
    const yieldType = document.getElementById('yield-type')?.value || 'kilos';
    const customTarget = parseNumericInput(document.getElementById('yield-custom-target')?.value);
    const totalWeight = parseNumericInput(document.getElementById('yield-weight-val')?.value);
    const salePricePerUnit = parseNumericInput(document.getElementById('yield-sale-price')?.value);

    const unitSuffix = getYieldUnitSuffix(yieldType);
    const exactCantinas = liters > 0 ? (liters / 40) : 0;
    const promedioActual = exactCantinas > 0 && totalWeight > 0 ? (totalWeight / exactCantinas) : 0;
    const costoPorUnidad = totalWeight > 0 && milkCost > 0 ? (milkCost / totalWeight) : 0;
    const totalVentaLote = totalWeight * salePricePerUnit;
    const gananciaNetaLote = totalVentaLote - milkCost;

    const cantinasBadge = document.getElementById('live-cantinas-badge');
    const promedioEl = document.getElementById('live-promedio-val');
    const metaStatusEl = document.getElementById('live-meta-status');
    const unitCostEl = document.getElementById('live-unit-cost');
    const totalSaleEl = document.getElementById('live-total-sale');
    const netProfitEl = document.getElementById('live-net-profit');

    if (cantinasBadge) {
        cantinasBadge.innerText = `${exactCantinas.toFixed(2)} cantinas (${liters} L)`;
    }

    if (promedioEl) {
        promedioEl.innerText = `${promedioActual.toFixed(2)} ${unitSuffix}/cant`;
        if (totalWeight <= 0 || liters <= 0) {
            promedioEl.className = 'font-mono font-black text-sm text-slate-300';
        } else if (customTarget > 0 && promedioActual >= customTarget) {
            promedioEl.className = 'font-mono font-black text-sm text-emerald-400';
        } else {
            promedioEl.className = 'font-mono font-black text-sm text-red-400';
        }
    }

    if (metaStatusEl) {
        if (liters <= 0 || totalWeight <= 0) {
            metaStatusEl.innerText = `Meta: ${customTarget} ${unitSuffix}/cant`;
            metaStatusEl.className = 'font-bold text-slate-300';
        } else if (customTarget > 0) {
            const diff = promedioActual - customTarget;
            if (diff >= 0) {
                metaStatusEl.innerText = `✅ Cumple (+${diff.toFixed(2)} ${unitSuffix}/cant sobre meta ${customTarget})`;
                metaStatusEl.className = 'font-bold text-emerald-400';
            } else {
                metaStatusEl.innerText = `⚠️ Bajo meta (${diff.toFixed(2)} ${unitSuffix}/cant vs meta ${customTarget})`;
                metaStatusEl.className = 'font-bold text-amber-400';
            }
        } else {
            metaStatusEl.innerText = 'Sin meta definida';
            metaStatusEl.className = 'font-bold text-slate-400';
        }
    }

    if (unitCostEl) {
        unitCostEl.innerText = `$${Math.round(costoPorUnidad).toLocaleString('es-CO')} / ${unitSuffix}`;
    }

    if (totalSaleEl) {
        totalSaleEl.innerText = `$${Math.round(totalVentaLote).toLocaleString('es-CO')}`;
    }

    if (netProfitEl) {
        const roundedProfit = Math.round(gananciaNetaLote);
        const sign = roundedProfit > 0 ? '+' : '';
        netProfitEl.innerText = `${sign}$${roundedProfit.toLocaleString('es-CO')}`;
        if (totalWeight <= 0 || salePricePerUnit <= 0) {
            netProfitEl.className = 'font-black text-slate-300';
        } else if (roundedProfit >= 0) {
            netProfitEl.className = 'font-black text-emerald-400';
        } else {
            netProfitEl.className = 'font-black text-red-400';
        }
    }
}

function onYieldDateChange() {
    const dateVal = toISODate(document.getElementById('yield-date').value);
    const litersInput = document.getElementById('yield-liters');
    const costInput = document.getElementById('yield-milk-cost');
    const detailsEl = document.getElementById('milk-pull-details');
    const submitBtn = document.getElementById('yield-submit-btn');

    if (!dateVal) {
        litersInput.value = '';
        costInput.value = '';
        detailsEl.innerText = 'Selecciona una fecha de producción...';
        currentDayMilkData = { totalLiters: 0, totalCost: 0, avgCostPerLiter: 0, remainingLiters: 0, hasDayLogs: false };
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.className = "w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-3 rounded-xl text-sm transition-all shadow-md";
        }
        updateYieldLivePreview();
        return;
    }

    const logsForDate = state.dailyMilkLogs.filter(l => toISODate(l.date) === dateVal);

    if (logsForDate.length === 0) {
        const fallbackAvgPrice = getGlobalProvidersAvgPrice();
        currentDayMilkData = {
            totalLiters: 0,
            totalCost: 0,
            avgCostPerLiter: fallbackAvgPrice,
            remainingLiters: Infinity,
            hasDayLogs: false
        };
        if (fallbackAvgPrice > 0) {
            detailsEl.innerHTML = `<span class="text-amber-800 font-bold">ℹ️ Sin acopio cargado en Módulo 4 el ${dateVal}. Usando tarifa promedio de proveedores ($${Math.round(fallbackAvgPrice).toLocaleString('es-CO')}/L).</span>`;
        } else {
            detailsEl.innerHTML = `<span class="text-amber-800 font-bold">ℹ️ Sin acopio en Módulo 4 el ${dateVal}. Puedes ingresar litros y costo de leche manualmente.</span>`;
        }
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.className = "w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-3 rounded-xl text-sm transition-all shadow-md";
        }
        onYieldLitersInput();
        return;
    }

    let totalLitersDay = 0;
    let totalCostDay = 0;
    logsForDate.forEach(l => {
        const liters = Number(l.liters) || 0;
        const unitPrice = getEffectiveMilkPricePerLiter(l);
        totalLitersDay += liters;
        totalCostDay += (liters * unitPrice);
    });

    const avgCostPerLiter = totalLitersDay > 0 ? totalCostDay / totalLitersDay : getGlobalProvidersAvgPrice();

    let usedLitersDay = 0;
    state.yieldLogs.forEach(y => {
        if (toISODate(y.date) === dateVal) {
            usedLitersDay += (Number(y.liters) || 0);
        }
    });

    const remainingLiters = Math.max(0, totalLitersDay - usedLitersDay);
    currentDayMilkData = {
        totalLiters: totalLitersDay,
        totalCost: totalCostDay,
        avgCostPerLiter,
        remainingLiters,
        hasDayLogs: true
    };

    if (remainingLiters <= 0) {
        litersInput.value = 0;
        costInput.value = 0;
        detailsEl.innerHTML = `<span class="text-red-600 font-bold">🔒 La leche del ${dateVal} ya fue utilizada al 100% (${totalLitersDay} L).</span>`;
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.className = "w-full bg-slate-300 text-slate-500 font-bold py-3 rounded-xl text-sm cursor-not-allowed";
        }
        updateYieldLivePreview();
        return;
    } else {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.className = "w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-3 rounded-xl text-sm transition-all shadow-md";
        }
    }

    litersInput.value = remainingLiters;
    onYieldLitersInput();

    const cantinasTotal = (totalLitersDay / 40).toFixed(2);
    const cantinasRem = (remainingLiters / 40).toFixed(2);

    detailsEl.innerHTML = `
        <p class="font-bold text-emerald-950">🥛 Día ${dateVal} — Total: <b>${totalLitersDay} L</b> (${cantinasTotal} cant) | Usado: <b>${usedLitersDay} L</b></p>
        <p class="font-bold text-amber-800 mt-0.5">✨ Disponible: <b>${remainingLiters} L</b> (~${cantinasRem} cantinas) @ $${Math.round(avgCostPerLiter).toLocaleString('es-CO')}/L</p>
    `;
}

function onYieldLitersInput() {
    const allocatedLiters = parseNumericInput(document.getElementById('yield-liters')?.value);
    const costInput = document.getElementById('yield-milk-cost');

    if (costInput && currentDayMilkData.avgCostPerLiter > 0) {
        const proportionalCost = Math.round(allocatedLiters * currentDayMilkData.avgCostPerLiter);
        costInput.value = proportionalCost;
    } else if (costInput && allocatedLiters <= 0) {
        costInput.value = 0;
    }

    updateYieldLivePreview();
}

function addYieldLog(e) {
    e.preventDefault();
    const date = toISODate(document.getElementById('yield-date').value);
    const productSelect = document.getElementById('yield-product-select');
    const selectedOption = productSelect ? productSelect.value : 'Bloque Pasteurizado';
    const productNameInput = document.getElementById('yield-product-name');
    const productName = productNameInput ? productNameInput.value.trim() : 'Queso';
    const liters = parseNumericInput(document.getElementById('yield-liters').value);
    const milkCost = parseNumericInput(document.getElementById('yield-milk-cost').value);
    const yieldType = document.getElementById('yield-type').value;
    const defaultTarget = yieldType === 'libras' ? 16.5 : (yieldType === 'unidades' ? 12 : 8.25);
    const customTarget = parseNumericInput(document.getElementById('yield-custom-target').value) || defaultTarget;
    const totalWeight = parseNumericInput(document.getElementById('yield-weight-val').value);
    const salePricePerUnit = parseNumericInput(document.getElementById('yield-sale-price').value);

    if (!date || !productName) {
        appAlert("Selecciona la fecha y escribe el nombre del producto.", { title: "Datos Incompletos", tone: "amber" });
        return;
    }
    if (liters <= 0) {
        appAlert("Ingresa una cantidad válida de litros utilizados.", { title: "Litros Inválidos", tone: "amber" });
        return;
    }
    if (milkCost <= 0) {
        appAlert("El costo de la leche debe ser mayor a $0.", { title: "Costo Inválido", tone: "amber" });
        return;
    }
    if (totalWeight <= 0) {
        appAlert("Ingresa el peso o cantidad total obtenida del lote.", { title: "Producción Requerida", tone: "amber" });
        return;
    }
    if (salePricePerUnit <= 0) {
        appAlert("Ingresa el precio de venta por unidad, kilo o libra.", { title: "Precio Requerido", tone: "amber" });
        return;
    }

    if (currentDayMilkData.hasDayLogs) {
        let totalLitersDay = 0;
        state.dailyMilkLogs.forEach(l => { if (toISODate(l.date) === date) totalLitersDay += (Number(l.liters) || 0); });
        let usedLitersDay = 0;
        state.yieldLogs.forEach(y => { if (toISODate(y.date) === date) usedLitersDay += (Number(y.liters) || 0); });
        const remainingLiters = totalLitersDay - usedLitersDay;

        if (liters > remainingLiters + 0.001) {
            appAlert(`Solo quedan ${remainingLiters} litros disponibles para el día ${date}.`, {
                title: "Litros Insuficientes",
                tone: "amber"
            });
            return;
        }
    }

    const exactCantinas = liters / 40;
    const cantinasExactas = parseFloat(exactCantinas.toFixed(2));
    const cantinasEnteras = Math.floor(liters / 40);
    const litrosSobrantes = parseFloat((liters % 40).toFixed(2));
    const promedioPorCantina = exactCantinas > 0 ? parseFloat((totalWeight / exactCantinas).toFixed(2)) : 0;
    const costoPorUnidad = totalWeight > 0 ? Math.round(milkCost / totalWeight) : 0;
    const totalVentaLote = Math.round(totalWeight * salePricePerUnit);
    const gananciaNetaLote = Math.round(totalVentaLote - milkCost);

    state.yieldLogs.unshift({
        id: Date.now(),
        date,
        productName,
        liters,
        cantinasText: `${cantinasEnteras} cant${litrosSobrantes > 0 ? ' + ' + litrosSobrantes + 'L' : ''} (${cantinasExactas} cant)`,
        cantinasExactas,
        milkCost: Math.round(milkCost),
        yieldType,
        customTarget,
        totalWeight,
        promedioPorCantina,
        costoPorUnidad,
        salePricePerUnit,
        totalVentaLote,
        gananciaNetaLote
    });

    saveData();
    showToast('Rendimiento registrado');

    const weightInput = document.getElementById('yield-weight-val');
    const priceInput = document.getElementById('yield-sale-price');
    if (weightInput) weightInput.value = '';
    if (priceInput) priceInput.value = '';
    if (productSelect) productSelect.value = selectedOption;
    if (productNameInput) productNameInput.value = productName;

    onYieldDateChange();
    updateYieldTopCardForSelectedProduct(productName);
    updateYieldLivePreview();
    renderYieldTable();
}

function renderYieldTable() {
    const tbody = document.getElementById('yield-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    let totalCantinasGeneral = 0;
    let sumaGanancias = 0;
    let count = state.yieldLogs.length;

    if (count === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center py-6 text-slate-400 font-medium">No hay registros de rendimiento.</td></tr>';
        document.getElementById('stat-yield-cantinas').innerText = '0 Cantinas';
        document.getElementById('stat-yield-profit').innerText = '$0';
        const productNameInput = document.getElementById('yield-product-name');
        updateYieldTopCardForSelectedProduct(productNameInput ? productNameInput.value : '');
        return;
    }

    state.yieldLogs.forEach(log => {
        const liters = Number(log.liters) || 0;
        const exactCantinas = liters > 0 ? (liters / 40) : (Number(log.cantinasExactas) || 0);
        const cantinasExactas = parseFloat(exactCantinas.toFixed(2));
        const cantinasText = log.cantinasText || `${cantinasExactas.toFixed(2)} cant`;
        const productName = log.productName || 'Queso / Lote';
        const yieldType = log.yieldType || 'kilos';
        const totalWeight = Number(log.totalWeight) || 0;
        const defaultTarget = yieldType === 'libras' ? 16.5 : (yieldType === 'unidades' ? 12 : 8.25);
        const customTarget = log.customTarget !== undefined ? Number(log.customTarget) : defaultTarget;
        const promedioPorCantina = exactCantinas > 0
            ? parseFloat((totalWeight / exactCantinas).toFixed(2))
            : (Number(log.promedioPorCantina) || 0);
        const milkCost = Number(log.milkCost) || 0;
        const costoPorUnidad = totalWeight > 0 ? Math.round(milkCost / totalWeight) : (Number(log.costoPorUnidad) || 0);
        const salePricePerUnit = Number(log.salePricePerUnit) || 0;
        const totalVentaLote = log.totalVentaLote !== undefined ? Number(log.totalVentaLote) : Math.round(totalWeight * salePricePerUnit);
        const gananciaNetaLote = log.gananciaNetaLote !== undefined ? Number(log.gananciaNetaLote) : Math.round(totalVentaLote - milkCost);
        const gananciaUnitaria = Math.round(salePricePerUnit - costoPorUnidad);

        totalCantinasGeneral += exactCantinas;
        sumaGanancias += gananciaNetaLote;

        const isGood = promedioPorCantina >= customTarget;
        const badgeColor = isGood ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700';
        const profitColor = gananciaNetaLote >= 0 ? 'text-emerald-700 font-black' : 'text-red-600 font-black';
        const unitGainColor = gananciaUnitaria >= 0 ? 'text-sky-700 font-extrabold' : 'text-red-600 font-extrabold';
        const unitGainSign = gananciaUnitaria > 0 ? '+' : '';
        const unitLabel = getYieldUnitSuffix(yieldType);

        tbody.innerHTML += `
            <tr class="border-b border-amber-50 hover:bg-amber-50/30">
                <td class="py-3 px-4">
                    <span class="font-bold text-slate-900">${esc(productName)}</span><br>
                    <span class="font-mono text-[11px] text-slate-500">${log.date}</span>
                </td>
                <td class="py-3 px-4 font-bold text-slate-800">${cantinasText} <span class="text-[11px] text-slate-400">(${liters} L)</span></td>
                <td class="py-3 px-4 font-mono font-bold text-slate-700">${totalWeight} ${unitLabel}</td>
                <td class="py-3 px-4">
                    <span class="px-2.5 py-1 rounded-full text-xs font-bold ${badgeColor}">${promedioPorCantina} ${unitLabel}/cant</span><br>
                    <span class="text-[10px] text-slate-500 font-mono mt-0.5 inline-block">Meta: ${customTarget}</span>
                </td>
                <td class="py-3 px-4 text-right font-mono text-xs">
                    <span class="text-slate-500">Costo Unit: $${costoPorUnidad.toLocaleString('es-CO')}</span><br>
                    <span class="text-emerald-800 font-bold">Venta Unit: $${salePricePerUnit.toLocaleString('es-CO')}</span><br>
                    <span class="${unitGainColor}">Ganancia Unit: ${unitGainSign}$${gananciaUnitaria.toLocaleString('es-CO')} / ${unitLabel}</span>
                </td>
                <td class="py-3 px-4 text-right font-mono ${profitColor}">
                    $${gananciaNetaLote.toLocaleString('es-CO')}<br>
                    <span class="text-[10px] font-normal text-slate-500">Venta: $${totalVentaLote.toLocaleString('es-CO')}</span>
                </td>
                <td class="py-3 px-4 text-right"><button onclick="deleteYieldLog(${log.id})" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1 rounded-lg">Eliminar</button></td>
            </tr>`;
    });

    const promedioGanancia = Math.round(sumaGanancias / count);
    document.getElementById('stat-yield-cantinas').innerText = `${totalCantinasGeneral.toFixed(2)} Cantinas`;
    document.getElementById('stat-yield-profit').innerText = `$${promedioGanancia.toLocaleString('es-CO')}`;

    const productNameInput = document.getElementById('yield-product-name');
    if (productNameInput) {
        updateYieldTopCardForSelectedProduct(productNameInput.value);
    }
}

async function deleteYieldLog(id) {
    const ok = await appConfirm("¿Eliminar este registro de rendimiento?\n\nSe volverán a liberar los litros utilizados para esa fecha.", {
        title: "Eliminar Registro de Rendimiento",
        tone: "red",
        confirmText: "Sí, Eliminar"
    });
    if (!ok) return;

    state.yieldLogs = state.yieldLogs.filter(y => y.id !== id);
    saveData();
    renderYieldTable();
    onYieldDateChange();
    updateYieldLivePreview();
}

function handleSaleTypeChange() {
    const saleType = document.getElementById('prod-sale-type').value;
    const groupBlocks = document.getElementById('group-blocks');
    const groupUnits = document.getElementById('group-units');
    const labelPrice = document.getElementById('label-price-unit');

    if (saleType === 'kilos') {
        if (groupBlocks) groupBlocks.classList.remove('hidden');
        if (groupUnits) groupUnits.classList.add('hidden');
        if (labelPrice) labelPrice.innerText = 'Precio Base por Kilo ($)';
    } else {
        if (groupBlocks) groupBlocks.classList.add('hidden');
        if (groupUnits) groupUnits.classList.remove('hidden');
        if (labelPrice) labelPrice.innerText = 'Precio Base por Unidad ($)';
    }
}

function addDailyProduction(e) {
    e.preventDefault();
    const productName = document.getElementById('prod-name-entry').value.trim();
    const saleType = document.getElementById('prod-sale-type').value;
    const price = parseFloat(document.getElementById('prod-price-entry').value) || 0;
    const date = document.getElementById('prod-date-entry').value;

    if (!productName || price <= 0 || !date) {
        appAlert("Completa la fecha, el nombre del producto y un precio base mayor a $0.", {
            title: "Datos Incompletos",
            tone: "amber"
        });
        return;
    }

    let product = state.products.find(p => p.name.toLowerCase() === productName.toLowerCase());

    if (saleType === 'kilos') {
        const blocks = parseFloat(document.getElementById('prod-blocks-entry').value) || 0;
        const kilos = parseFloat(document.getElementById('prod-kilos-entry').value) || 0;
        if (kilos <= 0 && !(product && blocks > 0)) {
            appAlert("Ingresa el peso total en kilos (mayor a 0).", { title: "Kilos Requeridos", tone: "amber" });
            return;
        }

        if (product) {
            product.blocks = (product.blocks || 0) + blocks;
            product.kilos = (product.kilos || 0) + kilos;
            product.pricePerKg = price;
        } else {
            product = { id: Date.now(), name: productName, saleType: 'kilos', blocks, kilos, pricePerKg: price, stockUnits: 0, pricePerUnit: 0 };
            state.products.push(product);
        }
        state.productionLogs.unshift({ id: Date.now(), productName, detail: `+${blocks} blq / +${kilos} kg`, date });
    } else {
        const stockUnits = parseFloat(document.getElementById('prod-units-entry').value) || 0;
        if (stockUnits <= 0) {
            appAlert("Ingresa la cantidad de unidades (mayor a 0).", { title: "Unidades Requeridas", tone: "amber" });
            return;
        }

        if (product) {
            product.stockUnits = (product.stockUnits || 0) + stockUnits;
            product.pricePerUnit = price;
        } else {
            product = { id: Date.now(), name: productName, saleType: 'unidad', blocks: 0, kilos: 0, pricePerKg: 0, stockUnits, pricePerUnit: price };
            state.products.push(product);
        }
        state.productionLogs.unshift({ id: Date.now(), productName, detail: `+${stockUnits} unidades`, date });
    }

    saveData();
    showToast('Producción registrada');
    document.getElementById('production-form').reset();
    document.getElementById('prod-date-entry').value = getLocalDateString();
    handleSaleTypeChange();
    const pf = document.getElementById('prod-filter-date');
    if (pf) pf.value = '';
    renderInventoryTable();
    renderProductsPOS();
    renderProductionHistory();
}

function renderInventoryTable() {
    const tbody = document.getElementById('inventory-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (state.products.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center py-6 text-slate-400 font-medium">No hay productos.</td></tr>';
        return;
    }

    state.products.forEach(p => {
        let stockText = p.saleType === 'kilos' ? `${p.blocks || 0} blq (${p.kilos} kg)` : `${p.stockUnits} unidades`;
        let priceText = p.saleType === 'kilos' ? `$${p.pricePerKg.toLocaleString('es-CO')} / kg` : `$${p.pricePerUnit.toLocaleString('es-CO')} / und`;

        tbody.innerHTML += `
            <tr class="border-b border-emerald-50">
                <td class="py-3 px-4 font-bold text-slate-800">${esc(p.name)}</td>
                <td class="py-3 px-4 font-mono text-emerald-700 font-bold">${priceText}</td>
                <td class="py-3 px-4 font-mono font-bold text-slate-700">${stockText}</td>
                <td class="py-3 px-4 text-right">
                    <button onclick="deleteProduct(${p.id})" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1 rounded-lg mr-1">Eliminar</button>
                    <button onclick="editProductPrice(${p.id})" class="text-xs bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold px-2.5 py-1 rounded-lg">Precio</button>
                </td>
            </tr>`;
    });
}

async function deleteProduct(id) {
    const p = state.products.find(item => item.id === id);
    const ok = await appConfirm(`¿Eliminar el producto "${p ? p.name : ''}" del inventario?\n\nLas ventas anteriores de este producto se conservan en el historial.`, {
        title: "Eliminar Producto",
        tone: "red",
        confirmText: "Sí, Eliminar"
    });
    if (!ok) return;

    state.products = state.products.filter(item => item.id !== id);
    saveData();
    renderInventoryTable();
    renderProductsPOS();
}

async function editProductPrice(id) {
    const p = state.products.find(item => item.id === id);
    if (!p) return;
    const cur = p.saleType === 'kilos' ? p.pricePerKg : p.pricePerUnit;
    const unitLabel = p.saleType === 'kilos' ? 'por Kilo' : 'por Unidad';

    const np = await appPrompt(`Actualiza el precio base general ${unitLabel} de este producto:`, {
        title: `Precio Base: ${p.name}`,
        tone: "amber",
        badgeText: "ACTUALIZAR PRECIO BASE",
        label: `Nuevo precio base ${unitLabel} ($)`,
        defaultValue: String(cur),
        inputType: "number",
        confirmText: "Guardar Precio",
        validate: (val) => (parseNumericInput(val) > 0 ? '' : 'Ingresa un precio válido mayor a $0.')
    });
    if (np === null) return;

    const newPrice = parseNumericInput(np);
    if (p.saleType === 'kilos') p.pricePerKg = newPrice;
    else p.pricePerUnit = newPrice;
    saveData();
    renderInventoryTable();
    renderProductsPOS();
}

function clearProductionFilter() {
    const f = document.getElementById('prod-filter-date');
    if (f) f.value = '';
    renderProductionHistory();
}

function renderProductionHistory() {
    const container = document.getElementById('production-history-list');
    if (!container) return;

    const filterEl = document.getElementById('prod-filter-date');
    const onlyDay = filterEl && filterEl.value ? filterEl.value : '';
    const longDate = iso => new Date(iso + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const label = document.getElementById('prod-range-label');

    // Todas las entradas guardadas (sin límite), del día más reciente al más antiguo
    const all = toArr(state.productionLogs).filter(l => l && typeof l === 'object');
    const list = all.filter(l => !onlyDay || toISODate(l.date) === onlyDay);

    if (label) {
        label.innerText = onlyDay
            ? 'Mostrando solo: ' + longDate(onlyDay)
            : `Mostrando todos los días (${all.length} ${all.length === 1 ? 'entrada guardada' : 'entradas guardadas'})`;
    }

    if (list.length === 0) {
        container.innerHTML = `<p class="text-center py-6 text-slate-400 font-medium text-sm">${onlyDay ? 'No se registró producción ese día.' : 'Aún no hay entradas de producción.'}</p>`;
        return;
    }

    const groups = {};
    list.forEach(l => { const d = toISODate(l.date) || String(l.date || 'Sin fecha'); (groups[d] = groups[d] || []).push(l); });
    const days = Object.keys(groups).sort().reverse();

    container.innerHTML = days.map(day => {
        const items = groups[day].slice().sort((a, b) => (b.id || 0) - (a.id || 0));
        const long = /^\d{4}-\d{2}-\d{2}$/.test(day) ? longDate(day) : day;
        const rows = items.map(log => `<div class="flex justify-between items-center bg-emerald-50/60 p-2.5 rounded-xl text-xs border border-emerald-100"><div><p class="font-bold text-emerald-950">${esc(log.productName)}</p><p class="text-[10px] text-slate-500">${esc(log.date)}</p></div><span class="font-mono font-bold text-emerald-700 bg-white px-2 py-1 rounded-lg">${esc(log.detail)}</span></div>`).join('');
        return `<div class="space-y-2"><p class="text-[11px] font-black text-emerald-900 uppercase pt-1">${esc(long)} <span class="font-semibold text-slate-500 normal-case">· ${items.length} ${items.length === 1 ? 'entrada' : 'entradas'}</span></p>${rows}</div>`;
    }).join('');
}

// ----- Alertas de stock -----
function stockInfo(p) {
    const isK = p.saleType === 'kilos';
    const qty = Number(isK ? p.kilos : p.stockUnits) || 0;
    const blocks = Number(p.blocks) || 0;
    const low = isK ? (qty <= LOW_STOCK.kilos || (blocks > 0 && blocks <= LOW_STOCK.blocks)) : qty <= LOW_STOCK.units;
    return {
        level: (qty <= 0 || (isK && blocks <= 0)) ? 'out' : (low ? 'low' : 'ok'),
        text: isK ? `${qty} kg · ${blocks} blq` : `${qty} und`
    };
}

function stockAlertLine(p) {
    const info = stockInfo(p);
    return info.level === 'out' ? `⛔ ${p.name}: ${p.saleType === 'kilos' && p.kilos > 0 ? 'SIN BLOQUES' : 'AGOTADO'}` : `⚠️ ${p.name}: queda poco (${info.text})`;
}

// Bloques que quedan descontando lo que ya está en el carrito
function blocksLeft(p) {
    const inCart = state.cart.filter(i => i.id === p.id).reduce((acc, i) => acc + (i.blocksEquivalent || 0), 0);
    return parseFloat(((Number(p.blocks) || 0) - inCart).toFixed(2));
}

function renderStockAlert() {
    const box = document.getElementById('pos-stock-alert');
    if (!box) return;
    const items = state.products.filter(p => stockInfo(p).level !== 'ok')
        .sort((a, b) => (stockInfo(a).level === 'out' ? 0 : 1) - (stockInfo(b).level === 'out' ? 0 : 1));
    box.classList.toggle('hidden', items.length === 0);
    box.innerHTML = items.map(p => `<p class="${stockInfo(p).level === 'out' ? 'text-red-700' : 'text-amber-800'}">${esc(stockAlertLine(p))}</p>`).join('');
}

function renderProductsPOS() {
    renderStockAlert();
    const grid = document.getElementById('product-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (state.products.length === 0) {
        grid.innerHTML = '<p class="text-slate-400 text-sm col-span-full text-center py-6">No hay stock disponible.</p>';
        return;
    }

    renderClientDebtBanner();
    const client = getSelectedClient();
    const q = normText(document.getElementById('pos-search')?.value || '');
    const list = state.products.filter(p => {
        if (posFilter === 'kilos' && p.saleType !== 'kilos') return false;
        if (posFilter === 'unidad' && p.saleType === 'kilos') return false;
        return !q || normText(p.name).includes(q);
    });
    if (list.length === 0) {
        grid.innerHTML = '<p class="text-slate-500 text-sm col-span-full text-center py-6">Ningún producto coincide con la búsqueda.</p>';
        return;
    }
    let html = '';
    list.forEach(p => {
        const level = stockInfo(p).level;
        const isAvailable = level !== 'out';
        const badgeColor = level === 'out' ? 'bg-red-100 text-red-700' : (level === 'low' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800');
        const stockBadge = p.saleType === 'kilos' ? `Stock: ${p.blocks || 0} blq (${p.kilos} kg)` : `Stock: ${p.stockUnits} und`;
        const unitSuffix = p.saleType === 'kilos' ? 'kg' : 'und';
        const basePrice = getBasePrice(p);
        const clientPrice = client ? getClientPrice(client, p) : basePrice;
        const hasSpecial = client && clientPrice !== basePrice;
        const priceHtml = hasSpecial
            ? `<p class="text-base font-black text-emerald-700 mt-1">$${clientPrice.toLocaleString('es-CO')} / ${unitSuffix}</p>
               <p class="text-[11px] text-slate-500">Precio de ${esc(client.name)} · Base: $${basePrice.toLocaleString('es-CO')}</p>`
            : `<p class="text-base font-black text-emerald-700 mt-1">$${basePrice.toLocaleString('es-CO')} / ${unitSuffix}</p>
               <p class="text-[11px] text-slate-500">Precio base</p>`;

        html += `
            <div class="bg-white border border-emerald-100 rounded-xl p-4 flex flex-col justify-between shadow-sm">
                <div>
                    <span class="text-[10px] font-bold ${badgeColor} px-2 py-0.5 rounded-full uppercase">${stockBadge}</span>
                    ${level === 'low' ? '<p class="text-[11px] font-black text-amber-700 mt-1">⚠️ ¡Queda poco!</p>' : ''}
                    ${level === 'out' ? '<p class="text-[11px] font-black text-red-700 mt-1">⛔ Agotado</p>' : ''}
                    <h4 class="font-bold text-slate-800 mt-2 text-sm">${esc(p.name)}</h4>
                    ${priceHtml}
                </div>
                <button onclick="promptSellProduct(${p.id})" class="mt-3 w-full ${isAvailable ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'bg-slate-200 text-slate-400 cursor-not-allowed'} font-bold py-2 rounded-lg text-xs">
                    ${isAvailable ? 'Vender' : 'Sin Stock'}
                </button>
                <button onclick="promptReturnProduct(${p.id})" class="btn-return mt-1.5 w-full ${isAvailable ? '' : 'opacity-50 cursor-not-allowed'} font-bold py-2 rounded-lg text-xs">↩ Devolución</button>
            </div>`;
    });
    grid.innerHTML = html;
    if (window.lucide) lucide.createIcons();
}

function getSelectedClient() {
    const select = document.getElementById('client-select');
    if (!select || !select.value) return null;
    return state.clients.find(c => String(c.id) === String(select.value)) || null;
}

function getBasePrice(product) {
    return product.saleType === 'kilos' ? (product.pricePerKg || 0) : (product.pricePerUnit || 0);
}

function getClientPrice(client, product) {
    const special = client && client.prices ? Number(client.prices['p_' + product.id]) : 0;
    return special > 0 ? special : getBasePrice(product);
}

function cartLineAmount(i) {
    const base = i.saleType === 'kilos' ? (i.price * i.kilos) : (i.price * i.units);
    return i.isReturn ? -base : base;
}

function getCartTotals() {
    let subtotalVentas = 0;
    let totalDevoluciones = 0;
    state.cart.forEach(i => {
        const raw = i.saleType === 'kilos' ? (i.price * i.kilos) : (i.price * i.units);
        if (i.isReturn) totalDevoluciones += raw;
        else subtotalVentas += raw;
    });
    const totalNeto = subtotalVentas - totalDevoluciones;
    return {
        subtotalVentas: Math.round(subtotalVentas),
        totalDevoluciones: Math.round(totalDevoluciones),
        totalNeto: Math.round(totalNeto)
    };
}

function describeItem(i) {
    const qtyDesc = i.saleType === 'kilos'
        ? `${i.kilos}kg${i.blocksEquivalent ? ` (${i.blocksEquivalent} blq)` : ''} ${i.name}`
        : `${i.units} und ${i.name}`;
    return (i.isReturn ? '↩ Devolución ' : '') + qtyDesc;
}

function signedMoney(n) {
    return `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('es-CO')}`;
}

function renderClientDebtBanner() {
    const box = document.getElementById('client-debt-banner');
    if (!box) return;
    const client = getSelectedClient();
    const saldo = client ? state.clientDebts
        .filter(d => String(d.clientId) === String(client.id))
        .reduce((acc, d) => acc + Math.max(0, d.totalAmount - d.paidAmount), 0) : 0;
    if (!client || saldo <= 0) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    box.innerHTML = `<span class="text-xs font-bold text-amber-900">⚠️ ${esc(client.name)} debe $${saldo.toLocaleString('es-CO')}</span>
        <button type="button" onclick="sendWhatsAppReminder(${client.id})" class="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg whitespace-nowrap">Cobrar por WhatsApp</button>`;
    box.classList.remove('hidden');
}

function onClientSelectChange() {
    posPay = {};
    const client = getSelectedClient();
    state.cart.forEach(item => {
        if (item.isReturn) return;
        const product = state.products.find(p => p.id === item.id);
        if (product) item.price = getClientPrice(client, product);
    });
    renderProductsPOS();
    renderCart();
}

async function promptSellProduct(productId) {
    const product = state.products.find(p => p.id === productId);
    if (!product) return;

    const isKilos = product.saleType === 'kilos';
    const inCart = state.cart.filter(i => i.id === product.id)
        .reduce((acc, i) => acc + (isKilos ? i.kilos : i.units), 0);
    const available = parseFloat(((Number(isKilos ? product.kilos : product.stockUnits) || 0) - inCart).toFixed(2));

    if (isKilos && available > 0 && blocksLeft(product) <= 0) {
        await appAlert(`No quedan bloques de "${product.name}" para vender. Regístralos en Inventario.`, { title: "Sin Bloques", tone: "red" });
        return;
    }

    if (available <= 0) {
        await appAlert(inCart > 0
            ? `Ya agregaste al carrito todo lo que queda de "${product.name}".`
            : `No hay "${product.name}" para vender. Registra producción en Inventario.`, {
            title: "Producto Agotado",
            tone: "red"
        });
        return;
    }

    const client = getSelectedClient();
    if (!client) {
        await appAlert("Primero selecciona el comprador en el paso 1: cada comprador tiene su propia tarifa.", {
            title: "Selecciona un Comprador",
            tone: "amber"
        });
        return;
    }

    const result = await openPosItemModal(product, client, false);
    if (!result) return;

    const { qty, blocks, price, saveClientPrice } = result;
    const basePrice = getBasePrice(product);

    if (saveClientPrice) {
        client.prices = client.prices || {};
        if (price === basePrice) delete client.prices['p_' + product.id];
        else client.prices['p_' + product.id] = price;
        saveData();
        renderProductsPOS();
    }

    state.cart.push({
        id: product.id, name: product.name, saleType: product.saleType, price, basePrice,
        kilos: isKilos ? qty : 0, blocksEquivalent: blocks, units: isKilos ? 0 : qty
    });
    renderCart();
}

function renderCart() {
    window.VisualFx?.cart(state.cart.length);
    const cartContainer = document.getElementById('cart-items');
    if (!cartContainer) return;

    const breakdownBox = document.getElementById('cart-breakdown');
    const totalLabelEl = document.getElementById('cart-total-label');

    if (state.cart.length === 0) {
        cartContainer.innerHTML = '<p class="text-emerald-400/60 text-center text-sm py-6">No has agregado productos.</p>';
        if (breakdownBox) { breakdownBox.classList.add('hidden'); breakdownBox.innerHTML = ''; }
        if (totalLabelEl) totalLabelEl.innerText = 'Total Venta:';
        document.getElementById('cart-total').innerText = '$0';
        renderPrevInvoices();
        calculateChange();
        updateCartBar();
        return;
    }

    cartContainer.innerHTML = '';
    state.cart.forEach((item, index) => {
        let itemTotal = cartLineAmount(item);
        let desc = item.saleType === 'kilos' ? `${item.kilos}kg (${item.blocksEquivalent || 0} blq)` : `${item.units} und`;

        cartContainer.innerHTML += `
            <div class="flex items-center justify-between ${item.isReturn ? 'bg-amber-900/40 border-amber-600' : 'bg-emerald-900/60 border-emerald-800'} p-2.5 rounded-xl text-xs border text-white gap-2">
                <div class="flex-1">
                    <p class="font-bold">${item.isReturn ? '↩ Devolución: ' : ''}${esc(item.name)}</p>
                    <p class="${item.isReturn ? 'text-amber-300' : 'text-emerald-300'}">${desc} — <span class="font-mono font-bold">${signedMoney(itemTotal)}</span></p>
                    ${item.isReturn ? '<p class="text-[10px] text-amber-200/90 mt-0.5">Descuenta de factura, sale del stock y va a Gastos</p>' : ''}
                </div>
                <button onclick="removeFromCart(${index})" class="text-red-400 hover:text-red-300 bg-emerald-950/80 p-1.5 rounded-lg transition-colors" title="Eliminar producto" aria-label="Quitar ${esc(item.name)} del resumen">
                    <i data-lucide="trash-2" class="w-4 h-4"></i>
                </button>
            </div>`;
    });

    const { subtotalVentas, totalDevoluciones, totalNeto } = getCartTotals();

    if (breakdownBox) {
        if (totalDevoluciones > 0) {
            breakdownBox.innerHTML = `
                <div class="flex justify-between text-xs text-emerald-200">
                    <span>Subtotal productos vendidos:</span>
                    <span class="font-mono font-bold">$${subtotalVentas.toLocaleString('es-CO')}</span>
                </div>
                <div class="flex justify-between text-xs text-amber-300 font-bold">
                    <span>(-) Devolución (pérdida / stock):</span>
                    <span class="font-mono">-$${totalDevoluciones.toLocaleString('es-CO')}</span>
                </div>`;
            breakdownBox.classList.remove('hidden');
            if (totalLabelEl) totalLabelEl.innerText = 'Total Neto a Cobrar:';
        } else {
            breakdownBox.classList.add('hidden');
            breakdownBox.innerHTML = '';
            if (totalLabelEl) totalLabelEl.innerText = 'Total Venta:';
        }
    }

    document.getElementById('cart-total').innerText = signedMoney(totalNeto);
    renderPrevInvoices();
    calculateChange();
    updateCartBar();
    if (window.lucide) lucide.createIcons();
}

function removeFromCart(index) {
    state.cart.splice(index, 1);
    renderCart();
}

function renderPayPrevLines(total, paySum, received) {
    const box = document.getElementById('cart-pay-prev');
    if (!box) return;
    if (paySum <= 0) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    const m = n => `$${Math.round(n).toLocaleString('es-CO')}`;
    box.classList.remove('hidden');
    box.innerHTML = `
        <div class="flex justify-between text-xs text-amber-300 font-bold"><span>(+) Pago de facturas anteriores:</span><span class="font-mono">${m(paySum)}</span></div>
        <div class="flex justify-between items-center border-t border-emerald-800 pt-1.5">
            <span class="text-emerald-200 font-black text-sm">TOTAL A COBRAR HOY:</span>
            <span class="font-mono font-black text-xl text-white">${m(total + paySum)}</span>
        </div>
        ${received > 0 && received < paySum ? '<p class="text-[11px] text-amber-300 font-semibold">Lo recibido no alcanza para todo lo marcado: se reparte en orden y la venta de hoy queda toda fiada.</p>' : ''}`;
}

function calculateChange() {
    const total = getCartTotals().totalNeto;
    const plan = getPosPayPlan();
    const paySum = plan.reduce((acc, p) => acc + p.amount, 0);
    const received = parseFloat(document.getElementById('received-amount').value) || 0;
    renderPayPrevLines(total, paySum, received);

    const due = total + paySum;
    const diff = received - due;

    const changeEl = document.getElementById('change-amount');
    const labelChangeText = document.getElementById('label-change-text');
    if (!changeEl || !labelChangeText) return;

    // Lo que aún se puede abonar solo con el excedente (facturas pendientes menos lo marcado)
    const client = getSelectedClient();
    const planMap = new Map(plan.map(p => [p.debt.id, p.amount]));
    const pending = client
        ? state.clientDebts.filter(d => String(d.clientId) === String(client.id) && d.status === 'pendiente')
            .reduce((acc, d) => acc + Math.max(0, d.totalAmount - d.paidAmount - (planMap.get(d.id) || 0)), 0)
        : 0;

    if (diff > 0 && pending > 0) {
        const abono = Math.min(diff, pending);
        labelChangeText.innerText = `Abona a deuda $${abono.toLocaleString('es-CO')} · Cambio:`;
        changeEl.innerText = `$${(diff - abono).toLocaleString('es-CO')}`;
        changeEl.className = "text-lg font-mono font-bold text-emerald-400";
    } else if (diff >= 0) {
        labelChangeText.innerText = "Cambio / Vueltas:";
        changeEl.innerText = `$${diff.toLocaleString('es-CO')}`;
        changeEl.className = "text-lg font-mono font-bold text-emerald-400";
    } else {
        const fiado = Math.max(0, total - Math.max(0, received - paySum));
        labelChangeText.innerText = "Queda Fiado (Deuda):";
        changeEl.innerText = `$${fiado.toLocaleString('es-CO')}`;
        changeEl.className = "text-lg font-mono font-bold text-amber-400";
    }
}

function processSaleAndPrint() {
    const clientId = document.getElementById('client-select').value;
    if (!clientId) {
        appAlert("Selecciona un comprador en la sección '1. Seleccionar Comprador' antes de registrar la venta.", {
            title: "Comprador Requerido",
            tone: "amber"
        });
        return;
    }
    if (state.cart.length === 0) {
        appAlert("El resumen de venta está vacío. Agrega al menos un producto antes de cobrar.", {
            title: "Venta Vacía",
            tone: "amber"
        });
        return;
    }

    const client = state.clients.find(c => c.id == clientId);
    const paymentMethod = document.getElementById('payment-method').value;
    const { subtotalVentas, totalDevoluciones, totalNeto: totalVenta } = getCartTotals();

    if (totalVenta < 0) {
        appAlert("Las devoluciones ($" + Math.abs(totalVenta).toLocaleString('es-CO') + " de más) superan el valor de la venta. Agrega el producto que se entrega o quita una devolución.", {
            title: "Devolución Mayor a la Venta",
            tone: "amber"
        });
        return;
    }
    const dineroRecibido = parseFloat(document.getElementById('received-amount').value) || 0;

    // Validar stock total requerido (productos vendidos + bloques/kilos/unidades de devolución que salen de bodega)
    const needed = {};
    state.cart.forEach(i => {
        needed[i.id] = needed[i.id] || { kilos: 0, units: 0, blocks: 0 };
        needed[i.id].blocks += i.blocksEquivalent || 0;
        needed[i.id].kilos += i.kilos || 0;
        needed[i.id].units += i.units || 0;
    });
    for (const id of Object.keys(needed)) {
        const p = state.products.find(x => String(x.id) === id);
        if (!p) continue;
        if (p.saleType === 'kilos' && ((p.blocks || 0) <= 0 || needed[id].blocks > p.blocks + 1e-9)) {
            appAlert(`No hay bloques suficientes de "${p.name}": quedan ${p.blocks || 0}. Quita o reduce cantidades.`, { title: "Sin Bloques", tone: "red" });
            return;
        }
        const short = p.saleType === 'kilos' ? needed[id].kilos > p.kilos + 1e-9 : needed[id].units > p.stockUnits;
        if (short) {
            appAlert(`No hay stock suficiente de "${p.name}" en bodega para cubrir la venta y la devolución. Quita o reduce cantidades.`, {
                title: "Stock Insuficiente",
                tone: "red"
            });
            return;
        }
    }

    // Descontar del inventario tanto lo vendido como lo entregado/perdido en devolución
    state.cart.forEach(item => {
        const product = state.products.find(p => p.id === item.id);
        if (product) {
            if (product.saleType === 'kilos') {
                product.kilos = Math.max(0, parseFloat((product.kilos - (item.kilos || 0)).toFixed(2)));
                product.blocks = Math.max(0, parseFloat(((product.blocks || 0) - (item.blocksEquivalent || 0)).toFixed(2)));
            } else {
                product.stockUnits = Math.max(0, product.stockUnits - (item.units || 0));
            }
        }
    });

    pendingStockAlert = state.products
        .filter(p => needed[p.id] && stockInfo(p).level !== 'ok')
        .map(stockAlertLine).join('\n');

    const hoyISO = getLocalDateString();
    const txId = Date.now();
    const settle = settleMoney({
        client, totalVenta, dineroRecibido,
        payDebts: getPosPayPlan().map(p => ({ debtId: p.debt.id, amount: p.amount }))
    });
    const { abonosAplicados, abonoADeudas, montoFiado, dineroVenta: dineroEntraCaja, cambioReal } = settle;

    if (montoFiado > 0) {
        const itemsSummary = state.cart.map(describeItem).join(', ');
        const returnNote = totalDevoluciones > 0
            ? ` (Venta $${subtotalVentas.toLocaleString('es-CO')} − Devolución $${totalDevoluciones.toLocaleString('es-CO')})`
            : '';

        state.clientDebts.push({
            id: txId,
            txId,
            clientId: client.id,
            clientName: client.name,
            date: hoyISO,
            concept: `Venta Directa: ${itemsSummary}${returnNote}`,
            items: state.cart.map(i => ({ ...i })),
            subtotalVentas,
            totalDevoluciones,
            totalVentaOriginal: totalVenta,
            abonoInicial: dineroEntraCaja,
            totalAmount: montoFiado,
            paidAmount: 0,
            status: 'pendiente'
        });
    }

    const fechaVenta = new Date().toLocaleString('es-CO');
    state.salesHistory.unshift({
        ...sellerTag(),
        id: txId,
        txId,
        date: fechaVenta,
        rawDate: hoyISO,
        clientName: client.name,
        paymentMethod,
        items: [...state.cart],
        subtotalVentas,
        totalDevoluciones,
        total: dineroEntraCaja,
        totalVentaOriginal: totalVenta,
        received: dineroRecibido,
        fiado: montoFiado,
        abonoADeudas,
        cambioReal,
        payDebts: settle.explicit,
        returnStockDeducted: totalDevoluciones > 0,
        debtId: montoFiado > 0 ? txId : null
    });

    abonosAplicados.forEach((a, idx) => {
        state.salesHistory.unshift(makeAbonoEntry(a, {
            seller: sellerTag(), id: txId + idx + 1, txId, date: fechaVenta, rawDate: hoyISO,
            clientName: client.name, paymentMethod
        }));
    });

    // Registrar cada devolución tanto en returnsLog como en Gastos (como pérdida ya descontada en factura)
    state.cart.filter(i => i.isReturn).forEach((i, n) => {
        const qty = i.saleType === 'kilos' ? i.kilos : i.units;
        const returnId = txId + 1000 + n;
        const expenseId = txId + 2000 + n;
        const totalReturn = Math.round(i.price * qty);
        const qtyLabel = i.saleType === 'kilos'
            ? `${i.kilos} kg${i.blocksEquivalent ? ` (${i.blocksEquivalent} blq)` : ''}`
            : `${i.units} und`;

        state.returnsLog.unshift({
            ...sellerTag(),
            id: returnId,
            txId,
            date: hoyISO,
            clientId: client.id,
            clientName: client.name,
            productId: i.id,
            productName: i.name,
            saleType: i.saleType,
            qty,
            blocks: i.blocksEquivalent || 0,
            price: i.price,
            total: totalReturn,
            restock: false,
            stockDeducted: true,
            mode: 'cruce',
            method: null,
            applications: []
        });

        state.expenses.unshift({
            id: expenseId,
            txId,
            returnId,
            date: hoyISO,
            name: `↩ Devolución (Pérdida): ${client.name} — ${qtyLabel} ${i.name}`,
            amount: totalReturn,
            deductedInInvoice: true
        });
    });

    saveData();

    const fechaActual = new Date().toLocaleString('es-CO');
    lastReceiptData = {
        company: state.companyName.toUpperCase(),
        date: fechaActual,
        client: client.name,
        paymentMethod,
        items: state.cart.map(receiptItem),
        subtotalVentas,
        totalDevoluciones,
        totalVenta,
        dineroRecibido,
        montoFiado,
        abonoADeudas,
        cambioReal,
        abonos: abonosAplicados.map(receiptAbonoLine),
        saldoTotal: clientPendingTotal(client)
    };

    state.cart = [];
    posPay = {};
    document.getElementById('received-amount').value = '';

    // Cada pantalla se actualiza por separado: si una falla, las demás siguen
    [renderCart, () => renderReceiptModal(lastReceiptData), renderProductsPOS, renderInventoryTable,
        renderSalesHistory, renderExpensesTable, renderReturnsList, renderMonthlyBalance, renderClientAccountsTable
    ].forEach(fn => { try { fn(); } catch (err) { console.error('Error al actualizar tras la venta:', err); } });
    window.VisualFx?.check('Venta registrada');
}

function renderSalesHistory() {
    const tbody = document.getElementById('sales-history-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';

    const todayStr = getLocalDateString();
    const dateInput = document.getElementById('hist-date');
    const allBox = document.getElementById('hist-all');
    if (dateInput && !dateInput.value) dateInput.value = todayStr;
    const showAll = !!(allBox && allBox.checked);
    const selectedDate = (dateInput && dateInput.value) || todayStr;
    const matchesDay = (raw) => showAll || toISODate(raw) === selectedDate;

    const rangeLabel = document.getElementById('hist-range-label');
    if (rangeLabel) {
        const [y, m, d] = selectedDate.split('-').map(Number);
        rangeLabel.innerText = showAll ? 'Mostrando: todos los días'
            : 'Mostrando: ' + new Date(y, m - 1, d).toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    }

    let totalIngresado = 0, totalNequi = 0, totalEfectivo = 0, totalGastos = 0;
    const visible = state.salesHistory.filter(sale => matchesDay(sale.rawDate || sale.date));
    visible.forEach(sale => {
        totalIngresado += sale.total;
        if (sale.paymentMethod === 'Nequi') totalNequi += sale.total;
        else if (sale.paymentMethod === 'Efectivo') totalEfectivo += sale.total;
    });
    let gastosNequi = 0;
    state.expenses.forEach(exp => {
        if (!matchesDay(exp.date)) return;
        // Las devoluciones descontadas en factura ya redujeron sale.total; no se vuelven a restar del efectivo
        if (exp.deductedInInvoice) return;
        totalGastos += exp.amount;
        if (exp.method === 'Nequi') gastosNequi += exp.amount;
    });

    if (visible.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center py-6 text-slate-400 font-medium">No hay ingresos en este día.</td></tr>';
    } else {
        visible.forEach(sale => {
            const returnExplain = (sale.totalDevoluciones && sale.totalDevoluciones > 0)
                ? `<br><span class="text-[11px] font-bold text-amber-800">Venta $${(sale.subtotalVentas || (sale.totalVentaOriginal + sale.totalDevoluciones)).toLocaleString('es-CO')} − Devolución $${sale.totalDevoluciones.toLocaleString('es-CO')} = $${(sale.totalVentaOriginal ?? sale.total).toLocaleString('es-CO')}</span>`
                : '';
            const itemsDesc = sale.isAbono
                ? `<span class="font-bold text-amber-800">${esc(sale.items[0].name)}</span>`
                : sale.items.map(i => (i.isReturn ? '↩ Devolución ' : '') + (i.saleType === 'kilos' ? `${i.kilos}kg${i.blocksEquivalent ? ` (${i.blocksEquivalent} blq)` : ''} de ${esc(i.name)}` : `${i.units} und de ${esc(i.name)}`)).join(' | ') + returnExplain;
            const fiadoBadge = sale.fiado > 0
                ? `<br><span class="text-[10px] font-sans font-bold text-amber-700">Fiado $${sale.fiado.toLocaleString('es-CO')}</span>` : '';
            const editBtn = `<button onclick="editSale(${sale.id})" class="text-xs bg-sky-100 hover:bg-sky-200 text-sky-800 font-bold px-2 py-1 rounded-lg">Modificar</button>`;
            const receiptBtn = sale.isAbono ? '' :
                `<button onclick="reprintReceipt(${sale.id})" class="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-2 py-1 rounded-lg">Tirilla</button>`;

            tbody.innerHTML += `
                <tr class="border-b border-emerald-50 hover:bg-emerald-50/20">
                    <td class="py-3 px-4 font-mono text-xs text-slate-500">${esc(sale.date)}</td>
                    <td class="py-3 px-4 font-bold text-slate-800">${esc(sale.clientName)}${sale.sellerName ? `<br><span class="text-[11px] font-semibold text-sky-700">Vendió: ${esc(sale.sellerName)}</span>` : ''}</td>
                    <td class="py-3 px-4 text-slate-700 text-xs">${itemsDesc}</td>
                    <td class="py-3 px-4"><span class="px-2.5 py-1 rounded-full text-xs font-bold ${sale.paymentMethod === 'Efectivo' ? 'bg-emerald-100 text-emerald-800' : 'bg-sky-100 text-sky-800'}">${esc(sale.paymentMethod)}</span></td>
                    <td class="py-3 px-4 text-right font-mono font-black text-emerald-700">+$${sale.total.toLocaleString('es-CO')}${fiadoBadge}</td>
                    <td class="py-3 px-4 text-right whitespace-nowrap space-x-1">${editBtn}${receiptBtn}<button onclick="annulSale(${sale.id})" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1 rounded-lg">Anular</button></td>
                </tr>`;
        });
    }

    const setText = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
    setText('stat-total-hoy', `$${totalIngresado.toLocaleString('es-CO')}`);
    setText('stat-total-nequi', `$${(totalNequi - gastosNequi).toLocaleString('es-CO')}`);
    setText('stat-total-gastos', `-$${totalGastos.toLocaleString('es-CO')}`);
    setText('stat-efectivo-caja', `$${(totalEfectivo - (totalGastos - gastosNequi)).toLocaleString('es-CO')}`);
}

function renderMonthlyBalance() {
    let totalVentasMes = 0, totalNequiMes = 0, totalGastosMes = 0;
    let transactions = [];

    const monthInput = document.getElementById('balance-month');
    if (monthInput && !monthInput.value) monthInput.value = getLocalDateString().slice(0, 7);
    const selectedMonth = monthInput ? monthInput.value : getLocalDateString().slice(0, 7);
    const inMonth = (rawDate) => toISODate(rawDate).slice(0, 7) === selectedMonth;

    // 1. Ventas y Abonos (Módulo 2 / Módulo 1)
    state.salesHistory.forEach(s => {
        if (!inMonth(s.rawDate || s.date)) return;
        if (!(s.total > 0)) return;
        totalVentasMes += s.total;
        if (s.paymentMethod === 'Nequi') totalNequiMes += s.total;

        const returnNote = (s.totalDevoluciones && s.totalDevoluciones > 0)
            ? ` [Venta $${(s.subtotalVentas || (s.totalVentaOriginal + s.totalDevoluciones)).toLocaleString('es-CO')} − Devolución $${s.totalDevoluciones.toLocaleString('es-CO')}]`
            : '';
        const desc = s.isAbono
            ? s.items[0].name
            : s.items.map(i => (i.isReturn ? '↩ Dev. ' : '') + (i.saleType === 'kilos' ? `${i.kilos}kg ${i.name}` : `${i.units} und ${i.name}`)).join(', ') + returnNote;

        transactions.push({
            date: s.rawDate || s.date,
            module: s.isAbono ? 'Módulo 1: Cuentas por Cobrar' : 'Módulo 2: POS Ventas',
            concept: `Comprador: ${s.clientName} — ${desc} (${s.paymentMethod})`,
            type: 'Ingreso',
            amount: s.total,
            sortId: s.id || 0
        });
    });

    // 2. Pagos a Proveedores de Leche (Módulo 4: Acopio)
    state.milkPayments.forEach(p => {
        if (!inMonth(p.date)) return;
        totalGastosMes += p.totalPaid;
        transactions.push({
            date: p.date,
            module: 'Módulo 4: Acopio de Leche',
            concept: `Pago Quincena a ${p.providerName}: ${p.liters} Litros @ $${(p.pricePerLiter || 0).toLocaleString('es-CO')}/L`,
            type: 'Egreso',
            amount: p.totalPaid,
            sortId: p.id || 0
        });
    });

    // 3. Gastos e Inversiones (Incluye reporte informativo de pérdidas por devolución sin doble resta)
    state.expenses.forEach(e => {
        if (e.paymentId || e.name.startsWith('Pago Quincena Leche')) return;
        if (!inMonth(e.date)) return;

        if (e.deductedInInvoice) {
            transactions.push({
                date: e.date,
                module: 'Módulo 2: Devolución (Pérdida)',
                concept: `${e.name} (descontada en factura)`,
                type: 'Pérdida / Merma',
                amount: e.amount,
                sortId: e.id || 0
            });
            return;
        }

        totalGastosMes += e.amount;
        transactions.push({
            date: e.date,
            module: 'Módulo de Gastos / Inversión',
            concept: e.name,
            type: 'Egreso',
            amount: e.amount,
            sortId: e.id || 0
        });
    });

    // Deudas antiguas e ingresos externos (se muestran, pero no cambian la utilidad del mes)
    (state.bizDebts || []).forEach(d => {
        if (d.opening || !inMonth(d.date)) return;
        transactions.push({ date: d.date, module: 'Deuda del negocio', concept: `Deuda con ${d.creditor || 'acreedor'}${d.note ? ' — ' + d.note : ''}`, type: 'Deuda registrada', amount: d.amount, sortId: d.id || 0 });
    });
    (state.extraIncome || []).forEach(x => {
        if (!inMonth(x.date)) return;
        transactions.push({ date: x.date, module: 'Deuda del negocio', concept: `Ingreso externo aplicado a la deuda${x.note ? ' — ' + x.note : ''}`, type: 'Ingreso externo', amount: x.amount, sortId: x.id || 0 });
    });

    transactions.sort((a, b) => b.sortId - a.sortId);
    renderBalanceCharts(selectedMonth);
    renderBizDebt(selectedMonth);

    const mTotalSales = document.getElementById('monthly-total-sales');
    const mTotalNequi = document.getElementById('monthly-total-nequi');
    const mTotalExpenses = document.getElementById('monthly-total-expenses');
    const mNetProfit = document.getElementById('monthly-net-profit');
    const detailedBody = document.getElementById('monthly-detailed-transactions-body');

    if (mTotalSales) mTotalSales.innerText = `$${totalVentasMes.toLocaleString('es-CO')}`;
    if (mTotalNequi) mTotalNequi.innerText = `$${totalNequiMes.toLocaleString('es-CO')}`;
    if (mTotalExpenses) mTotalExpenses.innerText = `-$${totalGastosMes.toLocaleString('es-CO')}`;
    if (mNetProfit) mNetProfit.innerText = `$${(totalVentasMes - totalGastosMes).toLocaleString('es-CO')}`;

    if (detailedBody) {
        detailedBody.innerHTML = '';
        if (transactions.length === 0) {
            detailedBody.innerHTML = '<tr><td colspan="5" class="text-center py-6 text-slate-400 font-medium">No hay transacciones en el mes seleccionado.</td></tr>';
        } else {
            transactions.forEach(tx => {
                const isIngreso = tx.type === 'Ingreso';
                const isMerma = tx.type === 'Pérdida / Merma';
                const isExt = tx.type === 'Ingreso externo';
                const isDeuda = tx.type === 'Deuda registrada';
                const badgeClass = isIngreso
                    ? 'bg-emerald-100 text-emerald-800'
                    : (isExt ? 'bg-sky-100 text-sky-800' : (isMerma || isDeuda ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-700'));
                const amountClass = isIngreso
                    ? 'text-emerald-700 font-black'
                    : (isExt ? 'text-sky-700 font-bold' : (isMerma || isDeuda ? 'text-amber-700 font-bold' : 'text-red-600 font-black'));
                const sign = (isIngreso || isExt) ? '+' : (isDeuda ? '' : '-');

                detailedBody.innerHTML += `
                    <tr class="border-b border-emerald-50 hover:bg-emerald-50/20">
                        <td class="py-3 px-4 font-mono text-xs text-slate-500">${tx.date}</td>
                        <td class="py-3 px-4 font-bold text-slate-900 text-xs">${tx.module}</td>
                        <td class="py-3 px-4 text-slate-700 text-xs">${esc(tx.concept)}</td>
                        <td class="py-3 px-4"><span class="px-2.5 py-1 rounded-full text-xs font-bold ${badgeClass}">${tx.type}</span></td>
                        <td class="py-3 px-4 text-right font-mono ${amountClass}">${sign}$${tx.amount.toLocaleString('es-CO')}</td>
                    </tr>`;
            });
        }
    }
}

async function clearSalesHistory() {
    const typed = await appPrompt("Esta acción borra TODO el historial de ingresos de todos los meses y altera el balance.\n\nEscribe BORRAR en el cuadro para confirmar:", {
        title: "Vaciar Historial de Caja",
        tone: "red",
        badgeText: "ACCIÓN CRÍTICA",
        label: "Escribe BORRAR para continuar",
        placeholder: "BORRAR",
        confirmText: "Vaciar Historial",
        validate: (val) => (val.trim().toUpperCase() === 'BORRAR' ? '' : 'Debes escribir exactamente la palabra BORRAR para confirmar.')
    });
    if (typed === null) return;

    state.salesHistory = [];
    saveData();
    renderSalesHistory();
    renderMonthlyBalance();
}

function closeReceiptModal() {
    document.getElementById('modal-receipt').classList.add('hidden');
    document.getElementById('modal-receipt').classList.remove('flex');
    restoreFocus();
    if (pendingStockAlert) {
        const message = pendingStockAlert;
        pendingStockAlert = '';
        appAlert(message, { title: 'Alerta de Inventario', tone: 'amber', badgeText: 'STOCK' });
    }
}

function triggerPrint() {
    const isAndroid = /Android/i.test(navigator.userAgent);

    if (isAndroid && lastReceiptData) {
        const line = "-".repeat(getTicketWidth() === '80' ? 48 : 32);
        let ticket = "";
        ticket += `      ${lastReceiptData.company}\n`;
        ticket += "  Comprobante de Venta Directa\n";
        ticket += `  ${lastReceiptData.date}\n`;
        ticket += `${line}\n`;
        ticket += `Cliente: ${lastReceiptData.client}\n`;
        ticket += `Pago: ${lastReceiptData.paymentMethod}\n`;
        ticket += `${line}\n`;

        lastReceiptData.items.forEach(it => {
            const calc = `  ${it.calc}`;
            const value = `= ${signedMoney(it.subtotal)}`;
            const gap = line.length - calc.length - value.length;
            ticket += `${it.name}\n`;
            ticket += gap >= 1 ? `${calc}${' '.repeat(gap)}${value}\n` : `${calc}\n${value.padStart(line.length)}\n`;
        });

        ticket += `${line}\n`;
        if ((lastReceiptData.totalDevoluciones || 0) > 0) {
            ticket += `Subtotal Venta:   $${(lastReceiptData.subtotalVentas || 0).toLocaleString('es-CO')}\n`;
            ticket += `(-) Devolucion:  -$${lastReceiptData.totalDevoluciones.toLocaleString('es-CO')}\n`;
        }
        const abs = Array.isArray(lastReceiptData.abonos) ? lastReceiptData.abonos : [];
        const mny = n => `$${Math.round(n || 0).toLocaleString('es-CO')}`;
        ticket += `${abs.length ? 'TOTAL FACTURA HOY' : 'TOTAL NETO VENTA'}: ${mny(lastReceiptData.totalVenta)}\n`;
        if (abs.length) {
            ticket += `${line}\n`;
            ticket += `PAGO FACTURAS ANTERIORES\n`;
            abs.forEach(a => {
                const dm = a.date ? fmtDM(toISODate(a.date) || a.date) + ' ' : '';
                ticket += `${dm}${shortText(a.concept, 28)}\n`;
                if (typeof a.saldoAntes === 'number') {
                    ticket += `  Debia:  ${mny(a.saldoAntes)}\n`;
                    ticket += `  Pago:   ${mny(a.aplicado)}\n`;
                    ticket += `  Saldo:  ${a.saldoDespues > 0 ? mny(a.saldoDespues) : 'CANCELADA'}\n`;
                } else {
                    ticket += `  Pago:   ${mny(a.aplicado)}\n`;
                }
            });
            ticket += `Total pagado ant.: ${mny(abs.reduce((acc, a) => acc + (a.aplicado || 0), 0))}\n`;
            ticket += `${line}\n`;
        }
        ticket += `Dinero Ingresado: ${mny(lastReceiptData.dineroRecibido)}\n`;
        if (!abs.length && lastReceiptData.abonoADeudas > 0) {
            ticket += `Abono a deudas:   ${mny(lastReceiptData.abonoADeudas)}\n`;
        }
        if ((lastReceiptData.montoFiado || 0) > 0) {
            ticket += `Quedo Fiado:      ${mny(lastReceiptData.montoFiado)}\n`;
        } else {
            ticket += `Cambio / Vueltas: ${mny(lastReceiptData.cambioReal)}\n`;
        }
        if ((lastReceiptData.saldoTotal || 0) > 0) {
            ticket += `SALDO TOTAL DEBE: ${mny(lastReceiptData.saldoTotal)}\n`;
        }

        ticket += `${line}\n`;
        ticket += "    Gracias por su compra!\n";
        ticket += "  Producto Fresco de Calidad\n\n\n\n";

        const cleanTicket = ticket.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        window.location.href = "rawbt:" + encodeURIComponent(cleanTicket);
    } else {
        window.print();
    }
}

function openConfigModal() {
    document.getElementById('modal-company-name-input').value = state.companyName;
    rememberFocus();
    applyTicketWidth();
    syncBgToggle();
    renderTeamList();
    document.getElementById('modal-config').classList.remove('hidden');
    document.getElementById('modal-config').classList.add('flex');
    document.getElementById('modal-company-name-input').focus();
}

function closeConfigModal() {
    document.getElementById('modal-config').classList.add('hidden');
    document.getElementById('modal-config').classList.remove('flex');
    restoreFocus();
}

async function saveCompanyName() {
    const newName = document.getElementById('modal-company-name-input').value.trim();
    if (newName) {
        state.companyName = newName;
        rememberCompany(newName);
        saveData();
        document.getElementById('app-company-name').innerText = newName;
        document.getElementById('receipt-company').innerText = newName.toUpperCase();
        if (state.currentUserEmail) {
            const existing = await fetchRegisteredUser(state.currentUserEmail);
            if (existing) {
                existing.companyName = newName;
                await persistRegisteredUser(existing);
            }
        }
    }
    closeConfigModal();
    if (newName) showToast('Nombre de la empresa guardado');
}

function switchModule(modName) {
    if (state.currentUserRole === 'conductor') {
        modName = 'leche';
    } else if (state.currentUserRole === 'vendedor') {
        modName = 'ventas';
    }

    const views = ['hoy', 'cuentas', 'ventas', 'historial', 'gastos', 'inventario', 'leche', 'vehiculos', 'contabilidad'];
    views.forEach(v => {
        const viewEl = document.getElementById(`view-${v}`);
        const btnEl = document.getElementById(`mod-btn-${v}`);
        if (viewEl && btnEl) {
            if (v === modName) {
                viewEl.classList.remove('hidden');
                btnEl.className = "mod-btn active border-b-2 border-emerald-600 text-emerald-800 font-bold px-4 py-2 text-sm flex items-center space-x-2 whitespace-nowrap bg-emerald-50/50 rounded-t-lg";
            } else {
                viewEl.classList.add('hidden');
                btnEl.className = "mod-btn text-slate-500 font-medium px-4 py-2 text-sm flex items-center space-x-2 whitespace-nowrap hover:text-emerald-700 transition-colors";
            }
        }
    });

    const moreMods = ['historial', 'inventario', 'vehiculos', 'gastos', 'contabilidad'];
    document.querySelectorAll('#bottom-nav .bn-btn').forEach(b => {
        const m = b.dataset.mod;
        const active = m === modName || (m === 'mas' && moreMods.includes(modName));
        b.classList.toggle('active', active);
        if (active) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    closeMoreSheet();

    if (modName === 'hoy') {
        const hd = document.getElementById('hoy-date');
        if (hd && !hd.value) hd.value = getLocalDateString();
        renderHoy();
    }

    if (modName === 'cuentas') {
        renderClientAccountsTable();
        renderPastDebtClientSelect();
    }

    if (modName === 'leche') {
        const dateInput = document.getElementById('daily-milk-date');
        if (dateInput && !dateInput.value) dateInput.value = getLocalDateString();
        renderMilkProvidersSelect();
        renderProvidersTable();
        renderMilkPaymentsTable();
        renderDailyMilkTable();

        if (state.currentUserRole === 'conductor') {
            const tabsContainer = document.getElementById('milk-tabs-container');
            if (tabsContainer) tabsContainer.classList.add('hidden');
            const secProv = document.getElementById('milk-section-proveedores');
            const secPagos = document.getElementById('milk-section-pagos');
            if (secProv) secProv.classList.add('hidden');
            if (secPagos) secPagos.classList.add('hidden');
            const secReg = document.getElementById('milk-section-registro');
            if (secReg) secReg.classList.remove('hidden');
        }
    }

    if (modName === 'vehiculos') {
        const yieldDateInput = document.getElementById('yield-date');
        if (yieldDateInput && !yieldDateInput.value) yieldDateInput.value = getLocalDateString();
        onYieldDateChange();
        onYieldProductSelectChange();
        renderYieldTable();
        updateYieldLivePreview();
    }

    const defaultDateFields = { gastos: 'exp-date-entry', inventario: 'prod-date-entry', cuentas: 'past-debt-date' };
    if (defaultDateFields[modName]) {
        const dateField = document.getElementById(defaultDateFields[modName]);
        if (dateField && !dateField.value) dateField.value = getLocalDateString();
    }

    if (modName === 'contabilidad') {
        renderMonthlyBalance();
    }

    updateCartBar();
    window.scrollTo({ top: 0 });
}

// EXPORTAR FUNCIONES AL ÁMBITO GLOBAL
window.setTeamStatus = setTeamStatus;
window.shareSellerCierre = shareSellerCierre;
window.openReportModal = openReportModal;
window.closeReportModal = closeReportModal;
window.setReportType = setReportType;
window.updateReportCount = updateReportCount;
window.sendReportWhatsApp = sendReportWhatsApp;
window.copyReport = copyReport;
window.setAppBackground = setAppBackground;
window.renderProductsPOS = renderProductsPOS;
window.setPosFilter = setPosFilter;
window.quickPay = quickPay;
window.scrollToCheckout = scrollToCheckout;
window.openMoreSheet = openMoreSheet;
window.closeMoreSheet = closeMoreSheet;
window.goModule = goModule;
window.renderHoy = renderHoy;
window.setHoyToday = setHoyToday;
window.shareCierre = shareCierre;
window.copyCierre = copyCierre;
window.setTicketWidth = setTicketWidth;
window.showReleaseNotes = showReleaseNotes;
window.switchAuthTab = switchAuthTab;
window.handleAuthSubmit = handleAuthSubmit;
window.handleRegisterRoleChange = handleRegisterRoleChange;
window.checkPasswordStrength = checkPasswordStrength;
window.switchModule = switchModule;
window.toggleNewClientForm = toggleNewClientForm;
window.saveClient = saveClient;
window.renderClientSelect = renderClientSelect;
window.renderPastDebtClientSelect = renderPastDebtClientSelect;
window.addPastDebt = addPastDebt;
window.toggleDebtDetails = toggleDebtDetails;
window.addExpense = addExpense;
window.deleteExpense = deleteExpense;
window.switchMilkTab = switchMilkTab;
window.addMilkProvider = addMilkProvider;
window.payProviderQuincena = payProviderQuincena;
window.editProviderPrice = editProviderPrice;
window.deleteProvider = deleteProvider;
window.addDailyMilk = addDailyMilk;
window.deleteDailyMilk = deleteDailyMilk;
window.resetQuincena = resetQuincena;
window.handleSaleTypeChange = handleSaleTypeChange;
window.addDailyProduction = addDailyProduction;
window.deleteProduct = deleteProduct;
window.editProductPrice = editProductPrice;
window.promptSellProduct = promptSellProduct;
window.removeFromCart = removeFromCart;
window.calculateChange = calculateChange;
window.processSaleAndPrint = processSaleAndPrint;
window.clearSalesHistory = clearSalesHistory;
window.closeReceiptModal = closeReceiptModal;
window.triggerPrint = triggerPrint;
window.openConfigModal = openConfigModal;
window.closeConfigModal = closeConfigModal;
window.saveCompanyName = saveCompanyName;
window.logout = logout;
window.onYieldDateChange = onYieldDateChange;
window.onYieldProductSelectChange = onYieldProductSelectChange;
window.onYieldProductNameInput = onYieldProductNameInput;
window.onYieldTargetInput = onYieldTargetInput;
window.onYieldLitersInput = onYieldLitersInput;
window.handleYieldTypeChange = handleYieldTypeChange;
window.updateYieldLivePreview = updateYieldLivePreview;
window.addYieldLog = addYieldLog;
window.deleteYieldLog = deleteYieldLog;
window.promptPaySpecificDebt = promptPaySpecificDebt;
window.deleteDebtRecord = deleteDebtRecord;
window.renderMilkPaymentsTable = renderMilkPaymentsTable;
window.deleteMilkPayment = deleteMilkPayment;
window.annulMilkPayment = deleteMilkPayment;
window.renderMilkEditLog = renderMilkEditLog;
window.editDailyMilk = editDailyMilk;
window.setMilkViewToday = setMilkViewToday;
window.renderDailyMilkTable = renderDailyMilkTable;
window.promptReturnProduct = promptReturnProduct;
window.annulReturn = annulReturn;
window.annulSale = annulSale;
window.reprintReceipt = reprintReceipt;
window.renderSalesHistory = renderSalesHistory;
window.setHistoryToday = setHistoryToday;
window.sendWhatsAppReminder = sendWhatsAppReminder;
window.editClient = editClient;
window.deleteClient = deleteClient;
window.removeClientPrice = removeClientPrice;
window.exportCsv = exportCsv;
const renderBodega = mountReporte(() => state, csvCell, downloadFile, getLocalDateString);
const renderCierrePeriodo = mountCierre(() => state, toISODate, csvCell, downloadFile, getLocalDateString, saveData);
renderReporte = () => { renderBodega(); renderCierrePeriodo(); };
window.exportBackup = exportBackup;
window.importBackupFile = importBackupFile;
window.onClientSelectChange = onClientSelectChange;
window.renderMonthlyBalance = renderMonthlyBalance;

// ===================== RECIBO / REIMPRESIÓN =====================
// Línea de la tirilla: cantidad x precio unitario
function receiptItem(i) {
    const isK = i.saleType === 'kilos';
    const qty = Number(isK ? i.kilos : i.units) || 0;
    const unit = isK ? 'kg' : 'und';
    const blocks = isK && i.blocksEquivalent ? ` (${i.blocksEquivalent.toLocaleString('es-CO')} blq)` : '';
    return {
        name: (i.isReturn ? '↩ Devolución: ' : '') + i.name + blocks,
        calc: `${qty.toLocaleString('es-CO')} ${unit} x $${(Number(i.price) || 0).toLocaleString('es-CO')}`,
        subtotal: Math.round(cartLineAmount(i))
    };
}

function renderReceiptModal(d, isCopy = false) {
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
    const show = (id, on) => { const el = document.getElementById(id); if (el) el.style.display = on ? 'flex' : 'none'; };
    const money = n => `$${(n || 0).toLocaleString('es-CO')}`;

    set('receipt-company', d.company);
    set('receipt-date', d.date + (isCopy ? ' (COPIA)' : ''));
    set('receipt-client', d.client);
    set('receipt-payment-method', d.paymentMethod);
    document.getElementById('receipt-items-body').innerHTML = d.items.map(i =>
        `<tr><td class="py-1"><span class="font-bold">${esc(i.name)}</span><br><span>${esc(i.calc)}</span></td><td class="text-right font-bold align-bottom py-1">${signedMoney(i.subtotal)}</td></tr>`).join('');

    const hasReturns = (d.totalDevoluciones || 0) > 0;
    set('receipt-subtotal', money(d.subtotalVentas || (d.totalVenta + (d.totalDevoluciones || 0))));
    set('receipt-return', `-${money(d.totalDevoluciones || 0)}`);
    show('receipt-subtotal-row', hasReturns);
    show('receipt-return-row', hasReturns);

    set('receipt-total', money(d.totalVenta));
    set('receipt-received', money(d.dineroRecibido));
    set('receipt-change', money(d.cambioReal));
    set('receipt-debt', money(d.montoFiado));
    set('receipt-abono', money(d.abonoADeudas));
    const abonos = Array.isArray(d.abonos) ? d.abonos : [];
    const paidFull = (d.montoFiado || 0) <= 0;
    show('receipt-change-row', paidFull);
    show('receipt-debt-row', !paidFull);
    show('receipt-abono-row', (d.abonoADeudas || 0) > 0 && !abonos.length);
    set('receipt-total-label', abonos.length ? 'TOTAL FACTURA HOY:' : 'TOTAL NETO:');
    set('receipt-saldo', money(d.saldoTotal));
    show('receipt-saldo-row', (d.saldoTotal || 0) > 0);

    const prevEl = document.getElementById('receipt-prev-section');
    if (prevEl) {
        if (abonos.length) {
            const lines = abonos.map(a => {
                const head = `${a.date ? fmtDM(toISODate(a.date) || a.date) + ' · ' : ''}${shortText(a.concept, 60)}`;
                const detail = typeof a.saldoAntes === 'number'
                    ? `<div class="flex justify-between text-[11px]"><span>Debía</span><span>${money(a.saldoAntes)}</span></div>
                       <div class="flex justify-between text-[11px] font-bold"><span>Pagó hoy</span><span>${money(a.aplicado)}</span></div>
                       <div class="flex justify-between text-[11px]"><span>Saldo restante</span><span>${a.saldoDespues > 0 ? money(a.saldoDespues) : 'CANCELADA'}</span></div>`
                    : `<div class="flex justify-between text-[11px] font-bold"><span>Pagó hoy</span><span>${money(a.aplicado)}</span></div>`;
                return `<div class="border-b border-slate-200 pb-1"><p class="font-bold break-words">${esc(head)}</p>${detail}</div>`;
            }).join('');
            const sumAb = abonos.reduce((acc, a) => acc + (a.aplicado || 0), 0);
            prevEl.style.display = 'block';
            prevEl.innerHTML = `<div class="border-t border-dashed border-slate-400 mt-1 pt-2 pb-1 space-y-1.5">
                <p class="font-black text-[11px] uppercase">Pago de facturas anteriores</p>${lines}
                <div class="flex justify-between font-black"><span>Total pagado anteriores:</span><span>${money(sumAb)}</span></div></div>`;
        } else {
            prevEl.style.display = 'none';
            prevEl.innerHTML = '';
        }
    }

    const modal = document.getElementById('modal-receipt');
    rememberFocus();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    const printBtn = modal.querySelector('button');
    if (printBtn) printBtn.focus();
}

function reprintReceipt(saleId) {
    const e = state.salesHistory.find(x => x.id === saleId);
    if (!e || e.isAbono) return;
    const total = e.totalVentaOriginal ?? e.total;
    const received = e.received ?? e.total;
    const totalDevoluciones = e.totalDevoluciones || 0;
    const subtotalVentas = e.subtotalVentas ?? (total + totalDevoluciones);
    lastReceiptData = {
        company: state.companyName.toUpperCase(),
        date: e.date,
        client: e.clientName,
        paymentMethod: e.paymentMethod,
        items: e.items.map(receiptItem),
        subtotalVentas,
        totalDevoluciones,
        totalVenta: total,
        dineroRecibido: received,
        montoFiado: e.fiado ?? Math.max(0, total - received),
        abonoADeudas: e.abonoADeudas || 0,
        cambioReal: e.cambioReal ?? Math.max(0, received - total),
        abonos: (e.txId ? state.salesHistory.filter(x => x.txId === e.txId && x.isAbono) : []).map(a => ({
            date: a.debtDate || '',
            concept: a.debtConcept || (a.items && a.items[0] && a.items[0].name) || 'Factura anterior',
            saldoAntes: a.saldoAntes,
            aplicado: a.total,
            saldoDespues: a.saldoDespues
        }))
    };
    renderReceiptModal(lastReceiptData, true);
}

// ===================== ANULAR VENTAS / ABONOS =====================
function refreshMoneyViews() {
    renderProductsPOS(); renderInventoryTable(); renderSalesHistory();
    renderExpensesTable(); renderReturnsList();
    renderClientAccountsTable(); renderMonthlyBalance(); renderCart();
}

function reverseDebtPayment(debt, amount) {
    debt.paidAmount = Math.max(0, debt.paidAmount - amount);
    debt.status = debt.paidAmount >= debt.totalAmount ? 'pagado' : 'pendiente';
}

function findDebtForAbono(entry) {
    if (entry.debtId) return state.clientDebts.find(d => d.id === entry.debtId) || null;
    const label = (entry.items && entry.items[0] && entry.items[0].name) || '';
    const matches = state.clientDebts.filter(d => d.clientName === entry.clientName
        && label.includes(d.concept) && d.paidAmount >= entry.total);
    return matches.length === 1 ? matches[0] : null;
}

async function annulSale(saleId) {
    const entry = state.salesHistory.find(x => x.id === saleId);
    if (!entry) return;

    if (entry.isAbono) {
        const debt = findDebtForAbono(entry);
        const msg = `¿Anular este abono de $${entry.total.toLocaleString('es-CO')} de ${entry.clientName}?\n\n` +
            (debt ? 'La factura vuelve a quedar con ese saldo pendiente y el dinero sale de la caja.'
                  : 'No se encontró la factura original: se quita el dinero de la caja pero la deuda NO se ajusta sola.');
        const ok = await appConfirm(msg, {
            title: "Anular Abono",
            tone: "red",
            confirmText: "Sí, Anular Abono"
        });
        if (!ok) return;

        if (debt) reverseDebtPayment(debt, entry.total);
        state.salesHistory = state.salesHistory.filter(x => x.id !== saleId);
        saveData();
        refreshMoneyViews();
        return;
    }

    const group = entry.txId ? state.salesHistory.filter(x => x.txId === entry.txId) : [entry];
    const abonos = group.filter(x => x.isAbono);
    const debt = entry.txId ? state.clientDebts.find(d => d.txId === entry.txId) : null;

    if (debt && debt.paidAmount > 0) {
        await appAlert("Esta venta quedó fiada y ya tiene abonos posteriores. Anula primero esos abonos y luego esta venta.", {
            title: "Venta con Abonos Posteriores",
            tone: "amber"
        });
        return;
    }

    const legacyNote = entry.txId ? '' :
        '\n\nVenta antigua: se devuelve el stock y se quita el dinero de caja. Si quedó algo fiado, bórralo en Cuentas por Cobrar.';
    const detail = entry.items.map(describeItem).join(', ');
    const ok = await appConfirm(`¿Anular la venta a ${entry.clientName}?\n${detail}\n\nSe devuelve el stock, se quita el dinero de la caja` +
        (entry.returnStockDeducted ? ', se revierte la pérdida de devolución en gastos' : '') +
        (debt ? ', se elimina lo fiado' : '') + (abonos.length ? ' y se revierten los abonos a deudas viejas' : '') + '.' + legacyNote, {
        title: "Anular Venta",
        tone: "red",
        confirmText: "Sí, Anular Venta"
    });
    if (!ok) return;

    entry.items.forEach(item => {
        if (item.isReturn && !entry.returnStockDeducted) return;
        const p = state.products.find(x => x.id === item.id);
        if (!p) return;
        if (item.saleType === 'kilos') {
            p.kilos = parseFloat(((p.kilos || 0) + (item.kilos || 0)).toFixed(2));
            p.blocks = parseFloat(((p.blocks || 0) + (item.blocksEquivalent || 0)).toFixed(2));
        } else {
            p.stockUnits = (p.stockUnits || 0) + (item.units || 0);
        }
    });
    abonos.forEach(a => {
        const d = state.clientDebts.find(x => x.id === a.debtId);
        if (d) reverseDebtPayment(d, a.total);
    });
    if (debt) state.clientDebts = state.clientDebts.filter(d => d.id !== debt.id);
    if (entry.txId) {
        state.returnsLog = state.returnsLog.filter(r => r.txId !== entry.txId);
        state.expenses = state.expenses.filter(e => e.txId !== entry.txId);
    }
    const removeIds = new Set(group.map(x => x.id));
    state.salesHistory = state.salesHistory.filter(x => !removeIds.has(x.id));
    saveData();
    refreshMoneyViews();
}

// ===================== HISTORIAL CON FILTRO POR FECHA =====================
function setHistoryToday() {
    const dateInput = document.getElementById('hist-date');
    const allBox = document.getElementById('hist-all');
    if (dateInput) dateInput.value = getLocalDateString();
    if (allBox) allBox.checked = false;
    renderSalesHistory();
}

// ===================== COBRAR POR WHATSAPP =====================
function normalizePhoneCO(raw) {
    const digits = String(raw || '').replace(/\D/g, '');
    if (digits.length === 10 && digits.startsWith('3')) return '57' + digits;
    return digits.length >= 11 ? digits : '';
}

function sendWhatsAppReminder(clientId) {
    const client = state.clients.find(c => String(c.id) === String(clientId));
    if (!client) return;
    const phone = normalizePhoneCO(client.phone);
    if (!phone) {
        appAlert(`${client.name} no tiene un teléfono válido. Agrégalo en Módulo 2 (POS Ventas) → Seleccionar comprador → Editar.`, {
            title: "Teléfono No Registrado",
            tone: "amber"
        });
        return;
    }
    const pending = state.clientDebts
        .filter(d => String(d.clientId) === String(client.id) && d.totalAmount - d.paidAmount > 0)
        .sort((a, b) => String(a.date).localeCompare(String(b.date)));
    const total = pending.reduce((acc, d) => acc + (d.totalAmount - d.paidAmount), 0);
    if (total <= 0) {
        appAlert("Este comprador no tiene saldo pendiente.", { title: "Cliente al Día", tone: "emerald" });
        return;
    }

    const lines = pending.slice(0, 8).map(d =>
        `• ${d.date} · ${String(d.concept).slice(0, 60)} → $${(d.totalAmount - d.paidAmount).toLocaleString('es-CO')}`);
    if (pending.length > 8) lines.push(`• y ${pending.length - 8} factura(s) más`);
    const msg = `Hola ${client.name}, te escribimos de ${state.companyName}.\n` +
        `Tu saldo pendiente es de $${total.toLocaleString('es-CO')}:\n${lines.join('\n')}\n\n¡Gracias por tu compra!`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
}

// ===================== COPIA DE SEGURIDAD / EXPORTAR =====================
function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function csvCell(v) {
    if (typeof v === 'number') return String(v).replace('.', ',');
    return `"${String(v ?? '').replace(/"/g, '""')}"`;
}

function describeSaleItems(sale) {
    return (sale.items || []).map(describeItem).join(' | ');
}

const EXPORT_KINDS = {
    ventas: () => ({
        name: 'ventas-y-abonos',
        head: ['Fecha', 'Comprador', 'Tipo', 'Detalle', 'Método de pago', 'Dinero ingresado', 'Valor de la venta', 'Quedó fiado'],
        rows: state.salesHistory.map(s => [toISODate(s.rawDate || s.date), s.clientName, s.isAbono ? 'Abono' : 'Venta',
            s.isAbono ? s.items[0].name : describeSaleItems(s), s.paymentMethod, s.total, s.totalVentaOriginal ?? s.total, s.fiado ?? 0])
    }),
    deudasnegocio: () => ({
        name: 'deudas-del-negocio',
        head: ['Fecha', 'Acreedor', 'Nota', 'Valor', 'Ya existía antes de la app'],
        rows: (state.bizDebts || []).map(d => [d.date, d.creditor || '', d.note || '', d.amount, d.opening ? 'Sí' : 'No'])
    }),
    ingresosext: () => ({
        name: 'ingresos-externos',
        head: ['Fecha', 'Nota', 'Valor'],
        rows: (state.extraIncome || []).map(x => [x.date, x.note || '', x.amount])
    }),
    deudas: () => ({
        name: 'cuentas-por-cobrar',
        head: ['Fecha', 'Comprador', 'Concepto', 'Valor', 'Abonado', 'Saldo', 'Estado'],
        rows: state.clientDebts.map(d => [d.date, d.clientName, d.concept, d.totalAmount, d.paidAmount, Math.max(0, d.totalAmount - d.paidAmount), d.status])
    }),
    gastos: () => ({
        name: 'gastos',
        head: ['Fecha', 'Concepto', 'Valor'],
        rows: state.expenses.map(e => [e.date, e.name, e.amount])
    }),
    leche: () => ({
        name: 'acopio-de-leche',
        head: ['Fecha', 'Proveedor', 'Litros', 'Precio por litro', 'Estado', 'Registrado por'],
        rows: state.dailyMilkLogs.map(l => [l.date, l.providerName, l.liters, l.pricePerLiter, l.paid ? 'Liquidado' : 'Pendiente', l.registeredBy || ''])
    }),
    pagos: () => ({
        name: 'pagos-a-proveedores',
        head: ['Fecha', 'Proveedor', 'Litros', 'Precio por litro', 'Total pagado'],
        rows: state.milkPayments.map(p => [p.date, p.providerName, p.liters, p.pricePerLiter, p.totalPaid])
    }),
    rendimientos: () => ({
        name: 'rendimientos',
        head: ['Fecha', 'Producto', 'Litros', 'Cantinas', 'Producción', 'Presentación', 'Promedio por cantina', 'Meta', 'Costo leche', 'Venta del lote', 'Ganancia del lote'],
        rows: state.yieldLogs.map(y => [y.date, y.productName, y.liters, y.cantinasExactas, y.totalWeight, y.yieldType, y.promedioPorCantina, y.customTarget, y.milkCost, y.totalVentaLote, y.gananciaNetaLote])
    }),
    cambiosleche: () => ({
        name: 'cambios-en-litros',
        head: ['Fecha del cambio', 'Entrega del día', 'Proveedor', 'Tipo', 'Litros antes', 'Litros después', 'A quién / motivo', 'Hecho por'],
        rows: state.milkEditLog.map(e => [String(e.at).slice(0, 10), e.entregaDate, e.providerName, e.type, e.before, e.after, e.note || '', e.by || ''])
    }),
    devoluciones: () => ({
        name: 'devoluciones',
        head: ['Fecha', 'Comprador', 'Producto', 'Cantidad', 'Precio', 'Total', 'Forma', 'Impacto en stock'],
        rows: state.returnsLog.map(r => [r.date, r.clientName, r.productName, r.qty, r.price, r.total, r.mode === 'cruce' ? 'Descontado en la factura (registrado en Gastos)' : (r.mode === 'deuda' ? 'Descontado de deuda' : r.method), r.stockDeducted ? 'Descontado del stock' : (r.restock ? 'Volvió al stock' : 'Sin cambio en stock')])
    }),
    produccion: () => ({
        name: 'entradas-de-produccion',
        head: ['Fecha', 'Producto', 'Detalle'],
        rows: toArr(state.productionLogs).filter(l => l && typeof l === 'object')
            .slice().sort((x, y) => String(toISODate(y.date)).localeCompare(String(toISODate(x.date))) || (y.id || 0) - (x.id || 0))
            .map(l => [toISODate(l.date) || l.date || '', l.productName, l.detail])
    }),
    inventario: () => ({
        name: 'inventario',
        head: ['Producto', 'Tipo de venta', 'Precio base', 'Bloques', 'Kilos', 'Unidades'],
        rows: state.products.map(p => [p.name, p.saleType, getBasePrice(p), p.blocks || 0, p.kilos || 0, p.stockUnits || 0])
    }),
    clientes: () => ({
        name: 'compradores',
        head: ['Nombre', 'Teléfono', 'Precios especiales'],
        rows: state.clients.map(c => [c.name, c.phone || '', Object.keys(c.prices || {}).map(k => {
            const p = state.products.find(x => 'p_' + x.id === k);
            return p ? `${p.name}: ${c.prices[k]}` : '';
        }).filter(Boolean).join(' | ')])
    })
};

function exportCsv() {
    const kind = document.getElementById('export-kind').value;
    const build = EXPORT_KINDS[kind];
    if (!build) return;
    const { name, head, rows } = build();
    const csv = '\uFEFF' + [head, ...rows].map(r => r.map(csvCell).join(';')).join('\r\n');
    downloadFile(`${name}-${getLocalDateString()}.csv`, csv, 'text/csv;charset=utf-8');
}

function exportBackup() {
    const data = {};
    SYNC_KEYS.forEach(k => { data[k] = state[k]; });
    const backup = { format: 'lacteos-backup', version: 1, exportedAt: new Date().toISOString(), owner: state.currentUserEmail, data };
    downloadFile(`respaldo-lacteos-${getLocalDateString()}.json`, JSON.stringify(backup, null, 1), 'application/json');
}

function importBackupFile(input) {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
        try {
            const backup = JSON.parse(reader.result);
            if (backup.format !== 'lacteos-backup' || !backup.data) throw new Error('formato');
            const arrays = SYNC_KEYS.filter(k => k !== 'companyName');
            if (!arrays.every(k => backup.data[k] === undefined || Array.isArray(backup.data[k]))) throw new Error('datos');
            const ok = await appConfirm(`¿Restaurar la copia de seguridad del ${String(backup.exportedAt).slice(0, 10)}?\n\nEsto REEMPLAZA todos los datos actuales (ventas, stock, deudas, leche y gastos).`, {
                title: "Restaurar Copia de Seguridad",
                tone: "red",
                confirmText: "Sí, Restaurar Todo"
            });
            if (!ok) return;

            arrays.forEach(k => { state[k] = backup.data[k] || []; });
            if (backup.data.companyName) state.companyName = backup.data.companyName;
            saveData();
            refreshAllVisibleTables();
            closeConfigModal();
            showToast('Copia de seguridad restaurada correctamente');
        } catch (err) {
            await appAlert("Ese archivo no es una copia de seguridad válida de esta aplicación.", {
                title: "Archivo Inválido",
                tone: "red"
            });
        }
    };
    reader.readAsText(file);
}


// ===================== DEVOLUCIONES =====================
function getPendingDebts(client) {
    return state.clientDebts
        .filter(d => String(d.clientId) === String(client.id) && d.status === 'pendiente' && d.totalAmount - d.paidAmount > 0)
        .sort((a, b) => a.id - b.id);
}

async function promptReturnProduct(productId) {
    const product = state.products.find(p => p.id === productId);
    if (!product) return;
    const client = getSelectedClient();
    if (!client) {
        await appAlert("Primero selecciona el comprador en el paso 1 que está devolviendo el producto.", {
            title: "Selecciona un Comprador",
            tone: "amber"
        });
        return;
    }
    const isKilos = product.saleType === 'kilos';
    const unitName = isKilos ? 'kilos' : 'unidades';
    const inCart = state.cart.filter(i => i.id === product.id)
        .reduce((acc, i) => acc + (isKilos ? i.kilos : i.units), 0);
    const available = (isKilos ? product.kilos : product.stockUnits) - inCart;

    if (isKilos && blocksLeft(product) <= 0) {
        await appAlert(`No quedan bloques de "${product.name}" en bodega.`, { title: "Sin Bloques", tone: "red" });
        return;
    }

    if (available <= 0) {
        await appAlert(`No queda stock disponible de "${product.name}" en bodega para descontar esta devolución.`, {
            title: "Sin Stock Disponible",
            tone: "amber"
        });
        return;
    }

    const result = await openPosItemModal(product, client, true);
    if (!result) return;

    const { qty, blocks, price } = result;

    state.cart.push({
        id: product.id, name: product.name, saleType: product.saleType, price, basePrice: getBasePrice(product),
        kilos: isKilos ? qty : 0, blocksEquivalent: blocks, units: isKilos ? 0 : qty, isReturn: true
    });
    renderCart();
}

function renderReturnsList() {
    const tbody = document.getElementById('returns-list');
    if (!tbody) return;
    const list = state.returnsLog.slice(0, 15);
    if (list.length === 0) {
        tbody.innerHTML = '<tr><td class="py-3 text-center text-slate-400">Aún no hay devoluciones.</td></tr>';
        return;
    }
    tbody.innerHTML = list.map(r => {
        const qtyDesc = r.saleType === 'kilos'
            ? `${r.qty} kg${r.blocks ? ` (${r.blocks} blq)` : ''}`
            : `${r.qty} und`;
        const stockBadge = r.stockDeducted
            ? ' <span class="text-[10px] bg-sky-100 text-sky-800 px-1.5 py-0.5 rounded-full font-bold">Descontado de stock</span>'
            : (r.restock ? '' : ' <span class="text-[10px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded-full font-bold">No volvió al stock</span>');
        return `
        <tr class="border-b border-slate-100">
            <td class="py-2 pr-2 font-mono text-slate-500 whitespace-nowrap">${esc(r.date)}</td>
            <td class="py-2 pr-2 font-bold text-slate-800">${esc(r.clientName)}</td>
            <td class="py-2 pr-2">${qtyDesc} ${esc(r.productName)}${stockBadge}</td>
            <td class="py-2 pr-2 font-mono font-bold text-amber-800 whitespace-nowrap">$${r.total.toLocaleString('es-CO')}</td>
            <td class="py-2 pr-2 text-slate-600">${r.mode === 'cruce' ? 'Descontado en factura · En Gastos' : (r.mode === 'deuda' ? 'Descontado de deuda' : esc(r.method))}</td>
            <td class="py-2 text-right">${r.mode === 'cruce' ? '<span class="text-[10px] text-slate-400">Va en la venta</span>' : `<button onclick="annulReturn(${r.id})" class="text-[11px] bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1 rounded-lg">Anular</button>`}</td>
        </tr>`;
    }).join('');
}

async function annulReturn(id) {
    const r = state.returnsLog.find(x => x.id === id);
    if (!r) return;
    const product = state.products.find(p => p.id === r.productId);
    if (r.restock && product) {
        const have = r.saleType === 'kilos' ? (product.kilos || 0) : (product.stockUnits || 0);
        if (have < r.qty) {
            await appAlert("No se puede anular: ese producto ya se volvió a vender y no hay stock suficiente para deshacer el ingreso.", {
                title: "Stock Insuficiente",
                tone: "amber"
            });
            return;
        }
    }
    const ok = await appConfirm(`¿Anular la devolución de ${r.clientName} ($${r.total.toLocaleString('es-CO')})?\n\n` +
        (r.mode === 'deuda' ? 'La deuda vuelve a quedar como estaba.' : 'El dinero vuelve a la caja (se quita el gasto).') +
        (r.restock ? '\nEl producto sale otra vez del stock.' : ''), {
        title: "Anular Devolución",
        tone: "red",
        confirmText: "Sí, Anular"
    });
    if (!ok) return;

    if (r.restock && product) {
        if (r.saleType === 'kilos') {
            product.kilos = parseFloat(Math.max(0, (product.kilos || 0) - r.qty).toFixed(2));
            product.blocks = parseFloat(Math.max(0, (product.blocks || 0) - (r.blocks || 0)).toFixed(2));
        } else {
            product.stockUnits = Math.max(0, (product.stockUnits || 0) - r.qty);
        }
    }
    if (r.mode === 'deuda') {
        (r.applications || []).forEach(a => {
            const d = state.clientDebts.find(x => x.id === a.debtId);
            if (d) reverseDebtPayment(d, a.amount);
        });
    } else {
        state.expenses = state.expenses.filter(e => e.returnId !== r.id);
    }
    state.returnsLog = state.returnsLog.filter(x => x.id !== id);
    saveData();
    refreshMoneyViews();
    renderExpensesTable();
    renderReturnsList();
}


// ===================== HISTORIAL DE CAMBIOS DE LITROS =====================
function renderMilkEditLog() {
    const box = document.getElementById('milk-edit-log-box');
    const tbody = document.getElementById('milk-edit-log-body');
    if (!box || !tbody) return;
    if (isStaffRole()) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');

    const allBox = document.getElementById('milk-log-all');
    const showAll = !!(allBox && allBox.checked);
    const day = getMilkViewDate();
    const list = state.milkEditLog.filter(e => showAll || toISODate(e.entregaDate) === day);

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center py-4 text-slate-400">${showAll ? 'Aún no has hecho cambios.' : 'No hay cambios en las entregas de este día.'}</td></tr>`;
        return;
    }
    tbody.innerHTML = list.map(e => {
        const diff = e.after - e.before;
        const sign = diff > 0 ? '+' : '';
        return `<tr class="border-b border-slate-100 align-top">
            <td class="py-2 px-3 font-mono text-slate-500 whitespace-nowrap">${esc(new Date(e.at).toLocaleString('es-CO'))}</td>
            <td class="py-2 px-3 font-bold text-slate-800">${esc(e.providerName)}<br><span class="font-normal text-slate-400">entrega del ${esc(e.entregaDate)}</span></td>
            <td class="py-2 px-3 font-mono whitespace-nowrap">${e.type === 'eliminado' ? '<span class="text-red-700 font-bold">Eliminado</span> ' + e.before + ' L' : e.before + ' → <b>' + e.after + ' L</b> <span class="' + (diff < 0 ? 'text-red-600' : 'text-emerald-700') + ' font-bold">(' + sign + diff + ' L)</span>'}</td>
            <td class="py-2 px-3 text-slate-700">${esc(e.note || 'Sin nota')}</td>
            <td class="py-2 px-3 text-slate-400">${esc(e.by)}</td>
        </tr>`;
    }).join('');
}

// =====================================================================
//  v17 — MODIFICAR VENTAS Y ABONOS, CIERRE DEL DÍA, DEUDA DEL NEGOCIO
// =====================================================================

// ---------- Modificar una venta (se deshace la venta y se vuelve a registrar con los datos corregidos) ----------
function revertSaleGroup(entry) {
    const group = entry.txId ? state.salesHistory.filter(x => x.txId === entry.txId) : [entry];
    const abonos = group.filter(x => x.isAbono);
    const debt = entry.txId ? state.clientDebts.find(d => d.txId === entry.txId) : null;
    const idxs = group.map(g => state.salesHistory.indexOf(g)).filter(i => i >= 0);
    const insertAt = idxs.length ? Math.min(...idxs) : 0;

    entry.items.forEach(item => {
        if (item.isReturn && !entry.returnStockDeducted) return;
        const p = state.products.find(x => x.id === item.id);
        if (!p) return;
        if (item.saleType === 'kilos') {
            p.kilos = parseFloat(((p.kilos || 0) + (item.kilos || 0)).toFixed(2));
            p.blocks = parseFloat(((p.blocks || 0) + (item.blocksEquivalent || 0)).toFixed(2));
        } else {
            p.stockUnits = (p.stockUnits || 0) + (item.units || 0);
        }
    });
    abonos.forEach(a => {
        const d = state.clientDebts.find(x => x.id === a.debtId);
        if (d) reverseDebtPayment(d, a.total);
    });
    if (debt) state.clientDebts = state.clientDebts.filter(d => d.id !== debt.id);
    if (entry.txId) {
        state.returnsLog = state.returnsLog.filter(r => r.txId !== entry.txId);
        state.expenses = state.expenses.filter(e => e.txId !== entry.txId);
    }
    const removeIds = new Set(group.map(x => x.id));
    state.salesHistory = state.salesHistory.filter(x => !removeIds.has(x.id));
    return insertAt;
}

function commitSale({ base, client, paymentMethod, items, dineroRecibido, insertAt, payDebts }) {
    const txId = base.txId;
    const hoyISO = base.rawDate || toISODate(base.date) || getLocalDateString();
    const seller = {};
    if (base.seller !== undefined) seller.seller = base.seller;
    if (base.sellerName !== undefined) seller.sellerName = base.sellerName;

    let sub = 0, dev = 0;
    items.forEach(i => {
        const raw = i.saleType === 'kilos' ? (i.price * i.kilos) : (i.price * i.units);
        if (i.isReturn) dev += raw; else sub += raw;
    });
    const subtotalVentas = Math.round(sub);
    const totalDevoluciones = Math.round(dev);
    const totalVenta = subtotalVentas - totalDevoluciones;

    items.forEach(item => {
        const product = state.products.find(p => p.id === item.id);
        if (!product) return;
        if (product.saleType === 'kilos') {
            product.kilos = Math.max(0, parseFloat((product.kilos - (item.kilos || 0)).toFixed(2)));
            product.blocks = Math.max(0, parseFloat(((product.blocks || 0) - (item.blocksEquivalent || 0)).toFixed(2)));
        } else {
            product.stockUnits = Math.max(0, product.stockUnits - (item.units || 0));
        }
    });

    const settle = settleMoney({ client, totalVenta, dineroRecibido, payDebts: payDebts || [] });
    const { abonosAplicados, abonoADeudas, montoFiado, dineroVenta: dineroEntraCaja, cambioReal } = settle;

    if (montoFiado > 0) {
        const itemsSummary = items.map(describeItem).join(', ');
        const returnNote = totalDevoluciones > 0
            ? ` (Venta $${subtotalVentas.toLocaleString('es-CO')} − Devolución $${totalDevoluciones.toLocaleString('es-CO')})` : '';
        state.clientDebts.push({
            id: txId, txId, clientId: client.id, clientName: client.name, date: hoyISO,
            concept: `Venta Directa: ${itemsSummary}${returnNote}`,
            items: items.map(i => ({ ...i })),
            subtotalVentas, totalDevoluciones, totalVentaOriginal: totalVenta,
            abonoInicial: dineroEntraCaja, totalAmount: montoFiado, paidAmount: 0, status: 'pendiente'
        });
    }

    const entries = [];
    abonosAplicados.forEach((a, idx) => {
        entries.unshift(makeAbonoEntry(a, {
            seller, id: txId + idx + 1, txId, date: base.date, rawDate: hoyISO,
            clientName: client.name, paymentMethod
        }));
    });
    entries.push({
        ...seller, id: txId, txId, date: base.date, rawDate: hoyISO, clientName: client.name, paymentMethod,
        items: items.map(i => ({ ...i })), subtotalVentas, totalDevoluciones, total: dineroEntraCaja,
        totalVentaOriginal: totalVenta, received: dineroRecibido, fiado: montoFiado, abonoADeudas, cambioReal,
        payDebts: settle.explicit,
        returnStockDeducted: totalDevoluciones > 0, debtId: montoFiado > 0 ? txId : null
    });
    state.salesHistory.splice(Math.min(insertAt, state.salesHistory.length), 0, ...entries);

    items.filter(i => i.isReturn).forEach((i, n) => {
        const qty = i.saleType === 'kilos' ? i.kilos : i.units;
        const returnId = txId + 1000 + n;
        const expenseId = txId + 2000 + n;
        const totalReturn = Math.round(i.price * qty);
        const qtyLabel = i.saleType === 'kilos' ? `${i.kilos} kg${i.blocksEquivalent ? ` (${i.blocksEquivalent} blq)` : ''}` : `${i.units} und`;
        state.returnsLog.unshift({
            ...seller, id: returnId, txId, date: hoyISO, clientId: client.id, clientName: client.name,
            productId: i.id, productName: i.name, saleType: i.saleType, qty, blocks: i.blocksEquivalent || 0,
            price: i.price, total: totalReturn, restock: false, stockDeducted: true, mode: 'cruce', method: null, applications: []
        });
        state.expenses.unshift({
            id: expenseId, txId, returnId, date: hoyISO,
            name: `↩ Devolución (Pérdida): ${client.name} — ${qtyLabel} ${i.name}`, amount: totalReturn, deductedInInvoice: true
        });
    });
    return { totalVenta, montoFiado, cambioReal };
}

function saleRestoredStock(entry) {
    const m = {};
    (entry.items || []).forEach(item => {
        if (item.isReturn && !entry.returnStockDeducted) return;
        const o = m[item.id] = m[item.id] || { kilos: 0, units: 0 };
        o.kilos += item.kilos || 0;
        o.units += item.units || 0;
        o.blocks = (o.blocks || 0) + (item.blocksEquivalent || 0);
    });
    return m;
}

function openEditSaleDialog(entry) {
    const money = n => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n || 0)).toLocaleString('es-CO')}`;
    const rows = entry.items.map(i => ({ ...i, remove: false }));
    const received0 = entry.received ?? entry.total;
    const restored = saleRestoredStock(entry);
    const currentClient = state.clients.find(c => c.name === entry.clientName);
    const inp = 'w-full px-2.5 py-2 rounded-lg border-2 border-slate-300 focus:border-sky-600 focus:outline-none font-mono font-bold text-sm bg-slate-50';

    const clientOpts = state.clients.map(c => `<option value="${esc(c.id)}"${currentClient && String(currentClient.id) === String(c.id) ? ' selected' : ''}>${esc(c.name)}</option>`).join('');
    const addOpts = state.products.map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');

    const fieldsHtml = `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div><label for="ed-client" class="block text-xs font-black text-slate-700 uppercase mb-1">Comprador</label>
                <select id="ed-client" class="w-full px-3 py-2.5 rounded-xl border-2 border-slate-300 focus:border-sky-600 focus:outline-none text-sm font-bold bg-slate-50">${clientOpts}</select></div>
            <div><label for="ed-method" class="block text-xs font-black text-slate-700 uppercase mb-1">Método de pago</label>
                <select id="ed-method" class="w-full px-3 py-2.5 rounded-xl border-2 border-slate-300 focus:border-sky-600 focus:outline-none text-sm font-bold bg-slate-50">
                    <option value="Efectivo"${entry.paymentMethod === 'Efectivo' ? ' selected' : ''}>Efectivo</option>
                    <option value="Nequi"${entry.paymentMethod === 'Nequi' ? ' selected' : ''}>Nequi</option>
                </select></div>
        </div>
        <div id="ed-items" class="space-y-2"></div>
        <div><label for="ed-add" class="block text-xs font-black text-slate-700 uppercase mb-1">¿Olvidaste un producto? Agrégalo aquí</label>
            <select id="ed-add" class="w-full px-3 py-2.5 rounded-xl border-2 border-slate-300 focus:border-sky-600 focus:outline-none text-sm font-bold bg-slate-50"><option value="">— Elegir producto —</option>${addOpts}</select></div>
        <div>
            <label for="ed-received" class="block text-xs font-black text-slate-700 uppercase mb-1">Dinero recibido ($)</label>
            <div class="flex gap-2">
                <input id="ed-received" type="number" min="0" step="any" value="${received0}" class="${inp}">
                <button type="button" id="ed-paid-all" class="chip whitespace-nowrap">Pagó todo</button>
                <button type="button" id="ed-fiado-all" class="chip whitespace-nowrap">Todo fiado</button>
            </div>
            <p class="text-xs text-slate-500 font-semibold mt-1">Si recibes menos que el total, la diferencia queda fiada en Cuentas por Cobrar.</p>
        </div>
        <div id="ed-preview" class="rounded-2xl bg-slate-900 text-white p-3 space-y-1 text-sm"></div>`;

    return showCustomDialog({
        title: 'Modificar venta', tone: 'sky', badgeText: 'CORREGIR VENTA',
        fieldsHtml, showCancel: true, confirmText: 'Guardar cambios',
        onRender: () => {
            const box = document.getElementById('ed-items');
            const prev = document.getElementById('ed-preview');
            const recEl = document.getElementById('ed-received');
            const totals = () => {
                let sub = 0, dev = 0;
                rows.filter(r => !r.remove).forEach(r => {
                    const raw = (r.saleType === 'kilos' ? (Number(r.kilos) || 0) : (Number(r.units) || 0)) * (Number(r.price) || 0);
                    if (r.isReturn) dev += raw; else sub += raw;
                });
                return { sub: Math.round(sub), dev: Math.round(dev), net: Math.round(sub) - Math.round(dev) };
            };
            const refresh = () => {
                const t = totals();
                const rec = parseNumericInput(recEl.value);
                const sameClient = currentClient && String(document.getElementById('ed-client').value) === String(currentClient.id);
                const paySum = sameClient ? (entry.payDebts || []).reduce((acc, p) => acc + (Number(p.amount) || 0), 0) : 0;
                const forSale = Math.max(0, rec - paySum);
                prev.innerHTML = `<div class="flex justify-between"><span>Total de la venta</span><b class="font-mono">${money(t.net)}</b></div>`
                    + (t.dev > 0 ? `<div class="flex justify-between text-amber-300"><span>Incluye devolución</span><b class="font-mono">-${money(t.dev)}</b></div>` : '')
                    + (paySum > 0 ? `<div class="flex justify-between text-sky-300"><span>Incluye pago de facturas anteriores</span><b class="font-mono">${money(paySum)}</b></div>` : '')
                    + (forSale < t.net ? `<div class="flex justify-between text-amber-300"><span>Quedará fiado</span><b class="font-mono">${money(t.net - forSale)}</b></div>`
                                   : `<div class="flex justify-between text-emerald-300"><span>Cambio / vueltas</span><b class="font-mono">${money(forSale - t.net)}</b></div>`);
            };
            const draw = () => {
                box.innerHTML = rows.map((r, i) => {
                    const isK = r.saleType === 'kilos';
                    return `<div class="rounded-xl border-2 ${r.remove ? 'border-red-200 bg-red-50 opacity-60' : (r.isReturn ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white')} p-2.5" data-row="${i}">
                        <div class="flex items-center justify-between gap-2 mb-1.5">
                            <p class="text-sm font-black text-slate-800">${r.isReturn ? '↩ Devolución: ' : ''}${esc(r.name)}</p>
                            <label class="flex items-center gap-1 text-xs font-bold text-red-700 cursor-pointer"><input type="checkbox" data-f="remove" ${r.remove ? 'checked' : ''}> Quitar</label>
                        </div>
                        <div class="grid ${isK ? 'grid-cols-3' : 'grid-cols-2'} gap-2">
                            <div><label class="block text-[11px] font-bold text-slate-500">${isK ? 'Kilos' : 'Unidades'}</label><input data-f="qty" type="number" min="0" step="any" value="${isK ? r.kilos : r.units}" class="${inp}"></div>
                            ${isK ? `<div><label class="block text-[11px] font-bold text-slate-500">Bloques</label><input data-f="blocks" type="number" min="0" step="any" value="${r.blocksEquivalent || 0}" class="${inp}"></div>` : ''}
                            <div><label class="block text-[11px] font-bold text-slate-500">Precio ${isK ? 'por kilo' : 'por und.'}</label><input data-f="price" type="number" min="0" step="any" value="${r.price}" class="${inp}"></div>
                        </div>
                    </div>`;
                }).join('');
                refresh();
            };
            box.addEventListener('input', (ev) => {
                const wrap = ev.target.closest('[data-row]'); if (!wrap) return;
                const r = rows[Number(wrap.dataset.row)]; const f = ev.target.dataset.f;
                if (f === 'qty') { const v = parseNumericInput(ev.target.value); if (r.saleType === 'kilos') r.kilos = v; else r.units = v; }
                else if (f === 'blocks') r.blocksEquivalent = parseNumericInput(ev.target.value);
                else if (f === 'price') r.price = parseNumericInput(ev.target.value);
                else if (f === 'remove') { r.remove = ev.target.checked; draw(); return; }
                refresh();
            });
            document.getElementById('ed-add').addEventListener('change', (ev) => {
                const p = state.products.find(x => String(x.id) === ev.target.value);
                ev.target.value = '';
                if (!p) return;
                const cl = state.clients.find(c => String(c.id) === document.getElementById('ed-client').value);
                const isK = p.saleType === 'kilos';
                rows.push({ id: p.id, name: p.name, saleType: p.saleType, price: getClientPrice(cl, p), basePrice: getBasePrice(p),
                    kilos: isK ? 1 : 0, blocksEquivalent: 0, units: isK ? 0 : 1, remove: false });
                draw();
            });
            recEl.addEventListener('input', refresh);
            document.getElementById('ed-paid-all').addEventListener('click', () => {
                const same = currentClient && String(document.getElementById('ed-client').value) === String(currentClient.id);
                const ps = same ? (entry.payDebts || []).reduce((acc, p) => acc + (Number(p.amount) || 0), 0) : 0;
                recEl.value = Math.max(0, totals().net) + ps; refresh();
            });
            document.getElementById('ed-fiado-all').addEventListener('click', () => { recEl.value = 0; refresh(); });
            draw();
        },
        onConfirm: (setError) => {
            const live = rows.filter(r => !r.remove);
            if (!live.length) { setError('La venta debe tener al menos un producto. Si quieres borrarla toda, usa "Anular".'); return false; }
            for (const r of live) {
                const q = r.saleType === 'kilos' ? Number(r.kilos) : Number(r.units);
                if (!(q > 0)) { setError(`Revisa la cantidad de "${r.name}": debe ser mayor a 0.`); return false; }
                if (!(Number(r.price) > 0)) { setError(`Revisa el precio de "${r.name}": debe ser mayor a $0.`); return false; }
            }
            const clientId = document.getElementById('ed-client').value;
            if (!state.clients.find(c => String(c.id) === String(clientId))) { setError('Elige el comprador.'); return false; }
            let sub = 0, dev = 0;
            live.forEach(r => { const raw = (r.saleType === 'kilos' ? r.kilos : r.units) * r.price; if (r.isReturn) dev += raw; else sub += raw; });
            if (Math.round(sub) - Math.round(dev) < 0) { setError('La devolución es mayor que la venta. Revisa los valores.'); return false; }
            const need = {};
            live.forEach(r => { const o = need[r.id] = need[r.id] || { kilos: 0, units: 0, blocks: 0 }; o.kilos += Number(r.kilos) || 0; o.units += Number(r.units) || 0; o.blocks += Number(r.blocksEquivalent) || 0; });
            for (const id of Object.keys(need)) {
                const p = state.products.find(x => String(x.id) === id); if (!p) continue;
                const back = restored[id] || { kilos: 0, units: 0 };
                const have = p.saleType === 'kilos' ? (p.kilos || 0) + back.kilos : (p.stockUnits || 0) + back.units;
                const want = p.saleType === 'kilos' ? need[id].kilos : need[id].units;
                if (want > have + 1e-9) { setError(`No hay stock suficiente de "${p.name}": hay ${Math.round(have * 100) / 100} y pides ${want}.`); return false; }
                if (p.saleType === 'kilos') {
                    const haveB = (p.blocks || 0) + (back.blocks || 0);
                    if (need[id].blocks > haveB + 1e-9) { setError('No hay bloques suficientes de "' + p.name + '": hay ' + (Math.round(haveB * 100) / 100) + ' y pides ' + need[id].blocks + '.'); return false; }
                }
            }
            return {
                clientId, paymentMethod: document.getElementById('ed-method').value,
                received: parseNumericInput(document.getElementById('ed-received').value), rows: live
            };
        }
    }).then(res => (res === false ? null : res));
}

async function editSale(saleId) {
    const entry = state.salesHistory.find(x => x.id === saleId);
    if (!entry) return;
    if (entry.isAbono) return editAbono(entry);

    if (!entry.txId) {
        await appAlert('Esta es una venta de una versión muy antigua de la app y no se puede modificar de forma segura. Anúlala y vuelve a registrarla en Ventas (POS).', { title: 'Venta Antigua', tone: 'amber' });
        return;
    }
    const debt = state.clientDebts.find(d => d.txId === entry.txId);
    if (debt && debt.paidAmount > 0) {
        await appAlert('Esta venta quedó fiada y ya tiene abonos posteriores. Anula primero esos abonos, modifica la venta y vuelve a registrar el abono.', { title: 'Venta con Abonos Posteriores', tone: 'amber' });
        return;
    }

    const res = await openEditSaleDialog(entry);
    if (!res) return;

    const snapshot = {
        salesHistory: deepClone(state.salesHistory), clientDebts: deepClone(state.clientDebts), products: deepClone(state.products),
        returnsLog: deepClone(state.returnsLog), expenses: deepClone(state.expenses)
    };
    const client = state.clients.find(c => String(c.id) === String(res.clientId));
    const base = { txId: entry.txId, date: entry.date, rawDate: entry.rawDate, seller: entry.seller, sellerName: entry.sellerName };
    const items = res.rows.map(r => {
        const { remove, ...it } = r;
        const isK = it.saleType === 'kilos';
        return { ...it, kilos: isK ? Number(it.kilos) : 0, units: isK ? 0 : Number(it.units), blocksEquivalent: isK ? (Number(it.blocksEquivalent) || 0) : 0, price: Number(it.price) };
    });
    try {
        const insertAt = revertSaleGroup(entry);
        commitSale({ base, client, paymentMethod: res.paymentMethod, items, dineroRecibido: res.received, insertAt, payDebts: entry.payDebts || [] });
    } catch (err) {
        console.error('No se pudo modificar la venta:', err);
        Object.keys(snapshot).forEach(k => { state[k] = snapshot[k]; });
        await appAlert('No se pudo modificar la venta y todo quedó como estaba. Inténtalo de nuevo.', { title: 'Sin Cambios', tone: 'red' });
        return;
    }
    saveData();
    refreshMoneyViews();
    showToast('Venta modificada');
}

async function editAbono(entry) {
    const debt = findDebtForAbono(entry);
    if (!debt) {
        await appAlert('No se encontró la factura de este abono, por eso no se puede modificar de forma segura. Anula el abono y regístralo de nuevo desde Cuentas por Cobrar.', { title: 'Abono Sin Factura', tone: 'amber' });
        return;
    }
    const maxAmount = Math.max(0, (debt.totalAmount || 0) - (debt.paidAmount || 0)) + (entry.total || 0);
    const inp = 'w-full px-4 py-3 rounded-xl border-2 border-slate-300 focus:border-sky-600 focus:outline-none text-lg font-mono font-bold bg-slate-50';
    const res = await showCustomDialog({
        title: 'Modificar abono', tone: 'sky', badgeText: 'CORREGIR ABONO',
        message: `${entry.clientName}\nFactura: ${debt.concept}\nSe puede abonar hasta $${maxAmount.toLocaleString('es-CO')}.`,
        fieldsHtml: `<div><label for="ed-ab-amount" class="block text-xs font-black text-slate-700 uppercase mb-1">Valor del abono ($)</label><input id="ed-ab-amount" type="number" min="1" step="any" value="${entry.total}" class="${inp}"></div>
            <div><label for="ed-ab-method" class="block text-xs font-black text-slate-700 uppercase mb-1">Método de pago</label>
            <select id="ed-ab-method" class="${inp}"><option value="Efectivo"${entry.paymentMethod === 'Efectivo' ? ' selected' : ''}>Efectivo</option><option value="Nequi"${entry.paymentMethod === 'Nequi' ? ' selected' : ''}>Nequi</option></select></div>`,
        showCancel: true, confirmText: 'Guardar cambios',
        onConfirm: (setError) => {
            const amount = parseNumericInput(document.getElementById('ed-ab-amount').value);
            if (!(amount > 0)) { setError('El abono debe ser mayor a $0.'); return false; }
            if (amount > maxAmount + 1e-9) { setError(`El abono no puede pasar de $${maxAmount.toLocaleString('es-CO')} (lo que se debe de esa factura).`); return false; }
            return { amount, method: document.getElementById('ed-ab-method').value };
        }
    });
    if (!res) return;
    reverseDebtPayment(debt, entry.total);
    debt.paidAmount = Math.min(debt.totalAmount, (debt.paidAmount || 0) + res.amount);
    debt.status = debt.paidAmount >= debt.totalAmount ? 'pagado' : 'pendiente';
    entry.total = res.amount;
    entry.paymentMethod = res.method;
    if (entry.items && entry.items[0]) entry.items[0].price = res.amount;
    if (!entry.debtId) entry.debtId = debt.id;
    saveData();
    refreshMoneyViews();
    showToast('Abono modificado');
}

// ---------- Cierre del día (se imprime igual que la tirilla de ventas) ----------
let lastDayClosing = null;

function buildDayClosing(day) {
    const same = raw => toISODate(raw) === day;
    const sales = [], abonos = [];
    const perClient = {};
    let vendido = 0, fiado = 0, devol = 0, efectivo = 0, nequi = 0, abonosTot = 0;

    [...state.salesHistory].reverse().forEach(s => {
        if (!same(s.rawDate || s.date)) return;
        if (s.isAbono) {
            abonos.push({ client: s.clientName, amount: s.total || 0, method: s.paymentMethod, note: (s.items && s.items[0] && s.items[0].name) || '' });
            if (s.total > 0) abonosTot += s.total;
        } else {
            const venta = (s.totalVentaOriginal != null) ? s.totalVentaOriginal : ((s.total || 0) + (s.fiado || 0));
            sales.push({
                client: s.clientName, method: s.paymentMethod, seller: s.sellerName || '',
                detail: (s.items || []).map(describeItem).join(' | '),
                venta, cobrado: s.total || 0, fiado: s.fiado || 0
            });
            vendido += venta; fiado += s.fiado || 0; devol += s.totalDevoluciones || 0;
            const c = perClient[s.clientName] = perClient[s.clientName] || { venta: 0, cobrado: 0, fiado: 0 };
            c.venta += venta; c.cobrado += s.total || 0; c.fiado += s.fiado || 0;
        }
        if (s.total > 0) { if (s.paymentMethod === 'Nequi') nequi += s.total; else efectivo += s.total; }
    });

    const gastos = [], pagosLeche = [];
    let gastosEf = 0, gastosNq = 0;
    state.expenses.forEach(e => {
        if (!same(e.date) || e.deductedInInvoice) return;
        const isMilk = e.paymentId || String(e.name || '').startsWith('Pago Quincena Leche');
        (isMilk ? pagosLeche : gastos).push({ name: e.name, amount: e.amount || 0 });
        if (e.method === 'Nequi') gastosNq += e.amount || 0; else gastosEf += e.amount || 0;
    });
    const sumList = l => l.reduce((a, x) => a + x.amount, 0);
    const long = new Date(day + 'T12:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return {
        company: String(state.companyName || '').toUpperCase(), day, long, sales, abonos, perClient,
        vendido, fiado, devol, efectivo, nequi, abonosTot, cobrado: efectivo + nequi,
        gastos, pagosLeche, totalGastos: sumList(gastos), totalPagosLeche: sumList(pagosLeche),
        efectivoEsperado: efectivo - gastosEf, nequiEsperado: nequi - gastosNq
    };
}

function cierreMoney(n) { return `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n || 0)).toLocaleString('es-CO')}`; }

function renderCierreHtml(d) {
    const m = cierreMoney;
    const dash = '<div class="border-t border-dashed border-slate-400"></div>';
    const row = (l, r, cls = '') => `<div class="flex justify-between gap-2 ${cls}"><span>${esc(l)}</span><span class="font-bold text-right">${esc(r)}</span></div>`;
    const salesHtml = d.sales.length ? d.sales.map(s => `
        <div class="py-1.5 border-b border-slate-100">
            <div class="flex justify-between gap-2"><b>${esc(s.client)}</b><b>${m(s.venta)}</b></div>
            <div class="text-[11px] text-slate-600">${esc(s.detail)}</div>
            <div class="text-[11px] text-slate-600">${esc(s.method)}${s.seller ? ' · ' + esc(s.seller) : ''} · cobrado ${m(s.cobrado)}${s.fiado > 0 ? ' · <b>fiado ' + m(s.fiado) + '</b>' : ''}</div>
        </div>`).join('') : '<p class="text-slate-500">No hubo ventas este día.</p>';
    const clients = Object.entries(d.perClient);
    const clientsHtml = clients.length ? clients.map(([n, c]) => row(n, m(c.venta) + (c.fiado > 0 ? ` (fiado ${m(c.fiado)})` : ''))).join('') : '';
    const abonosHtml = d.abonos.length ? d.abonos.map(a => row(`${a.client} (${a.method})`, m(a.amount))).join('') : '';
    const gastosHtml = d.gastos.length ? d.gastos.map(g => row(g.name, '-' + m(g.amount))).join('') : '';
    const lecheHtml = d.pagosLeche.length ? d.pagosLeche.map(g => row(g.name, '-' + m(g.amount))).join('') : '';
    return `
        <div class="text-center pb-2">
            <h4 class="font-black text-base uppercase cz-big">${esc(d.company)}</h4>
            <p class="font-bold">CIERRE DEL DÍA</p>
            <p class="text-[11px] text-slate-600">${esc(d.long)}</p>
        </div>
        ${dash}
        <p class="font-black uppercase">Ventas del día</p>
        ${salesHtml}
        ${clientsHtml ? dash + '<p class="font-black uppercase">Total por cliente</p>' + clientsHtml : ''}
        ${abonosHtml ? dash + '<p class="font-black uppercase">Abonos recibidos</p>' + abonosHtml : ''}
        ${dash}
        <p class="font-black uppercase">Resumen</p>
        ${row('Total vendido', m(d.vendido), 'cz-big')}
        ${d.devol > 0 ? row('(incluye devoluciones)', '-' + m(d.devol)) : ''}
        ${row('Cobrado en efectivo', m(d.efectivo))}
        ${row('Cobrado por Nequi', m(d.nequi))}
        ${d.abonosTot > 0 ? row('(incluye abonos de deudas)', m(d.abonosTot)) : ''}
        ${row('Quedó fiado', m(d.fiado))}
        ${gastosHtml || lecheHtml ? dash : ''}
        ${gastosHtml ? '<p class="font-black uppercase">Gastos del día</p>' + gastosHtml : ''}
        ${lecheHtml ? '<p class="font-black uppercase">Pagos de leche</p>' + lecheHtml : ''}
        ${dash}
        ${row('Gastos y pagos', '-' + m(d.totalGastos + d.totalPagosLeche))}
        <div class="flex justify-between font-black text-sm cz-big"><span>EFECTIVO EN CAJA</span><span>${m(d.efectivoEsperado)}</span></div>
        <div class="flex justify-between font-black text-sm cz-big"><span>EN NEQUI</span><span>${m(d.nequiEsperado)}</span></div>
        ${dash}
        <p class="text-center text-[11px] text-slate-500">Efectivo en caja = efectivo cobrado − gastos del día.</p>`;
}

// Texto para la impresora de tirilla (RawBT en Android) y para WhatsApp
function cierreTicketText(d, wide) {
    const W = wide || (getTicketWidth() === '80' ? 48 : 32);
    const line = '-'.repeat(W);
    const m = n => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n || 0)).toLocaleString('es-CO')}`;
    const lr = (l, r) => { l = String(l); r = String(r); const sp = W - l.length - r.length; return sp >= 1 ? l + ' '.repeat(sp) + r : l + '\n' + ' '.repeat(Math.max(0, W - r.length)) + r; };
    const wrap = (t, ind = '  ') => {
        const words = String(t).split(' '); const out = []; let cur = ind;
        words.forEach(w => { if ((cur + w).length > W) { out.push(cur.trimEnd()); cur = ind + w + ' '; } else cur += w + ' '; });
        out.push(cur.trimEnd()); return out.join('\n');
    };
    const c = s => { const pad = Math.max(0, Math.floor((W - s.length) / 2)); return ' '.repeat(pad) + s; };
    let t = '';
    t += c(d.company) + '\n' + c('CIERRE DEL DIA') + '\n' + c(d.long) + '\n' + line + '\n';
    t += 'VENTAS DEL DIA\n';
    if (!d.sales.length) t += '  (sin ventas)\n';
    d.sales.forEach(s => {
        t += lr(s.client, m(s.venta)) + '\n';
        t += wrap(s.detail) + '\n';
        t += wrap(`${s.method} - cobrado ${m(s.cobrado)}${s.fiado > 0 ? ' - FIADO ' + m(s.fiado) : ''}`) + '\n';
    });
    const clients = Object.entries(d.perClient);
    if (clients.length) { t += line + '\nTOTAL POR CLIENTE\n'; clients.forEach(([n, x]) => { t += lr(n, m(x.venta)) + '\n'; }); }
    if (d.abonos.length) { t += line + '\nABONOS RECIBIDOS\n'; d.abonos.forEach(a => { t += lr(`${a.client} (${a.method})`, m(a.amount)) + '\n'; }); }
    t += line + '\nRESUMEN\n';
    t += lr('Total vendido', m(d.vendido)) + '\n';
    if (d.devol > 0) t += lr('(incl. devoluciones)', '-' + m(d.devol)) + '\n';
    t += lr('Cobrado efectivo', m(d.efectivo)) + '\n';
    t += lr('Cobrado Nequi', m(d.nequi)) + '\n';
    if (d.abonosTot > 0) t += lr('(incl. abonos)', m(d.abonosTot)) + '\n';
    t += lr('Quedo fiado', m(d.fiado)) + '\n';
    if (d.gastos.length) { t += line + '\nGASTOS DEL DIA\n'; d.gastos.forEach(g => { t += lr(g.name, '-' + m(g.amount)) + '\n'; }); }
    if (d.pagosLeche.length) { t += line + '\nPAGOS DE LECHE\n'; d.pagosLeche.forEach(g => { t += lr(g.name, '-' + m(g.amount)) + '\n'; }); }
    t += line + '\n';
    t += lr('Gastos y pagos', '-' + m(d.totalGastos + d.totalPagosLeche)) + '\n';
    t += lr('EFECTIVO EN CAJA', m(d.efectivoEsperado)) + '\n';
    t += lr('EN NEQUI', m(d.nequiEsperado)) + '\n';
    t += line + '\n\n\n\n';
    return t;
}

function openCierreDia() {
    const dateInput = document.getElementById('hist-date');
    const day = (dateInput && dateInput.value) || getLocalDateString();
    lastDayClosing = buildDayClosing(day);
    document.getElementById('cierre-printable-area').innerHTML = renderCierreHtml(lastDayClosing);
    const modal = document.getElementById('modal-cierre');
    rememberFocus();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    const btn = modal.querySelector('button');
    if (btn) btn.focus();
}

function closeCierreDia() {
    const modal = document.getElementById('modal-cierre');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    document.body.classList.remove('print-cierre');
    restoreFocus();
}

function printCierre() {
    if (!lastDayClosing) return;
    const isAndroid = /Android/i.test(navigator.userAgent);
    if (isAndroid) {
        const clean = cierreTicketText(lastDayClosing).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        window.location.href = 'rawbt:' + encodeURIComponent(clean);
        return;
    }
    document.body.classList.add('print-cierre');
    const done = () => { document.body.classList.remove('print-cierre'); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
}

function shareCierreDia() {
    if (!lastDayClosing) return;
    const text = '```' + cierreTicketText(lastDayClosing, 34).trim() + '```';
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
}

// ---------- Deuda del negocio (deudas antiguas + leche por pagar − ingresos externos) ----------
const FAR_FUTURE = '9999-12-31';

function monthLabelES(ym) {
    const [y, m] = ym.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString('es-CO', { month: 'long', year: 'numeric' });
}

function addMonthsYM(ym, n) {
    const [y, m] = ym.split('-').map(Number);
    const d = new Date(y, m - 1 + n, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

// Cuánto se debía al terminar el día indicado (incluido)
function bizDebtAt(dayISO) {
    let old = 0, milkAccrued = 0, milkPaid = 0, external = 0;
    (state.bizDebts || []).forEach(d => { if (d.opening || toISODate(d.date) <= dayISO) old += Number(d.amount) || 0; });
    state.dailyMilkLogs.forEach(l => {
        const iso = toISODate(l.date);
        if (iso && iso <= dayISO) milkAccrued += (Number(l.liters) || 0) * getEffectiveMilkPricePerLiter(l);
    });
    state.milkPayments.forEach(p => { if (toISODate(p.date) <= dayISO) milkPaid += Number(p.totalPaid) || 0; });
    (state.extraIncome || []).forEach(x => { if (toISODate(x.date) <= dayISO) external += Number(x.amount) || 0; });
    return { old, milk: milkAccrued - milkPaid, external, total: old + milkAccrued - milkPaid - external };
}

// Lo que pasó con la deuda durante un mes
function bizDebtMonth(ym) {
    const first = `${ym}-01`;
    const last = endOfMonthISO(first);
    const inM = raw => { const i = toISODate(raw); return i >= first && i <= last; };
    const open = bizDebtAt(addDaysISO(first, -1)).total;
    const close = bizDebtAt(last).total;
    let newDebts = 0, milkLiters = 0, milkValue = 0, milkPaid = 0, external = 0;
    (state.bizDebts || []).forEach(d => { if (!d.opening && inM(d.date)) newDebts += Number(d.amount) || 0; });
    state.dailyMilkLogs.forEach(l => { if (inM(l.date)) { milkLiters += Number(l.liters) || 0; milkValue += (Number(l.liters) || 0) * getEffectiveMilkPricePerLiter(l); } });
    state.milkPayments.forEach(p => { if (inM(p.date)) milkPaid += Number(p.totalPaid) || 0; });
    (state.extraIncome || []).forEach(x => { if (inM(x.date)) external += Number(x.amount) || 0; });
    const up = newDebts + milkValue, down = milkPaid + external;
    return { ym, open, close, newDebts, milkLiters: Math.round(milkLiters * 10) / 10, milkValue, milkPaid, external, up, down, change: close - open };
}

function explainBizDebtMonth(r) {
    const m = n => `$${Math.round(Math.abs(n)).toLocaleString('es-CO')}`;
    const li = (txt, cls) => `<li class="${cls}">${txt}</li>`;
    const ups = [], downs = [];
    if (r.milkValue > 0) ups.push(li(`Se recibió leche por ${m(r.milkValue)} (${r.milkLiters.toLocaleString('es-CO')} litros) que aún se debe pagar.`, 'text-red-700'));
    if (r.newDebts > 0) ups.push(li(`Se registraron deudas nuevas por ${m(r.newDebts)}.`, 'text-red-700'));
    if (r.milkPaid > 0) downs.push(li(`Pagaste leche a proveedores por ${m(r.milkPaid)}.`, 'text-emerald-700'));
    if (r.external > 0) downs.push(li(`Entró dinero externo por ${m(r.external)} que se descontó de la deuda.`, 'text-emerald-700'));
    let head;
    if (Math.abs(r.change) < 0.5) head = `<b>La deuda no cambió en ${monthLabelES(r.ym)}</b> (${m(r.close)}).`;
    else if (r.change > 0) head = `<b class="text-red-700">La deuda AUMENTÓ ${m(r.change)} en ${monthLabelES(r.ym)}</b> (de ${m(r.open)} a ${m(r.close)}).`;
    else head = `<b class="text-emerald-700">La deuda DISMINUYÓ ${m(r.change)} en ${monthLabelES(r.ym)}</b> (de ${m(r.open)} a ${m(r.close)}).`;
    let why = '';
    if (r.change > 0.5) why = `<p class="mt-1 font-semibold">¿Por qué aumentó?</p><ul class="list-disc pl-5">${ups.join('') || li('Por ajustes en los registros de leche.', 'text-slate-600')}</ul>`
        + (downs.length ? `<p class="mt-1 font-semibold">Lo que ayudó a bajarla:</p><ul class="list-disc pl-5">${downs.join('')}</ul>` : '<p class="mt-1 text-slate-600">Este mes no hubo pagos de leche ni ingresos externos que la bajaran.</p>');
    else if (r.change < -0.5) why = `<p class="mt-1 font-semibold">¿Por qué disminuyó?</p><ul class="list-disc pl-5">${downs.join('') || li('Por ajustes en los registros de leche.', 'text-slate-600')}</ul>`
        + (ups.length ? `<p class="mt-1 font-semibold">Lo que la subió (y frenó la baja):</p><ul class="list-disc pl-5">${ups.join('')}</ul>` : '');
    else if (ups.length || downs.length) why = `<p class="mt-1">Lo que subió y lo que bajó se compensó:</p><ul class="list-disc pl-5">${ups.join('')}${downs.join('')}</ul>`;
    return head + why;
}

function renderBizDebt(selectedMonth) {
    const card = document.getElementById('biz-debt-card');
    if (!card) return;
    const m = n => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n || 0)).toLocaleString('es-CO')}`;
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.innerText = v; };
    const now = bizDebtAt(FAR_FUTURE);
    set('biz-debt-total', m(now.total));
    set('biz-debt-old', m(now.old));
    set('biz-debt-milk', m(now.milk));
    set('biz-debt-external', '-' + m(now.external));

    const month = selectedMonth || getLocalDateString().slice(0, 7);
    const explain = document.getElementById('biz-debt-explain');
    if (explain) explain.innerHTML = explainBizDebtMonth(bizDebtMonth(month));

    // Meses: desde el primer movimiento hasta el mes consultado (máx. 12)
    const dates = [
        ...(state.bizDebts || []).filter(d => !d.opening).map(d => toISODate(d.date)),
        ...(state.extraIncome || []).map(x => toISODate(x.date)),
        ...state.dailyMilkLogs.map(l => toISODate(l.date)),
        ...state.milkPayments.map(p => toISODate(p.date))
    ].filter(Boolean).sort();
    let start = dates.length ? dates[0].slice(0, 7) : month;
    if (start > month) start = month;
    let from = start;
    while (from < addMonthsYM(month, -11)) from = addMonthsYM(from, 1);
    const body = document.getElementById('biz-debt-months-body');
    if (body) {
        let html = '';
        for (let ym = month; ym >= from; ym = addMonthsYM(ym, -1)) {
            const r = bizDebtMonth(ym);
            const trend = Math.abs(r.change) < 0.5 ? '<span class="text-slate-500 font-bold">= Igual</span>'
                : (r.change > 0 ? `<span class="text-red-700 font-black">▲ Subió ${m(r.change)}</span>` : `<span class="text-emerald-700 font-black">▼ Bajó ${m(-r.change)}</span>`);
            html += `<tr class="border-b border-slate-100 ${ym === month ? 'bg-amber-50/60' : ''}">
                <td class="py-2 px-3 font-bold">${esc(monthLabelES(ym))}</td>
                <td class="py-2 px-3 text-right font-mono">${m(r.open)}</td>
                <td class="py-2 px-3 text-right font-mono text-red-600">+${m(r.up)}</td>
                <td class="py-2 px-3 text-right font-mono text-emerald-700">-${m(r.down)}</td>
                <td class="py-2 px-3 text-right font-mono font-black">${m(r.close)}</td>
                <td class="py-2 px-3 text-xs">${trend}</td></tr>`;
        }
        body.innerHTML = html;
    }

    const debtsBox = document.getElementById('biz-debts-list');
    if (debtsBox) {
        const list = (state.bizDebts || []).slice().sort((a, b) => (b.id || 0) - (a.id || 0));
        debtsBox.innerHTML = list.length ? list.map(d => `
            <div class="flex items-center justify-between gap-2 rounded-lg border border-amber-100 bg-amber-50/50 px-3 py-2">
                <div class="min-w-0"><p class="font-bold text-sm text-slate-800 truncate">${esc(d.creditor || 'Deuda')}</p>
                    <p class="text-[11px] text-slate-500">${esc(d.opening ? 'Ya existía antes de la app' : d.date)}${d.note ? ' · ' + esc(d.note) : ''}</p></div>
                <div class="flex items-center gap-2 flex-none"><b class="font-mono text-amber-800 text-sm">${m(d.amount)}</b>
                    <button type="button" onclick="deleteBizDebt(${d.id})" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1 rounded-lg">Eliminar</button></div>
            </div>`).join('') : '<p class="text-sm text-slate-400">Aún no has agregado deudas antiguas.</p>';
    }
    const extraBox = document.getElementById('biz-extra-list');
    if (extraBox) {
        const list = (state.extraIncome || []).slice().sort((a, b) => (b.id || 0) - (a.id || 0));
        extraBox.innerHTML = list.length ? list.map(x => `
            <div class="flex items-center justify-between gap-2 rounded-lg border border-sky-100 bg-sky-50/50 px-3 py-2">
                <div class="min-w-0"><p class="font-bold text-sm text-slate-800 truncate">${esc(x.note || 'Ingreso externo')}</p>
                    <p class="text-[11px] text-slate-500">${esc(x.date)}</p></div>
                <div class="flex items-center gap-2 flex-none"><b class="font-mono text-sky-800 text-sm">+${m(x.amount)}</b>
                    <button type="button" onclick="deleteExtraIncome(${x.id})" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1 rounded-lg">Eliminar</button></div>
            </div>`).join('') : '<p class="text-sm text-slate-400">Aún no has registrado ingresos externos.</p>';
    }
}

async function addBizDebt() {
    const inp = 'w-full px-4 py-3 rounded-xl border-2 border-slate-300 focus:border-amber-600 focus:outline-none text-base font-bold bg-slate-50';
    const res = await showCustomDialog({
        title: 'Agregar deuda antigua', tone: 'amber', badgeText: 'DEUDA DEL NEGOCIO',
        message: 'Registra lo que ya debías antes de usar la app (o una deuda nueva). Se suma a la deuda total y se arrastra de mes en mes hasta que la pagues.',
        fieldsHtml: `
            <div><label for="bd-creditor" class="block text-xs font-black text-slate-700 uppercase mb-1">¿A quién se le debe?</label><input id="bd-creditor" type="text" placeholder="Ej: Proveedor de leche, banco, préstamo" class="${inp}"></div>
            <div><label for="bd-amount" class="block text-xs font-black text-slate-700 uppercase mb-1">Valor de la deuda ($)</label><input id="bd-amount" type="number" min="1" step="any" class="${inp} font-mono"></div>
            <div><label for="bd-note" class="block text-xs font-black text-slate-700 uppercase mb-1">Nota (opcional)</label><input id="bd-note" type="text" class="${inp}"></div>
            <label class="flex items-start gap-2.5 bg-slate-50 border border-slate-200 rounded-xl p-3 cursor-pointer">
                <input id="bd-opening" type="checkbox" checked class="mt-1 w-4 h-4 accent-amber-600">
                <span class="text-xs font-bold text-slate-700">Ya existía antes de usar la app (cuenta como saldo inicial y no como aumento del mes).</span>
            </label>
            <div id="bd-date-wrap" class="hidden"><label for="bd-date" class="block text-xs font-black text-slate-700 uppercase mb-1">Fecha de la deuda</label><input id="bd-date" type="date" value="${getLocalDateString()}" class="${inp} font-mono"></div>`,
        showCancel: true, confirmText: 'Guardar deuda',
        onRender: () => {
            const chk = document.getElementById('bd-opening');
            chk.addEventListener('change', () => document.getElementById('bd-date-wrap').classList.toggle('hidden', chk.checked));
            document.getElementById('bd-creditor').focus();
        },
        onConfirm: (setError) => {
            const amount = parseNumericInput(document.getElementById('bd-amount').value);
            const creditor = document.getElementById('bd-creditor').value.trim();
            if (!creditor) { setError('Escribe a quién se le debe.'); return false; }
            if (!(amount > 0)) { setError('El valor debe ser mayor a $0.'); return false; }
            const opening = document.getElementById('bd-opening').checked;
            const date = opening ? getLocalDateString() : (document.getElementById('bd-date').value || getLocalDateString());
            return { creditor, amount, note: document.getElementById('bd-note').value.trim(), opening, date };
        }
    });
    if (!res) return;
    state.bizDebts.push({ id: Date.now(), ...res });
    saveData();
    renderMonthlyBalance();
    showToast(`Deuda de $${res.amount.toLocaleString('es-CO')} agregada`);
}

async function addExtraIncome() {
    const inp = 'w-full px-4 py-3 rounded-xl border-2 border-slate-300 focus:border-sky-600 focus:outline-none text-base font-bold bg-slate-50';
    const res = await showCustomDialog({
        title: 'Ingreso externo', tone: 'sky', badgeText: 'DINERO QUE LLEGÓ',
        message: 'Dinero que te llegó por fuera de las ventas (aporte, préstamo, venta de algo, etc.). Se descuenta automáticamente de la deuda del negocio.',
        fieldsHtml: `
            <div><label for="ei-amount" class="block text-xs font-black text-slate-700 uppercase mb-1">Valor ($)</label><input id="ei-amount" type="number" min="1" step="any" class="${inp} font-mono"></div>
            <div><label for="ei-note" class="block text-xs font-black text-slate-700 uppercase mb-1">¿De dónde llegó? (opcional)</label><input id="ei-note" type="text" placeholder="Ej: Aporte del socio" class="${inp}"></div>
            <div><label for="ei-date" class="block text-xs font-black text-slate-700 uppercase mb-1">Fecha</label><input id="ei-date" type="date" value="${getLocalDateString()}" class="${inp} font-mono"></div>`,
        showCancel: true, confirmText: 'Guardar y descontar',
        onConfirm: (setError) => {
            const amount = parseNumericInput(document.getElementById('ei-amount').value);
            if (!(amount > 0)) { setError('El valor debe ser mayor a $0.'); return false; }
            return { amount, note: document.getElementById('ei-note').value.trim(), date: document.getElementById('ei-date').value || getLocalDateString() };
        }
    });
    if (!res) return;
    state.extraIncome.push({ id: Date.now(), ...res });
    saveData();
    renderMonthlyBalance();
    showToast(`Ingreso externo de $${res.amount.toLocaleString('es-CO')} descontado de la deuda`);
}

async function deleteBizDebt(id) {
    const d = (state.bizDebts || []).find(x => x.id === id);
    if (!d) return;
    const ok = await appConfirm(`¿Eliminar la deuda con ${d.creditor || 'este acreedor'} por $${(d.amount || 0).toLocaleString('es-CO')}?\n\nLa deuda total baja ese valor.`, { title: 'Eliminar Deuda', tone: 'red', confirmText: 'Sí, Eliminar' });
    if (!ok) return;
    state.bizDebts = state.bizDebts.filter(x => x.id !== id);
    saveData();
    renderMonthlyBalance();
}

async function deleteExtraIncome(id) {
    const x = (state.extraIncome || []).find(v => v.id === id);
    if (!x) return;
    const ok = await appConfirm(`¿Eliminar este ingreso externo de $${(x.amount || 0).toLocaleString('es-CO')}?\n\nLa deuda total vuelve a subir ese valor.`, { title: 'Eliminar Ingreso Externo', tone: 'red', confirmText: 'Sí, Eliminar' });
    if (!ok) return;
    state.extraIncome = state.extraIncome.filter(v => v.id !== id);
    saveData();
    renderMonthlyBalance();
}

window.editSale = editSale;
window.openCierreDia = openCierreDia;
window.closeCierreDia = closeCierreDia;
window.printCierre = printCierre;
window.shareCierreDia = shareCierreDia;
window.clearExpenseFilter = clearExpenseFilter;
window.clearProductionFilter = clearProductionFilter;
window.renderProductionHistory = renderProductionHistory;
window.renderExpensesTable = renderExpensesTable;
window.addBizDebt = addBizDebt;
window.addExtraIncome = addExtraIncome;
window.deleteBizDebt = deleteBizDebt;
window.deleteExtraIncome = deleteExtraIncome;

// ===================== v18: PAGAR FACTURAS ANTERIORES AL VENDER =====================
let posPay = {};   // { [idFactura]: valor que el cliente paga hoy de esa factura }

function getPosPayPlan() {
    const client = getSelectedClient();
    if (!client) return [];
    return getPendingDebts(client)
        .filter(d => posPay[d.id] !== undefined)
        .map(d => {
            const saldo = d.totalAmount - d.paidAmount;
            const amount = Math.min(saldo, Math.max(0, Number(posPay[d.id]) || 0));
            return { debt: d, amount, saldo };
        })
        .filter(p => p.amount > 0);
}

function getPosPayTotal() {
    return getPosPayPlan().reduce((acc, p) => acc + p.amount, 0);
}

function clientPendingTotal(client) {
    return state.clientDebts
        .filter(d => String(d.clientId) === String(client.id))
        .reduce((acc, d) => acc + Math.max(0, d.totalAmount - d.paidAmount), 0);
}

function renderPrevInvoices() {
    const box = document.getElementById('prev-invoices-box');
    if (!box) return;
    const client = getSelectedClient();
    const debts = client ? getPendingDebts(client) : [];
    Object.keys(posPay).forEach(k => { if (!debts.some(d => String(d.id) === k)) delete posPay[k]; });
    if (!debts.length) { box.classList.add('hidden'); box.innerHTML = ''; return; }

    const m = n => `$${Math.round(n).toLocaleString('es-CO')}`;
    const totalDebe = debts.reduce((acc, d) => acc + (d.totalAmount - d.paidAmount), 0);
    const rows = debts.map(d => {
        const saldo = d.totalAmount - d.paidAmount;
        const on = posPay[d.id] !== undefined;
        const day = toISODate(d.date) || String(d.date || '');
        return `<div class="flex items-center gap-2 rounded-lg border p-2 ${on ? 'bg-emerald-900/70 border-emerald-500' : 'bg-emerald-950/60 border-emerald-800'}">
            <label class="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
                <input type="checkbox" data-debt="${d.id}" ${on ? 'checked' : ''} onchange="togglePosPay(${d.id}, this.checked)" class="w-4 h-4 accent-emerald-400 shrink-0" aria-label="Pagar la factura del ${esc(fmtDM(day))}">
                <span class="min-w-0">
                    <span class="block text-[11px] font-bold text-white truncate" title="${esc(d.concept)}">${esc(fmtDM(day))} · ${esc(shortText(d.concept, 48))}</span>
                    <span class="block text-[10px] text-amber-200 font-mono">Saldo ${m(saldo)}${d.paidAmount > 0 ? ` (de ${m(d.totalAmount)})` : ''}</span>
                </span>
            </label>
            ${on ? `<input type="number" min="1" max="${saldo}" step="any" value="${posPay[d.id]}" oninput="setPosPayAmount(${d.id}, this.value)" class="w-24 px-2 py-1 rounded-lg bg-emerald-950 border border-emerald-600 text-white text-xs font-mono font-bold text-right" aria-label="Valor que paga de esta factura">` : ''}
        </div>`;
    }).join('');

    box.classList.remove('hidden');
    box.innerHTML = `<div class="rounded-xl border border-amber-500/40 bg-amber-900/25 p-3 space-y-2 mb-3">
        <div class="flex items-center justify-between gap-2">
            <p class="text-[11px] font-black uppercase text-amber-300">Facturas anteriores de ${esc(client.name)}</p>
            <span class="text-[11px] font-mono font-bold text-amber-200">Debe ${m(totalDebe)}</span>
        </div>
        <p class="text-[11px] text-amber-100/80">Marca las que te paga hoy: se descuentan solas y salen en la tirilla junto con la factura de hoy.</p>
        <div class="space-y-1.5">${rows}</div>
        <div class="flex justify-end"><button type="button" onclick="togglePosPayAll()" class="text-[11px] font-bold text-amber-200 underline">Marcar todas / Quitar todas</button></div>
    </div>`;
}

function togglePosPay(debtId, on) {
    const d = state.clientDebts.find(x => x.id === debtId);
    if (on && d) posPay[debtId] = Math.max(0, d.totalAmount - d.paidAmount);
    else delete posPay[debtId];
    renderPrevInvoices();
    calculateChange();
    const box = document.getElementById('prev-invoices-box');
    const cb = box && box.querySelector(`input[data-debt="${debtId}"]`);
    if (cb) cb.focus();
}

function setPosPayAmount(debtId, value) {
    posPay[debtId] = parseFloat(value) || 0;
    calculateChange();
}

function togglePosPayAll() {
    const client = getSelectedClient();
    if (!client) return;
    if (Object.keys(posPay).length) posPay = {};
    else getPendingDebts(client).forEach(d => { posPay[d.id] = Math.max(0, d.totalAmount - d.paidAmount); });
    renderPrevInvoices();
    calculateChange();
}

/* Reparte el dinero recibido: 1) facturas anteriores marcadas (de la más vieja a la más nueva),
   2) la venta de hoy (lo que falte queda fiado), 3) si sobra, abona al resto de deudas y lo demás es cambio. */
function settleMoney({ client, totalVenta, dineroRecibido, payDebts }) {
    let restante = dineroRecibido;
    const abonosAplicados = [];
    const explicit = [];

    const applyTo = (debt, monto, isExplicit) => {
        const saldoAntes = debt.totalAmount - debt.paidAmount;
        debt.paidAmount += monto;
        if (debt.paidAmount >= debt.totalAmount) debt.status = 'pagado';
        restante -= monto;
        abonosAplicados.push({ debt, aplicado: monto, saldoAntes, saldoDespues: Math.max(0, debt.totalAmount - debt.paidAmount) });
        if (isExplicit) explicit.push({ debtId: debt.id, amount: monto });
    };

    const wanted = new Map((payDebts || []).map(p => [p.debtId, Number(p.amount) || 0]));
    state.clientDebts
        .filter(d => wanted.has(d.id) && String(d.clientId) === String(client.id) && d.status === 'pendiente')
        .sort((a, b) => a.id - b.id)
        .forEach(debt => {
            const monto = Math.min(wanted.get(debt.id), debt.totalAmount - debt.paidAmount, restante);
            if (monto > 0) applyTo(debt, monto, true);
        });

    let montoFiado = 0, dineroVenta = 0, cambioReal = 0;
    if (restante < totalVenta) {
        montoFiado = totalVenta - restante;
        dineroVenta = Math.max(0, restante);
        restante = 0;
    } else {
        dineroVenta = totalVenta;
        restante -= totalVenta;
        state.clientDebts
            .filter(d => String(d.clientId) === String(client.id) && d.status === 'pendiente')
            .sort((a, b) => a.id - b.id)
            .forEach(debt => {
                if (restante <= 0) return;
                const monto = Math.min(restante, debt.totalAmount - debt.paidAmount);
                if (monto > 0) applyTo(debt, monto, false);
            });
        cambioReal = restante;
    }

    return {
        abonosAplicados, explicit, montoFiado, dineroVenta, cambioReal,
        abonoADeudas: abonosAplicados.reduce((acc, a) => acc + a.aplicado, 0)
    };
}

function makeAbonoEntry(a, ctx) {
    return {
        ...ctx.seller, id: ctx.id, txId: ctx.txId, debtId: a.debt.id, date: ctx.date, rawDate: ctx.rawDate,
        clientName: ctx.clientName, paymentMethod: ctx.paymentMethod,
        items: [{ name: `Abono a Factura (${a.debt.date} - ${a.debt.concept})`, saleType: 'unidad', units: 1, price: a.aplicado }],
        total: a.aplicado, isAbono: true,
        debtDate: a.debt.date, debtConcept: a.debt.concept, saldoAntes: a.saldoAntes, saldoDespues: a.saldoDespues
    };
}

function receiptAbonoLine(a) {
    return { date: a.debt.date, concept: a.debt.concept, saldoAntes: a.saldoAntes, aplicado: a.aplicado, saldoDespues: a.saldoDespues };
}

window.setDebtFilter = setDebtFilter;
window.renderClientAccountsTable = renderClientAccountsTable;
window.togglePosPay = togglePosPay;
window.setPosPayAmount = setPosPayAmount;
window.togglePosPayAll = togglePosPayAll;
