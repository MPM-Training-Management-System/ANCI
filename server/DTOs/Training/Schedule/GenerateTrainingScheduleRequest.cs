
namespace server.DTOs.Training.Schedule;

public class GenerateTrainingScheduleRequest
{
    public TimeOnly StartTime { get; set; }

    public TimeOnly EndTime { get; set; }

    public bool IncludeWeekends { get; set; }

    public List<DayOfWeek> TrainingDays { get; set; } = [];
}
