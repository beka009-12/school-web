"use client"
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
} from "@tanstack/react-table"
import { useTranslations } from "next-intl"
import { format, parseISO, getDay } from "date-fns"
import scss from "./WeekTable.module.scss"

const FULL_DAY_MINUTES = 8 * 60

function isWeekendDay(dayKey: string): boolean {
  const d = getDay(parseISO(dayKey))
  return d === 0 || d === 6
}

/** Бейдж со статусом дня: зелёный (полный), жёлтый (ушёл рано), красный (не пришёл) */
function DayCell({ minutes, weekend }: { minutes: number | null | undefined; weekend: boolean }) {
  if (minutes == null) {
    // Не пришёл. В выходной — нейтрально, в будний — красный
    if (weekend) return <span className={scss.badgeMuted}>—</span>
    return <span className={`${scss.badge} ${scss.badgeAbsent}`}>Нет</span>
  }
  const cls = minutes < FULL_DAY_MINUTES ? scss.badgeShort : scss.badgeFull
  return <span className={`${scss.badge} ${cls}`}>{fmtMinutes(minutes)}</span>
}

interface WeekRow {
  id?: string
  name?: string
  days?: Record<string, number | null>
  totalMinutes?: number
}

interface WeekTableData {
  weekStart?: string
  weekEnd?: string
  days?: string[]
  rows?: WeekRow[]
}

interface WeekTableProps {
  data: WeekTableData
}

function fmtMinutes(minutes: number | null | undefined): string {
  if (minutes == null) return "—"
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m > 0 ? `${h}ч ${m}м` : `${h}ч`
}

export function WeekTable({ data }: WeekTableProps) {
  const t = useTranslations("admin")
  const days = data.days ?? []
  const rows = data.rows ?? []

  const columns: ColumnDef<WeekRow>[] = [
    {
      id: "name",
      header: t("teacher"),
      cell: ({ row }) => row.original.name ?? "—",
    },
    ...days.map((day) => ({
      id: day,
      header: () => (
        <span>
          <span className={scss.dayLabel}>
            {format(parseISO(day), "EEE")}
          </span>
          <span className={scss.dayDate}>
            {format(parseISO(day), "d")}
          </span>
        </span>
      ),
      cell: ({ row }: { row: { original: WeekRow } }) => (
        <DayCell minutes={row.original.days?.[day]} weekend={isWeekendDay(day)} />
      ),
    })),
    {
      id: "total",
      header: t("total"),
      cell: ({ row }) => (
        <span className={scss.badge}>{fmtMinutes(row.original.totalMinutes)}</span>
      ),
    },
  ]

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  })

  return (
    <div>
      <div className={scss.wrapper}>
        <table className={scss.table}>
          <thead>
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => (
                  <th key={h.id} className={scss.th}>
                    {flexRender(h.column.columnDef.header, h.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className={scss.tr}>
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className={scss.td}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={scss.legend}>
        <span className={scss.legendItem}>
          <span className={`${scss.legendDot} ${scss.legendFull}`} />
          Полный день (8ч+)
        </span>
        <span className={scss.legendItem}>
          <span className={`${scss.legendDot} ${scss.legendShort}`} />
          Ушёл раньше
        </span>
        <span className={scss.legendItem}>
          <span className={`${scss.legendDot} ${scss.legendAbsent}`} />
          Не пришёл
        </span>
      </div>
    </div>
  )
}
