namespace server.DTOs.Attendance;

public record OpenAttendanceRequest(
    Guid TrainingBatchId,
    Guid TrainingSessionId
);

public record AttendanceQrDto(
    Guid AttendanceSessionId,
    Guid EnrollmentId,
    string Token,
    DateTime ExpiresAt
);

public record OpenAttendanceSessionDto(
    bool IsOpen,
    Guid? AttendanceSessionId,
    bool ManualAttendanceOpen
);

public record ScanAttendanceRequest(
    Guid AttendanceSessionId,
    string Token
);

public record ManualAttendanceRequest(
    Guid AttendanceSessionId,
    string Action
);

public record AttendanceRecordDto(
    Guid Id,
    Guid EnrollmentId,
    string ParticipantName,
    DateTime? TimeIn,
    DateTime? TimeOut,
    string Status,
    string Method
);

public class TrainerManualAttendanceRequest
{
    public Guid AttendanceSessionId { get; set; }

    public Guid EnrollmentId { get; set; }

    public string Action { get; set; } = string.Empty;
}

public class UpdateAttendanceRequest
{
    public DateTime? TimeIn { get; set; }

    public DateTime? TimeOut { get; set; }

    public string Status { get; set; } = string.Empty;
}