# AGENTS.md | Mi Cocina

## Propósito
Mi Cocina es una PWA familiar, en español y orientada al uso móvil, para gestionar inventario doméstico, compras y gastos. Debe ser compacta, rápida, intuitiva, fiable y utilizable sin conexión. No convertirla en un ERP ni en software contable empresarial.

## Base existente y límites
- Trabajar con los archivos reales del repositorio `7eboz7/Mi_Cocina_V5_4`; inspeccionarlos antes de modificar. Componentes conocidos: `index.html`, `app.js`, `styles.css`, `manifest.webmanifest` y `sw.js`.
- La rama de desarrollo acordada es `desarrollo-mi-cocina-v5-5`. No editar, fusionar ni publicar en `main` sin autorización expresa.
- Mantener diseño, navegación, formularios y comportamientos que ya funcionan. Realizar cambios mínimos, integrados y mantenibles; no reescribir el proyecto ni añadir dependencias por comodidad.
- No inferir que los datos del teléfono están en GitHub: la información real puede estar en almacenamiento local. Nunca usar datos reales para pruebas destructivas.
- Verificar en el código el esquema vigente, las claves de almacenamiento (históricamente `miCocinaV5`) y el formato de respaldos. No asumir que permanecen idénticos.

## Modelo funcional aprobado
### Mercado
- Compras de alimentos y productos domésticos; categorías, inventario y estados de existencias; pendientes; establecimientos; movimientos con cantidad, unidad, precio, descuentos, fecha y edición/anulación.
- Semana local de Colombia (domingo a sábado). Los movimientos válidos son la fuente de verdad de gasto e historial; no duplicar registros ni totales. Inspeccionar y respetar la lógica aprobada de pendientes antes de cambiarla.
- No confundir dinero gastado con consumo físico. Mantener filtros útiles, orden alfabético y navegación compacta.

### Almuerzos
- La categoría `Almuerzos`, los tres registros existentes que representan integrantes del hogar, los restaurantes y sus movimientos históricos deben conservarse con sus identificadores y relaciones; no recrearlos.
- Mostrar y registrar Almuerzos por separado de las categorías de Mercado, reutilizando componentes cuando sea razonable.
- Son gastos de consumo inmediato: permitir múltiples registros por persona en un día o semana, sin estados de existencias ni bloqueo de nuevas compras por movimientos previos.

### Servicios del hogar
- Incorporar registro independiente de inventario para Agua, Electricidad, Administración del conjunto, Internet del hogar y Datos del celular.
- Campos: servicio, valor, fecha de pago, periodo facturado, proveedor si procede y observación opcional. Permitir consultar, editar y anular pagos; conservar histórico.
- No interpretar automáticamente periodos sin registro como deudas. Evitar un módulo de facturación complejo.

### Presupuestos
- Presupuesto semanal y mensual existente: COMPARTIDO entre Mercado y Almuerzos, sin duplicarlo ni modificar importes configurados.
- Servicios no descuenta de ese presupuesto, pero sí cuenta para el gasto familiar consolidado.
- `Gasto familiar = Mercado + Almuerzos + Servicios`; `Gasto sujeto a presupuesto = Mercado + Almuerzos`. Cada movimiento válido debe sumar exactamente una vez.

### Reportes
- Vista compacta de cuatro grupos: Resumen general, Mercado, Almuerzos y Servicios; detalles desplegables; cifras monetarias en COP y comparaciones comprensibles.
- General: totales por grupo, total familiar, presupuesto compartido y comparación mensual.
- Mercado: gasto por producto, categoría y establecimiento (de mayor a menor, con porcentaje sobre el gasto del periodo); comparativos semanal/mensual; hábitos y oportunidades solo basados en datos suficientes.
- Almuerzos: total semanal y mensual, comparación temporal, gasto por integrante y restaurante, historial.
- Servicios: totales mensuales y por servicio, comparativo mensual e historial por fecha de pago y periodo facturado.
- Distinguir gasto acumulado de precio unitario, y periodo parcial de completo. Nunca inventar datos ni mostrar porcentajes inválidos.

## Seguridad de datos y compatibilidad (prioridad máxima)
- Preservar catálogo, productos, categorías, establecimientos, estados, presupuestos, movimientos e identificadores reales.
- Toda migración debe ser compatible, repetible sin duplicados (idempotente) y probada con copias aisladas. La versión nueva debe poder importar respaldos de la versión actual y exportar también los pagos de Servicios.
- Validar estructura y versión de respaldos antes de restaurar; no sobrescribir datos vigentes ante errores. Proponer respaldo previo antes de una actualización o restauración riesgosa.
- Conservar funcionamiento sin conexión y comprobar caché/service worker en actualizaciones de PWA.
- No incorporar datos personales o respaldos reales al repositorio de código ni a registros de pruebas.

## Diseño y calidad
- Usabilidad primero: interfaz móvil compacta, controles grandes y legibles, barra de navegación accesible, secciones contraídas por defecto y comportamiento de acordeón donde ya aplique.
- Mostrar primero resultados relevantes; detalles solo al expandir. Evitar información redundante, confirmaciones repetitivas, gráficos complejos y nuevos módulos innecesarios.
- Antes de intervenir: localizar funciones implicadas, sus relaciones y riesgo de regresión. Corregir causas, no disimular síntomas.
- Pruebas mínimas pertinentes: sintaxis, flujos de alta/edición/anulación, totales y presupuestos, semanas domingo-sábado, categorización Mercado/Almuerzos, compras repetidas, servicios, restauración de respaldo antiguo, exportación nueva, offline/PWA y visualización móvil.
- Usar datos sintéticos aislados; nunca declarar una prueba superada si no se ejecutó. Explicitar qué faltó validar en navegador o Android.

## Forma de trabajo y entregas
1. Verificar rama y cambios locales antes de editar; si Git no está disponible dentro de Codex, avisarlo sin bloquear cambios locales y usar GitHub Desktop para revisar/crear commits.
2. Implementar únicamente el alcance solicitado en cada tarea. Resolver detalles técnicos menores con autonomía; proponer por separado ampliaciones sustanciales o riesgosas.
3. Entregar archivos reales modificados, pruebas con resultado y, si se solicita, ZIP completo. Preparar PR sin fusionar ni publicar sin aprobación.
4. Responder en español, de forma ejecutiva: **Cambios**, **Pruebas**, **Compatibilidad**, **Pendientes**. No repetir auditorías ni prometer trabajo futuro como si estuviera hecho.

## Regla final
La calidad de Mi Cocina se mide por la integridad de sus datos y por lo fácil que resulta a la familia registrar y entender en qué se va su dinero, no por el número de funciones.
