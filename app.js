// Importar los SDKs necesarios de Firebase (versión modular 13.2.0)
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js";
import { getDatabase, ref, set, get, update, onValue } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-database.js";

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

// Inicializar Firebase y Base de Datos
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// Claves de almacenamiento en Firebase
const DEFAULT_STORAGE_KEY = 'lacteos_app_master_db';
const USERS_REGISTRY_KEY = 'lacteos_users_registry';
const SUPPORT_CONFIG_KEY = 'lacteos_support_config';
const SUPPORT_REPORTS_KEY = 'lacteos_support_reports';
const LOCAL_USERS_CACHE_KEY = 'lacteos_local_users_cache_v4';
const PRIMARY_OWNER_EMAIL = 'ballesterosjunior3@gmail.com';
const DEFAULT_CLIENT_ZONES = ['Ubaté', 'Bogotá', 'Lenguazaque'];
const DEFAULT_SUPPORT_PHONE = '3017101865';

// ===================== CONTROL DE VERSIÓN Y MEJORAS =====================
const APP_VERSION = 'v11';
const APP_CHANGELOG = [
    {
        version: 'v11',
        date: '30 Nov 2026',
        title: 'Mejoras de Lectura, Devoluciones y Soporte Directo',
        items: [
            {
                roles: ['admin', 'conductor'],
                area: 'Ventanas más grandes y privadas',
                text: 'Todos los avisos y formularios ahora aparecen en recuadros grandes, claros y fáciles de leer desde el celular o computador.'
            },
            {
                roles: ['admin', 'conductor'],
                area: 'Aviso automático de mejoras',
                text: 'Cada vez que se publique una mejora en la plataforma, verás un resumen claro al ingresar o tocando el botón "Novedades".'
            },
            {
                roles: ['admin', 'conductor'],
                area: 'Botón de Soporte y Sugerencias',
                text: 'Ahora cuentas con el botón "Soporte" arriba para enviar cualquier consulta, novedad o sugerencia directamente por WhatsApp.'
            },
            {
                roles: ['admin'],
                area: 'Formulario único en POS Ventas',
                text: 'Al vender o registrar una devolución (por kilos, bloques o unidades), ingresas cantidad, precio y tarifa fija en una sola ventana con cálculo en vivo.'
            },
            {
                roles: ['admin'],
                area: 'Devoluciones integradas en factura e inventario',
                text: 'Las devoluciones se descuentan directo en la factura, salen del inventario disponible y quedan registradas automáticamente en Gastos y Balance Mensual.'
            },
            {
                roles: ['admin'],
                area: 'Abonos y edición de litros simplificados',
                text: 'Los abonos a facturas (Efectivo o Nequi) y los ajustes de litros en Acopio ahora se completan en un solo paso.'
            }
        ]
    }
];

let globalSupportPhone = DEFAULT_SUPPORT_PHONE;

// ---------- Utilidades de seguridad, números y fechas ----------
function esc(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function parseNumericInput(raw) {
    if (typeof raw === 'number') return isFinite(raw) ? raw : 0;
    const cleaned = String(raw ?? '').trim().replace(/\s+/g, '').replace(',', '.');
    const num = parseFloat(cleaned);
    return isFinite(num) ? num : 0;
}

function signedMoney(amount) {
    const val = Math.round(Number(amount) || 0);
    if (val < 0) return `-$${Math.abs(val).toLocaleString('es-CO')}`;
    return `$${val.toLocaleString('es-CO')}`;
}

function normalizePhoneCO(raw) {
    const digits = String(raw ?? '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.length === 10 && digits.startsWith('3')) return `57${digits}`;
    if (digits.length === 12 && digits.startsWith('573')) return digits;
    if (digits.length >= 10) return digits;
    return '';
}

function toISODate(raw) {
    const str = String(raw || '').trim();
    let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(str);
    if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    return '';
}

function getLocalDateString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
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

const SYNC_KEYS = [
    'companyName', 'supportPhone', 'clients', 'products', 'productionLogs',
    'salesHistory', 'expenses', 'milkProviders', 'dailyMilkLogs',
    'milkPayments', 'yieldLogs', 'clientDebts', 'returnsLog', 'milkEditLog'
];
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

async function restoreSession() {
    const saved = readValidSession();
    if (!saved) return;
    try {
        const user = await fetchRegisteredUser(saved.email);
        if (!user) { clearSession(); return; }
        enterAuthenticatedSession(user, saved.expiresAt);
    } catch (err) {
        console.warn("No se pudo restaurar la sesión:", err);
    }
}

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
        companyName: 'Lácteos Victoria',
        supportPhone: DEFAULT_SUPPORT_PHONE,
        currentUserRole: 'admin',
        currentUserEmail: null,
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
        cart: []
    };
}

let state = createEmptyAppState();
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
    modal.innerHTML = `
        <div id="cd-card" class="bg-white w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden border-2 border-emerald-600">
            <div id="cd-header" class="bg-emerald-900 p-5 text-white">
                <div class="flex items-center justify-between gap-2 mb-1.5">
                    <span id="cd-company-tag" class="text-[11px] font-black uppercase tracking-wider text-white/80">LÁCTEOS VICTORIA</span>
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
        companyTag.innerText = (state.companyName || 'Lácteos Victoria').toUpperCase();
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
            } else if (ev.key === 'Enter' && document.activeElement?.tagName !== 'TEXTAREA') {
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
            const firstInput = fieldsEl.querySelector('input, select, textarea');
            if (firstInput) {
                firstInput.focus();
                if (firstInput.select && firstInput.tagName === 'INPUT') firstInput.select();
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

// ===================== NOVEDADES DE ACTUALIZACIÓN Y SOPORTE DIRECTO =====================
async function loadGlobalSupportPhone() {
    try {
        const snap = await get(ref(db, `${SUPPORT_CONFIG_KEY}/phone`));
        if (snap.exists() && snap.val()) {
            globalSupportPhone = String(snap.val()).trim();
        } else {
            globalSupportPhone = DEFAULT_SUPPORT_PHONE;
        }
    } catch (_) {
        globalSupportPhone = DEFAULT_SUPPORT_PHONE;
    }
}

function getCurrentActiveModuleLabel() {
    if (!document.getElementById('main-app') || document.getElementById('main-app').classList.contains('hidden')) {
        return 'Pantalla de Inicio de Sesión';
    }
    if (state.currentUserRole === 'conductor') {
        return '4. Acopio de Leche (Conductor)';
    }
    const labels = {
        cuentas: '1. Cuentas por Cobrar',
        ventas: '2. POS Ventas',
        historial: 'Historial Caja',
        inventario: '3. Inventario',
        leche: '4. Acopio de Leche',
        vehiculos: '5. Rendimiento',
        gastos: 'Gastos',
        contabilidad: '6. Balance Mensual'
    };
    for (const key of Object.keys(labels)) {
        const view = document.getElementById(`view-${key}`);
        if (view && !view.classList.contains('hidden')) return labels[key];
    }
    return 'Panel Principal';
}

function openWhatsNewModal(forceShow = false) {
    const role = state.currentUserRole || 'admin';
    const seenKey = `lacteos_seen_version_${role}`;
    try {
        if (!forceShow && localStorage.getItem(seenKey) === APP_VERSION) {
            return;
        }
    } catch (_) {}

    const latest = APP_CHANGELOG[0];
    if (!latest) return;

    const visibleItems = latest.items.filter(item => !item.roles || item.roles.includes(role));
    if (visibleItems.length === 0) return;

    const listHtml = visibleItems.map(item => `
        <div class="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-3.5 space-y-1">
            <p class="text-sm font-black text-emerald-950">✨ ${esc(item.area)}</p>
            <p class="text-sm text-slate-700 font-medium leading-snug">${esc(item.text)}</p>
        </div>
    `).join('');

    const fieldsHtml = `
        <div class="bg-slate-900 text-white rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs">
            <span class="font-bold text-emerald-300 uppercase">Versión ${esc(latest.version.toUpperCase())}</span>
            <span class="font-mono text-slate-300">${esc(latest.date)}</span>
        </div>
        <div class="space-y-2.5">${listHtml}</div>
    `;

    showCustomDialog({
        title: latest.title,
        message: 'Conoce las nuevas mejoras disponibles en tu sistema:',
        tone: 'emerald',
        badgeText: 'NUEVA ACTUALIZACIÓN',
        fieldsHtml,
        showCancel: false,
        confirmText: '¡Entendido, continuar!'
    }).then(() => {
        try { localStorage.setItem(seenKey, APP_VERSION); } catch (_) {}
    });
}

async function openSupportModal() {
    const currentScreen = getCurrentActiveModuleLabel();
    const fieldsHtml = `
        <div class="bg-sky-50 border-2 border-sky-200 rounded-2xl p-3.5 text-xs text-sky-950 font-semibold">
            Si viste algo inusual en la página, tienes una duda o quieres sugerir una mejora, escríbelo aquí para avisar de inmediato por WhatsApp.
        </div>
        <div>
            <label for="cd-sup-type" class="block text-xs font-black text-slate-700 uppercase mb-1">¿Qué deseas reportar?</label>
            <select id="cd-sup-type" class="w-full px-4 py-3 rounded-xl border-2 border-slate-300 focus:border-sky-600 focus:outline-none text-base font-bold bg-slate-50">
                <option value="Novedad en la página">Novedad o comportamiento extraño en la página</option>
                <option value="Sugerencia de mejora">Sugerencia para mejorar la aplicación</option>
                <option value="Ayuda con un registro">Necesito ayuda con un registro o cuenta</option>
            </select>
        </div>
        <div>
            <label for="cd-sup-module" class="block text-xs font-black text-slate-700 uppercase mb-1">Módulo o pantalla donde ocurrió</label>
            <input id="cd-sup-module" type="text" value="${esc(currentScreen)}"
                class="w-full px-4 py-3 rounded-xl border-2 border-slate-300 focus:border-sky-600 focus:outline-none text-base font-bold bg-slate-50">
        </div>
        <div>
            <label for="cd-sup-msg" class="block text-xs font-black text-slate-700 uppercase mb-1">Escribe el detalle completo</label>
            <textarea id="cd-sup-msg" rows="4" placeholder="Ej: Al guardar en Acopio de Leche necesito ayuda con..."
                class="w-full px-4 py-3 rounded-xl border-2 border-slate-300 focus:border-sky-600 focus:outline-none text-base font-medium bg-slate-50"></textarea>
        </div>
    `;

    const result = await showCustomDialog({
        title: 'Soporte y Reporte Directo',
        tone: 'sky',
        badgeText: 'ATENCIÓN Y SOPORTE',
        fieldsHtml,
        showCancel: true,
        confirmText: 'Enviar Aviso por WhatsApp',
        cancelText: 'Cerrar',
        onConfirm: (setError) => {
            const category = document.getElementById('cd-sup-type')?.value || 'Novedad en la página';
            const moduleName = (document.getElementById('cd-sup-module')?.value || currentScreen).trim();
            const message = (document.getElementById('cd-sup-msg')?.value || '').trim();
            if (message.length < 5) {
                setError('Por favor escribe una breve descripción de lo que viste o necesitas.');
                return false;
            }
            return { category, moduleName, message };
        }
    });

    if (!result) return;

    const reportId = Date.now();
    const dateLabel = new Date().toLocaleString('es-CO');
    const report = {
        id: reportId,
        createdAt: new Date().toISOString(),
        dateLabel,
        version: APP_VERSION,
        companyName: state.companyName || 'Lácteos Victoria',
        userEmail: state.currentUserEmail || 'Sin iniciar sesión',
        userRole: state.currentUserRole || 'visitante',
        category: result.category,
        moduleName: result.moduleName,
        message: result.message
    };

    try {
        await set(ref(db, `${SUPPORT_REPORTS_KEY}/${reportId}`), report);
    } catch (_) {}

    const rawPhone = (state.supportPhone || globalSupportPhone || DEFAULT_SUPPORT_PHONE).trim();
    const waPhone = normalizePhoneCO(rawPhone) || `57${DEFAULT_SUPPORT_PHONE}`;

    const waText =
        `*Aviso de Soporte — ${report.companyName}* (${APP_VERSION})\n` +
        `• *Tipo:* ${report.category}\n` +
        `• *Pantalla:* ${report.moduleName}\n` +
        `• *Usuario:* ${report.userEmail} (${report.userRole})\n` +
        `• *Fecha:* ${report.dateLabel}\n\n` +
        `*Mensaje:*\n${report.message}`;

    window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(waText)}`, '_blank');
    await appAlert("Tu mensaje quedó guardado en el buzón y se abrió WhatsApp para enviarlo directo al administrador.", {
        title: "Reporte Listo para Enviar",
        tone: "emerald",
        badgeText: "SOPORTE ENVIADO"
    });
}

async function saveSupportPhone() {
    const input = document.getElementById('modal-support-phone-input');
    if (!input) return;
    const raw = input.value.trim();

    if (!raw || !normalizePhoneCO(raw)) {
        await appAlert("Escribe un número celular válido de 10 dígitos (Ej: 3017101865).", {
            title: "Número No Válido",
            tone: "amber"
        });
        return;
    }

    state.supportPhone = raw;
    saveData();

    if (state.currentUserEmail === PRIMARY_OWNER_EMAIL) {
        globalSupportPhone = raw;
        try {
            await set(ref(db, `${SUPPORT_CONFIG_KEY}/phone`), raw);
        } catch (_) {}
    }

    await appAlert(`Número de soporte guardado (${raw}). Cuando alguien envíe un reporte desde "Soporte", se abrirá WhatsApp hacia este número.`, {
        title: "WhatsApp de Soporte Actualizado",
        tone: "emerald"
    });
}

async function renderAdminSupportInbox() {
    const box = document.getElementById('admin-support-inbox-box');
    const listEl = document.getElementById('admin-support-reports-list');
    if (!box || !listEl) return;

    if (state.currentUserEmail !== PRIMARY_OWNER_EMAIL) {
        box.classList.add('hidden');
        return;
    }

    box.classList.remove('hidden');
    listEl.innerHTML = '<p class="text-xs text-slate-400 py-2">Cargando reportes...</p>';

    try {
        const snap = await get(ref(db, SUPPORT_REPORTS_KEY));
        if (!snap.exists()) {
            listEl.innerHTML = '<p class="text-xs text-slate-400 py-2">No hay reportes pendientes en el buzón.</p>';
            return;
        }
        const reports = Object.values(snap.val() || {}).sort((a, b) => (b.id || 0) - (a.id || 0));
        if (reports.length === 0) {
            listEl.innerHTML = '<p class="text-xs text-slate-400 py-2">No hay reportes pendientes en el buzón.</p>';
            return;
        }
        listEl.innerHTML = reports.slice(0, 15).map(r => `
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs space-y-1">
                <div class="flex items-center justify-between gap-2">
                    <span class="font-bold text-sky-900">${esc(r.category || 'Reporte')}</span>
                    <span class="font-mono text-[10px] text-slate-400">${esc(r.dateLabel || '')}</span>
                </div>
                <p class="text-[11px] font-bold text-slate-600">${esc(r.companyName || '')} · ${esc(r.userEmail || '')} (${esc(r.moduleName || '')})</p>
                <p class="text-slate-800 whitespace-pre-line">${esc(r.message || '')}</p>
            </div>
        `).join('');
    } catch (_) {
        listEl.innerHTML = '<p class="text-xs text-red-500 py-2">No se pudo cargar el buzón sin conexión.</p>';
    }
}

