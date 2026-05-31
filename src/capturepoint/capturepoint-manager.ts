import { CapturePoint, CapturePointRuntimeConfig } from "./capturepoint";
import { Player } from "../player/player";
import { Teams } from "../teams/teams";
import { VOEvents } from "../sound/vo-manager";
import { Logger } from "../utils/debugger";
import {
  UIComponents_CaptureArea,
  UIComponents_Score,
} from "../ui/ui-components";
import { GAMEMODE_DEFAULTS } from "../main";

export class CapturePointManager {
  public static readonly points: CapturePoint[] = [];
  public static readonly pointsById = new Map<number, CapturePoint>();
  public static readonly pointsByLetter = new Map<string, CapturePoint>();
  public static readonly enabledPointsById = new Map<number, CapturePoint>();

  private static readonly team1CountByPointId = new Map<number, number>();
  private static readonly team2CountByPointId = new Map<number, number>();
  private static readonly playerPointIdByPlayerId = new Map<number, number>();
  private static readonly playerTeamIdByPlayerId = new Map<number, number>();

  private static readonly captureAreaFlagByPlayerId = new Map<
    number,
    UIComponents_CaptureArea.Flag
  >();
  private static readonly captureAreaProgressLoopIdByPlayerId = new Map<
    number,
    number
  >();

  private static readonly dimmingPointIds = new Set<number>();

  public static capturePointConfigs: CapturePointRuntimeConfig[];
  private static captureAreaProgressUpdateRate: number;

  public static Init(
    capturePointConfigs: CapturePointRuntimeConfig[],
    initialEnabledPointLetters: string[],
    captureAreaProgressUpdateRate: number,
  ): void {
    CapturePointManager.capturePointConfigs = capturePointConfigs;
    CapturePointManager.captureAreaProgressUpdateRate =
      captureAreaProgressUpdateRate;

    Logger.NewEvent(
      "CapturePointManager.Init",
      `Initializing with ${CapturePointManager.capturePointConfigs.length} point(s)`,
    );

    CapturePointManager.points.length = 0;
    CapturePointManager.pointsById.clear();
    CapturePointManager.pointsByLetter.clear();
    CapturePointManager.enabledPointsById.clear();
    CapturePointManager.team1CountByPointId.clear();
    CapturePointManager.team2CountByPointId.clear();
    CapturePointManager.playerPointIdByPlayerId.clear();
    CapturePointManager.playerTeamIdByPlayerId.clear();
    CapturePointManager.captureAreaFlagByPlayerId.clear();
    CapturePointManager.dimmingPointIds.clear();
    CapturePointManager.captureAreaProgressLoopIdByPlayerId.clear();

    for (let i = 0; i < CapturePointManager.capturePointConfigs.length; i++) {
      const point = new CapturePoint(
        CapturePointManager.capturePointConfigs[i],
      );

      CapturePointManager.points.push(point);
      CapturePointManager.pointsById.set(point.godotObjId, point);
      CapturePointManager.pointsByLetter.set(point.letter, point);
    }

    CapturePointManager.SetPointsEnabledByLetter(
      initialEnabledPointLetters,
      true,
    );

    Logger.NewEvent(
      "CapturePointManager.Init",
      `Initialized point(s): ${CapturePointManager.points.map((p) => p.name).join(", ")}.`,
    );
  }

  public static GetEnabledPoints(): CapturePoint[] {
    return Array.from(CapturePointManager.enabledPointsById.values());
  }

  public static GetEnabledPointsById(): ReadonlyMap<number, CapturePoint> {
    return CapturePointManager.enabledPointsById;
  }

  public static GetEnabledPoint(): CapturePoint | null {
    return CapturePointManager.GetEnabledPoints()[0] ?? null;
  }

  public static GetPointById(godotObjId: number): CapturePoint | null {
    return CapturePointManager.pointsById.get(godotObjId) ?? null;
  }

  public static GetPointByLetter(letter: string): CapturePoint | null {
    return CapturePointManager.pointsByLetter.get(letter) ?? null;
  }

  public static GetPoints(): readonly CapturePoint[] {
    return CapturePointManager.points;
  }

  public static SetPointsEnabledByLetter(
    letters: string[],
    disableOthers: boolean,
  ): void {
    const enabledPoints: CapturePoint[] = [];

    for (let i = 0; i < letters.length; i++) {
      const point = CapturePointManager.pointsByLetter.get(letters[i]);

      if (point !== undefined) {
        enabledPoints.push(point);
      }
    }

    CapturePointManager.SetPointsEnabled(enabledPoints, disableOthers);
  }

