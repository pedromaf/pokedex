export const typeColors: Record<string, string> = {
  normal: '#9FA19F',
  fighting: '#FF8000',
  flying: '#81B9EF',
  poison: '#9141CB',
  ground: '#915121',
  rock: '#AFA981',
  bug: '#91A119',
  ghost: '#704170',
  steel: '#60A1B8',
  fire: '#E62829',
  water: '#2980EF',
  grass: '#3FA129',
  electric: '#FAC000',
  psychic: '#EF4179',
  ice: '#3DCEF3',
  dragon: '#5060E1',
  dark: '#624D4E',
  fairy: '#EF70EF',
  stellar: '#40B5A5',
};

export function typeColor(slug: string | undefined): string {
  return (slug && typeColors[slug]) || '#5A6270';
}

const DARK_BRIGHTNESS = 0.5;

function channels(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function typeGlow(slug: string | undefined, alpha: number): string {
  const [red, green, blue] = channels(typeColor(slug));
  const brightness = Math.max(red, green, blue) / 255;
  const lift = brightness < DARK_BRIGHTNESS ? 0.45 : 0.15;
  const [r, g, b] = [red, green, blue].map((channel) => Math.round(channel + (255 - channel) * lift));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function luminance(hex: string): number {
  const weights = [0.2126, 0.7152, 0.0722];
  return channels(hex).reduce((sum, channel, index) => {
    const value = channel / 255;
    const linear = value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    return sum + linear * weights[index];
  }, 0);
}

export function contrastRatio(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

const TINT_BASE = '#161820';
const TINT_FILL = 0.2;
const TINT_BORDER = 0.55;
const TINT_CONTRAST = 7;

function toHex(rgb: number[]): string {
  return `#${rgb
    .map((channel) => Math.round(channel).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

function mix(from: number[], to: number[], amount: number): number[] {
  return from.map((channel, index) => channel + (to[index] - channel) * amount);
}

export function typeTint(slug: string | undefined): { background: string; border: string; text: string } {
  const color = channels(typeColor(slug));
  const [red, green, blue] = color;
  const fill = toHex(mix(channels(TINT_BASE), color, TINT_FILL));
  let lift = 0.3;
  let text = toHex(mix(color, [255, 255, 255], lift));
  while (contrastRatio(text, fill) < TINT_CONTRAST && lift < 1) {
    lift += 0.05;
    text = toHex(mix(color, [255, 255, 255], lift));
  }
  return {
    background: `rgba(${red}, ${green}, ${blue}, ${TINT_FILL})`,
    border: `rgba(${red}, ${green}, ${blue}, ${TINT_BORDER})`,
    text,
  };
}
