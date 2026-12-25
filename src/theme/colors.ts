export const colors = {
  background: '#0E1014',
  surface: '#171A21',
  surfaceRaised: '#20242D',
  border: '#2A2F3A',
  text: '#E8EAED',
  textMuted: '#9AA0AB',
  accent: '#EF4444',
  accentFill: '#DC2626',
  accentFillHovered: '#B91C1C',
  onAccent: '#FFFFFF',
  caught: '#22C55E',
  partial: '#F59E0B',
  shiny: '#FACC15',
  alpha: '#E5484D',
  gigantamax: '#E11D74',
  male: '#60A5FA',
  female: '#F472B6',
  sandbox: '#8B5CF6',
  sandboxTint: 'rgba(139, 92, 246, 0.22)',
  accentTint: 'rgba(239, 68, 68, 0.18)',
} as const;

export type ColorToken = keyof typeof colors;
