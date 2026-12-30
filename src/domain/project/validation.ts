import { SpeakerProject, ValidationIssue } from './types.ts';

export function validateProject(project: SpeakerProject): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { widthMm, heightMm, depthMm, thicknessMm } = project.cabinet;

  if (thicknessMm <= 0) {
    issues.push({
      id: 'cab-thickness',
      severity: 'error',
      code: 'invalid-thickness',
      message: 'El espesor del tablero debe ser mayor que 0 mm.',
    });
  }

  if (widthMm <= 2 * thicknessMm) {
    issues.push({
      id: 'cab-width',
      severity: 'error',
      code: 'invalid-width',
      message: `El ancho (${widthMm} mm) debe ser mayor que 2× espesor (${2 * thicknessMm} mm).`,
    });
  }

  if (heightMm <= 2 * thicknessMm) {
    issues.push({
      id: 'cab-height',
      severity: 'error',
      code: 'invalid-height',
      message: `El alto (${heightMm} mm) debe ser mayor que 2× espesor (${2 * thicknessMm} mm).`,
    });
  }

  if (depthMm <= 2 * thicknessMm) {
    issues.push({
      id: 'cab-depth',
      severity: 'error',
      code: 'invalid-depth',
      message: `La profundidad (${depthMm} mm) debe ser mayor que 2× espesor (${2 * thicknessMm} mm).`,
    });
  }

  const woofers = project.components.filter((c) => c.kind === 'woofer');
  const wooferComp = woofers[0];
  if (woofers.length > 1) {
    issues.push({
      id: 'multi-woofer-unsupported',
      severity: 'error',
      code: 'multi-woofer-unsupported',
      message: `V1 modela únicamente 1 woofer principal (hay ${woofers.length}). Múltiples woofers requieren topología eléctrica serie/paralelo y volumen compartido; elimina los adicionales para simular graves.`,
      componentIds: woofers.map((w) => w.id),
    });
  }
  if (!wooferComp || wooferComp.kind !== 'woofer') {
    issues.push({
      id: 'missing-woofer',
      severity: 'warning',
      code: 'no-woofer',
      message: 'No hay woofer asignado; la simulación de bajas frecuencias no está disponible.',
    });
  } else {
    const woofer = project.drivers.find((d) => d.id === wooferComp.driverId);
    if (!woofer) {
      issues.push({
        id: 'woofer-driver-missing',
        severity: 'error',
        code: 'driver-not-found',
        message: 'El driver asignado al woofer no existe en la biblioteca.',
        componentIds: [wooferComp.id],
      });
    } else {
      if (woofer.fsHz <= 0 || woofer.qts <= 0 || woofer.vasL <= 0) {
        issues.push({
          id: 'woofer-ts-invalid',
          severity: 'error',
          code: 'invalid-ts',
          message: `Parámetros T/S inválidos en ${woofer.name} (Fs, Qts y Vas deben ser > 0).`,
          componentIds: [wooferComp.id],
        });
      }
      if (woofer.sdCm2 === null || woofer.xmaxMm === null || woofer.reOhm === null) {
        issues.push({
          id: 'woofer-incomplete-elec',
          severity: 'info',
          code: 'incomplete-ts',
          message: `Faltan Sd, Xmax o Re en ${woofer.name}; excursión y velocidad de puerto se marcan como no calculables.`,
          componentIds: [wooferComp.id],
        });
      }
    }
  }

  if (project.cabinet.enclosureType === 'reflex') {
    const ports = project.components.filter((c) => c.kind === 'port');
    if (ports.length === 0) {
      issues.push({
        id: 'reflex-no-port',
        severity: 'warning',
        code: 'no-port',
        message: 'La caja está en modo bass-reflex pero no tiene ningún puerto añadido.',
      });
    } else if (ports.length > 1) {
      issues.push({
        id: 'reflex-multi-port',
        severity: 'warning',
        code: 'multi-port',
        message: 'En V1 la simulación Helmholtz calcula únicamente el primer puerto circular.',
        componentIds: ports.map((p) => p.id),
      });
    }
  }

  return issues;
}
