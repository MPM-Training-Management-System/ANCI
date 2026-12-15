
using server.DTOs.Attendance;

namespace server.Interfaces.Attendance;

public interface IAttendanceService
{
    // =========================================================
    // SESSION
    // =========================================================

    Task<Guid> OpenSessionAsync(
        Guid trainerUserId,
        OpenAttendanceRequest request);

    Task CloseSessionAsync(
        Guid sessionId,
        Guid trainerUserId);

    // =========================================================
    // MANUAL ATTENDANCE CONTROL
    // =========================================================

    Task OpenManualAttendanceAsync(
        Guid sessionId,
        Guid trainerUserId);

    Task CloseManualAttendanceAsync(
        Guid sessionId,
        Guid trainerUserId);

    // =========================================================
    // SESSION STATUS
    // =========================================================

    Task<OpenAttendanceSessionDto> GetOpenSessionAsync(
        Guid batchId,
        Guid trainingSessionId,
        Guid userId);

    Task<IEnumerable<AttendanceRecordDto>>
        GetAttendanceByTrainingSessionAsync(
            Guid trainingSessionId,
            Guid userId);

    // =========================================================
    // ATTENDANCE RECORDS
    // =========================================================

    Task TrainerManualAttendanceAsync(
        Guid trainerUserId,
        TrainerManualAttendanceRequest request);

    Task<IEnumerable<AttendanceRecordDto>> GetSessionAsync(
        Guid sessionId,
        Guid userId);

    Task<IEnumerable<AttendanceRecordDto>> GetBatchAttendanceAsync(
        Guid batchId,
        Guid userId);

    // =========================================================
    // ADMIN ATTENDANCE MANAGEMENT
    // =========================================================

    Task UpdateAttendanceAsync(
    Guid attendanceRecordId,
    UpdateAttendanceRequest request
);

    Task DeleteAttendanceAsync(
    Guid attendanceRecordId
);

    // =========================================================
    // QR ATTENDANCE
    // =========================================================

    Task ScanAttendanceAsync(
        Guid trainerUserId,
        ScanAttendanceRequest request);

    // =========================================================
    // PARTICIPANT MANUAL ATTENDANCE
    // =========================================================

    Task ManualAttendanceAsync(
        Guid participantUserId,
        ManualAttendanceRequest request);

    // =========================================================
    // QR
    // =========================================================

    Task<AttendanceQrDto> GetQrAsync(
        Guid sessionId,
        Guid enrollmentId,
        Guid userId);

    // =========================================================
    // TRAINER ATTENDANCE PROGRESS
    // =========================================================

    Task<IEnumerable<AttendanceProgressDto>>
        GetTrainerAttendanceProgressAsync(
            Guid trainerUserId);
}
