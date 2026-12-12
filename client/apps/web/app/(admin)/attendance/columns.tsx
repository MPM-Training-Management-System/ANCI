
"use client";

import type { ColumnDef } from "@tanstack/react-table";
import type { AttendanceRecordDto } from "@repo/types";

type AttendanceTableRecord = AttendanceRecordDto & {
  profileImageUrl?: string | null;
};

export type AttendanceTableMeta = {
  onTimeIn?: (record: AttendanceTableRecord) => void | Promise<void>;
  onTimeOut?: (record: AttendanceTableRecord) => void | Promise<void>;
};

export const columns: ColumnDef<AttendanceTableRecord>[] = [
  // PARTICIPANT
  {
    id: "participant",
    accessorKey: "participantName",
    header: "Participant",
    cell: ({ row }) => {
      const record = row.original;

      return (
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#191c1e] text-[10px] font-bold text-white">
            {record.profileImageUrl ? (
              <img
                src={record.profileImageUrl}
                alt={record.participantName}
                className="h-full w-full object-cover"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            ) : (
              getInitials(record.participantName)
            )}
          </div>

          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-gray-900">
              {record.participantName}
            </p>

            <p className="mt-1 font-mono text-[10px] text-gray-400">
              {record.enrollmentId.slice(0, 8)}
            </p>
          </div>
        </div>
      );
    },
  },

  // STATUS
  {
    id: "status",
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      const status = row.original.status || "Not Recorded";

      const normalized = status
        .toLowerCase()
        .replace(/[\s_-]/g, "");

      const styles: Record<string, string> = {
        present: "border-emerald-200 bg-emerald-50 text-emerald-700",
        late: "border-amber-200 bg-amber-50 text-amber-700",
        absent: "border-red-200 bg-red-50 text-red-700",
        timeinonly: "border-blue-200 bg-blue-50 text-blue-700",
        timeoutonly: "border-purple-200 bg-purple-50 text-purple-700",
        notrecorded: "border-gray-200 bg-gray-50 text-gray-500",
      };

      return (
        <span
          className={[
            "inline-flex rounded-full border px-2.5 py-1.5",
            "text-[9px] font-bold",
            styles[normalized] ??
              "border-gray-200 bg-gray-50 text-gray-600",
          ].join(" ")}
        >
          {status}
        </span>
      );
    },
  },

  // TIME IN
  {
    id: "timeIn",
    accessorKey: "timeIn",
    header: "Time In",
    cell: ({ row }) => (
      <TimeValue value={row.original.timeIn} />
    ),
  },

  // TIME OUT
  {
    id: "timeOut",
    accessorKey: "timeOut",
    header: "Time Out",
    cell: ({ row }) => (
      <TimeValue value={row.original.timeOut} />
    ),
  },

  // RECORD TYPE
  {
    id: "method",
    accessorKey: "method",
    header: "Record Type",
    cell: ({ row }) => {
      const record = row.original;
      const method = record.method?.trim() || "";
      const normalized = method.toLowerCase();

      // Only display a record type when an attendance entry exists.
      const hasRecord = !!record.timeIn || !!record.timeOut;

      if (!hasRecord) {
        return (
          <span className="text-xs text-gray-300">—</span>
        );
      }

      const config = {
        qr: {
          label: "QR Code",
          style: "border-blue-200 bg-blue-50 text-blue-700",
          dot: "bg-blue-500",
        },
        manual: {
          label: "Manual",
          style: "border-purple-200 bg-purple-50 text-purple-700",
          dot: "bg-purple-500",
        },
      };

      const selected =
        config[normalized as keyof typeof config];

      return (
        <span
          className={[
            "inline-flex items-center gap-1.5 rounded-full border",
            "px-2.5 py-1.5 text-[9px] font-bold",
            selected?.style ??
              "border-gray-200 bg-gray-50 text-gray-500",
          ].join(" ")}
        >
          {selected && (
            <span
              className={`h-1.5 w-1.5 rounded-full ${selected.dot}`}
            />
          )}
          {selected?.label ?? "Recorded"}
        </span>
      );
    },
  },

  // ACTIONS
  {
    id: "actions",
    header: "Actions",
    cell: ({ row, table }) => {
      const record = row.original;
      const meta = table.options.meta as
        | AttendanceTableMeta
        | undefined;

      const hasTimeIn = !!record.timeIn;
      const hasTimeOut = !!record.timeOut;

      // Both entries have already been recorded.
      if (hasTimeIn && hasTimeOut) {
        return (
          <span className="text-xs font-medium text-emerald-600">
            Completed
          </span>
        );
      }

      // Time In has been recorded, but Time Out is still missing.
      if (hasTimeIn && !hasTimeOut) {
        return (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              void meta?.onTimeOut?.(record);
            }}
            disabled={!meta?.onTimeOut}
            className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 px-3 py-2 text-[10px] font-bold text-white transition hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>Time Out</span>
          </button>
        );
      }

      // No Time In has been recorded yet.
      return (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            void meta?.onTimeIn?.(record);
          }}
          disabled={!meta?.onTimeIn}
          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-[10px] font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span>Time In</span>
        </button>
      );
    },
  },
];

// TIME VALUE
function TimeValue({
  value,
}: {
  value: string | null;
}) {
  if (!value) {
    return <span className="text-xs text-gray-300">—</span>;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return <span className="text-xs text-gray-500">{value}</span>;
  }

  return (
    <div>
      <p className="text-xs font-semibold text-gray-700">
        {date.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
        })}
      </p>

      <p className="mt-0.5 text-[9px] text-gray-400">
        {date.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          year: "numeric",
        })}
      </p>
    </div>
  );
}

// INITIALS
function getInitials(name: string): string {
  return (name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}
