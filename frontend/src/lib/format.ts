// "2027-01-10" -> "10 Jan"
export function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export const statusLabel: Record<string, string> = {
  confirmed: 'Confirmed',
  checked_in: 'Checked in',
  completed: 'Completed',
  pending: 'Pending',
  cancelled: 'Cancelled',
}

export const statusStyle: Record<string, string> = {
  confirmed: 'bg-brand-50 text-brand-700',
  checked_in: 'bg-gold/15 text-[#7a5a28]',
  completed: 'bg-stone-100 text-stone-700',
  pending: 'bg-amber-50 text-amber-700',
  cancelled: 'bg-red-50 text-red-700',
}

export const paymentLabel: Record<string, string> = {
  unpaid: 'Payment due',
  paid: 'Paid',
  refunded: 'Refunded',
}
