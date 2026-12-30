# Informe de Auditoría Técnica Codex — BaffleLab 3D

Registro vivo de los hallazgos de la auditoría independiente de 3 partes y su estado de resolución.
- `[x]` Corregido y verificado en Fase 1 (o iteraciones previas).
- `[ ]` Pendiente / planificado para Fase 2 (V2).

---

## Parte 1: Dominio, Acústica, Geometría 6 caras, Colisiones y Exportación

### Altos (6)
- [x] **1.1 Coeficiente `a1` erróneo en modelo Bass-Reflex de 4º orden (Small)** (`src/domain/acoustics/reflex.ts`): corregido de `h/Qts + h²/QL` a `h²/Qts + h/QL` (derivado algebraicamente de `(p²+p/Qts+1)(p²+(h/QL)p+h²)+αp²`). Verificado con pruebas numéricas en `h = 0.7` y `h = 1.4`.
- [x] **1.2 `portSolver` sobreescribía silenciosamente `port.lengthMm` en volúmenes/simulación** (`src/domain/acoustics/engine.ts`, `reflex.ts`): el solver queda estrictamente como propuesta (`portId`, `multipleSolutions`); volúmenes, 3D, colisiones y planos usan siempre la longitud física real `port.lengthMm` hasta pulsar *Aplicar*.
- [x] **1.3 Desajuste de escala al imprimir SVG (`width: 100%` reducía la barra de 100 mm)** (`src/export/svg/blueprintsSvg.ts`, `src/export/print/printBlueprints.ts`): lámina fijada en `400mm × 277mm` (A3 horizontal menos márgenes de 10 mm) y `@media print` en `400mm × 277mm` exactos sin escalado.
- [x] **1.4 Múltiples woofers simulados silenciosamente como uno solo** (`src/domain/project/validation.ts`, `src/domain/acoustics/engine.ts`): si `woofers.length > 1`, emite error `multi-woofer-unsupported` y devuelve `sealed: null, reflex: null` con motivo explícito.
- [x] **1.5 Tweeter ficticio de 90 dB en simulación de crossover sin tweeter** (`src/domain/acoustics/crossover.ts`, `engine.ts`): `simulateCrossover` acepta `{ hasWoofer, hasTweeter, sameFace }`, expone `mode: '2-way' | 'woofer-only' | 'tweeter-only'`, devuelve `crossover: null` si no hay drivers y añade advertencia cuando woofer y tweeter están en caras distintas.
- [x] **1.6 Colisión cilindro-cilindro ortogonal aproximada con AABB (falsos positivos en esquinas)** (`src/domain/geometry/collisions.ts`): reemplazada por distancia exacta 3D cilindro-cilindro ortogonal finito (`|aC - bC| < √(rA² - dv²) + √(rB² - du²)`).

### Medios (7)
- [x] **1.7 Colisión de `terminal` contra la pared opuesta omitida** (`src/domain/geometry/collisions.ts`): añadido chequeo `hits-opposite-wall` para borneras.
- [x] **1.8 Cruce de refuerzos perpendiculares sin advertencia** (`src/domain/geometry/collisions.ts`): detecta intersección real de los listones de refuerzos horizontal + vertical y emite warning `brace-intersection` (sugiriendo ensamblaje a media madera / half-lap).
- [x] **1.9 Brida exterior sobresaliendo del panel sin advertencia** (`src/domain/geometry/collisions.ts`): ahora emite warning `flange-outside-panel` cuando una brida sin rebaje sobresale del borde del panel.
- [x] **1.10 Márgenes de recorte en caras laterales/tapa/base y rebajes** (`src/domain/geometry/collisions.ts`): `wallInset = t` en ambos ejes para las 6 caras, `insidePanel` contra dimensiones reales de corte y validación `recess-outside-panel` / `recess-too-deep`.
- [x] **1.11 `calculateVolumes` asumía primer puerto al evaluar override del solver** (`src/domain/geometry/volumes.ts`, `reflex.ts`): admite `{ portId, lengthMm }` para apuntar siempre al puerto resuelto.
- [x] **1.12 `driveVrms === 0` reportaba excursión/velocidad como `null` en vez de `0`** (`src/domain/acoustics/sealed.ts`, `reflex.ts`): distingue correctamente `0` (calculable a 0 V) de `null` (faltan datos T/S).
- [x] **1.13 Desbordamiento/escala mínima en planos SVG sin aviso** (`src/export/svg/blueprintsSvg.ts`): exportado `evaluateBlueprintsLayout(project)` con `overflowWarning` y banda de aviso cuando `scale < 0.12` (recomienda DXF 1:1).

### Bajos (1)
- [x] **1.14 Validación estricta en `deserializeProject`** (`src/domain/project/serialization.ts`): valida sintaxis JSON, enums, caras válidas (6 caras), campos numéricos finitos/positivos por tipo de componente, IDs duplicados y referencias `driverId` colgadas.

