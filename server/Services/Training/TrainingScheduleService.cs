
using Microsoft.EntityFrameworkCore;
using server.Data;
using server.DTOs.Training.Schedule;
using server.Enums;
using server.Interfaces;
using server.Models.Training;
using server.Services.Interfaces;

namespace server.Services.Training;

public class TrainingScheduleService : ITrainingScheduleService
{
    private readonly ApplicationDbContext _context;
    private readonly ICacheService _cacheService;

    private static readonly TimeSpan ScheduleCacheDuration =
        TimeSpan.FromSeconds(30);

    private const string ScheduleCachePrefix =
        "training:schedules:";

    public TrainingScheduleService(
        ApplicationDbContext context,
        ICacheService cacheService)
    {
        _context = context;
        _cacheService = cacheService;
    }

    // ============================================================
    // CACHE KEYS AND INVALIDATION
    // ============================================================

    private static string GetRecommendationCacheKey(Guid batchId)
        => $"{ScheduleCachePrefix}recommendation:{batchId}";

    private static string GetScheduleCacheKey(Guid batchId)
        => $"{ScheduleCachePrefix}batch:{batchId}";

    private static string GetParticipantScheduleCacheKey(
        Guid batchId,
        Guid participantUserId)
        => $"{ScheduleCachePrefix}participant:{batchId}:{participantUserId}";

    private void InvalidateScheduleCache(Guid batchId)
    {
        _cacheService.Remove(GetRecommendationCacheKey(batchId));
        _cacheService.Remove(GetScheduleCacheKey(batchId));

        _cacheService.Remove(
            $"{ScheduleCachePrefix}participant:{batchId}:");
    }

    // ============================================================
    // GET SCHEDULE RECOMMENDATION
    // ============================================================

    public async Task<TrainingScheduleRecommendationDto>
        GetRecommendationAsync(Guid trainingBatchId)
    {
        var cacheKey = GetRecommendationCacheKey(trainingBatchId);

        if (_cacheService.TryGet<TrainingScheduleRecommendationDto>(
                cacheKey, out var cached) &&
            cached is not null)
        {
            return cached;
        }

        var batch = await _context.TrainingBatches
            .AsNoTracking()
            .Include(x => x.TrainingProgram)
            .FirstOrDefaultAsync(x => x.Id == trainingBatchId);

        if (batch is null)
            throw new KeyNotFoundException("Training batch not found.");

        ValidateBatch(batch);

        var requiredHours =
            (decimal)batch.TrainingProgram.DurationHours;

        var startDate = DateOnly.FromDateTime(batch.StartDate);
        var endDate = DateOnly.FromDateTime(batch.EndDate);

        var availableDays = GetAvailableTrainingDays(
            startDate,
            endDate,
            batch.IncludeWeekends);

        if (availableDays.Count == 0)
            throw new InvalidOperationException(
                "No available training days within the selected period.");

        var availableWeeks = CalculateAvailableWeeks(
            startDate,
            endDate);

        var recommendation = CalculateRecommendation(
            requiredHours,
            availableDays.Count,
            availableWeeks);

        var result = new TrainingScheduleRecommendationDto
        {
            TrainingBatchId = batch.Id,
            RequiredHours = requiredHours,
            StartDate = startDate,
            EndDate = endDate,
            AvailableWeeks = availableWeeks,

            RecommendedSessionsPerWeek =
                recommendation.SessionsPerWeek,

            RecommendedHoursPerSession =
                recommendation.HoursPerSession,

            EstimatedWeeklyHours =
                recommendation.WeeklyHours,

            EstimatedSessionCount =
                recommendation.SessionCount,

            IncludeWeekends = batch.IncludeWeekends
        };

        _cacheService.Set(
            cacheKey,
            result,
            ScheduleCacheDuration);

        return result;
    }

    // ============================================================
    // GENERATE TRAINING SCHEDULE PREVIEW
    // Automatically calculates sessions based on:
    // - Required training hours
    // - Batch start and end dates
    // - Selected training weekdays
    // - Available calendar weeks
    // - Training hours per day
    //
    // Preview only. Does not save to database.
    // ============================================================

