Mi Cocina V5.3 - Corrección de edición de movimientos

Cambios:
- El formulario Editar movimiento de compra ahora incluye el mismo modo de registro que la compra: Por cantidad / Por dinero gastado.
- Incluye unidad de compra, cantidad o dinero gastado según el modo, precio normal, promoción (tipo y valor), producto, categoría, establecimiento y fecha/hora.
- Muestra un total calculado antes de guardar.
- Guarda los cambios sobre el movimiento existente, sin crear otro movimiento.
- El modo de registro se conserva en compras nuevas. En movimientos antiguos sin ese dato se presenta Por cantidad, manteniendo la cantidad y el total históricos.
- Se eliminó el campo Pago real (opcional) del formulario de compra. El gasto registrado corresponde al total calculado de la compra; el dinero entregado y cambio opcionales se mantienen separados.
- Los movimientos editados eliminan el atributo legado paid, que ya no participa en el gasto.

Archivos modificados: app.js, sw.js.
Compatibilidad: conserva localStorage miCocinaV5 y el esquema de datos existente.