*(Extras previos resueltos: corrección de signo `zOffsetMm`/`dspDelayMs` y texto de polaridad `BW2` en `crossover.ts`; solapamiento de filas y tabla `LTYPE` en `exportDxf.ts`; tipografía mm CAD `2.0–5.5 mm` en `blueprintsSvg.ts`; escaneo no monótono de 128 intervalos y `multipleSolutions` en `solvePortLengthForTargetFb`.)*

---

## Parte 2: Escena 3D, Estado Zustand y Rendimiento

### Altos (3)
- [x] **2.1 Arrastre 3D mutaba `project` y lanzaba `analyzeProject`/extrusiones por frame**: separado `provisionalDrag` fuera de `project` en `useProjectStore.ts` con renderizado provisional en `ComponentsMesh.tsx`.
- [x] **2.2 Falso registro en Undo al hacer clic simple sobre una pieza**: umbral de arrastre de `>= 4 px` en `pointermove` y `commitProvisionalDrag()` solo guarda Undo si cambió `(uMm, vMm)`.
- [x] **2.3 Clic derecho vs paneo `OrbitControls` con botón derecho**: umbral `< 6 px` desde `pointerdown (button === 2)` en `CabinetViewport.tsx` para suprimir el menú contextual tras un paneo.

### Medios (7)
- [x] **2.4 Arrastre sin sujeción a límites de cara / cancelación insegura**: clamp provisional a los límites de cara y cancelación limpia con `pointercancel` / `Escape` sin crear Undo.
- [x] **2.5 Reconciliación de `selectedComponentId` al Deshacer/Rehacer**: `undo`/`redo` limpian `provisionalDrag`/`contextMenu` y reasignan selección si la pieza desaparece.
- [x] **2.6 Clamping consciente del tamaño al añadir/duplicar/mover entre caras**: considera radio exterior de driver/puerto/bornera o dimensiones DSP; `duplicateComponent` evita apilar clones encima del original.
- [x] **2.7 Reconstrucción innecesaria de `BufferGeometry` en `DimensionGuides3D`**: arreglos de vértices memoizados estrictamente por `(widthMm, heightMm, depthMm)`.
- [x] **2.8 Memoización por panel en `CabinetPanelsMesh` y rAF throttle en drag**: cada `SinglePanel` usa `React.memo` + `geomKey` independiente.
- [x] **2.9 Portales `<Html>` de Drei provocaban errores de desmontaje en React 19**: reemplazados por `THREE.CanvasTexture` `<sprite>` con `dispose()`.
- [x] **2.10 Transparencia del modo Rayos X al alternar desde Sólido**: materiales con `key` único, opacidad clara (`0.11`/`0.09`), `depthWrite: false` y `renderOrder` ordenado.

### Bajos (3)
- [x] **2.11 Código de menú contextual unificado para evitar carreras**: `lastHandledStampRef` + despacho coordinado entre componentes y `XrayRightClickHandler`.
- [x] **2.12 Botón de recuperación `"Reintentar vista 3D"` ante pérdida de contexto WebGL**.
- [x] **2.13 División de código con `React.lazy` + `<Suspense>`** para `GlossaryPage` y `BlueprintStudio` (reduce el bundle inicial).

---

## Parte 3: UI/UX, Pedagogía para Principiantes y Accesibilidad

### Altos (5)
- [x] **3.1 Exceso de controles expertos visibles por defecto**: añadido interruptor **`Principiante / Avanzado`** (`experienceMode`) que agrupa parámetros avanzados (`Chaflán`, `QL`, `c`, `Qes/Qms/Re`, `BSC`, `Offset Z`, `DSP delay`, `k manual`) en un `<details>` desplegable en modo principiante.
- [x] **3.2 Validación pasiva sin ruta rápida de corrección**: cada error/advertencia en `Validación` y en el bloqueo de `BlueprintStudio` ofrece botón directo **`Ir a corregir` / `Corregir en 3D`**.
- [x] **3.3 `sidebarCollapsed` local impedía que Tour y Validación abrieran el panel**: promovido a estado global en `useProjectStore.ts` con auto-expansión en `navigateToControl` y `GuidedTour`.
- [x] **3.4 Tour guiado sin gestión de foco/ARIA ni fallback si falta puerto**: `tabIndex={-1}`, `focus({ preventScroll: true })`, `aria-live="polite"` y manejo elegante cuando no hay puerto.
- [x] **3.5 Falta de guía práctica paso a paso dentro del editor**: creado widget flotante **`Misión: Mi primer parlante`** (`FirstSpeakerMission.tsx`) con 5 tareas verificadas en vivo.

### Medios (7)
- [x] **3.6 Lectura de gráficas SVG solo con ratón**: añadido scrubber `<input type="range">` accesible por teclado bajo `Graves T/S` (20–300 Hz) y `Crossover` (20–20 kHz).
- [x] **3.7 Menú contextual 3D sin navegación por teclado**: autofoco, `ArrowDown`/`ArrowUp` entre `[role="menuitem"]` y `Escape`.
- [x] **3.8 Pestañas del Glosario sin flechas/ARIA completo y doble `×` en buscador**: `<input type="text">`, `role="tabpanel"`, `aria-controls` y navegación `ArrowLeft`/`ArrowRight`.
- [x] **3.9 Clamping silencioso en campos numéricos (`NumField`)**: aviso inline temporal `"Ajustado al rango [min–max]"`.
- [x] **3.10 Propósito ambiguo de los 3 botones de exportación**: subtítulos claros (`SVG` vector/compartir, `DXF` corte CNC/CAD, `PDF` imprimir en casa al 100%).
- [x] **3.11 Aviso de bloqueo al exportar planos con errores de fabricación**: deshabilita exportaciones salvo checkbox explícito de confirmación.
- [x] **3.12 Lenguaje categórico suavizado en Glosario**: `"longitud exacta"` → `"longitud calculada teórica"`, énfasis en verificar piezas reales antes de cortar.

