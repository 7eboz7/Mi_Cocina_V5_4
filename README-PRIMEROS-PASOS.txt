MI COCINA V5.2 — IMPLEMENTACIÓN INTEGRAL

Despliegue: publica el contenido de esta carpeta en la raíz del repositorio GitHub Pages. Los iconos están en la raíz; no existe carpeta icons/.

Navegación: Inventario, Compras y Reportes. Administración y respaldos están dentro de Inventario.

Datos: almacenamiento local del navegador (localStorage, clave miCocinaV5). Los datos no se sincronizan entre dispositivos. Exporta respaldos JSON antes de borrar datos o desinstalar la PWA.

Compras: los productos se incorporan desde Inventario cuando están en POCO o AGOTADO. Cada producto se registra individualmente. Los productos registrados se muestran en el resumen inferior.

Nota de validación: se realizaron comprobaciones estáticas y pruebas automatizadas de navegación/flujo en navegador Chromium de escritorio. La instalación, funcionamiento sin conexión y comportamiento específico en Android requieren una prueba en el dispositivo real.
