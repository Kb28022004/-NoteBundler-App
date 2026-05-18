export function withAlpha(hex = '', alpha = 'CC') {
  if (!hex || typeof hex !== 'string') return hex;
  const trimmed = hex.trim();
  if (trimmed.startsWith('rgba') || trimmed.startsWith('rgb')) return trimmed;
  const h = trimmed.replace('#', '');
  if (h.length === 8) {
    // already has alpha; replace last two chars with requested alpha
    return `#${h.slice(0, 6)}${alpha}`;
  }
  if (h.length === 6) {
    return `#${h}${alpha}`;
  }
  // fallback: return original string
  return hex;
}
