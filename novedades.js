// ============================================================
//  NOVEDADES DE LA APP
//  Para anunciar una mejora nueva:
//   1) Sube APP_VERSION (ej: '12')
//   2) Agrega un bloque nuevo AL INICIO de NOVEDADES
//   3) Cambia ?v=ANTERIOR por ?v=NUEVA en index.html, app.js y sw.js (y CACHE_NAME en sw.js)
//  Cada usuario verá el aviso UNA sola vez, la próxima vez que entre.
// ============================================================
export const APP_VERSION = '32';

export const NOVEDADES = [
    {
        version: '32',
        titulo: 'Cierre por semana y faltantes',
        cambios: ['En Balance Mensual: cierre por semana (lunes a domingo) y registro de plata que falta, para ver lo que hay realmente.']
    },
    {
        version: '31',
        titulo: 'Cierre por día y quincena',
        cambios: ['En Balance Mensual: ventas, gastos, plata que debe haber y bodega, por día o quincena, con descarga a Excel.']
    },
    {
        version: '30',
        titulo: 'Bodega del día más precisa',
        cambios: ['Si un producto se borró y se volvió a crear, ya no se mezclan los movimientos del producto anterior.']
    },
    {
        version: '29',
        titulo: 'Reporte de bodega corregido',
        cambios: ['Por cada día: lo que había, lo que entró, lo que salió y lo que quedó, partiendo del inventario actual.']
    },
    {
        version: '28',
        titulo: 'Reporte diario y stock más seguro',
        cambios: [
            'En Inventario: reporte por día (leche, entradas y salidas), bodega y descarga a Excel.',
            'Corregido: con señal débil o sin señal, el stock podía descontarse o sumarse dos veces.'
        ]
    },
    {
        version: '27',
        titulo: 'Historial de producción por días',
        cambios: [
            'En Inventario, las entradas de producción ya no se limitan a las últimas 10: se ven todas, agrupadas por día.',
            'Elige una fecha para ver qué subiste ese día (aunque haya sido hace meses), o toca "Todos los días".',
            'Si ese día no registraste producción, la app te lo dice.',
            'Si dos celulares cargan producción a la vez, ya no se pisan: se guardan las dos.',
            'Nuevo Excel de "Entradas de Producción" en Configuración.',
            'Al modificar una venta, ahora también se revisa que haya bloques suficientes.'
        ]
    },
    {
        version: '26',
        titulo: 'Más claro y más vivo',
        cambios: [
            'Chulo grande al registrar una venta o un abono, y el producto vuela al carrito.',
            'Tanque de leche en "Hoy": lleno equivale a tu mejor día.',
            'Deudas con color según su antigüedad: verde (hasta 7 días), amarillo (hasta 30) y rojo.',
            'Siluetas de carga mientras llegan los datos.'
        ]
    },
    {
        version: '25',
        titulo: 'Recupera tu contraseña',
        cambios: [
            'En el ingreso: "¿Olvidaste tu contraseña?" te envía un enlace al correo.',
            'Mejor instalación en iPhone, Android y computador.'
        ]
    },
    {
        version: '24',
        titulo: 'Pantallas con más movimiento',
        cambios: [
            'Cada sección abre con su título apareciendo palabra por palabra.',
            'Las tarjetas y sus cifras entran en cascada.'
        ]
    },
    {
        version: '23',
        titulo: 'Correcciones en Ventas',
        cambios: [
            'Sin bloques en bodega ya no se puede vender.',
            'El resumen de venta se vacía apenas se registra.'
        ]
    },
    {
        version: '22',
        titulo: '¡Tirilla más clara y alertas de inventario!',
        cambios: [
            'La tirilla muestra cada producto con cantidad x precio y su valor.',
            'Avisos de producto agotado o por acabarse en Ventas y al terminar una venta.',
            'Al tocar un producto sin stock ahora sale un aviso.'
        ]
    },
    {
        version: '21',
        titulo: '¡Más vida y más detalles!',
        cambios: [
            'Bienvenida con una botella que se llena de leche.',
            'El fondo cambia de colores según la hora: amanecer, día, atardecer y noche, y se mueve al hacer scroll.',
            'En "Hoy": saludo con sol o luna, y un anillo de META DEL DÍA. Toca el anillo para fijar cuánto quieres vender; al cumplirla hay celebración.',
            'Al registrar una venta, las monedas vuelan a "Hoy" y la tirilla aparece como si se estuviera imprimiendo.',
            'Al saldar una factura salen estrellas, las barras de las gráficas son de leche, y los mensajes vacíos tienen una botellita.',
            'Los números saltan al llegar a su valor, los íconos de las pestañas rebotan y el stock bajo late.',
            'El botón de ingresar muestra una ruedita mientras verifica. Todo se apaga en Configuración → "Animaciones y fondo animado".'
        ]
    },
    {
        version: '20',
        titulo: '¡Modo oscuro y la app aún más fluida!',
        cambios: [
            'Nuevo modo oscuro: toca la lunita de arriba y toda la app cambia con una animación. La tirilla sigue saliendo blanca al imprimir.',
            'En el celular, las ventanas ahora suben desde abajo como hojas y las cierras arrastrándolas hacia abajo.',
            'Puedes pasar de una sección a otra deslizando el dedo hacia los lados, y cada pantalla entra desde el lado correcto.',
            'En el carrito, desliza un producto hacia la izquierda para quitarlo.',
            'Las filas nuevas entran con un destello, los cajones de "Ver mercancía" se abren y cierran suave, y las gráficas se dibujan solas.',
            'Las tarjetas brillan siguiendo el cursor, los productos se inclinan en 3D, y los avisos tienen su ícono (✓ ! ✕).',
            'Vibra suavemente al tocar y al registrar una venta (en celulares que lo permiten). Todo se apaga en Configuración → "Animaciones y fondo animado".'
        ]
    },
    {
        version: '19',
        titulo: '¡La app ahora es mucho más viva y moderna!',
        cambios: [
            'Ingreso renovado: luces de colores que se mueven de fondo, título que aparece con efecto y botón que respira.',
            'Al entrar te da la bienvenida con una animación rápida.',
            'La pestaña activa tiene una barra de color que se desliza, y arriba aparece una línea de progreso al cambiar de pantalla.',
            'Las cifras de "Hoy" y de Cuentas por Cobrar suben contando hasta su valor.',
            'Los botones brillan y hacen una onda al tocarlos, y al registrar una venta sale un confeti.',
            'Puedes apagar todo en Configuración → "Animaciones y fondo animado".'
        ]
    },
    {
        version: '18',
        titulo: '¡Cobra facturas viejas al vender y mira lo fiado por día!',
        cambios: [
            'En Ventas: si el cliente tiene facturas anteriores, aparecen en el cobro. Marcas cuáles te paga hoy (o solo una parte) y se descuentan solas.',
            'La tirilla ahora muestra la factura de hoy y el pago de cada factura anterior: lo que debía, lo que pagó y lo que le queda.',
            'Cuentas por Cobrar: elige un día (o un rango) y mira a quién le fiaste, agrupado por día con el total de cada día.',
            'Al final de Cuentas por Cobrar hay un totalizado: cada comprador con todas las facturas que debe y su total.'
        ]
    },
    {
        version: '17',
        titulo: '¡Cierre de caja y control de deudas!',
        cambios: [
            'Historial de Caja: ahora puedes MODIFICAR cualquier venta o abono (cliente, cantidades, precio, fiado, método de pago).',
            'Nuevo botón "Cierre del día": ventas por cliente, efectivo, Nequi, fiado, gastos y lo que debes tener en caja. Se imprime en la misma impresora de la tirilla.',
            'Gastos ahora se muestran por días, con el total de cada día y el total general.',
            'Balance Mensual: nueva sección "Deuda del negocio" para agregar deudas antiguas e ingresos externos, y ver mes a mes por qué sube o baja la deuda.',
            'Se quitó el botón flotante de Reportar (sigue el de arriba y el de Más).'
        ]
    },
    {
        version: '16',
        titulo: '¡Pago de leche por fechas!',
        cambios: [
            'En Acopio de Leche → Proveedores, el botón "Pagar" ahora te deja elegir de qué día a qué día vas a pagar.',
            'Te muestra cuántos litros y cuánto es, y lo que no pagas queda pendiente y sigue sumando.',
            'El historial de pagos anota los días que cubrió cada pago.'
        ]
    },
    {
        version: '15',
        titulo: '¡Llegan los vendedores!',
        cambios: [
            'Nuevo tipo de cuenta: "Vendedor de Ruta". Solo ve la pantalla de Ventas y el dueño lo aprueba en Configuración → Equipo de ventas.',
            'Cada venta queda marcada con quién la hizo. En "Hoy" ves por vendedor qué salió, qué volvió y cuánto debe entregar.',
            'Varios celulares pueden vender a la vez, incluso sin señal, sin pisarse las ventas ni el inventario.'
        ]
    },
    {
        version: '14',
        titulo: '¡Más novedades!',
        cambios: [
            'Nuevo botón "Reportar" (salvavidas naranja): si algo falla, cuéntanos y se abre WhatsApp con el mensaje listo.',
            'La app ahora tiene un fondo animado suave. Puedes apagarlo en Configuración.'
        ]
    },
    {
        version: '13',
        titulo: '¡Nueva pantalla de ingreso!',
        cambios: [
            'El ingreso ahora tiene un fondo animado y una tarjeta que reacciona al mouse.',
            'Puedes ver u ocultar la contraseña con el ojito.',
            'Todo lo demás sigue funcionando igual.'
        ]
    },
    {
        version: '12',
        titulo: '¡Nuevo diseño!',
        cambios: [
            'La app estrena colores y un diseño más moderno.',
            'Las tarjetas y botones se mueven y resaltan al pasar el cursor.',
            'La pantalla "Hoy" ahora tiene tarjetas de colores fáciles de leer.',
            'Nueva pantalla de ingreso, más fluida y vistosa.'
        ]
    },
    {
        version: '11',
        titulo: '¡La app mejoró!',
        cambios: [
            'Nueva pantalla "Hoy": ventas, caja, cartera, stock bajo y leche del día, con cierre de caja para compartir por WhatsApp.',
            'En el celular ahora hay una barra de botones abajo para moverte más rápido.',
            'Vender es más ágil: buscador de productos, filtros, botones de pago rápido y barra fija con el total.',
            'Funciona sin señal: lo que registres se guarda en el teléfono y se envía solo cuando vuelva el internet.',
            'Las tablas se ven como tarjetas en el celular y los botones son más fáciles de tocar.',
            'Tirilla optimizada para impresora de 58 mm u 80 mm (se elige en Configuración).',
            'Balance Mensual con gráficas de ventas por día y ganancia por lote.'
        ]
    }
];