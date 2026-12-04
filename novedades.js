// ============================================================
//  NOVEDADES DE LA APP
//  Para anunciar una mejora nueva:
//   1) Sube APP_VERSION (ej: '18')
//   2) Agrega un bloque nuevo AL INICIO de NOVEDADES
//   3) Cambia ?v=17 por ?v=18 en index.html y sw.js (y CACHE_NAME en sw.js)
//  Cada usuario verá el aviso UNA sola vez, la próxima vez que entre.
// ============================================================
export const APP_VERSION = '17';

export const NOVEDADES = [
    {
        version: '17',
        titulo: '¡Más control de tu caja!',
        cambios: [
            'Historial de Caja: ahora puedes EDITAR una venta (kilos, precio, fiado o pagado, Nequi o efectivo) y el inventario se ajusta solo. Ya no necesitas anular y volver a vender.',
            'Nuevo botón "Cierre del día": imprime una tirilla con todas las ventas del día, a quién le vendiste, cuánto y si pagó o quedó fiado.',
            'Nuevo botón "Recibir dinero": registra la plata que te llega y la deuda del cliente baja sola.',
            'Gastos ahora se ven agrupados por día, con el total de cada día, y puedes buscar por fecha.',
            'El botón naranja "Reportar" ya no estorba: queda arriba, junto a Ajustes.'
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