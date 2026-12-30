import { CabinetComponent } from '../domain/project/types.ts';
import { DockTab, SidebarTab, ViewMode } from '../store/useProjectStore.ts';

export interface TourStep {
  id: string;
  targetId: string;
  title: string;
  viewMode: ViewMode;
  sidebarTab: SidebarTab;
  dockTab: DockTab;
  openDock: boolean;
  selectComponentKind?: CabinetComponent['kind'];
  whatItIs: string;
  howToUse: string;
  tip: string;
  glossaryTermId?: string;
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'welcome',
    targetId: 'tour-welcome',
    title: 'Bienvenido a BaffleLab 3D',
    viewMode: 'xray',
    sidebarTab: 'cabinet',
    dockTab: 'bass',
    openDock: true,
    whatItIs:
      'Tu taller digital de diseño acústico y carpintería para bafles. Todo está conectado en tiempo real: medidas 3D en las 6 caras, litraje interno, simulación de graves, colisiones y planos listos para taller.',
    howToUse:
      'Haz clic en el nombre del proyecto aquí arriba para renombrarlo. Usa las flechas del teclado (← / →) o los botones inferiores para recorrer los 14 pasos de la herramienta.',
    tip: 'Tus cambios se guardan automáticamente en el navegador. En la barra superior también tienes el botón "Mi primer parlante" (lista práctica de 5 retos) y el selector Principiante / Avanzado.',
    glossaryTermId: 'enclosure-type',
  },
  {
    id: 'templates',
    targetId: 'tour-templates',
    title: 'Plantillas, modo Principiante/Avanzado y JSON',
    viewMode: 'xray',
    sidebarTab: 'cabinet',
    dockTab: 'bass',
    openDock: false,
    whatItIs:
      'Acceso rápido a proyectos de ejemplo (monitor 5.25" bass-reflex, sellado, etc.), historial Deshacer/Rehacer y exportación o carga completa en JSON, junto al selector de modo Principiante / Avanzado.',
    howToUse:
      'Elige una plantilla cercana a tu parlante para no partir de cero. En modo Principiante el inspector mantiene los controles clave al frente y agrupa los parámetros expertos en secciones desplegables; cambia a Avanzado cuando quieras verlo todo expandido.',
    tip: 'Usa Ctrl+Z / Ctrl+Shift+Z para experimentar sin miedo y guarda copias .json antes de cambios importantes.',
    glossaryTermId: 'width-height-depth',
  },
  {
    id: 'viewmodes',
    targetId: 'tour-viewmodes',
    title: 'Modos de vista y ayudas visuales',
    viewMode: 'xray',
    sidebarTab: 'cabinet',
    dockTab: 'bass',
    openDock: false,
    whatItIs:
      'Cambia cómo inspeccionas tu bafle sin saltos de pantalla: Sólido (acabado real), Rayos X (ves el interior), Explosionada (separa las 6 maderas), Planos 2D y este Glosario ilustrado. Las ayudas 3D (Cotas, Absorbente, Snap y el deslizador de explosión) flotan dentro del lienzo 3D.',
    howToUse:
      'Trabaja normalmente en Rayos X para vigilar imanes y puertos, pasa a Sólido para juzgar proporciones y chaflán, y prueba Explosionada para separar las piezas con el control superior del visor.',
    tip: 'Deja activado el ajuste "Snap" (5 mm) en la esquina superior derecha del lienzo 3D para alinear componentes con precisión; el arrastre además se imanta al eje central (U = 0).',
    glossaryTermId: 'butt-joint',
  },
  {
    id: 'viewport',
    targetId: 'tour-viewport',
    title: 'Lienzo 3D interactivo',
    viewMode: 'xray',
    sidebarTab: 'cabinet',
    dockTab: 'bass',
    openDock: false,
    whatItIs:
      'El visor 3D a escala real en milímetros. Te permite inspeccionar y montar piezas en cualquiera de las 6 caras (frente, trasera, laterales, tapa o base), ver colisiones en terracota y editar directo con el ratón.',
    howToUse:
      'Arrastra el fondo para rotar, haz clic en una pieza y arrástrala sobre su cara, o pulsa Supr / Backspace para borrarla. Haz clic derecho sobre cualquier pieza o sobre cualquiera de las 6 caras (incluso en Rayos X) para abrir el menú contextual.',
    tip: 'Desde el menú de clic derecho puedes añadir drivers o puertos justo donde señalas, mover una pieza a otra cara, centrarla en (0, 0), duplicarla o eliminarla.',
    glossaryTermId: 'collisions-margin',
  },
  {
    id: 'cabinet-dims',
    targetId: 'tour-cabinet-dims',
    title: 'Pestaña Caja: medidas y arquitectura',
    viewMode: 'xray',
    sidebarTab: 'cabinet',
    dockTab: 'bass',
    openDock: true,
    whatItIs:
      'Controla las dimensiones exteriores (W × H × D), el espesor real del tablero (t), el chaflán frontal, el tipo de recinto (Bass-Reflex o Sellada), el acabado, el margen de borde y el nivel de absorbente interno.',
    howToUse:
      'Ajusta W, H y D según el espacio disponible y mide tu MDF real con calibrador (un "18 mm" suele ser 17.8 mm). En modo Principiante, controles como el chaflán y el margen mínimo están en "Ajustes técnicos avanzados".',
    tip: 'Evita que dos dimensiones interiores sean iguales o múltiplos exactos para reducir ondas estacionarias en medios.',
    glossaryTermId: 'width-height-depth',
  },
  {
    id: 'volume-card',
    targetId: 'tour-volume-card',
    title: 'Contabilidad de litraje real',
    viewMode: 'xray',
    sidebarTab: 'cabinet',
    dockTab: 'bass',
    openDock: true,
    whatItIs:
      'Desglosa exactamente cuánto volumen interior tienes: Bruto interno, menos cada pieza que ocupa espacio (drivers, puerto, refuerzos, DSP, bornera) = Físico neto, y tras aplicar el absorbente = Acústico efectivo.',
    howToUse:
      'Consulta siempre el valor azul "Acústico efectivo": es el litraje que realmente ve el woofer y el que alimenta todas las fórmulas de graves y sintonía del puerto.',
    tip: 'Un error clásico de principiante es olvidar el volumen del propio tubo bass-reflex o de los refuerzos; aquí se descuenta automáticamente.',
    glossaryTermId: 'volume-accounting',
  },
  {
    id: 'components-list',
    targetId: 'tour-components-list',
    title: 'Pestaña Componentes: inventario de piezas',
    viewMode: 'xray',
    sidebarTab: 'components',
    dockTab: 'bass',
    openDock: false,
    whatItIs:
      'Permite elegir la Cara destino (cualquiera de las 6 caras o Automática), añadir o quitar Puerto, Refuerzo ventana, Placa DSP, Bornera, Woofer y Tweeter, y revisar el listado completo de piezas instaladas.',
    howToUse:
      'Elige una cara en "Cara destino" y pulsa cualquiera de los 6 botones superiores (o usa clic derecho directamente sobre el 3D). Puedes borrar cualquier pieza desde el icono de papelera de cada fila o pulsando Supr.',
    tip: 'Si una pieza muestra un punto terracota a la derecha, tiene una colisión o margen insuficiente: haz clic para ubicarla y corregirla rápido.',
    glossaryTermId: 'flush-mount',
  },
  {
    id: 'component-editor',
    targetId: 'tour-component-editor',
    title: 'Editor de pieza y Solver del puerto',
    viewMode: 'xray',
    sidebarTab: 'components',
    dockTab: 'bass',
    openDock: true,
    selectComponentKind: 'port',
    whatItIs:
      'Muestra los parámetros finos de la pieza seleccionada: cara de montaje (las 6 caras disponibles), coordenadas U/V, montaje al ras en drivers o, si seleccionas un puerto, diámetro, corrección de extremos (k) y solver de sintonía Fb.',
    howToUse:
      'Cambia la cara de montaje o escribe coordenadas U/V exactas. En el puerto principal puedes alternar "Longitud → Fb" y "Fb obj. → Long.", revisar la propuesta teórica y pulsar "Aplicar longitud calculada" si encaja.',
    tip: 'También puedes mover piezas entre caras o duplicarlas con clic derecho en el lienzo 3D. Si el aire en el puerto supera 17 m/s, aumenta su Ø interior.',
    glossaryTermId: 'port-solver',
  },
  {
    id: 'drivers-tab',
    targetId: 'tour-drivers-tab',
    title: 'Pestaña Drivers: Thiele/Small y cotas físicas',
    viewMode: 'xray',
    sidebarTab: 'drivers',
    dockTab: 'bass',
    openDock: true,
    whatItIs:
      'Contiene los parámetros electromecánicos (Fs, Vas, Qts, Qes, Qms, Sd, Xmax, Re, Rnom, Sensibilidad) y las dimensiones físicas de corte y montaje de tus transductores.',
    howToUse:
      'Selecciona el Woofer o el Tweeter en el desplegable superior y copia los datos de la hoja técnica de tu parlante real antes de diseñar los rebajes definitivos.',
    tip: 'Sin Sd y Xmax no se puede calcular la excursión en milímetros ni la velocidad del aire del puerto: complétalos siempre que tu fabricante los publique.',
    glossaryTermId: 'fs',
  },
  {
    id: 'acoustics-tab',
    targetId: 'tour-acoustics-tab',
    title: 'Pestaña Acústica: potencia, QL y Crossover DSP',
    viewMode: 'xray',
    sidebarTab: 'acoustics',
    dockTab: 'crossover',
    openDock: true,
    whatItIs:
      'Reúne los ajustes de simulación: potencia/tensión de excitación (W o Vrms), pérdidas de caja QL, velocidad del sonido y el simulador teórico de Crossover DSP (LR2/LR4/BW2, Fc, nivel y polaridad de tweeter, BSC y retardo).',
    howToUse:
      'Ajusta la potencia de referencia (W) y la frecuencia de cruce Fc para observar el efecto en vivo. En modo Principiante, los ajustes expertos (QL, velocidad del sonido, BSC, Offset Z y retardo DSP) están agrupados en el bloque desplegable inferior.',
    tip: 'Al elegir LR2, BaffleLab invierte automáticamente la polaridad del tweeter a (−) para que la suma teórica se mantenga plana en Fc.',
    glossaryTermId: 'crossover-topology',
  },
  {
    id: 'dock-bass',
    targetId: 'tour-dock-bass',
    title: 'Gráfica Graves T/S: SPL, excursión y puerto',
    viewMode: 'xray',
    sidebarTab: 'cabinet',
    dockTab: 'bass',
    openDock: true,
    whatItIs:
      'Muestra la respuesta de graves de 20 a 300 Hz, los indicadores clave (Fb o Fc/Qtc, F3 banda y F3 pico) y, a la derecha, la excursión del cono frente a Xmax o la velocidad de aire del puerto frente a 17 m/s.',
    howToUse:
      'Pasa el cursor por encima de la curva izquierda para leer la frecuencia, el nivel en dB, la excursión en mm y la velocidad en m/s punto por punto. Alterna "Excursión" y "Puerto m/s" a la derecha.',
    tip: 'En bass-reflex verás una "V" (mínimo de excursión) justo en Fb: ahí es donde el tubo hace el trabajo pesado por el woofer.',
    glossaryTermId: 'f3-passband-peak',
  },
  {
    id: 'dock-crossover',
    targetId: 'tour-dock-crossover',
    title: 'Gráfica Crossover (Teórico 20 Hz–20 kHz)',
    viewMode: 'xray',
    sidebarTab: 'acoustics',
    dockTab: 'crossover',
    openDock: true,
    whatItIs:
      'Visualiza la suma teórica del woofer (azul), el tweeter (ámbar), el escalón Baffle Step (punteado gris) y la respuesta combinada (negro), junto con la métrica de planicidad del modelo.',
    howToUse:
      'Usa esta vista como herramienta educativa y de pre-diseño para estimar Fc, atenuación de tweeter, BSC y efecto de la polaridad o el desfase Z.',
    tip: 'Importante: este modelo supone drivers planos ideales. Para un divisor final real siempre mide tus parlantes montados en la caja con micrófono y REW.',
    glossaryTermId: 'hybrid-model',
  },
  {
    id: 'dock-modes-val',
    targetId: 'tour-dock-modes-val',
    title: 'Modos internos y Validación de taller',
    viewMode: 'xray',
    sidebarTab: 'cabinet',
    dockTab: 'modes',
    openDock: true,
    whatItIs:
      'Dos controles de seguridad esenciales: "Modos" calcula las ondas estacionarias internas (n = 1, 2, 3) y avisa coincidencias (< 5 %); "Validación" lista colisiones 3D, márgenes cortos y bloqueos de fabricación.',
    howToUse:
      'Revisa la tabla de Modos buscando alertas amarillas de coincidencia y cambia a la pestaña Validación para hacer clic en cualquier aviso y saltar directo a la pieza afectada.',
    tip: 'BaffleLab bloqueará la exportación de planos si existen errores graves de fabricación (como piezas chocando o volumen neto ≤ 0 L), salvo confirmación manual.',
    glossaryTermId: 'axial-modes',
  },
  {
    id: 'blueprints',
    targetId: 'tour-blueprints',
    title: 'Planos 2D, Lista de cortes y exportación',
    viewMode: 'blueprints',
    sidebarTab: 'cabinet',
    dockTab: 'bass',
    openDock: false,
    whatItIs:
      'Genera automáticamente los planos acotados de las 6 tapas y refuerzos, la lista de cortes en junta a tope con área total en m², y exportación en SVG, DXF (CAD R12 por capas) y PDF imprimible.',
    howToUse:
      'Usa el zoom para inspeccionar cotas de centros y rebajes, revisa la tabla de cortes y descarga SVG, DXF para CNC o pulsa "Imprimir / Guardar PDF".',
    tip: 'Antes de marcar la madera usando un plano impreso, mide con regla física la barra de calibración de 100 mm para confirmar escala real 1:1.',
    glossaryTermId: 'calibration-bar',
  },
];
