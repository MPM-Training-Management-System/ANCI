
import type {
  AttendanceQrDto,
  AttendanceRecordDto,
  ManualAttendanceRequest,
  OpenAttendanceRequest,
  ScanAttendanceRequest,
  UpdateAttendanceRequest,
} from "@repo/types";

import { ApiClient } from "../api/client";
import { AttendanceEndpoints } from "./AttendanceEndpoint";

export class AttendanceApi {
  constructor(
    private readonly api: ApiClient
  ) {}

  // ============================================================
  // START / OPEN SESSION
  // ============================================================

  async openSession(
    request: OpenAttendanceRequest
  ): Promise<void> {
    await this.api.request(
      AttendanceEndpoints.openSession,
      {
        method: "POST",
        body: request,
      }
    );
  }

  // ============================================================
  // END / CLOSE SESSION
  // ============================================================

  async closeSession(
    id: string
  ): Promise<void> {
    await this.api.request(
      AttendanceEndpoints.closeSession(id),
      {
        method: "POST",
      }
    );
  }

  // ============================================================
  // OPEN MANUAL ATTENDANCE
  // ============================================================

  async openManualAttendance(
    id: string
  ): Promise<void> {
    await this.api.request(
      AttendanceEndpoints.openManualAttendance(id),
      {
        method: "POST",
      }
    );
  }

  // ============================================================
  // CLOSE MANUAL ATTENDANCE
  // ============================================================

  async closeManualAttendance(
    id: string
  ): Promise<void> {
    await this.api.request(
      AttendanceEndpoints.closeManualAttendance(id),
      {
        method: "POST",
      }
    );
  }

  // ============================================================
  // GET SESSION
  // ============================================================

  async getSession(
    id: string
  ): Promise<AttendanceRecordDto[]> {
    return this.api.request<AttendanceRecordDto[]>(
      AttendanceEndpoints.getSession(id),
      {
        method: "GET",
      }
    );
  }

  // ============================================================
  // GET SESSION QR
  // ============================================================

  async getQr(
    id: string,
    enrollmentId: string
  ): Promise<AttendanceQrDto> {
    return this.api.request<AttendanceQrDto>(
      AttendanceEndpoints.getQr(id, enrollmentId),
      {
        method: "GET",
      }
    );
  }

  // ============================================================
  // SCAN ATTENDANCE
  // ============================================================

  async scan(
    request: ScanAttendanceRequest
  ): Promise<void> {
    await this.api.request(
      AttendanceEndpoints.scan,
      {
        method: "POST",
        body: request,
      }
    );
  }

  // ============================================================
  // MANUAL ATTENDANCE
  // ============================================================

  async manual(
    request: ManualAttendanceRequest
  ): Promise<void> {
    await this.api.request(
      AttendanceEndpoints.manual,
      {
        method: "POST",
        body: request,
      }
    );
  }

  // ============================================================
  // GET BATCH ATTENDANCE
  // ============================================================

  async getBatch(
    batchId: string
  ): Promise<AttendanceRecordDto[]> {
    return this.api.request<AttendanceRecordDto[]>(
      AttendanceEndpoints.getBatch(batchId),
      {
        method: "GET",
      }
    );
  }

  // ============================================================
  // GET CURRENT SESSION STATE
  // ============================================================

  async getOpenSession(
    batchId: string,
    trainingSessionId: string
  ): Promise<{
    isOpen: boolean;
    attendanceSessionId: string | null;
    manualAttendanceOpen: boolean;
  }> {
    const endpoint = AttendanceEndpoints.getOpenSession(
      batchId,
      trainingSessionId
    );

    console.log("=================================");
    console.log("ATTENDANCE OPEN SESSION REQUEST");
    console.log("batchId:", batchId);
    console.log("trainingSessionId:", trainingSessionId);
    console.log("endpoint:", endpoint);
    console.log("=================================");

    const result = await this.api.request<{
      isOpen: boolean;
      attendanceSessionId: string | null;
      manualAttendanceOpen: boolean;
    }>(
      endpoint,
      {
        method: "GET",
      }
    );

    console.log("=================================");
    console.log("ATTENDANCE OPEN SESSION RESPONSE");
    console.log("result:", result);
    console.log("isOpen:", result?.isOpen);
    console.log("attendanceSessionId:", result?.attendanceSessionId);
    console.log("manualAttendanceOpen:", result?.manualAttendanceOpen);
    console.log("=================================");

    return result;
  }

  // ============================================================
  // GET ATTENDANCE BY TRAINING SESSION
  // ============================================================

  async getByTrainingSession(
    trainingSessionId: string
  ): Promise<AttendanceRecordDto[]> {
    return this.api.request<AttendanceRecordDto[]>(
      AttendanceEndpoints.getByTrainingSession(
        trainingSessionId
      ),
      {
        method: "GET",
      }
    );
  }

  // ============================================================
  // TRAINER MANUAL ATTENDANCE
  // ============================================================

  async trainerManual(
    request: {
      attendanceSessionId: string;
      enrollmentId: string;
      action: "TimeIn" | "TimeOut";
    }
  ): Promise<void> {
    await this.api.request(
      "/api/attendance/manual/trainer",
      {
        method: "POST",
        body: request,
      }
    );
  }

  // ============================================================
  // GET ATTENDANCE PROGRESS
  // ============================================================

  async getAttendanceProgress(): Promise<
    {
      enrollmentId: string;
      trainingBatchId: string;
      participantName: string;
      totalSessions: number;
      attendedSessions: number;
      lateSessions: number;
      absentSessions: number;
      attendancePercentage: number;
    }[]
  > {
    return this.api.request<
      {
        enrollmentId: string;
        trainingBatchId: string;
        participantName: string;
        totalSessions: number;
        attendedSessions: number;
        lateSessions: number;
        absentSessions: number;
        attendancePercentage: number;
      }[]
    >(
      AttendanceEndpoints.getattendanceprogress,
      {
        method: "GET",
      }
    );
  }

  // ============================================================
  // ADMIN - UPDATE ATTENDANCE RECORD
  // ============================================================

  async updateRecord(
    id: string,
    request: UpdateAttendanceRequest
  ): Promise<void> {
    await this.api.request(
      AttendanceEndpoints.updateRecord(id),
      {
        method: "PUT",
        body: request,
      }
    );
  }

  // ============================================================
  // ADMIN - DELETE ATTENDANCE RECORD
  // ============================================================

  async deleteRecord(
    id: string
  ): Promise<void> {
    await this.api.request(
      AttendanceEndpoints.deleteRecord(id),
      {
        method: "DELETE",
      }
    );
  }
}
