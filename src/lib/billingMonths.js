import { addMonths, format, startOfMonth, subMonths } from 'date-fns'

export function previousBillingMonth(today = new Date()) {
  return format(subMonths(startOfMonth(today), 1), 'yyyy-MM')
}

export function billingMonthOptions(today = new Date(), monthsAhead = 0) {
  const current = startOfMonth(today)
  const end = addMonths(current, monthsAhead)
  const previous = subMonths(current, 1)
  const firstSupported = new Date(2026, 0, 1)
  const first = previous < firstSupported ? previous : firstSupported
  const options = []
  for (let date = first; date <= end; date = addMonths(date, 1)) {
    options.push({ val: format(date, 'yyyy-MM'), label: format(date, 'MMM yyyy') })
  }
  return options
}
