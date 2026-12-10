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

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}
