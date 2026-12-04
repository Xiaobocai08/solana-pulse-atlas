export const total = (rows, field) => rows.reduce((sum, row) => sum + (row[field] ?? 0), 0);
export const ratio = (part, whole) => Number.isFinite(part) && whole > 0 ? part / whole : null;
export const percent = (part, whole) => {
  const value = ratio(part, whole);
  return value === null ? null : 100 * value;
};
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
export const money = value => Number.isFinite(value) ? (value < 0 ? '−$' : '$') + compact.format(Math.abs(value)) : '—';
export const fixed = (value, digits = 1) => Number.isFinite(value) ? value.toFixed(digits) : '—';
export const pct = value => Number.isFinite(value) ? fixed(value) + '%' : '—';
export const signed = (value, unit = '%') => Number.isFinite(value) ? (value > 0 ? '+' : '') + fixed(value, unit === ' pp' ? 2 : 1) + unit : '—';
export const duration = days => !Number.isFinite(days) ? 'Unreached' : days < 1 / 24 ? fixed(days * 1440, 1) + ' min' : days < 1 ? fixed(days * 24, 1) + ' h' : fixed(days, 1) + ' d';
export const utc = iso => iso.replace('T', ' ').replace(/\.\d{3}Z$/, ' UTC');
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}