async function clearSupportReports() {
    if (state.currentUserEmail !== PRIMARY_OWNER_EMAIL) return;
    const ok = await appConfirm("¿Vaciar todos los mensajes del buzón de soporte?", {
        title: "Limpiar Buzón de Soporte",
        tone: "red",
        confirmText: "Sí, Vaciar"
    });
    if (!ok) return;
    try {
        await set(ref(db, SUPPORT_REPORTS_KEY), null);
    } catch (_) {}
    renderAdminSupportInbox();
}

// ===================== FORMULARIOS UNIFICADOS (POS, ABONOS, LECHE) =====================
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
               <input id="cd-pos-blocks" type="number" min="0" step="any" value="1"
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
                setError(`Cantidad no válida. El disponible en bodega es ${available} ${unitName}.`);
                return false;
            }
            const blocks = isKilos ? parseNumericInput(document.getElementById('cd-pos-blocks')?.value) : 0;
            if (isKilos && blocks < 0) {
                setError('La cantidad de bloques no puede ser negativa.');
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

// ===================== REGISTRO DE USUARIOS Y SINCRONIZACIÓN FIREBASE =====================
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
            resolvedCompanyName: cleanCompany || 'Lácteos Victoria'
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
        renderClientSelect();
        renderPastDebtClientSelect();
        renderProductsPOS();
        renderInventoryTable();
        renderProductionHistory();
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
    const dbRef = ref(db, workspaceKey);

    unsubscribeWorkspaceListener = onValue(dbRef, (snapshot) => {
        const parsed = snapshot.val();
        if (parsed) {
            let resolvedName = parsed.companyName || accountRecord.companyName || 'Lácteos Victoria';
            if (workspaceKey === DEFAULT_STORAGE_KEY && resolvedName.trim().toLowerCase() === 'pipe') {
                resolvedName = 'Lácteos Victoria';
                set(ref(db, `${DEFAULT_STORAGE_KEY}/companyName`), 'Lácteos Victoria').catch(() => {});
            }

            state.companyName = resolvedName;
            state.supportPhone = parsed.supportPhone || globalSupportPhone || DEFAULT_SUPPORT_PHONE;
            state.clients = parsed.clients || [];
            state.products = parsed.products || [];
            state.productionLogs = parsed.productionLogs || [];
            state.salesHistory = parsed.salesHistory || [];
            state.expenses = parsed.expenses || [];
            state.milkProviders = parsed.milkProviders || [];
            state.dailyMilkLogs = parsed.dailyMilkLogs || [];
            state.milkPayments = parsed.milkPayments || [];
            state.yieldLogs = parsed.yieldLogs || [];
            state.returnsLog = parsed.returnsLog || [];
            state.milkEditLog = parsed.milkEditLog || [];
            state.clientDebts = (parsed.clientDebts || []).map(d => {
                const iso = toISODate(d.date);
                return iso && iso !== d.date ? { ...d, date: iso } : d;
            });
            snapshotSyncState();
        } else {
            const fresh = createEmptyAppState();
            fresh.companyName = accountRecord.companyName || 'Mi Empresa Láctea';
            fresh.supportPhone = globalSupportPhone || DEFAULT_SUPPORT_PHONE;
            fresh.currentUserRole = state.currentUserRole;
            fresh.currentUserEmail = state.currentUserEmail;
            state = fresh;
            snapshotSyncState();
            if (state.currentUserRole === 'admin') {
                saveData(true);
            }
        }
        refreshAllVisibleTables();
    }, (error) => {
        console.error("Error sincronizando con Firebase:", error);
    });
}

function saveData(forceFull = false) {
    if (!currentWorkspaceKey) return;
    const patch = {};
    for (const k of SYNC_KEYS) {
        const serialized = JSON.stringify(state[k] ?? null);
        if (forceFull || serialized !== lastSyncedJSON[k]) {
            patch[k] = state[k] ?? null;
            lastSyncedJSON[k] = serialized;
        }
    }
    if (Object.keys(patch).length === 0) return;

    update(ref(db, currentWorkspaceKey), patch).catch(err => {
        console.error("Error guardando cambios en Firebase:", err);
        for (const k of Object.keys(patch)) delete lastSyncedJSON[k];
    });
}

// ===================== AUTENTICACIÓN Y ROLES =====================
function switchAuthTab(mode) {
    isRegisterMode = (mode === 'register');
    const tabLogin = document.getElementById('tab-login');
    const tabRegister = document.getElementById('tab-register');
    const roleField = document.getElementById('role-selection-field');
    const companyField = document.getElementById('company-name-field');
    const strengthBox = document.getElementById('password-strength-container');
    const authBtn = document.getElementById('auth-btn');

    if (isRegisterMode) {
        tabRegister.className = 'flex-1 py-2 text-sm font-bold rounded-lg transition-all bg-white text-emerald-800 shadow-sm';
        tabLogin.className = 'flex-1 py-2 text-sm font-bold rounded-lg transition-all text-emerald-600 hover:text-emerald-900';
        roleField.classList.remove('hidden');
        companyField.classList.remove('hidden');
        strengthBox.classList.remove('hidden');
        authBtn.innerHTML = '<span>Crear Cuenta Nueva</span><i data-lucide="user-plus" class="w-5 h-5"></i>';
        handleRegisterRoleChange();
    } else {
        tabLogin.className = 'flex-1 py-2 text-sm font-bold rounded-lg transition-all bg-white text-emerald-800 shadow-sm';
        tabRegister.className = 'flex-1 py-2 text-sm font-bold rounded-lg transition-all text-emerald-600 hover:text-emerald-900';
        roleField.classList.add('hidden');
        companyField.classList.add('hidden');
        strengthBox.classList.add('hidden');
        authBtn.innerHTML = '<span>Ingresar al Sistema</span><i data-lucide="arrow-right" class="w-5 h-5"></i>';
    }
    if (window.lucide) window.lucide.createIcons();
}

function handleRegisterRoleChange() {
    const role = document.getElementById('user-role-input').value;
    const label = document.getElementById('company-name-label');
    const input = document.getElementById('company-name-input');
    const hint = document.getElementById('company-name-hint');

    if (role === 'conductor') {
        label.innerText = 'Correo del Dueño / Administrador';
        input.type = 'email';
        input.placeholder = 'Ej: dueno@empresa.com';
        hint.innerText = 'Escribe el correo exacto del dueño para vincular tu ruta a su acopio.';
    } else {
        label.innerText = 'Nombre de tu Empresa / Quesera';
        input.type = 'text';
        input.placeholder = 'Ej: Lácteos Victoria';
        hint.innerText = 'Cada correo de dueño crea una empresa 100% independiente.';
    }
}