  private static SetPointsEnabled(
    enabledPoints: CapturePoint[],
    disableOthers: boolean,
  ): void {
    if (disableOthers) {
      for (let i = 0; i < CapturePointManager.points.length; i++) {
        const point = CapturePointManager.points[i];

        let shouldBeEnabled = false;

        for (let j = 0; j < enabledPoints.length; j++) {
          if (enabledPoints[j].godotObjId === point.godotObjId) {
            shouldBeEnabled = true;
            break;
          }
        }

        if (
          !shouldBeEnabled &&
          CapturePointManager.enabledPointsById.has(point.godotObjId)
        ) {
          CapturePointManager.enabledPointsById.delete(point.godotObjId);
          point.Disable();
        }
      }
    }

    for (let i = 0; i < enabledPoints.length; i++) {
      const point = enabledPoints[i];

      if (CapturePointManager.enabledPointsById.has(point.godotObjId)) {
        continue;
      }

      CapturePointManager.enabledPointsById.set(point.godotObjId, point);
      point.Enable();
    }

    Logger.NewEvent(
      "CapturePointManager.SetPointsEnabled",
      `Point(s) enabled: ${enabledPoints.map((p) => p.name).join(", ")}`,
    );
  }

  public static SetPointEnabledByLetter(
    letter: string,
    isEnabled: boolean,
  ): void {
    const point = CapturePointManager.pointsByLetter.get(letter);
    if (point === undefined) return;

    const isCurrentlyEnabled = CapturePointManager.enabledPointsById.has(
      point.godotObjId,
    );

    if (isEnabled === isCurrentlyEnabled) return;

    if (isEnabled) {
      CapturePointManager.enabledPointsById.set(point.godotObjId, point);
      point.Enable();

      Logger.NewEvent(
        "CapturePointManager.SetPointEnabledByLetter",
        `Point enabled: ${point.name}`,
      );
    } else {
      CapturePointManager.enabledPointsById.delete(point.godotObjId);
      point.Disable();

      Logger.NewEvent(
        "CapturePointManager.SetPointEnabledByLetter",
        `Point disabled: ${point.name}`,
      );
    }
  }

  public static OnPlayerEnterCapturePoint(
    eventPlayer: mod.Player,
    eventCapturePoint: mod.CapturePoint,
  ): void {
    const enabledPoint =
      CapturePointManager.GetEnabledPointFromEvent(eventCapturePoint);

    if (enabledPoint === null) return;

    const playerTeamId = Teams.GetId(mod.GetTeam(eventPlayer));
    if (!Teams.IsPlayableTeamId(playerTeamId)) return;

    void Player.Get(eventPlayer)?.OnCapturePointEntered(enabledPoint);

    CapturePointManager.AddPlayerToPointPopulation(
      mod.GetObjId(eventPlayer),
      playerTeamId,
      enabledPoint.godotObjId,
    );

    CapturePointManager.ShowCaptureAreaFlagForPlayer(eventPlayer, enabledPoint);

    CapturePointManager.UpdatePointDimmingState(enabledPoint);
  }

  private static AddPlayerToPointPopulation(
    playerId: number,
    teamId: number,
    pointId: number,
  ): void {
    const existingPointId =
      CapturePointManager.playerPointIdByPlayerId.get(playerId);

    if (existingPointId === pointId) return;

    if (existingPointId !== undefined) {
      CapturePointManager.RemovePlayerFromPointPopulation(playerId);
    }

    CapturePointManager.playerPointIdByPlayerId.set(playerId, pointId);
    CapturePointManager.playerTeamIdByPlayerId.set(playerId, teamId);

    if (teamId === Teams.Team1Id) {
      CapturePointManager.team1CountByPointId.set(
        pointId,
        (CapturePointManager.team1CountByPointId.get(pointId) ?? 0) + 1,
      );
      return;
    }

    if (teamId === Teams.Team2Id) {
      CapturePointManager.team2CountByPointId.set(
        pointId,
        (CapturePointManager.team2CountByPointId.get(pointId) ?? 0) + 1,
      );
    }
  }