### Bajos (2)
- [x] **3.13 Eliminación rápida con tecla `Supr`/`Backspace` y botón de papelera inline** en `Piezas en caja`.
- [x] **3.14 Desglose explícito de disponibilidad acústica** (`acousticsUnavailableReason` en `AcousticDock` y estado `1 vía (sin tweeter)` cuando corresponde).

### Top 5 mejoras UX completadas en Fase 1
1. Modo `Principiante / Avanzado` con controles técnicos en acordeón.
2. Checklist interactiva `Misión: Mi primer parlante` (5 tareas verificadas en vivo).
3. Validación accionable (`Ir a corregir` / `Corregir en 3D`) con auto-expansión de barra lateral.
4. Scrubber de frecuencia accesible por teclado en ambas gráficas acústicas.
5. Subtítulos de propósito en exportaciones + aviso de desbordamiento en planos A3.

---

## Fase 2: Planes de Mejora Solicitados por el Usuario (Roadmap V2)

- [ ] **Tabiques y cámaras internas** (cámaras independientes para woofer/midrange o subcámaras selladas con contabilidad de volumen y colisiones por cámara).
- [ ] **Puerto Laberinto (Slot Port plegado en L/S)** (geometría de conducto rectangular interno plegado, corrección de extremo por boca con borde de caja, cálculo de volumen ocupado y exportación DXF de tabiques).
- [ ] **Importación de modelos 3D externos (`.GLB` / `.STL`)** para previsualizar guías de ondas, drivers comerciales o accesorios impresos en 3D dentro de la escena.
- [ ] **Catálogo ampliado de drivers e importador `.FRD` / CSV** (respuesta en frecuencia e impedancia medida por driver para superar la simulación de drivers planos idealizados).
- [ ] **Soporte acústico multi-woofer** (topologías serie/paralelo/isobárico y suma de `Sd`/`Vas` compartidos).
- [ ] **Simulación de difracción de bafle por bordes (BEM / modelo de difracción real)** y respuesta fuera de eje.

---

## Hoja de Ruta Acordada con el Usuario y Codex

- **Fase 2A (Completada — Responsive y Cero Saltos; verificada en 1440×900, 1280×720 y 430×844 con 0 errores):**
  - [x] Header fijo de 1 fila (`h-12`) sin `flex-wrap`.
  - [x] Controles 3D (`Cotas`, `Absorbente`, `Snap`, slider `Explosionada`) flotando dentro del viewport 3D.
  - [x] `<CabinetViewport>` mantenido montado sin reinicios WebGL ni pérdida de cámara al cambiar a `Planos 2D` o `Glosario`.
  - [x] `AcousticDock` con barra fija de `38px` y panel desplegable superpuesto sin redimensionar el `<Canvas>`.
  - [x] `SidebarInspector` como drawer deslizante superpuesto bajo `1024px`.
  - [x] `BlueprintStudio` y `GlossaryPage` adaptativos a móvil y laptop `1280×720`.
- **Fase 2B (Completada — Persistencia IndexedDB y Entrega a Carpintería):**
  - [x] Repositorio versionado en **IndexedDB** (`src/persistence/projectRepository.ts`) para múltiples proyectos guardados y blobs binarios (migración idempotente desde `localStorage` sin perder datos + aviso de cuota + respaldo automático).
  - [x] Exportación de **Orden de Corte** para carpintero/maderería en **CSV** (`src/export/csv/exportCutListCsv.ts`, UTF-8 BOM, RFC-4180, resumen +25% merma/sierra) y checklist de taller en `printBlueprints.ts`.
- **Fase 2C (Fabricación Avanzada + Modelos Comerciales):**
  - [ ] Tabiques y cámaras internas independientes + **Puerto Laberinto (*Slot Port* plegado en L)** con geometría compartida para volumen, colisiones, 3D y lista de cortes.
  - [ ] Importador de modelos 3D externos (`.GLB` / `.STL` con escala en mm y referencia visual explícita).
  - [ ] Catálogo ampliado e importador de fichas de drivers comerciales (`.FRD` / CSV / JSON).
- **Fase 3 / V3 (Electrónica y Panel de Controles Físicos):**
  - [ ] Editor de circuitos por parlante (crossover pasivo RLC, amplificación y cableado).
  - [ ] Componentes físicos montables en caja (**perillas de volumen/ganancia**, potenciómetros, interruptor de encendido, conectores AC/XLR/TRS/RCA) con sus huellas y recortes reales en los paneles y exportación CAD.