    public async Task<IReadOnlyList<TrainingSessionDto>>
        GenerateScheduleAsync(
            Guid trainingBatchId,
            GenerateTrainingScheduleRequest request)
    {
        var batch = await _context.TrainingBatches
            .AsNoTracking()
            .Include(x => x.TrainingProgram)
            .FirstOrDefaultAsync(x => x.Id == trainingBatchId);

        if (batch is null)
            throw new KeyNotFoundException("Training batch not found.");

        ValidateBatch(batch);

        if (request is null)
            throw new ArgumentNullException(nameof(request));

        if (request.TrainingDays is null ||
            request.TrainingDays.Count == 0)
        {
            throw new ArgumentException(
                "Select at least one training day.");
        }

        if (request.EndTime <= request.StartTime)
        {
            throw new ArgumentException(
                "End time must be later than start time.");
        }

        var requiredHours = decimal.Round(
            (decimal)batch.TrainingProgram.DurationHours,
            2,
            MidpointRounding.AwayFromZero);

        var startDate = DateOnly.FromDateTime(batch.StartDate);
        var endDate = DateOnly.FromDateTime(batch.EndDate);

        // 1. VALIDATE SELECTED TRAINING DAYS

        var selectedDays = request.TrainingDays
            .Distinct()
            .ToHashSet();

        if (selectedDays.Any(day =>
                !Enum.IsDefined(typeof(DayOfWeek), day)))
        {
            throw new ArgumentException(
                "One or more selected training days are invalid.");
        }

        if (!request.IncludeWeekends)
        {
            selectedDays.Remove(DayOfWeek.Saturday);
            selectedDays.Remove(DayOfWeek.Sunday);
        }

        if (selectedDays.Count == 0)
        {
            throw new ArgumentException(
                "No valid training days were selected.");
        }

        // 2. GET AVAILABLE TRAINING DATES

        var availableDates = new List<DateOnly>();

        for (var date = startDate;
             date <= endDate;
             date = date.AddDays(1))
        {
            if (selectedDays.Contains(date.DayOfWeek))
            {
                availableDates.Add(date);
            }
        }

        if (availableDates.Count == 0)
        {
            throw new InvalidOperationException(
                "No selected training days are available " +
                "within the training batch period.");
        }

        // 3. GROUP AVAILABLE DATES BY CALENDAR WEEK

        var weeklyDates = availableDates
            .GroupBy(GetWeekKey)
            .OrderBy(group => group.Key)
            .Select(group => group.OrderBy(date => date).ToList())
            .ToList();

        var availableWeeks = weeklyDates.Count;

        // 4. CALCULATE DAILY TRAINING HOURS

        var clockHours = (decimal)(
            request.EndTime.ToTimeSpan() -
            request.StartTime.ToTimeSpan()).TotalHours;

        var dailyTrainingHours = CalculateDailyTrainingHours(
            request.StartTime,
            request.EndTime,
            batch.BreakHours);

        if (dailyTrainingHours <= 0)
        {
            throw new ArgumentException(
                "Training duration after break time " +
                "must be greater than zero.");
        }

        // 5. CALCULATE REQUIRED NUMBER OF SESSIONS

        // Ceiling is intentional here:
        // Any remaining training hours require another session.

        var requiredSessions = (int)Math.Ceiling(
            requiredHours / dailyTrainingHours);

        // 6. CALCULATE AVERAGE SESSIONS PER WEEK

        var averageSessionsPerWeek =
            (decimal)requiredSessions / availableWeeks;

        // Standard rounding:
        // .50 and above rounds up.

        var recommendedSessionsPerWeek = (int)Math.Round(
            averageSessionsPerWeek,
            0,
            MidpointRounding.AwayFromZero);

        recommendedSessionsPerWeek = Math.Max(
            1,
            recommendedSessionsPerWeek);

        // 7. VALIDATE AVAILABLE TRAINING DATES

        if (requiredSessions > availableDates.Count)
        {
            throw new InvalidOperationException(
                $"The selected training period only provides " +
                $"{availableDates.Count} available sessions, " +
                $"but {requiredSessions} sessions are required " +
                $"to complete {requiredHours:0.##} hours. " +
                "Extend the training period or select additional training days.");
        }

        // 8. DISTRIBUTE SESSIONS ACROSS AVAILABLE WEEKS

        var sessionsPerWeek = new int[availableWeeks];

        for (var i = 0; i < requiredSessions; i++)
        {
            var selectedWeek = Enumerable
                .Range(0, availableWeeks)
                .Where(index =>
                    sessionsPerWeek[index] < weeklyDates[index].Count)
                .OrderBy(index =>
                    sessionsPerWeek[index] >= recommendedSessionsPerWeek
                        ? 1 : 0)
                .ThenBy(index => sessionsPerWeek[index])
                .ThenBy(index => index)
                .FirstOrDefault(-1);

            if (selectedWeek < 0)
            {
                throw new InvalidOperationException(
                    "Unable to distribute the required sessions " +
                    "within the selected training period.");
            }

            sessionsPerWeek[selectedWeek]++;
        }

        // 9. SELECT SESSION DATES

        var sessionDates = new List<DateOnly>();

        for (var weekIndex = 0;
             weekIndex < weeklyDates.Count;
             weekIndex++)
        {
            var selectedCount = sessionsPerWeek[weekIndex];

            sessionDates.AddRange(
                weeklyDates[weekIndex].Take(selectedCount));
        }

        sessionDates = sessionDates
            .OrderBy(date => date)
            .ToList();

        // 10. GENERATE SESSION PREVIEW

        var sessions = new List<TrainingSession>();

        decimal accumulatedHours = 0m;

        foreach (var date in sessionDates)
        {
            if (accumulatedHours >= requiredHours)
                break;

            var remainingHours =
                requiredHours - accumulatedHours;

            var sessionDuration = decimal.Round(
                Math.Min(dailyTrainingHours, remainingHours),
                2,
                MidpointRounding.AwayFromZero);

            // Include break time in the clock duration.
            // The final session may be shorter than the others.

            var elapsedHours = Math.Min(
                clockHours,
                sessionDuration + batch.BreakHours);

            var sessionEndTime = request.StartTime.AddHours(
                (double)elapsedHours);

            var session = new TrainingSession
            {
                Id = Guid.NewGuid(),

                TrainingBatchId = batch.Id,

                SessionNumber = sessions.Count + 1,

                SessionDate = DateTime.SpecifyKind(
                    date.ToDateTime(request.StartTime),
                    DateTimeKind.Utc),

                StartTime = request.StartTime,

                EndTime = sessionEndTime,

                DurationHours = sessionDuration,

                Status = TrainingSessionStatus.Scheduled
            };

            sessions.Add(session);

            accumulatedHours += sessionDuration;
        }

        // 11. FINAL VALIDATION

        accumulatedHours = decimal.Round(
            accumulatedHours,
            2,
            MidpointRounding.AwayFromZero);

        if (accumulatedHours != requiredHours)
        {
            throw new InvalidOperationException(
                $"Unable to generate the complete training schedule. " +
                $"Generated {accumulatedHours:0.##} hours out of " +
                $"{requiredHours:0.##} required hours.");
        }

        // PREVIEW ONLY

        return sessions
            .OrderBy(x => x.SessionNumber)
            .Select(MapToDto)
            .ToList();
    }

