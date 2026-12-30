import { CabinetComponent } from '../domain/project/types.ts';
import { DockTab, SidebarTab, ViewMode } from '../store/useProjectStore.ts';
import { DiagramId } from './GuideDiagrams.tsx';

export type GlossaryCategory =
  | 'Caja y Litraje'
  | 'Parámetros Thiele/Small'
  | 'Puerto Bass-Reflex'
  | 'Crossover y Difracción'
  | 'Modos y Colisiones'
  | 'Carpintería y Planos';

export const GLOSSARY_CATEGORIES: GlossaryCategory[] = [
  'Caja y Litraje',
  'Parámetros Thiele/Small',
  'Puerto Bass-Reflex',
  'Crossover y Difracción',
  'Modos y Colisiones',
  'Carpintería y Planos',
];

export interface NavigationTarget {
  viewMode?: ViewMode;
  sidebarTab?: SidebarTab;
  dockTab?: DockTab;
  openDock?: boolean;
  selectComponentKind?: CabinetComponent['kind'];
}

export interface VisualGuideCallout {
  number: number;
  title: string;
  detail: string;
}

export type VisualIllustrationId =
  | 'enclosure-anatomy'
  | 'sealed-vs-reflex'
  | 'baffle-step-diffraction'
  | 'woodworking-butt-joint';

export interface VisualGuideLesson {
  id: VisualIllustrationId;
  lessonNumber: string;
  title: string;
  subtitle: string;
  intro: string;
  callouts: VisualGuideCallout[];
  takeaways: string[];
  actionLabel: string;
  target: NavigationTarget;
  relatedTermIds: string[];
}

export interface WorkflowStep {
  number: number;
  title: string;
  summary: string;
  actionLabel: string;
  target: NavigationTarget;
}

export interface GlossaryItem {
  id: string;
  term: string;
  symbol: string;
  category: GlossaryCategory;
  shortSummary: string;
  plainExplanation: string;
  ifHigher: string;
  ifLower: string;
  diagramId?: DiagramId;
  target: NavigationTarget;
  targetLabel: string;
}

export const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    number: 1,
    title: 'Elige plantilla y arquitectura',
    summary:
      'Parte de una plantilla cercana a tu proyecto, define el tamaño exterior (W × H × D), introduce el espesor real del tablero y decide entre Bass-Reflex o Sellada.',
    actionLabel: 'Ir a pestaña Caja',
    target: { viewMode: 'xray', sidebarTab: 'cabinet' },
  },
  {
    number: 2,
    title: 'Ajusta litraje y puerto',
    summary:
      'Revisa la contabilidad de litraje (neto y acústico efectivo) y usa el solver de puerto para estimar la longitud calculada teórica del tubo manteniendo el aire por debajo de 17 m/s.',
    actionLabel: 'Ajustar puerto',
    target: {
      viewMode: 'xray',
      sidebarTab: 'components',
      selectComponentKind: 'port',
      dockTab: 'bass',
      openDock: true,
    },
  },
  {
    number: 3,
    title: 'Coloca componentes y revisa colisiones',
    summary:
      'Arrastra woofer, tweeter, tubo, bornera y refuerzos en el lienzo 3D, activa el montaje al ras y verifica la pestaña Validación hasta lograr 0 errores.',
    actionLabel: 'Ver Validación',
    target: {
      viewMode: 'xray',
      sidebarTab: 'components',
      dockTab: 'issues',
      openDock: true,
    },
  },
  {
    number: 4,
    title: 'Explora graves, crossover y modos',
    summary:
      'Comprueba F3 y excursión frente a Xmax en Graves T/S, ensaya filtros y polaridad en Crossover (Teórico) y revisa que no existan coincidencias en Modos internos.',
    actionLabel: 'Abrir gráficas',
    target: {
      viewMode: 'xray',
      sidebarTab: 'acoustics',
      dockTab: 'crossover',
      openDock: true,
    },
  },
  {
    number: 5,
    title: 'Revisa y exporta planos/DXF',
    summary:
      'Cambia a Planos 2D para revisar la lista de cortes y descargar SVG, DXF (CAD) o PDF con barra de calibración de 100 mm lista para el taller.',
    actionLabel: 'Abrir Planos 2D',
    target: { viewMode: 'blueprints' },
  },
];

