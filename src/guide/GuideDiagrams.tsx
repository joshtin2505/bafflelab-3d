import React from 'react';

export type DiagramId =
  | 'qtc-curves'
  | 'cutout-vs-recess'
  | 'baffle-step-curve'
  | 'crossover-sum'
  | 'axial-modes'
  | 'port-end-correction'
  | 'butt-joint-fallback'
  | 'enclosure-anatomy-fallback'
  | 'sealed-vs-reflex-fallback'
  | 'baffle-step-diffraction-fallback';

interface GuideDiagramProps {
  id: DiagramId;
  className?: string;
}

const SVG_BASE = 'w-full h-auto block select-none';

export const GuideDiagram: React.FC<GuideDiagramProps> = ({ id, className }) => {
  const cls = className ? `${SVG_BASE} ${className}` : SVG_BASE;

  switch (id) {
    case 'qtc-curves':
      return (
        <svg
          viewBox="0 0 360 150"
          className={cls}
          role="img"
          aria-label="Comparación de curvas Qtc en caja sellada: 0.50 amortiguada, 0.707 plana y 1.15 con pico"
        >
          <rect x="0" y="0" width="360" height="150" rx="6" fill="#FFFFFF" />
          {/* Plot area */}
          <rect x="38" y="16" width="212" height="106" fill="#F3F2EE" stroke="#DCDAD3" strokeWidth="1" />
          {/* Grid lines */}
          {[
            { y: 28, label: '+3' },
            { y: 48, label: '0' },
            { y: 68, label: '-3' },
            { y: 92, label: '-9' },
            { y: 116, label: '-15' },
          ].map((g) => (
            <g key={g.label}>
              <line
                x1="38"
                y1={g.y}
                x2="250"
                y2={g.y}
                stroke={g.label === '0' ? '#A9A69C' : g.label === '-3' ? '#1D5B9B' : '#E2DFD8'}
                strokeWidth={g.label === '0' ? 1 : 0.8}
                strokeDasharray={g.label === '-3' ? '3,3' : undefined}
                opacity={g.label === '-3' ? 0.65 : 1}
              />
              <text
                x="33"
                y={g.y + 3}
                textAnchor="end"
                fontSize="8.5"
                fill="#5C6166"
                fontFamily="IBM Plex Mono, monospace"
              >
                {g.label}
              </text>
            </g>
          ))}
          {/* Vertical frequency lines */}
          {[
            { x: 64, label: '30' },
            { x: 110, label: '50' },
            { x: 158, label: '80' },
            { x: 205, label: '150' },
            { x: 242, label: '300' },
          ].map((f) => (
            <g key={f.label}>
              <line x1={f.x} y1="16" x2={f.x} y2="122" stroke="#E2DFD8" strokeWidth="0.7" />
              <text
                x={f.x}
                y="134"
                textAnchor="middle"
                fontSize="8.5"
                fill="#5C6166"
                fontFamily="IBM Plex Mono, monospace"
              >
                {f.label}
              </text>
            </g>
          ))}
          <text
            x="144"
            y="145"
            textAnchor="middle"
            fontSize="8"
            fill="#5C6166"
            fontFamily="Inter, sans-serif"
          >
            Frecuencia (Hz) · dB relativo
          </text>

          {/* Qtc = 1.15 (over-peaked, box too small) */}
          <path
            d="M 42 120 C 72 110, 96 68, 122 33 C 134 22, 148 31, 166 43 C 188 47, 215 48, 248 48"
            fill="none"
            stroke="#C4511F"
            strokeWidth="2"
          />
          {/* Qtc = 0.707 (Butterworth maximally flat) */}
          <path
            d="M 42 116 C 74 99, 102 69, 134 53 C 156 48, 195 48, 248 48"
            fill="none"
            stroke="#1D5B9B"
            strokeWidth="2.3"
          />
          {/* Qtc = 0.50 (Critically damped, gentle roll-off) */}
          <path
            d="M 42 112 C 74 95, 110 73, 150 58 C 178 51, 210 49, 248 48"
            fill="none"
            stroke="#1E7A50"
            strokeWidth="1.9"
            strokeDasharray="4,2.5"
          />

          {/* Fc callout dot on Qtc 1.15 peak */}
          <circle cx="131" cy="29" r="3" fill="#C4511F" stroke="#FFFFFF" strokeWidth="1" />

          {/* Legend Panel */}
          <g transform="translate(260, 20)">
            <text x="0" y="8" fontSize="9.5" fontWeight="600" fill="#181A1B" fontFamily="Space Grotesk, sans-serif">
              Respuesta Qtc
            </text>

            <line x1="0" y1="26" x2="16" y2="26" stroke="#C4511F" strokeWidth="2.2" />
            <text x="20" y="29" fontSize="8.5" fontWeight="600" fill="#C4511F" fontFamily="IBM Plex Mono, monospace">
              1.15
            </text>
            <text x="0" y="40" fontSize="8" fill="#5C6166" fontFamily="Inter, sans-serif">
              Caja chica: pico +2 dB
            </text>

            <line x1="0" y1="58" x2="16" y2="58" stroke="#1D5B9B" strokeWidth="2.4" />
            <text x="20" y="61" fontSize="8.5" fontWeight="600" fill="#1D5B9B" fontFamily="IBM Plex Mono, monospace">
              0.707
            </text>
            <text x="0" y="72" fontSize="8" fill="#5C6166" fontFamily="Inter, sans-serif">
              Óptima plana (F3=Fc)
            </text>

            <line x1="0" y1="90" x2="16" y2="90" stroke="#1E7A50" strokeWidth="2" strokeDasharray="4,2" />
            <text x="20" y="93" fontSize="8.5" fontWeight="600" fill="#1E7A50" fontFamily="IBM Plex Mono, monospace">
              0.50
            </text>
            <text x="0" y="104" fontSize="8" fill="#5C6166" fontFamily="Inter, sans-serif">
              Caja grande: seca/suave
            </text>
          </g>
        </svg>
      );

    case 'cutout-vs-recess':
      return (
        <svg
          viewBox="0 0 360 150"
          className={cls}
          role="img"
          aria-label="Corte transversal MDF mostrando agujero pasante, rebaje fresado y montaje al ras"
        >
          <rect x="0" y="0" width="360" height="150" rx="6" fill="#FFFFFF" />
          {/* MDF left & right wall sections */}
          {/* Left panel with rabbet step */}
          <path
            d="M 28 48 L 88 48 L 88 64 L 114 64 L 114 106 L 28 106 Z"
            fill="#E5DCCB"
            stroke="#5C6166"
            strokeWidth="1.2"
          />
          {/* Right panel with rabbet step */}
          <path
            d="M 332 48 L 272 48 L 272 64 L 246 64 L 246 106 L 332 106 Z"
            fill="#E5DCCB"
            stroke="#5C6166"
            strokeWidth="1.2"
          />
          {/* Hatching hint */}
          <text x="58" y="82" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#5C6166" fontFamily="Space Grotesk, sans-serif">
            MDF
          </text>
          <text x="302" y="82" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#5C6166" fontFamily="Space Grotesk, sans-serif">
            MDF
          </text>

          {/* Driver flange sitting flush inside recess */}
          <path
            d="M 90 48 L 270 48 L 270 63 L 243 63 L 228 106 L 210 106 L 210 124 L 150 124 L 150 106 L 132 106 L 117 63 L 90 63 Z"
            fill="#1D5B9B"
            fillOpacity="0.14"
            stroke="#1D5B9B"
            strokeWidth="1.5"
          />
          {/* Cone silhouette */}
          <path d="M 118 54 L 160 88 L 200 88 L 242 54" fill="none" stroke="#1D5B9B" strokeWidth="1.2" strokeDasharray="3,2" />
          <text x="180" y="79" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#1D5B9B" fontFamily="Space Grotesk, sans-serif">
            Brida al ras (Flush Mount)
          </text>
          <text x="180" y="118" textAnchor="middle" fontSize="8" fill="#5C6166" fontFamily="Inter, sans-serif">
            Imán / chasis
          </text>

          {/* Flush reference dashed line */}
          <line x1="20" y1="48" x2="340" y2="48" stroke="#1E7A50" strokeWidth="0.9" strokeDasharray="3,2" />
          <text x="180" y="42" textAnchor="middle" fontSize="8" fontWeight="600" fill="#1E7A50" fontFamily="Inter, sans-serif">
            Plano frontal continuo (sin escalón ni difracción)
          </text>

          {/* Dimension: recessDiaMm (top) */}
          <line x1="88" y1="22" x2="272" y2="22" stroke="#C4511F" strokeWidth="1.2" />
          <line x1="88" y1="18" x2="88" y2="46" stroke="#C4511F" strokeWidth="0.8" strokeDasharray="2,2" />
          <line x1="272" y1="18" x2="272" y2="46" stroke="#C4511F" strokeWidth="0.8" strokeDasharray="2,2" />
          <text x="180" y="17" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#C4511F" fontFamily="IBM Plex Mono, monospace">
            Ø rebaje (recessDiaMm)
          </text>

          {/* Dimension: recessDepthMm (right step) */}
          <line x1="280" y1="48" x2="280" y2="64" stroke="#C4511F" strokeWidth="1.3" />
          <line x1="274" y1="64" x2="284" y2="64" stroke="#C4511F" strokeWidth="0.9" />
          <text x="286" y="59" fontSize="7.5" fontWeight="600" fill="#C4511F" fontFamily="IBM Plex Mono, monospace">
            Prof.
          </text>

          {/* Dimension: thickness t (left) */}
          <line x1="18" y1="48" x2="18" y2="106" stroke="#181A1B" strokeWidth="1.1" />
          <line x1="14" y1="48" x2="22" y2="48" stroke="#181A1B" strokeWidth="1" />
          <line x1="14" y1="106" x2="22" y2="106" stroke="#181A1B" strokeWidth="1" />
          <text x="12" y="80" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#181A1B" fontFamily="IBM Plex Mono, monospace">
            t
          </text>

          {/* Dimension: cutoutDiaMm (bottom) */}
          <line x1="114" y1="138" x2="246" y2="138" stroke="#181A1B" strokeWidth="1.2" />
          <line x1="114" y1="108" x2="114" y2="142" stroke="#181A1B" strokeWidth="0.8" strokeDasharray="2,2" />
          <line x1="246" y1="108" x2="246" y2="142" stroke="#181A1B" strokeWidth="0.8" strokeDasharray="2,2" />
          <text x="180" y="135" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#181A1B" fontFamily="IBM Plex Mono, monospace">
            Ø calado pasante (cutoutDiaMm)
          </text>
        </svg>
      );

    case 'baffle-step-curve':
      return (
        <svg
          viewBox="0 0 360 150"
          className={cls}
          role="img"
          aria-label="Escalón acústico Baffle Step de -6 dB a 0 dB y filtro BSC compensador"
        >
          <rect x="0" y="0" width="360" height="150" rx="6" fill="#FFFFFF" />
          <rect x="38" y="16" width="218" height="106" fill="#F3F2EE" stroke="#DCDAD3" strokeWidth="1" />

          {/* dB grid */}
          {[
            { y: 34, label: '0 dB' },
            { y: 66, label: '-3 dB' },
            { y: 98, label: '-6 dB' },
          ].map((g) => (
            <g key={g.label}>
              <line
                x1="38"
                y1={g.y}
                x2="256"
                y2={g.y}
                stroke={g.label === '0 dB' ? '#A9A69C' : '#DFDCD4'}
                strokeWidth="0.9"
                strokeDasharray={g.label === '-3 dB' ? '3,3' : undefined}
              />
              <text x="34" y={g.y + 3} textAnchor="end" fontSize="8" fill="#5C6166" fontFamily="IBM Plex Mono, monospace">
                {g.label}
              </text>
            </g>
          ))}

          {/* Transition frequency marker */}
          <line x1="146" y1="16" x2="146" y2="122" stroke="#B57A10" strokeWidth="1" strokeDasharray="3,2" />
          <text x="149" y="27" fontSize="8" fontWeight="600" fill="#B57A10" fontFamily="IBM Plex Mono, monospace">
            f3 ≈ 115 / W
          </text>

          {/* Regions labels */}
          <text x="86" y="116" textAnchor="middle" fontSize="7.8" fill="#5C6166" fontFamily="Inter, sans-serif">
            Graves: 360° (4π)
          </text>
          <text x="204" y="116" textAnchor="middle" fontSize="7.8" fill="#5C6166" fontFamily="Inter, sans-serif">
            Medios/Agudos: 180° (2π)
          </text>

          {/* Natural Baffle Step (-6 dB rising to 0 dB) */}
          <path
            d="M 42 98 L 96 97 C 126 96, 138 66, 154 50 C 170 36, 194 34, 252 34"
            fill="none"
            stroke="#C4511F"
            strokeWidth="2.1"
          />

          {/* BSC Compensating Shelf (0 dB dropping to -5 dB in upper band) */}
          <path
            d="M 42 36 L 96 37 C 126 39, 142 66, 160 80 C 178 90, 202 92, 252 92"
            fill="none"
            stroke="#1D5B9B"
            strokeWidth="1.9"
            strokeDasharray="4,2.5"
          />

          {/* Combined balanced response */}
          <path
            d="M 42 66 L 252 66"
            fill="none"
            stroke="#1E7A50"
            strokeWidth="2.2"
          />

          {/* Axis label */}
          <text x="147" y="138" textAnchor="middle" fontSize="8" fill="#5C6166" fontFamily="Inter, sans-serif">
            Frecuencia (escala logarítmica)
          </text>

          {/* Legend */}
          <g transform="translate(264, 24)">
            <text x="0" y="6" fontSize="9.5" fontWeight="600" fill="#181A1B" fontFamily="Space Grotesk, sans-serif">
              Baffle Step
            </text>
            <line x1="0" y1="24" x2="15" y2="24" stroke="#C4511F" strokeWidth="2.2" />
            <text x="19" y="27" fontSize="8" fill="#181A1B" fontFamily="Inter, sans-serif">
              Sin BSC
            </text>
            <text x="0" y="38" fontSize="7.5" fill="#5C6166" fontFamily="Inter, sans-serif">
              -6 dB en graves
            </text>

            <line x1="0" y1="56" x2="15" y2="56" stroke="#1D5B9B" strokeWidth="2" strokeDasharray="4,2" />
            <text x="19" y="59" fontSize="8" fill="#181A1B" fontFamily="Inter, sans-serif">
              Filtro BSC
            </text>
            <text x="0" y="70" fontSize="7.5" fill="#5C6166" fontFamily="Inter, sans-serif">
              Atenúa medios
            </text>

            <line x1="0" y1="88" x2="15" y2="88" stroke="#1E7A50" strokeWidth="2.2" />
            <text x="19" y="91" fontSize="8" fontWeight="600" fill="#1E7A50" fontFamily="Inter, sans-serif">
              Suma plana
            </text>
          </g>
        </svg>
      );

    case 'crossover-sum':
      return (
        <svg
          viewBox="0 0 360 150"
          className={cls}
          role="img"
          aria-label="Suma de crossover entre woofer y tweeter en fase frente a cancelación por polaridad invertida"
        >
          <rect x="0" y="0" width="360" height="150" rx="6" fill="#FFFFFF" />
          <rect x="36" y="16" width="214" height="106" fill="#F3F2EE" stroke="#DCDAD3" strokeWidth="1" />

          {/* Reference lines */}
          <line x1="36" y1="36" x2="250" y2="36" stroke="#A9A69C" strokeWidth="0.9" />
          <text x="32" y="39" textAnchor="end" fontSize="8" fill="#5C6166" fontFamily="IBM Plex Mono, monospace">
            0
          </text>
          <line x1="36" y1="60" x2="250" y2="60" stroke="#DFDCD4" strokeWidth="0.8" strokeDasharray="3,3" />
          <text x="32" y="63" textAnchor="end" fontSize="8" fill="#5C6166" fontFamily="IBM Plex Mono, monospace">
            -6
          </text>
          <line x1="36" y1="96" x2="250" y2="96" stroke="#DFDCD4" strokeWidth="0.8" />
          <text x="32" y="99" textAnchor="end" fontSize="8" fill="#5C6166" fontFamily="IBM Plex Mono, monospace">
            -18
          </text>

          {/* Fc marker */}
          <line x1="143" y1="16" x2="143" y2="122" stroke="#5C6166" strokeWidth="0.9" strokeDasharray="2.5,2.5" />
          <text x="143" y="135" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#181A1B" fontFamily="IBM Plex Mono, monospace">
            Fc (cruce)
          </text>

          {/* Woofer LPF */}
          <path
            d="M 40 36 L 104 37 C 122 39, 134 49, 143 60 C 154 74, 166 98, 182 120"
            fill="none"
            stroke="#1D5B9B"
            strokeWidth="1.7"
            strokeDasharray="4,2.5"
          />
          {/* Tweeter HPF */}
          <path
            d="M 104 120 C 120 98, 132 74, 143 60 C 152 49, 164 39, 182 37 L 246 36"
            fill="none"
            stroke="#B57A10"
            strokeWidth="1.7"
            strokeDasharray="4,2.5"
          />

          {/* Inverted polarity cancellation dip */}
          <path
            d="M 40 36 L 102 38 C 120 42, 134 72, 143 116 C 152 72, 166 42, 184 38 L 246 36"
            fill="none"
            stroke="#C4511F"
            strokeWidth="1.8"
            strokeDasharray="2,2"
          />

          {/* Correct phase flat sum */}
          <line x1="40" y1="36" x2="246" y2="36" stroke="#181A1B" strokeWidth="2.4" />
          <circle cx="143" cy="60" r="2.8" fill="#1D5B9B" />

          {/* Legend */}
          <g transform="translate(260, 22)">
            <text x="0" y="6" fontSize="9.5" fontWeight="600" fill="#181A1B" fontFamily="Space Grotesk, sans-serif">
              Cruce 2 vías
            </text>

            <line x1="0" y1="24" x2="15" y2="24" stroke="#181A1B" strokeWidth="2.4" />
            <text x="19" y="27" fontSize="8" fontWeight="600" fill="#181A1B" fontFamily="Inter, sans-serif">
              Suma en fase
            </text>

            <line x1="0" y1="44" x2="15" y2="44" stroke="#1D5B9B" strokeWidth="1.8" strokeDasharray="4,2" />
            <text x="19" y="47" fontSize="8" fill="#1D5B9B" fontFamily="Inter, sans-serif">
              Woofer (LP)
            </text>

            <line x1="0" y1="64" x2="15" y2="64" stroke="#B57A10" strokeWidth="1.8" strokeDasharray="4,2" />
            <text x="19" y="67" fontSize="8" fill="#B57A10" fontFamily="Inter, sans-serif">
              Tweeter (HP)
            </text>

            <line x1="0" y1="86" x2="15" y2="86" stroke="#C4511F" strokeWidth="1.9" strokeDasharray="2,2" />
            <text x="19" y="89" fontSize="8" fontWeight="600" fill="#C4511F" fontFamily="Inter, sans-serif">
              Cancelación
            </text>
            <text x="0" y="101" fontSize="7.5" fill="#5C6166" fontFamily="Inter, sans-serif">
              Polaridad errónea
            </text>
          </g>
        </svg>
      );

    case 'axial-modes':
      return (
        <svg
          viewBox="0 0 360 150"
          className={cls}
          role="img"
          aria-label="Ondas estacionarias axiales n=1, n=2 y n=3 entre dos paredes paralelas"
        >
          <rect x="0" y="0" width="360" height="150" rx="6" fill="#FFFFFF" />
          {/* Left and right interior walls */}
          <rect x="34" y="16" width="10" height="106" fill="#E5DCCB" stroke="#5C6166" strokeWidth="1.1" />
          <rect x="242" y="16" width="10" height="106" fill="#E5DCCB" stroke="#5C6166" strokeWidth="1.1" />
          <rect x="44" y="16" width="198" height="106" fill="#F3F2EE" />

          {/* Length L bracket */}
          <line x1="44" y1="132" x2="242" y2="132" stroke="#181A1B" strokeWidth="1" />
          <line x1="44" y1="127" x2="44" y2="136" stroke="#181A1B" strokeWidth="1" />
          <line x1="242" y1="127" x2="242" y2="136" stroke="#181A1B" strokeWidth="1" />
          <text x="143" y="144" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#181A1B" fontFamily="IBM Plex Mono, monospace">
            Dimensión interior L · fn = n · c / (2 · L)
          </text>

          {/* Mode n = 1 (half wavelength: cos(pi*x)) */}
          <line x1="44" y1="36" x2="242" y2="36" stroke="#DCDAD3" strokeWidth="0.8" />
          <path
            d="M 44 23 C 94 23, 192 49, 242 49"
            fill="none"
            stroke="#1D5B9B"
            strokeWidth="2"
          />
          <path
            d="M 44 49 C 94 49, 192 23, 242 23"
            fill="none"
            stroke="#1D5B9B"
            strokeWidth="1.1"
            strokeDasharray="3,2"
            opacity="0.55"
          />
          <circle cx="143" cy="36" r="2.6" fill="#1E7A50" />

          {/* Mode n = 2 (full wavelength) */}
          <line x1="44" y1="70" x2="242" y2="70" stroke="#DCDAD3" strokeWidth="0.8" />
          <path
            d="M 44 58 C 72 58, 115 82, 143 82 C 171 82, 214 58, 242 58"
            fill="none"
            stroke="#B57A10"
            strokeWidth="2"
          />
          <path
            d="M 44 82 C 72 82, 115 58, 143 58 C 171 58, 214 82, 242 82"
            fill="none"
            stroke="#B57A10"
            strokeWidth="1.1"
            strokeDasharray="3,2"
            opacity="0.55"
          />

          {/* Mode n = 3 (1.5 wavelengths) */}
          <line x1="44" y1="104" x2="242" y2="104" stroke="#DCDAD3" strokeWidth="0.8" />
          <path
            d="M 44 94 C 66 94, 88 114, 110 114 C 132 114, 154 94, 176 94 C 198 94, 220 114, 242 114"
            fill="none"
            stroke="#C4511F"
            strokeWidth="1.9"
          />

          {/* Right labels */}
          <g transform="translate(260, 24)">
            <text x="0" y="12" fontSize="9" fontWeight="600" fill="#1D5B9B" fontFamily="IBM Plex Mono, monospace">
              n = 1 (f1)
            </text>
            <text x="0" y="23" fontSize="7.5" fill="#5C6166" fontFamily="Inter, sans-serif">
              Modo fundamental
            </text>

            <text x="0" y="46" fontSize="9" fontWeight="600" fill="#B57A10" fontFamily="IBM Plex Mono, monospace">
              n = 2 (2·f1)
            </text>
            <text x="0" y="57" fontSize="7.5" fill="#5C6166" fontFamily="Inter, sans-serif">
              2.º armónico
            </text>

            <text x="0" y="80" fontSize="9" fontWeight="600" fill="#C4511F" fontFamily="IBM Plex Mono, monospace">
              n = 3 (3·f1)
            </text>
            <text x="0" y="91" fontSize="7.5" fill="#5C6166" fontFamily="Inter, sans-serif">
              3.º armónico
            </text>
          </g>
        </svg>
      );

    case 'port-end-correction':
      return (
        <svg
          viewBox="0 0 360 150"
          className={cls}
          role="img"
          aria-label="Tubo bass-reflex mostrando longitud física, corrección de extremos k por D y zona de despeje interna"
        >
          <rect x="0" y="0" width="360" height="150" rx="6" fill="#FFFFFF" />

          {/* Cabinet rear wall & opposite wall */}
          <rect x="26" y="18" width="16" height="114" fill="#E5DCCB" stroke="#5C6166" strokeWidth="1.1" />
          <rect x="318" y="18" width="16" height="114" fill="#E5DCCB" stroke="#5C6166" strokeWidth="1.1" />
          <rect x="42" y="18" width="276" height="114" fill="#F3F2EE" fillOpacity="0.65" />

          {/* Outer air end-correction bubble */}
          <ellipse cx="26" cy="75" rx="14" ry="24" fill="#1D5B9B" fillOpacity="0.16" stroke="#1D5B9B" strokeWidth="1" strokeDasharray="2.5,2" />
          {/* Inner air end-correction bubble */}
          <ellipse cx="212" cy="75" rx="14" ry="24" fill="#1D5B9B" fillOpacity="0.16" stroke="#1D5B9B" strokeWidth="1" strokeDasharray="2.5,2" />

          {/* Port tube walls */}
          <rect x="26" y="54" width="186" height="6" fill="#5C6166" />
          <rect x="26" y="90" width="186" height="6" fill="#5C6166" />
          {/* Inner airflow tunnel */}
          <rect x="26" y="60" width="186" height="30" fill="#FFFFFF" />

          {/* Airflow arrows */}
          <line x1="72" y1="75" x2="168" y2="75" stroke="#1D5B9B" strokeWidth="1.5" strokeDasharray="4,3" />
          <polygon points="172,75 164,71 164,79" fill="#1D5B9B" />
          <polygon points="68,75 76,71 76,79" fill="#1D5B9B" />

          {/* Inner diameter D */}
          <line x1="120" y1="60" x2="120" y2="90" stroke="#181A1B" strokeWidth="1" />
          <text x="125" y="78" fontSize="9" fontWeight="600" fill="#181A1B" fontFamily="IBM Plex Mono, monospace">
            D
          </text>

          {/* Physical length L dimension (top) */}
          <line x1="26" y1="34" x2="212" y2="34" stroke="#181A1B" strokeWidth="1.2" />
          <line x1="26" y1="29" x2="26" y2="52" stroke="#181A1B" strokeWidth="0.8" strokeDasharray="2,2" />
          <line x1="212" y1="29" x2="212" y2="52" stroke="#181A1B" strokeWidth="0.8" strokeDasharray="2,2" />
          <text x="119" y="29" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#181A1B" fontFamily="IBM Plex Mono, monospace">
            L física (tubo real)
          </text>

          {/* Effective length L_eff = L + k*D (bottom) */}
          <line x1="14" y1="118" x2="224" y2="118" stroke="#1D5B9B" strokeWidth="1.2" />
          <line x1="14" y1="100" x2="14" y2="122" stroke="#1D5B9B" strokeWidth="0.8" strokeDasharray="2,2" />
          <line x1="224" y1="100" x2="224" y2="122" stroke="#1D5B9B" strokeWidth="0.8" strokeDasharray="2,2" />
          <text x="119" y="143" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#1D5B9B" fontFamily="IBM Plex Mono, monospace">
            L efectiva = L + k · D (aire acoplado)
          </text>

          {/* Clearance zone >= 1*D */}
          <rect x="212" y="48" width="106" height="54" fill="#1E7A50" fillOpacity="0.11" stroke="#1E7A50" strokeWidth="1" strokeDasharray="3,2" />
          <line x1="214" y1="75" x2="316" y2="75" stroke="#1E7A50" strokeWidth="1.2" />
          <text x="265" y="68" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#1E7A50" fontFamily="IBM Plex Mono, monospace">
            Despeje ≥ 1×D
          </text>
          <text x="265" y="88" textAnchor="middle" fontSize="7.5" fill="#1E7A50" fontFamily="Inter, sans-serif">
            Sin obstáculos
          </text>
        </svg>
      );

    case 'butt-joint-fallback':
      return (
        <svg
          viewBox="0 0 360 150"
          className={cls}
          role="img"
          aria-label="Despiece de las 6 piezas de la caja en junta a tope"
        >
          <rect x="0" y="0" width="360" height="150" rx="6" fill="#FFFFFF" />

          {/* Cross-section side view showing front & back capping top/bottom/sides */}
          <g transform="translate(22, 20)">
            <text x="64" y="-4" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#181A1B" fontFamily="Space Grotesk, sans-serif">
              Corte lateral (tapa/base)
            </text>
            {/* Front panel full H */}
            <rect x="8" y="4" width="14" height="102" fill="#1D5B9B" fillOpacity="0.22" stroke="#1D5B9B" strokeWidth="1.3" />
            {/* Back panel full H */}
            <rect x="106" y="4" width="14" height="102" fill="#1D5B9B" fillOpacity="0.22" stroke="#1D5B9B" strokeWidth="1.3" />
            {/* Top panel D-2t */}
            <rect x="22" y="4" width="84" height="14" fill="#B57A10" fillOpacity="0.25" stroke="#B57A10" strokeWidth="1.2" />
            {/* Bottom panel D-2t */}
            <rect x="22" y="92" width="84" height="14" fill="#B57A10" fillOpacity="0.25" stroke="#B57A10" strokeWidth="1.2" />
            {/* Side panel inset H-2t x D-2t */}
            <rect x="22" y="18" width="84" height="74" fill="#EAE8E2" stroke="#5C6166" strokeWidth="1" strokeDasharray="3,2" />

            <text x="64" y="52" textAnchor="middle" fontSize="8" fontWeight="600" fill="#5C6166" fontFamily="Inter, sans-serif">
              Laterales embutidos
            </text>
            <text x="64" y="64" textAnchor="middle" fontSize="7.5" fill="#5C6166" fontFamily="IBM Plex Mono, monospace">
              (H−2t) × (D−2t)
            </text>
            <text x="64" y="13" textAnchor="middle" fontSize="7" fontWeight="600" fill="#7A520B" fontFamily="IBM Plex Mono, monospace">
              Tapa: D−2t
            </text>
            <text x="64" y="102" textAnchor="middle" fontSize="7" fontWeight="600" fill="#7A520B" fontFamily="IBM Plex Mono, monospace">
              Base: D−2t
            </text>
          </g>

          {/* Summary table on right */}
          <g transform="translate(174, 22)">
            <text x="0" y="6" fontSize="9.5" fontWeight="600" fill="#181A1B" fontFamily="Space Grotesk, sans-serif">
              Convención Junta a Tope (6 piezas)
            </text>

            <rect x="0" y="16" width="166" height="28" rx="4" fill="#F3F2EE" stroke="#1D5B9B" strokeOpacity="0.35" />
            <text x="8" y="28" fontSize="8" fontWeight="600" fill="#1D5B9B" fontFamily="Inter, sans-serif">
              1. Frente y Trasera (×2)
            </text>
            <text x="8" y="39" fontSize="8" fill="#181A1B" fontFamily="IBM Plex Mono, monospace">
              W × H  (cubren todos los cantos)
            </text>

            <rect x="0" y="50" width="166" height="28" rx="4" fill="#F3F2EE" stroke="#B57A10" strokeOpacity="0.4" />
            <text x="8" y="62" fontSize="8" fontWeight="600" fill="#7A520B" fontFamily="Inter, sans-serif">
              2. Tapa y Base (×2)
            </text>
            <text x="8" y="73" fontSize="8" fill="#181A1B" fontFamily="IBM Plex Mono, monospace">
              W × (D − 2t)
            </text>

            <rect x="0" y="84" width="166" height="28" rx="4" fill="#F3F2EE" stroke="#DCDAD3" />
            <text x="8" y="96" fontSize="8" fontWeight="600" fill="#5C6166" fontFamily="Inter, sans-serif">
              3. Laterales izq. y der. (×2)
            </text>
            <text x="8" y="107" fontSize="8" fill="#181A1B" fontFamily="IBM Plex Mono, monospace">
              (H − 2t) × (D − 2t)
            </text>
          </g>
        </svg>
      );

    case 'enclosure-anatomy-fallback':
      return (
        <svg
          viewBox="0 0 360 150"
          className={cls}
          role="img"
          aria-label="Anatomía interna en corte de un monitor 2 vías bass-reflex"
        >
          <rect x="0" y="0" width="360" height="150" rx="6" fill="#FFFFFF" />
          {/* Cabinet cutaway */}
          <rect x="44" y="14" width="136" height="122" rx="3" fill="#E5DCCB" stroke="#5C6166" strokeWidth="1.2" />
          <rect x="54" y="24" width="116" height="102" fill="#F3F2EE" stroke="#A9A69C" strokeWidth="0.9" />
          {/* Damping lining */}
          <rect x="55" y="25" width="114" height="10" fill="#DCDAD3" opacity="0.7" />
          <rect x="160" y="25" width="9" height="100" fill="#DCDAD3" opacity="0.7" />
          {/* Tweeter */}
          <rect x="42" y="34" width="18" height="22" rx="2" fill="#1D5B9B" fillOpacity="0.25" stroke="#1D5B9B" strokeWidth="1.2" />
          {/* Woofer */}
          <path d="M 42 66 L 56 66 L 78 76 L 78 96 L 56 106 L 42 106 Z" fill="#1D5B9B" fillOpacity="0.22" stroke="#1D5B9B" strokeWidth="1.3" />
          <rect x="78" y="76" width="14" height="20" rx="1" fill="#5C6166" />
          {/* Internal window brace */}
          <rect x="54" y="60" width="116" height="5" fill="#B57A10" fillOpacity="0.55" stroke="#B57A10" strokeWidth="0.8" />
          {/* Rear Port */}
          <rect x="122" y="36" width="58" height="14" fill="#FFFFFF" stroke="#181A1B" strokeWidth="1.3" />
          {/* Terminal & DSP */}
          <rect x="168" y="96" width="14" height="18" rx="1" fill="#C4511F" fillOpacity="0.3" stroke="#C4511F" strokeWidth="1.1" />
          <rect x="96" y="114" width="46" height="10" rx="1" fill="#1E7A50" fillOpacity="0.28" stroke="#1E7A50" strokeWidth="1.1" />

          {/* Numbered callout pins */}
          {[
            { n: '1', cx: 34, cy: 45 },
            { n: '2', cx: 34, cy: 86 },
            { n: '3', cx: 146, cy: 43 },
            { n: '4', cx: 108, cy: 62 },
            { n: '5', cx: 118, cy: 118 },
            { n: '6', cx: 186, cy: 105 },
          ].map((p) => (
            <g key={p.n}>
              <circle cx={p.cx} cy={p.cy} r="7" fill="#1D5B9B" />
              <text x={p.cx} y={p.cy + 3} textAnchor="middle" fontSize="8" fontWeight="700" fill="#FFFFFF" fontFamily="IBM Plex Mono, monospace">
                {p.n}
              </text>
            </g>
          ))}

          {/* Legend */}
          <g transform="translate(204, 22)" fontSize="8.2" fill="#181A1B" fontFamily="Inter, sans-serif">
            <text x="0" y="6" fontSize="9.5" fontWeight="600" fontFamily="Space Grotesk, sans-serif">
              Corte de monitor 2 vías
            </text>
            <text x="0" y="25">1. Tweeter (agudos, al ras)</text>
            <text x="0" y="42">2. Woofer (graves + imán)</text>
            <text x="0" y="59">3. Puerto bass-reflex (Fb)</text>
            <text x="0" y="76">4. Refuerzo interno (brace)</text>
            <text x="0" y="93">5. Placa DSP / filtro activo</text>
            <text x="0" y="110">6. Bornera trasera hermética</text>
          </g>
        </svg>
      );

    case 'sealed-vs-reflex-fallback':
      return (
        <svg
          viewBox="0 0 360 150"
          className={cls}
          role="img"
          aria-label="Comparación visual entre caja sellada y caja bass-reflex"
        >
          <rect x="0" y="0" width="360" height="150" rx="6" fill="#FFFFFF" />
          {/* Left: Sealed */}
          <g transform="translate(18, 16)">
            <text x="48" y="8" textAnchor="middle" fontSize="9" fontWeight="600" fill="#1E7A50" fontFamily="Space Grotesk, sans-serif">
              Caja Sellada
            </text>
            <rect x="14" y="16" width="68" height="84" rx="3" fill="#E5DCCB" stroke="#1E7A50" strokeWidth="1.2" />
            <rect x="22" y="24" width="52" height="68" fill="#EEF6F2" stroke="#1E7A50" strokeOpacity="0.4" />
            <rect x="12" y="44" width="14" height="28" fill="#1D5B9B" fillOpacity="0.25" stroke="#1D5B9B" strokeWidth="1.1" />
            <text x="48" y="61" textAnchor="middle" fontSize="7.5" fill="#1E7A50" fontFamily="Inter, sans-serif">
              Aire actúa
            </text>
            <text x="48" y="71" textAnchor="middle" fontSize="7.5" fill="#1E7A50" fontFamily="Inter, sans-serif">
              como resorte
            </text>
            <text x="48" y="115" textAnchor="middle" fontSize="7.5" fill="#5C6166" fontFamily="IBM Plex Mono, monospace">
              −12 dB/oct · Qtc
            </text>
          </g>

          {/* Center: Reflex */}
          <g transform="translate(122, 16)">
            <text x="48" y="8" textAnchor="middle" fontSize="9" fontWeight="600" fill="#1D5B9B" fontFamily="Space Grotesk, sans-serif">
              Bass-Reflex
            </text>
            <rect x="14" y="16" width="68" height="84" rx="3" fill="#E5DCCB" stroke="#1D5B9B" strokeWidth="1.2" />
            <rect x="22" y="24" width="52" height="68" fill="#F3F2EE" stroke="#1D5B9B" strokeOpacity="0.4" />
            <rect x="12" y="44" width="14" height="28" fill="#1D5B9B" fillOpacity="0.25" stroke="#1D5B9B" strokeWidth="1.1" />
            {/* Port tube */}
            <rect x="46" y="74" width="38" height="10" fill="#FFFFFF" stroke="#C4511F" strokeWidth="1.2" />
            <text x="48" y="54" textAnchor="middle" fontSize="7.5" fill="#1D5B9B" fontFamily="Inter, sans-serif">
              Resonador
            </text>
            <text x="48" y="64" textAnchor="middle" fontSize="7.5" fill="#1D5B9B" fontFamily="Inter, sans-serif">
              Helmholtz
            </text>
            <text x="48" y="115" textAnchor="middle" fontSize="7.5" fill="#5C6166" fontFamily="IBM Plex Mono, monospace">
              −24 dB/oct · Fb
            </text>
          </g>

          {/* Right: Mini response comparison */}
          <g transform="translate(228, 22)">
            <text x="56" y="4" textAnchor="middle" fontSize="8.5" fontWeight="600" fill="#181A1B" fontFamily="Space Grotesk, sans-serif">
              Curva de graves
            </text>
            <rect x="4" y="12" width="108" height="78" fill="#F3F2EE" stroke="#DCDAD3" />
            <line x1="4" y1="32" x2="112" y2="32" stroke="#A9A69C" strokeWidth="0.8" />
            {/* Reflex extends lower then drops steeper */}
            <path d="M 10 86 C 24 72, 34 38, 52 32 L 108 32" fill="none" stroke="#1D5B9B" strokeWidth="2" />
            {/* Sealed rolls off earlier and gentler */}
            <path d="M 10 74 C 30 60, 52 42, 76 34 L 108 32" fill="none" stroke="#1E7A50" strokeWidth="1.8" strokeDasharray="3.5,2" />
            <text x="58" y="104" textAnchor="middle" fontSize="7.5" fill="#1D5B9B" fontFamily="Inter, sans-serif">
              Azul: Reflex (+extensión)
            </text>
            <text x="58" y="115" textAnchor="middle" fontSize="7.5" fill="#1E7A50" fontFamily="Inter, sans-serif">
              Verde: Sellada (caída suave)
            </text>
          </g>
        </svg>
      );

    case 'baffle-step-diffraction-fallback':
      return (
        <svg
          viewBox="0 0 360 150"
          className={cls}
          role="img"
          aria-label="Radiación de graves a 360 grados frente a medios-agudos a 180 grados y difracción en bordes"
        >
          <rect x="0" y="0" width="360" height="150" rx="6" fill="#FFFFFF" />
          {/* Left: Low freq 360 deg wrapping */}
          <g transform="translate(18, 16)">
            <text x="68" y="8" textAnchor="middle" fontSize="8.8" fontWeight="600" fill="#1D5B9B" fontFamily="Space Grotesk, sans-serif">
              Graves: radiación 360° (−6 dB)
            </text>
            <circle cx="68" cy="72" r="46" fill="#1D5B9B" fillOpacity="0.08" stroke="#1D5B9B" strokeWidth="1.1" strokeDasharray="3,2" />
            <circle cx="68" cy="72" r="30" fill="none" stroke="#1D5B9B" strokeWidth="1.1" strokeDasharray="3,2" />
            <rect x="52" y="54" width="32" height="36" rx="2" fill="#E5DCCB" stroke="#5C6166" strokeWidth="1.2" />
            <text x="68" y="75" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#181A1B" fontFamily="IBM Plex Mono, monospace">
              Caja
            </text>
            <text x="68" y="128" textAnchor="middle" fontSize="7.5" fill="#5C6166" fontFamily="Inter, sans-serif">
              Ondas largas rodean el frente
            </text>
          </g>

          {/* Right: High freq 180 deg + chamfer edge diffraction */}
          <g transform="translate(186, 16)">
            <text x="74" y="8" textAnchor="middle" fontSize="8.8" fontWeight="600" fill="#C4511F" fontFamily="Space Grotesk, sans-serif">
              Medios/Agudos: 180° (0 dB)
            </text>
            {/* Forward half-space radiation */}
            <path d="M 32 72 A 44 44 0 0 1 116 72" fill="#C4511F" fillOpacity="0.1" stroke="#C4511F" strokeWidth="1.3" />
            <path d="M 46 72 A 30 30 0 0 1 102 72" fill="none" stroke="#C4511F" strokeWidth="1.1" />
            {/* Cabinet top-down with chamfered front corners */}
            <polygon points="56,72 60,68 88,68 92,72 92,102 56,102" fill="#E5DCCB" stroke="#5C6166" strokeWidth="1.2" />
            {/* Edge diffraction ripples */}
            <circle cx="57" cy="70" r="6" fill="none" stroke="#1E7A50" strokeWidth="1" strokeDasharray="2,1.5" />
            <circle cx="91" cy="70" r="6" fill="none" stroke="#1E7A50" strokeWidth="1" strokeDasharray="2,1.5" />
            <text x="74" y="89" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#181A1B" fontFamily="IBM Plex Mono, monospace">
              Chaflán
            </text>
            <text x="74" y="128" textAnchor="middle" fontSize="7.5" fill="#5C6166" fontFamily="Inter, sans-serif">
              El chaflán suaviza rebotes en bordes
            </text>
          </g>
        </svg>
      );
  }
};