    // ============================================================
    // VALIDATE TRAINING BATCH
    // ============================================================

    private static void ValidateBatch(TrainingBatch batch)
    {
        if (batch.TrainingProgram is null)
            throw new InvalidOperationException(
                "Training program associated with this batch was not found.");

        if (batch.TrainingProgram.DurationHours <= 0)
            throw new InvalidOperationException(
                "Training program duration must be greater than zero.");

        if (batch.EndDate < batch.StartDate)
            throw new InvalidOperationException(
                "Training end date cannot be earlier than start date.");

        if (batch.StartTime.HasValue &&
            batch.EndTime.HasValue &&
            batch.EndTime <= batch.StartTime)
        {
            throw new InvalidOperationException(
                "Training end time must be later than start time.");
        }

        if (batch.BreakHours < 0)
            throw new InvalidOperationException(
                "Break hours cannot be negative.");
    }

    // ============================================================
    // CALCULATE AVAILABLE WEEKS
    // ============================================================

    private static int CalculateAvailableWeeks(
        DateOnly startDate,
        DateOnly endDate)
    {
        var totalDays =
            endDate.DayNumber -
            startDate.DayNumber + 1;

        return Math.Max(
            1,
            (int)Math.Ceiling(totalDays / 7.0));
    }

    // ============================================================
    // GET AVAILABLE TRAINING DAYS
    // ============================================================

