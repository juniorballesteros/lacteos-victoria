// ============================================================
//  NOVEDADES DE LA APP
//  Para anunciar una mejora nueva:
//   1) Sube APP_VERSION (ej: '12')
//   2) Agrega un bloque nuevo AL INICIO de NOVEDADES
//   3) Cambia ?v=12 por ?v=13 en index.html y sw.js (y CACHE_NAME en sw.js)
//  Cada usuario verá el aviso UNA sola vez, la próxima vez que entre.
// ============================================================
export const APP_VERSION = '12';

export const NOVEDADES = [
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
