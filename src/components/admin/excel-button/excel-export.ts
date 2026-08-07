function escapeCsvCell(cell: string): string {
  const safeCell = /^[=+\-@]/.test(cell) ? `'${cell}` : cell
  return `"${safeCell.replaceAll('"', '""')}"`
}

export function buildCsv(rows: string[][]): string {
  const body = rows
    .map((row) => row.map(escapeCsvCell).join(";"))
    .join("\r\n")

  return `\uFEFF${body}`
}