    private static List<DateOnly> GetAvailableTrainingDays(
        DateOnly startDate,
        DateOnly endDate,
        bool includeWeekends)
    {
        var dates = new List<DateOnly>();

        for (var date = startDate;
             date <= endDate;
             date = date.AddDays(1))
        {
            if (!includeWeekends &&
                (date.DayOfWeek == DayOfWeek.Saturday ||
                 date.DayOfWeek == DayOfWeek.Sunday))
            {
                continue;
            }

            dates.Add(date);
        }

        return dates;
    }

    // ============================================================
    // CALCULATE RECOMMENDATION
    // ============================================================

    private static (
        int SessionsPerWeek,
        decimal HoursPerSession,
        decimal WeeklyHours,
        int SessionCount
    ) CalculateRecommendation(
        decimal requiredHours,
        int availableDays,
        int availableWeeks)
    {
        var candidates = new List<ScheduleCandidate>();

        for (var sessionsPerWeek = 1;
             sessionsPerWeek <= 7;
             sessionsPerWeek++)
        {
            var estimatedSessionCount =
                sessionsPerWeek * availableWeeks;

            estimatedSessionCount = Math.Min(
                estimatedSessionCount,
                availableDays);

            if (estimatedSessionCount <= 0)
                continue;

            var hoursPerSession =
                requiredHours / estimatedSessionCount;

            if (hoursPerSession < 2m ||
                hoursPerSession > 8m)
            {
                continue;
            }

            var weeklyHours =
                hoursPerSession * sessionsPerWeek;

            var durationScore =
                CalculateDurationScore(hoursPerSession);

            var frequencyScore =
                sessionsPerWeek * 0.10;

            var totalScore =
                durationScore + frequencyScore;

            candidates.Add(
                new ScheduleCandidate(
                    SessionsPerWeek: sessionsPerWeek,
                    HoursPerSession: hoursPerSession,
                    WeeklyHours: weeklyHours,
                    SessionCount: estimatedSessionCount,
                    Score: totalScore));
        }

        if (candidates.Count == 0)
        {
            var sessionCount = Math.Min(
                availableDays,
                Math.Max(
                    1,
                    (int)Math.Ceiling(requiredHours / 8m)));

            var sessionsPerWeek = Math.Max(
                1,
                (int)Math.Ceiling(
                    (double)sessionCount / availableWeeks));

            sessionsPerWeek = Math.Min(
                sessionsPerWeek,
                7);

            var hoursPerSession =
                requiredHours / sessionCount;

            return (
                sessionsPerWeek,

                decimal.Round(
                    hoursPerSession,
                    2,
                    MidpointRounding.AwayFromZero),

                decimal.Round(
                    hoursPerSession * sessionsPerWeek,
                    2,
                    MidpointRounding.AwayFromZero),

                sessionCount);
        }

        var best = candidates
            .OrderBy(x => x.Score)
            .First();

        return (
            best.SessionsPerWeek,

            decimal.Round(
                best.HoursPerSession,
                2,
                MidpointRounding.AwayFromZero),

            decimal.Round(
                best.WeeklyHours,
                2,
                MidpointRounding.AwayFromZero),

            best.SessionCount);
    }

    // ============================================================
    // SCORE SESSION DURATION
    // ============================================================

    private static double CalculateDurationScore(decimal hours)
    {
        if (hours >= 4m && hours <= 6m)
            return 0;

        if (hours < 4m)
            return (double)(4m - hours);

        return (double)(hours - 6m);
    }

    // ============================================================
    // SELECT SESSION DATES
    // ============================================================

