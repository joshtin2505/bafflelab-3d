# Exportación y taller

## Junta y lista de cortes

La convención `butt-front-back-cap` es una junta a tope. Para dimensiones exteriores W × H × D y espesor real t:

| Piezas | Dimensiones de corte |
| --- | --- |
| Frente y trasera | W × H |
| Tapa y base | W × (D − 2t) |
| Laterales | (H − 2t) × (D − 2t) |

Frente y trasera cubren los cantos; tapa y base cubren los cantos de los laterales. `cutList.ts` produce una línea por panel y refuerzo, con cantidad, dimensiones, espesor, área y notas de mecanizado, incluyendo diámetros, rebajes y ventanas. La suma de áreas es orientativa y no es un plan de optimización de corte.

El CSV de `exportCutListCsv.ts` incluye datos del proyecto, piezas, mecanizados y totales. Usa BOM UTF-8, campos escapados y finales CRLF según RFC 4180. La estimación de compra multiplica el área neta por 1,25 para merma y sierra; no sustituye un despiece del tablero. Mide el espesor real y verifica drivers, tubo y bornera antes de cortar.

## Colisiones y mecanizado

`collisions.ts` revisa recortes respecto de los márgenes y dimensiones del panel realmente cortado y de las paredes interiores. Detecta solapes y comprueba que un rebaje no salga del panel ni iguale o atraviese su espesor. También advierte sobre bridas sobresalientes o solapadas.

Para el interior representa drivers, puertos y borneras mediante cilindros, y DSP y refuerzos mediante cajas. La intersección de cilindros ortogonales se comprueba geométricamente, además de las demás combinaciones. Se comprueba la profundidad de la bornera contra la pared opuesta. El puerto tiene una zona de despeje de flujo que se compara también con cajas como DSP y refuerzos: su obstrucción es una advertencia, mientras una colisión física es un error. Se recomienda al menos un diámetro interior de separación frente a la pared opuesta. Los refuerzos paralelos que se solapan dan error; el cruce perpendicular advierte que requiere media madera o separación.

## Planos e impresión

`blueprintsSvg.ts` genera una hoja de 400 × 277 mm, correspondiente a A3 horizontal con márgenes de 10 mm. Incluye frente y trasera, caras adicionales mecanizadas, corte lateral y refuerzos. Distribuye las vistas en varias filas y escoge una escala común; cuando la escala resulta demasiado pequeña emite una advertencia y recomienda DXF.

`printBlueprints.ts` prepara una página de impresión/PDF con el SVG y la lista de taller. Imprime al 100 %, sin «ajustar a página», y mide con una regla la barra de calibración de 100 mm. **La barra está a escala física 1:1; las vistas del gabinete están reducidas según la escala indicada en el plano.** Para geometría de corte 1:1 usa el DXF y comprueba sus unidades en el programa de destino.

## DXF

`exportDxf.ts` genera DXF ASCII R12 (`AC1009`) con geometría en milímetros y `$INSUNITS = 4`. Las capas y sus tipos de línea diferencian:

| Capa | Contenido |
| --- | --- |
| `OUTLINE` | Perímetros de panel y refuerzo. |
| `CUTOUT` | Agujeros pasantes y ventanas. |
| `RECESS` | Círculos de rebaje. |
| `TEXT` | Etiquetas, dimensiones y profundidad de rebaje. |

El archivo define los tipos `CONTINUOUS` y `DASHED`; `RECESS` usa el discontinuo y las demás capas usan línea continua. `$INSUNITS` es una extensión posterior a R12: algunos lectores R12 estrictos pueden ignorarla o rechazarla. Confirma que el importador interpreta milímetros y revisa la escala antes de mecanizar.

## Bloqueo de exportación

`BlueprintStudio.tsx` reúne las incidencias de severidad `error` del análisis y bloquea SVG, DXF, CSV e impresión mientras existan. La interfaz permite, de forma explícita, marcar que se entienden los errores y exportar igualmente; la confirmación se reinicia cuando cambia el conjunto de errores. Las advertencias no equivalen a una validación física de fabricación.
