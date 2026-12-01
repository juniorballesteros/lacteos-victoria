// ============================================================
//  PERSONALIZACIÓN DE LA APP (editar SOLO este archivo por cada cliente)
//
//  appName        → nombre de NUESTRA app. Sale en la pantalla de ingreso
//                   la primera vez que el cliente entra en un dispositivo.
//  tagline        → frase corta debajo del nombre.
//  defaultCompany → nombre provisional de la empresa si el dueño
//                   no escribe el suyo al registrarse.
//  legacyCompany  → negocio original ligado al correo principal (no tocar).
//
//  Cuando un dueño se registra y escribe el nombre de SU empresa, ese nombre
//  reemplaza al de la app en el encabezado, las tirillas, el título de la
//  pestaña y la pantalla de ingreso de ese dispositivo.
//
//  OJO: el nombre que aparece al INSTALAR la app en el celular sale de
//  manifest.json ("name" y "short_name"). Cámbialos allí también.
// ============================================================
export const BRAND = {
    appName: 'Valle Lácteo',
    tagline: 'Control total de tu quesería: acopio, producción, inventario y ventas',
    defaultCompany: 'Mi Quesería',
    legacyCompany: 'Lácteos Victoria'
};