  public static OnPlayerExitCapturePoint(
    eventPlayer: mod.Player,
    eventCapturePoint: mod.CapturePoint,
  ): void {
    const enabledPoint =
      CapturePointManager.GetEnabledPointFromEvent(eventCapturePoint);

    if (enabledPoint === null) return;

    const playerId = mod.GetObjId(eventPlayer);

    CapturePointManager.HideCaptureAreaFlagForPlayer(playerId);

    CapturePointManager.RemovePlayerFromPointPopulation(playerId);
    CapturePointManager.UpdatePointDimmingState(enabledPoint);

    const playerTeamId = Teams.GetId(mod.GetTeam(eventPlayer));
    if (!Teams.IsPlayableTeamId(playerTeamId)) return;

    Player.Get(eventPlayer)?.OnCapturePointExited(enabledPoint);
  }

  private static RemovePlayerFromPointPopulation(
    playerId: number,
  ): number | null {
    const pointId = CapturePointManager.playerPointIdByPlayerId.get(playerId);
    const teamId = CapturePointManager.playerTeamIdByPlayerId.get(playerId);

    if (pointId === undefined || teamId === undefined) return null;

    CapturePointManager.playerPointIdByPlayerId.delete(playerId);
    CapturePointManager.playerTeamIdByPlayerId.delete(playerId);

    if (teamId === Teams.Team1Id) {
      CapturePointManager.team1CountByPointId.set(
        pointId,
        Math.max(
          0,
          (CapturePointManager.team1CountByPointId.get(pointId) ?? 0) - 1,
        ),
      );
    } else if (teamId === Teams.Team2Id) {
      CapturePointManager.team2CountByPointId.set(
        pointId,
        Math.max(
          0,
          (CapturePointManager.team2CountByPointId.get(pointId) ?? 0) - 1,
        ),
      );
    }

    return pointId;
  }

  public static async OnCapturePointCapturing(
    eventCapturePoint: mod.CapturePoint,
  ): Promise<void> {
    const enabledPoint =
      CapturePointManager.GetEnabledPointFromEvent(eventCapturePoint);

    if (enabledPoint === null) return;

    const capturingTeamId = Teams.GetId(
      mod.GetOwnerProgressTeam(eventCapturePoint),
    );

    if (!Teams.IsPlayableTeamId(capturingTeamId)) return;

    if (capturingTeamId !== enabledPoint.GetOwnerId()) {
      VOEvents.OnCapturingPoint(
        capturingTeamId,
        Teams.GetOtherTeamId(capturingTeamId) ?? Teams.NeutralId,
        enabledPoint.voFlag,
      );

      Logger.NewEvent(
        "CapturePointManager.OnCapturePointCapturing",
        `Team ${capturingTeamId} is capturing point ${enabledPoint.name} owned by team ${enabledPoint.GetOwnerId()}`,
      );
    }

    CapturePointManager.UpdateObjectiveFlagState(enabledPoint);
    CapturePointManager.UpdatePointDimmingState(enabledPoint);
  }

  public static OnCapturePointCaptured(
    eventCapturePoint: mod.CapturePoint,
  ): void {
    const enabledPoint =
      CapturePointManager.GetEnabledPointFromEvent(eventCapturePoint);

    if (enabledPoint === null) return;

    const capturedByTeamId = Teams.GetId(
      mod.GetCurrentOwnerTeam(eventCapturePoint),
    );

    if (!Teams.IsPlayableTeamId(capturedByTeamId)) return;

    VOEvents.OnPointCaptured(capturedByTeamId, enabledPoint.voFlag);

    CapturePointManager.UpdateObjectiveFlagState(enabledPoint);
    CapturePointManager.FlashObjectiveFlags(enabledPoint);
    CapturePointManager.UpdatePointDimmingState(enabledPoint);

    Logger.NewEvent(
      "CapturePointManager.OnCapturePointCaptured",
      `Team ${capturedByTeamId} has captured point ${enabledPoint.name}`,
    );
  }

