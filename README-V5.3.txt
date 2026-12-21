MI COCINA V5.3 — CANDIDATA INTEGRADA

Base: Mi_Cocina_V5_2_Aprobaciones_Integradas.zip + implementación V5.3 Etapa 1.
Almacenamiento: localStorage miCocinaV5. No se conecta a servicios externos.

CAMBIOS REALES EN ESTA ITERACIÓN

index.html
- Se añadió una cuarta pestaña de navegación: Administración.
- Se trasladaron las secciones Productos, Agregar producto, Retirar producto, Categorías, Establecimientos y Respaldos dentro de #view-admin.
- Cada sección usa <details> cerrado por defecto.
- Se corrigieron títulos de versión a V5.3 y se evitó duplicar el ID de exportación CSV.

app.js
- Se sustituyó pendingProducts(): ahora excluye productos ya comprados en la semana calendario y exclusiones temporales asociadas a la semana; no usa la lista shopping antigua como fuente de verdad.
- Se agregó mergeCatalog(): incorpora los productos predeterminados que falten sin duplicar por nombre ni reemplazar productos/estados existentes.
- Se amplió renderInventory(): presenta última compra con establecimiento, gasto registrado, cantidad, unidad y marca de promoción.
- Se amplió renderReports(): comparativos compactos por categoría (semana actual/anterior y mes actual/anterior); movimientos anulados quedan fuera por validMoves().
- Se sustituyó editMovement(): modifica el movimiento existente (mismo ID), con producto existente, cantidad, unidad, precio normal, promoción, establecimiento, fecha y gasto. Los totales/reportes se recalculan desde los movimientos al renderizar.
- Se reforzó voidMovement(): conserva el movimiento anulado y lo excluye de agregados; ajusta el estado del producto si ya no hay compras válidas.
- Se agregó validateBackup(): comprueba versión, secciones obligatorias, productos, duplicados, movimientos, cantidades, importes y fechas.
- Se sustituyó importData(): valida antes de tocar datos, solicita confirmación y descarga respaldo previo automático antes de restaurar; normaliza weekKey y conserva estructura compatible.
- Se amplió addPurchase()/purchaseForm(): campos opcionales de dinero entregado y cambio; no cambian el gasto que alimenta los reportes.
- Se amplió el esquema a schema 4, manteniendo lectura de datos existentes y la clave localStorage miCocinaV5.
- Productos retirados se archivan (archived=true) y no se borran del historial.

styles.css
- Se adaptó la navegación a cuatro pestañas y se añadieron estilos compactos para última compra y comparativos por categoría.

sw.js
- Se cambió el nombre de caché para forzar actualización de los recursos locales.

FUNCIONES AGREGADAS
- mergeCatalog()
- validateBackup()

FUNCIONES SUSTITUIDAS O AMPLIADAS
- pendingProducts, render, renderInventory, renderReports, renderSettings, editMovement, importData, addPurchase, purchaseForm, voidMovement.

FUNCIONES ELIMINADAS
- No se eliminó ninguna función pública del flujo. La administración ya no es un bloque details externo: se convirtió en vista independiente.

VALIDACIONES AUTOMÁTICAS REALIZADAS
- node --check app.js.
- Verificación estática de IDs duplicados.
- Inspección del HTML y estructura de navegación.
- Prueba de integridad ZIP al empaquetar.

LIMITACIONES DE VALIDACIÓN
- Chromium headless no completó el arranque en este entorno (bloqueo/timeout del proceso); no se pudo ejecutar una prueba de interacción real de navegador.
- No se validó en Android ni en un dispositivo físico.
- La restauración se validó por código y estructura, no mediante una batería real de archivos de respaldo en navegador.
- No se modificó el formato de datos del gasto: el campo opcional “Pago real” sigue siendo el valor que los reportes consideran desembolsado cuando existe; dinero entregado/cambio es informativo y no modifica ese valor.