export const VISUAL_GUIDES: VisualGuideLesson[] = [
  {
    id: 'enclosure-anatomy',
    lessonNumber: 'Lámina 01',
    title: 'Anatomía interna de un monitor 2 vías bass-reflex',
    subtitle: 'Qué hay dentro de un bafle y por qué cada pieza ocupa volumen real',
    intro:
      'Un altavoz no es solo una caja vacía con dos círculos al frente. Además del material absorbente en las paredes, cada elemento interior —imanes, tubo de sintonía, refuerzos de madera, electrónica y bornera— desplaza aire y reduce el volumen útil que ve el woofer.',
    callouts: [
      {
        number: 1,
        title: 'Tweeter de cúpula 1" al ras',
        detail:
          'Reproduce los agudos. Se empotra con un rebaje fresado para que su placa frontal quede nivelada con el frente de MDF y evite difracciones indeseadas.',
      },
      {
        number: 2,
        title: 'Woofer 5.25", chasis e imán interno',
        detail:
          'Mueve aire para graves y medios. Su cesta metálica e imán se extienden hacia adentro, ocupando un desplazamiento real en litros y exigiendo despeje trasero.',
      },
      {
        number: 3,
        title: 'Tubo bass-reflex trasero',
        detail:
          'Conecta el aire interior con el exterior para reforzar graves alrededor de Fb. Necesita espacio libre en su boca interna (≥ 1×D) para que el flujo de aire no se ahogue.',
      },
      {
        number: 4,
        title: 'Refuerzo horizontal tipo ventana (brace)',
        detail:
          'Une las paredes opuestas para rigidizar la caja contra vibraciones, manteniendo una gran ventana abierta al centro para que el aire circule sin obstrucciones.',
      },
      {
        number: 5,
        title: 'Placa DSP / crossover activo (ADAU1701)',
        detail:
          'Módulo electrónico montado sobre la base interna para filtrado digital, ecualización BSC y alineación temporal; su volumen también se descuenta del litraje neto.',
      },
      {
        number: 6,
        title: 'Bornera trasera hermética',
        detail:
          'Copa circular con bornes rojo y negro que permite conectar el amplificador manteniendo sellada la presión interna de la caja.',
      },
    ],
    takeaways: [
      'En BaffleLab 3D, la vista Rayos X te deja comprobar al instante si el tubo choca con el imán del woofer o con un refuerzo.',
      'El absorbente fibroso en las paredes suaviza ondas internas y aumenta el volumen acústico efectivo entre un 6 % y un 18 %.',
    ],
    actionLabel: 'Probar en el editor',
    target: { viewMode: 'xray', sidebarTab: 'components', selectComponentKind: 'woofer' },
    relatedTermIds: ['volume-accounting', 'collisions-margin', 'damping'],
  },
  {
    id: 'sealed-vs-reflex',
    lessonNumber: 'Lámina 02',
    title: 'Caja Sellada vs Caja Bass-Reflex',
    subtitle: 'Cómo elegir entre respuesta seca y compacta o mayor extensión en graves',
    intro:
      'Existen dos arquitecturas principales para un monitor. En la caja sellada el aire encerrado funciona como un resorte detrás del cono; en la bass-reflex, un tubo sintonizado actúa como resonador de Helmholtz que aprovecha la presión trasera para reforzar los graves profundos.',
    callouts: [
      {
        number: 1,
        title: 'Sellada: el aire actúa como resorte',
        detail:
          'Recinto hermético sin tubo. El aire interior controla el cono en todo el rango con caída gradual (−12 dB/oct), respuesta al golpe muy seca y tamaño compacto (referencia Qtc ≈ 0.707).',
      },
      {
        number: 2,
        title: 'Material absorbente interno',
        detail:
          'Fibra acústica o guata que frena reflejos internos de medios y suaviza las compresiones térmicas, ampliando virtualmente el volumen que percibe el woofer.',
      },
      {
        number: 3,
        title: 'Tubo sintonizado Helmholtz (Fb)',
        detail:
          'En bass-reflex, la columna de aire del tubo resuena a Fb, sumando extensión en graves profundos y reduciendo el movimiento del cono justo en esa zona (caída posterior de −24 dB/oct).',
      },
      {
        number: 4,
        title: 'Despeje interno mínimo (≥ 1×D)',
        detail:
          'La boca interior del puerto debe quedar separada de la pared opuesta y de los imanes al menos un diámetro interior (D) para evitar turbulencias y desintonización.',
      },
    ],
    takeaways: [
      'Elige Sellada si buscas un monitor compacto, tolerante a pequeños errores y sin riesgo de soplido de puerto, o si usarás subwoofer.',
      'Elige Bass-Reflex si quieres máxima extensión de graves en el propio monitor vigilando que el aire no supere 17 m/s.',
    ],
    actionLabel: 'Probar en el editor',
    target: { viewMode: 'xray', sidebarTab: 'cabinet', dockTab: 'bass', openDock: true },
    relatedTermIds: ['enclosure-type', 'qtc-fc', 'port-fb', 'port-velocity'],
  },
  {
    id: 'baffle-step-diffraction',
    lessonNumber: 'Lámina 03',
    title: 'Difracción de bordes y Baffle Step (360° vs 180°)',
    subtitle: 'Por qué el ancho del frente y sus esquinas cambian el timbre del altavoz',
    intro:
      'El panel frontal (baffle) no solo sostiene los parlantes: interactúa directamente con las ondas sonoras. Según el ancho de la caja y el acabado de sus aristas, los graves y los agudos se irradian de maneras distintas.',
    callouts: [
      {
        number: 1,
        title: 'Ondas graves en 360° (espacio completo 4π)',
        detail:
          'Cuando la longitud de onda supera el ancho del frente, el sonido rodea los costados y se reparte en todas direcciones, restando hasta 6 dB hacia el oyente.',
      },
      {
        number: 2,
        title: 'Ondas medias y agudas en 180° (semiespacio 2π)',
        detail:
          'A frecuencias más altas, el propio frente refleja la energía hacia adelante (0 dB), creando un escalón ascendente llamado Baffle Step.',
      },
      {
        number: 3,
        title: 'Difracción en bordes y efecto del chaflán',
        detail:
          'Las aristas vivas de 90° generan ondas secundarias que rizan la respuesta. Un chaflán frontal (8–15 mm) suaviza esa transición y limpia los medios-agudos.',
      },
      {
        number: 4,
        title: 'Transición f3 ≈ 115 / W y filtro BSC',
        detail:
          'El ancho del frente W (en metros) fija dónde ocurre el escalón. En la pestaña Acústica puedes compensarlo con un filtro estante BSC (habitualmente −3 a −5 dB).',
      },
    ],
    takeaways: [
      'Un frente más estrecho mueve el Baffle Step hacia frecuencias más altas; uno más ancho conserva más cuerpo natural.',
      'Combinar montaje al ras y un chaflán frontal moderado mejora la claridad sin complicar la carpintería.',
    ],
    actionLabel: 'Probar en el editor',
    target: { viewMode: 'solid', sidebarTab: 'acoustics', dockTab: 'crossover', openDock: true },
    relatedTermIds: ['baffle-step', 'bsc-shelf', 'chamfer', 'flush-mount'],
  },
  {
    id: 'woodworking-butt-joint',
    lessonNumber: 'Lámina 04',
    title: 'Ensamblaje en junta a tope y rebaje fresado (Flush Mount)',
    subtitle: 'Cómo se cortan y arman las 6 tapas de madera reduciendo desajustes en taller',
    intro:
      'Para que los planos de taller mantengan coherencia con tu simulación 3D, BaffleLab 3D usa una convención constructiva clara llamada junta a tope frontal/trasera envolvente, fácil de cortar en escuadradora o sierra circular (verifica siempre el espesor y las piezas reales antes de cortar).',
    callouts: [
      {
        number: 1,
        title: 'Frente y Trasera cubren todos los cantos (W × H)',
        detail:
          'Se cortan a la medida exterior completa, dejando una cara frontal continua y prolija para encolar, lijar, fresar y biselar el chaflán.',
      },
      {
        number: 2,
        title: 'Tapa superior y Base inferior: W × (D − 2t)',
        detail:
          'Encajan entre el frente y la trasera descontando dos espesores de tablero (2t) y cubren los cantos superior e inferior de los laterales.',
      },
      {
        number: 3,
        title: 'Laterales embutidos: (H − 2t) × (D − 2t)',
        detail:
          'Se alojan por dentro de las otras cuatro piezas. Medir el espesor real de tu MDF (ej. 17.8 mm) evita escalones de décimas al prensar.',
      },
      {
        number: 4,
        title: 'Corte pasante vs rebaje fresado (Flush Mount)',
        detail:
          'Primero se fresa el escalón exterior poco profundo (Ø rebaje × prof.) para asentar la brida al ras del frente; después se abre el agujero pasante interior (Ø calado).',
      },
    ],
    takeaways: [
      'Mide tu tablero real con calibrador antes de exportar la lista de cortes y los archivos DXF.',
      'Usa la vista Explosionada para visualizar el orden de armado de las 6 piezas antes de comprar madera.',
    ],
    actionLabel: 'Probar en el editor',
    target: { viewMode: 'exploded', sidebarTab: 'cabinet' },
    relatedTermIds: ['butt-joint', 'thickness', 'flush-mount', 'dxf-layers'],
  },
];