    private static List<DateOnly> SelectSessionDates(
        List<DateOnly> availableDays,
        int sessionsPerWeek)
    {
        if (availableDays.Count == 0)
            return [];

        var result = new List<DateOnly>();

        var weeks = availableDays
            .GroupBy(GetWeekKey)
            .OrderBy(group => group.Key)
            .ToList();

        foreach (var week in weeks)
        {
            var days = week
                .OrderBy(x => x)
                .ToList();

            if (days.Count == 0)
                continue;

            var count = Math.Min(
                sessionsPerWeek,
                days.Count);

            if (count == 1)
            {
                result.Add(days[0]);
                continue;
            }

            for (var i = 0; i < count; i++)
            {
                var index = (int)Math.Round(
                    i * (days.Count - 1.0) / (count - 1),
                    MidpointRounding.AwayFromZero);

                index = Math.Clamp(
                    index,
                    0,
                    days.Count - 1);

                var selectedDate = days[index];

                if (!result.Contains(selectedDate))
                    result.Add(selectedDate);
            }
        }

        return result
            .OrderBy(x => x)
            .ToList();
    }

    // ============================================================
    // WEEK KEY
    // ============================================================

    private static int GetWeekKey(DateOnly date)
    {
        var difference = date.DayOfWeek switch
        {
            DayOfWeek.Monday => 0,
            DayOfWeek.Tuesday => -1,
            DayOfWeek.Wednesday => -2,
            DayOfWeek.Thursday => -3,
            DayOfWeek.Friday => -4,
            DayOfWeek.Saturday => -5,
            DayOfWeek.Sunday => -6,
            _ => 0
        };

        var monday = date.AddDays(difference);

        return monday.DayNumber;
    }

    // ============================================================
    // DAILY TRAINING HOURS
    // ============================================================

    private static decimal CalculateDailyTrainingHours(
        TimeOnly startTime,
        TimeOnly endTime,
        decimal breakHours)
    {
        var clockHours = (decimal)(
            endTime.ToTimeSpan() -
            startTime.ToTimeSpan()).TotalHours;

        var trainingHours = clockHours - breakHours;

        return decimal.Round(
            trainingHours,
            2,
            MidpointRounding.AwayFromZero);
    }

    // ============================================================
    // MAP ENTITY TO DTO
    // ============================================================

    private static TrainingSessionDto MapToDto(
        TrainingSession session)
    {
        return new TrainingSessionDto
        {
            Id = session.Id,

            TrainingBatchId = session.TrainingBatchId,

            SessionNumber = session.SessionNumber,

            SessionDate = DateOnly.FromDateTime(
                session.SessionDate),

            StartTime = session.StartTime,

            EndTime = session.EndTime,

            DurationHours = session.DurationHours,

            Status = session.Status
        };
    }

    // ============================================================
    // INTERNAL RECORD
    // ============================================================

    private record ScheduleCandidate(
        int SessionsPerWeek,
        decimal HoursPerSession,
        decimal WeeklyHours,
        int SessionCount,
        double Score);

    // ============================================================
    // GET SAVED TRAINING SCHEDULE
    // ============================================================

    public async Task<IReadOnlyList<TrainingSessionDto>>
        GetScheduleAsync(Guid trainingBatchId)
    {
        var cacheKey = GetScheduleCacheKey(trainingBatchId);

        if (_cacheService.TryGet<IReadOnlyList<TrainingSessionDto>>(
                cacheKey, out var cached) &&
            cached is not null)
        {
            return cached;
        }

        var batchExists = await _context.TrainingBatches
            .AsNoTracking()
            .AnyAsync(x => x.Id == trainingBatchId);

        if (!batchExists)
            throw new KeyNotFoundException("Training batch not found.");

        var sessions = await _context.TrainingSessions
            .AsNoTracking()
            .Where(x => x.TrainingBatchId == trainingBatchId)
            .OrderBy(x => x.SessionNumber)
            .ToListAsync();

        var result = sessions
            .Select(MapToDto)
            .ToList();

        _cacheService.Set<IReadOnlyList<TrainingSessionDto>>(
            cacheKey,
            result,
            ScheduleCacheDuration);

        return result;
    }