  public static OnCapturePointLost(eventCapturePoint: mod.CapturePoint): void {
    const enabledPoint =
      CapturePointManager.GetEnabledPointFromEvent(eventCapturePoint);

    if (enabledPoint === null) return;

    const currentOwnerId = Teams.GetId(
      mod.GetCurrentOwnerTeam(eventCapturePoint),
    );

    const losingTeamId =
      Teams.GetOtherTeamId(currentOwnerId) ?? Teams.NeutralId;

    if (!Teams.IsPlayableTeamId(losingTeamId)) return;

    VOEvents.OnPointLost(losingTeamId, enabledPoint.voFlag);

    CapturePointManager.UpdateObjectiveFlagState(enabledPoint);
    CapturePointManager.UpdatePointDimmingState(enabledPoint);

    Logger.NewEvent(
      "CapturePointManager.OnCapturePointLost",
      `Team ${losingTeamId} has lost point ${enabledPoint.name}`,
    );
  }

  private static FlashObjectiveFlags(point: CapturePoint): void {
    // Score flag updates

    const flags = UIComponents_Score.ObjectiveFlag.GetObjectiveFlagsByLetter(
      point.letter,
    );

    for (let i = 0; i < flags.length; i++) {
      void flags[i].flashCaptured();
    }

    // Per-player capture area flag update

    for (const [
      playerId,
      pointId,
    ] of CapturePointManager.playerPointIdByPlayerId) {
      if (pointId !== point.godotObjId) continue;

      const centerFlag =
        CapturePointManager.captureAreaFlagByPlayerId.get(playerId);

      if (centerFlag === undefined) continue;

      void centerFlag.flashCaptured();
    }
  }

  private static UpdatePointDimmingState(point: CapturePoint): void {
    const shouldDim = CapturePointManager.ShouldDimPointFromPopulation(point);
    const isDimming = CapturePointManager.dimmingPointIds.has(point.godotObjId);

    if (shouldDim === isDimming) return;

    if (shouldDim) {
      CapturePointManager.dimmingPointIds.add(point.godotObjId);
      CapturePointManager.StartPointDimLoop(point);
      return;
    }

    CapturePointManager.dimmingPointIds.delete(point.godotObjId);
  }

  private static ShouldDimPointFromPopulation(point: CapturePoint): boolean {
    const ownerId = point.GetOwnerId();

    const team1Count =
      CapturePointManager.team1CountByPointId.get(point.godotObjId) ?? 0;

    const team2Count =
      CapturePointManager.team2CountByPointId.get(point.godotObjId) ?? 0;

    if (ownerId === Teams.Team1Id) {
      return team2Count > 0;
    }

    if (ownerId === Teams.Team2Id) {
      return team1Count > 0;
    }

    return team1Count > 0 || team2Count > 0;
  }

  private static StartPointDimLoop(point: CapturePoint): void {
    (async () => {
      while (CapturePointManager.dimmingPointIds.has(point.godotObjId)) {
        if (!CapturePointManager.ShouldDimPointFromPopulation(point)) {
          CapturePointManager.dimmingPointIds.delete(point.godotObjId);
          break;
        }

        const flags =
          UIComponents_Score.ObjectiveFlag.GetObjectiveFlagsByLetter(
            point.letter,
          );

        for (let i = 0; i < flags.length; i++) {
          void flags[i].dimOutline();
        }

        await mod.Wait(1);

        if (!CapturePointManager.dimmingPointIds.has(point.godotObjId)) {
          break;
        }

        if (!CapturePointManager.ShouldDimPointFromPopulation(point)) {
          CapturePointManager.dimmingPointIds.delete(point.godotObjId);
          break;
        }

        for (let i = 0; i < flags.length; i++) {
          void flags[i].undimOutline();
        }

        await mod.Wait(1);
      }

      CapturePointManager.UndimPointFlags(point);
    })();
  }

  private static UndimPointFlags(point: CapturePoint): void {
    const flags = UIComponents_Score.ObjectiveFlag.GetObjectiveFlagsByLetter(
      point.letter,
    );

    for (let i = 0; i < flags.length; i++) {
      void flags[i].undimOutline();
    }
  }

  private static UpdateObjectiveFlagState(point: CapturePoint): void {
    const ownerId = point.GetOwnerId();

    // Score flag updates

    const flags = UIComponents_Score.ObjectiveFlag.GetObjectiveFlagsByLetter(
      point.letter,
    );

    for (let i = 0; i < flags.length; i++) {
      flags[i].applyOwnerState(ownerId);
    }

    // Per-player capture area flag update

    for (const [
      playerId,
      pointId,
    ] of CapturePointManager.playerPointIdByPlayerId) {
      if (pointId !== point.godotObjId) continue;

      const centerFlag =
        CapturePointManager.captureAreaFlagByPlayerId.get(playerId);

      if (centerFlag === undefined) continue;

      centerFlag.setLetter(point.letter);
    }
  }

