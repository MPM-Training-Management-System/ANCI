
export type AttendanceSessionStatus =
  | "Closed"
  | "Open";

export type ManualAttendanceStatus =
  | "Closed"
  | "Open";

export type AttendanceStatus =
  | "Present"
  | "Late"
  | "Absent"
  | "TimeInOnly"
  | "TimeOutOnly"
  | "NotRecorded";

export type AttendanceMethod =
  | "QR"
  | "Manual"
  | "";

// ============================================================
// OPEN ATTENDANCE
// ============================================================

export type OpenAttendanceRequest = {
  trainingBatchId: string;
  trainingSessionId: string;
};

// ============================================================
// ATTENDANCE QR
// ============================================================

export type AttendanceQrDto = {
  attendanceSessionId: string;
  enrollmentId: string;
  token: string;
  expiresAt: string;
};

// ============================================================
// SCAN ATTENDANCE
// ============================================================

export type ScanAttendanceRequest = {
  attendanceSessionId: string;
  token: string;
};

// ============================================================
// MANUAL ATTENDANCE
// ============================================================

export type ManualAttendanceRequest = {
  attendanceSessionId: string;
  action: string;
};

// ============================================================
// ATTENDANCE RECORD
// ============================================================

export type AttendanceRecordDto = {
  id: string;
  enrollmentId: string;
  participantName: string;
  timeIn: string | null;
  timeOut: string | null;
  status: AttendanceStatus;
  method: AttendanceMethod;
};

// ============================================================
// ADMIN ATTENDANCE MANAGEMENT
// Edit an individual attendance record.
// ============================================================

export type UpdateAttendanceRequest = {
  timeIn: string | null;
  timeOut: string | null;
  status: Exclude<AttendanceStatus, "NotRecorded">;
};

// ============================================================
// CURRENT OPEN ATTENDANCE SESSION
// ============================================================

export type OpenAttendanceSessionDto = {
  isOpen: boolean;
  attendanceSessionId: string | null;
  manualAttendanceOpen: boolean;
};

// ============================================================
// ATTENDANCE PROGRESS
// ============================================================

export type AttendanceProgressDto = {
  enrollmentId: string;
  trainingBatchId: string;
  participantName: string;
  totalSessions: number;
  attendedSessions: number;
  lateSessions: number;
  absentSessions: number;
  attendancePercentage: number;
};
