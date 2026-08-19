import { CapturePoint, CapturePointRuntimeConfig } from "./capturepoint";
import { Player } from "../player/player";
import { Teams } from "../teams/teams";
import { VOEvents } from "../sound/vo-manager";
import { Logger } from "../utils/debugger";
import { CommanderManager } from "../commander/commander-manager";
import { PlayerStateChecks } from "../player/player-helpers";
import { GamemodeConfig } from "../config/gamemode-config";

export class CapturePointManager {
  public static readonly points: CapturePoint[] = [];
  public static readonly pointsById = new Map<number, CapturePoint>();
  public static readonly pointsByLetter = new Map<string, CapturePoint>();
  public static readonly enabledPointsById = new Map<number, CapturePoint>();

  private static readonly team1CountByPointId = new Map<number, number>();
  private static readonly team2CountByPointId = new Map<number, number>();
  private static readonly playerPointIdByPlayerId = new Map<number, number>();
  private static readonly playerTeamIdByPlayerId = new Map<number, number>();

  private static captureAreaProgressLoopRunning = false;
  private static captureAreaProgressLoopVersion = 0;

  private static readonly captureAreaProgressByPointId = new Map<
    number,
    number
  >();
  private static readonly captureAreaOwnerByPointId = new Map<number, number>();

  private static readonly dimmingPointIds = new Set<number>();
  private static dimmingPulseLoopRunning = false;
  private static dimmingPulseLoopVersion = 0;
  private static dimmingPulseCurrentlyDimmed = false;
  private static readonly dimmingPulseHalfCycleSeconds = 1.5;

  public static capturePointConfigs: CapturePointRuntimeConfig[];
  private static captureAreaProgressUpdateRate: number;

  public static Init(
    capturePointConfigs: CapturePointRuntimeConfig[],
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

    CapturePointManager.dimmingPointIds.clear();

    CapturePointManager.dimmingPulseLoopVersion++;
    CapturePointManager.dimmingPulseLoopRunning = false;
    CapturePointManager.dimmingPulseCurrentlyDimmed = false;

    CapturePointManager.captureAreaProgressLoopVersion++;
    CapturePointManager.captureAreaProgressLoopRunning = false;
    CapturePointManager.captureAreaProgressByPointId.clear();
    CapturePointManager.captureAreaOwnerByPointId.clear();

    for (let i = 0; i < CapturePointManager.capturePointConfigs.length; i++) {
      const config = CapturePointManager.capturePointConfigs[i];

      if (CapturePointManager.pointsById.has(config.godotObjId)) {
        void Logger.NewError(
          "CapturePointManager.Init",
          `Duplicate capture point Godot object ID found: ${config.godotObjId}. Check your MapConfig.CAPTURE_POINTS configuration.`,
          29,
        );
        continue;
      }

      if (CapturePointManager.pointsByLetter.has(config.letter)) {
        void Logger.NewError(
          "CapturePointManager.Init",
          `Duplicate capture point letter found: ${config.letter}. Check your MapConfig.CAPTURE_POINTS configuration.`,
          30,
        );
        continue;
      }

      const point = new CapturePoint(config);

      point.approxPosition = config.approxPosition;

      CapturePointManager.points.push(point);
      CapturePointManager.pointsById.set(point.godotObjId, point);
      CapturePointManager.pointsByLetter.set(point.letter, point);

      CapturePointManager.SetPointEnabledByLetter(
        point.letter,
        point.enabledAtGameStart,
      );
    }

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

  public static GetAllPointLetters(): string[] {
    return CapturePointManager.points.map((p) => p.letter);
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

  public static SetPointEnabledByLetter(
    letter: string,
    isEnabled: boolean,
  ): void {
    const point = CapturePointManager.pointsByLetter.get(letter);
    if (!point) {
      Logger.NewError(
        "CapturePointManager.SetPointEnabledByLetter",
        `Tried to set enabled state for unknown capture point letter "${letter}".`,
        31,
      );
      return;
    }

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

    CapturePointManager.RemovePlayerFromPointPopulation(playerId);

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

    CommanderManager.CheckAttackOrderInProgressForTeamId(
      capturingTeamId,
      enabledPoint.approxPosition,
    );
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
    /* NOW WITHIN PORTAL API (v1.2.1)
    CommanderSFXManager.PlayWorldForTeam(
      capturedByTeamId,
      CommanderTeamSFX.CapturePointSecured,
      0.5,
    );*/

    const attackOrderCompleted =
      CommanderManager.CheckAttackOrderCompletedForTeamId(
        enabledPoint.GetLetter(),
        capturedByTeamId,
        enabledPoint.approxPosition,
      );

    CapturePointManager.AddCaptureScoreForPlayersOnPoint(
      enabledPoint,
      capturedByTeamId,
      attackOrderCompleted,
    );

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

    Logger.NewEvent(
      "CapturePointManager.OnCapturePointLost",
      `Team ${losingTeamId} has lost point ${enabledPoint.name}`,
    );
  }

  private static GetEnabledPointFromEvent(
    eventCapturePoint: mod.CapturePoint,
  ): CapturePoint | null {
    const eventPointId = mod.GetObjId(eventCapturePoint);

    return CapturePointManager.enabledPointsById.get(eventPointId) ?? null;
  }

  private static AddCaptureScoreForPlayersOnPoint(
    point: CapturePoint,
    capturedByTeamId: number,
    attackOrderCompleted: boolean = false,
  ): void {
    const playersOnPoint = mod.GetPlayersOnPoint(point.point);
    const playerCount = mod.CountOf(playersOnPoint);

    for (let i = 0; i < playerCount; i++) {
      const player = mod.ValueInArray(playersOnPoint, i) as mod.Player;

      if (!mod.IsPlayerValid(player)) continue;
      if (!PlayerStateChecks.IsDeployed(player)) continue;

      const playerTeamId = Teams.GetId(mod.GetTeam(player));
      if (playerTeamId !== capturedByTeamId) continue;

      const ps = Player.Get(player);
      if (ps === null) continue;

      let scoreToAdd = GamemodeConfig.VALUES.scoreAwards.capturePointCapture;

      if (attackOrderCompleted) {
        scoreToAdd += GamemodeConfig.VALUES.scoreAwards.attackOrderCompleted;
        ps.AddOrdersFollowed(false);
      }

      ps.AddScore(scoreToAdd);
    }

    if (attackOrderCompleted) {
      const commanderPlayer =
        CommanderManager.GetCommanderPlayerForTeamId(capturedByTeamId);

      if (commanderPlayer) {
        const commanderPs = Player.Get(commanderPlayer.playerObject);
        if (commanderPs) {
          commanderPs.AddOrdersFollowed();
        }
      }
    }
  }
}
