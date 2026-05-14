import {
  CapturePoint,
  CapturePointRuntimeConfig,
  CapturePointSnapshot,
  CapturePointStatus,
} from "./capturepoint";
import { Teams, TeamStateManager } from "../teams/teams";
import { VOManager, VOEvents } from "../sound/vo-manager";

export const CAPTURE_POINT_CONFIGS: CapturePointRuntimeConfig[] = [
  {
    godotObjId: 101,
    name: "Alpha",
    voFlag: mod.VoiceOverFlags.Alpha,
    captureTime: 20,
    neutralizationTime: 12,
    scorePerSecond: 1,
  },
];

export class CapturePointManager {
  private static readonly points: CapturePoint[] = [];
  private static readonly pointsById = new Map<number, CapturePoint>();

  private static activePointIndex = 0;
  private static isRunning = false;

  private static readonly updateRate = 1;

  public static Init(): void {
    CapturePointManager.StopLoop();

    CapturePointManager.points.length = 0;
    CapturePointManager.activePointIndex = 0;

    CapturePointManager.pointsById.clear();

    for (let i = 0; i < CAPTURE_POINT_CONFIGS.length; i++) {
      const point = new CapturePoint(CAPTURE_POINT_CONFIGS[i]);
      CapturePointManager.points.push(point);
      CapturePointManager.pointsById.set(point.godotObjId, point);
    }

    CapturePointManager.SetActivePoint(0);
  }

  public static StartLoop(): void {
    if (CapturePointManager.isRunning) return;

    CapturePointManager.isRunning = true;

    (async () => {
      while (CapturePointManager.isRunning) {
        CapturePointManager.Update();
        await mod.Wait(CapturePointManager.updateRate);
      }
    })();
  }

  public static StopLoop(): void {
    CapturePointManager.isRunning = false;
  }

  public static GetActivePoint(): CapturePoint | null {
    return (
      CapturePointManager.points[CapturePointManager.activePointIndex] ?? null
    );
  }

  public static GetActivePointIndex(): number {
    return CapturePointManager.activePointIndex;
  }

  public static GetPointById(id: number): CapturePoint | null {
    return CapturePointManager.pointsById.get(id) ?? null;
  }

  public static GetPoints(): CapturePoint[] {
    return CapturePointManager.points;
  }

  public static GetTeam1Score(): number {
    return TeamStateManager.GetScore(Teams.Team1Id);
  }

  public static GetTeam2Score(): number {
    return TeamStateManager.GetScore(Teams.Team2Id);
  }

  private static Update(): void {
    const activePoint = CapturePointManager.GetActivePoint();
    if (activePoint === null) return;

    const snapshot = activePoint.FetchSnapshot();

    console.log(
      "[CPM Update]",
      " point:",
      activePoint.name,
      " ownerId:",
      snapshot.ownerId,
      " ownerProgressId:",
      snapshot.ownerProgressId,
      " progress:",
      snapshot.progress,
      " players:",
      snapshot.deployedPlayerCountOnPoint,
      " status:",
      snapshot.status,
    );

    CapturePointManager.UpdateScore(activePoint, snapshot);

    activePoint.CommitSnapshot(snapshot);
  }

  private static UpdateScore(
    activePoint: CapturePoint,
    snapshot: CapturePointSnapshot,
  ): void {
    if (!Teams.IsPlayableTeamId(snapshot.ownerId)) return;

    const scoreAmount =
      activePoint.scorePerSecond * CapturePointManager.updateRate;

    TeamStateManager.AddScore(snapshot.ownerId, scoreAmount);
  }

  public static OnCapturePointCapturing(
    eventCapturePoint: mod.CapturePoint,
  ): void {
    const pointId = mod.GetObjId(eventCapturePoint);
    const activePoint = CapturePointManager.GetActivePoint();

    if (activePoint === null) return;
    if (activePoint.godotObjId !== pointId) return;

    const snapshot = activePoint.GetCurrentSnapshot();
    if (snapshot === null) return;

    const capturingTeamId = snapshot.ownerProgressId;

    if (!Teams.IsPlayableTeamId(capturingTeamId)) return;

    VOEvents.OnCapturingPoint(
      capturingTeamId,
      Teams.GetOtherTeamIdOf(capturingTeamId) ?? 0,
      activePoint.voFlag,
    );
  }

  public static OnCapturePointCaptured(
    eventCapturePoint: mod.CapturePoint,
  ): void {
    const activePoint = CapturePointManager.GetActivePoint();
    if (activePoint === null) return;

    const eventPointId = mod.GetObjId(eventCapturePoint);
    if (activePoint.godotObjId !== eventPointId) return;

    const capturedByTeamId = Teams.GetId(
      mod.GetCurrentOwnerTeam(eventCapturePoint),
    );

    if (!Teams.IsPlayableTeamId(capturedByTeamId)) return;

    VOEvents.OnPointCaptured(capturedByTeamId, activePoint.voFlag);

    // CapturePointManager.AdvanceToNextPoint();
  }

  public static OnCapturePointLost(eventCapturePoint: mod.CapturePoint): void {
    const activePoint = CapturePointManager.GetActivePoint();
    if (activePoint === null) return;

    const eventPointId = mod.GetObjId(eventCapturePoint);
    if (activePoint.godotObjId !== eventPointId) return;

    const capturedByTeamId = Teams.GetId(
      mod.GetCurrentOwnerTeam(eventCapturePoint),
    );

    if (!Teams.IsPlayableTeamId(capturedByTeamId)) return;

    const losingTeamId = Teams.GetOtherTeamIdOf(capturedByTeamId);

    VOEvents.OnPointLost(losingTeamId ?? 0, activePoint.voFlag);
  }

  private static AdvanceToNextPoint(): void {
    const nextIndex = CapturePointManager.activePointIndex + 1;

    if (nextIndex >= CapturePointManager.points.length) {
      CapturePointManager.StopLoop();
      return;
    }

    CapturePointManager.SetActivePoint(nextIndex);
  }

  private static SetActivePoint(index: number): void {
    for (let i = 0; i < CapturePointManager.points.length; i++) {
      CapturePointManager.points[i].Disable();
    }

    CapturePointManager.activePointIndex = index;

    const activePoint = CapturePointManager.GetActivePoint();
    if (activePoint === null) return;

    activePoint.Enable();

    const snapshot = activePoint.FetchSnapshot();
    activePoint.CommitSnapshot(snapshot);
  }
}