    // ============================================================
    // APPROVE TRAINING SCHEDULE
    // ============================================================

    public async Task ApproveScheduleAsync(
        Guid trainingBatchId,
        IReadOnlyList<TrainingSessionDto> sessions)
    {
        var batch = await _context.TrainingBatches
            .Include(x => x.TrainingSessions)
            .FirstOrDefaultAsync(x => x.Id == trainingBatchId);

        if (batch is null)
            throw new KeyNotFoundException("Training batch not found.");

        if (sessions is null || sessions.Count == 0)
            throw new InvalidOperationException(
                "Cannot approve a training schedule with no sessions.");

        if (batch.ScheduleStatus == TrainingScheduleStatus.Approved)
            throw new InvalidOperationException(
                "Training schedule has already been approved.");

        var orderedSessions = sessions
            .OrderBy(x => x.SessionNumber)
            .ToList();

        if (orderedSessions.Any(x =>
                x.SessionNumber <= 0 ||
                x.DurationHours <= 0 ||
                x.EndTime <= x.StartTime))
        {
            throw new InvalidOperationException(
                "The schedule contains an invalid session.");
        }

        if (orderedSessions
            .Select(x => x.SessionNumber)
            .Distinct()
            .Count() != orderedSessions.Count)
        {
            throw new InvalidOperationException(
                "Session numbers must be unique.");
        }

        if (batch.TrainingSessions.Any())
        {
            _context.TrainingSessions.RemoveRange(
                batch.TrainingSessions);
        }

        var approvedSessions = orderedSessions
            .Select(x => new TrainingSession
            {
                Id = Guid.NewGuid(),

                TrainingBatchId = batch.Id,

                SessionNumber = x.SessionNumber,

                SessionDate = DateTime.SpecifyKind(
                    x.SessionDate.ToDateTime(x.StartTime),
                    DateTimeKind.Utc),

                StartTime = x.StartTime,

                EndTime = x.EndTime,

                DurationHours = x.DurationHours,

                Status = TrainingSessionStatus.Scheduled
            })
            .ToList();

        await _context.TrainingSessions
            .AddRangeAsync(approvedSessions);

        batch.ScheduleStatus =
            TrainingScheduleStatus.Approved;

        await _context.SaveChangesAsync();

        InvalidateScheduleCache(trainingBatchId);
    }

    // ============================================================
    // GET PARTICIPANT TRAINING SCHEDULE
    // ============================================================

    public async Task<IReadOnlyList<TrainingSessionDto>>
        GetParticipantScheduleAsync(
            Guid trainingBatchId,
            Guid participantUserId)
    {
        var isEnrolled = await _context.Enrollments
            .AsNoTracking()
            .AnyAsync(x =>
                x.TrainingBatchId == trainingBatchId &&
                x.ParticipantProfile.UserId == participantUserId &&
                x.Status == EnrollmentStatus.Approved);

        if (!isEnrolled)
        {
            throw new UnauthorizedAccessException(
                "You are not enrolled in this training batch.");
        }

        var cacheKey = GetParticipantScheduleCacheKey(
            trainingBatchId,
            participantUserId);

        if (_cacheService.TryGet<IReadOnlyList<TrainingSessionDto>>(
                cacheKey, out var cached) &&
            cached is not null)
        {
            return cached;
        }

        var sessions = await _context.TrainingSessions
            .AsNoTracking()
            .Where(x => x.TrainingBatchId == trainingBatchId)
            .OrderBy(x => x.SessionNumber)
            .ToListAsync();

        var result = sessions
            .Select(MapToDto)
            .ToList();

        _cacheService.Set<IReadOnlyList<TrainingSessionDto>>(
            cacheKey,
            result,
            ScheduleCacheDuration);

        return result;
    }

    // ============================================================
    // CREATE MANUAL TRAINING SCHEDULE
    // ============================================================