function checkPasswordStrength(pwd) {
    const bar = document.getElementById('strength-bar');
    const label = document.getElementById('strength-label');
    if (!bar || !label) return;

    let score = 0;
    if (pwd.length >= 6) score++;
    if (pwd.length >= 9) score++;
    if (/[A-Z]/.test(pwd) && /[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;

    if (score <= 1) {
        bar.className = 'bg-red-500 h-full w-1/4 transition-all duration-300';
        label.className = 'text-red-500 font-bold';
        label.innerText = 'Débil';
    } else if (score === 2) {
        bar.className = 'bg-amber-500 h-full w-2/4 transition-all duration-300';
        label.className = 'text-amber-600 font-bold';
        label.innerText = 'Media';
    } else if (score === 3) {
        bar.className = 'bg-emerald-500 h-full w-3/4 transition-all duration-300';
        label.className = 'text-emerald-600 font-bold';
        label.innerText = 'Fuerte';
    } else {
        bar.className = 'bg-emerald-700 h-full w-full transition-all duration-300';
        label.className = 'text-emerald-800 font-black';
        label.innerText = 'Muy Fuerte';
    }
}

async function handleAuthSubmit(event) {
    event.preventDefault();
    const email = (document.getElementById('email-input').value || '').trim().toLowerCase();
    const password = document.getElementById('password-input').value || '';
    const btn = document.getElementById('auth-btn');

    if (!email || !password) {
        await appAlert("Ingresa tu correo electrónico y contraseña.", { title: "Datos Incompletos", tone: "amber" });
        return;
    }

    const originalHtml = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span>Verificando...</span>';

    try {
        if (isRegisterMode) {
            if (password.length < 6) {
                await appAlert("La contraseña debe tener al menos 6 caracteres.", { title: "Contraseña Muy Corta", tone: "amber" });
                return;
            }

            const existing = await fetchRegisteredUser(email);
            if (existing) {
                await appAlert("Este correo ya está registrado. Cambia a la pestaña 'Iniciar Sesión'.", {
                    title: "Correo Ya Registrado",
                    tone: "amber"
                });
                return;
            }

            const role = document.getElementById('user-role-input').value;
            const extraField = (document.getElementById('company-name-input').value || '').trim();
            const pwdFields = await buildPasswordFields(password);

            let newUserRecord;
            if (role === 'conductor') {
                const ownerEmail = extraField.toLowerCase();
                if (!ownerEmail || !ownerEmail.includes('@')) {
                    await appAlert("Debes escribir el correo electrónico válido del Dueño / Administrador.", {
                        title: "Falta Correo del Dueño",
                        tone: "amber"
                    });
                    return;
                }
                const ownerAccount = await fetchRegisteredUser(ownerEmail);
                if (!ownerAccount || ownerAccount.role !== 'admin') {
                    await appAlert("No se encontró una cuenta de Dueño con ese correo. Verifica que el dueño ya se haya registrado primero.", {
                        title: "Dueño No Encontrado",
                        tone: "amber"
                    });
                    return;
                }
                newUserRecord = {
                    email,
                    role: 'conductor',
                    ownerEmail,
                    workspaceKey: ownerAccount.workspaceKey,
                    companyName: ownerAccount.companyName || 'Lácteos Victoria',
                    ...pwdFields,
                    createdAt: new Date().toISOString()
                };
            } else {
                const { workspaceKey, resolvedCompanyName } = resolveWorkspaceForOwner(email, extraField);
                newUserRecord = {
                    email,
                    role: 'admin',
                    workspaceKey,
                    companyName: resolvedCompanyName,
                    ...pwdFields,
                    createdAt: new Date().toISOString()
                };
            }

            await persistRegisteredUser(newUserRecord);
            const expiresAt = endOfTodayMs();
            saveSession(email, expiresAt);
            enterAuthenticatedSession(newUserRecord, expiresAt);
        } else {
            const userRecord = await fetchRegisteredUser(email);
            if (!userRecord) {
                await appAlert("No existe ninguna cuenta con este correo. Si es tu primera vez, pulsa en 'Registrarse'.", {
                    title: "Cuenta No Encontrada",
                    tone: "amber"
                });
                return;
            }

            const validPwd = await verifyAndUpgradePassword(userRecord, password);
            if (!validPwd) {
                await appAlert("La contraseña ingresada es incorrecta. Inténtalo de nuevo.", {
                    title: "Contraseña Incorrecta",
                    tone: "red"
                });
                return;
            }

            const expiresAt = endOfTodayMs();
            saveSession(email, expiresAt);
            enterAuthenticatedSession(userRecord, expiresAt);
        }
    } catch (err) {
        console.error("Error de autenticación:", err);
        await appAlert(err.message || "Ocurrió un problema conectando con el servidor. Revisa tu conexión a internet.", {
            title: "Error de Conexión",
            tone: "red"
        });
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalHtml;
        if (window.lucide) window.lucide.createIcons();
    }
}

function enterAuthenticatedSession(userRecord, expiresAt) {
    sessionExpiresAt = expiresAt;
    state = createEmptyAppState();
    state.currentUserEmail = userRecord.email;
    state.currentUserRole = userRecord.role || 'admin';
    state.companyName = userRecord.companyName || 'Lácteos Victoria';

    document.getElementById('auth-screen').classList.add('hidden');
    document.getElementById('main-app').classList.remove('hidden');

    const today = getLocalDateString();
    const dateInputs = [
        'past-debt-date', 'hist-date', 'prod-date-entry',
        'daily-milk-date', 'milk-view-date', 'yield-date', 'exp-date-entry'
    ];
    dateInputs.forEach(id => {
        const el = document.getElementById(id);
        if (el && !el.value) el.value = today;
    });
    const monthEl = document.getElementById('balance-month');
    if (monthEl && !monthEl.value) monthEl.value = today.slice(0, 7);

    applyRolePermissions();

    const workspaceKey = userRecord.workspaceKey || getOwnerWorkspaceKey(userRecord.ownerEmail || userRecord.email);
    subscribeToWorkspace(workspaceKey, userRecord);
    updateHeaderDate();
    if (window.lucide) window.lucide.createIcons();

    setTimeout(() => openWhatsNewModal(false), 350);
}

function applyRolePermissions() {
    const isDriver = state.currentUserRole === 'conductor';
    const badge = document.getElementById('header-role-badge');
    const nav = document.getElementById('main-nav-modules');
    const configBtn = document.getElementById('config-btn-top');
    const milkTabs = document.getElementById('milk-tabs-container');
    const milkEditLogBox = document.getElementById('milk-edit-log-box');

    if (isDriver) {
        if (badge) badge.innerText = `Conductor de Ruta (${state.currentUserEmail})`;
        if (nav) nav.classList.add('hidden');
        if (configBtn) configBtn.classList.add('hidden');
        if (milkTabs) milkTabs.classList.add('hidden');
        if (milkEditLogBox) milkEditLogBox.classList.add('hidden');
        switchModule('leche');
        switchMilkTab('registro');
    } else {
        if (badge) badge.innerText = `Administrador (${state.currentUserEmail})`;
        if (nav) nav.classList.remove('hidden');
        if (configBtn) configBtn.classList.remove('hidden');
        if (milkTabs) milkTabs.classList.remove('hidden');
        if (milkEditLogBox) milkEditLogBox.classList.remove('hidden');
        switchModule('cuentas');
    }
}

function logout() {
    if (unsubscribeWorkspaceListener) {
        unsubscribeWorkspaceListener();
        unsubscribeWorkspaceListener = null;
    }
    currentWorkspaceKey = null;
    clearSession();
    state = createEmptyAppState();
    document.getElementById('main-app').classList.add('hidden');
    document.getElementById('auth-screen').classList.remove('hidden');
    document.getElementById('password-input').value = '';
}

function switchModule(moduleName) {
    const modules = ['cuentas', 'ventas', 'historial', 'inventario', 'leche', 'vehiculos', 'gastos', 'contabilidad'];
    modules.forEach(mod => {
        const view = document.getElementById(`view-${mod}`);
        const btn = document.getElementById(`mod-btn-${mod}`);
        if (view) view.classList.toggle('hidden', mod !== moduleName);
        if (btn) {
            if (mod === moduleName) {
                btn.className = 'mod-btn active border-b-2 border-emerald-600 text-emerald-800 font-bold px-4 py-2 text-sm flex items-center space-x-2 whitespace-nowrap bg-emerald-50/50 rounded-t-lg';
            } else {
                btn.className = 'mod-btn text-slate-500 font-medium px-4 py-2 text-sm flex items-center space-x-2 whitespace-nowrap hover:text-emerald-700 transition-colors';
            }
        }
    });

    if (moduleName === 'cuentas') renderClientAccountsTable();
    if (moduleName === 'ventas') { renderClientSelect(); renderProductsPOS(); renderCart(); renderReturnsList(); }
    if (moduleName === 'historial') renderSalesHistory();
    if (moduleName === 'inventario') { renderInventoryTable(); renderProductionHistory(); }
    if (moduleName === 'leche') { renderMilkProvidersSelect(); renderProvidersTable(); renderMilkPaymentsTable(); renderDailyMilkTable(); }
    if (moduleName === 'vehiculos') { onYieldDateChange(); onYieldProductSelectChange(); renderYieldTable(); }
    if (moduleName === 'gastos') renderExpensesTable();
    if (moduleName === 'contabilidad') renderMonthlyBalance();
}

function updateHeaderDate() {
    const el = document.getElementById('current-date');
    if (!el) return;
    const now = new Date();
    el.innerText = now.toLocaleDateString('es-CO', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
}

// ===================== CLIENTES Y POS VENTAS =====================
function getAllClientZones() {
    const setZones = new Set(DEFAULT_CLIENT_ZONES);
    (state.clients || []).forEach(c => {
        if (c.zone && c.zone.trim()) setZones.add(c.zone.trim());
    });
    return Array.from(setZones);
}

function renderClientSelect() {
    const zoneFilter = document.getElementById('client-zone-filter');
    const select = document.getElementById('client-select');
    const datalist = document.getElementById('client-zones-list');
    if (!select) return;

    const zones = getAllClientZones();
    if (zoneFilter) {
        const currentZone = zoneFilter.value;
        zoneFilter.innerHTML = '<option value="">Todas las zonas</option>' +
            zones.map(z => `<option value="${esc(z)}">${esc(z)}</option>`).join('');
        zoneFilter.value = zones.includes(currentZone) ? currentZone : '';
    }
    if (datalist) {
        datalist.innerHTML = zones.map(z => `<option value="${esc(z)}">`).join('');
    }

    const activeZone = zoneFilter ? zoneFilter.value : '';
    const prevSelected = select.value;
    const filtered = (state.clients || []).filter(c => !activeZone || (c.zone || '').trim() === activeZone);

    select.innerHTML = '<option value="">-- Selecciona un comprador registrado --</option>' +
        filtered.map(c => {
            const zoneTag = c.zone ? ` [${esc(c.zone)}]` : '';
            return `<option value="${c.id}">${esc(c.name)}${zoneTag}</option>`;
        }).join('');

    if (filtered.some(c => String(c.id) === String(prevSelected))) {
        select.value = prevSelected;
    }
    onClientSelectChange();
}

function renderPastDebtClientSelect() {
    const select = document.getElementById('past-debt-client-select');
    if (!select) return;
    const prev = select.value;
    select.innerHTML = '<option value="">-- Selecciona cliente --</option>' +
        (state.clients || []).map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
    if ((state.clients || []).some(c => String(c.id) === String(prev))) {
        select.value = prev;
    }
}

function onClientSelectChange() {
    const select = document.getElementById('client-select');
    const banner = document.getElementById('client-debt-banner');
    if (!select || !banner) return;

    const clientId = select.value;
    if (!clientId) {
        banner.classList.add('hidden');
        banner.innerHTML = '';
        renderProductsPOS();
        return;
    }

    const pending = (state.clientDebts || [])
        .filter(d => String(d.clientId) === String(clientId) && d.status !== 'Pagado')
        .reduce((sum, d) => sum + Math.max(0, d.totalAmount - d.paidAmount), 0);

    if (pending > 0) {
        banner.classList.remove('hidden');
        banner.innerHTML = `
            <span class="text-xs font-bold text-amber-900">⚠️ Saldo pendiente de este cliente: <strong class="font-mono">$${pending.toLocaleString('es-CO')}</strong></span>
            <button type="button" onclick="switchModule('cuentas')" class="text-xs bg-amber-600 text-white font-bold px-2.5 py-1 rounded-lg">Ver Facturas</button>
        `;
    } else {
        banner.classList.add('hidden');
        banner.innerHTML = '';
    }
    renderProductsPOS();
}

let editingClientId = null;

function toggleNewClientForm(forceClose = false) {
    const form = document.getElementById('new-client-form');
    if (!form) return;
    if (forceClose || !form.classList.contains('hidden')) {
        form.classList.add('hidden');
        editingClientId = null;
        document.getElementById('new-client-name').value = '';
        document.getElementById('new-client-phone').value = '';
        document.getElementById('new-client-zone').value = '';
        document.getElementById('client-prices-list').classList.add('hidden');
        return;
    }
    editingClientId = null;
    document.getElementById('new-client-title').innerText = 'Agregar Comprador';
    document.getElementById('new-client-name').value = '';
    document.getElementById('new-client-phone').value = '';
    document.getElementById('new-client-zone').value = '';
    renderClientCustomPricesFields({});
    form.classList.remove('hidden');
    document.getElementById('new-client-name').focus();
}

function renderClientCustomPricesFields(customPrices = {}) {
    const container = document.getElementById('client-prices-list');
    if (!container) return;
    if (!state.products || state.products.length === 0) {
        container.classList.add('hidden');
        container.innerHTML = '';
        return;
    }
    container.classList.remove('hidden');
    container.innerHTML = '<p class="text-[11px] font-bold text-emerald-900 uppercase">Tarifas Especiales por Producto (Opcional)</p>' +
        state.products.map(p => {
            const val = customPrices[p.id] ?? '';
            return `
                <div class="flex items-center justify-between gap-2 text-xs">
                    <span class="text-slate-700 font-medium">${esc(p.name)} (Base: $${getBasePrice(p).toLocaleString('es-CO')})</span>
                    <input type="number" data-prod-price-id="${p.id}" value="${val}" placeholder="Tarifa ($)" class="w-28 px-2 py-1 rounded-lg border border-slate-200 font-mono text-right bg-white">
                </div>
            `;
        }).join('');
}

async function editClient() {
    const clientId = document.getElementById('client-select')?.value;
    if (!clientId) {
        await appAlert("Selecciona primero un comprador de la lista para editarlo.", { title: "Selecciona Comprador", tone: "amber" });
        return;
    }
    const client = state.clients.find(c => String(c.id) === String(clientId));
    if (!client) return;

    editingClientId = client.id;
    document.getElementById('new-client-title').innerText = `Editando: ${client.name}`;
    document.getElementById('new-client-name').value = client.name || '';
    document.getElementById('new-client-phone').value = client.phone || '';
    document.getElementById('new-client-zone').value = client.zone || '';
    renderClientCustomPricesFields(client.customPrices || {});
    document.getElementById('new-client-form').classList.remove('hidden');
}

async function deleteClient() {
    const clientId = document.getElementById('client-select')?.value;
    if (!clientId) {
        await appAlert("Selecciona primero el comprador que deseas eliminar.", { title: "Selecciona Comprador", tone: "amber" });
        return;
    }
    const client = state.clients.find(c => String(c.id) === String(clientId));
    if (!client) return;

    const ok = await appConfirm(`¿Eliminar al comprador "${client.name}" de tu lista?`, {
        title: "Eliminar Comprador",
        tone: "red",
        confirmText: "Sí, Eliminar"
    });
    if (!ok) return;

    state.clients = state.clients.filter(c => String(c.id) !== String(clientId));
    saveData();
    renderClientSelect();
    renderPastDebtClientSelect();
}

async function saveClient() {
    const name = (document.getElementById('new-client-name').value || '').trim();
    const phone = (document.getElementById('new-client-phone').value || '').trim();
    const zone = (document.getElementById('new-client-zone').value || '').trim();

    if (!name) {
        await appAlert("Escribe el nombre del comprador o tienda.", { title: "Falta Nombre", tone: "amber" });
        return;
    }

    const customPrices = {};
    document.querySelectorAll('[data-prod-price-id]').forEach(inp => {
        const pid = inp.getAttribute('data-prod-price-id');
        const val = parseNumericInput(inp.value);
        if (val > 0) customPrices[pid] = val;
    });

    let savedId;
    if (editingClientId) {
        const idx = state.clients.findIndex(c => String(c.id) === String(editingClientId));
        if (idx !== -1) {
            state.clients[idx] = { ...state.clients[idx], name, phone, zone, customPrices };
            savedId = state.clients[idx].id;
        }
    } else {
        savedId = Date.now();
        state.clients.push({ id: savedId, name, phone, zone, customPrices });
    }

    saveData();
    toggleNewClientForm(true);
    renderClientSelect();
    renderPastDebtClientSelect();
    if (savedId) {
        document.getElementById('client-select').value = savedId;
        onClientSelectChange();
    }
}

function getBasePrice(product) {
    return product.saleType === 'kilos'
        ? (Number(product.pricePerKilo) || 0)
        : (Number(product.pricePerUnit) || 0);
}

function getClientPrice(client, product) {
    if (client && client.customPrices && client.customPrices[product.id] > 0) {
        return Number(client.customPrices[product.id]);
    }
    return getBasePrice(product);
}

function renderProductsPOS() {
    const grid = document.getElementById('product-grid');
    if (!grid) return;

    const clientId = document.getElementById('client-select')?.value;
    const client = state.clients.find(c => String(c.id) === String(clientId));

    if (!state.products || state.products.length === 0) {
        grid.innerHTML = '<p class="text-slate-400 text-sm col-span-2 text-center py-6">No hay productos registrados en el Inventario.</p>';
        return;
    }

    grid.innerHTML = state.products.map(p => {
        const isKilos = p.saleType === 'kilos';
        const inCart = state.cart.filter(i => i.id === p.id)
            .reduce((acc, i) => acc + (isKilos ? i.kilos : i.units), 0);
        const avail = parseFloat(((isKilos ? p.kilos : p.stockUnits) - inCart).toFixed(2));
        const price = getClientPrice(client, p);
        const unitLabel = isKilos ? 'kg' : 'und';
        const disabled = avail <= 0;

        return `
            <div class="border border-slate-200 rounded-2xl p-3.5 bg-slate-50/70 flex flex-col justify-between gap-2.5">
                <div>
                    <div class="flex items-start justify-between gap-2">
                        <h4 class="font-black text-slate-900 text-sm leading-tight">${esc(p.name)}</h4>
                        <span class="text-xs font-mono font-bold px-2 py-0.5 rounded-full ${avail > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}">
                            ${avail} ${unitLabel}
                        </span>
                    </div>
                    <p class="text-xs font-mono font-bold text-emerald-800 mt-1">$${price.toLocaleString('es-CO')} / ${unitLabel}</p>
                </div>
                <div class="flex gap-1.5">
                    <button type="button" ${disabled ? 'disabled' : ''} onclick="addToCart(${p.id}, false)"
                        class="flex-1 py-2 px-3 rounded-xl text-xs font-black ${disabled ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-emerald-700 hover:bg-emerald-800 text-white'}">
                        + Vender
                    </button>
                    <button type="button" ${disabled ? 'disabled' : ''} onclick="addToCart(${p.id}, true)"
                        class="btn-return py-2 px-2.5 rounded-xl text-xs font-black ${disabled ? 'opacity-40 cursor-not-allowed' : ''}" title="Registrar Devolución">
                        ↩ Devolución
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

async function addToCart(productId, isReturn = false) {
    const clientId = document.getElementById('client-select')?.value;
    if (!clientId) {
        await appAlert("Selecciona primero un comprador en el paso 1 antes de agregar productos.", {
            title: "Selecciona un Comprador",
            tone: "amber"
        });
        return;
    }

    const client = state.clients.find(c => String(c.id) === String(clientId));
    const product = state.products.find(p => String(p.id) === String(productId));
    if (!client || !product) return;

    const modalResult = await openPosItemModal(product, client, isReturn);
    if (!modalResult) return;

    const { qty, blocks, price, saveClientPrice } = modalResult;
    const isKilos = product.saleType === 'kilos';
    const rawSubtotal = Math.round(qty * price);
    const subtotal = isReturn ? -rawSubtotal : rawSubtotal;

    if (saveClientPrice && !isReturn) {
        if (!client.customPrices) client.customPrices = {};
        client.customPrices[product.id] = price;
        saveData();
    }

    state.cart.push({
        id: product.id,
        name: product.name,
        saleType: product.saleType,
        isReturn,
        kilos: isKilos ? qty : 0,
        blocks: isKilos ? blocks : 0,
        units: isKilos ? 0 : qty,
        unitPrice: price,
        subtotal
    });

    renderProductsPOS();
    renderCart();
}

function removeFromCart(index) {
    state.cart.splice(index, 1);
    renderProductsPOS();
    renderCart();
}

function renderCart() {
    const container = document.getElementById('cart-items');
    const breakdownEl = document.getElementById('cart-breakdown');
    const totalEl = document.getElementById('cart-total');
    if (!container || !totalEl) return;

    if (state.cart.length === 0) {
        container.innerHTML = '<p class="text-emerald-400/60 text-center text-sm py-6">No has agregado productos.</p>';
        if (breakdownEl) breakdownEl.classList.add('hidden');
        totalEl.innerText = '$0';
        calculateChange();
        return;
    }

    container.innerHTML = state.cart.map((item, idx) => {
        const qtyLabel = item.saleType === 'kilos'
            ? `${item.kilos} kg${item.blocks > 0 ? ` (${item.blocks} blq)` : ''}`
            : `${item.units} und`;
        const rowBg = item.isReturn ? 'bg-amber-900/50 border-amber-500/50' : 'bg-emerald-900/70 border-emerald-800';
        const tag = item.isReturn ? '<span class="text-[10px] font-black bg-amber-400 text-amber-950 px-1.5 py-0.5 rounded mr-1">DEVOLUCIÓN</span>' : '';

        return `
            <div class="p-2.5 rounded-xl border ${rowBg} flex items-center justify-between gap-2 text-xs">
                <div>
                    <p class="font-bold text-white">${tag}${esc(item.name)}</p>
                    <p class="text-emerald-300 font-mono text-[11px]">${qtyLabel} × $${item.unitPrice.toLocaleString('es-CO')}</p>
                </div>
                <div class="flex items-center gap-2">
                    <span class="font-mono font-black ${item.isReturn ? 'text-amber-300' : 'text-white'}">${signedMoney(item.subtotal)}</span>
                    <button type="button" onclick="removeFromCart(${idx})" class="text-red-300 hover:text-red-100 font-bold px-1.5 py-0.5 rounded bg-red-950/50">✕</button>
                </div>
            </div>
        `;
    }).join('');

    const salesSum = state.cart.filter(i => !i.isReturn).reduce((s, i) => s + i.subtotal, 0);
    const returnsSum = state.cart.filter(i => i.isReturn).reduce((s, i) => s + Math.abs(i.subtotal), 0);
    const netTotal = salesSum - returnsSum;

    if (breakdownEl) {
        if (returnsSum > 0) {
            breakdownEl.classList.remove('hidden');
            breakdownEl.innerHTML = `
                <div class="flex justify-between text-xs text-emerald-300">
                    <span>Subtotal Venta:</span>
                    <span class="font-mono font-bold">$${salesSum.toLocaleString('es-CO')}</span>
                </div>
                <div class="flex justify-between text-xs text-amber-300">
                    <span>(-) Devoluciones:</span>
                    <span class="font-mono font-bold">-$${returnsSum.toLocaleString('es-CO')}</span>
                </div>
            `;
        } else {
            breakdownEl.classList.add('hidden');
        }
    }

    totalEl.innerText = signedMoney(netTotal);
    calculateChange();
}

function calculateChange() {
    const netTotal = state.cart.reduce((s, i) => s + i.subtotal, 0);
    const received = parseNumericInput(document.getElementById('received-amount')?.value);
    const labelEl = document.getElementById('label-change-text');
    const amountEl = document.getElementById('change-amount');
    if (!labelEl || !amountEl) return;

    const diff = received - netTotal;
    if (diff >= 0) {
        labelEl.innerText = 'Cambio / Vueltas:';
        amountEl.className = 'text-lg font-mono font-bold text-emerald-400';
        amountEl.innerText = `$${Math.round(diff).toLocaleString('es-CO')}`;
    } else {
        labelEl.innerText = 'Queda Fiado (Saldo):';
        amountEl.className = 'text-lg font-mono font-bold text-amber-300';
        amountEl.innerText = `$${Math.round(Math.abs(diff)).toLocaleString('es-CO')}`;
    }
}

async function processSaleAndPrint() {
    if (state.cart.length === 0) {
        await appAlert("Agrega al menos un producto o devolución antes de registrar la venta.", {
            title: "Carrito Vacío",
            tone: "amber"
        });
        return;
    }

    const clientId = document.getElementById('client-select')?.value;
    const client = state.clients.find(c => String(c.id) === String(clientId));
    if (!client) {
        await appAlert("Selecciona el comprador antes de finalizar.", { title: "Falta Comprador", tone: "amber" });
        return;
    }

    const salesSubtotal = state.cart.filter(i => !i.isReturn).reduce((s, i) => s + i.subtotal, 0);
    const returnsSubtotal = state.cart.filter(i => i.isReturn).reduce((s, i) => s + Math.abs(i.subtotal), 0);
    const netTotal = salesSubtotal - returnsSubtotal;

    if (netTotal < 0) {
        await appAlert("El valor de la devolución supera el total de la venta en esta factura. Agrega productos vendidos o ajusta la devolución.", {
            title: "Devolución Mayor a la Venta",
            tone: "amber"
        });
        return;
    }

    const paymentMethod = document.getElementById('payment-method')?.value || 'Efectivo';
    const received = Math.max(0, parseNumericInput(document.getElementById('received-amount')?.value));

    const pendingDebts = (state.clientDebts || [])
        .filter(d => String(d.clientId) === String(client.id) && d.status !== 'Pagado')
        .sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    const totalOldDebt = pendingDebts.reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);

    let appliedToOldDebt = 0;
    let changeToGive = 0;
    let newDebtAmount = 0;
    let actualIncomeToday = 0;

    if (received >= netTotal) {
        const surplus = received - netTotal;
        if (surplus > 0 && totalOldDebt > 0) {
            const applyDebt = await appConfirm(
                `${client.name} tiene un saldo pendiente anterior de $${totalOldDebt.toLocaleString('es-CO')}.\n\n` +
                `Recibiste $${surplus.toLocaleString('es-CO')} de más.\n` +
                `¿Deseas abonar ese excedente a su deuda anterior en lugar de devolverlo como vueltas?`,
                {
                    title: "Abonar Excedente a Deuda Anterior",
                    tone: "emerald",
                    confirmText: "Sí, Abonar a Deuda",
                    cancelText: "No, Dar Vueltas"
                }
            );
            if (applyDebt) {
                appliedToOldDebt = Math.min(surplus, totalOldDebt);
                changeToGive = surplus - appliedToOldDebt;
            } else {
                changeToGive = surplus;
            }
        } else {
            changeToGive = surplus;
        }
        actualIncomeToday = netTotal + appliedToOldDebt;
    } else {
        newDebtAmount = netTotal - received;
        actualIncomeToday = received;
        const okCredit = await appConfirm(
            `Total neto de la factura: $${netTotal.toLocaleString('es-CO')}\n` +
            `Dinero recibido hoy: $${received.toLocaleString('es-CO')}\n` +
            `Saldo que quedará fiado a ${client.name}: $${newDebtAmount.toLocaleString('es-CO')}\n\n` +
            `¿Confirmas registrar esta venta a crédito?`,
            {
                title: "Confirmar Venta con Saldo Fiado",
                tone: "amber",
                confirmText: "Registrar Venta Fiada"
            }
        );
        if (!okCredit) return;
    }

    const today = getLocalDateString();
    const timeStr = new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
    const saleId = Date.now();

    // 1. Descontar inventario tanto por ventas como por devoluciones físicas
    state.cart.forEach(item => {
        const prod = state.products.find(p => String(p.id) === String(item.id));
        if (!prod) return;
        if (prod.saleType === 'kilos') {
            prod.kilos = Math.max(0, parseFloat((prod.kilos - item.kilos).toFixed(2)));
            prod.blocks = Math.max(0, parseFloat((prod.blocks - item.blocks).toFixed(2)));
        } else {
            prod.stockUnits = Math.max(0, parseFloat((prod.stockUnits - item.units).toFixed(2)));
        }
    });

    // 2. Registrar devoluciones en historial de devoluciones y como gasto operativo
    state.cart.filter(i => i.isReturn).forEach((ret, idx) => {
        const lossAmount = Math.abs(ret.subtotal);
        const qtyDesc = ret.saleType === 'kilos' ? `${ret.kilos} kg` : `${ret.units} und`;
        const retId = saleId + idx + 1;
        state.returnsLog.unshift({
            id: retId,
            saleId,
            date: today,
            clientName: client.name,
            productName: ret.name,
            qtyDesc,
            amount: lossAmount
        });
        state.expenses.unshift({
            id: retId + 500,
            date: today,
            concept: `Devolución ${client.name}: ${ret.name} (${qtyDesc})`,
            amount: lossAmount,
            linkedReturnId: retId
        });
    });

    // 3. Aplicar abono a deudas anteriores si hubo excedente aplicado
    if (appliedToOldDebt > 0) {
        let remainingToApply = appliedToOldDebt;
        for (const debt of pendingDebts) {
            if (remainingToApply <= 0) break;
            const saldo = Math.max(0, debt.totalAmount - debt.paidAmount);
            const pay = Math.min(saldo, remainingToApply);
            debt.paidAmount += pay;
            debt.status = debt.paidAmount >= debt.totalAmount ? 'Pagado' : 'Parcial';
            if (!debt.payments) debt.payments = [];
            debt.payments.push({ date: today, amount: pay, method: paymentMethod });
            remainingToApply -= pay;
        }
    }

    // 4. Registrar nueva deuda si quedó saldo fiado
    const summaryText = state.cart.map(i => {
        const q = i.saleType === 'kilos' ? `${i.kilos}kg` : `${i.units}und`;
        return `${i.isReturn ? '[DEV] ' : ''}${i.name} (${q})`;
    }).join(', ');

    if (newDebtAmount > 0) {
        state.clientDebts.unshift({
            id: saleId + 100,
            saleId,
            clientId: client.id,
            clientName: client.name,
            date: today,
            concept: `Factura POS: ${summaryText}`,
            totalAmount: netTotal,
            paidAmount: received,
            status: received > 0 ? 'Parcial' : 'Pendiente',
            payments: received > 0 ? [{ date: today, amount: received, method: paymentMethod }] : []
        });
    }

    // 5. Registrar ingreso real en historial de ventas
    const saleRecord = {
        id: saleId,
        date: today,
        time: timeStr,
        clientId: client.id,
        clientName: client.name,
        paymentMethod,
        items: JSON.parse(JSON.stringify(state.cart)),
        summary: summaryText,
        salesSubtotal,
        returnsSubtotal,
        totalAmount: netTotal,
        receivedAmount: received,
        appliedToOldDebt,
        changeAmount: changeToGive,
        debtAmount: newDebtAmount,
        actualIncome: actualIncomeToday
    };
    state.salesHistory.unshift(saleRecord);

    state.cart = [];
    document.getElementById('received-amount').value = '';
    saveData();

    renderProductsPOS();
    renderCart();
    renderReturnsList();
    renderSalesHistory();
    renderClientAccountsTable();
    onClientSelectChange();

    openReceiptModal(saleRecord);
}

function openReceiptModal(sale) {
    lastReceiptData = sale;
    document.getElementById('receipt-company').innerText = (state.companyName || 'Lácteos Victoria').toUpperCase();
    document.getElementById('receipt-date').innerText = `${sale.date} ${sale.time || ''}`;
    document.getElementById('receipt-client').innerText = sale.clientName || 'Cliente';
    document.getElementById('receipt-payment-method').innerText = sale.paymentMethod || 'Efectivo';

    const tbody = document.getElementById('receipt-items-body');
    tbody.innerHTML = (sale.items || []).map(i => {
        const q = i.saleType === 'kilos' ? `${i.kilos} kg` : `${i.units} und`;
        const prefix = i.isReturn ? 'DEV: ' : '';
        return `
            <tr>
                <td class="py-1">${esc(prefix + i.name)}<br><span class="text-[10px] text-slate-500">${q} × $${(i.unitPrice || 0).toLocaleString('es-CO')}</span></td>
                <td class="py-1 text-right font-bold">${signedMoney(i.subtotal)}</td>
            </tr>
        `;
    }).join('');

    const subRow = document.getElementById('receipt-subtotal-row');
    const retRow = document.getElementById('receipt-return-row');
    if (sale.returnsSubtotal > 0) {
        subRow.style.display = 'flex';
        retRow.style.display = 'flex';
        document.getElementById('receipt-subtotal').innerText = `$${sale.salesSubtotal.toLocaleString('es-CO')}`;
        document.getElementById('receipt-return').innerText = `-$${sale.returnsSubtotal.toLocaleString('es-CO')}`;
    } else {
        subRow.style.display = 'none';
        retRow.style.display = 'none';
    }

    document.getElementById('receipt-total').innerText = `$${(sale.totalAmount || 0).toLocaleString('es-CO')}`;
    document.getElementById('receipt-received').innerText = `$${(sale.receivedAmount || 0).toLocaleString('es-CO')}`;

    const abonoRow = document.getElementById('receipt-abono-row');
    if (sale.appliedToOldDebt > 0) {
        abonoRow.style.display = 'flex';
        document.getElementById('receipt-abono').innerText = `$${sale.appliedToOldDebt.toLocaleString('es-CO')}`;
    } else {
        abonoRow.style.display = 'none';
    }

    const changeRow = document.getElementById('receipt-change-row');
    const debtRow = document.getElementById('receipt-debt-row');
    if (sale.debtAmount > 0) {
        changeRow.style.display = 'none';
        debtRow.style.display = 'flex';
        document.getElementById('receipt-debt').innerText = `$${sale.debtAmount.toLocaleString('es-CO')}`;
    } else {
        changeRow.style.display = 'flex';
        debtRow.style.display = 'none';
        document.getElementById('receipt-change').innerText = `$${(sale.changeAmount || 0).toLocaleString('es-CO')}`;
    }

    const modal = document.getElementById('modal-receipt');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeReceiptModal() {
    const modal = document.getElementById('modal-receipt');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

function triggerPrint() {
    window.print();
}

function reprintSale(saleId) {
    const sale = state.salesHistory.find(s => String(s.id) === String(saleId));
    if (sale) openReceiptModal(sale);
}

async function deleteSaleRecord(saleId) {
    const ok = await appConfirm("¿Eliminar este registro de venta del historial de caja?", {
        title: "Eliminar Registro de Caja",
        tone: "red",
        confirmText: "Sí, Eliminar"
    });
    if (!ok) return;

    state.salesHistory = state.salesHistory.filter(s => String(s.id) !== String(saleId));
    saveData();
    renderSalesHistory();
    renderMonthlyBalance();
}

function renderSalesHistory() {
    const tbody = document.getElementById('sales-history-table-body');
    const dateFilter = document.getElementById('hist-date')?.value || getLocalDateString();
    const showAll = document.getElementById('hist-all')?.checked || false;
    const rangeLabel = document.getElementById('hist-range-label');

    const today = getLocalDateString();
    const todaySales = (state.salesHistory || []).filter(s => s.date === today);
    const totalHoy = todaySales.reduce((s, x) => s + (Number(x.actualIncome ?? x.totalAmount) || 0), 0);
    const totalNequi = todaySales.filter(x => x.paymentMethod === 'Nequi')
        .reduce((s, x) => s + (Number(x.actualIncome ?? x.totalAmount) || 0), 0);
    const totalCash = todaySales.filter(x => x.paymentMethod !== 'Nequi')
        .reduce((s, x) => s + (Number(x.actualIncome ?? x.totalAmount) || 0), 0);
    const gastosHoy = (state.expenses || []).filter(e => e.date === today)
        .reduce((s, e) => s + (Number(e.amount) || 0), 0);

    if (document.getElementById('stat-total-hoy')) document.getElementById('stat-total-hoy').innerText = `$${totalHoy.toLocaleString('es-CO')}`;
    if (document.getElementById('stat-efectivo-caja')) document.getElementById('stat-efectivo-caja').innerText = `$${(totalCash - gastosHoy).toLocaleString('es-CO')}`;
    if (document.getElementById('stat-total-nequi')) document.getElementById('stat-total-nequi').innerText = `$${totalNequi.toLocaleString('es-CO')}`;
    if (document.getElementById('stat-total-gastos')) document.getElementById('stat-total-gastos').innerText = `-$${gastosHoy.toLocaleString('es-CO')}`;

    if (!tbody) return;
    const list = showAll
        ? (state.salesHistory || [])
        : (state.salesHistory || []).filter(s => s.date === dateFilter);

    if (rangeLabel) {
        rangeLabel.innerText = showAll ? `Mostrando todos los registros (${list.length})` : `Fecha consultada: ${dateFilter}`;
    }

    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="py-6 text-center text-slate-400 text-xs">No hay ventas registradas en este rango.</td></tr>';
        return;
    }

    tbody.innerHTML = list.map(s => {
        const income = Number(s.actualIncome ?? s.totalAmount) || 0;
        const canPrint = Array.isArray(s.items) && s.items.length > 0;
        return `
            <tr class="border-b border-slate-100 hover:bg-slate-50">
                <td class="py-3 px-4 font-mono text-xs">${esc(s.date)} <span class="text-slate-400">${esc(s.time || '')}</span></td>
                <td class="py-3 px-4 font-bold text-slate-800">${esc(s.clientName)}</td>
                <td class="py-3 px-4 text-xs text-slate-600">${esc(s.summary)}</td>
                <td class="py-3 px-4"><span class="text-xs font-bold px-2 py-0.5 rounded-full ${s.paymentMethod === 'Nequi' ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800'}">${esc(s.paymentMethod)}</span></td>
                <td class="py-3 px-4 text-right font-mono font-black text-emerald-800">$${income.toLocaleString('es-CO')}</td>
                <td class="py-3 px-4 text-right space-x-1">
                    ${canPrint ? `<button type="button" onclick="reprintSale(${s.id})" class="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-2 py-1 rounded-lg">Tirilla</button>` : ''}
                    <button type="button" onclick="deleteSaleRecord(${s.id})" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1 rounded-lg">✕</button>
                </td>
            </tr>
        `;
    }).join('');
}

function setHistoryToday() {
    const el = document.getElementById('hist-date');
    const all = document.getElementById('hist-all');
    if (el) el.value = getLocalDateString();
    if (all) all.checked = false;
    renderSalesHistory();
}

async function clearSalesHistory() {
    const ok = await appConfirm("¿Vaciar todo el historial de caja? Esta acción no se puede deshacer.", {
        title: "Vaciar Historial de Caja",
        tone: "red",
        confirmText: "Sí, Vaciar Todo"
    });
    if (!ok) return;
    state.salesHistory = [];
    saveData();
    renderSalesHistory();
}

function renderReturnsList() {
    const tbody = document.getElementById('returns-list');
    if (!tbody) return;
    const list = (state.returnsLog || []).slice(0, 8);
    if (list.length === 0) {
        tbody.innerHTML = '<tr><td class="py-3 text-center text-slate-400">Sin devoluciones recientes.</td></tr>';
        return;
    }
    tbody.innerHTML = list.map(r => `
        <tr class="border-b border-amber-100">
            <td class="py-2 pr-2">
                <p class="font-bold text-slate-800">${esc(r.clientName)} — ${esc(r.productName)}</p>
                <p class="text-[11px] text-slate-500">${esc(r.date)} · ${esc(r.qtyDesc)}</p>
            </td>
            <td class="py-2 text-right font-mono font-bold text-amber-800">-$${(r.amount || 0).toLocaleString('es-CO')}</td>
            <td class="py-2 pl-2 text-right">
                <button type="button" onclick="deleteReturnEntry(${r.id})" class="text-red-500 hover:text-red-700 font-bold">✕</button>
            </td>
        </tr>
    `).join('');
}

async function deleteReturnEntry(returnId) {
    const ok = await appConfirm("¿Eliminar este registro de devolución?", {
        title: "Eliminar Devolución",
        tone: "red",
        confirmText: "Eliminar"
    });
    if (!ok) return;
    state.returnsLog = state.returnsLog.filter(r => String(r.id) !== String(returnId));
    state.expenses = state.expenses.filter(e => String(e.linkedReturnId) !== String(returnId));
    saveData();
    renderReturnsList();
    renderExpensesTable();
}

// ===================== MÓDULO 1: CUENTAS POR COBRAR =====================
async function addPastDebt(event) {
    event.preventDefault();
    const clientId = document.getElementById('past-debt-client-select').value;
    const date = document.getElementById('past-debt-date').value || getLocalDateString();
    const concept = (document.getElementById('past-debt-concept').value || '').trim();
    const amount = parseNumericInput(document.getElementById('past-debt-amount').value);

    const client = state.clients.find(c => String(c.id) === String(clientId));
    if (!client || !concept || amount <= 0) {
        await appAlert("Completa cliente, concepto y valor válido.", { title: "Datos Incompletos", tone: "amber" });
        return;
    }

    state.clientDebts.unshift({
        id: Date.now(),
        clientId: client.id,
        clientName: client.name,
        date,
        concept,
        totalAmount: amount,
        paidAmount: 0,
        status: 'Pendiente',
        payments: []
    });

    saveData();
    document.getElementById('past-debt-concept').value = '';
    document.getElementById('past-debt-amount').value = '';
    renderClientAccountsTable();
}

function renderClientAccountsTable() {
    const summaryBody = document.getElementById('client-summary-table-body');
    const detailBody = document.getElementById('client-detailed-invoices-table-body');
    const debts = state.clientDebts || [];

    const totalPending = debts.reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);
    const debtorIds = new Set(debts.filter(d => (d.totalAmount - d.paidAmount) > 0).map(d => String(d.clientId)));

    if (document.getElementById('stat-total-deudas')) document.getElementById('stat-total-deudas').innerText = `$${totalPending.toLocaleString('es-CO')}`;
    if (document.getElementById('stat-clients-debtors')) document.getElementById('stat-clients-debtors').innerText = debtorIds.size;

    if (summaryBody) {
        const byClient = {};
        debts.forEach(d => {
            const key = String(d.clientId);
            if (!byClient[key]) {
                byClient[key] = { clientId: d.clientId, clientName: d.clientName, total: 0, paid: 0 };
            }
            byClient[key].total += Number(d.totalAmount) || 0;
            byClient[key].paid += Number(d.paidAmount) || 0;
        });

        const rows = Object.values(byClient);
        if (rows.length === 0) {
            summaryBody.innerHTML = '<tr><td colspan="6" class="py-6 text-center text-slate-400 text-xs">No hay cuentas por cobrar registradas.</td></tr>';
        } else {
            summaryBody.innerHTML = rows.map(r => {
                const saldo = Math.max(0, r.total - r.paid);
                return `
                    <tr class="border-b border-slate-100">
                        <td class="py-3 px-4 font-bold text-slate-900">${esc(r.clientName)}</td>
                        <td class="py-3 px-4 text-right font-mono">$${r.total.toLocaleString('es-CO')}</td>
                        <td class="py-3 px-4 text-right font-mono text-emerald-700">$${r.paid.toLocaleString('es-CO')}</td>
                        <td class="py-3 px-4 text-right font-mono font-black ${saldo > 0 ? 'text-amber-700' : 'text-slate-400'}">$${saldo.toLocaleString('es-CO')}</td>
                        <td class="py-3 px-4 text-center">
                            <span class="text-xs font-bold px-2.5 py-0.5 rounded-full ${saldo > 0 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}">
                                ${saldo > 0 ? 'Con Saldo' : 'Al Día'}
                            </span>
                        </td>
                        <td class="py-3 px-4 text-right">
                            ${saldo > 0 ? `<button type="button" onclick="sendDebtWhatsApp('${esc(r.clientId)}')" class="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg">Cobrar WhatsApp</button>` : '-'}
                        </td>
                    </tr>
                `;
            }).join('');
        }
    }

    if (detailBody) {
        if (debts.length === 0) {
            detailBody.innerHTML = '<tr><td colspan="8" class="py-6 text-center text-slate-400 text-xs">Sin facturas registradas.</td></tr>';
            return;
        }
        detailBody.innerHTML = debts.map(d => {
            const saldo = Math.max(0, d.totalAmount - d.paidAmount);
            const isExpanded = expandedDebtIds.has(String(d.id));
            const paymentsHtml = (d.payments || []).length > 0
                ? (d.payments || []).map(p => `<span class="inline-block bg-emerald-50 border border-emerald-200 rounded px-2 py-0.5 text-[11px] mr-1">${esc(p.date)}: $${(p.amount || 0).toLocaleString('es-CO')} (${esc(p.method)})</span>`).join('')
                : '<span class="text-slate-400 text-xs">Sin abonos registrados aún.</span>';

            return `
                <tr class="border-b border-slate-100 hover:bg-slate-50">
                    <td class="py-3 px-4 font-mono text-xs">${esc(d.date)}</td>
                    <td class="py-3 px-4 font-bold text-slate-800">${esc(d.clientName)}</td>
                    <td class="py-3 px-4 text-xs text-slate-600">${esc(d.concept)}</td>
                    <td class="py-3 px-4 text-right font-mono">$${(d.totalAmount || 0).toLocaleString('es-CO')}</td>
                    <td class="py-3 px-4 text-right font-mono text-emerald-700">$${(d.paidAmount || 0).toLocaleString('es-CO')}</td>
                    <td class="py-3 px-4 text-right font-mono font-black text-amber-800">$${saldo.toLocaleString('es-CO')}</td>
                    <td class="py-3 px-4 text-center">
                        <span class="text-xs font-bold px-2 py-0.5 rounded-full ${saldo === 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">
                            ${saldo === 0 ? 'Pagado' : esc(d.status || 'Pendiente')}
                        </span>
                    </td>
                    <td class="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                        <button type="button" onclick="toggleDebtDetails('${d.id}')" class="text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold px-2 py-1 rounded-lg">Detalle</button>
                        ${saldo > 0 ? `<button type="button" onclick="abonarDebt('${d.id}')" class="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-2.5 py-1 rounded-lg">Abonar</button>` : ''}
                        <button type="button" onclick="deleteDebt('${d.id}')" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1 rounded-lg">✕</button>
                    </td>
                </tr>
                ${isExpanded ? `<tr class="bg-slate-50/80"><td colspan="8" class="py-2.5 px-4 text-xs"><strong>Abonos:</strong> ${paymentsHtml}</td></tr>` : ''}
            `;
        }).join('');
    }
}

function toggleDebtDetails(debtId) {
    const key = String(debtId);
    if (expandedDebtIds.has(key)) expandedDebtIds.delete(key);
    else expandedDebtIds.add(key);
    renderClientAccountsTable();
}

async function abonarDebt(debtId) {
    const debt = state.clientDebts.find(d => String(d.id) === String(debtId));
    if (!debt) return;

    const result = await openAbonoModal(debt);
    if (!result) return;

    const { abono, method } = result;
    const today = getLocalDateString();
    const timeStr = new Date().toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });

    debt.paidAmount = (Number(debt.paidAmount) || 0) + abono;
    debt.status = debt.paidAmount >= debt.totalAmount ? 'Pagado' : 'Parcial';
    if (!debt.payments) debt.payments = [];
    debt.payments.push({ date: today, amount: abono, method });

    state.salesHistory.unshift({
        id: Date.now(),
        date: today,
        time: timeStr,
        clientId: debt.clientId,
        clientName: debt.clientName,
        paymentMethod: method,
        items: [],
        summary: `Abono a cuenta: ${debt.concept}`,
        totalAmount: abono,
        actualIncome: abono
    });

    saveData();
    renderClientAccountsTable();
    renderSalesHistory();
}

async function deleteDebt(debtId) {
    const ok = await appConfirm("¿Eliminar esta factura de Cuentas por Cobrar?", {
        title: "Eliminar Factura",
        tone: "red",
        confirmText: "Sí, Eliminar"
    });
    if (!ok) return;
    state.clientDebts = state.clientDebts.filter(d => String(d.id) !== String(debtId));
    saveData();
    renderClientAccountsTable();
}

async function sendDebtWhatsApp(clientId) {
    const client = state.clients.find(c => String(c.id) === String(clientId));
    const pendingDebts = (state.clientDebts || [])
        .filter(d => String(d.clientId) === String(clientId) && (d.totalAmount - d.paidAmount) > 0);
    if (pendingDebts.length === 0) return;

    const total = pendingDebts.reduce((s, d) => s + (d.totalAmount - d.paidAmount), 0);
    const lines = pendingDebts.map(d => `• ${d.date} (${d.concept}): $${(d.totalAmount - d.paidAmount).toLocaleString('es-CO')}`).join('\n');
    const msg = `Hola *${pendingDebts[0].clientName}*, te saludamos de *${state.companyName}*.\n\nTe compartimos el resumen de tu saldo pendiente:\n${lines}\n\n*Total Saldo Pendiente:* $${total.toLocaleString('es-CO')}\n\n¡Muchas gracias!`;

    const phone = normalizePhoneCO(client?.phone || '');
    const url = phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`
        : `https://wa.me/?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
}

// ===================== MÓDULO 3: INVENTARIO Y PRODUCCIÓN =====================
function handleSaleTypeChange() {
    const saleType = document.getElementById('prod-sale-type')?.value || 'kilos';
    const grpBlocks = document.getElementById('group-blocks');
    const grpUnits = document.getElementById('group-units');
    const lblPrice = document.getElementById('label-price-unit');

    if (saleType === 'kilos') {
        grpBlocks?.classList.remove('hidden');
        grpUnits?.classList.add('hidden');
        if (lblPrice) lblPrice.innerText = 'Precio Base por Kilo ($)';
    } else {
        grpBlocks?.classList.add('hidden');
        grpUnits?.classList.remove('hidden');
        if (lblPrice) lblPrice.innerText = 'Precio Base por Unidad ($)';
    }
}

async function addDailyProduction(event) {
    event.preventDefault();
    const date = document.getElementById('prod-date-entry').value || getLocalDateString();
    const name = (document.getElementById('prod-name-entry').value || '').trim();
    const saleType = document.getElementById('prod-sale-type').value;
    const price = parseNumericInput(document.getElementById('prod-price-entry').value);

    const blocks = saleType === 'kilos' ? parseNumericInput(document.getElementById('prod-blocks-entry').value) : 0;
    const kilos = saleType === 'kilos' ? parseNumericInput(document.getElementById('prod-kilos-entry').value) : 0;
    const units = saleType === 'unidad' ? parseNumericInput(document.getElementById('prod-units-entry').value) : 0;

    if (!name || price <= 0 || (saleType === 'kilos' && kilos <= 0) || (saleType === 'unidad' && units <= 0)) {
        await appAlert("Verifica el nombre, la cantidad producida y el precio base.", { title: "Datos Incompletos", tone: "amber" });
        return;
    }

    let prod = state.products.find(p => p.name.trim().toLowerCase() === name.toLowerCase() && p.saleType === saleType);
    if (prod) {
        if (saleType === 'kilos') {
            prod.kilos = parseFloat(((Number(prod.kilos) || 0) + kilos).toFixed(2));
            prod.blocks = parseFloat(((Number(prod.blocks) || 0) + blocks).toFixed(2));
            prod.pricePerKilo = price;
        } else {
            prod.stockUnits = parseFloat(((Number(prod.stockUnits) || 0) + units).toFixed(2));
            prod.pricePerUnit = price;
        }
    } else {
        prod = {
            id: Date.now(),
            name,
            saleType,
            blocks: saleType === 'kilos' ? blocks : 0,
            kilos: saleType === 'kilos' ? kilos : 0,
            stockUnits: saleType === 'unidad' ? units : 0,
            pricePerKilo: saleType === 'kilos' ? price : 0,
            pricePerUnit: saleType === 'unidad' ? price : 0
        };
        state.products.push(prod);
    }

    state.productionLogs.unshift({
        id: Date.now() + 1,
        date,
        productId: prod.id,
        productName: prod.name,
        saleType,
        blocks,
        kilos,
        units
    });

    saveData();
    document.getElementById('prod-name-entry').value = '';
    document.getElementById('prod-blocks-entry').value = '';
    document.getElementById('prod-kilos-entry').value = '';
    document.getElementById('prod-units-entry').value = '';
    renderInventoryTable();
    renderProductionHistory();
    renderProductsPOS();
}

function renderInventoryTable() {
    const tbody = document.getElementById('inventory-table-body');
    if (!tbody) return;
    if (!state.products || state.products.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="py-6 text-center text-slate-400 text-xs">No hay productos en bodega.</td></tr>';
        return;
    }
    tbody.innerHTML = state.products.map(p => {
        const isKilos = p.saleType === 'kilos';
        const availText = isKilos
            ? `${p.kilos || 0} kg (${p.blocks || 0} bloques)`
            : `${p.stockUnits || 0} unidades`;
        const priceText = `$${getBasePrice(p).toLocaleString('es-CO')} / ${isKilos ? 'kg' : 'und'}`;
        return `
            <tr class="border-b border-slate-100">
                <td class="py-3 px-4 font-bold text-slate-900">${esc(p.name)}</td>
                <td class="py-3 px-4 font-mono text-xs text-emerald-800 font-bold">${priceText}</td>
                <td class="py-3 px-4 font-mono text-xs font-bold">${availText}</td>
                <td class="py-3 px-4 text-right space-x-1">
                    <button type="button" onclick="editProduct(${p.id})" class="text-xs bg-sky-100 hover:bg-sky-200 text-sky-800 font-bold px-2.5 py-1 rounded-lg">Editar</button>
                    <button type="button" onclick="deleteProduct(${p.id})" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1 rounded-lg">✕</button>
                </td>
            </tr>
        `;
    }).join('');
}

async function editProduct(prodId) {
    const prod = state.products.find(p => String(p.id) === String(prodId));
    if (!prod) return;
    const isKilos = prod.saleType === 'kilos';

    const fieldsHtml = `
        <div>
            <label for="cd-ep-name" class="block text-xs font-black text-slate-700 uppercase mb-1">Nombre del Producto</label>
            <input id="cd-ep-name" type="text" value="${esc(prod.name)}" class="w-full px-4 py-3 rounded-xl border-2 border-slate-300 font-bold bg-slate-50">
        </div>
        <div>
            <label for="cd-ep-price" class="block text-xs font-black text-slate-700 uppercase mb-1">Precio Base ($)</label>
            <input id="cd-ep-price" type="number" step="any" value="${getBasePrice(prod)}" class="w-full px-4 py-3 rounded-xl border-2 border-slate-300 font-mono font-bold bg-slate-50">
        </div>
        ${isKilos ? `
            <div class="grid grid-cols-2 gap-3">
                <div>
                    <label for="cd-ep-kilos" class="block text-xs font-black text-slate-700 uppercase mb-1">Kilos en Bodega</label>
                    <input id="cd-ep-kilos" type="number" step="any" value="${prod.kilos || 0}" class="w-full px-4 py-3 rounded-xl border-2 border-slate-300 font-mono font-bold bg-slate-50">
                </div>
                <div>
                    <label for="cd-ep-blocks" class="block text-xs font-black text-slate-700 uppercase mb-1">Bloques</label>
                    <input id="cd-ep-blocks" type="number" step="any" value="${prod.blocks || 0}" class="w-full px-4 py-3 rounded-xl border-2 border-slate-300 font-mono font-bold bg-slate-50">
                </div>
            </div>
        ` : `
            <div>
                <label for="cd-ep-units" class="block text-xs font-black text-slate-700 uppercase mb-1">Unidades en Bodega</label>
                <input id="cd-ep-units" type="number" step="any" value="${prod.stockUnits || 0}" class="w-full px-4 py-3 rounded-xl border-2 border-slate-300 font-mono font-bold bg-slate-50">
            </div>
        `}
    `;

    const res = await showCustomDialog({
        title: 'Editar Producto e Inventario',
        tone: 'sky',
        badgeText: 'INVENTARIO',
        fieldsHtml,
        confirmText: 'Guardar Cambios',
        onConfirm: (setError) => {
            const name = (document.getElementById('cd-ep-name')?.value || '').trim();
            const price = parseNumericInput(document.getElementById('cd-ep-price')?.value);
            if (!name || price <= 0) {
                setError('El nombre y el precio base deben ser válidos.');
                return false;
            }
            if (isKilos) {
                return {
                    name,
                    price,
                    kilos: Math.max(0, parseNumericInput(document.getElementById('cd-ep-kilos')?.value)),
                    blocks: Math.max(0, parseNumericInput(document.getElementById('cd-ep-blocks')?.value))
                };
            }
            return {
                name,
                price,
                units: Math.max(0, parseNumericInput(document.getElementById('cd-ep-units')?.value))
            };
        }
    });

    if (!res) return;
    prod.name = res.name;
    if (isKilos) {
        prod.pricePerKilo = res.price;
        prod.kilos = res.kilos;
        prod.blocks = res.blocks;
    } else {
        prod.pricePerUnit = res.price;
        prod.stockUnits = res.units;
    }
    saveData();
    renderInventoryTable();
    renderProductsPOS();
}

async function deleteProduct(prodId) {
    const ok = await appConfirm("¿Eliminar este producto del inventario?", {
        title: "Eliminar Producto",
        tone: "red",
        confirmText: "Sí, Eliminar"
    });
    if (!ok) return;
    state.products = state.products.filter(p => String(p.id) !== String(prodId));
    saveData();
    renderInventoryTable();
    renderProductsPOS();
}

function renderProductionHistory() {
    const listEl = document.getElementById('production-history-list');
    if (!listEl) return;
    const logs = (state.productionLogs || []).slice(0, 10);
    if (logs.length === 0) {
        listEl.innerHTML = '<p class="text-xs text-slate-400 text-center py-4">Sin entradas recientes.</p>';
        return;
    }
    listEl.innerHTML = logs.map(l => {
        const qty = l.saleType === 'kilos' ? `${l.kilos} kg (${l.blocks || 0} blq)` : `${l.units} und`;
        return `
            <div class="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex items-center justify-between text-xs">
                <div>
                    <p class="font-bold text-slate-800">${esc(l.productName)}</p>
                    <p class="text-[11px] text-slate-500">${esc(l.date)} · ${qty}</p>
                </div>
                <button type="button" onclick="deleteProductionLog(${l.id})" class="text-red-500 hover:text-red-700 font-bold px-1.5">✕</button>
            </div>
        `;
    }).join('');
}

async function deleteProductionLog(logId) {
    const ok = await appConfirm("¿Eliminar esta entrada del historial de producción?", {
        title: "Eliminar Entrada",
        tone: "red",
        confirmText: "Eliminar"
    });
    if (!ok) return;
    state.productionLogs = state.productionLogs.filter(l => String(l.id) !== String(logId));
    saveData();
    renderProductionHistory();
}

// ===================== MÓDULO 4: ACOPIO DE LECHE =====================
function switchMilkTab(tab) {
    ['registro', 'proveedores', 'pagos'].forEach(t => {
        const sec = document.getElementById(`milk-section-${t}`);
        const btn = document.getElementById(`milk-tab-${t}`);
        if (sec) sec.classList.toggle('hidden', t !== tab);
        if (btn) {
            btn.className = t === tab
                ? 'px-4 py-2 bg-sky-600 text-white font-bold text-sm rounded-xl shadow-sm transition-all whitespace-nowrap'
                : 'px-4 py-2 bg-slate-100 text-slate-700 font-bold text-sm rounded-xl hover:bg-slate-200 transition-all whitespace-nowrap';
        }
    });
}

async function addMilkProvider(event) {
    event.preventDefault();
    const name = (document.getElementById('prov-name').value || '').trim();
    const price = parseNumericInput(document.getElementById('prov-price').value);
    if (!name || price <= 0) return;

    state.milkProviders.push({ id: Date.now(), name, pricePerLiter: price });
    saveData();
    document.getElementById('prov-name').value = '';
    document.getElementById('prov-price').value = '';
    renderMilkProvidersSelect();
    renderProvidersTable();
}

function renderMilkProvidersSelect() {
    const select = document.getElementById('daily-milk-provider-select');
    if (!select) return;
    const prev = select.value;
    select.innerHTML = '<option value="">-- Elige un proveedor --</option>' +
        (state.milkProviders || []).map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
    if ((state.milkProviders || []).some(p => String(p.id) === String(prev))) {
        select.value = prev;
    }
    if (document.getElementById('stat-milk-providers')) {
        document.getElementById('stat-milk-providers').innerText = (state.milkProviders || []).length;
    }
}

function renderProvidersTable() {
    const tbody = document.getElementById('providers-table-body');
    if (!tbody) return;
    const providers = state.milkProviders || [];
    if (providers.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="py-6 text-center text-slate-400 text-xs">No hay proveedores registrados.</td></tr>';
        return;
    }
    tbody.innerHTML = providers.map(p => {
        const unpaidLogs = (state.dailyMilkLogs || []).filter(l => String(l.providerId) === String(p.id) && !l.paid);
        const liters = unpaidLogs.reduce((s, l) => s + (Number(l.liters) || 0), 0);
        const total = Math.round(liters * (Number(p.pricePerLiter) || 0));
        return `
            <tr class="border-b border-slate-100">
                <td class="py-3 px-4 font-bold text-slate-900">${esc(p.name)}</td>
                <td class="py-3 px-4 font-mono text-xs">$${(p.pricePerLiter || 0).toLocaleString('es-CO')}</td>
                <td class="py-3 px-4 font-mono font-bold text-sky-900">${liters} L</td>
                <td class="py-3 px-4 text-right font-mono font-black text-emerald-800">$${total.toLocaleString('es-CO')}</td>
                <td class="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                    ${liters > 0 ? `<button type="button" onclick="payProviderQuincena(${p.id})" class="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1 rounded-lg">Pagar</button>` : ''}
                    <button type="button" onclick="editMilkProvider(${p.id})" class="text-xs bg-sky-100 hover:bg-sky-200 text-sky-800 font-bold px-2.5 py-1 rounded-lg">Tarifa</button>
                    <button type="button" onclick="deleteMilkProvider(${p.id})" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1 rounded-lg">✕</button>
                </td>
            </tr>
        `;
    }).join('');
}

async function editMilkProvider(provId) {
    const prov = state.milkProviders.find(p => String(p.id) === String(provId));
    if (!prov) return;
    const raw = await appPrompt(`Tarifa actual de ${prov.name}: $${prov.pricePerLiter.toLocaleString('es-CO')} / litro`, {
        title: 'Actualizar Precio por Litro',
        tone: 'sky',
        label: 'Nuevo Precio por Litro ($)',
        defaultValue: prov.pricePerLiter,
        inputType: 'number',
        validate: (v) => (parseNumericInput(v) <= 0 ? 'Ingresa un precio válido mayor a $0.' : null)
    });
    if (raw === null) return;
    prov.pricePerLiter = parseNumericInput(raw);
    saveData();
    renderProvidersTable();
    renderDailyMilkTable();
}

async function deleteMilkProvider(provId) {
    const ok = await appConfirm("¿Eliminar este proveedor de leche?", {
        title: "Eliminar Proveedor",
        tone: "red",
        confirmText: "Sí, Eliminar"
    });
    if (!ok) return;
    state.milkProviders = state.milkProviders.filter(p => String(p.id) !== String(provId));
    saveData();
    renderMilkProvidersSelect();
    renderProvidersTable();
}

async function payProviderQuincena(provId) {
    const prov = state.milkProviders.find(p => String(p.id) === String(provId));
    if (!prov) return;
    const unpaidLogs = (state.dailyMilkLogs || []).filter(l => String(l.providerId) === String(prov.id) && !l.paid);
    const liters = unpaidLogs.reduce((s, l) => s + (Number(l.liters) || 0), 0);
    if (liters <= 0) return;

    const total = Math.round(liters * prov.pricePerLiter);
    const ok = await appConfirm(
        `Proveedor: ${prov.name}\nLitros acumulados: ${liters} L\nTarifa: $${prov.pricePerLiter.toLocaleString('es-CO')} / L\nTotal a pagar: $${total.toLocaleString('es-CO')}\n\n¿Confirmar pago de quincena?`,
        { title: "Liquidar Pago a Proveedor", tone: "emerald", confirmText: "Confirmar Pago" }
    );
    if (!ok) return;

    const today = getLocalDateString();
    const payId = Date.now();
    unpaidLogs.forEach(l => { l.paid = true; l.paymentId = payId; });

    state.milkPayments.unshift({
        id: payId,
        date: today,
        providerId: prov.id,
        providerName: prov.name,
        liters,
        pricePerLiter: prov.pricePerLiter,
        totalPaid: total
    });

    state.expenses.unshift({
        id: payId + 1,
        date: today,
        concept: `Pago Leche: ${prov.name} (${liters} L)`,
        amount: total,
        linkedMilkPaymentId: payId
    });

    saveData();
    renderProvidersTable();
    renderMilkPaymentsTable();
    renderDailyMilkTable();
    renderExpensesTable();
}

async function resetQuincena() {
    const ok = await appConfirm("¿Marcar todos los litros pendientes como cerrados sin generar gasto en caja?", {
        title: "Cerrar Quincena sin Pagar",
        tone: "amber",
        confirmText: "Sí, Cerrar Quincena"
    });
    if (!ok) return;
    (state.dailyMilkLogs || []).forEach(l => { l.paid = true; });
    saveData();
    renderProvidersTable();
    renderDailyMilkTable();
}

function renderMilkPaymentsTable() {
    const tbody = document.getElementById('milk-payments-table-body');
    if (!tbody) return;
    const list = state.milkPayments || [];
    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="py-6 text-center text-slate-400 text-xs">Sin pagos registrados aún.</td></tr>';
        return;
    }
    tbody.innerHTML = list.map(p => `
        <tr class="border-b border-slate-100">
            <td class="py-3 px-4 font-mono text-xs">${esc(p.date)}</td>
            <td class="py-3 px-4 font-bold text-slate-800">${esc(p.providerName)}</td>
            <td class="py-3 px-4 font-mono">${p.liters} L</td>
            <td class="py-3 px-4 font-mono text-xs">$${(p.pricePerLiter || 0).toLocaleString('es-CO')}</td>
            <td class="py-3 px-4 text-right font-mono font-black text-emerald-800">$${(p.totalPaid || 0).toLocaleString('es-CO')}</td>
            <td class="py-3 px-4 text-right">
                <button type="button" onclick="deleteMilkPayment(${p.id})" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1 rounded-lg">✕</button>
            </td>
        </tr>
    `).join('');
}

async function deleteMilkPayment(payId) {
    const ok = await appConfirm("¿Anular este pago? Los litros volverán a quedar pendientes por pagar.", {
        title: "Anular Pago de Leche",
        tone: "red",
        confirmText: "Sí, Anular"
    });
    if (!ok) return;
    state.milkPayments = state.milkPayments.filter(p => String(p.id) !== String(payId));
    state.expenses = state.expenses.filter(e => String(e.linkedMilkPaymentId) !== String(payId));
    (state.dailyMilkLogs || []).forEach(l => {
        if (String(l.paymentId) === String(payId)) {
            l.paid = false;
            delete l.paymentId;
        }
    });
    saveData();
    renderMilkPaymentsTable();
    renderProvidersTable();
    renderDailyMilkTable();
    renderExpensesTable();
}

async function addDailyMilk(event) {
    event.preventDefault();
    const date = document.getElementById('daily-milk-date').value || getLocalDateString();
    const providerId = document.getElementById('daily-milk-provider-select').value;
    const liters = parseNumericInput(document.getElementById('daily-milk-liters').value);

    const prov = state.milkProviders.find(p => String(p.id) === String(providerId));
    if (!prov || liters <= 0) {
        await appAlert("Selecciona el proveedor e ingresa una cantidad válida de litros.", { title: "Datos Incompletos", tone: "amber" });
        return;
    }

    state.dailyMilkLogs.unshift({
        id: Date.now(),
        date,
        providerId: prov.id,
        providerName: prov.name,
        liters,
        pricePerLiter: prov.pricePerLiter,
        paid: false
    });

    saveData();
    document.getElementById('daily-milk-liters').value = '';
    const viewDateEl = document.getElementById('milk-view-date');
    if (viewDateEl) viewDateEl.value = date;
    renderDailyMilkTable();
    renderProvidersTable();
}

function setMilkViewToday() {
    const el = document.getElementById('milk-view-date');
    if (el) el.value = getLocalDateString();
    renderDailyMilkTable();
}

function renderDailyMilkTable() {
    const today = getLocalDateString();
    const todayLogs = (state.dailyMilkLogs || []).filter(l => l.date === today);
    const todayLiters = todayLogs.reduce((s, l) => s + (Number(l.liters) || 0), 0);
    const todayCost = todayLogs.reduce((s, l) => {
        const prov = state.milkProviders.find(p => String(p.id) === String(l.providerId));
        const rate = prov ? prov.pricePerLiter : (l.pricePerLiter || 0);
        return s + ((Number(l.liters) || 0) * rate);
    }, 0);

    if (document.getElementById('stat-milk-today')) document.getElementById('stat-milk-today').innerText = `${todayLiters} L`;
    if (document.getElementById('stat-milk-cost')) document.getElementById('stat-milk-cost').innerText = `$${Math.round(todayCost).toLocaleString('es-CO')}`;

    const viewDate = document.getElementById('milk-view-date')?.value || today;
    const labelEl = document.getElementById('milk-view-label');
    if (labelEl) labelEl.innerText = `Mostrando entregas del ${viewDate}`;

    const logs = (state.dailyMilkLogs || []).filter(l => l.date === viewDate);
    const summaryEl = document.getElementById('milk-day-summary');
    if (summaryEl) {
        const byProv = {};
        logs.forEach(l => {
            byProv[l.providerName] = (byProv[l.providerName] || 0) + (Number(l.liters) || 0);
        });
        const entries = Object.entries(byProv);
        summaryEl.innerHTML = entries.length === 0
            ? '<p class="text-xs text-slate-400">Sin entregas en esta fecha.</p>'
            : `<div class="flex flex-wrap gap-2">${entries.map(([name, lit]) => `<span class="bg-sky-50 border border-sky-200 text-sky-900 px-3 py-1.5 rounded-xl text-xs font-bold">${esc(name)}: <strong class="font-mono">${lit} L</strong></span>`).join('')}</div>`;
    }

    const tbody = document.getElementById('daily-milk-table-body');
    if (!tbody) return;
    if (logs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="py-6 text-center text-slate-400 text-xs">No hay entregas registradas en esta fecha.</td></tr>';
        return;
    }

    tbody.innerHTML = logs.map(l => `
        <tr class="border-b border-slate-100">
            <td class="py-3 px-4 font-mono text-xs">${esc(l.date)}</td>
            <td class="py-3 px-4 font-bold text-slate-800">${esc(l.providerName)} ${l.paid ? '<span class="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full ml-1">Liquidado</span>' : ''}</td>
            <td class="py-3 px-4 font-mono font-bold text-sky-900">${l.liters} L</td>
            <td class="py-3 px-4 text-right space-x-1">
                <button type="button" onclick="editDailyMilk(${l.id})" class="text-xs bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold px-2.5 py-1 rounded-lg">Ajustar</button>
                <button type="button" onclick="deleteDailyMilk(${l.id})" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1 rounded-lg">✕</button>
            </td>
        </tr>
    `).join('');

    renderMilkEditLog();
}

async function editDailyMilk(logId) {
    const log = state.dailyMilkLogs.find(l => String(l.id) === String(logId));
    if (!log) return;

    const result = await openEditMilkModal(log);
    if (!result) return;

    const oldLiters = log.liters;
    log.liters = result.liters;

    if (log.paid && log.paymentId) {
        const pay = state.milkPayments.find(p => String(p.id) === String(log.paymentId));
        if (pay) {
            const linkedLogs = state.dailyMilkLogs.filter(l => String(l.paymentId) === String(log.paymentId));
            pay.liters = linkedLogs.reduce((s, l) => s + (Number(l.liters) || 0), 0);
            pay.totalPaid = Math.round(pay.liters * pay.pricePerLiter);
            const exp = state.expenses.find(e => String(e.linkedMilkPaymentId) === String(log.paymentId));
            if (exp) {
                exp.amount = pay.totalPaid;
                exp.concept = `Pago Leche: ${pay.providerName} (${pay.liters} L)`;
            }
        }
    }

    state.milkEditLog.unshift({
        id: Date.now(),
        date: getLocalDateString(),
        milkDate: log.date,
        providerName: log.providerName,
        oldLiters,
        newLiters: result.liters,
        note: result.note || 'Ajuste de litros',
        user: state.currentUserEmail || 'Usuario'
    });

    saveData();
    renderDailyMilkTable();
    renderProvidersTable();
    renderMilkPaymentsTable();
    renderExpensesTable();
}

async function deleteDailyMilk(logId) {
    const ok = await appConfirm("¿Eliminar esta entrega de leche?", {
        title: "Eliminar Entrega",
        tone: "red",
        confirmText: "Sí, Eliminar"
    });
    if (!ok) return;
    state.dailyMilkLogs = state.dailyMilkLogs.filter(l => String(l.id) !== String(logId));
    saveData();
    renderDailyMilkTable();
    renderProvidersTable();
}

function renderMilkEditLog() {
    const tbody = document.getElementById('milk-edit-log-body');
    if (!tbody) return;
    const showAll = document.getElementById('milk-log-all')?.checked || false;
    const viewDate = document.getElementById('milk-view-date')?.value || getLocalDateString();
    const list = showAll
        ? (state.milkEditLog || [])
        : (state.milkEditLog || []).filter(x => x.milkDate === viewDate || x.date === viewDate);

    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="py-4 text-center text-slate-400">Sin ajustes registrados.</td></tr>';
        return;
    }
    tbody.innerHTML = list.map(x => `
        <tr class="border-b border-amber-100">
            <td class="py-2 px-3 font-mono">${esc(x.date)}</td>
            <td class="py-2 px-3 font-bold">${esc(x.providerName)}</td>
            <td class="py-2 px-3 font-mono">${x.oldLiters} L → <strong>${x.newLiters} L</strong></td>
            <td class="py-2 px-3">${esc(x.note)}</td>
            <td class="py-2 px-3 text-slate-500">${esc(x.user)}</td>
        </tr>
    `).join('');
}

// ===================== MÓDULO 5: RENDIMIENTO (CANTINA 40L) =====================
const YIELD_DEFAULT_TARGETS = {
    'Bloque Pasteurizado': { type: 'kilos', target: 8.25 },
    'Queso Criollo': { type: 'kilos', target: 8.0 },
    'Queso por Libras': { type: 'libras', target: 16.5 },
    'Cuajada': { type: 'kilos', target: 9.0 }
};

function onYieldDateChange() {
    const date = document.getElementById('yield-date')?.value || getLocalDateString();
    const logs = (state.dailyMilkLogs || []).filter(l => l.date === date);
    const totalLiters = logs.reduce((s, l) => s + (Number(l.liters) || 0), 0);
    const totalCost = logs.reduce((s, l) => {
        const prov = state.milkProviders.find(p => String(p.id) === String(l.providerId));
        const rate = prov ? prov.pricePerLiter : (l.pricePerLiter || 0);
        return s + ((Number(l.liters) || 0) * rate);
    }, 0);
    const usedLiters = (state.yieldLogs || []).filter(y => y.date === date).reduce((s, y) => s + (Number(y.liters) || 0), 0);
    const remainingLiters = Math.max(0, totalLiters - usedLiters);
    const avgCostPerLiter = totalLiters > 0 ? totalCost / totalLiters : 0;

    currentDayMilkData = { totalLiters, totalCost, avgCostPerLiter, remainingLiters };

    const detailsEl = document.getElementById('milk-pull-details');
    if (detailsEl) {
        detailsEl.innerHTML = totalLiters > 0
            ? `Acopio del <strong>${esc(date)}</strong>: <strong>${totalLiters} L</strong> totales · Ya procesados: <strong>${usedLiters} L</strong> · Disponibles: <strong class="text-emerald-800">${remainingLiters} L</strong> (Costo prom: $${Math.round(avgCostPerLiter).toLocaleString('es-CO')}/L)`
            : `No hay acopio de leche registrado el <strong>${esc(date)}</strong>. Puedes escribir los litros y costo manualmente.`;
    }

    const litersInp = document.getElementById('yield-liters');
    const costInp = document.getElementById('yield-milk-cost');
    if (litersInp && remainingLiters > 0) {
        litersInp.value = remainingLiters;
        if (costInp) costInp.value = Math.round(remainingLiters * avgCostPerLiter);
    }
    updateYieldLivePreview();
}

function onYieldProductSelectChange() {
    const sel = document.getElementById('yield-product-select')?.value || 'Bloque Pasteurizado';
    const nameInp = document.getElementById('yield-product-name');
    const typeSel = document.getElementById('yield-type');
    const targetInp = document.getElementById('yield-custom-target');

    if (sel !== 'Personalizado' && nameInp) {
        nameInp.value = sel;
    }
    const preset = YIELD_DEFAULT_TARGETS[sel];
    if (preset) {
        if (typeSel) typeSel.value = preset.type;
        if (targetInp) targetInp.value = preset.target;
    }
    handleYieldTypeChange();
    updateYieldLivePreview();
}

function onYieldProductNameInput() {
    updateYieldLivePreview();
}

function handleYieldTypeChange() {
    const type = document.getElementById('yield-type')?.value || 'kilos';
    const unitShort = type === 'kilos' ? 'kg' : (type === 'libras' ? 'lb' : 'und');
    const unitFull = type === 'kilos' ? 'Kilos' : (type === 'libras' ? 'Libras' : 'Unidades');

    const tLbl = document.getElementById('yield-target-label');
    const wLbl = document.getElementById('yield-weight-label');
    const pLbl = document.getElementById('yield-price-label');
    if (tLbl) tLbl.innerText = `Tu Meta / Promedio (${unitShort}/cant)`;
    if (wLbl) wLbl.innerText = `Cantidad Obtenida (${unitFull})`;
    if (pLbl) pLbl.innerText = `Precio de Venta por ${unitFull.slice(0, -1)} ($)`;
    updateYieldLivePreview();
}

function onYieldLitersInput() {
    const liters = parseNumericInput(document.getElementById('yield-liters')?.value);
    const costInp = document.getElementById('yield-milk-cost');
    if (costInp && currentDayMilkData.avgCostPerLiter > 0 && liters > 0) {
        costInp.value = Math.round(liters * currentDayMilkData.avgCostPerLiter);
    }
    updateYieldLivePreview();
}

function onYieldTargetInput() {
    updateYieldLivePreview();
}

function updateYieldLivePreview() {
    const liters = parseNumericInput(document.getElementById('yield-liters')?.value);
    const milkCost = parseNumericInput(document.getElementById('yield-milk-cost')?.value);
    const target = parseNumericInput(document.getElementById('yield-custom-target')?.value) || 8.25;
    const outputVal = parseNumericInput(document.getElementById('yield-weight-val')?.value);
    const salePrice = parseNumericInput(document.getElementById('yield-sale-price')?.value);
    const type = document.getElementById('yield-type')?.value || 'kilos';
    const unitShort = type === 'kilos' ? 'kg' : (type === 'libras' ? 'lb' : 'und');

    const cantinas = liters / 40;
    const yieldPerCantina = cantinas > 0 ? (outputVal / cantinas) : 0;
    const unitCost = outputVal > 0 ? (milkCost / outputVal) : 0;
    const totalSale = Math.round(outputVal * salePrice);
    const netProfit = totalSale - Math.round(milkCost);

    const badge = document.getElementById('live-cantinas-badge');
    if (badge) badge.innerText = `${cantinas.toFixed(2)} cantinas (${liters} L)`;

    const promEl = document.getElementById('live-promedio-val');
    const metaEl = document.getElementById('live-meta-status');
    if (promEl) promEl.innerText = `${yieldPerCantina.toFixed(2)} ${unitShort}/cant`;
    if (metaEl) {
        if (yieldPerCantina === 0) {
            metaEl.innerText = `Meta: ${target} ${unitShort}/cant`;
            metaEl.className = 'font-bold text-slate-300 text-[11px] mt-0.5';
        } else if (yieldPerCantina >= target) {
            metaEl.innerText = `✓ Supera meta (${target} ${unitShort}/cant)`;
            metaEl.className = 'font-bold text-emerald-400 text-[11px] mt-0.5';
        } else {
            metaEl.innerText = `Por debajo de meta (${target} ${unitShort}/cant)`;
            metaEl.className = 'font-bold text-amber-300 text-[11px] mt-0.5';
        }
    }

    if (document.getElementById('live-unit-cost')) document.getElementById('live-unit-cost').innerText = `$${Math.round(unitCost).toLocaleString('es-CO')} / ${unitShort}`;
    if (document.getElementById('live-total-sale')) document.getElementById('live-total-sale').innerText = `$${totalSale.toLocaleString('es-CO')}`;
    const profEl = document.getElementById('live-net-profit');
    if (profEl) {
        profEl.innerText = signedMoney(netProfit);
        profEl.className = `font-mono font-black text-sm mt-0.5 ${netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`;
    }
}

async function addYieldLog(event) {
    event.preventDefault();
    const date = document.getElementById('yield-date').value || getLocalDateString();
    const productName = (document.getElementById('yield-product-name').value || '').trim();
    const yieldType = document.getElementById('yield-type').value;
    const liters = parseNumericInput(document.getElementById('yield-liters').value);
    const milkCost = parseNumericInput(document.getElementById('yield-milk-cost').value);
    const target = parseNumericInput(document.getElementById('yield-custom-target').value) || 8.25;
    const outputVal = parseNumericInput(document.getElementById('yield-weight-val').value);
    const salePrice = parseNumericInput(document.getElementById('yield-sale-price').value);

    if (!productName || liters <= 0 || outputVal <= 0 || salePrice <= 0) {
        await appAlert("Completa producto, litros, cantidad obtenida y precio de venta.", { title: "Datos Incompletos", tone: "amber" });
        return;
    }

    const cantinas = parseFloat((liters / 40).toFixed(2));
    const yieldPerCantina = parseFloat((outputVal / cantinas).toFixed(2));
    const totalSale = Math.round(outputVal * salePrice);
    const profit = totalSale - Math.round(milkCost);

    state.yieldLogs.unshift({
        id: Date.now(),
        date,
        productName,
        yieldType,
        liters,
        cantinas,
        milkCost: Math.round(milkCost),
        target,
        outputVal,
        yieldPerCantina,
        salePrice,
        totalSale,
        profit
    });

    saveData();
    document.getElementById('yield-weight-val').value = '';
    renderYieldTable();
    onYieldDateChange();
}

function renderYieldTable() {
    const tbody = document.getElementById('yield-table-body');
    const logs = state.yieldLogs || [];

    const totalCant = logs.reduce((s, l) => s + (Number(l.cantinas) || 0), 0);
    const avgProfit = logs.length > 0 ? Math.round(logs.reduce((s, l) => s + (Number(l.profit) || 0), 0) / logs.length) : 0;

    if (document.getElementById('stat-yield-cantinas')) document.getElementById('stat-yield-cantinas').innerText = `${totalCant.toFixed(1)} Cantinas`;
    if (document.getElementById('stat-yield-profit')) document.getElementById('stat-yield-profit').innerText = signedMoney(avgProfit);

    if (!tbody) return;
    if (logs.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="py-6 text-center text-slate-400 text-xs">No hay cálculos de rendimiento registrados.</td></tr>';
        return;
    }

    tbody.innerHTML = logs.map(l => {
        const unit = l.yieldType === 'kilos' ? 'kg' : (l.yieldType === 'libras' ? 'lb' : 'und');
        const unitCost = l.outputVal > 0 ? Math.round(l.milkCost / l.outputVal) : 0;
        const okMeta = l.yieldPerCantina >= (l.target || 8.25);
        return `
            <tr class="border-b border-slate-100">
                <td class="py-3 px-4"><p class="font-bold text-slate-900">${esc(l.productName)}</p><p class="text-[11px] font-mono text-slate-400">${esc(l.date)}</p></td>
                <td class="py-3 px-4 font-mono text-xs">${l.cantinas} cant (${l.liters} L)</td>
                <td class="py-3 px-4 font-mono font-bold">${l.outputVal} ${unit}</td>
                <td class="py-3 px-4"><span class="text-xs font-mono font-bold px-2 py-0.5 rounded-full ${okMeta ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${l.yieldPerCantina} ${unit}/cant</span></td>
                <td class="py-3 px-4 text-right font-mono text-xs">$${unitCost.toLocaleString('es-CO')} vs $${(l.salePrice || 0).toLocaleString('es-CO')}</td>
                <td class="py-3 px-4 text-right font-mono font-black ${l.profit >= 0 ? 'text-emerald-700' : 'text-red-600'}">${signedMoney(l.profit)}</td>
                <td class="py-3 px-4 text-right">
                    <button type="button" onclick="deleteYieldLog(${l.id})" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1 rounded-lg">✕</button>
                </td>
            </tr>
        `;
    }).join('');
}

async function deleteYieldLog(logId) {
    const ok = await appConfirm("¿Eliminar este registro de rendimiento?", {
        title: "Eliminar Rendimiento",
        tone: "red",
        confirmText: "Eliminar"
    });
    if (!ok) return;
    state.yieldLogs = state.yieldLogs.filter(l => String(l.id) !== String(logId));
    saveData();
    renderYieldTable();
}

// ===================== MÓDULO DE GASTOS =====================
async function addExpense(event) {
    event.preventDefault();
    const date = document.getElementById('exp-date-entry').value || getLocalDateString();
    const concept = (document.getElementById('exp-name-entry').value || '').trim();
    const amount = parseNumericInput(document.getElementById('exp-amount-entry').value);

    if (!concept || amount <= 0) {
        await appAlert("Escribe el concepto y el valor del gasto.", { title: "Datos Incompletos", tone: "amber" });
        return;
    }

    state.expenses.unshift({ id: Date.now(), date, concept, amount });
    saveData();
    document.getElementById('exp-name-entry').value = '';
    document.getElementById('exp-amount-entry').value = '';
    renderExpensesTable();
    renderSalesHistory();
}

function renderExpensesTable() {
    const tbody = document.getElementById('expenses-table-body');
    if (!tbody) return;
    const list = state.expenses || [];
    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="py-6 text-center text-slate-400 text-xs">No hay gastos registrados.</td></tr>';
        return;
    }
    tbody.innerHTML = list.map(e => `
        <tr class="border-b border-slate-100">
            <td class="py-3 px-4 font-mono text-xs">${esc(e.date)}</td>
            <td class="py-3 px-4 font-bold text-slate-800">${esc(e.concept)}</td>
            <td class="py-3 px-4 text-right font-mono font-black text-red-600">-$${(e.amount || 0).toLocaleString('es-CO')}</td>
            <td class="py-3 px-4 text-right">
                <button type="button" onclick="deleteExpense(${e.id})" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2 py-1 rounded-lg">✕</button>
            </td>
        </tr>
    `).join('');
}

async function deleteExpense(expId) {
    const ok = await appConfirm("¿Eliminar este gasto?", {
        title: "Eliminar Gasto",
        tone: "red",
        confirmText: "Eliminar"
    });
    if (!ok) return;
    state.expenses = state.expenses.filter(e => String(e.id) !== String(expId));
    saveData();
    renderExpensesTable();
    renderSalesHistory();
}

// ===================== MÓDULO 6: BALANCE MENSUAL, EXPORTACIÓN Y RESPALDO =====================
function renderMonthlyBalance() {
    const month = document.getElementById('balance-month')?.value || getLocalDateString().slice(0, 7);
    const sales = (state.salesHistory || []).filter(s => (s.date || '').startsWith(month));
    const expenses = (state.expenses || []).filter(e => (e.date || '').startsWith(month));

    const totalSales = sales.reduce((s, x) => s + (Number(x.actualIncome ?? x.totalAmount) || 0), 0);
    const totalNequi = sales.filter(x => x.paymentMethod === 'Nequi')
        .reduce((s, x) => s + (Number(x.actualIncome ?? x.totalAmount) || 0), 0);
    const totalExpenses = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const netProfit = totalSales - totalExpenses;

    if (document.getElementById('monthly-total-sales')) document.getElementById('monthly-total-sales').innerText = `$${totalSales.toLocaleString('es-CO')}`;
    if (document.getElementById('monthly-total-nequi')) document.getElementById('monthly-total-nequi').innerText = `$${totalNequi.toLocaleString('es-CO')}`;
    if (document.getElementById('monthly-total-expenses')) document.getElementById('monthly-total-expenses').innerText = `-$${totalExpenses.toLocaleString('es-CO')}`;
    const netEl = document.getElementById('monthly-net-profit');
    if (netEl) {
        netEl.innerText = signedMoney(netProfit);
        netEl.className = `text-2xl font-black font-mono mt-1 ${netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`;
    }

    const tbody = document.getElementById('monthly-detailed-transactions-body');
    if (!tbody) return;

    const movements = [
        ...sales.map(s => ({
            date: s.date,
            module: 'Ventas / Abonos',
            concept: `${s.clientName}: ${s.summary}`,
            type: 'Ingreso',
            amount: Number(s.actualIncome ?? s.totalAmount) || 0
        })),
        ...expenses.map(e => ({
            date: e.date,
            module: e.linkedMilkPaymentId ? 'Acopio Leche' : (e.linkedReturnId ? 'Devolución' : 'Gastos'),
            concept: e.concept,
            type: 'Egreso',
            amount: -(Number(e.amount) || 0)
        }))
    ].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

    if (movements.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="py-6 text-center text-slate-400 text-xs">No hay movimientos en este mes.</td></tr>';
        return;
    }

    tbody.innerHTML = movements.map(m => `
        <tr class="border-b border-slate-100">
            <td class="py-3 px-4 font-mono text-xs">${esc(m.date)}</td>
            <td class="py-3 px-4 text-xs font-bold text-slate-600">${esc(m.module)}</td>
            <td class="py-3 px-4 text-xs text-slate-800">${esc(m.concept)}</td>
            <td class="py-3 px-4"><span class="text-xs font-bold px-2 py-0.5 rounded-full ${m.type === 'Ingreso' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}">${m.type}</span></td>
            <td class="py-3 px-4 text-right font-mono font-bold ${m.amount >= 0 ? 'text-emerald-800' : 'text-red-600'}">${signedMoney(m.amount)}</td>
        </tr>
    `).join('');
}

function exportCsv() {
    const kind = document.getElementById('export-kind')?.value || 'ventas';
    let rows = [];
    if (kind === 'ventas') {
        rows = [['Fecha', 'Hora', 'Cliente', 'Detalle', 'Metodo', 'Ingresado'],
            ...(state.salesHistory || []).map(s => [s.date, s.time || '', s.clientName, s.summary, s.paymentMethod, s.actualIncome ?? s.totalAmount])];
    } else if (kind === 'deudas') {
        rows = [['Fecha', 'Cliente', 'Concepto', 'Total', 'Abonado', 'Saldo', 'Estado'],
            ...(state.clientDebts || []).map(d => [d.date, d.clientName, d.concept, d.totalAmount, d.paidAmount, Math.max(0, d.totalAmount - d.paidAmount), d.status])];
    } else if (kind === 'gastos') {
        rows = [['Fecha', 'Concepto', 'Valor'], ...(state.expenses || []).map(e => [e.date, e.concept, e.amount])];
    } else if (kind === 'devoluciones') {
        rows = [['Fecha', 'Cliente', 'Producto', 'Cantidad', 'Valor'], ...(state.returnsLog || []).map(r => [r.date, r.clientName, r.productName, r.qtyDesc, r.amount])];
    } else if (kind === 'leche') {
        rows = [['Fecha', 'Proveedor', 'Litros', 'Estado'], ...(state.dailyMilkLogs || []).map(l => [l.date, l.providerName, l.liters, l.paid ? 'Liquidado' : 'Pendiente'])];
    } else if (kind === 'cambiosleche') {
        rows = [['Fecha Ajuste', 'Fecha Leche', 'Proveedor', 'Antes (L)', 'Despues (L)', 'Motivo', 'Usuario'],
            ...(state.milkEditLog || []).map(x => [x.date, x.milkDate, x.providerName, x.oldLiters, x.newLiters, x.note, x.user])];
    } else if (kind === 'pagos') {
        rows = [['Fecha', 'Proveedor', 'Litros', 'Tarifa', 'Total Pagado'], ...(state.milkPayments || []).map(p => [p.date, p.providerName, p.liters, p.pricePerLiter, p.totalPaid])];
    } else if (kind === 'rendimientos') {
        rows = [['Fecha', 'Producto', 'Litros', 'Cantinas', 'Produccion', 'Rendimiento/Cant', 'Costo Leche', 'Venta Est', 'Ganancia'],
            ...(state.yieldLogs || []).map(y => [y.date, y.productName, y.liters, y.cantinas, y.outputVal, y.yieldPerCantina, y.milkCost, y.totalSale, y.profit])];
    } else if (kind === 'inventario') {
        rows = [['Producto', 'Tipo', 'Kilos', 'Bloques', 'Unidades', 'Precio Base'],
            ...(state.products || []).map(p => [p.name, p.saleType, p.kilos || 0, p.blocks || 0, p.stockUnits || 0, getBasePrice(p)])];
    } else {
        rows = [['Nombre', 'WhatsApp', 'Zona'], ...(state.clients || []).map(c => [c.name, c.phone || '', c.zone || ''])];
    }

    const csv = '\uFEFF' + rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `lacteos_${kind}_${getLocalDateString()}.csv`;
    a.click();
}

function openConfigModal() {
    const inp = document.getElementById('modal-company-name-input');
    if (inp) inp.value = state.companyName || 'Lácteos Victoria';
    const supInp = document.getElementById('modal-support-phone-input');
    if (supInp) supInp.value = state.supportPhone || globalSupportPhone || DEFAULT_SUPPORT_PHONE;
    renderAdminSupportInbox();
    const modal = document.getElementById('modal-config');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeConfigModal() {
    const modal = document.getElementById('modal-config');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

async function saveCompanyName() {
    const name = (document.getElementById('modal-company-name-input')?.value || '').trim();
    if (!name) return;
    state.companyName = name;
    saveData();
    refreshAllVisibleTables();
    await appAlert(`Nombre actualizado a "${name}".`, { title: "Empresa Actualizada", tone: "emerald" });
}

function exportBackup() {
    const data = {};
    SYNC_KEYS.forEach(k => { data[k] = state[k]; });
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `respaldo_${(state.companyName || 'lacteos').toLowerCase().replace(/\s+/g, '_')}_${getLocalDateString()}.json`;
    a.click();
}

async function importBackupFile(input) {
    const file = input?.files?.[0];
    if (!file) return;
    try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const ok = await appConfirm("¿Restaurar esta copia de seguridad? Reemplazará los datos actuales en la nube.", {
            title: "Restaurar Respaldo",
            tone: "amber",
            confirmText: "Sí, Restaurar"
        });
        if (!ok) return;
        SYNC_KEYS.forEach(k => {
            if (parsed[k] !== undefined) state[k] = parsed[k];
        });
        saveData(true);
        refreshAllVisibleTables();
        closeConfigModal();
        await appAlert("Copia de seguridad restaurada correctamente.", { title: "Respaldo Restaurado", tone: "emerald" });
    } catch (_) {
        await appAlert("El archivo seleccionado no es una copia de seguridad válida.", { title: "Archivo Inválido", tone: "red" });
    } finally {
        input.value = '';
    }
}

// ===================== EXPOSICIÓN GLOBAL PARA EVENTOS HTML =====================
Object.assign(window, {
    switchAuthTab,
    handleRegisterRoleChange,
    checkPasswordStrength,
    handleAuthSubmit,
    logout,
    switchModule,
    openWhatsNewModal,
    openSupportModal,
    saveSupportPhone,
    clearSupportReports,
    openConfigModal,
    closeConfigModal,
    saveCompanyName,
    exportBackup,
    importBackupFile,
    exportCsv,
    renderClientSelect,
    onClientSelectChange,
    toggleNewClientForm,
    editClient,
    deleteClient,
    saveClient,
    addToCart,
    removeFromCart,
    calculateChange,
    processSaleAndPrint,
    closeReceiptModal,
    triggerPrint,
    reprintSale,
    deleteSaleRecord,
    renderSalesHistory,
    setHistoryToday,
    clearSalesHistory,
    deleteReturnEntry,
    addPastDebt,
    toggleDebtDetails,
    abonarDebt,
    deleteDebt,
    sendDebtWhatsApp,
    handleSaleTypeChange,
    addDailyProduction,
    editProduct,
    deleteProduct,
    deleteProductionLog,
    switchMilkTab,
    addMilkProvider,
    editMilkProvider,
    deleteMilkProvider,
    payProviderQuincena,
    resetQuincena,
    deleteMilkPayment,
    addDailyMilk,
    setMilkViewToday,
    renderDailyMilkTable,
    editDailyMilk,
    deleteDailyMilk,
    renderMilkEditLog,
    onYieldDateChange,
    onYieldProductSelectChange,
    onYieldProductNameInput,
    handleYieldTypeChange,
    onYieldLitersInput,
    onYieldTargetInput,
    updateYieldLivePreview,
    addYieldLog,
    deleteYieldLog,
    addExpense,
    deleteExpense,
    renderMonthlyBalance
});

// Inicialización al cargar la página
window.addEventListener('DOMContentLoaded', () => {
    loadGlobalSupportPhone();
    restoreSession();
    if (window.lucide) window.lucide.createIcons();
});