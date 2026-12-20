/**
 * Parse status text to normalized status enum
 */
export function parseStatus(
  statusText: string
): 'present' | 'absent_quorum' | 'absent_justified' | 'absent_unjustified' {
  const normalized = statusText.toLowerCase().trim();

  if (normalized.includes('presença') || normalized.includes('(p)')) {
    return 'present';
  }
  if (normalized.includes('quórum')) {
    return 'absent_quorum';
  }
  if (
    normalized.includes('justificada') ||
    normalized.includes('missão') || // «Ausência em Missão Parlamentar (AMP)» is authorised, not a fault
    normalized.includes('substituição')
  ) {
    return 'absent_justified';
  }
  return 'absent_unjustified';
}
