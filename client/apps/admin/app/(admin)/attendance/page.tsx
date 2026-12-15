
"use client";

import { useMemo, useState } from "react";

import {
  Button,
  DataTable,
  PageSectionHeader,
  StatCard,
  StatGrid,
} from "@repo/ui/index";

import type {
  AttendanceRecordDto,
  TrainingBatch,
  UpdateAttendanceRequest,
} from "@repo/types";

import {
  columns,
  type AdminAttendanceRecord,
} from "./column";

import {
  CircleCheck,
  CircleX,
  ClipboardCheck,
  Clock3,
  RotateCcw,
  Trash2,
} from "lucide-react";

import { useAttendanceManagement } from "@/hooks/useAttendanceManagementl";

type EditableStatus = UpdateAttendanceRequest["status"];

export default function AttendanceManagementPage() {
  const {
    batches,
    selectedBatchId,
    setSelectedBatchId,
    selectedBatch,

    filteredRecords,
    search,
    setSearch,

    isLoading,
    isLoadingBatches,
    isLoadingAttendance,

    error,
    setError,
    successMessage,
    setSuccessMessage,

    selectedRecord,
    showDetails,

    handleRefresh,
    handleView,
    closeDetails,
    handleExport,

    handleUpdate,
    handleDelete,
    isUpdatingRecord,
    isDeletingRecord,
  } = useAttendanceManagement();

  const [editingRecord, setEditingRecord] =
    useState<AttendanceRecordDto | null>(null);

  const [deletingRecord, setDeletingRecord] =
    useState<AttendanceRecordDto | null>(null);

  const [actionError, setActionError] =
    useState<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // ==========================================================
  // DATE FILTER
  // ==========================================================

  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const dateFilteredRecords = useMemo(() => {
    return filteredRecords.filter((record) => {
      const attendanceDate = getAttendanceDate(record);

      if (!attendanceDate) {
        return !dateFrom && !dateTo;
      }

      if (dateFrom && attendanceDate < dateFrom) {
        return false;
      }

      if (dateTo && attendanceDate > dateTo) {
        return false;
      }

      return true;
    });
  }, [filteredRecords, dateFrom, dateTo]);

  // ==========================================================
  // STATISTICS - BASED ON FILTERED RECORDS
  // ==========================================================

  const totalRecords = dateFilteredRecords.length;

  const presentCount = dateFilteredRecords.filter(
    (record) => record.status === "Present"
  ).length;

  const lateCount = dateFilteredRecords.filter(
    (record) => record.status === "Late"
  ).length;

  const absentCount = dateFilteredRecords.filter(
    (record) => record.status === "Absent"
  ).length;

  // ==========================================================
  // EDIT
  // ==========================================================

  const openEditModal = (record: AdminAttendanceRecord) => {
    setActionError(null);
    setEditingRecord(record);
  };

  const closeEditModal = () => {
    if (isSaving || isUpdatingRecord) return;

    setEditingRecord(null);
    setActionError(null);
  };

  const saveAttendance = async (
    request: UpdateAttendanceRequest
  ) => {
    if (!editingRecord) return;

    try {
      setIsSaving(true);
      setActionError(null);
      setError(null);

      await handleUpdate(editingRecord.id, request);

      setEditingRecord(null);

      setSuccessMessage(
        `Attendance record for ${editingRecord.participantName} was updated successfully.`
      );

      await handleRefresh();
    } catch (err: unknown) {
      setActionError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  // ==========================================================
  // DELETE
  // ==========================================================

  const openDeleteModal = (record: AdminAttendanceRecord) => {
    setActionError(null);
    setDeletingRecord(record);
  };

  const closeDeleteModal = () => {
    if (isDeleting || isDeletingRecord) return;

    setDeletingRecord(null);
    setActionError(null);
  };

  const confirmDelete = async () => {
    if (!deletingRecord) return;

    try {
      setIsDeleting(true);
      setActionError(null);
      setError(null);

      await handleDelete(deletingRecord.id);

      setSuccessMessage(
        `Attendance record for ${deletingRecord.participantName} was deleted successfully.`
      );

      setDeletingRecord(null);

      await handleRefresh();
    } catch (err: unknown) {
      setActionError(getErrorMessage(err));
    } finally {
      setIsDeleting(false);
    }
  };

  // ==========================================================
  // TABLE DATA - ALPHABETICAL
  // ==========================================================

  const tableData: AdminAttendanceRecord[] = [
    ...dateFilteredRecords,
  ]
    .sort((a, b) =>
      a.participantName.localeCompare(
        b.participantName,
        undefined,
        { sensitivity: "base" }
      )
    )
    .map((record) => ({
      ...record,
      searchValue: [
        record.participantName,
        record.status,
        record.method,
        record.id,
      ]
        .filter(Boolean)
        .join(" "),
    }));

  // ==========================================================
  // RENDER
  // ==========================================================

  return (
    <div className="space-y-6">

      {/* PAGE HEADER */}

      <PageSectionHeader
        title="Attendance Management"
        description="Monitor participant attendance across training batches and review attendance records."
        badge="admin workspace"
        actions={
          <Button onClick={handleRefresh}>
            <RotateCcw
              className={`h-4 w-4 ${
                isLoading ? "animate-spin" : ""
              }`}
            />
            Refresh
          </Button>
        }
      />

      {/* ERROR MESSAGE */}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
          <div className="flex items-start justify-between gap-4">
            <p className="text-xs font-medium text-red-700">
              {String(error)}
            </p>

            <button
              type="button"
              onClick={() => setError(null)}
              className="text-xs font-bold text-red-500 hover:text-red-700"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* SUCCESS MESSAGE */}

      {successMessage && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <div className="flex items-start justify-between gap-4">
            <p className="text-xs font-medium text-emerald-700">
              {successMessage}
            </p>

            <button
              type="button"
              onClick={() => setSuccessMessage(null)}
              className="text-xs font-bold text-emerald-500 hover:text-emerald-700"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* STATISTICS */}

      <StatGrid>
        <StatCard
          title="Total Records"
          variant="primary"
          value={totalRecords}
          description="Attendance records"
          icon={ClipboardCheck}
        />

        <StatCard
          title="Present"
          value={presentCount}
          description="Present participants"
          icon={CircleCheck}
          variant="success"
        />

        <StatCard
          title="Late"
          value={lateCount}
          description="Late participants"
          icon={Clock3}
          variant="warning"
        />

        <StatCard
          variant="danger"
          title="Absent"
          value={absentCount}
          description="Absent participants"
          icon={CircleX}
        />
      </StatGrid>

      {/* ATTENDANCE TABLE */}

      <DataTable
        columns={columns}
        data={tableData}
        searchable
        searchPlaceholder="Participant, status, method..."
        showPagination
        emptyTitle={
          isLoadingAttendance
            ? "Loading attendance..."
            : selectedBatchId
              ? "No attendance records found"
              : "Select a training batch"
        }
        emptyDescription={
          isLoadingAttendance
            ? "Fetching attendance records from the server."
            : selectedBatchId
              ? "There are no attendance records matching your filters."
              : "Choose a training batch above to load attendance."
        }
        meta={{
          onView: handleView,
          onEdit: openEditModal,
          onDelete: openDeleteModal,
        }}
        toolbar={
          <div className="flex w-full flex-wrap items-center gap-3">

            {/* TRAINING BATCH */}

            <select
              value={selectedBatchId}
              onChange={(event) => {
                setSelectedBatchId(event.target.value);
                setSearch("");
                setDateFrom("");
                setDateTo("");
                setSuccessMessage(null);
              }}
              disabled={
                isLoadingBatches ||
                batches.length === 0
              }
              className="h-10 min-w-[220px] max-w-full rounded-xl border border-[#e7e9ec] bg-[#f8f9fa] px-3 text-xs font-semibold text-gray-700 outline-none transition focus:bg-white focus:ring-1 focus:ring-gray-300 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {batches.length === 0 && (
                <option value="">
                  {isLoadingBatches
                    ? "Loading training batches..."
                    : "No training batches available"}
                </option>
              )}

              {batches.map((batch) => (
                <option key={batch.id} value={batch.id}>
                  {getBatchLabel(batch)}
                </option>
              ))}
            </select>

            {/* DATE FROM */}

            <div className="flex items-center gap-2">
              <label
                htmlFor="attendance-date-from"
                className="text-xs font-semibold text-gray-500"
              >
                From:
              </label>

              <input
                id="attendance-date-from"
                type="date"
                value={dateFrom}
                max={dateTo || undefined}
                onChange={(event) =>
                  setDateFrom(event.target.value)
                }
                className="h-10 rounded-xl border border-[#e7e9ec] bg-white px-3 text-xs font-medium text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-100"
              />
            </div>

            {/* DATE TO */}

            <div className="flex items-center gap-2">
              <label
                htmlFor="attendance-date-to"
                className="text-xs font-semibold text-gray-500"
              >
                To:
              </label>

              <input
                id="attendance-date-to"
                type="date"
                value={dateTo}
                min={dateFrom || undefined}
                onChange={(event) =>
                  setDateTo(event.target.value)
                }
                className="h-10 rounded-xl border border-[#e7e9ec] bg-white px-3 text-xs font-medium text-gray-700 outline-none focus:border-blue-400 focus:ring-1 focus:ring-blue-100"
              />
            </div>

            {/* CLEAR FILTER */}

            {(dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => {
                  setDateFrom("");
                  setDateTo("");
                }}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 text-xs font-semibold text-gray-600 transition hover:bg-gray-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Clear Dates
              </button>
            )}
          </div>
        }
      />

      {/* VIEW DETAILS MODAL */}

      {showDetails && selectedRecord && (
        <AttendanceDetailsModal
          record={selectedRecord}
          batch={selectedBatch}
          onClose={closeDetails}
        />
      )}

      {/* EDIT ATTENDANCE MODAL */}

      {editingRecord && (
        <EditAttendanceModal
          record={editingRecord}
          isSaving={isSaving || isUpdatingRecord}
          error={actionError}
          onClose={closeEditModal}
          onSave={saveAttendance}
        />
      )}

      {/* DELETE ATTENDANCE MODAL */}

      {deletingRecord && (
        <DeleteAttendanceModal
          record={deletingRecord}
          isDeleting={isDeleting || isDeletingRecord}
          error={actionError}
          onClose={closeDeleteModal}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}

// ============================================================
// EDIT ATTENDANCE MODAL
// ============================================================

function EditAttendanceModal({
  record,
  isSaving,
  error,
  onClose,
  onSave,
}: {
  record: AttendanceRecordDto;
  isSaving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (request: UpdateAttendanceRequest) => Promise<void>;
}) {
  const [timeIn, setTimeIn] = useState(
    toDateTimeLocal(record.timeIn)
  );

  const [timeOut, setTimeOut] = useState(
    toDateTimeLocal(record.timeOut)
  );

  const [status, setStatus] = useState<EditableStatus>(
    record.status === "NotRecorded"
      ? "Present"
      : record.status
  );

  const [validationError, setValidationError] =
    useState<string | null>(null);

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();
    setValidationError(null);

    const parsedTimeIn = timeIn
      ? new Date(timeIn)
      : null;

    const parsedTimeOut = timeOut
      ? new Date(timeOut)
      : null;

    if (
      parsedTimeIn &&
      Number.isNaN(parsedTimeIn.getTime())
    ) {
      setValidationError("Please enter a valid Time In.");
      return;
    }

    if (
      parsedTimeOut &&
      Number.isNaN(parsedTimeOut.getTime())
    ) {
      setValidationError("Please enter a valid Time Out.");
      return;
    }

    if (
      parsedTimeIn &&
      parsedTimeOut &&
      parsedTimeOut < parsedTimeIn
    ) {
      setValidationError(
        "Time Out cannot be earlier than Time In."
      );
      return;
    }

    await onSave({
      timeIn: parsedTimeIn
        ? parsedTimeIn.toISOString()
        : null,
      timeOut: parsedTimeOut
        ? parsedTimeOut.toISOString()
        : null,
      status,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isSaving) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">

        <div className="flex items-start justify-between border-b border-gray-200 px-6 py-5">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Edit Attendance
            </h2>
            <p className="mt-1 text-xs text-gray-500">
              Update the participant's attendance record.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-gray-100 text-xl text-gray-500 hover:bg-gray-200 disabled:opacity-50"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="space-y-5 px-6 py-6">

            <div className="rounded-xl bg-gray-50 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Participant
              </p>
              <p className="mt-1 text-sm font-bold text-gray-800">
                {record.participantName}
              </p>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-gray-700">
                Time In
              </label>
              <input
                type="datetime-local"
                value={timeIn}
                onChange={(event) => setTimeIn(event.target.value)}
                disabled={isSaving}
                className="h-11 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-gray-700">
                Time Out
              </label>
              <input
                type="datetime-local"
                value={timeOut}
                onChange={(event) => setTimeOut(event.target.value)}
                disabled={isSaving}
                className="h-11 w-full rounded-xl border border-gray-200 px-3 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
              />
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-gray-700">
                Attendance Status
              </label>
              <select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as EditableStatus)
                }
                disabled={isSaving}
                className="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100 disabled:bg-gray-100"
              >
                <option value="Present">Present</option>
                <option value="Late">Late</option>
                <option value="Absent">Absent</option>
                <option value="TimeInOnly">Time In Only</option>
                <option value="TimeOutOnly">Time Out Only</option>
              </select>
            </div>

            {(validationError || error) && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                <p className="text-xs font-medium text-red-700">
                  {validationError || error}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-gray-200 bg-gray-50 px-6 py-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-xl border border-gray-200 bg-white px-5 py-3 text-xs font-semibold text-gray-600 hover:bg-gray-100 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#002b5c] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#003b7c] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving && (
                <RotateCcw className="h-3.5 w-3.5 animate-spin" />
              )}
              {isSaving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================
// DELETE ATTENDANCE MODAL
// ============================================================

function DeleteAttendanceModal({
  record,
  isDeleting,
  error,
  onClose,
  onConfirm,
}: {
  record: AttendanceRecordDto;
  isDeleting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  return (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/50 p-3 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isDeleting) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="px-6 py-6">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50">
            <Trash2 className="h-6 w-6 text-red-600" />
          </div>

          <div className="mt-4 text-center">
            <h2 className="text-lg font-bold text-gray-900">
              Delete Attendance Record?
            </h2>

            <p className="mt-2 text-sm leading-6 text-gray-500">
              Are you sure you want to delete the attendance record of{" "}
              <span className="font-bold text-gray-800">
                {record.participantName}
              </span>
              ? This action cannot be undone.
            </p>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3">
              <p className="text-xs font-medium text-red-700">
                {error}
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-gray-200 bg-gray-50 px-6 py-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="rounded-xl border border-gray-200 bg-white px-5 py-3 text-xs font-semibold text-gray-600 hover:bg-gray-100 disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-xs font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDeleting && (
              <RotateCcw className="h-3.5 w-3.5 animate-spin" />
            )}
            {isDeleting ? "Deleting..." : "Delete Record"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// DETAILS MODAL
// ============================================================

function AttendanceDetailsModal({
  record,
  batch,
  onClose,
}: {
  record: AttendanceRecordDto;
  batch: TrainingBatch | null;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">

        <div className="flex shrink-0 items-start justify-between border-b border-gray-200 bg-white px-6 py-5">
          <div className="min-w-0 pr-4">
            <h2 className="text-xl font-bold text-gray-900">
              Attendance Details
            </h2>

            <p className="mt-1 font-mono text-xs text-gray-400">
              {record.id}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-xl text-gray-500 transition hover:bg-gray-200"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
          <div className="space-y-5">

            <div className="rounded-2xl bg-gray-50 p-5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Participant
              </p>

              <div className="mt-2 flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-purple-50 text-sm font-bold text-purple-700">
                  {getInitials(record.participantName)}
                </div>

                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-gray-800">
                    {record.participantName}
                  </p>

                  <p className="mt-1 text-[10px] text-gray-400">
                    Attendance ID:{" "}
                    <span className="font-mono">{record.id}</span>
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <InfoCard
                title="Training Batch"
                value={batch ? getBatchLabel(batch) : "—"}
              />

              <InfoCard
                title="Batch ID"
                value={batch?.id ?? "—"}
              />

              <InfoCard
                title="Time In"
                value={formatDateTime(record.timeIn)}
              />

              <InfoCard
                title="Time Out"
                value={formatDateTime(record.timeOut)}
              />

              <InfoCard
                title="Method"
                value={record.method || "—"}
              />

              <InfoCard
                title="Status"
                value={record.status}
              />
            </div>

            <div className="rounded-2xl border border-gray-200 p-5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Attendance Status
              </p>

              <div className="mt-3">
                <AttendanceBadge status={record.status} />
              </div>
            </div>

          </div>
        </div>

        <div className="shrink-0 border-t border-gray-200 bg-gray-50 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl border border-gray-200 bg-white px-5 py-3 text-xs font-semibold text-gray-600 transition hover:bg-gray-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// INFO CARD
// ============================================================

function InfoCard({
  title,
  value,
}: {
  title: string;
  value: string;
}) {
  return (
    <div className="rounded-xl bg-gray-50 p-4">
      <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
        {title}
      </p>

      <p className="mt-1.5 break-words text-xs font-semibold leading-5 text-gray-800">
        {value}
      </p>
    </div>
  );
}

// ============================================================
// STATUS BADGE
// ============================================================

function AttendanceBadge({
  status,
}: {
  status: string;
}) {
  const normalized = status.toLowerCase();

  let className =
    "border-gray-200 bg-gray-50 text-gray-600";

  if (normalized === "present") {
    className =
      "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (normalized === "late") {
    className =
      "border-amber-200 bg-amber-50 text-amber-700";
  }

  if (normalized === "absent") {
    className =
      "border-red-200 bg-red-50 text-red-700";
  }

  if (normalized === "excused") {
    className =
      "border-blue-200 bg-blue-50 text-blue-700";
  }

  return (
    <span
      className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-semibold ${className}`}
    >
      {status}
    </span>
  );
}

// ============================================================
// HELPERS
// ============================================================

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0))
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function formatDateTime(
  value: Date | string | null | undefined
) {
  if (!value) return "—";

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

function toDateTimeLocal(
  value: Date | string | null | undefined
) {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function getAttendanceDate(
  record: AttendanceRecordDto
): string | null {
  const value = record.timeIn || record.timeOut;

  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function getBatchLabel(batch: TrainingBatch) {
  const item = batch as TrainingBatch & Record<string, unknown>;

  const programName =
    typeof item.programName === "string"
      ? item.programName
      : typeof item.trainingName === "string"
        ? item.trainingName
        : null;

  const batchCode =
    typeof item.batchCode === "string"
      ? item.batchCode
      : null;

  if (programName && batchCode) {
    return `${programName} — ${batchCode}`;
  }

  if (programName) return programName;
  if (batchCode) return batchCode;

  return batch.id;
}

function getErrorMessage(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error
  ) {
    const message = error.message;

    if (typeof message === "string") {
      return message;
    }
  }

  return "An unexpected error occurred.";
}
