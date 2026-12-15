
import { useCallback, useState } from "react";

import type {
  AttendanceRecordDto,
  AttendanceQrDto,
  ManualAttendanceRequest,
  OpenAttendanceRequest,
  ScanAttendanceRequest,
  UpdateAttendanceRequest,
} from "@repo/types";

import type { AttendanceApi } from "@repo/api";

// ============================================================
// ATTENDANCE HOOK
// ============================================================

export function useAttendance(api: AttendanceApi) {
  // ==========================================================
  // ATTENDANCE RECORDS
  // ==========================================================

  const [attendanceRecords, setAttendanceRecords] =
    useState<AttendanceRecordDto[]>([]);

  const [batchAttendance, setBatchAttendance] =
    useState<AttendanceRecordDto[]>([]);

  // ==========================================================
  // ADMIN - UPDATE / DELETE LOADING
  // ==========================================================

  const [isUpdatingRecord, setIsUpdatingRecord] = useState(false);
  const [isDeletingRecord, setIsDeletingRecord] = useState(false);

  // ==========================================================
  // QR
  // ==========================================================

  const [attendanceQr, setAttendanceQr] =
    useState<AttendanceQrDto | null>(null);

  // ==========================================================
  // ACTIVE SESSION
  // ==========================================================

  const [openSessionId, setOpenSessionId] =
    useState<string | null>(null);

  const [manualAttendanceOpen, setManualAttendanceOpen] =
    useState(false);

  // ==========================================================
  // LOADING
  // ==========================================================

  const [isLoadingOpenSession, setIsLoadingOpenSession] =
    useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingQr, setIsLoadingQr] = useState(false);

  // ==========================================================
  // ERRORS
  // ==========================================================

  const [openSessionError, setOpenSessionError] =
    useState<Error | null>(null);

  const [error, setError] = useState<Error | null>(null);
  const [qrError, setQrError] = useState<Error | null>(null);

  // ==========================================================
  // ERROR NORMALIZER
  // ==========================================================

  const normalizeError = (err: unknown, fallback: string): Error => {
    return err instanceof Error ? err : new Error(fallback);
  };

  // ==========================================================
  // ADMIN - UPDATE ATTENDANCE RECORD
  // ==========================================================

  const updateAttendanceRecord = useCallback(
    async (id: string, request: UpdateAttendanceRequest) => {
      try {
        setIsUpdatingRecord(true);
        setError(null);

        await api.updateRecord(id, request);

        const updateRecord = (records: AttendanceRecordDto[]) =>
          records.map((record) =>
            record.id === id
              ? {
                  ...record,
                  timeIn: request.timeIn,
                  timeOut: request.timeOut,
                  status: request.status,
                }
              : record
          );

        setAttendanceRecords(updateRecord);
        setBatchAttendance(updateRecord);
      } catch (err) {
        const normalizedError = normalizeError(
          err,
          "Failed to update attendance record."
        );

        setError(normalizedError);
        throw normalizedError;
      } finally {
        setIsUpdatingRecord(false);
      }
    },
    [api]
  );

  // ==========================================================
  // ADMIN - DELETE ATTENDANCE RECORD
  // ==========================================================

  const deleteAttendanceRecord = useCallback(
    async (id: string) => {
      try {
        setIsDeletingRecord(true);
        setError(null);

        await api.deleteRecord(id);

        setAttendanceRecords((prev) =>
          prev.filter((record) => record.id !== id)
        );

        setBatchAttendance((prev) =>
          prev.filter((record) => record.id !== id)
        );
      } catch (err) {
        const normalizedError = normalizeError(
          err,
          "Failed to delete attendance record."
        );

        setError(normalizedError);
        throw normalizedError;
      } finally {
        setIsDeletingRecord(false);
      }
    },
    [api]
  );

  // ==========================================================
  // TRAINER - MANUAL ATTENDANCE
  // ==========================================================

  const trainerManualAttendance = useCallback(
    async (request: {
      attendanceSessionId: string;
      enrollmentId: string;
      action: "TimeIn" | "TimeOut";
    }) => {
      try {
        setIsSubmitting(true);
        setError(null);

        await api.trainerManual(request);
      } catch (err) {
        const normalizedError = normalizeError(
          err,
          "Failed to record trainer manual attendance."
        );

        setError(normalizedError);
        throw normalizedError;
      } finally {
        setIsSubmitting(false);
      }
    },
    [api]
  );

  // ==========================================================
  // LOAD OPEN ATTENDANCE SESSION
  // ==========================================================

  const loadOpenAttendanceSession = useCallback(
    async (batchId: string, trainingSessionId: string) => {
      try {
        setIsLoadingOpenSession(true);
        setOpenSessionError(null);

        const result = await api.getOpenSession(
          batchId,
          trainingSessionId
        );

        const isOpen = Boolean(
          result?.isOpen && result?.attendanceSessionId
        );

        const sessionId = isOpen
          ? result.attendanceSessionId
          : null;

        const isManualOpen = Boolean(
          isOpen && result?.manualAttendanceOpen
        );

        setOpenSessionId(sessionId);
        setManualAttendanceOpen(isManualOpen);

        return result;
      } catch (err) {
        const normalizedError = normalizeError(
          err,
          "Failed to load attendance session."
        );

        setOpenSessionId(null);
        setManualAttendanceOpen(false);
        setOpenSessionError(normalizedError);

        throw normalizedError;
      } finally {
        setIsLoadingOpenSession(false);
      }
    },
    [api]
  );

  // ==========================================================
  // LOAD ATTENDANCE SESSION RECORDS
  // ==========================================================

  const loadAttendanceSession = useCallback(
    async (sessionId: string) => {
      try {
        setIsLoading(true);
        setError(null);

        const result = await api.getSession(sessionId);

        setAttendanceRecords(result);

        return result;
      } catch (err) {
        const normalizedError = normalizeError(
          err,
          "Failed to load attendance session."
        );

        setError(normalizedError);
        throw normalizedError;
      } finally {
        setIsLoading(false);
      }
    },
    [api]
  );

  // ==========================================================
  // LOAD BATCH ATTENDANCE
  // ==========================================================

  const loadBatchAttendance = useCallback(
    async (batchId: string) => {
      try {
        setIsLoading(true);
        setError(null);

        const result = await api.getBatch(batchId);

        setBatchAttendance(result);

        return result;
      } catch (err) {
        const normalizedError = normalizeError(
          err,
          "Failed to load batch attendance."
        );

        setError(normalizedError);
        throw normalizedError;
      } finally {
        setIsLoading(false);
      }
    },
    [api]
  );

  // ==========================================================
  // OPEN ATTENDANCE SESSION
  // ==========================================================

  const openAttendance = useCallback(
    async (request: OpenAttendanceRequest) => {
      try {
        setIsSubmitting(true);
        setError(null);

        await api.openSession(request);

        const result = await api.getOpenSession(
          request.trainingBatchId,
          request.trainingSessionId
        );

        const isOpen = Boolean(
          result?.isOpen && result?.attendanceSessionId
        );

        setOpenSessionId(
          isOpen ? result.attendanceSessionId : null
        );

        setManualAttendanceOpen(
          isOpen && Boolean(result?.manualAttendanceOpen)
        );

        return result;
      } catch (err) {
        const normalizedError = normalizeError(
          err,
          "Failed to open attendance session."
        );

        setError(normalizedError);
        throw normalizedError;
      } finally {
        setIsSubmitting(false);
      }
    },
    [api]
  );

  // ==========================================================
  // CLOSE ATTENDANCE SESSION
  // ==========================================================

  const closeAttendance = useCallback(
    async (sessionId: string) => {
      try {
        setIsSubmitting(true);
        setError(null);

        await api.closeSession(sessionId);

        setOpenSessionId(null);
        setManualAttendanceOpen(false);
      } catch (err) {
        const normalizedError = normalizeError(
          err,
          "Failed to close attendance session."
        );

        setError(normalizedError);
        throw normalizedError;
      } finally {
        setIsSubmitting(false);
      }
    },
    [api]
  );

  // ==========================================================
  // OPEN MANUAL ATTENDANCE
  // ==========================================================

  const openManualAttendance = useCallback(
    async (sessionId: string) => {
      try {
        setIsSubmitting(true);
        setError(null);

        await api.openManualAttendance(sessionId);

        setManualAttendanceOpen(true);
      } catch (err) {
        const normalizedError = normalizeError(
          err,
          "Failed to open manual attendance."
        );

        setError(normalizedError);
        throw normalizedError;
      } finally {
        setIsSubmitting(false);
      }
    },
    [api]
  );

  // ==========================================================
  // CLOSE MANUAL ATTENDANCE
  // ==========================================================

  const closeManualAttendance = useCallback(
    async (sessionId: string) => {
      try {
        setIsSubmitting(true);
        setError(null);

        await api.closeManualAttendance(sessionId);

        setManualAttendanceOpen(false);
      } catch (err) {
        const normalizedError = normalizeError(
          err,
          "Failed to close manual attendance."
        );

        setError(normalizedError);
        throw normalizedError;
      } finally {
        setIsSubmitting(false);
      }
    },
    [api]
  );

  // ==========================================================
  // LOAD ATTENDANCE QR
  // ==========================================================

  const loadAttendanceQr = useCallback(
    async (sessionId: string, enrollmentId: string) => {
      try {
        setIsLoadingQr(true);
        setQrError(null);

        const result = await api.getQr(sessionId, enrollmentId);

        setAttendanceQr(result);

        return result;
      } catch (err) {
        const normalizedError = normalizeError(
          err,
          "Failed to load attendance QR."
        );

        setQrError(normalizedError);
        throw normalizedError;
      } finally {
        setIsLoadingQr(false);
      }
    },
    [api]
  );

  // ==========================================================
  // SCAN ATTENDANCE
  // ==========================================================

  const scanAttendance = useCallback(
    async (request: ScanAttendanceRequest) => {
      try {
        setIsSubmitting(true);
        setError(null);

        await api.scan(request);
      } catch (err) {
        const normalizedError = normalizeError(
          err,
          "Failed to scan attendance QR."
        );

        setError(normalizedError);
        throw normalizedError;
      } finally {
        setIsSubmitting(false);
      }
    },
    [api]
  );

  // ==========================================================
  // MANUAL TIME IN / TIME OUT
  // ==========================================================

  const manualAttendance = useCallback(
    async (request: ManualAttendanceRequest) => {
      try {
        setIsSubmitting(true);
        setError(null);

        await api.manual(request);
      } catch (err) {
        const normalizedError = normalizeError(
          err,
          "Failed to record manual attendance."
        );

        setError(normalizedError);
        throw normalizedError;
      } finally {
        setIsSubmitting(false);
      }
    },
    [api]
  );

  // ==========================================================
  // REFRESH METHODS
  // ==========================================================

  const refreshOpenAttendanceSession = useCallback(
    async (batchId: string, trainingSessionId: string) => {
      return loadOpenAttendanceSession(batchId, trainingSessionId);
    },
    [loadOpenAttendanceSession]
  );

  const refreshAttendanceSession = useCallback(
    async (sessionId: string) => {
      return loadAttendanceSession(sessionId);
    },
    [loadAttendanceSession]
  );

  const refreshBatchAttendance = useCallback(
    async (batchId: string) => {
      return loadBatchAttendance(batchId);
    },
    [loadBatchAttendance]
  );

  // ==========================================================
  // CLEAR QR
  // ==========================================================

  const clearAttendanceQr = useCallback(() => {
    setAttendanceQr(null);
    setQrError(null);
  }, []);

  // ==========================================================
  // RESET
  // ==========================================================

  const reset = useCallback(() => {
    setAttendanceRecords([]);
    setBatchAttendance([]);
    setAttendanceQr(null);

    setOpenSessionId(null);
    setManualAttendanceOpen(false);

    setIsLoadingOpenSession(false);
    setIsLoading(false);
    setIsSubmitting(false);
    setIsLoadingQr(false);

    setIsUpdatingRecord(false);
    setIsDeletingRecord(false);

    setOpenSessionError(null);
    setError(null);
    setQrError(null);
  }, []);

  // ==========================================================
  // RETURN
  // ==========================================================

  return {
    // Records
    attendanceRecords,
    batchAttendance,

    // Session
    openSessionId,
    manualAttendanceOpen,

    // Loading
    isLoadingOpenSession,
    isLoading,
    isSubmitting,
    isLoadingQr,

    // Errors
    openSessionError,
    error,
    qrError,

    // Session actions
    loadOpenAttendanceSession,
    refreshOpenAttendanceSession,
    openAttendance,
    closeAttendance,
    openManualAttendance,
    closeManualAttendance,

    // Record loading
    loadAttendanceSession,
    refreshAttendanceSession,
    loadBatchAttendance,
    refreshBatchAttendance,

    // QR
    attendanceQr,
    loadAttendanceQr,
    clearAttendanceQr,

    // Attendance actions
    scanAttendance,
    manualAttendance,
    trainerManualAttendance,

    // Admin record management
    updateAttendanceRecord,
    deleteAttendanceRecord,
    isUpdatingRecord,
    isDeletingRecord,

    // Reset
    reset,
  };
}
