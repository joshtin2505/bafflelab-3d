# Arquitectura

## Visión general y stack

BaffleLab 3D es una aplicación cliente para diseñar cajas acústicas, examinar una simulación didáctica y preparar documentación de taller. El dominio concentra geometría, validaciones, acústica y fabricación; el editor presenta el proyecto y sus resultados. No hay un servidor de aplicación en este repositorio.

La aplicación usa React y React DOM 19, TypeScript 5.7, Vite 6, Tailwind CSS 4, Three.js 0.170, React Three Fiber 9, Drei 10, Zustand 5 y lucide-react. Las dependencias de desarrollo incluyen los tipos de React y Three, el plugin React de Vite y Vitest 3. `vite.config.ts` activa los plugins de React y Tailwind y configura las pruebas en entorno Node. Las versiones declaradas usan rangos `^`; consulta `package.json` para el detalle.

## Estructura

```text
src/
  App.tsx  main.tsx  index.css
  domain/
    acoustics/   complex.ts crossover.ts engine.ts modes.ts reflex.ts sealed.ts
    fabrication/ cutList.ts
    geometry/    collisions.ts coordinates.ts panels.ts volumes.ts
    project/     presets.ts serialization.ts types.ts validation.ts
  editor/
    panels/ AcousticDock.tsx BlueprintStudio.tsx CanvasContextMenu.tsx
            ProjectsDrawer.tsx SidebarInspector.tsx TopToolbar.tsx
    scene/  CabinetPanelsMesh.tsx CabinetViewport.tsx ComponentsMesh.tsx
            DimensionGuides3D.tsx
  export/
    csv/exportCutListCsv.ts  dxf/exportDxf.ts
    print/printBlueprints.ts  svg/blueprintsSvg.ts
  guide/ FirstSpeakerMission.tsx GlossaryPage.tsx GuideDiagrams.tsx
         GuidedTour.tsx VisualIllustrations.tsx glossaryData.ts tourSteps.ts
  persistence/ projectRepository.ts
  store/ useProjectStore.ts
  test/ acoustics.test.ts collisionsAndExport.test.ts domain.test.ts
        persistenceAndCsv.test.ts
docs/
  ARCHITECTURE.md  ACOUSTICS.md  EXPORT_AND_WORKSHOP.md  DEPLOYMENT.md
  codex-audit-report.md
```

## Coordenadas

El sistema global es dextrógiro, en milímetros, con origen en el centro de la caja: +X derecha, +Y arriba y +Z frente. En cada cara, `(u, v)` se observa desde fuera hacia dentro: +u apunta a la derecha y +v arriba de esa vista. La profundidad positiva entra en la caja.

| Cara | +u | +v | Normal exterior |
| --- | --- | --- | --- |
| Frente | +X | +Y | +Z |
| Trasera | −X | +Y | −Z |
| Derecha | −Z | +Y | +X |
| Izquierda | +Z | +Y | −X |
| Superior | +X | −Z | +Y |
| Inferior | +X | +Z | −Y |

`faceUVToWorld` calcula `centro + u·eᵤ + v·eᵥ − profundidad·normal`; `worldToFaceUV` hace la proyección inversa. Esta convención evita espejar la trasera respecto de planos y DXF. Las dimensiones locales son W×H en frente/trasera, D×H en laterales y W×D arriba/abajo.

## Estado y persistencia

`useProjectStore.ts` mantiene el proyecto, selección, vistas y controles de interfaz. `provisionalDrag` contiene la posición temporal de un componente: durante el arrastre no se modifica continuamente el proyecto confirmado; al confirmar se aplica la posición como una operación de historial y al cancelar se descarta. Undo/Redo restauran instantáneas, limpian el arrastre provisional y reconcilian la selección: conservan el ID si existe, o seleccionan el primer componente disponible, o `null`.

`experienceMode` distingue Principiante (`beginner`) y Avanzado. `missionFlags` registra acciones de la misión, como cambiar dimensiones, editar un componente y visitar planos. El análisis se deriva del proyecto en `App.tsx`.

El guardado es asíncrono y se agrupa con debounce de 400 ms; el estado comunica guardado o error. `projectRepository.ts` usa IndexedDB con almacenes `projects` y `assets`. Al iniciar, si no hay proyectos, intenta migrar el proyecto antiguo de `localStorage`, verificando que se guardó. Si IndexedDB no está disponible usa un respaldo en `localStorage` de capacidad limitada y sin blobs binarios; también contempla la falta de almacenamiento. El ID activo se administra por separado.

## Escena 3D

La escala de presentación es `MM = 0.01` unidades Three por milímetro. Los paneles se generan con `ExtrudeGeometry`; se validan agujeros antes de entregarlos a la triangulación de Earcut y se señalan los inválidos. La geometría se memoiza por panel para evitar reconstrucciones innecesarias y los recursos creados se liberan con `dispose()`; lo mismo se aplica a geometrías y texturas auxiliares.

El arrastre exige 4 px de movimiento y agrupa actualizaciones mediante `requestAnimationFrame`; después confirma o cancela la transacción del store. Un despachador unificado gestiona el menú contextual de caras y componentes y evita abrirlo tras un paneo con botón derecho de 6 px o más. Rayos X usa una `key` de material diferente de la vista sólida. Las etiquetas de cotas son sprites con `CanvasTexture`, no elementos `<Html>` superpuestos de Drei.

## Interfaz y aprendizaje

`App.tsx` organiza la barra `TopToolbar`, el lienzo, el inspector y el `AcousticDock` superpuesto. El inspector es columna en escritorio y drawer por debajo de 1024 px; la barra adapta sus controles y evita desplazar el lienzo al cambiar la disposición. `BlueprintStudio` y `GlossaryPage` se cargan con `React.lazy` y `Suspense`.

`src/guide/` contiene el tour guiado de 14 pasos, la misión «Mi primer parlante», el glosario de 32 términos y cuatro láminas SVG interactivas. Los datos, las ilustraciones y las vistas de la guía están separados en los archivos enumerados arriba.