  public static UpdateAllObjectiveFlagStates(): void {
    for (let i = 0; i < CapturePointManager.points.length; i++) {
      CapturePointManager.UpdateObjectiveFlagState(
        CapturePointManager.points[i],
      );
    }
  }

  private static GetOrCreateCaptureAreaFlagForPlayer(
    player: mod.Player,
    playerId: number,
    teamId: number,
  ): UIComponents_CaptureArea.Flag {
    let flag = CapturePointManager.captureAreaFlagByPlayerId.get(playerId);

    if (flag !== undefined) {
      return flag;
    }

    flag = new UIComponents_CaptureArea.Flag(
      {
        teamId: teamId,
        letter: "A",
        visible: false,
        name: `capture_area_flag_${playerId}`,
      },
      player,
    );

    CapturePointManager.captureAreaFlagByPlayerId.set(playerId, flag);

    return flag;
  }

  private static ShowCaptureAreaFlagForPlayer(
    player: mod.Player,
    point: CapturePoint,
  ): void {
    const playerId = Player.GetId(player);
    if (playerId === null) return;

    const teamId = Teams.GetId(mod.GetTeam(player));
    if (!Teams.IsPlayableTeamId(teamId)) return;

    const flag = CapturePointManager.GetOrCreateCaptureAreaFlagForPlayer(
      player,
      playerId,
      teamId,
    );

    flag.setLetter(point.letter);

    CapturePointManager.StartCaptureAreaProgressLoopForPlayer(
      flag,
      playerId,
      point.godotObjId,
    );
  }

  private static StartCaptureAreaProgressLoopForPlayer(
    flag: UIComponents_CaptureArea.Flag,
    playerId: number,
    pointId: number,
  ): void {
    const loopId =
      (CapturePointManager.captureAreaProgressLoopIdByPlayerId.get(playerId) ??
        0) + 1;

    CapturePointManager.captureAreaProgressLoopIdByPlayerId.set(
      playerId,
      loopId,
    );

    (async () => {
      while (
        CapturePointManager.captureAreaProgressLoopIdByPlayerId.get(
          playerId,
        ) === loopId
      ) {
        const currentPointId =
          CapturePointManager.playerPointIdByPlayerId.get(playerId);

        if (currentPointId !== pointId) break;

        const capturePoint = mod.GetCapturePoint(pointId);
        const progress = mod.GetCaptureProgress(capturePoint);
        const ownerId = Teams.GetId(mod.GetCurrentOwnerTeam(capturePoint));

        const playerTeamId =
          CapturePointManager.playerTeamIdByPlayerId.get(playerId) ??
          Teams.NeutralId;

        const isActivelyCapturing =
          Teams.IsPlayableTeamId(playerTeamId) && ownerId !== playerTeamId;

        flag.setCaptureProgress(progress, isActivelyCapturing, ownerId);

        await mod.Wait(CapturePointManager.captureAreaProgressUpdateRate);
      }
    })();
  }

  private static HideCaptureAreaFlagForPlayer(playerId: number): void {
    CapturePointManager.captureAreaProgressLoopIdByPlayerId.set(
      playerId,
      (CapturePointManager.captureAreaProgressLoopIdByPlayerId.get(playerId) ??
        0) + 1,
    );

    const flag = CapturePointManager.captureAreaFlagByPlayerId.get(playerId);
    if (flag === undefined) return;

    flag.hide();
  }

  public static DestroyCaptureAreaFlagForPlayerId(playerId: number): void {
    CapturePointManager.captureAreaProgressLoopIdByPlayerId.set(
      playerId,
      (CapturePointManager.captureAreaProgressLoopIdByPlayerId.get(playerId) ??
        0) + 1,
    );

    const flag = CapturePointManager.captureAreaFlagByPlayerId.get(playerId);
    if (flag === undefined) return;

    flag.destroy();
    CapturePointManager.captureAreaFlagByPlayerId.delete(playerId);
  }

  private static GetEnabledPointFromEvent(
    eventCapturePoint: mod.CapturePoint,
  ): CapturePoint | null {
    const eventPointId = mod.GetObjId(eventCapturePoint);

    return CapturePointManager.enabledPointsById.get(eventPointId) ?? null;
  }
}
