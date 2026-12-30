# Contribuir a BaffleLab 3D

Gracias por contribuir. Para proponer un cambio:

1. Haz un fork del repositorio y crea una rama para tu trabajo.
2. Implementa el cambio y añade o actualiza las pruebas que correspondan.
3. Ejecuta `pnpm test` y `pnpm build`; ambos deben terminar correctamente antes de abrir el PR.
4. Abre un pull request (PR) desde tu rama y explica el cambio y cómo lo verificaste.

Usa TypeScript estricto y respeta la organización existente. El dominio en `src/domain` no debe importar React ni Three.js. Si cambias la física acústica, incluye referencias y pruebas que respalden los cálculos.

## Reportar errores

Describe el comportamiento esperado y el observado, incluye pasos para reproducirlo y especifica el navegador y su versión. Si es posible, adjunta una captura y el proyecto JSON que reproduce el problema; retira cualquier información privada antes de compartirlo.

## Conducta

Trata a las demás personas con respeto, acepta las diferencias de experiencia y ofrece comentarios constructivos. No se toleran el acoso ni los ataques personales.
