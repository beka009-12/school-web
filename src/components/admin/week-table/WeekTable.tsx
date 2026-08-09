"use client"
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  type ColumnDef,
} from "@tanstack/react-table"
import { useTranslations } from "next-intl"
import Link from "next/link"
import { format, parseISO } from "date-fns"
import { ru } from "date-fns/locale"
import scss from "./WeekTable.module.scss"

const MIN_WORK_MINUTES = 360 // порог полного дня, как на сервере

/** Палитра аватаров из прототипа: [фон, текст], циклично по строкам */
export const AVATAR_PALETTE: [string, string][] = [
  ["#16180F", "#0DBE63"],
  ["#DCF5E7", "#0A6E3C"],
  ["#FBF3E2", "#8A5A12"],
  ["#EDEBE4", "#16180F"],
]

export function fmtH(minutes: number): string {
  return (Math.round((minutes / 60) * 10) / 10).toFixed(1).replace(".", ",")
}

export function initialsOf(name: string): string {
  return name.split(" ").map((p) => p[0] ?? "").join("").slice(0, 2).toUpperCase()
}

function DayCell({ minutes, open, far, noGeo, label, farTitle, noGeoTitle }: {
  minutes: number | null | undefined
  open: boolean
  far: boolean
  noGeo: boolean
  label: string
  farTitle: string
  noGeoTitle: string
}) {
  const chip = open
    ? <span className={`${scss.chip} ${scss.chipOpen}`}>{label}</span>
    : minutes == null
      ? <span className={scss.chipNone}>—</span>
      : minutes < MIN_WORK_MINUTES
        ? <span className={`${scss.chip} ${scss.chipShort}`}>{fmtH(minutes)}</span>
        : <span className={scss.chipFull}>{fmtH(minutes)}</span>

  if (!far && !noGeo) return chip
  return (
    <span className={scss.cellWrap}>
      {chip}
      {far && <span className={scss.geoFar} title={farTitle}>📍</span>}
      {noGeo && !far && <span className={scss.geoNone} title={noGeoTitle}>◌</span>}
    </span>
  )
}

interface WeekRow {
  id?: string
  name?: string
  days?: Record<string, number | null>
  openDays?: string[]
  farDays?: string[]
  noGeoDays?: string[]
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

export function WeekTable({ data }: WeekTableProps) {
  const t = useTranslations("admin")
  const days = data.days ?? []
  const rows = data.rows ?? []
  const todayKey = format(new Date(), "yyyy-MM-dd")

  const columns: ColumnDef<WeekRow>[] = [
    {
      id: "name",
      header: t("teacher"),
      cell: ({ row }) => {
        const name = row.original.name ?? "—"
        const [bg, fg] = AVATAR_PALETTE[row.index % AVATAR_PALETTE.length]
        const content = (
          <>
            <span className={scss.rowAvatar} style={{ background: bg, color: fg }}>
              {initialsOf(name)}
            </span>
            <span className={scss.rowName}>{name}</span>
            <svg className={scss.rowArrow} viewBox="0 0 20 20" aria-hidden="true">
              <path d="M4 10h11m-4-4 4 4-4 4" />
            </svg>
          </>
        )

        return (
          row.original.id ? (
            <Link
              href={`/admin/teachers/${row.original.id}`}
              className={scss.nameCell}
              aria-label={t("openTeacher", { name })}
            >
              {content}
            </Link>
          ) : <span className={scss.nameCell}>{content}</span>
        )
      },
    },
    ...days.map((day) => ({
      id: day,
      header: () => (
        <span className={day === todayKey ? scss.dayHeadToday : scss.dayHead}>
          {format(parseISO(day), "EEEEEE d", { locale: ru })}
        </span>
      ),
      cell: ({ row }: { row: { original: WeekRow } }) => (
        <DayCell
          minutes={row.original.days?.[day]}
          open={row.original.openDays?.includes(day) ?? false}
          far={row.original.farDays?.includes(day) ?? false}
          noGeo={row.original.noGeoDays?.includes(day) ?? false}
          label={t("inSchool")}
          farTitle={t("geoFar")}
          noGeoTitle={t("geoNone")}
        />
      ),
    })),
    {
      id: "total",
      header: t("total"),
      cell: ({ row }) => (
        <span className={scss.total}>{fmtH(row.original.totalMinutes ?? 0)}</span>
      ),
    },
  ]

  // TanStack Table returns non-memoizable functions; React Compiler intentionally skips this hook.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  })

  return (
    <div className={scss.wrapper}>
      <table className={scss.table}>
        <thead>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((h, i) => (
                <th
                  key={h.id}
                  className={`${scss.th} ${i === 0 ? scss.thName : ""} ${
                    h.id === "total" ? scss.thTotal : ""
                  }`}
                >
                  {flexRender(h.column.columnDef.header, h.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id} className={`${scss.tr} ${row.original.id ? scss.trInteractive : ""}`}>
              {row.getVisibleCells().map((cell, i) => (
                <td
                  key={cell.id}
                  className={`${scss.td} ${i === 0 ? scss.tdName : ""} ${
                    cell.column.id === "total" ? scss.tdTotal : ""
                  }`}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