export const GLOSSARY_ITEMS: GlossaryItem[] = [
  // === CAJA Y LITRAJE ===
  {
    id: 'width-height-depth',
    term: 'Dimensiones exteriores (W × H × D)',
    symbol: 'W · H · D',
    category: 'Caja y Litraje',
    shortSummary: 'Ancho, alto y profundidad totales de la caja terminada por fuera, en milímetros.',
    plainExplanation:
      'Definen la silueta externa del altavoz y, al restar dos veces el espesor de las paredes en cada eje, determinan el volumen interno bruto. También controlan el ancho del frente (que marca el Baffle Step) y las frecuencias de las ondas estacionarias internas.',
    ifHigher: 'Aumenta el litraje disponible y facilita alojar tubos largos, pero la caja ocupa más espacio y pesa más.',
    ifLower: 'Hace el monitor más compacto, pero reduce el volumen útil y puede generar colisiones internas entre piezas.',
    target: { viewMode: 'xray', sidebarTab: 'cabinet' },
    targetLabel: 'Ver en pestaña Caja',
  },
  {
    id: 'thickness',
    term: 'Espesor real del tablero (t)',
    symbol: 't (mm)',
    category: 'Caja y Litraje',
    shortSummary: 'Grosor real medido del MDF o contrachapado de abedul con el que construirás la caja.',
    plainExplanation:
      'Aunque compres tableros "de 18 mm", en la práctica suelen medir entre 17.5 y 18.4 mm según el lote. Introducir el espesor real ayuda a que las medidas de la lista de cortes, el volumen interno y los planos DXF mantengan coherencia dimensional (verifica siempre las piezas reales antes de cortar).',
    ifHigher: 'Paredes más rígidas y con menos resonancia, pero resta más volumen interno a igual tamaño exterior.',
    ifLower: 'Gana algunos litros internos y aligera la caja, pero exige más refuerzos internos para evitar vibraciones.',
    target: { viewMode: 'xray', sidebarTab: 'cabinet' },
    targetLabel: 'Ajustar en Caja',
  },
  {
    id: 'chamfer',
    term: 'Chaflán frontal',
    symbol: 'Chaflán (mm)',
    category: 'Caja y Litraje',
    shortSummary: 'Bisel a 45° en los bordes del panel frontal para suavizar la difracción de bordes.',
    plainExplanation:
      'Cuando las ondas de medios y agudos alcanzan una arista viva de 90° en el frente, rebotan y se suman fuera de fase con el sonido directo. Cortar un chaflán (típicamente de 8 a 15 mm) reparte ese borde y reduce las irregularidades en la respuesta.',
    ifHigher: 'Suaviza más la difracción del borde, pero acerca el bisel al borde de los drivers (revisa el margen mínimo).',
    ifLower: 'Mantiene estética rectangular clásica y más madera alrededor de los tornillos, pero con mayor difracción.',
    diagramId: 'baffle-step-diffraction-fallback',
    target: { viewMode: 'solid', sidebarTab: 'cabinet' },
    targetLabel: 'Ver chaflán en 3D',
  },
  {
    id: 'enclosure-type',
    term: 'Arquitectura: Bass-Reflex vs Sellada',
    symbol: 'Reflex / Sellada',
    category: 'Caja y Litraje',
    shortSummary: 'Elige si la caja es hermética (sellada) o utiliza un tubo sintonizado (bass-reflex).',
    plainExplanation:
      'En una caja Sellada el aire interior actúa como un resorte que amortigua el cono, logrando caída gradual (12 dB/oct) y tamaño compacto. En una Bass-Reflex, el tubo sintonizado aprovecha la onda trasera para reforzar los graves alrededor de Fb y reducir la excursión del woofer.',
    ifHigher: 'Modo Bass-Reflex: más extensión y volumen en graves profundos, requiere tubo bien dimensionado.',
    ifLower: 'Modo Sellada: respuesta más seca y tolerante a errores, sin riesgo de soplido del puerto.',
    diagramId: 'sealed-vs-reflex-fallback',
    target: { viewMode: 'xray', sidebarTab: 'cabinet', dockTab: 'bass', openDock: true },
    targetLabel: 'Cambiar arquitectura',
  },
  {
    id: 'damping',
    term: 'Absorbente interno (relleno)',
    symbol: '×1.00 – ×1.18',
    category: 'Caja y Litraje',
    shortSummary: 'Material fibroso interior (guata, poliéster o lana) que amortigua reflejos y amplía el volumen efectivo.',
    plainExplanation:
      'El absorbente frena las ondas medias que rebotan dentro de la caja (evitando sonido "a cajón") y absorbe calor de las compresiones del aire, haciendo que el woofer se comporte como si estuviera en un recinto entre un 6 % y un 18 % más grande.',
    ifHigher: 'Aumenta el volumen acústico efectivo y amortigua más las ondas internas, pero en bass-reflex el exceso puede tapar el flujo hacia el puerto.',
    ifLower: 'Mantiene el flujo libre del puerto con máxima eficiencia, pero deja más reflejos internos audibles en medios.',
    target: { viewMode: 'xray', sidebarTab: 'cabinet' },
    targetLabel: 'Configurar absorbente',
  },
  {
    id: 'volume-accounting',
    term: 'Contabilidad de litraje',
    symbol: 'V bruto / neto / ac.',
    category: 'Caja y Litraje',
    shortSummary: 'Desglose paso a paso desde el hueco vacío hasta los litros reales que siente el woofer.',
    plainExplanation:
      'Parte del Bruto interno (W_int × H_int × D_int), resta cada pieza física (imanes de drivers, volumen exterior del tubo, refuerzos, placa DSP y bornera) para obtener el Físico neto, y finalmente aplica el factor de absorbente para hallar el Acústico efectivo usado por el simulador.',
    ifHigher: 'Mayor volumen neto baja la frecuencia de sintonía y da graves más profundos, pero reduce el control mecánico a muy alta potencia.',
    ifLower: 'Sube la resonancia del sistema y puede volver los graves más duros o con pico; si llega a ≤ 0 L la simulación se bloquea.',
    target: { viewMode: 'xray', sidebarTab: 'cabinet' },
    targetLabel: 'Ver tarjeta de litraje',
  },
  {
    id: 'qtc-fc',
    term: 'Qtc y Fc (Caja sellada)',
    symbol: 'Qtc · Fc (Hz)',
    category: 'Caja y Litraje',
    shortSummary: 'Amortiguamiento total (Qtc) y frecuencia de resonancia (Fc) del woofer montado en caja sellada.',
    plainExplanation:
      'Al encerrar un woofer en una caja sellada, el resorte de aire endurece su suspensión y eleva su resonancia desde Fs hasta Fc. Qtc mide qué tan amortiguado queda ese sistema: 0.707 es la curva plana de referencia (Butterworth), valores menores suenan muy secos y valores altos crean un pico en graves.',
    ifHigher: 'Qtc > 0.9 (caja pequeña): agrega un pico de graves con más "pegada", pero menos precisión y transitorio más lento.',
    ifLower: 'Qtc ≈ 0.5–0.6 (caja grande): caída más temprana y suave, con transitorio sumamente limpio y controlado.',
    diagramId: 'qtc-curves',
    target: { viewMode: 'xray', sidebarTab: 'cabinet', dockTab: 'bass', openDock: true },
    targetLabel: 'Ver en Graves T/S',
  },
  {
    id: 'f3-passband-peak',
    term: 'F3 (banda) y F3 (pico)',
    symbol: 'F3 (Hz)',
    category: 'Caja y Litraje',
    shortSummary: 'Frecuencia más baja a la que el altavoz cae −3 dB, medida respecto a la banda plana o al pico máximo.',
    plainExplanation:
      'F3 indica hasta dónde llegan realmente tus graves antes de perder fuerza audible. BaffleLab muestra dos referencias: F3 (banda), medida −3 dB bajo el nivel plano de referencia (0 dB), y F3 (pico), medida −3 dB bajo el punto más alto si existe una pequeña joroba en graves.',
    ifHigher: 'F3 más alto (ej. 65 Hz): menos subgrave profundo, típico de monitores pequeños que piden subwoofer.',
    ifLower: 'F3 más bajo (ej. 42 Hz): mayor extensión en graves profundos, normalmente a costa de más volumen de caja o mayor excursión.',
    target: { viewMode: 'xray', sidebarTab: 'cabinet', dockTab: 'bass', openDock: true },
    targetLabel: 'Ver F3 en Graves T/S',
  },

  // === PARÁMETROS THIELE/SMALL ===
  {
    id: 'fs',
    term: 'Frecuencia de resonancia al aire libre (Fs)',
    symbol: 'Fs (Hz)',
    category: 'Parámetros Thiele/Small',
    shortSummary: 'Frecuencia natural a la que vibra el cono del parlante fuera de cualquier caja.',
    plainExplanation:
      'Es el punto donde la masa móvil del cono y la rigidez de su suspensión entran en resonancia natural. Marca el piso aproximado de graves que el woofer puede reproducir cómodamente sin disparar su distorsión.',
    ifHigher: 'El woofer es más rígido o ligero; suele rendir bien en cajas pequeñas, pero le cuesta reproducir subgraves profundos.',
    ifLower: 'El cono resuena más abajo y permite diseñar monitores con graves más profundos y baja F3.',
    target: { viewMode: 'xray', sidebarTab: 'drivers' },
    targetLabel: 'Editar en Drivers',
  },
  {
    id: 'qts-qes-qms',
    term: 'Factores de calidad (Qts, Qes, Qms)',
    symbol: 'Qts · Qes · Qms',
    category: 'Parámetros Thiele/Small',
    shortSummary: 'Miden cuánto freno eléctrico (Qes), mecánico (Qms) y total (Qts) controla al cono en su resonancia.',
    plainExplanation:
      'Qes refleja la fuerza de frenado del motor magnético, Qms las pérdidas mecánicas de la suspensión, y Qts combina ambos. Como guía práctica: woofers con Qts entre 0.25 y 0.45 son excelentes para Bass-Reflex; entre 0.45 y 0.70 funcionan muy bien en caja Sellada.',
    ifHigher: 'Menor frenado del motor: el parlante prefiere cajas selladas más grandes y tiende a abultar graves en bass-reflex.',
    ifLower: 'Motor muy potente y controlado: ideal para cajas bass-reflex compactas y precisas.',
    target: { viewMode: 'xray', sidebarTab: 'drivers' },
    targetLabel: 'Ver en Drivers',
  },
  {
    id: 'vas',
    term: 'Volumen equivalente de suspensión (Vas)',
    symbol: 'Vas (L)',
    category: 'Parámetros Thiele/Small',
    shortSummary: 'Volumen de aire en litros que tiene la misma elasticidad que la suspensión del woofer.',
    plainExplanation:
      'Indica qué tan blanda es la suspensión del parlante comparada con un resorte de aire. Junto con el volumen acústico efectivo de tu caja (Vb), define la relación α = Vas / Vb, que determina cuánto sube la resonancia al cerrar la caja.',
    ifHigher: 'Suspensión muy blanda: el woofer suele pedir cajas más grandes para no quedar "apretado" en graves.',
    ifLower: 'Suspensión más firme: permite recintos mucho más compactos sin disparar el Qtc.',
    target: { viewMode: 'xray', sidebarTab: 'drivers' },
    targetLabel: 'Editar Vas en Drivers',
  },
  {
    id: 'sd-xmax',
    term: 'Área efectiva (Sd) y excursión lineal (Xmax)',
    symbol: 'Sd (cm²) · Xmax (mm)',
    category: 'Parámetros Thiele/Small',
    shortSummary: 'Superficie útil del cono que empuja aire y recorrido máximo limpio en cada dirección.',
    plainExplanation:
      'Sd es el área del cono (más media suspensión) y Xmax es cuántos milímetros puede avanzar o retroceder el cono manteniendo control lineal. Multiplicarlos define cuánto aire puede mover el woofer; si la curva de excursión supera la línea roja Xmax, aparecerá distorsión y riesgo mecánico.',
    ifHigher: 'Mayor capacidad de mover aire: soporta más potencia y suena más fuerte en graves sin distorsionar.',
    ifLower: 'Se alcanza el límite lineal con menos vatios, obligando a limitar potencia o usar un filtro subsónico.',
    target: { viewMode: 'xray', sidebarTab: 'drivers', dockTab: 'bass', openDock: true },
    targetLabel: 'Revisar excursión',
  },
  {
    id: 're-rnom-sens',
    term: 'Re, Impedancia nominal y Sensibilidad',
    symbol: 'Re · Rnom · Sens',
    category: 'Parámetros Thiele/Small',
    shortSummary: 'Resistencia eléctrica de la bobina, carga nominal para el amplificador y eficiencia acústica.',
    plainExplanation:
      'Re es la resistencia real en corriente continua (suele ser algo menor que Rnom, ej. 6.2 Ω para un parlante de 8 Ω). Rnom sirve para convertir vatios a voltios (Vrms). La sensibilidad (dB a 1 W / 1 m o 2.83 V) indica cuánto volumen genera el driver con la misma señal.',
    ifHigher: 'Mayor sensibilidad entrega más volumen con el mismo amplificador; mayor Rnom reduce corriente y facilita el trabajo del ampli.',
    ifLower: 'Menor sensibilidad exige más potencia eléctrica para el mismo SPL; impedancias bajas (4 Ω) demandan más corriente.',
    target: { viewMode: 'xray', sidebarTab: 'drivers' },
    targetLabel: 'Ver en Drivers',
  },
  {
    id: 'mounting-dims',
    term: 'Cotas mecánicas y desplazamiento del driver',
    symbol: 'Ø ext · Calado · Prof.',
    category: 'Parámetros Thiele/Small',
    shortSummary: 'Medidas físicas reales del chasis, imán, rebaje y volumen interno que ocupa el parlante.',
    plainExplanation:
      'Incluyen el diámetro exterior (brida), el Ø calado (agujero pasante), el Ø y profundidad de rebaje para montaje al ras, la profundidad de montaje, el diámetro del imán y su desplazamiento interno en litros. Todas se reflejan en el modelo 3D, las colisiones y los planos.',
    ifHigher: 'Imán o profundidad mayores reducen el espacio libre interior y pueden acercarse demasiado al puerto o a la pared trasera.',
    ifLower: 'Deja más holgura interna y facilita la colocación de refuerzos y puertos traseros.',
    diagramId: 'cutout-vs-recess',
    target: { viewMode: 'xray', sidebarTab: 'drivers' },
    targetLabel: 'Editar cotas del driver',
  },
  {
    id: 'drive-vrms',
    term: 'Excitación (Potencia W / Tensión Vrms) y vel. sonido',
    symbol: 'W · Vrms · c',
    category: 'Parámetros Thiele/Small',
    shortSummary: 'Nivel eléctrico de prueba aplicado al woofer para evaluar excursión y velocidad del puerto.',
    plainExplanation:
      'Puedes probar tu diseño introduciendo potencia en vatios (W) o voltaje directo (Vrms), vinculados mediante Vrms = √(P × Rnom). Subir la excitación no cambia la forma de la curva relativa, pero muestra de inmediato si a volumen alto superas Xmax o los 17 m/s en el puerto.',
    ifHigher: 'Simula escucha más fuerte: crecen la excursión del cono (mm) y la velocidad del aire en el tubo (m/s).',
    ifLower: 'Simula escucha moderada (ej. 1 W ≈ 2.83 Vrms en 8 Ω), útil para revisar pequeña señal sin estrés mecánico.',
    target: { viewMode: 'xray', sidebarTab: 'acoustics', dockTab: 'bass', openDock: true },
    targetLabel: 'Ajustar en Acústica',
  },

  // === PUERTO BASS-REFLEX ===
  {
    id: 'port-fb',
    term: 'Frecuencia de sintonía del puerto (Fb)',
    symbol: 'Fb (Hz)',
    category: 'Puerto Bass-Reflex',
    shortSummary: 'Frecuencia principal a la que resuena la columna de aire dentro del tubo bass-reflex.',
    plainExplanation:
      'Alrededor de Fb, casi todo el sonido grave sale por el puerto mientras el cono del woofer apenas se mueve (mínimo de excursión). Se controla ajustando el diámetro interior, la longitud física del tubo y el volumen efectivo de la caja.',
    ifHigher: 'Sintonía más alta (tubo más corto o ancho): más impacto en graves medios, pero menos extensión profunda y posible joroba.',
    ifLower: 'Sintonía más baja (tubo más largo o angosto): baja más en subgraves, pero exige tubos largos que pueden chocar adentro.',
    target: {
      viewMode: 'xray',
      sidebarTab: 'components',
      selectComponentKind: 'port',
      dockTab: 'bass',
      openDock: true,
    },
    targetLabel: 'Editar puerto',
  },
  {
    id: 'port-k',
    term: 'Corrección de extremos del puerto (k)',
    symbol: 'k (0.614–0.85)',
    category: 'Puerto Bass-Reflex',
    shortSummary: 'Factor que suma la pequeña masa de aire extra que vibra pegada a las bocas del tubo.',
    plainExplanation:
      'Acústicamente, un tubo siempre "parece" más largo que su medida en cinta métrica porque arrastra un tapón de aire en cada extremo: L_eff = L + k × D. Usa 0.614 si ambos extremos están libres, 0.732 si una boca va al ras del panel (lo más común) y 0.850 si ambos extremos tienen brida.',
    ifHigher: 'Aumenta la longitud acústica efectiva, bajando levemente Fb (permite cortar el tubo unos milímetros más corto).',
    ifLower: 'Reduce el alargamiento virtual, elevando ligeramente la frecuencia Fb calculada.',
    diagramId: 'port-end-correction',
    target: { viewMode: 'xray', sidebarTab: 'components', selectComponentKind: 'port' },
    targetLabel: 'Ver factor k en Puerto',
  },
  {
    id: 'port-solver',
    term: 'Solver de puerto (Long. → Fb / Fb → Long.)',
    symbol: 'Solver Fb ↔ L',
    category: 'Puerto Bass-Reflex',
    shortSummary: 'Calculadora bidireccional que estima la longitud calculada teórica de tubo para alcanzar una Fb objetivo.',
    plainExplanation:
      'En modo "Longitud → Fb" editas el tubo directamente y ves la Fb resultante. En modo "Fb obj. → Long." eliges la frecuencia deseada y BaffleLab calcula la longitud física teniendo en cuenta el volumen que el propio tubo desplaza; nada cambia en tu modelo hasta que pulsas Aplicar.',
    ifHigher: 'Al pedir una Fb objetivo más alta, el solver propondrá un tubo más corto y fácil de acomodar.',
    ifLower: 'Al pedir una Fb objetivo más baja, el solver propondrá un tubo más largo (puede avisarte si ya no cabe en la caja).',
    target: { viewMode: 'xray', sidebarTab: 'components', selectComponentKind: 'port' },
    targetLabel: 'Probar Solver de puerto',
  },
  {
    id: 'port-velocity',
    term: 'Velocidad del aire en el puerto (m/s)',
    symbol: 'v_port · 17 m/s',
    category: 'Puerto Bass-Reflex',
    shortSummary: 'Rapidez pico del aire entrando y saliendo por el tubo; por encima de ~17 m/s aparecen soplidos.',
    plainExplanation:
      'Si el diámetro del tubo es muy pequeño para la potencia aplicada, el aire se acelera demasiado y genera turbulencia audible ("chuffing" o soplido) además de compresión dinámica. BaffleLab marca 17 m/s como referencia límite para tubos rectos.',
    ifHigher: 'Más riesgo de ruidos de viento en los golpes graves; se soluciona aumentando el Ø interior del puerto (y alargándolo para mantener Fb).',
    ifLower: 'Flujo laminar y silencioso incluso a volumen alto, conservando unos graves limpios y naturales.',
    target: {
      viewMode: 'xray',
      sidebarTab: 'components',
      selectComponentKind: 'port',
      dockTab: 'bass',
      openDock: true,
    },
    targetLabel: 'Ver gráfica Puerto m/s',
  },
  {
    id: 'ql-losses',
    term: 'Pérdidas acústicas de caja (QL)',
    symbol: 'QL (≈ 7)',
    category: 'Puerto Bass-Reflex',
    shortSummary: 'Parámetro agregado que modela pequeñas fugas y fricciones internas de una caja real.',
    plainExplanation:
      'Ninguna caja de madera real es 100 % rígida ni infinitamente estanca. QL resume esas pérdidas en el modelo clásico de Thiele/Small: un valor de 7 representa una caja bien construida y sellada; valores más altos representan construcciones extremadamente estancas.',
    ifHigher: 'Menos pérdidas internas: la resonancia del puerto es ligeramente más pronunciada y la eficiencia alrededor de Fb sube décimas de dB.',
    ifLower: 'Simula fugas o mucho amortiguamiento interno: suaviza los picos pero reduce ligeramente la salida del puerto.',
    target: { viewMode: 'xray', sidebarTab: 'acoustics', dockTab: 'bass', openDock: true },
    targetLabel: 'Editar QL en Acústica',
  },

  // === CROSSOVER Y DIFRACCIÓN ===
  {
    id: 'crossover-topology',
    term: 'Topología de crossover (LR2, LR4, BW2)',
    symbol: 'LR2 · LR4 · BW2',
    category: 'Crossover y Difracción',
    shortSummary: 'Tipo y pendiente del filtro electrónico que reparte graves al woofer y agudos al tweeter.',
    plainExplanation:
      'El crossover protege al tweeter de los graves y une ambos parlantes en la frecuencia Fc. LR4 (Linkwitz-Riley 4.º orden, 24 dB/oct) suma plano en fase normal y protege mejor al tweeter; LR2 (12 dB/oct) suma plano invirtiendo la polaridad del tweeter; BW2 (Butterworth 12 dB/oct) da una pendiente suave.',
    ifHigher: 'Orden más alto (LR4 vs LR2/BW2): corta más rápido las frecuencias fuera de banda y reduce distorsión del tweeter.',
    ifLower: 'Orden más bajo (LR2/BW2): transición más gradual y menos rotación de fase, pero requiere tweeters con buena tolerancia.',
    diagramId: 'crossover-sum',
    target: { viewMode: 'xray', sidebarTab: 'acoustics', dockTab: 'crossover', openDock: true },
    targetLabel: 'Probar en Crossover',
  },
  {
    id: 'polarity',
    term: 'Polaridad del tweeter (+ / −)',
    symbol: 'Polaridad + / −',
    category: 'Crossover y Difracción',
    shortSummary: 'Invierte los cables o el signo digital del tweeter para que sume en fase con el woofer en Fc.',
    plainExplanation:
      'Cada orden de filtro introduce un desfase eléctrico distinto entre pasa-bajos y pasa-altos. En un filtro LR2 (12 dB/oct), woofer y tweeter quedan 180° opuestos en el cruce: si no inviertes la polaridad del tweeter (−), se cancelan y aparece un pozo profundo justo en Fc.',
    ifHigher: 'Polaridad positiva (+): recomendada por defecto para LR4 cuando los centros acústicos están alineados.',
    ifLower: 'Polaridad invertida (−): indispensable en LR2 teórico para obtener una suma plana sin valle en el cruce.',
    diagramId: 'crossover-sum',
    target: { viewMode: 'xray', sidebarTab: 'acoustics', dockTab: 'crossover', openDock: true },
    targetLabel: 'Probar polaridad',
  },
  {
    id: 'baffle-step',
    term: 'Baffle Step (escalón acústico)',
    symbol: 'f3 ≈ 115 / W',
    category: 'Crossover y Difracción',
    shortSummary: 'Caída natural de hasta 6 dB en graves causada por el ancho finito del panel frontal.',
    plainExplanation:
      'Por debajo de la frecuencia de transición f3 (inversamente proporcional al ancho W del frente), el sonido rodea la caja en 360°; por encima, el frente lo refleja en 180°. En la gráfica de Crossover aparece como una curva gris punteada para que visualices dónde comienza esa transición.',
    ifHigher: 'Caja más angosta: el escalón ocurre a frecuencias más altas (ej. 550–700 Hz), dejando el sonido más delgado si no se compensa.',
    ifLower: 'Caja más ancha: el escalón baja hacia los 250–350 Hz y el monitor conserva más cuerpo en medios-graves.',
    diagramId: 'baffle-step-curve',
    target: { viewMode: 'xray', sidebarTab: 'acoustics', dockTab: 'crossover', openDock: true },
    targetLabel: 'Ver curva en Crossover',
  },
  {
    id: 'bsc-shelf',
    term: 'Filtro BSC (Compensación de Baffle Step)',
    symbol: 'BSC dB · Hz',
    category: 'Crossover y Difracción',
    shortSummary: 'Filtro tipo estante (shelf) que atenúa los medios-agudos para nivelar el escalón del frente.',
    plainExplanation:
      'Para que el monitor no suene chillón o falto de cuerpo, el BSC aplica una atenuación suave por encima de la frecuencia BSC (usualmente entre −3 y −5 dB en habitaciones normales, ya que las paredes cercanas devuelven parte de los graves perdidos).',
    ifHigher: 'Ganancia más cercana a 0 dB: menos compensación, sonido más brillante (útil si el altavoz va pegado a la pared).',
    ifLower: 'Ganancia más negativa (ej. −4.5 a −6 dB): mayor refuerzo relativo de graves, ideal para monitores lejos de paredes.',
    diagramId: 'baffle-step-curve',
    target: { viewMode: 'xray', sidebarTab: 'acoustics', dockTab: 'crossover', openDock: true },
    targetLabel: 'Ajustar BSC',
  },
  {
    id: 'z-offset-delay',
    term: 'Offset acústico Z y Retardo DSP',
    symbol: 'ΔZ (mm) · ms',
    category: 'Crossover y Difracción',
    shortSummary: 'Diferencia física de profundidad entre centros acústicos y retardo digital para alinearlos.',
    plainExplanation:
      'La bobina de un woofer suele estar 15 a 35 mm más atrás que la cúpula del tweeter (Offset Z). Esa distancia hace que el sonido del tweeter llegue unas décimas de milisegundo antes al oído, alterando la fase en el cruce. Con un DSP puedes retardar el tweeter (Retardo DSP ms) para alinearlos en fase en la zona del cruce.',
    ifHigher: 'Mayor ΔZ sin compensar genera cancelaciones y lóbulos irregulares cerca de Fc; aumentar Retardo DSP retrasa el tweeter para compensarlo.',
    ifLower: 'ΔZ = 0 mm (o compensado con delay exacto ΔZ / c) logra la máxima coherencia de fase entre ambas vías.',
    target: { viewMode: 'xray', sidebarTab: 'acoustics', dockTab: 'crossover', openDock: true },
    targetLabel: 'Ajustar fase y delay',
  },
  {
    id: 'hybrid-model',
    term: 'Modelo híbrido de graves + crossover (Teórico)',
    symbol: 'Teórico ≠ REW',
    category: 'Crossover y Difracción',
    shortSummary: 'Combina la respuesta real de graves de tu caja con el modelo teórico idealizado de dos vías.',
    plainExplanation:
      'Al activar "Combinar con respuesta de graves de la caja", la curva de 20 Hz a 20 kHz incorpora la caída real de tu recinto sellado o bass-reflex. Recuerda: este gráfico asume drivers planos ideales y NO sustituye medir tus parlantes reales en su caja con micrófono y REW antes de fijar el crossover definitivo.',
    ifHigher: 'Activado: ves en una sola pantalla desde el corte de graves de tu caja hasta los 20 kHz.',
    ifLower: 'Desactivado: aísla el comportamiento puro de los filtros, polaridad, BSC y retardo alrededor de Fc.',
    target: { viewMode: 'xray', sidebarTab: 'acoustics', dockTab: 'crossover', openDock: true },
    targetLabel: 'Abrir Crossover (Teórico)',
  },

  // === MODOS Y COLISIONES ===
  {
    id: 'axial-modes',
    term: 'Modos axiales internos (n = 1, 2, 3)',
    symbol: 'fn = n·c / 2L',
    category: 'Modos y Colisiones',
    shortSummary: 'Ondas estacionarias que rebotan entre paredes paralelas dentro de la caja.',
    plainExplanation:
      'Cada par de paredes internas opuestas (ancho, alto y profundidad) resuena en frecuencias concretas y sus múltiplos. Si dos ejes tienen medidas iguales o múltiplos cercanos (< 5 %), sus modos coinciden y colorean los medios; por eso conviene evitar cajas cúbicas y usar proporciones distintas más absorbente.',
    ifHigher: 'Eje interior más corto mueve el primer modo hacia frecuencias más altas (donde el woofer ya está atenuado por el crossover).',
    ifLower: 'Eje interior más largo baja la frecuencia de la onda estacionaria dentro del rango vocal del woofer.',
    diagramId: 'axial-modes',
    target: { viewMode: 'xray', sidebarTab: 'cabinet', dockTab: 'modes', openDock: true },
    targetLabel: 'Ver tabla de Modos',
  },
  {
    id: 'collisions-margin',
    term: 'Colisiones 3D y margen mínimo a borde',
    symbol: 'Validación · Margen',
    category: 'Modos y Colisiones',
    shortSummary: 'Detector geométrico que avisa si dos piezas se cruzan o si un agujero debilita el borde del MDF.',
    plainExplanation:
      'Antes de cortar una sola tabla, BaffleLab comprueba en 3D que el imán del woofer no choque con el tubo ni los refuerzos, que el puerto mantenga su despeje interno ≥ 1×D, y que cada calado respete el Margen borde mín. respecto a las paredes para no fracturar la madera al atornillar.',
    ifHigher: 'Margen mínimo mayor da un frente más resistente y seguro al fresar, aunque deja menos libertad para acercar piezas al borde.',
    ifLower: 'Permite diseños muy apretados, pero aumenta el riesgo de romper el canto del MDF durante el mecanizado.',
    target: { viewMode: 'xray', sidebarTab: 'cabinet', dockTab: 'issues', openDock: true },
    targetLabel: 'Revisar Validación',
  },

  // === CARPINTERÍA Y PLANOS ===
  {
    id: 'butt-joint',
    term: 'Ensamblaje en junta a tope',
    symbol: 'butt-front-back-cap',
    category: 'Carpintería y Planos',
    shortSummary: 'Sistema de unión recto donde Frente y Trasera cubren todos los cantos sin cortes a 45°.',
    plainExplanation:
      'La lista de cortes usa la convención butt-front-back-cap: Frente y Trasera miden W × H; Tapa y Base miden W × (D − 2t); y los Laterales van embutidos con (H − 2t) × (D − 2t). Es resistente, fácil de escuadrar en taller doméstico y totalmente fiel al volumen simulado.',
    ifHigher: 'Fácil de repetir con sierra de banco o corte en maderera sin maquinaria de inglete a 45°.',
    ifLower: 'Deja los cantos de Tapa/Base visibles en los costados (se disimulan fácilmente con masilla, lija y pintura o enchapado).',
    diagramId: 'butt-joint-fallback',
    target: { viewMode: 'exploded', sidebarTab: 'cabinet' },
    targetLabel: 'Ver vista Explosionada',
  },
  {
    id: 'flush-mount',
    term: 'Montaje al ras (rebaje fresado)',
    symbol: 'Flush Mount',
    category: 'Carpintería y Planos',
    shortSummary: 'Escalón circular fresado alrededor del calado para hundir la brida del parlante al nivel del frente.',
    plainExplanation:
      'Cuando activas "Montaje al ras" en un woofer o tweeter, BaffleLab añade automáticamente el rebaje en el modelo 3D, en los planos SVG y en la capa RECESS del DXF. Además de un acabado profesional, elimina el borde de 3–5 mm de la brida que causa difracción en el tweeter.',
    ifHigher: 'Activado: mejor estética y respuesta más suave en agudos, requiere fresadora con compás o CNC.',
    ifLower: 'Desactivado: montaje superficial más simple (solo calado pasante), aceptable en prototipos rápidos o subwoofers.',
    diagramId: 'cutout-vs-recess',
    target: { viewMode: 'solid', sidebarTab: 'components', selectComponentKind: 'tweeter' },
    targetLabel: 'Configurar en Tweeter',
  },
  {
    id: 'dxf-layers',
    term: 'Capas DXF para CNC y CAD',
    symbol: 'OUTLINE · CUTOUT · RECESS',
    category: 'Carpintería y Planos',
    shortSummary: 'Archivo CAD R12 en milímetros organizado en 4 capas listas para fresadora CNC o corte láser.',
    plainExplanation:
      'El DXF exportado separa la geometría para tu operario CNC o software CAM: OUTLINE (perímetro exterior de cada tablero y refuerzo), CUTOUT (agujeros pasantes y ventanas internas), RECESS (círculos de rebaje para montaje al ras, en línea discontinua) y TEXT (etiquetas y profundidades de fresado).',
    ifHigher: 'Permite asignar profundidades y trayectorias de fresa distintas por capa en segundos.',
    ifLower: 'Recuerda siempre confirmar con el operario que las unidades estén en milímetros ($INSUNITS = 4) y el espesor real del tablero.',
    target: { viewMode: 'blueprints' },
    targetLabel: 'Ir a Planos 2D',
  },
  {
    id: 'calibration-bar',
    term: 'Barra de calibración de 100 mm y escala',
    symbol: '100 mm · 1:1',
    category: 'Carpintería y Planos',
    shortSummary: 'Regla impresa de control en el plano PDF/SVG para verificar que tu impresora no alteró la escala.',
    plainExplanation:
      'Muchas impresoras aplican por defecto "Ajustar a la página" (94–97 %), lo que arruinaría cualquier plantilla de perforación. Los planos imprimibles de BaffleLab incluyen una barra de verificación de 100 mm: mídela con una regla física antes de transferir centros o marcar cortes.',
    ifHigher: 'Si tu regla mide exactamente 100.0 mm en el papel, la impresión es fiel y fiable.',
    ifLower: 'Si mide 96 mm o 103 mm, desactiva el escalado automático ("Tamaño real / 100 %") en el cuadro de impresión.',
    target: { viewMode: 'blueprints' },
    targetLabel: 'Abrir Planos 2D',
  },
];
