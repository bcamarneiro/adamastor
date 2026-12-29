/** «20 de dezembro de 2026, 14:32», in Lisbon. */
export function formatMoment(value: string): string {
  const parts = { timeZone: 'Europe/Lisbon' } as const;
  const date = new Date(value);
  const day = date.toLocaleDateString('pt-PT', { ...parts, dateStyle: 'long' });
  const time = date.toLocaleTimeString('pt-PT', { ...parts, timeStyle: 'short' });
  return `${day}, ${time}`;
}
