export function formatINR(value: number | undefined | null, showDecimals = false): string {
  const num = Number(value || 0);
  if (Number.isNaN(num)) return '₹0';
  return (
    '₹' +
    num.toLocaleString('en-IN', {
      minimumFractionDigits: showDecimals ? 2 : 0,
      maximumFractionDigits: showDecimals ? 2 : 0
    })
  );
}

export function formatDate(dateStr?: string | Date): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
