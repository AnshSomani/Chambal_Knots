/**
 * Formats integer paise into Indian Rupee display strings.
 * All prices across API/state stay in integer paise; formatting happens strictly here.
 */
const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrPreciseFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatINR(paise) {
  const numeric = Number(paise ?? 0);
  if (!Number.isFinite(numeric)) return '₹0';
  if (numeric % 100 === 0) {
    return inrWholeFormatter.format(numeric / 100);
  }
  return inrPreciseFormatter.format(numeric / 100);
}
