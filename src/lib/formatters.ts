const COLOMBO_TZ = 'Asia/Colombo';

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatLKR(amount: number): string {
  const safe = Number.isFinite(amount) ? roundCurrency(amount) : 0;
  const absFormatted = Math.abs(safe).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return safe < -0.005 ? `-Rs. ${absFormatted}` : `Rs. ${absFormatted}`;
}

export function formatDateSL(dateInput: string | Date): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: COLOMBO_TZ,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTimeSL(dateInput: string | Date): string {
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: COLOMBO_TZ,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function getColomboTodayISO(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: COLOMBO_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

export function generateInvoiceNo(existingInvoiceNos: string[]): string {
  const dateCompact = getColomboTodayISO().replace(/-/g, '');
  const prefix = `INV-${dateCompact}-`;
  let maxSeq = 0;
  for (const inv of existingInvoiceNos) {
    if (inv.startsWith(prefix)) {
      const parsed = Number.parseInt(inv.slice(prefix.length), 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) maxSeq = parsed;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}

export function generateRepairJobNo(existingJobNos: string[]): string {
  const year = getColomboTodayISO().slice(0, 4);
  const prefix = `JOB-${year}-`;
  let maxSeq = 0;
  for (const job of existingJobNos) {
    if (job.startsWith(prefix)) {
      const parsed = Number.parseInt(job.slice(prefix.length), 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) maxSeq = parsed;
    }
  }
  return `${prefix}${String(maxSeq + 1).padStart(4, '0')}`;
}