    public async Task<IReadOnlyList<TrainingSessionDto>>
        CreateManualScheduleAsync(
            CreateManualTrainingScheduleRequest request)
    {
        if (request.Sessions is null ||
            request.Sessions.Count == 0)
        {
            throw new ArgumentException(
                "At least one training session is required.");
        }

        var batch = await _context.TrainingBatches
            .Include(x => x.TrainingProgram)
            .Include(x => x.TrainingSessions)
            .FirstOrDefaultAsync(
                x => x.Id == request.TrainingBatchId);

        if (batch is null)
            throw new KeyNotFoundException("Training batch not found.");

        ValidateBatch(batch);

        if (batch.ScheduleStatus == TrainingScheduleStatus.Approved)
        {
            throw new InvalidOperationException(
                "The schedule is already approved. " +
                "Use the schedule revision workflow.");
        }

        if (batch.TrainingSessions.Any())
        {
            throw new InvalidOperationException(
                "This batch already has saved training sessions. " +
                "Use the existing schedule revision workflow instead of creating duplicates.");
        }

        var batchStart = DateOnly.FromDateTime(batch.StartDate);
        var batchEnd = DateOnly.FromDateTime(batch.EndDate);

        var ordered = request.Sessions
            .OrderBy(x => x.SessionDate)
            .ThenBy(x => x.StartTime)
            .ToList();

        if (ordered.Any(x =>
                x.SessionNumber <= 0 ||
                x.DurationHours <= 0 ||
                x.EndTime <= x.StartTime))
        {
            throw new ArgumentException(
                "Each session must have a valid session number, " +
                "duration, start time, and end time.");
        }

        if (ordered.Any(x =>
                x.SessionDate < batchStart ||
                x.SessionDate > batchEnd))
        {
            throw new ArgumentException(
                "Every session date must be within the training batch period.");
        }

        if (ordered.Select(x => x.SessionNumber).Distinct().Count()
            != ordered.Count)
        {
            throw new ArgumentException(
                "Session numbers must be unique.");
        }

        // Validate session durations and overlapping times.

        for (var i = 0; i < ordered.Count; i++)
        {
            var current = ordered[i];

            var actualHours = (decimal)(
                current.EndTime.ToTimeSpan() -
                current.StartTime.ToTimeSpan()).TotalHours;

            actualHours = decimal.Round(
                actualHours,
                2,
                MidpointRounding.AwayFromZero);

            if (current.DurationHours != actualHours)
            {
                throw new ArgumentException(
                    $"Session {current.SessionNumber} duration " +
                    "must match its start and end times.");
            }

            for (var j = i + 1; j < ordered.Count; j++)
            {
                var other = ordered[j];

                if (other.SessionDate != current.SessionDate)
                    break;

                if (current.StartTime < other.EndTime &&
                    other.StartTime < current.EndTime)
                {
                    throw new ArgumentException(
                        $"Sessions {current.SessionNumber} and " +
                        $"{other.SessionNumber} overlap.");
                }
            }
        }

        var totalHours = decimal.Round(
            ordered.Sum(x => x.DurationHours),
            2,
            MidpointRounding.AwayFromZero);

        var requiredHours = decimal.Round(
            (decimal)batch.TrainingProgram.DurationHours,
            2,
            MidpointRounding.AwayFromZero);

        if (totalHours != requiredHours)
        {
            throw new ArgumentException(
                $"The sessions total {totalHours:0.##} hours, " +
                $"but the training program requires " +
                $"{requiredHours:0.##} hours.");
        }

        var entities = ordered
            .Select(x => new TrainingSession
            {
                Id = Guid.NewGuid(),

                TrainingBatchId = batch.Id,

                SessionNumber = x.SessionNumber,

                SessionDate = DateTime.SpecifyKind(
                    x.SessionDate.ToDateTime(x.StartTime),
                    DateTimeKind.Utc),

                StartTime = x.StartTime,

                EndTime = x.EndTime,

                DurationHours = x.DurationHours,

                Status = TrainingSessionStatus.Scheduled
            })
            .ToList();

        await using var transaction =
            await _context.Database.BeginTransactionAsync();

        try
        {
            await _context.TrainingSessions.AddRangeAsync(entities);

            await _context.SaveChangesAsync();

            await transaction.CommitAsync();
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }

        InvalidateScheduleCache(batch.Id);

        return entities
            .OrderBy(x => x.SessionNumber)
            .Select(MapToDto)
            .ToList();
    }
}
