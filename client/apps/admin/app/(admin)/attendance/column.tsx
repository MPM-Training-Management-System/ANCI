
"use client";

import type { ColumnDef } from "@tanstack/react-table";

import {
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/ui/index";

import type {
  AttendanceRecordDto,
} from "@repo/types";

import {
  Eye,
  Pencil,
  Trash2,
} from "lucide-react";

export type AdminAttendanceRecord =
  AttendanceRecordDto & {
    searchValue?: string;
  };

export type AdminAttendanceTableMeta = {
  onView?: (
    record: AdminAttendanceRecord
  ) => void;

  onEdit?: (
    record: AdminAttendanceRecord
  ) => void;

  onDelete?: (
    record: AdminAttendanceRecord
  ) => void;
};

export const columns: ColumnDef<AdminAttendanceRecord>[] = [

  // ========================================================
  // ROW NUMBER
  // ========================================================

  {
    id: "rowNumber",
    header: "No.",
    enableSorting: false,
    enableColumnFilter: false,
    cell: ({ row, table }) => {
      const { pageIndex, pageSize } =
        table.getState().pagination;

      return (
        <span className="text-sm font-medium text-gray-500">
          {pageIndex * pageSize + row.index + 1}
        </span>
      );
    },
  },

  // ========================================================
  // PARTICIPANT
  // ========================================================

  {
    accessorKey: "participantName",
    header: "Participant",
    cell: ({ row }) => {
      const record = row.original;

      return (
        <div className="flex items-center gap-2.5">
          <div className="min-w-0">
            <p className="max-w-[220px] truncate text-xs font-semibold text-gray-800">
              {record.participantName}
            </p>

            <p className="mt-0.5 max-w-[220px] truncate font-mono text-[10px] text-gray-400">
              {record.id}
            </p>
          </div>
        </div>
      );
    },
  },

  // ========================================================
  // TIME IN
  // ========================================================

  {
    accessorKey: "timeIn",
    header: "Time In",
    cell: ({ row }) => (
      <p className="text-xs font-semibold text-gray-800">
        {formatDateTime(row.original.timeIn)}
      </p>
    ),
  },

  // ========================================================
  // TIME OUT
  // ========================================================

  {
    accessorKey: "timeOut",
    header: "Time Out",
    cell: ({ row }) => (
      <p className="text-xs font-semibold text-gray-800">
        {formatDateTime(row.original.timeOut)}
      </p>
    ),
  },

  // ========================================================
  // METHOD
  // ========================================================

  {
    accessorKey: "method",
    header: "Method",
    cell: ({ row }) => {
      const method = row.original.method;

      return (
        <span className="rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-[10px] font-semibold text-gray-600">
          {method || "—"}
        </span>
      );
    },
  },

  // ========================================================
  // STATUS
  // ========================================================

  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = row.original.status;

      return (
        <Badge
          variant={
            status === "Present"
              ? "success"
              : status === "Late"
                ? "warning"
                : status === "Absent"
                  ? "error"
                  : "neutral"
          }
        >
          {status}
        </Badge>
      );
    },
  },

  // ========================================================
  // ACTIONS - THREE DOT DROPDOWN
  // ========================================================

  {
    id: "actions",
    header: "Actions",
    enableSorting: false,
    enableColumnFilter: false,
    enableGlobalFilter: false,

    cell: ({ row, table }) => {
      const record = row.original;

      const meta =
        table.options.meta as
          | AdminAttendanceTableMeta
          | undefined;

      if (!meta) {
        return null;
      }

      return (
        <div
          className="flex items-center justify-end"
          onClick={(event) => {
            event.stopPropagation();
          }}
        >
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                aria-label={`Actions for ${record.participantName}`}
              >
                <span className="text-lg leading-none">
                  ⋯
                </span>
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="end"
              className="w-40"
              onClick={(event) => {
                event.stopPropagation();
              }}
            >
              {/* VIEW */}

              <DropdownMenuItem
                onSelect={() => {
                  meta.onView?.(record);
                }}
              >
                <Eye className="mr-2 h-4 w-4" />
                View
              </DropdownMenuItem>

              {/* EDIT */}

              <DropdownMenuItem
                onSelect={() => {
                  meta.onEdit?.(record);
                }}
              >
                <Pencil className="mr-2 h-4 w-4" />
                Edit
              </DropdownMenuItem>

              {/* DELETE */}

              <DropdownMenuSeparator />

              <DropdownMenuItem
                onSelect={() => {
                  meta.onDelete?.(record);
                }}
                className="text-red-600 focus:bg-red-50 focus:text-red-600"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      );
    },
  },
];

// ============================================================
// HELPERS
// ============================================================

function formatDateTime(
  value: Date | string | null | undefined
) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
