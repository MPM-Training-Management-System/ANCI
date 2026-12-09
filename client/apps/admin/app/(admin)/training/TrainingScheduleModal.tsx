
"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import type {
  TrainingBatch,
  TrainingScheduleRecommendation,
  GenerateTrainingScheduleRequest,
  CreateManualTrainingScheduleRequest,
  TrainingSession,
  TrainingDay,
} from "@repo/types";

import { Button } from "@repo/ui/index";

type ManualSessionInput =
  CreateManualTrainingScheduleRequest["sessions"][number];

type ScheduleMode = "automatic" | "manual";

type TrainingScheduleModalProps = {
  batch: TrainingBatch | null;
  recommendation: TrainingScheduleRecommendation | null;

  sessions: TrainingSession[];
  generatedSessions: TrainingSession[];

  isLoading: boolean;
  isGenerating: boolean;
  isCreatingManualSchedule: boolean;

  error: string | null;

  onLoadRecommendation: (
    trainingBatchId: string,
  ) => Promise<TrainingScheduleRecommendation | null>;

  onGenerate: (
    trainingBatchId: string,
    request: GenerateTrainingScheduleRequest,
  ) => Promise<TrainingSession[] | null>;

  onCreateManual: (
    trainingBatchId: string,
    request: CreateManualTrainingScheduleRequest,
  ) => Promise<TrainingSession[] | null>;

  onGetSchedule: (
    trainingBatchId: string,
  ) => Promise<TrainingSession[] | null>;

  onApprove: (
    trainingBatchId: string,
    sessions: TrainingSession[],
  ) => Promise<boolean>;

  onClose: () => void;
};

const TRAINING_DAYS: {
  label: string;
  value: TrainingDay;
  weekend: boolean;
}[] = [
  { label: "Monday", value: "Monday", weekend: false },
  { label: "Tuesday", value: "Tuesday", weekend: false },
  { label: "Wednesday", value: "Wednesday", weekend: false },
  { label: "Thursday", value: "Thursday", weekend: false },
  { label: "Friday", value: "Friday", weekend: false },
  { label: "Saturday", value: "Saturday", weekend: true },
  { label: "Sunday", value: "Sunday", weekend: true },
];

function formatDate(value: string | undefined | null) {
  if (!value) return "-";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value.slice(0, 10);
  }

  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatTime(value: string | undefined | null) {
  if (!value) return "-";

  return value.length >= 5 ? value.slice(0, 5) : value;
}

function calculateDurationHours(
  startTime: string,
  endTime: string,
): number {
  if (!startTime || !endTime) return 0;

  const [startHour, startMinute] = startTime.split(":").map(Number);
  const [endHour, endMinute] = endTime.split(":").map(Number);

  const startMinutes = startHour * 60 + startMinute;
  const endMinutes = endHour * 60 + endMinute;

  if (
    !Number.isFinite(startMinutes) ||
    !Number.isFinite(endMinutes) ||
    endMinutes <= startMinutes
  ) {
    return 0;
  }

  return Number(((endMinutes - startMinutes) / 60).toFixed(2));
}

function createEmptyManualSession(
  sessionNumber: number,
): ManualSessionInput {
  return {
    sessionNumber,
    sessionDate: "",
    startTime: "08:00:00",
    endTime: "17:00:00",
    durationHours: 9,
  };
}

