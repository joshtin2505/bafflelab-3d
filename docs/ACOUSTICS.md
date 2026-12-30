# Modelo acústico

La simulación es una aproximación didáctica de pequeña señal. Las dimensiones se introducen en mm, los volúmenes se presentan en litros y las conversiones a SI se hacen en los cálculos correspondientes.

## Volumen

`volumes.ts` calcula el bruto interior con ancho, alto y profundidad interiores. Resta el desplazamiento declarado de cada driver, la envolvente exterior del tubo dentro de la cavidad `π(Din/2 + pared)²·max(0, longitud − espesor del panel)`, el material de los refuerzos descontando su ventana válida, el volumen rectangular del DSP y el cilindro interior de la bornera. El resultado es el volumen físico neto. El volumen acústico efectivo es `max(0, neto) × factor de absorbente`: 1,00 sin absorbente, 1,06 ligero, 1,12 medio y 1,18 intenso. El factor es una aproximación, no un volumen físico adicional medido.

## Caja sellada

Con `α = Vas/Vb`, el modelo de segundo orden implementa `Fc = Fs·√(1+α)` y `Qtc = Qts·√(1+α)`. Para `r = f/Fc`, `H(jr) = −r²/(1 − r² + j·r/Qtc)`. La respuesta es relativa, no una predicción calibrada de SPL absoluto.

F3 de banda es el primer cruce ascendente de −3 dB respecto de 0 dB; F3 respecto al pico usa pico −3 dB si el pico supera 0,05 dB y, en caso contrario, coincide con la de banda. Se interpola entre puntos en frecuencia logarítmica. El retardo de grupo se calcula numéricamente a partir de la fase desenvuelta: `τg = −(1/2π)·dφ/df`.

Cuando se dispone de Sd, Re y parámetros válidos, el código deriva `Cms = Vas/(ρ·c²·Sd²)`, `Mms = 1/((2πFs)²·Cms)` y `Bl = √(2πFs·Mms·Re/Qes)`, con `ρ = 1,18 kg/m³`. Estima `x_pico = (Bl·√2·Vrms/Re)/(ω²·Mms)·|H|`, en metros antes de convertir a mm. A `Vrms=0` devuelve cero si los datos electromecánicos son válidos; si faltan, la excursión es desconocida (`null`). Compara el máximo con Xmax disponible.

## Bass-reflex

El modelo de Small de cuarto orden utiliza `s = j·f/Fs`, `h = Fb/Fs`, `α = Vas/Vb` y `G(s) = s⁴/(s⁴+a3·s³+a2·s²+a1·s+a0)`:

```text
a0 = h²
a1 = h²/Qts + h/QL
a2 = 1 + α + h² + h/(Qts·QL)
a3 = 1/Qts + h/QL
```

QL se limita a 1,5–100. La sintonía de Helmholtz es `Fb = c/(2π)·√(Sv/(Vb·Leff))`, con unidades SI y `Leff = Lfísica + k·Din`.

| Extremos | k |
| --- | ---: |
| Dos libres | 0,614 |
| Una brida | 0,732 |
| Dos bridas | 0,850 |

También se admite k personalizado no negativo. El solver acopla longitud, desplazamiento y volumen efectivo: muestrea 128 intervalos, detecta cruces y refina por bisección; si hay varias soluciones propone la más corta válida. Limita la longitud por la cavidad y el despeje de un diámetro. `portSolver` es una propuesta: simulación, volumen, escena y planos siguen usando la longitud física actual hasta que se aplique.

La excursión del cono y la velocidad de aire son estimaciones lineales pico; se compara la primera con Xmax y se advierte de posible soplado cuando la segunda supera 17 m/s pico. Con datos electromecánicos válidos y tensión cero ambas son cero. No se modelan turbulencia ni resonancias longitudinales del tubo.

## Crossover y modos

`crossover.ts` implementa LR2 como dos etapas Butterworth de primer orden, LR4 como dos BW2 y BW2 de segundo orden. Suma presiones **complejas**, no decibelios. La polaridad del tweeter multiplica su presión: LR2 aconseja inversión, LR4 polaridad positiva alineada y BW2 presenta un nulo en fase o un pico teórico próximo a 3 dB con inversión.

El baffle step es una aproximación didáctica de −6 a 0 dB, con transición basada en `115/ancho(m)` y ajuste educativo por chaflán; no es difracción BEM. La compensación BSC es un filtro shelf independiente. `zOffsetMm` positivo representa al centro acústico del woofer más retrasado que el tweeter; `dspDelayMs` positivo retrasa el tweeter. Sin uno de los drivers se calcula `woofer-only` o `tweeter-only`, con presión cero para la vía ausente, sin tweeter ficticio. Los componentes pueden montarse en seis caras, pero la suma axial entre caras no coplanares no está modelada y genera una advertencia.

`modes.ts` calcula los tres primeros modos axiales de cada dimensión interior válida mediante `fn = n·c/(2L)` y señala coincidencias entre ejes con diferencia relativa menor al 5 %. No estima amplitudes ni modos tangenciales u oblicuos.

## Validación y límites

`validation.ts` revisa geometría, parámetros y referencias; `engine.ts` combina esas incidencias con colisiones y advertencias acústicas. La simulación de graves se deshabilita ante dimensiones o T/S bloqueantes, driver ausente, múltiples woofers no admitidos o volumen físico neto no positivo. La potencia de referencia se convierte a tensión con `√(P·Rnom)`; también puede introducirse Vrms directamente.

Los drivers y filtros son ideales, los parámetros de pérdida y absorbente son aproximados y no se predicen directividad, difracción real, compresión térmica ni comportamiento no lineal. Para diseñar y ajustar un crossover real se necesitan mediciones de cada vía con referencia temporal común, por ejemplo con REW, además de comprobar los componentes físicos.
