using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

using server.DTOs.Attendance;
using server.Interfaces.Attendance;

using System.Security.Claims;

namespace server.Controllers;

[ApiController]
[Route("api/attendance")]
[Authorize]
public class AttendanceController : ControllerBase
{
    private readonly IAttendanceService _service;

    public AttendanceController(
        IAttendanceService service)
    {
        _service = service;
    }

    
    [HttpPost("sessions/open")]
    [Authorize(Roles = "Trainer")]
    public async Task<IActionResult> OpenSession(
        OpenAttendanceRequest request)
    {
        var trainerUserId =
            GetCurrentUserId();

        var sessionId =
            await _service.OpenSessionAsync(
                trainerUserId,
                request);

        return Ok(new
        {
            attendanceSessionId = sessionId
        });
    }

    

    [HttpPost("sessions/{id:guid}/close")]
    [Authorize(Roles = "Trainer")]
    public async Task<IActionResult> CloseSession(
        Guid id)
    {
        var trainerUserId =
            GetCurrentUserId();

        await _service.CloseSessionAsync(
            id,
            trainerUserId);

        return NoContent();
    }

   

    [HttpPost("sessions/{id:guid}/manual/open")]
    [Authorize(Roles = "Trainer")]
    public async Task<IActionResult> OpenManualAttendance(
        Guid id)
    {
        var trainerUserId =
            GetCurrentUserId();

        await _service.OpenManualAttendanceAsync(
            id,
            trainerUserId);

        return NoContent();
    }

   

    [HttpPost("sessions/{id:guid}/manual/close")]
    [Authorize(Roles = "Trainer")]
    public async Task<IActionResult> CloseManualAttendance(
        Guid id)
    {
        var trainerUserId =
            GetCurrentUserId();

        await _service.CloseManualAttendanceAsync(
            id,
            trainerUserId);

        return NoContent();
    }

    // =========================================================
    // GET ATTENDANCE SESSION
    // Trainer / Participant / Admin
    // =========================================================

    [HttpGet("sessions/{id:guid}")]
    [Authorize(Roles = "Trainer,Participant,Admin")]
    public async Task<
        ActionResult<IEnumerable<AttendanceRecordDto>>
    > GetSession(
        Guid id)
    {
        var userId =
            GetCurrentUserId();

        var result =
            await _service.GetSessionAsync(
                id,
                userId);

        return Ok(result);
    }


    [HttpGet("sessions/{id:guid}/qr")]
    [Authorize(Roles = "Trainer,Participant")]
    public async Task<ActionResult<AttendanceQrDto>> GetQr(
        Guid id,
        [FromQuery] Guid enrollmentId)
    {
        var userId =
            GetCurrentUserId();

        var result =
            await _service.GetQrAsync(
                id,
                enrollmentId,
                userId);

        return Ok(result);
    }

 
    [HttpPost("scan")]
    [Authorize(Roles = "Trainer")]
    public async Task<IActionResult> ScanAttendance(
        ScanAttendanceRequest request)
    {
        var trainerUserId =
            GetCurrentUserId();

        await _service.ScanAttendanceAsync(
            trainerUserId,
            request);

        return Ok();
    }

   

    [HttpPost("manual")]
    [Authorize(Roles = "Participant")]
    public async Task<IActionResult> ManualAttendance(
        ManualAttendanceRequest request)
    {
        var participantUserId =
            GetCurrentUserId();

        await _service.ManualAttendanceAsync(
            participantUserId,
            request);

        return Ok();
    }


[HttpPost("manual/trainer")]
[Authorize(Roles = "Trainer")]
public async Task<IActionResult> TrainerManualAttendance(
    TrainerManualAttendanceRequest request)
{
    var trainerUserId = GetCurrentUserId();

    await _service.TrainerManualAttendanceAsync(
        trainerUserId,
        request
    );

    return Ok();
}
   

    [HttpGet("batch/{batchId:guid}")]
    [Authorize(Roles = "Trainer,Participant,Admin")]
    public async Task<
        ActionResult<IEnumerable<AttendanceRecordDto>>
    > GetBatchAttendance(
        Guid batchId)
    {
        var userId =
            GetCurrentUserId();

        var result =
            await _service.GetBatchAttendanceAsync(
                batchId,
                userId);

        return Ok(result);
    }


[HttpGet("training-session/{trainingSessionId:guid}")]
[Authorize(Roles = "Trainer,Admin")]
public async Task<
    ActionResult<IEnumerable<AttendanceRecordDto>>
> GetAttendanceByTrainingSession(
    Guid trainingSessionId)
{
    var userId = GetCurrentUserId();

    var result =
        await _service.GetAttendanceByTrainingSessionAsync(
            trainingSessionId,
            userId
        );

    return Ok(result);
}

  
[HttpGet("batch/{batchId:guid}/open")]
[Authorize(Roles = "Trainer,Participant,Admin")]
public async Task<ActionResult<OpenAttendanceSessionDto>>
    GetOpenSession(
        Guid batchId,
        [FromQuery] Guid trainingSessionId)
{
    var userId =
        GetCurrentUserId();

    var result =
        await _service.GetOpenSessionAsync(
            batchId,
            trainingSessionId,
            userId);

    return Ok(result);
}


    private Guid GetCurrentUserId()
    {
        var value =
            User.FindFirstValue(
                ClaimTypes.NameIdentifier);

        if (string.IsNullOrWhiteSpace(value))
        {
            throw new UnauthorizedAccessException(
                "User identity is missing.");
        }

        if (!Guid.TryParse(
                value,
                out var userId))
        {
            throw new UnauthorizedAccessException(
                "Invalid user identity.");
        }

        return userId;
    }

   

[HttpGet("trainer/progress")]
[Authorize(Roles = "Trainer")]
public async Task<
    ActionResult<IEnumerable<AttendanceProgressDto>>>
    GetTrainerAttendanceProgress()
{
    var trainerUserId =
        GetCurrentUserId();

    var result =
        await _service
            .GetTrainerAttendanceProgressAsync(
                trainerUserId);

    return Ok(result);
}

[HttpPut("records/{id:guid}")]
[Authorize(Roles = "Admin")]
public async Task<IActionResult> UpdateAttendance(
    Guid id,
    [FromBody] UpdateAttendanceRequest request)
{
    try
    {
        await _service.UpdateAttendanceAsync(id, request);

        return Ok(new
        {
            message = "Attendance record updated successfully."
        });
    }
    catch (KeyNotFoundException ex)
    {
        return NotFound(new { message = ex.Message });
    }
    catch (ArgumentException ex)
    {
        return BadRequest(new { message = ex.Message });
    }
}

[HttpDelete("records/{id:guid}")]
[Authorize(Roles = "Admin")]
public async Task<IActionResult> DeleteAttendance(Guid id)
{
    try
    {
        await _service.DeleteAttendanceAsync(id);

        return Ok(new
        {
            message = "Attendance record deleted successfully."
        });
    }
    catch (KeyNotFoundException ex)
    {
        return NotFound(new { message = ex.Message });
    }
}
}