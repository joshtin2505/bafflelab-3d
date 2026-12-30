# BaffleLab 3D

Editor 3D interactivo para aprender y diseñar monitores de estudio DIY de dos vías, con simulación acústica y planos de corte exportables. La interfaz está en español.

Su objetivo es ayudar a principiantes a comprender el litraje, los parámetros Thiele/Small, las cajas selladas y bass-reflex, el puerto, el crossover y el baffle step, hasta obtener planos reales para pedir cortes en carpintería.

**Demo:** [bafflelab.joshtin.tech](https://bafflelab.joshtin.tech) y [bafflelab-3d.vercel.app](https://bafflelab-3d.vercel.app), desplegadas en Vercel y verificadas con HTTP 200.

## Funciones

- Lienzo 3D editable con vistas Sólido, Rayos X y Explosionada; arrastre, menú contextual y detección de colisiones.
- Woofer, tweeter, puerto, refuerzo, DSP y bornera en las seis caras.
- Litraje bruto, neto y acústico efectivo; simulación sellada de segundo orden y bass-reflex de cuarto orden Small, con solver de longitud de puerto.
- Crossover teórico LR2, LR4 y BW2 con baffle step, y modos axiales.
- Planos SVG, DXF R12 y PDF con barra de calibración de 100 mm; lista de cortes y CSV para taller.
- Persistencia multiproyecto en IndexedDB; modos Principiante y Avanzado, recorrido guiado de 14 pasos, misión «Mi primer parlante» y glosario ilustrado de 32 términos.

## Capturas

Omitidas por ahora.

## Inicio rápido

Requiere Node.js 22 y pnpm:

```sh
pnpm install
pnpm dev
```

## Scripts

| Comando | Acción |
| --- | --- |
| `pnpm dev` | Inicia el servidor de desarrollo. |
| `pnpm test` | Ejecuta las pruebas con Vitest. |
| `pnpm build` | Compila TypeScript y genera la aplicación con Vite. |
| `pnpm preview` | Previsualiza la compilación. |

La aplicación usa React 19, TypeScript, Vite 6, Tailwind CSS v4, Three.js, React Three Fiber, Drei y Zustand.

## Estructura

- `src/domain/`: acústica, geometría, fabricación y proyecto.
- `src/export/`: exportación SVG, DXF, CSV e impresión.
- `src/persistence/` y `src/store/`: persistencia y estado.
- `src/editor/`: escena y paneles del editor.
- `src/guide/` y `src/test/`: guía y pruebas.
- `docs/codex-audit-report.md`: registro de auditoría y hoja de ruta.

## Documentación

- [Arquitectura](docs/ARCHITECTURE.md): estructura, estado, escena y aprendizaje.
- [Acústica](docs/ACOUSTICS.md): modelos, cálculos y limitaciones.
- [Exportación y taller](docs/EXPORT_AND_WORKSHOP.md): cortes, colisiones y formatos.
- [Despliegue](docs/DEPLOYMENT.md): infraestructura y verificación local.
- [Informe de auditoría](docs/codex-audit-report.md): hallazgos y hoja de ruta.

## Alcance y limitaciones

La simulación es una guía didáctica de pequeña señal con drivers ideales. No sustituye medir con un micrófono, por ejemplo con REW, ni verificar las medidas reales de los drivers y del tablero antes de cortar. Los datos de los drivers son valores nominales de catálogo.

## Hoja de ruta

- **Fase 2C:** tabiques internos y puerto laberinto o slot port en L; importación de modelos GLB/STL y catálogo de drivers comerciales.
- **V3:** circuitos por parlante y controles físicos como perillas.

## Contribuir

Consulta [CONTRIBUTING.md](CONTRIBUTING.md) para conocer el flujo y los requisitos.

## Licencia

[MIT](LICENSE). Copyright (c) 2026 joshtin2505.
