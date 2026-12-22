# Mi Cocina V5.5.1 para Android — base de APK

## Arquitectura actual
- La interfaz web se empaqueta dentro de la APK; puede abrirse sin conexión.
- La aplicación usa un WebView con almacenamiento DOM habilitado. Sus datos `localStorage` quedan en el espacio privado de esta APK y son independientes de Chrome.
- Las actualizaciones del código se distribuyen como una nueva APK. Al instalar una actualización sobre la misma aplicación (mismo `applicationId` y firma), Android conserva los datos privados. No desinstalar la aplicación ni borrar sus datos para actualizar.
- Esta etapa todavía NO implementa descarga automática de actualizaciones desde internet. El permiso de internet queda habilitado para la siguiente etapa de actualización controlada.
- La APK no sincroniza datos entre dispositivos. Usar el respaldo interno de Mi Cocina antes de actualizar o cambiar de dispositivo.

## Construcción en GitHub Actions
1. Publicar el contenido de esta carpeta en la rama `desarrollo-mi-cocina-v5-5`.
2. Abrir la pestaña **Actions** del repositorio.
3. Ejecutar el flujo **Build Mi Cocina Android APK** o esperar el flujo tras el push.
4. Descargar el artefacto `mi-cocina-v5-5-1-android-apk` de una ejecución exitosa.
5. Extraer `app-debug.apk` e instalarlo en Android.

Es una APK de depuración para pruebas, no una versión firmada para Google Play.