export default function TrainingScheduleModal({
  batch,
  recommendation,
  sessions,
  generatedSessions,
  isLoading,
  isGenerating,
  isCreatingManualSchedule,
  error,
  onLoadRecommendation,
  onGenerate,
  onCreateManual,
  onGetSchedule,
  onApprove,
  onClose,
}: TrainingScheduleModalProps) {
  const [mode, setMode] = useState<ScheduleMode>("automatic");

  // Normalize incoming props.
  const savedSessions = Array.isArray(sessions) ? sessions : [];
  const incomingPreview = Array.isArray(generatedSessions)
    ? generatedSessions
    : [];

  // Keep the generated preview locally.
  const [localGeneratedSessions, setLocalGeneratedSessions] =
    useState<TrainingSession[]>([]);

  // Keep the saved sessions locally after manual creation or approval.
  const [localSavedSessions, setLocalSavedSessions] =
    useState<TrainingSession[]>([]);

  // Automatic schedule settings.
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("17:00");

  const [trainingDays, setTrainingDays] = useState<TrainingDay[]>([
    "Thursday",
  ]);

  // Manual schedule settings.
  const [manualSessions, setManualSessions] = useState<
    ManualSessionInput[]
  >([createEmptyManualSession(1)]);

  // Confirmation states.
  const [confirmManualSave, setConfirmManualSave] = useState(false);
  const [confirmApprove, setConfirmApprove] = useState(false);

  // UI states.
  const [isApproving, setIsApproving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [localSuccess, setLocalSuccess] = useState<string | null>(null);

  // Sync saved sessions from the parent.
  useEffect(() => {
    setLocalSavedSessions(savedSessions);
  }, [sessions]);

  // Sync generated sessions from the parent.
  useEffect(() => {
    if (incomingPreview.length > 0) {
      setLocalGeneratedSessions(incomingPreview);
    }
  }, [generatedSessions]);

  // Load recommendation and saved schedule when the batch changes.
  useEffect(() => {
    if (!batch?.id) return;

    setLocalGeneratedSessions([]);
    setLocalError(null);
    setLocalSuccess(null);
    setConfirmApprove(false);

    void onLoadRecommendation(batch.id);

    void onGetSchedule(batch.id).then((result) => {
      if (result) {
        setLocalSavedSessions(result);
      }
    });
  }, [batch?.id]);

  if (!batch) return null;

  // =========================================================
  // DERIVED DATA
  // =========================================================

  const hasExistingSessions = localSavedSessions.length > 0;

  const previewSessions = localGeneratedSessions.length > 0
    ? localGeneratedSessions
    : incomingPreview;

  const hasGeneratedSessions = previewSessions.length > 0;

  const displayedSessions = hasGeneratedSessions
    ? previewSessions
    : localSavedSessions;

  const sessionsToApprove = displayedSessions;

  const isWeekendSelected = trainingDays.some(
    (day) => day === "Saturday" || day === "Sunday",
  );

  const manualTotalHours = manualSessions.reduce(
    (total, session) => total + (session.durationHours || 0),
    0,
  );

  const displayedTotalHours = displayedSessions.reduce(
    (total, session) => total + (session.durationHours || 0),
    0,
  );

  // =========================================================
  // TRAINING DAY SELECTION
  // =========================================================

  const handleTrainingDayToggle = (day: TrainingDay) => {
    setTrainingDays((current) => {
      if (current.includes(day)) {
        return current.filter((item) => item !== day);
      }

      return [...current, day];
    });

    setLocalError(null);
    setLocalSuccess(null);
    setConfirmApprove(false);
  };

  // =========================================================
  // AUTOMATIC SCHEDULE GENERATION
  // =========================================================

  const handleGenerate = async () => {
    setLocalError(null);
    setLocalSuccess(null);
    setConfirmApprove(false);

    // Remove the previous preview before generating again.
    setLocalGeneratedSessions([]);

    if (trainingDays.length === 0) {
      setLocalError("Select at least one training day.");
      return;
    }

    if (!startTime || !endTime || endTime <= startTime) {
      setLocalError("End time must be later than start time.");
      return;
    }

    const dailyHours = calculateDurationHours(
      startTime,
      endTime,
    );

    if (dailyHours <= 0) {
      setLocalError("Please provide a valid training duration.");
      return;
    }

    const request: GenerateTrainingScheduleRequest = {
      startTime: `${startTime}:00`,
      endTime: `${endTime}:00`,
      includeWeekends: isWeekendSelected,
      trainingDays,
    };

    try {
      const result = await onGenerate(batch.id, request);

      if (!result || result.length === 0) {
        setLocalError(
          "No sessions were generated. Please check the training dates, selected days, and required hours.",
        );
        return;
      }

      // Store the generated sessions locally.
      setLocalGeneratedSessions(result);

      setLocalSuccess(
        `${result.length} training sessions generated successfully. Review the preview below and approve the schedule when ready.`,
      );

      setConfirmApprove(false);
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : "Failed to generate the training schedule.",
      );
    }
  };

  // =========================================================
  // MANUAL SESSION MANAGEMENT
  // =========================================================

  const updateManualSession = (
    index: number,
    updates: Partial<ManualSessionInput>,
  ) => {
    setManualSessions((current) =>
      current.map((session, currentIndex) => {
        if (currentIndex !== index) return session;

        const updated = { ...session, ...updates };

        if (updates.startTime || updates.endTime) {
          updated.durationHours = calculateDurationHours(
            updated.startTime.slice(0, 5),
            updated.endTime.slice(0, 5),
          );
        }

        return updated;
      }),
    );

    setLocalError(null);
    setLocalSuccess(null);
    setConfirmManualSave(false);
  };

  const handleAddManualSession = () => {
    setManualSessions((current) => [
      ...current,
      createEmptyManualSession(current.length + 1),
    ]);

    setLocalError(null);
    setConfirmManualSave(false);
  };

  const handleRemoveManualSession = (index: number) => {
    setManualSessions((current) =>
      current
        .filter((_, currentIndex) => currentIndex !== index)
        .map((session, currentIndex) => ({
          ...session,
          sessionNumber: currentIndex + 1,
        })),
    );

    setLocalError(null);
    setConfirmManualSave(false);
  };

  // =========================================================
  // MANUAL SCHEDULE VALIDATION
  // =========================================================

  const validateManualSchedule = (): boolean => {
    if (hasExistingSessions) {
      setLocalError(
        "Sessions already exist for this batch. Manual schedule creation is only available before sessions are saved.",
      );
      return false;
    }

    if (manualSessions.length === 0) {
      setLocalError("Add at least one training session.");
      return false;
    }

    const seenDates = new Set<string>();

    for (const session of manualSessions) {
      if (!session.sessionDate) {
        setLocalError(
          `Select a date for Session ${session.sessionNumber}.`,
        );
        return false;
      }

      if (!session.startTime || !session.endTime) {
        setLocalError(
          `Select the start and end times for Session ${session.sessionNumber}.`,
        );
        return false;
      }

      if (session.endTime <= session.startTime) {
        setLocalError(
          `End time must be later than start time for Session ${session.sessionNumber}.`,
        );
        return false;
      }

      const calculatedHours = calculateDurationHours(
        session.startTime.slice(0, 5),
        session.endTime.slice(0, 5),
      );

      if (calculatedHours <= 0) {
        setLocalError(
          `Session ${session.sessionNumber} must have a valid duration.`,
        );
        return false;
      }

      if (seenDates.has(session.sessionDate)) {
        setLocalError(
          `Multiple sessions are scheduled on ${formatDate(session.sessionDate)}. Please review the dates.`,
        );
        return false;
      }

      seenDates.add(session.sessionDate);
    }

    const totalRequiredHours = recommendation?.requiredHours;

    if (
      totalRequiredHours != null &&
      Math.abs(manualTotalHours - totalRequiredHours) > 0.01
    ) {
      setLocalError(
        `Your manual schedule totals ${manualTotalHours.toFixed(2)} hours, but this batch requires ${totalRequiredHours} hours. Adjust the session durations before saving.`,
      );
      return false;
    }

    return true;
  };

  // =========================================================
  // CREATE MANUAL SCHEDULE
  // =========================================================

  const handleCreateManual = async () => {
    setLocalError(null);
    setLocalSuccess(null);

    if (!validateManualSchedule()) {
      setConfirmManualSave(false);
      return;
    }

    if (!confirmManualSave) {
      setConfirmManualSave(true);
      return;
    }

    const request: CreateManualTrainingScheduleRequest = {
      trainingBatchId: batch.id,
      sessions: manualSessions.map((session, index) => ({
        ...session,
        sessionNumber: index + 1,
        startTime: `${session.startTime.slice(0, 5)}:00`,
        endTime: `${session.endTime.slice(0, 5)}:00`,
        durationHours: calculateDurationHours(
          session.startTime.slice(0, 5),
          session.endTime.slice(0, 5),
        ),
      })),
    };

    try {
      const createdSessions = await onCreateManual(
        batch.id,
        request,
      );

      if (!createdSessions || createdSessions.length === 0) {
        setLocalError("Failed to create the manual schedule.");
        return;
      }

      setLocalSavedSessions(createdSessions);
      setLocalGeneratedSessions([]);
      setConfirmManualSave(false);

      setLocalSuccess(
        "Manual schedule saved successfully. Review the sessions and approve the schedule when ready.",
      );
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : "Failed to save the manual schedule.",
      );
    }
  };

  // =========================================================
  // APPROVE SCHEDULE
  // =========================================================

  const handleApprove = async () => {
    setLocalError(null);
    setLocalSuccess(null);

    if (sessionsToApprove.length === 0) {
      setLocalError("Generate or create a schedule first.");
      return;
    }

    if (!confirmApprove) {
      setConfirmApprove(true);
      return;
    }

    setIsApproving(true);

    try {
      const success = await onApprove(
        batch.id,
        sessionsToApprove,
      );

      if (!success) {
        setLocalError("Failed to approve the training schedule.");
        return;
      }

      setConfirmApprove(false);
      setLocalGeneratedSessions([]);

      // Refresh saved sessions after approval.
      const refreshedSessions = await onGetSchedule(batch.id);

      if (refreshedSessions) {
        setLocalSavedSessions(refreshedSessions);
      }

      setLocalSuccess(
        "Training schedule approved successfully.",
      );
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : "Failed to approve the training schedule.",
      );
    } finally {
      setIsApproving(false);
    }
  };

  // =========================================================
  // UI
  // =========================================================

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3 sm:p-6">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">

        {/* HEADER */}
        <div className="flex shrink-0 items-start justify-between border-b border-[#e7e9ec] px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-gray-400">
              Training Schedule
            </p>

            <h2 className="mt-1 truncate text-lg font-bold text-[#17191c] sm:text-xl">
              {batch.batchCode}
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              {batch.programName}
            </p>
          </div>

          <Button
            variant="outline"
            onClick={onClose}
            aria-label="Close schedule modal"
            className="ml-3 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gray-100 text-lg text-gray-500 transition hover:bg-gray-200"
          >
            ×
          </Button>
        </div>

        {/* BODY */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="space-y-5">

            {/* ERRORS */}
            {(error || localError) && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                {localError || error}
              </div>
            )}

            {/* SUCCESS */}
            {localSuccess && (
              <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-xs text-green-700">
                {localSuccess}
              </div>
            )}

            {/* RECOMMENDATION */}
            <section className="rounded-2xl border border-[#e7e9ec] p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="text-sm font-bold text-gray-800">
                    Schedule Recommendation
                  </h3>

                  <p className="mt-1 text-xs text-gray-500">
                    Review the required training hours and available
                    training period.
                  </p>
                </div>

                {isLoading && (
                  <span className="text-[10px] font-semibold text-gray-400">
                    Loading...
                  </span>
                )}
              </div>

              {recommendation ? (
                <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <InfoCard
                    label="Required Hours"
                    value={`${recommendation.requiredHours} hrs`}
                  />

                  <InfoCard
                    label="Available Weeks"
                    value={String(recommendation.availableWeeks)}
                  />

                  <InfoCard
                    label="Recommended Sessions / Week"
                    value={String(recommendation.recommendedSessionsPerWeek)}
                  />

                  <InfoCard
                    label="Hours / Session"
                    value={`${recommendation.recommendedHoursPerSession} hrs`}
                  />

                  <InfoCard
                    label="Weekly Hours"
                    value={`${recommendation.estimatedWeeklyHours} hrs`}
                  />

                  <InfoCard
                    label="Estimated Sessions"
                    value={String(recommendation.estimatedSessionCount)}
                  />

                  <InfoCard
                    label="Start Date"
                    value={formatDate(recommendation.startDate)}
                  />

                  <InfoCard
                    label="End Date"
                    value={formatDate(recommendation.endDate)}
                  />
                </div>
              ) : (
                <div className="mt-4 rounded-xl bg-gray-50 p-5 text-center text-xs text-gray-500">
                  No schedule recommendation available.
                </div>
              )}
            </section>

            {/* MODE SELECTOR */}
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-gray-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("automatic");
                  setLocalError(null);
                  setLocalSuccess(null);
                  setConfirmManualSave(false);
                  setConfirmApprove(false);
                }}
                className={`rounded-lg px-4 py-3 text-xs font-semibold transition ${
                  mode === "automatic"
                    ? "bg-white text-gray-900 shadow-sm"
                    : "text-gray-500 hover:text-gray-800"
                }`}
              >
                Automatic Schedule
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode("manual");
                  setLocalError(null);
                  setLocalSuccess(null);
                  setConfirmManualSave(false);
                  setConfirmApprove(false);
                }}
                className={`rounded-lg px-4 py-3 text-xs font-semibold transition ${
                  mode === "manual"
                    ? "bg-white text-gray-900 shadow-sm"
                    : "text-gray-500 hover:text-gray-800"
                }`}
              >
                Manual Schedule
              </button>
            </div>

            {/* AUTOMATIC SCHEDULE */}
            {mode === "automatic" && (
              <section className="rounded-2xl border border-[#e7e9ec] p-4 sm:p-5">
                <div>
                  <h3 className="text-sm font-bold text-gray-800">
                    Generate Automatic Schedule
                  </h3>

                  <p className="mt-1 text-xs text-gray-500">
                    Select your training days and daily training hours.
                    The system will calculate the required sessions
                    based on the batch duration and required hours.
                  </p>
                </div>

                {/* TRAINING DAYS */}
                <div className="mt-5">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-gray-500">
                      Select Training Days
                    </p>

                    <span className="text-[10px] text-gray-400">
                      {trainingDays.length} selected
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                    {TRAINING_DAYS.map((day) => {
                      const selected = trainingDays.includes(day.value);

                      return (
                        <button
                          key={day.value}
                          type="button"
                          onClick={() => handleTrainingDayToggle(day.value)}
                          disabled={isGenerating}
                          className={`rounded-xl border px-3 py-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                            selected
                              ? "border-[#002b5c] bg-[#002b5c] text-white"
                              : "border-[#e7e9ec] bg-white text-gray-600 hover:bg-gray-50"
                          }`}
                        >
                          {day.label}

                          {day.weekend && (
                            <span
                              className={`mt-1 block text-[9px] ${
                                selected ? "text-blue-100" : "text-gray-400"
                              }`}
                            >
                              Weekend
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* TIME SETTINGS */}
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Daily Start Time">
                    <input
                      type="time"
                      value={startTime}
                      disabled={isGenerating}
                      onChange={(event) => {
                        setStartTime(event.target.value);
                        setLocalError(null);
                      }}
                      className="input"
                    />
                  </Field>

                  <Field label="Daily End Time">
                    <input
                      type="time"
                      value={endTime}
                      disabled={isGenerating}
                      onChange={(event) => {
                        setEndTime(event.target.value);
                        setLocalError(null);
                      }}
                      className="input"
                    />
                  </Field>
                </div>

                {/* SCHEDULE INFORMATION */}
                <div className="mt-4 rounded-xl bg-gray-50 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-gray-400">
                    Selected Schedule
                  </p>

                  <p className="mt-1 text-xs font-semibold text-gray-700">
                    {trainingDays.length > 0
                      ? TRAINING_DAYS
                          .filter((day) => trainingDays.includes(day.value))
                          .map((day) => day.label)
                          .join(", ")
                      : "No training days selected"}
                  </p>

                  <p className="mt-1 text-[10px] text-gray-500">
                    {startTime} - {endTime}
                  </p>

                  <p className="mt-1 text-[10px] text-gray-500">
                    Weekend sessions: {isWeekendSelected ? "Included" : "Not included"}
                  </p>
                </div>

                <div className="mt-4 flex justify-end">
                  <Button
                    disabled={
                      isGenerating ||
                      trainingDays.length === 0 ||
                      !startTime ||
                      !endTime
                    }
                    onClick={() => void handleGenerate()}
                    className="rounded-xl bg-[#191c1e] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isGenerating ? "Generating..." : "Generate Schedule"}
                  </Button>
                </div>

                <p className="mt-3 text-[10px] leading-5 text-gray-500">
                  Generating a schedule only creates a preview. No sessions
                  are saved until the schedule is approved.
                </p>
              </section>
            )}

            {/* MANUAL SCHEDULE */}
            {mode === "manual" && (
              <section className="rounded-2xl border border-[#e7e9ec] p-4 sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-gray-800">
                      Create Manual Schedule
                    </h3>

                    <p className="mt-1 text-xs text-gray-500">
                      Add each session and set its date and training hours.
                    </p>
                  </div>

                  <Button
                    disabled={isCreatingManualSchedule || hasExistingSessions}
                    onClick={handleAddManualSession}
                    className="rounded-xl border border-[#e7e9ec] px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    + Add Session
                  </Button>
                </div>

                {hasExistingSessions ? (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
                    This batch already has saved sessions. The backend
                    does not allow creating another manual schedule for
                    the same batch while those sessions exist.
                  </div>
                ) : (
                  <>
                    <div className="mt-4 space-y-3">
                      {manualSessions.map((session, index) => (
                        <div
                          key={session.sessionNumber}
                          className="rounded-xl border border-[#e7e9ec] p-3 sm:p-4"
                        >
                          <div className="mb-3 flex items-center justify-between">
                            <p className="text-xs font-bold text-gray-800">
                              Session {session.sessionNumber}
                            </p>

                            {manualSessions.length > 1 && (
                              <Button
                                disabled={isCreatingManualSchedule}
                                onClick={() => handleRemoveManualSession(index)}
                                className="text-[10px] font-semibold text-red-600 hover:text-red-700 disabled:opacity-50"
                              >
                                Remove
                              </Button>
                            )}
                          </div>

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <Field label="Session Date">
                              <input
                                type="date"
                                value={session.sessionDate}
                                min={recommendation?.startDate?.slice(0, 10) || undefined}
                                max={recommendation?.endDate?.slice(0, 10) || undefined}
                                disabled={isCreatingManualSchedule}
                                onChange={(event) =>
                                  updateManualSession(index, {
                                    sessionDate: event.target.value,
                                  })
                                }
                                className="input"
                              />
                            </Field>

                            <Field label="Start Time">
                              <input
                                type="time"
                                value={session.startTime.slice(0, 5)}
                                disabled={isCreatingManualSchedule}
                                onChange={(event) =>
                                  updateManualSession(index, {
                                    startTime: `${event.target.value}:00`,
                                  })
                                }
                                className="input"
                              />
                            </Field>

                            <Field label="End Time">
                              <input
                                type="time"
                                value={session.endTime.slice(0, 5)}
                                disabled={isCreatingManualSchedule}
                                onChange={(event) =>
                                  updateManualSession(index, {
                                    endTime: `${event.target.value}:00`,
                                  })
                                }
                                className="input"
                              />
                            </Field>

                            <div className="rounded-xl bg-gray-50 px-3 py-2.5">
                              <p className="text-[10px] font-bold uppercase tracking-wide text-gray-400">
                                Duration
                              </p>

                              <p className="mt-1 text-sm font-bold text-gray-800">
                                {session.durationHours} hrs
                              </p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 flex flex-col gap-3 rounded-xl bg-gray-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wide text-gray-400">
                          Total Manual Hours
                        </p>

                        <p className="mt-1 text-lg font-bold text-gray-900">
                          {manualTotalHours.toFixed(2)} hrs
                        </p>

                        {recommendation && (
                          <p className="mt-1 text-[10px] text-gray-500">
                            Required: {recommendation.requiredHours} hrs
                          </p>
                        )}
                      </div>

                      <Button
                        disabled={
                          isCreatingManualSchedule ||
                          isLoading ||
                          hasExistingSessions
                        }
                        onClick={() => void handleCreateManual()}
                        className="rounded-xl bg-[#191c1e] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {isCreatingManualSchedule
                          ? "Saving Schedule..."
                          : confirmManualSave
                            ? "Confirm & Save Schedule"
                            : "Save Manual Schedule"}
                      </Button>
                    </div>

                    {confirmManualSave && (
                      <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
                        <p className="text-xs font-semibold text-amber-900">
                          Confirm manual schedule creation
                        </p>

                        <p className="mt-1 text-[11px] text-amber-800">
                          The sessions will be saved immediately, but the
                          schedule will remain unapproved.
                        </p>

                        <button
                          type="button"
                          onClick={() => setConfirmManualSave(false)}
                          className="mt-2 text-[10px] font-semibold text-amber-900 underline"
                        >
                          Cancel confirmation
                        </button>
                      </div>
                    )}

                    <p className="mt-3 text-[10px] leading-5 text-gray-500">
                      Saving creates the sessions immediately. It does not
                      approve the schedule. Check the dates and hours before saving.
                    </p>
                  </>
                )}
              </section>
            )}

            {/* SCHEDULE SESSIONS */}
            <section className="rounded-2xl border border-[#e7e9ec] p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="text-sm font-bold text-gray-800">
                    Schedule Sessions
                  </h3>

                  <p className="mt-1 text-xs text-gray-500">
                    {displayedSessions.length} session
                    {displayedSessions.length === 1 ? "" : "s"} currently displayed.
                  </p>

                  {hasGeneratedSessions && (
                    <span className="mt-2 inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-[9px] font-bold text-blue-700">
                      GENERATED PREVIEW — NOT SAVED
                    </span>
                  )}

                  {!hasGeneratedSessions && hasExistingSessions && (
                    <span className="mt-2 inline-flex rounded-full bg-gray-100 px-2.5 py-1 text-[9px] font-bold text-gray-600">
                      SAVED SCHEDULE
                    </span>
                  )}
                </div>

                {/* APPROVE BUTTON */}
                {displayedSessions.length > 0 && (
                  <Button
                    disabled={isApproving || isLoading || isGenerating}
                    onClick={() => void handleApprove()}
                    className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isApproving
                      ? "Approving..."
                      : confirmApprove
                        ? "Confirm Approval"
                        : "Approve Schedule"}
                  </Button>
                )}
              </div>

              {/* APPROVAL CONFIRMATION */}
              {confirmApprove && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <p className="text-xs font-semibold text-amber-900">
                    Confirm schedule approval
                  </p>

                  <p className="mt-1 text-[11px] text-amber-800">
                    Please verify all session dates and hours. Approving
                    will save or finalize the schedule in the database.
                  </p>

                  <button
                    type="button"
                    onClick={() => setConfirmApprove(false)}
                    className="mt-2 text-[10px] font-semibold text-amber-900 underline"
                  >
                    Cancel confirmation
                  </button>
                </div>
              )}

              {displayedSessions.length === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-gray-300 p-8 text-center">
                  <p className="text-xs font-semibold text-gray-600">
                    No sessions available
                  </p>

                  <p className="mt-1 text-[11px] text-gray-400">
                    Generate a schedule or create one manually.
                  </p>
                </div>
              ) : (
                <>
                  <div className="mt-4 overflow-x-auto rounded-xl border border-[#e7e9ec]">
                    <table className="w-full min-w-[700px] text-left">
                      <thead className="bg-gray-50">
                        <tr>
                          <Th>Session</Th>
                          <Th>Date</Th>
                          <Th>Start</Th>
                          <Th>End</Th>
                          <Th>Duration</Th>
                          <Th>Status</Th>
                        </tr>
                      </thead>

                      <tbody>
                        {displayedSessions.map((session, index) => (
                          <tr
                            key={
                              session.id ||
                              `${session.sessionNumber}-${session.sessionDate}-${index}`
                            }
                            className="border-t border-[#eef0f2]"
                          >
                            <Td>#{session.sessionNumber}</Td>
                            <Td>{formatDate(session.sessionDate)}</Td>
                            <Td>{formatTime(session.startTime)}</Td>
                            <Td>{formatTime(session.endTime)}</Td>
                            <Td>{session.durationHours} hrs</Td>
                            <Td>
                              <span className="inline-flex rounded-full bg-gray-100 px-2 py-1 text-[9px] font-bold text-gray-600">
                                {session.status || "Preview"}
                              </span>
                            </Td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-4 flex flex-col gap-2 rounded-xl bg-gray-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-gray-400">
                        Total Scheduled Hours
                      </p>

                      <p className="mt-1 text-lg font-bold text-gray-900">
                        {displayedTotalHours.toFixed(2)} hrs
                      </p>
                    </div>

                    {recommendation && (
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wide text-gray-400">
                          Required Training Hours
                        </p>

                        <p className="mt-1 text-sm font-bold text-gray-800">
                          {recommendation.requiredHours} hrs
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}
            </section>
          </div>
        </div>

        {/* FOOTER */}
        <div className="flex shrink-0 justify-end border-t border-[#e7e9ec] px-5 py-4 sm:px-6">
          <Button
            onClick={onClose}
            className="rounded-xl border border-[#e7e9ec] px-5 py-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
          >
            Close
          </Button>
        </div>
      </div>

      <style jsx>{`
        .input {
          width: 100%;
          height: 42px;
          border-radius: 0.75rem;
          border: 1px solid #e7e9ec;
          background: #f8f9fa;
          padding: 0 0.75rem;
          font-size: 0.75rem;
          outline: none;
        }

        .input:focus {
          border-color: #cfd3d8;
          background: white;
        }

        .input:disabled {
          cursor: not-allowed;
          opacity: 0.6;
        }
      `}</style>
    </div>
  );
}

function InfoCard({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-xl bg-[#f7f8fa] p-3">
      <p className="text-[9px] font-bold uppercase tracking-wide text-gray-400">
        {label}
      </p>

      <p className="mt-1 text-sm font-bold text-gray-800">
        {value}
      </p>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wide text-gray-400">
        {label}
      </span>

      {children}
    </label>
  );
}

function Th({ children }: { children: ReactNode }) {
  return (
    <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-gray-400">
      {children}
    </th>
  );
}

function Td({ children }: { children: ReactNode }) {
  return (
    <td className="px-4 py-3 text-xs text-gray-700">
      {children}
    </td>
  );
}
