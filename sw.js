<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
    <meta name="theme-color" content="#065f46">
    <title>Sistema de Gestión</title>
    <link rel="manifest" href="./manifest.json">
    <link rel="icon" type="image/svg+xml" href="./icon.svg">
    <link rel="apple-touch-icon" href="./icon.svg">
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://unpkg.com/lucide@latest"></script>
    <link rel="stylesheet" href="./styles.css?v=17">
    <style>
        .btn-return {
            background-color: #fef3c7;
            color: #92400e;
            border: 1px solid #fcd34d;
            transition: all 0.15s ease;
        }
        .btn-return:hover:not(:disabled) {
            background-color: #fde68a;
        }
    </style>
</head>
<body class="bg-slate-50 text-slate-800 font-sans antialiased min-h-screen">

    <!-- PANTALLA DE INICIO DE SESIÓN Y REGISTRO -->
    <div id="auth-screen" class="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900">
        <canvas id="auth-canvas" aria-hidden="true"></canvas>
        <div class="auth-stack">
        <div class="auth-card bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden border border-emerald-100">
            <div class="bg-emerald-950 p-6 text-center text-white">
                <div class="w-16 h-16 bg-emerald-600/30 border border-emerald-400/40 rounded-2xl flex items-center justify-center mx-auto mb-3 shadow-inner">
                    <i data-lucide="milk" class="w-9 h-9 text-emerald-300"></i>
                </div>
                <h1 id="display-company-title" class="text-2xl font-black tracking-tight">Cargando…</h1>
                <p id="display-tagline" class="text-emerald-300 text-xs mt-1"></p>
            </div>

            <div class="p-6">
                <div class="auth-tabs flex bg-emerald-50 p-1 rounded-xl mb-6 border border-emerald-100">
                    <button type="button" id="tab-login" onclick="switchAuthTab('login')" class="flex-1 py-2 text-sm font-bold rounded-lg transition-all bg-white text-emerald-800 shadow-sm">
                        Iniciar Sesión
                    </button>
                    <button type="button" id="tab-register" onclick="switchAuthTab('register')" class="flex-1 py-2 text-sm font-bold rounded-lg transition-all text-emerald-600 hover:text-emerald-900">
                        Registrarse
                    </button>
                </div>

                <form onsubmit="handleAuthSubmit(event)" class="space-y-4">
                    <div id="role-selection-field" class="hidden">
                        <label class="block text-xs font-bold text-slate-700 uppercase mb-1">Tipo de Cuenta</label>
                        <select id="user-role-input" onchange="handleRegisterRoleChange()" class="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-emerald-600 focus:outline-none text-sm font-bold bg-slate-50">
                            <option value="admin">Dueño / Administrador (Acceso Total)</option>
                            <option value="conductor">Conductor de Ruta (Solo Acopio de Leche)</option>
                            <option value="vendedor">Vendedor de Ruta (Solo Ventas)</option>
                        </select>
                    </div>

                    <div id="staff-name-field" class="hidden">
                        <label for="staff-name-input" class="block text-xs font-bold text-slate-700 uppercase mb-1">Tu nombre</label>
                        <input type="text" id="staff-name-input" placeholder="Ej: Pedro Gómez" class="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-emerald-600 focus:outline-none text-sm">
                    </div>

                    <div id="company-name-field" class="hidden">
                        <label id="company-name-label" class="block text-xs font-bold text-slate-700 uppercase mb-1">Nombre de tu Empresa / Quesera</label>
                        <input type="text" id="company-name-input" placeholder="Ej: Quesera El Prado" class="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-emerald-600 focus:outline-none text-sm">
                        <p id="company-name-hint" class="text-[11px] text-slate-500 mt-1">Cada correo de dueño crea una empresa 100% independiente.</p>
                    </div>

                    <div>
                        <label class="block text-xs font-bold text-slate-700 uppercase mb-1">Correo Electrónico</label>
                        <input type="email" id="email-input" required placeholder="correo@ejemplo.com" class="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-emerald-600 focus:outline-none text-sm">
                    </div>

                    <div>
                        <label class="block text-xs font-bold text-slate-700 uppercase mb-1">Contraseña</label>
                        <div class="pass-wrap">
                            <input type="password" id="password-input" required oninput="checkPasswordStrength(this.value)" placeholder="••••••••" class="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-emerald-600 focus:outline-none text-sm">
                            <button type="button" id="toggle-password" class="pass-eye" aria-label="Mostrar contraseña" aria-pressed="false">
                                <svg class="eye-on" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
                                <svg class="eye-off" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.9 4.2A10.6 10.6 0 0 1 12 4c6.4 0 10 8 10 8a17 17 0 0 1-2.6 3.6M6.6 6.6A17 17 0 0 0 2 12s3.6 8 10 8a10.4 10.4 0 0 0 5.4-1.5"/><path d="m2 2 20 20"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>
                            </button>
                        </div>
                        <div id="password-strength-container" class="hidden mt-2">
                            <div class="flex justify-between text-[11px] mb-1">
                                <span class="text-slate-500">Seguridad:</span>
                                <span id="strength-label" class="text-red-500 font-bold">Débil</span>
                            </div>
                            <div class="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                                <div id="strength-bar" class="bg-red-500 h-full w-1/4 transition-all duration-300"></div>
                            </div>
                        </div>
                    </div>

                    <button type="submit" id="auth-btn" class="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-3.5 rounded-xl shadow-lg transition-all flex items-center justify-center space-x-2">
                        <span>Ingresar al Sistema</span>
                        <i data-lucide="arrow-right" class="w-5 h-5"></i>
                    </button>
                </form>
            </div>
        </div>
        <div class="auth-features" aria-hidden="true">
            <span>☁️ Datos en la nube</span>
            <span>📶 Funciona sin señal</span>
            <span>📱 Celular y computador</span>
        </div>
        </div>
    </div>

    <!-- APLICACIÓN PRINCIPAL -->
    <canvas id="app-canvas" aria-hidden="true"></canvas>
    <div id="main-app" class="hidden min-h-screen flex flex-col">
        <!-- BARRA SUPERIOR -->
        <header class="bg-emerald-950 text-white shadow-lg sticky top-0 z-30">
            <div class="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center space-x-3">
                    <div class="bg-emerald-700 p-2 rounded-xl">
                        <i data-lucide="milk" class="w-6 h-6 text-emerald-200"></i>
                    </div>
                    <div>
                        <h1 id="app-company-name" class="font-black text-lg leading-tight tracking-tight">Valle Lácteo</h1>
                        <p id="header-role-badge" class="text-[11px] text-emerald-300 font-medium">Panel de Administración</p>
                    </div>
                </div>

                <div class="flex items-center space-x-2">
                    <span id="sync-status" class="sync-pill sync-ok" role="status" aria-live="polite"><span class="sync-dot"></span><span id="sync-text">En línea</span></span>
                    <span id="current-date" class="hidden sm:inline-block text-xs font-mono bg-emerald-900 px-3 py-1.5 rounded-lg text-emerald-200 border border-emerald-800"></span>
                    <button id="report-btn-top" onclick="openReportModal()" class="p-2 bg-emerald-900 hover:bg-emerald-800 rounded-xl text-amber-300 transition-colors" title="Reportar un problema" aria-label="Reportar un problema">
                        <i data-lucide="life-buoy" class="w-5 h-5"></i>
                    </button>
                    <button id="config-btn-top" onclick="openConfigModal()" class="p-2 bg-emerald-900 hover:bg-emerald-800 rounded-xl text-emerald-200 transition-colors" title="Configuración y Respaldos" aria-label="Configuración y respaldos">
                        <i data-lucide="settings" class="w-5 h-5"></i>
                    </button>
                    <button onclick="logout()" class="px-3 py-2 bg-red-900/60 hover:bg-red-800 text-red-100 rounded-xl text-xs font-bold flex items-center space-x-1 transition-colors">
                        <i data-lucide="log-out" class="w-4 h-4"></i>
                        <span>Salir</span>
                    </button>
                </div>
            </div>

            <!-- NAVEGACIÓN DE MÓDULOS -->
            <nav id="main-nav-modules" class="bg-white border-b border-emerald-100 px-2 pt-2 overflow-x-auto">
                <div class="max-w-7xl mx-auto flex space-x-1 min-w-max">
                    <button id="mod-btn-hoy" onclick="switchModule('hoy')" class="mod-btn text-slate-500 font-medium px-4 py-2 text-sm flex items-center space-x-2 whitespace-nowrap hover:text-emerald-700 transition-colors">
                        <i data-lucide="layout-dashboard" class="w-4 h-4"></i>
                        <span>Hoy</span>
                    </button>
                    <button id="mod-btn-cuentas" onclick="switchModule('cuentas')" class="mod-btn active border-b-2 border-emerald-600 text-emerald-800 font-bold px-4 py-2 text-sm flex items-center space-x-2 whitespace-nowrap bg-emerald-50/50 rounded-t-lg">
                        <i data-lucide="users" class="w-4 h-4"></i>
                        <span>Cuentas por Cobrar</span>
                    </button>
                    <button id="mod-btn-ventas" onclick="switchModule('ventas')" class="mod-btn text-slate-500 font-medium px-4 py-2 text-sm flex items-center space-x-2 whitespace-nowrap hover:text-emerald-700 transition-colors">
                        <i data-lucide="shopping-cart" class="w-4 h-4"></i>
                        <span>Ventas (POS)</span>
                    </button>
                    <button id="mod-btn-historial" onclick="switchModule('historial')" class="mod-btn text-slate-500 font-medium px-4 py-2 text-sm flex items-center space-x-2 whitespace-nowrap hover:text-emerald-700 transition-colors">
                        <i data-lucide="receipt" class="w-4 h-4"></i>
                        <span>Historial Caja</span>
                    </button>
                    <button id="mod-btn-inventario" onclick="switchModule('inventario')" class="mod-btn text-slate-500 font-medium px-4 py-2 text-sm flex items-center space-x-2 whitespace-nowrap hover:text-emerald-700 transition-colors">
                        <i data-lucide="package" class="w-4 h-4"></i>
                        <span>Inventario</span>
                    </button>
                    <button id="mod-btn-leche" onclick="switchModule('leche')" class="mod-btn text-slate-500 font-medium px-4 py-2 text-sm flex items-center space-x-2 whitespace-nowrap hover:text-emerald-700 transition-colors">
                        <i data-lucide="droplets" class="w-4 h-4"></i>
                        <span>Acopio de Leche</span>
                    </button>
                    <button id="mod-btn-vehiculos" onclick="switchModule('vehiculos')" class="mod-btn text-slate-500 font-medium px-4 py-2 text-sm flex items-center space-x-2 whitespace-nowrap hover:text-emerald-700 transition-colors">
                        <i data-lucide="scale" class="w-4 h-4"></i>
                        <span>Rendimiento</span>
                    </button>
                    <button id="mod-btn-gastos" onclick="switchModule('gastos')" class="mod-btn text-slate-500 font-medium px-4 py-2 text-sm flex items-center space-x-2 whitespace-nowrap hover:text-emerald-700 transition-colors">
                        <i data-lucide="wallet" class="w-4 h-4"></i>
                        <span>Gastos</span>
                    </button>
                    <button id="mod-btn-contabilidad" onclick="switchModule('contabilidad')" class="mod-btn text-slate-500 font-medium px-4 py-2 text-sm flex items-center space-x-2 whitespace-nowrap hover:text-emerald-700 transition-colors">
                        <i data-lucide="bar-chart-3" class="w-4 h-4"></i>
                        <span>Balance Mensual</span>
                    </button>
                </div>
            </nav>
        </header>

        <!-- CONTENIDO PRINCIPAL -->
        <main class="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">

            <!-- PANTALLA HOY -->
            <section id="view-hoy" class="hidden space-y-5">
                <div id="hoy-team-alert" class="team-alert hidden"></div>
                <div class="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h2 id="hoy-title" class="text-xl font-black text-emerald-950 leading-tight">Resumen de hoy</h2>
                        <p id="hoy-subtitle" class="text-sm text-slate-500"></p>
                    </div>
                    <div class="flex items-center gap-2">
                        <label for="hoy-date" class="text-sm font-bold text-emerald-950">Día</label>
                        <input type="date" id="hoy-date" onchange="renderHoy()" class="px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold bg-white">
                        <button type="button" onclick="setHoyToday()" class="text-sm bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold px-3 py-2 rounded-xl">Hoy</button>
                    </div>
                </div>

                <div class="hoy-grid">
                    <div class="hoy-card c-green"><p class="k">Vendido</p><p id="hoy-vendido" class="v">$0</p><p id="hoy-vendido-sub" class="s"></p></div>
                    <div class="hoy-card c-indigo"><p class="k">Dinero cobrado</p><p id="hoy-cobrado" class="v">$0</p><p id="hoy-cobrado-sub" class="s"></p></div>
                    <div class="hoy-card warn c-amber"><p class="k">Cartera por cobrar</p><p id="hoy-cartera" class="v">$0</p><p id="hoy-cartera-sub" class="s"></p></div>
                    <div class="hoy-card milk c-cyan"><p class="k">Leche recibida</p><p id="hoy-leche" class="v">0 L</p><p id="hoy-leche-sub" class="s"></p></div>
                </div>

                <div id="hoy-sellers-card" class="hoy-card hidden" style="color:#0f172a">
                    <h3 class="font-bold text-emerald-950 text-base mb-1">Por vendedor</h3>
                    <p class="text-xs text-slate-500 mb-3">Qué salió, qué volvió y cuánto debe entregar cada uno en el día seleccionado.</p>
                    <div id="hoy-sellers" class="space-y-2"></div>
                </div>

                <div class="hoy-two">
                    <div class="hoy-card">
                        <div class="flex items-center justify-between gap-2 mb-2">
                            <h3 class="font-bold text-emerald-950 text-base">Cierre de caja</h3>
                            <div class="flex gap-2">
                                <button type="button" onclick="shareCierre()" class="text-sm bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-2 rounded-xl">WhatsApp</button>
                                <button type="button" onclick="copyCierre()" class="text-sm bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-3 py-2 rounded-xl">Copiar</button>
                            </div>
                        </div>
                        <div id="hoy-cierre"></div>
                    </div>
                    <div class="hoy-card">
                        <h3 class="font-bold text-emerald-950 text-base mb-2">Stock bajo</h3>
                        <div id="hoy-lowstock" class="space-y-2"></div>
                    </div>
                </div>
            </section>

            <!-- MÓDULO 1: CUENTAS POR COBRAR -->
            <section id="view-cuentas" class="space-y-6">
                <div class="bg-amber-50 border-2 border-amber-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p class="text-sm font-black text-amber-950">¿Te llegó plata de un cliente?</p>
                        <p class="text-xs font-semibold text-amber-800">Regístrala aquí y la deuda baja sola (empieza por la factura más vieja).</p>
                    </div>
                    <button type="button" onclick="openReceiveMoneyModal()" class="bg-amber-500 hover:bg-amber-600 text-white font-black px-4 py-2.5 rounded-xl text-sm shadow-sm whitespace-nowrap">💰 Recibir dinero</button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div class="bg-white p-5 rounded-2xl border border-amber-200 shadow-sm">
                        <p class="text-xs font-bold text-amber-700 uppercase">Total Cartera por Cobrar</p>
                        <p id="stat-total-deudas" class="text-3xl font-black text-amber-800 font-mono mt-1">$0</p>
                    </div>
                    <div class="bg-white p-5 rounded-2xl border border-emerald-100 shadow-sm">
                        <p class="text-xs font-bold text-emerald-700 uppercase">Clientes con Saldo Pendiente</p>
                        <p id="stat-clients-debtors" class="text-3xl font-black text-emerald-900 font-mono mt-1">0</p>
                    </div>
                </div>

                <!-- Registrar Saldo Anterior / Deuda Histórica -->
                <div class="bg-white p-5 rounded-2xl border border-emerald-100 shadow-sm">
                    <h3 class="font-bold text-emerald-950 text-sm uppercase mb-3">Registrar Saldo Anterior / Deuda Manual</h3>
                    <form id="past-debt-form" onsubmit="addPastDebt(event)" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                        <select id="past-debt-client-select" required class="px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-medium bg-slate-50">
                            <option value="">-- Selecciona cliente --</option>
                        </select>
                        <input type="date" id="past-debt-date" required class="px-3 py-2.5 rounded-xl border border-slate-200 text-sm">
                        <input type="text" id="past-debt-concept" required placeholder="Concepto (Ej: Saldo semana pasada)" class="px-3 py-2.5 rounded-xl border border-slate-200 text-sm">
                        <input type="number" id="past-debt-amount" required min="1" step="any" placeholder="Valor ($)" class="px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono">
                        <button type="submit" class="bg-amber-600 hover:bg-amber-700 text-white font-bold py-2.5 px-4 rounded-xl text-sm shadow-sm">
                            + Agregar Deuda
                        </button>
                    </form>
                </div>

                <!-- Resumen por Cliente -->
                <div class="bg-white rounded-2xl border border-emerald-100 shadow-sm overflow-hidden">
                    <div class="p-4 border-b border-emerald-100 bg-emerald-50/50">
                        <h3 class="font-bold text-emerald-950 text-sm uppercase">Resumen de Saldos por Comprador</h3>
                    </div>
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead>
                                <tr class="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs uppercase">
                                    <th class="py-3 px-4">Comprador</th>
                                    <th class="py-3 px-4 text-right">Total Fiado</th>
                                    <th class="py-3 px-4 text-right">Total Abonado</th>
                                    <th class="py-3 px-4 text-right">Saldo Pendiente</th>
                                    <th class="py-3 px-4 text-center">Estado</th>
                                    <th class="py-3 px-4 text-right">Acción</th>
                                </tr>
                            </thead>
                            <tbody id="client-summary-table-body"></tbody>
                        </table>
                    </div>
                </div>

                <!-- Historial Detallado de Facturas -->
                <div class="bg-white rounded-2xl border border-emerald-100 shadow-sm overflow-hidden">
                    <div class="p-4 border-b border-emerald-100 bg-emerald-50/50">
                        <h3 class="font-bold text-emerald-950 text-sm uppercase">Detalle de Facturas y Abonos</h3>
                    </div>
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead>
                                <tr class="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs uppercase">
                                    <th class="py-3 px-4">Fecha</th>
                                    <th class="py-3 px-4">Comprador</th>
                                    <th class="py-3 px-4">Concepto</th>
                                    <th class="py-3 px-4 text-right">Valor</th>
                                    <th class="py-3 px-4 text-right">Abonado</th>
                                    <th class="py-3 px-4 text-right">Saldo</th>
                                    <th class="py-3 px-4 text-center">Estado</th>
                                    <th class="py-3 px-4 text-right">Opciones</th>
                                </tr>
                            </thead>
                            <tbody id="client-detailed-invoices-table-body"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <!-- MÓDULO 2: POS VENTAS -->
            <section id="view-ventas" class="hidden space-y-6">
                <div id="seller-summary" class="seller-card hidden"></div>

                <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <!-- Columna Izquierda: Comprador + Productos -->
                    <div class="lg:col-span-7 space-y-5">
                        <!-- 1. Seleccionar Comprador -->
                        <div class="bg-white p-5 rounded-2xl border border-emerald-100 shadow-sm space-y-3">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <h3 class="font-bold text-emerald-950 text-sm uppercase">1. Seleccionar Comprador</h3>
                                <div class="flex flex-wrap gap-1.5">
                                    <button type="button" onclick="toggleNewClientForm()" class="text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg">
                                        + Nuevo
                                    </button>
                                    <button type="button" id="client-edit-btn" onclick="editClient()" class="text-xs bg-sky-100 hover:bg-sky-200 text-sky-800 font-bold px-2.5 py-1.5 rounded-lg">
                                        Editar
                                    </button>
                                    <button type="button" id="client-delete-btn" onclick="deleteClient()" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2.5 py-1.5 rounded-lg">
                                        Eliminar
                                    </button>
                                </div>
                            </div>

                            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <select id="client-zone-filter" onchange="renderClientSelect()" class="px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold bg-emerald-50/60 text-emerald-900">
                                    <option value="">Todas las zonas</option>
                                </select>
                                <select id="client-select" onchange="onClientSelectChange()" class="sm:col-span-2 px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50">
                                    <option value="">-- Selecciona un comprador registrado --</option>
                                </select>
                            </div>

                            <div id="client-debt-banner" class="hidden bg-amber-50 border border-amber-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2"></div>

                            <!-- Formulario Nuevo / Editar Comprador -->
                            <div id="new-client-form" class="hidden bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-3">
                                <p id="new-client-title" class="text-xs font-black text-emerald-950 uppercase">Agregar Comprador</p>
                                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    <input type="text" id="new-client-name" placeholder="Nombre o Tienda" class="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white">
                                    <input type="tel" id="new-client-phone" placeholder="WhatsApp (Ej: 310...)" class="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white">
                                    <input type="text" id="new-client-zone" list="client-zones-list" placeholder="Zona (Ej: Ubaté, Bogotá)" class="px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white">
                                    <datalist id="client-zones-list"></datalist>
                                </div>
                                <div id="client-prices-list" class="hidden space-y-1.5 pt-2 border-t border-emerald-200"></div>
                                <div class="flex justify-end gap-2">
                                    <button type="button" onclick="toggleNewClientForm()" class="text-xs bg-slate-200 text-slate-700 font-bold px-3 py-2 rounded-lg">Cancelar</button>
                                    <button type="button" onclick="saveClient()" class="text-xs bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-4 py-2 rounded-lg">Guardar Comprador</button>
                                </div>
                            </div>
                        </div>

                        <!-- 2. Catálogo de Productos -->
                        <div class="bg-white p-5 rounded-2xl border border-emerald-100 shadow-sm">
                            <h3 class="font-bold text-emerald-950 text-sm uppercase mb-3">2. Seleccionar Productos o Devolución</h3>
                            <div class="pos-tools">
                                <input type="search" id="pos-search" oninput="renderProductsPOS()" placeholder="Buscar producto..." aria-label="Buscar producto" autocomplete="off">
                                <button type="button" class="chip active" data-filter="todos" onclick="setPosFilter('todos')">Todos</button>
                                <button type="button" class="chip" data-filter="kilos" onclick="setPosFilter('kilos')">Por kilo</button>
                                <button type="button" class="chip" data-filter="unidad" onclick="setPosFilter('unidad')">Por unidad</button>
                            </div>
                            <div id="product-grid" class="grid grid-cols-1 sm:grid-cols-2 gap-3"></div>
                        </div>
                    </div>

                    <!-- Columna Derecha: Resumen de Venta y Cobro -->
                    <div class="lg:col-span-5 space-y-5">
                        <div id="checkout-card" class="bg-emerald-950 text-white p-5 rounded-2xl shadow-xl space-y-4">
                            <div class="flex items-center justify-between border-b border-emerald-800 pb-3">
                                <h3 class="font-black text-sm uppercase tracking-wide text-emerald-300">3. Resumen de Venta</h3>
                                <i data-lucide="shopping-bag" class="w-5 h-5 text-emerald-400"></i>
                            </div>

                            <div id="cart-items" class="space-y-2 max-h-72 overflow-y-auto pr-1">
                                <p class="text-emerald-400/60 text-center text-sm py-6">No has agregado productos.</p>
                            </div>

                            <div class="border-t border-emerald-800 pt-3 space-y-2">
                                <div id="cart-breakdown" class="hidden space-y-1 pb-2 mb-2 border-b border-emerald-800/80"></div>
                                <div class="flex justify-between items-center">
                                    <span id="cart-total-label" class="text-emerald-200 font-bold text-sm">Total Venta:</span>
                                    <span id="cart-total" class="text-2xl font-black font-mono text-white">$0</span>
                                </div>

                                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                                    <div>
                                        <label class="block text-[11px] font-bold text-emerald-300 uppercase mb-1">Método de Pago</label>
                                        <select id="payment-method" class="w-full px-3 py-2.5 rounded-xl bg-emerald-900 border border-emerald-700 text-white text-sm font-bold">
                                            <option value="Efectivo">Efectivo</option>
                                            <option value="Nequi">Nequi</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label class="block text-[11px] font-bold text-emerald-300 uppercase mb-1">Dinero Recibido ($)</label>
                                        <input type="number" id="received-amount" oninput="calculateChange()" min="0" step="any" placeholder="0" class="w-full px-3 py-2.5 rounded-xl bg-emerald-900 border border-emerald-700 text-white text-sm font-mono font-bold">
                                    </div>
                                </div>

                                <div class="quickpay" role="group" aria-label="Pago rápido">
                                    <button type="button" onclick="quickPay('exact')">Exacto</button>
                                    <button type="button" onclick="quickPay(20000)">$20.000</button>
                                    <button type="button" onclick="quickPay(50000)">$50.000</button>
                                    <button type="button" onclick="quickPay(100000)">$100.000</button>
                                    <button type="button" onclick="quickPay('clear')">Fiado</button>
                                </div>

                                <div class="bg-emerald-900/80 rounded-xl p-3 flex justify-between items-center border border-emerald-800">
                                    <span id="label-change-text" class="text-xs font-bold text-emerald-200">Cambio / Vueltas:</span>
                                    <span id="change-amount" class="text-lg font-mono font-bold text-emerald-400">$0</span>
                                </div>

                                <button type="button" onclick="processSaleAndPrint()" class="w-full bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-black py-3.5 rounded-xl shadow-lg transition-all flex items-center justify-center space-x-2 text-sm mt-2">
                                    <i data-lucide="printer" class="w-5 h-5"></i>
                                    <span>Registrar Venta y Generar Tirilla</span>
                                </button>
                            </div>
                        </div>

                        <!-- Historial Reciente de Devoluciones -->
                        <div class="bg-white p-4 rounded-2xl border border-amber-200 shadow-sm">
                            <h4 class="font-bold text-amber-900 text-xs uppercase mb-2">Últimas Devoluciones Registradas</h4>
                            <div class="overflow-x-auto">
                                <table class="w-full text-left text-xs">
                                    <tbody id="returns-list"></tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <!-- HISTORIAL DE CAJA -->
            <section id="view-historial" class="hidden space-y-6">
                <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div class="bg-white p-4 rounded-2xl border border-emerald-100 shadow-sm">
                        <p class="text-xs font-bold text-slate-500 uppercase">Ingresos del Día</p>
                        <p id="stat-total-hoy" class="text-2xl font-black text-emerald-800 font-mono mt-1">$0</p>
                    </div>
                    <div class="bg-white p-4 rounded-2xl border border-emerald-100 shadow-sm">
                        <p class="text-xs font-bold text-slate-500 uppercase">Efectivo Neto Caja</p>
                        <p id="stat-efectivo-caja" class="text-2xl font-black text-emerald-700 font-mono mt-1">$0</p>
                    </div>
                    <div class="bg-white p-4 rounded-2xl border border-sky-100 shadow-sm">
                        <p class="text-xs font-bold text-slate-500 uppercase">Total Nequi</p>
                        <p id="stat-total-nequi" class="text-2xl font-black text-sky-700 font-mono mt-1">$0</p>
                    </div>
                    <div class="bg-white p-4 rounded-2xl border border-red-100 shadow-sm">
                        <p class="text-xs font-bold text-slate-500 uppercase">Gastos del Día</p>
                        <p id="stat-total-gastos" class="text-2xl font-black text-red-600 font-mono mt-1">-$0</p>
                    </div>
                </div>

                <div class="bg-white rounded-2xl border border-emerald-100 shadow-sm overflow-hidden">
                    <div class="p-4 border-b border-emerald-100 bg-emerald-50/50 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h3 class="font-bold text-emerald-950 text-sm uppercase">Historial de Ventas e Ingresos</h3>
                            <p id="hist-range-label" class="text-xs text-slate-500 mt-0.5"></p>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                            <input type="date" id="hist-date" onchange="renderSalesHistory()" class="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold bg-white">
                            <button type="button" onclick="setHistoryToday()" class="text-xs bg-emerald-600 text-white font-bold px-3 py-1.5 rounded-lg">Hoy</button>
                            <label class="flex items-center space-x-1.5 text-xs font-bold text-slate-700 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
                                <input type="checkbox" id="hist-all" onchange="renderSalesHistory()">
                                <span>Ver todo</span>
                            </label>
                            <button type="button" onclick="openDayCutModal()" class="text-xs bg-sky-600 hover:bg-sky-700 text-white font-bold px-3 py-1.5 rounded-lg">🖨 Cierre del día</button>
                            <button type="button" onclick="openReceiveMoneyModal()" class="text-xs bg-amber-500 hover:bg-amber-600 text-white font-bold px-3 py-1.5 rounded-lg">💰 Recibir dinero</button>
                            <button type="button" onclick="clearSalesHistory()" class="text-xs bg-red-100 hover:bg-red-200 text-red-700 font-bold px-2.5 py-1.5 rounded-lg">Vaciar</button>
                        </div>
                    </div>
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead>
                                <tr class="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs uppercase">
                                    <th class="py-3 px-4">Fecha / Hora</th>
                                    <th class="py-3 px-4">Comprador</th>
                                    <th class="py-3 px-4">Detalle</th>
                                    <th class="py-3 px-4">Método</th>
                                    <th class="py-3 px-4 text-right">Ingresado</th>
                                    <th class="py-3 px-4 text-right">Acciones</th>
                                </tr>
                            </thead>
                            <tbody id="sales-history-table-body"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <!-- MÓDULO 3: INVENTARIO Y PRODUCCIÓN -->
            <section id="view-inventario" class="hidden space-y-6">
                <div class="bg-white p-5 rounded-2xl border border-emerald-100 shadow-sm">
                    <h3 class="font-bold text-emerald-950 text-sm uppercase mb-3">Registrar Producción / Entrada a Bodega</h3>
                    <form id="production-form" onsubmit="addDailyProduction(event)" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Fecha</label>
                            <input type="date" id="prod-date-entry" required class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Producto</label>
                            <input type="text" id="prod-name-entry" required placeholder="Ej: Bloque Pasteurizado" class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm">
                        </div>
                        <div>
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tipo de Venta</label>
                            <select id="prod-sale-type" onchange="handleSaleTypeChange()" class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50">
                                <option value="kilos">Por Kilos / Bloques</option>
                                <option value="unidad">Por Unidades / Libras</option>
                            </select>
                        </div>
                        <div id="group-blocks" class="sm:col-span-2 grid grid-cols-2 gap-2">
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Bloques</label>
                                <input type="number" id="prod-blocks-entry" min="0" step="any" placeholder="Ej: 15" class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono">
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Kilos Totales</label>
                                <input type="number" id="prod-kilos-entry" min="0" step="any" placeholder="Ej: 45.5" class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono">
                            </div>
                        </div>
                        <div id="group-units" class="hidden sm:col-span-2">
                            <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Cantidad de Unidades</label>
                            <input type="number" id="prod-units-entry" min="0" step="any" placeholder="Ej: 30" class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono">
                        </div>
                        <div>
                            <label id="label-price-unit" class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Precio Base por Kilo ($)</label>
                            <div class="flex gap-2">
                                <input type="number" id="prod-price-entry" required min="1" step="any" placeholder="18000" class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono">
                                <button type="submit" class="bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-4 rounded-xl text-sm shadow-sm whitespace-nowrap">
                                    + Cargar
                                </button>
                            </div>
                        </div>
                    </form>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div class="lg:col-span-8 bg-white rounded-2xl border border-emerald-100 shadow-sm overflow-hidden">
                        <div class="p-4 border-b border-emerald-100 bg-emerald-50/50">
                            <h3 class="font-bold text-emerald-950 text-sm uppercase">Stock Actual en Bodega</h3>
                        </div>
                        <div class="overflow-x-auto">
                            <table class="w-full text-left text-sm">
                                <thead>
                                    <tr class="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs uppercase">
                                        <th class="py-3 px-4">Producto</th>
                                        <th class="py-3 px-4">Precio Base</th>
                                        <th class="py-3 px-4">Disponible</th>
                                        <th class="py-3 px-4 text-right">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody id="inventory-table-body"></tbody>
                            </table>
                        </div>
                    </div>

                    <div class="lg:col-span-4 bg-white p-4 rounded-2xl border border-emerald-100 shadow-sm space-y-3">
                        <h3 class="font-bold text-emerald-950 text-sm uppercase">Últimas Entradas de Producción</h3>
                        <div id="production-history-list" class="space-y-2"></div>
                    </div>
                </div>
            </section>

            <!-- MÓDULO 4: ACOPIO DE LECHE -->
            <section id="view-leche" class="hidden space-y-6">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div class="bg-white p-4 rounded-2xl border border-sky-100 shadow-sm">
                        <p class="text-xs font-bold text-sky-700 uppercase">Litros Recogidos Hoy</p>
                        <p id="stat-milk-today" class="text-2xl font-black text-sky-900 font-mono mt-1">0 L</p>
                    </div>
                    <div class="bg-white p-4 rounded-2xl border border-sky-100 shadow-sm">
                        <p class="text-xs font-bold text-sky-700 uppercase">Costo Leche de Hoy</p>
                        <p id="stat-milk-cost" class="text-2xl font-black text-emerald-800 font-mono mt-1">$0</p>
                    </div>
                    <div class="bg-white p-4 rounded-2xl border border-sky-100 shadow-sm">
                        <p class="text-xs font-bold text-sky-700 uppercase">Proveedores Activos</p>
                        <p id="stat-milk-providers" class="text-2xl font-black text-slate-800 font-mono mt-1">0</p>
                    </div>
                </div>

                <!-- Sub-pestañas de Leche -->
                <div id="milk-tabs-container" class="flex flex-wrap gap-2">
                    <button type="button" id="milk-tab-registro" onclick="switchMilkTab('registro')" class="px-4 py-2 bg-sky-600 text-white font-bold text-sm rounded-xl shadow-sm transition-all whitespace-nowrap">
                        1. Registro Diario de Litros
                    </button>
                    <button type="button" id="milk-tab-proveedores" onclick="switchMilkTab('proveedores')" class="px-4 py-2 bg-slate-100 text-slate-700 font-bold text-sm rounded-xl hover:bg-slate-200 transition-all whitespace-nowrap">
                        2. Proveedores y Quincena
                    </button>
                    <button type="button" id="milk-tab-pagos" onclick="switchMilkTab('pagos')" class="px-4 py-2 bg-slate-100 text-slate-700 font-bold text-sm rounded-xl hover:bg-slate-200 transition-all whitespace-nowrap">
                        3. Historial de Pagos
                    </button>
                </div>

                <!-- Sub-sección 1: Registro Diario -->
                <div id="milk-section-registro" class="space-y-5">
                    <div class="bg-white p-5 rounded-2xl border border-sky-100 shadow-sm">
                        <h3 class="font-bold text-sky-950 text-sm uppercase mb-3">Registrar Entrega de Leche</h3>
                        <form onsubmit="addDailyMilk(event)" class="grid grid-cols-1 sm:grid-cols-4 gap-3">
                            <input type="date" id="daily-milk-date" required class="px-3 py-2.5 rounded-xl border border-slate-200 text-sm">
                            <select id="daily-milk-provider-select" required class="px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50">
                                <option value="">-- Elige un proveedor --</option>
                            </select>
                            <input type="number" id="daily-milk-liters" required min="0.1" step="any" placeholder="Litros (Ej: 40)" class="px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono font-bold">
                            <button type="submit" class="bg-sky-600 hover:bg-sky-700 text-white font-bold py-2.5 px-4 rounded-xl text-sm shadow-sm">
                                + Guardar Litros
                            </button>
                        </form>
                    </div>

                    <!-- Resumen por día -->
                    <div class="bg-white p-5 rounded-2xl border border-sky-100 shadow-sm space-y-3">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h3 class="font-bold text-sky-950 text-sm uppercase">Resumen del Día por Proveedor</h3>
                                <p id="milk-view-label" class="text-xs text-slate-500 mt-0.5"></p>
                            </div>
                            <div class="flex items-center gap-2">
                                <input type="date" id="milk-view-date" onchange="renderDailyMilkTable()" class="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold">
                                <button type="button" onclick="setMilkViewToday()" class="text-xs bg-sky-600 text-white font-bold px-3 py-1.5 rounded-lg">Hoy</button>
                            </div>
                        </div>
                        <div id="milk-day-summary"></div>
                    </div>

                    <!-- Tabla de entregas del día -->
                    <div class="bg-white rounded-2xl border border-sky-100 shadow-sm overflow-hidden">
                        <div class="p-4 border-b border-sky-100 bg-sky-50/50">
                            <h3 class="font-bold text-sky-950 text-sm uppercase">Entregas Registradas en la Fecha</h3>
                        </div>
                        <div class="overflow-x-auto">
                            <table class="w-full text-left text-sm">
                                <thead>
                                    <tr class="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs uppercase">
                                        <th class="py-3 px-4">Fecha</th>
                                        <th class="py-3 px-4">Proveedor</th>
                                        <th class="py-3 px-4">Litros</th>
                                        <th class="py-3 px-4 text-right">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody id="daily-milk-table-body"></tbody>
                            </table>
                        </div>
                    </div>

                    <!-- Auditoría de ediciones de litros -->
                    <div id="milk-edit-log-box" class="bg-white rounded-2xl border border-amber-200 shadow-sm overflow-hidden">
                        <div class="p-4 border-b border-amber-100 bg-amber-50/50 flex flex-wrap items-center justify-between gap-2">
                            <h3 class="font-bold text-amber-950 text-xs uppercase">Historial de Ajustes / Desvíos de Litros</h3>
                            <label class="flex items-center space-x-1.5 text-xs font-bold text-slate-700">
                                <input type="checkbox" id="milk-log-all" onchange="renderMilkEditLog()">
                                <span>Mostrar todos los días</span>
                            </label>
                        </div>
                        <div class="overflow-x-auto">
                            <table class="w-full text-left text-xs">
                                <thead>
                                    <tr class="bg-slate-50 text-slate-600 border-b border-slate-200 uppercase">
                                        <th class="py-2 px-3">Fecha Ajuste</th>
                                        <th class="py-2 px-3">Proveedor</th>
                                        <th class="py-2 px-3">Cambio</th>
                                        <th class="py-2 px-3">Motivo / Destino</th>
                                        <th class="py-2 px-3">Usuario</th>
                                    </tr>
                                </thead>
                                <tbody id="milk-edit-log-body"></tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <!-- Sub-sección 2: Proveedores y Quincena -->
                <div id="milk-section-proveedores" class="hidden space-y-5">
                    <div class="bg-white p-5 rounded-2xl border border-sky-100 shadow-sm">
                        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
                            <h3 class="font-bold text-sky-950 text-sm uppercase">Agregar Proveedor de Leche</h3>
                            <button type="button" onclick="resetQuincena()" class="text-xs bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold px-3 py-1.5 rounded-lg">
                                Cerrar Quincena sin Pagar
                            </button>
                        </div>
                        <form id="provider-form" onsubmit="addMilkProvider(event)" class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <input type="text" id="prov-name" required placeholder="Nombre del Proveedor" class="px-3 py-2.5 rounded-xl border border-slate-200 text-sm">
                            <input type="number" id="prov-price" required min="1" step="any" placeholder="Precio por Litro ($)" class="px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono">
                            <button type="submit" class="bg-sky-600 hover:bg-sky-700 text-white font-bold py-2.5 px-4 rounded-xl text-sm shadow-sm">
                                + Guardar Proveedor
                            </button>
                        </form>
                    </div>

                    <div class="bg-white rounded-2xl border border-sky-100 shadow-sm overflow-hidden">
                        <div class="p-4 border-b border-sky-100 bg-sky-50/50">
                            <h3 class="font-bold text-sky-950 text-sm uppercase">Acumulado Pendiente por Pagar</h3>
                        </div>
                        <div class="overflow-x-auto">
                            <table class="w-full text-left text-sm">
                                <thead>
                                    <tr class="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs uppercase">
                                        <th class="py-3 px-4">Proveedor</th>
                                        <th class="py-3 px-4">Precio / Litro</th>
                                        <th class="py-3 px-4">Litros Pendientes</th>
                                        <th class="py-3 px-4 text-right">Total a Pagar</th>
                                        <th class="py-3 px-4 text-right">Acciones</th>
                                    </tr>
                                </thead>
                                <tbody id="providers-table-body"></tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <!-- Sub-sección 3: Historial de Pagos -->
                <div id="milk-section-pagos" class="hidden">
                    <div class="bg-white rounded-2xl border border-sky-100 shadow-sm overflow-hidden">
                        <div class="p-4 border-b border-sky-100 bg-sky-50/50">
                            <h3 class="font-bold text-sky-950 text-sm uppercase">Pagos Realizados a Proveedores</h3>
                        </div>
                        <div class="overflow-x-auto">
                            <table class="w-full text-left text-sm">
                                <thead>
                                    <tr class="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs uppercase">
                                        <th class="py-3 px-4">Fecha Pago</th>
                                        <th class="py-3 px-4">Proveedor</th>
                                        <th class="py-3 px-4">Litros Pagados</th>
                                        <th class="py-3 px-4">Tarifa</th>
                                        <th class="py-3 px-4 text-right">Total Pagado</th>
                                        <th class="py-3 px-4 text-right">Acción</th>
                                    </tr>
                                </thead>
                                <tbody id="milk-payments-table-body"></tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </section>

            <!-- MÓDULO 5: RENDIMIENTO Y COSTOS (CANTINA 40L) -->
            <section id="view-vehiculos" class="hidden space-y-6">
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div class="bg-white p-4 rounded-2xl border border-amber-100 shadow-sm">
                        <p class="text-xs font-bold text-amber-700 uppercase">Total Cantinas Procesadas</p>
                        <p id="stat-yield-cantinas" class="text-2xl font-black text-slate-900 font-mono mt-1">0 Cantinas</p>
                    </div>
                    <div class="bg-white p-4 rounded-2xl border border-amber-100 shadow-sm">
                        <p class="text-xs font-bold text-amber-700 uppercase">Promedio Producto Seleccionado</p>
                        <p id="stat-yield-promedio" class="text-xl font-black text-amber-800 font-mono mt-1">8.25 kg/cant (Meta)</p>
                    </div>
                    <div class="bg-white p-4 rounded-2xl border border-emerald-100 shadow-sm">
                        <p class="text-xs font-bold text-emerald-700 uppercase">Ganancia Promedio por Lote</p>
                        <p id="stat-yield-profit" class="text-2xl font-black text-emerald-700 font-mono mt-1">$0</p>
                    </div>
                </div>

                <div class="bg-white p-5 rounded-2xl border border-amber-200 shadow-sm space-y-4">
                    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-amber-100 pb-3">
                        <h3 class="font-bold text-amber-950 text-sm uppercase">Calcular y Registrar Rendimiento del Lote</h3>
                        <span id="live-cantinas-badge" class="text-xs font-mono font-bold bg-amber-100 text-amber-900 px-3 py-1 rounded-full">0.00 cantinas (0 L)</span>
                    </div>

                    <form id="yield-form" onsubmit="addYieldLog(event)" class="space-y-4">
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Fecha de Producción</label>
                                <input type="date" id="yield-date" onchange="onYieldDateChange()" required class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm">
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Producto Elaborado</label>
                                <select id="yield-product-select" onchange="onYieldProductSelectChange()" class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50">
                                    <option value="Bloque Pasteurizado">Bloque Pasteurizado</option>
                                    <option value="Queso Criollo">Queso Criollo</option>
                                    <option value="Queso por Libras">Queso por Libras</option>
                                    <option value="Cuajada">Cuajada</option>
                                    <option value="Personalizado">Otro / Personalizado...</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Nombre en Historial</label>
                                <input type="text" id="yield-product-name" oninput="onYieldProductNameInput()" required value="Bloque Pasteurizado" class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold">
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Presentación / Medida</label>
                                <select id="yield-type" onchange="handleYieldTypeChange()" class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50">
                                    <option value="kilos">Kilos (kg)</option>
                                    <option value="libras">Libras (lb)</option>
                                    <option value="unidades">Unidades (und)</option>
                                </select>
                            </div>
                        </div>

                        <div id="milk-pull-details" class="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 text-xs text-slate-600">
                            Selecciona una fecha de producción...
                        </div>

                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Litros Utilizados</label>
                                <input type="number" id="yield-liters" oninput="onYieldLitersInput()" required min="1" step="any" placeholder="Ej: 400" class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono font-bold">
                            </div>
                            <div>
                                <label class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Costo Total Leche ($)</label>
                                <input type="number" id="yield-milk-cost" oninput="updateYieldLivePreview()" required min="1" step="any" placeholder="Ej: 680000" class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono font-bold">
                            </div>
                            <div>
                                <label id="yield-target-label" class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Tu Meta / Promedio (kg/cant)</label>
                                <input type="number" id="yield-custom-target" oninput="onYieldTargetInput()" step="any" value="8.25" class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono">
                            </div>
                            <div>
                                <label id="yield-weight-label" class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Peso Total Obtenido (Kilos)</label>
                                <input type="number" id="yield-weight-val" oninput="updateYieldLivePreview()" required min="0.1" step="any" placeholder="Ej: 85.5" class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono font-bold">
                            </div>
                            <div>
                                <label id="yield-price-label" class="block text-[11px] font-bold text-slate-600 uppercase mb-1">Precio de Venta por Kilo ($)</label>
                                <input type="number" id="yield-sale-price" oninput="updateYieldLivePreview()" required min="1" step="any" placeholder="Ej: 18000" class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono font-bold">
                            </div>
                        </div>

                        <!-- Vista previa en vivo -->
                        <div class="bg-slate-900 text-white rounded-2xl p-4 grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                            <div>
                                <p class="text-slate-400 uppercase text-[10px] font-bold">Rendimiento Cantina (40L)</p>
                                <p id="live-promedio-val" class="font-mono font-black text-sm text-slate-300 mt-0.5">0.00 kg/cant</p>
                                <p id="live-meta-status" class="font-bold text-slate-300 text-[11px] mt-0.5">Meta: 8.25 kg/cant</p>
                            </div>
                            <div>
                                <p class="text-slate-400 uppercase text-[10px] font-bold">Costo Materia Prima</p>
                                <p id="live-unit-cost" class="font-mono font-black text-sm text-amber-300 mt-0.5">$0 / kg</p>
                            </div>
                            <div>
                                <p class="text-slate-400 uppercase text-[10px] font-bold">Venta Estimada Lote</p>
                                <p id="live-total-sale" class="font-mono font-black text-sm text-sky-300 mt-0.5">$0</p>
                            </div>
                            <div>
                                <p class="text-slate-400 uppercase text-[10px] font-bold">Ganancia Bruta Lote</p>
                                <p id="live-net-profit" class="font-mono font-black text-sm text-slate-300 mt-0.5">$0</p>
                            </div>
                        </div>

                        <button type="submit" id="yield-submit-btn" class="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold py-3 rounded-xl text-sm transition-all shadow-md">
                            Guardar Registro de Rendimiento
                        </button>
                    </form>
                </div>

                <div class="bg-white rounded-2xl border border-amber-100 shadow-sm overflow-hidden">
                    <div class="p-4 border-b border-amber-100 bg-amber-50/50">
                        <h3 class="font-bold text-amber-950 text-sm uppercase">Historial de Rendimientos por Lote</h3>
                    </div>
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead>
                                <tr class="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs uppercase">
                                    <th class="py-3 px-4">Producto / Fecha</th>
                                    <th class="py-3 px-4">Cantinas (40L)</th>
                                    <th class="py-3 px-4">Producción</th>
                                    <th class="py-3 px-4">Rendimiento</th>
                                    <th class="py-3 px-4 text-right">Costo vs Venta Unit.</th>
                                    <th class="py-3 px-4 text-right">Ganancia Lote</th>
                                    <th class="py-3 px-4 text-right">Acción</th>
                                </tr>
                            </thead>
                            <tbody id="yield-table-body"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <!-- MÓDULO DE GASTOS -->
            <section id="view-gastos" class="hidden space-y-6">
                <div class="bg-white p-5 rounded-2xl border border-red-100 shadow-sm">
                    <h3 class="font-bold text-red-950 text-sm uppercase mb-3">Registrar Gasto Operativo, Transporte o Insumo</h3>
                    <form id="expense-form" onsubmit="addExpense(event)" class="grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <input type="date" id="exp-date-entry" required class="px-3 py-2.5 rounded-xl border border-slate-200 text-sm">
                        <input type="text" id="exp-name-entry" required placeholder="Concepto (Ej: Gasolina, Cuajo, Sal, Bolsas)" class="sm:col-span-2 px-3 py-2.5 rounded-xl border border-slate-200 text-sm">
                        <div class="flex gap-2">
                            <input type="number" id="exp-amount-entry" required min="1" step="any" placeholder="Valor ($)" class="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono">
                            <button type="submit" class="bg-red-600 hover:bg-red-700 text-white font-bold px-4 rounded-xl text-sm shadow-sm whitespace-nowrap">
                                + Gasto
                            </button>
                        </div>
                    </form>
                </div>

                <div class="bg-white rounded-2xl border border-red-100 shadow-sm overflow-hidden">
                    <div class="p-4 border-b border-red-100 bg-red-50/40 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h3 class="font-bold text-red-950 text-sm uppercase">Historial de Gastos, Pagos y Devoluciones</h3>
                            <p id="exp-filter-label" class="text-xs text-slate-500 mt-0.5"></p>
                        </div>
                        <div class="flex flex-wrap items-center gap-2">
                            <input type="date" id="exp-filter-date" onchange="renderExpensesTable()" aria-label="Ver gastos de una fecha" class="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold bg-white">
                            <button type="button" onclick="setExpensesFilterToday()" class="text-xs bg-red-600 text-white font-bold px-3 py-1.5 rounded-lg">Hoy</button>
                            <button type="button" onclick="clearExpensesFilter()" class="text-xs bg-white border border-slate-200 text-slate-700 font-bold px-3 py-1.5 rounded-lg">Todos los días</button>
                        </div>
                    </div>
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead>
                                <tr class="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs uppercase">
                                    <th class="py-3 px-4">Fecha</th>
                                    <th class="py-3 px-4">Concepto</th>
                                    <th class="py-3 px-4 text-right">Valor</th>
                                    <th class="py-3 px-4 text-right">Acción</th>
                                </tr>
                            </thead>
                            <tbody id="expenses-table-body"></tbody>
                        </table>
                    </div>
                </div>
            </section>

            <!-- MÓDULO 6: BALANCE MENSUAL Y EXPORTACIÓN -->
            <section id="view-contabilidad" class="hidden space-y-6">
                <div class="bg-white p-4 rounded-2xl border border-emerald-100 shadow-sm flex flex-wrap items-center justify-between gap-3">
                    <div class="flex items-center gap-3">
                        <label class="text-xs font-bold text-emerald-950 uppercase">Mes a Consultar:</label>
                        <input type="month" id="balance-month" onchange="renderMonthlyBalance()" class="px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold">
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <select id="export-kind" class="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-slate-50">
                            <option value="ventas">Excel: Ventas y Abonos</option>
                            <option value="deudas">Excel: Cuentas por Cobrar</option>
                            <option value="gastos">Excel: Gastos y Devoluciones</option>
                            <option value="devoluciones">Excel: Detalle Devoluciones</option>
                            <option value="leche">Excel: Acopio de Leche</option>
                            <option value="cambiosleche">Excel: Cambios en Litros</option>
                            <option value="pagos">Excel: Pagos a Proveedores</option>
                            <option value="rendimientos">Excel: Rendimientos</option>
                            <option value="inventario">Excel: Inventario</option>
                            <option value="clientes">Excel: Compradores</option>
                        </select>
                        <button type="button" onclick="exportCsv()" class="text-xs bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-3 py-2 rounded-xl">
                            Descargar Excel (.csv)
                        </button>
                        <button type="button" onclick="exportBackup()" class="text-xs bg-slate-800 hover:bg-slate-900 text-white font-bold px-3 py-2 rounded-xl">
                            Copia Seguridad
                        </button>
                    </div>
                </div>

                <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div class="bg-white p-4 rounded-2xl border border-emerald-100 shadow-sm">
                        <p class="text-xs font-bold text-slate-500 uppercase">Ingresos Reales del Mes</p>
                        <p id="monthly-total-sales" class="text-2xl font-black text-emerald-800 font-mono mt-1">$0</p>
                    </div>
                    <div class="bg-white p-4 rounded-2xl border border-sky-100 shadow-sm">
                        <p class="text-xs font-bold text-slate-500 uppercase">Ingresos Nequi Mes</p>
                        <p id="monthly-total-nequi" class="text-2xl font-black text-sky-700 font-mono mt-1">$0</p>
                    </div>
                    <div class="bg-white p-4 rounded-2xl border border-red-100 shadow-sm">
                        <p class="text-xs font-bold text-slate-500 uppercase">Egresos y Leche Mes</p>
                        <p id="monthly-total-expenses" class="text-2xl font-black text-red-600 font-mono mt-1">-$0</p>
                    </div>
                    <div class="bg-emerald-950 text-white p-4 rounded-2xl shadow-md">
                        <p class="text-xs font-bold text-emerald-300 uppercase">Utilidad Neta del Mes</p>
                        <p id="monthly-net-profit" class="text-2xl font-black text-emerald-400 font-mono mt-1">$0</p>
                    </div>
                </div>

                <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div class="chart-box"><h3>Dinero cobrado por día</h3><div id="chart-sales-days"></div></div>
                    <div class="chart-box"><h3>Ganancia neta por lote (rendimiento)</h3><div id="chart-yield-lots"></div></div>
                </div>

                <div class="bg-white rounded-2xl border border-emerald-100 shadow-sm overflow-hidden">
                    <div class="p-4 border-b border-emerald-100 bg-emerald-50/50">
                        <h3 class="font-bold text-emerald-950 text-sm uppercase">Libro Mayor de Movimientos del Mes</h3>
                    </div>
                    <div class="overflow-x-auto">
                        <table class="w-full text-left text-sm">
                            <thead>
                                <tr class="bg-slate-50 text-slate-600 border-b border-slate-200 text-xs uppercase">
                                    <th class="py-3 px-4">Fecha</th>
                                    <th class="py-3 px-4">Módulo</th>
                                    <th class="py-3 px-4">Concepto</th>
                                    <th class="py-3 px-4">Tipo</th>
                                    <th class="py-3 px-4 text-right">Monto</th>
                                </tr>
                            </thead>
                            <tbody id="monthly-detailed-transactions-body"></tbody>
                        </table>
                    </div>
                </div>
            </section>

        </main>
    </div>

    <!-- MODAL PRIVADO DE LECTURA OBLIGATORIA Y FORMULARIOS UNIFICADOS -->
    <div id="custom-dialog-modal" role="dialog" aria-modal="true" aria-labelledby="cd-title" class="fixed inset-0 bg-slate-950/80 backdrop-blur-sm hidden items-center justify-center p-4 z-50">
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
    </div>

    <!-- MODAL DE TIRILLA DE VENTA -->
    <div id="toast-root" aria-live="polite" aria-atomic="false"></div>

    <div id="cart-bar" class="cart-bar hidden">
        <div><span id="cart-bar-count" class="text-xs text-emerald-300 block"></span><strong id="cart-bar-total">$0</strong></div>
        <button type="button" onclick="scrollToCheckout()">Cobrar</button>
    </div>

    <div id="more-sheet" class="more-sheet hidden" role="dialog" aria-modal="true" aria-label="Más secciones" onclick="if(event.target===this)closeMoreSheet()">
        <div class="more-sheet-card">
            <button type="button" class="more-item" onclick="goModule('historial')"><i data-lucide="receipt"></i><span>Historial de caja</span></button>
            <button type="button" class="more-item" onclick="goModule('inventario')"><i data-lucide="package"></i><span>Inventario</span></button>
            <button type="button" class="more-item" onclick="goModule('vehiculos')"><i data-lucide="scale"></i><span>Rendimiento</span></button>
            <button type="button" class="more-item" onclick="goModule('gastos')"><i data-lucide="wallet"></i><span>Gastos</span></button>
            <button type="button" class="more-item" onclick="goModule('contabilidad')"><i data-lucide="bar-chart-3"></i><span>Balance mensual</span></button>
            <button type="button" class="more-item" onclick="closeMoreSheet(); openReportModal()"><i data-lucide="life-buoy"></i><span>Reportar un problema</span></button>
            <button type="button" class="more-item" onclick="closeMoreSheet(); openConfigModal()"><i data-lucide="settings"></i><span>Configuración</span></button>
        </div>
    </div>

    <nav id="bottom-nav" class="bottom-nav hidden" aria-label="Navegación principal">
        <button type="button" class="bn-btn" data-mod="hoy" onclick="switchModule('hoy')"><i data-lucide="layout-dashboard"></i><span>Hoy</span></button>
        <button type="button" class="bn-btn" data-mod="ventas" onclick="switchModule('ventas')"><i data-lucide="shopping-cart"></i><span>Vender</span></button>
        <button type="button" class="bn-btn" data-mod="cuentas" onclick="switchModule('cuentas')"><i data-lucide="users"></i><span>Cobrar</span></button>
        <button type="button" class="bn-btn" data-mod="leche" onclick="switchModule('leche')"><i data-lucide="droplets"></i><span>Leche</span></button>
        <button type="button" class="bn-btn" data-mod="mas" onclick="openMoreSheet()"><i data-lucide="menu"></i><span>Más</span></button>
    </nav>

    <div id="modal-receipt" role="dialog" aria-modal="true" aria-label="Comprobante de venta" class="fixed inset-0 bg-black/70 hidden items-center justify-center p-4 z-50">
        <div class="bg-white rounded-2xl max-w-sm w-full overflow-hidden shadow-2xl">
            <div id="receipt-printable-area" class="p-5 font-mono text-xs text-slate-900 space-y-3">
                <div class="text-center border-b border-dashed border-slate-400 pb-3">
                    <h4 id="receipt-company" class="font-black text-base uppercase">VALLE LÁCTEO</h4>
                    <p class="text-[11px] text-slate-500">Comprobante de Venta Directa</p>
                    <p id="receipt-date" class="text-[11px] text-slate-600 mt-1"></p>
                </div>

                <div class="space-y-1 border-b border-dashed border-slate-400 pb-2">
                    <p><strong>Cliente:</strong> <span id="receipt-client"></span></p>
                    <p><strong>Método Pago:</strong> <span id="receipt-payment-method"></span></p>
                </div>

                <table class="w-full text-xs">
                    <thead>
                        <tr class="border-b border-slate-300 text-left">
                            <th class="pb-1">Detalle</th>
                            <th class="pb-1 text-right">Valor</th>
                        </tr>
                    </thead>
                    <tbody id="receipt-items-body" class="divide-y divide-slate-100"></tbody>
                </table>

                <div class="border-t border-dashed border-slate-400 pt-2 space-y-1">
                    <div id="receipt-subtotal-row" style="display:none;" class="flex justify-between text-slate-600">
                        <span>Subtotal Venta:</span>
                        <span id="receipt-subtotal" class="font-bold">$0</span>
                    </div>
                    <div id="receipt-return-row" style="display:none;" class="flex justify-between text-amber-800 font-bold">
                        <span>(-) Devolución:</span>
                        <span id="receipt-return">-$0</span>
                    </div>
                    <div class="flex justify-between font-black text-sm pt-1">
                        <span>TOTAL NETO:</span>
                        <span id="receipt-total">$0</span>
                    </div>
                    <div class="flex justify-between">
                        <span>Dinero Recibido:</span>
                        <span id="receipt-received" class="font-bold">$0</span>
                    </div>
                    <div id="receipt-abono-row" style="display:none;" class="flex justify-between text-emerald-700 font-bold">
                        <span>Abono a deudas:</span>
                        <span id="receipt-abono">$0</span>
                    </div>
                    <div id="receipt-change-row" class="flex justify-between text-emerald-800 font-bold">
                        <span>Cambio / Vueltas:</span>
                        <span id="receipt-change">$0</span>
                    </div>
                    <div id="receipt-debt-row" style="display:none;" class="flex justify-between text-amber-800 font-bold">
                        <span>Quedó Fiado:</span>
                        <span id="receipt-debt">$0</span>
                    </div>
                </div>

                <div class="text-center border-t border-dashed border-slate-400 pt-3 text-[11px] text-slate-500">
                    <p>¡Gracias por su compra!</p>
                    <p>Producto Fresco de Calidad</p>
                </div>
            </div>

            <div class="bg-slate-100 p-3 flex gap-2 no-print">
                <button type="button" onclick="triggerPrint()" class="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2.5 rounded-xl text-xs flex items-center justify-center space-x-1">
                    <i data-lucide="printer" class="w-4 h-4"></i>
                    <span>Imprimir / RawBT</span>
                </button>
                <button type="button" onclick="closeReceiptModal()" class="px-4 py-2.5 bg-slate-300 hover:bg-slate-400 text-slate-800 font-bold rounded-xl text-xs">
                    Cerrar
                </button>
            </div>
        </div>
    </div>

    <!-- MODAL: CIERRE DE VENTAS DEL DÍA (tirilla con todas las ventas) -->
    <div id="modal-daycut" role="dialog" aria-modal="true" aria-label="Cierre de ventas del día" class="fixed inset-0 bg-black/70 hidden items-center justify-center p-4 z-50">
        <div class="bg-white rounded-2xl max-w-sm w-full overflow-hidden shadow-2xl flex flex-col" style="max-height:90vh">
            <div id="daycut-printable-area" class="p-5 font-mono text-xs text-slate-900 space-y-3 overflow-y-auto"></div>
            <div class="bg-slate-100 p-3 flex gap-2 no-print">
                <button type="button" onclick="triggerDayCutPrint()" class="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-2.5 rounded-xl text-xs flex items-center justify-center space-x-1">
                    <i data-lucide="printer" class="w-4 h-4"></i>
                    <span>Imprimir / RawBT</span>
                </button>
                <button type="button" onclick="closeDayCutModal()" class="px-4 py-2.5 bg-slate-300 hover:bg-slate-400 text-slate-800 font-bold rounded-xl text-xs">
                    Cerrar
                </button>
            </div>
        </div>
    </div>

    <!-- MODAL DE CONFIGURACIÓN Y COPIA DE SEGURIDAD -->
    <div id="modal-report" role="dialog" aria-modal="true" aria-labelledby="report-title" class="fixed inset-0 bg-black/70 hidden items-center justify-center p-4 z-50">
        <div class="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl overflow-y-auto" style="max-height:92vh">
            <div class="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 id="report-title" class="font-black text-emerald-950 text-base uppercase">Reportar un problema</h3>
                <button type="button" onclick="closeReportModal()" class="text-slate-400 hover:text-slate-700 font-bold px-2" aria-label="Cerrar">✕</button>
            </div>
            <p class="text-sm text-slate-600">Cuéntanos qué pasó. Se abrirá WhatsApp con el mensaje ya escrito y solo tienes que tocar <b>Enviar</b>.</p>
            <div class="flex flex-wrap gap-2" role="group" aria-label="Tipo de reporte">
                <button type="button" class="chip active" data-rtype="Algo falla" onclick="setReportType(this)">🐞 Algo falla</button>
                <button type="button" class="chip" data-rtype="Sugerencia" onclick="setReportType(this)">💡 Sugerencia</button>
                <button type="button" class="chip" data-rtype="Una duda" onclick="setReportType(this)">❓ Una duda</button>
            </div>
            <div>
                <label for="report-text" class="block text-xs font-bold text-slate-700 uppercase mb-1">¿Qué está pasando?</label>
                <textarea id="report-text" rows="5" maxlength="1200" oninput="updateReportCount()" placeholder="Ej: Al registrar una venta con Nequi me sale un error y no deja guardar..." class="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"></textarea>
                <p id="report-count" class="text-[11px] text-slate-400 text-right mt-1">0/1200</p>
            </div>
            <label class="flex items-start gap-2 text-xs text-slate-600">
                <input type="checkbox" id="report-tech" checked class="mt-0.5">
                <span>Incluir datos técnicos (versión, pantalla y dispositivo) para encontrar el error más rápido. No se envía ninguna contraseña.</span>
            </label>
            <div class="flex flex-col sm:flex-row gap-2">
                <button type="button" id="report-send" onclick="sendReportWhatsApp()" class="report-wa flex-1">Enviar por WhatsApp</button>
                <button type="button" onclick="copyReport()" class="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold px-4 py-3 rounded-xl text-sm">Copiar mensaje</button>
            </div>
        </div>
    </div>

    <div id="modal-config" role="dialog" aria-modal="true" aria-label="Configuración y respaldo" class="fixed inset-0 bg-black/70 hidden items-center justify-center p-4 z-50">
        <div class="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div class="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 class="font-black text-emerald-950 text-base uppercase">Configuración y Respaldo</h3>
                <button type="button" onclick="closeConfigModal()" class="text-slate-400 hover:text-slate-700 font-bold px-2" aria-label="Cerrar configuración">✕</button>
            </div>

            <div class="space-y-2">
                <label class="block text-xs font-bold text-slate-700 uppercase">Nombre de la Empresa</label>
                <div class="flex gap-2">
                    <input type="text" id="modal-company-name-input" class="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold">
                    <button type="button" onclick="saveCompanyName()" class="bg-emerald-700 hover:bg-emerald-800 text-white font-bold px-4 py-2 rounded-xl text-xs">
                        Guardar
                    </button>
                </div>
            </div>

            <div id="team-section" class="border-t border-slate-100 pt-4 space-y-2">
                <p class="text-xs font-bold text-slate-700 uppercase">Equipo de ventas</p>
                <div id="team-list" class="space-y-2"></div>
            </div>

            <div class="border-t border-slate-100 pt-4">
                <label class="flex items-center justify-between gap-3 cursor-pointer">
                    <span><span class="block text-xs font-bold text-slate-700 uppercase">Fondo animado</span><span class="block text-[11px] text-slate-500">Apágalo si tu teléfono es lento o quieres ahorrar batería.</span></span>
                    <input type="checkbox" id="bg-fx-toggle" class="switch" onchange="setAppBackground(this.checked)" aria-label="Fondo animado">
                </label>
            </div>

            <div class="border-t border-slate-100 pt-4 space-y-2">
                <label for="ticket-width-select" class="block text-xs font-bold text-slate-700 uppercase">Ancho de la tirilla</label>
                <div class="flex gap-2">
                    <select id="ticket-width-select" onchange="setTicketWidth(this.value)" class="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50">
                        <option value="58">Impresora de 58 mm</option>
                        <option value="80">Impresora de 80 mm</option>
                    </select>
                    <button type="button" onclick="showReleaseNotes(true)" class="bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold px-4 py-2 rounded-xl text-xs">Ver novedades</button>
                </div>
            </div>

            <div class="border-t border-slate-100 pt-4 space-y-2">
                <p class="text-xs font-bold text-slate-700 uppercase">Copia de Seguridad en Archivo (.json)</p>
                <div class="flex flex-wrap gap-2">
                    <button type="button" onclick="exportBackup()" class="flex-1 bg-slate-800 hover:bg-slate-900 text-white font-bold py-2.5 px-3 rounded-xl text-xs">
                        Descargar Respaldo
                    </button>
                    <label class="flex-1 bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold py-2.5 px-3 rounded-xl text-xs text-center cursor-pointer">
                        Restaurar Respaldo
                        <input type="file" accept=".json" onchange="importBackupFile(this)" class="hidden">
                    </label>
                </div>
            </div>
        </div>
    </div>

    <script src="./login-fx.js?v=17" defer></script>
    <script src="./app-fx.js?v=17" defer></script>
    <script type="module" src="./app.js?v=17"></script>
    <script>
        if ('serviceWorker' in navigator) {
            const hadController = !!navigator.serviceWorker.controller;
            let reloading = false;
            navigator.serviceWorker.addEventListener('controllerchange', () => {
                if (!hadController || reloading) return;
                if (document.getElementById('update-banner')) return;
                const bar = document.createElement('div');
                bar.id = 'update-banner';
                bar.className = 'update-banner';
                bar.setAttribute('role', 'alert');
                bar.innerHTML = '<span>Hay una versión nueva de la app.</span><button type="button" id="update-now">Actualizar</button>';
                document.body.appendChild(bar);
                document.getElementById('update-now').onclick = () => { reloading = true; location.reload(); };
            });
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('./sw.js').then((reg) => {
                    setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
                }).catch(() => {});
            });
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {});
            });
        }
    </script>
</body>
</html>