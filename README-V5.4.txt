MI COCINA V5.4 - AJUSTES DE USABILIDAD

Actualización incremental de Mi Cocina V5.3. Conserva el almacenamiento local `miCocinaV5` y el esquema de datos 4.

Cambios incluidos:
- Indicadores de estado del inventario convertidos en filtros; filtros compactos Todos y Por comprar.
- Orden alfabético español para categorías y productos en la vista de inventario.
- Desplazamiento hacia la categoría al expandirla.
- Descuento porcentual como modalidad predeterminada para nuevos borradores; se conservan precio promocional y porcentaje.
- Confirmación breve del establecimiento al guardar una compra.
- Eliminación del texto redundante bajo el selector de establecimiento y del subtítulo redundante de productos pendientes.
- Botón de retirar de Compras más visible y separado de la acción de expandir.
- Nuevo comparativo de gastos por establecimiento con porcentaje sobre el total histórico válido.
- Unificación visual del histórico: se mantiene Movimientos registrados en Reportes, que permite editar y anular; se retira el panel histórico duplicado vacío.
- Controles Seleccionar todo / Desmarcar todo para los movimientos marcados como pruebas.
- Descripción del respaldo completo y de la exportación CSV.
- Caché del Service Worker versionada para forzar actualización.

Compatibilidad:
- No cambia la clave localStorage `miCocinaV5` ni el esquema 4.
- No se agregan registros predeterminados a una instalación existente durante la actualización, salvo el mecanismo de catálogo que ya existía en V5.3.
- La restauración continúa aceptando respaldos schema 3 y 4, con validación previa y descarga automática de copia de seguridad antes de sustituir los datos.

Validación técnica realizada en esta entrega:
- `node --check app.js`.
- Validaciones estáticas de los cambios de interfaz y lógica.
- `unzip -t` del paquete final.

Pendiente de validar en dispositivo real: interacción táctil, desplazamiento con barra fija, instalación/actualización offline del Service Worker y restauración usando una copia real del teléfono.


CORRECCIÓN ADMINISTRACIÓN (V5.4 - ADMIN 2)
- Administración reorganizada en secciones principales 5.1 a 5.5.
- Gestionar productos agrupa Agregar, Retirar y Editar producto.
- Editar producto conserva el ID y no reescribe movimientos históricos; actualiza nombre/categoría del catálogo y la categoría de la lista pendiente.
- Gestionar categorías agrupa Agregar, Retirar y Editar categoría.
- Retirar categoría impide retirar categorías con productos activos; las categorías sin productos se archivan y no se eliminan referencias históricas.
- Las secciones principales se contraen entre sí y permanecen cerradas inicialmente.
- Clave localStorage y esquema de datos permanecen sin cambios.
- Service Worker actualizado para forzar la descarga de esta corrección.


Corrección adicional de Compras (admin-4): un producto vuelve a aparecer en Compras cuando, después de una compra, su estado se cambia manualmente a AGOTADO o QUEDA POCO. Se permiten varias compras del mismo producto en una semana únicamente después de volver a marcarlo como pendiente en Inventario. Cada compra se conserva como un movimiento independiente.
