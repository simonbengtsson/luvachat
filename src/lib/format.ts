export function formatTime(date: string) {
  return new Date(date).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  })
}

// Time for today, otherwise the date
export function formatShortDate(date: string) {
  const value = new Date(date)
  if (value.toDateString() === new Date().toDateString()) {
    return formatTime(date)
  }
  return value.toLocaleDateString([], { month: "short", day: "numeric" })
}
