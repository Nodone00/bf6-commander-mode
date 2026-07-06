import { Teams } from "../teams/teams";
import { Logger } from "../utils/debugger";

export class VOManager {
  private static readonly teamVO: Record<number, mod.VO | null> = {};
  private static globalVO: mod.VO | null = null;

  public static Init(): void {
    VOManager.SpawnModulesForTeams([Teams.Team1Id, Teams.Team2Id]);
  }

  public static SpawnModuleForTeam(teamId: number): mod.VO {
    VOManager.UnspawnModuleForTeam(teamId);

    const vo = mod.SpawnObject(
      mod.RuntimeSpawn_Common.SFX_VOModule_OneShot2D,
      mod.CreateVector(0, 0, 0),
      mod.CreateVector(0, 0, 0),
    ) as mod.VO;

    VOManager.teamVO[teamId] = vo;

    Logger.NewEvent(
      "VOManager.SpawnModuleForTeam",
      `Spawned VO module for team ${teamId}, objId: ${mod.GetObjId(vo)}`,
    );

    return vo;
  }

  public static SpawnModuleGlobal(): mod.VO {
    const vo = mod.SpawnObject(
      mod.RuntimeSpawn_Common.SFX_VOModule_OneShot2D,
      mod.CreateVector(0, 0, 0),
      mod.CreateVector(0, 0, 0),
    ) as mod.VO;

    VOManager.globalVO = vo;

    Logger.NewEvent(
      "VOManager.SpawnModuleGlobal",
      `Spawned global VO module, objId: ${mod.GetObjId(vo)}`,
    );

    return vo;
  }

  public static SpawnModulesForTeams(teamIds: number[]): void {
    for (const teamId of teamIds) {
      VOManager.SpawnModuleForTeam(teamId);
    }
  }

  public static GetForTeam(teamId: number): mod.VO | null {
    return VOManager.teamVO[teamId] ?? null;
  }

  public static GetGlobal(): mod.VO | null {
    return VOManager.globalVO;
  }

  public static EnsureForTeam(teamId: number): mod.VO {
    const existingVO = VOManager.GetForTeam(teamId);
    if (existingVO !== null) return existingVO;

    return VOManager.SpawnModuleForTeam(teamId);
  }

  public static UnspawnModuleForTeam(teamId: number): void {
    const vo = VOManager.teamVO[teamId] ?? null;
    if (vo === null) return;

    mod.UnspawnObject(vo);
    VOManager.teamVO[teamId] = null;

    Logger.NewEvent(
      "VOManager.UnspawnModuleForTeam",
      `Unspawned VO module for team ${teamId}, objId: ${mod.GetObjId(vo)}`,
    );
  }

  public static UnspawnModuleGlobal(): void {
    const vo = VOManager.globalVO;
    if (vo === null) return;

    mod.UnspawnObject(vo);
    VOManager.globalVO = null;

    Logger.NewEvent(
      "VOManager.UnspawnModuleGlobal",
      `Unspawned global VO module, objId: ${mod.GetObjId(vo)}`,
    );
  }

  public static UnspawnAll(): void {
    for (const teamIdString of Object.keys(VOManager.teamVO)) {
      VOManager.UnspawnModuleForTeam(Number(teamIdString));
    }

    VOManager.UnspawnModuleGlobal();
  }

  public static PlayForTeam(
    teamId: number,
    event: mod.VoiceOverEvents2D,
    flag: mod.VoiceOverFlags = mod.VoiceOverFlags.Alpha,
  ): void {
    if (teamId !== Teams.Team1Id && teamId !== Teams.Team2Id) return;

    const team = mod.GetTeam(teamId);
    const vo = VOManager.EnsureForTeam(teamId);

    mod.PlayVO(vo, event, flag, team);
  }

  public static PlayGlobal(
    event: mod.VoiceOverEvents2D,
    flag: mod.VoiceOverFlags = mod.VoiceOverFlags.Alpha,
  ): void {
    const vo = VOManager.globalVO ?? VOManager.SpawnModuleGlobal();
    mod.PlayVO(vo, event, flag);
  }
}

//todo: Fix VO for capturing when we already own the point

export class VOEvents {
  public static OnCapturingPoint(
    capturingTeamId: number,
    losingTeamId: number,
    flag: mod.VoiceOverFlags = mod.VoiceOverFlags.Alpha,
  ): void {
    const capturingVOEvent = mod.VoiceOverEvents2D.ObjectiveCapturing;
    const losingVOEvent = mod.VoiceOverEvents2D.ObjectiveContested;

    VOManager.PlayForTeam(capturingTeamId, capturingVOEvent, flag);
    VOManager.PlayForTeam(losingTeamId, losingVOEvent, flag);
  }

  public static OnPointCaptured(
    capturingTeamId: number,
    flag: mod.VoiceOverFlags = mod.VoiceOverFlags.Alpha,
  ): void {
    VOManager.PlayForTeam(
      capturingTeamId,
      mod.VoiceOverEvents2D.ObjectiveCaptured,
      flag,
    );
  }

  public static OnPointLost(
    losingTeamId: number,
    flag: mod.VoiceOverFlags = mod.VoiceOverFlags.Alpha,
  ): void {
    VOManager.PlayForTeam(
      losingTeamId,
      mod.VoiceOverEvents2D.ObjectiveLost,
      flag,
    );
  }

  public static OnGameStart(): void {
    VOManager.PlayGlobal(mod.VoiceOverEvents2D.RoundStartGeneric);
  }

  public static PlayTicketsLowWarning(teamId: number): void {
    VOManager.PlayForTeam(teamId, mod.VoiceOverEvents2D.PlayerCountFriendlyLow);

    const otherTeamId = Teams.GetOtherTeamId(teamId);
    if (otherTeamId === null) return;
    VOManager.PlayForTeam(
      otherTeamId,
      mod.VoiceOverEvents2D.PlayerCountEnemyLow,
    );
  }

  public static On120SecondsLeft(
    flag: mod.VoiceOverFlags = mod.VoiceOverFlags.Alpha,
  ): void {
    VOManager.PlayGlobal(mod.VoiceOverEvents2D.Time120Left, flag);
  }

  public static On60SecondsLeft(
    flag: mod.VoiceOverFlags = mod.VoiceOverFlags.Alpha,
  ): void {
    VOManager.PlayGlobal(mod.VoiceOverEvents2D.Time60Left, flag);
  }

  public static On30SecondsLeft(
    flag: mod.VoiceOverFlags = mod.VoiceOverFlags.Alpha,
  ): void {
    VOManager.PlayGlobal(mod.VoiceOverEvents2D.Time30Left, flag);
  }

  public static AirplaneFirstSpawn(teamId: number): void {
    VOManager.PlayForTeam(
      teamId,
      mod.VoiceOverEvents2D.GlobalAircraftAvailable,
      mod.VoiceOverFlags.Alpha,
    );
  }

  public static TankSpawned(teamId: number): void {
    VOManager.PlayForTeam(
      teamId,
      mod.VoiceOverEvents2D.VehicleTankSpawn,
      mod.VoiceOverFlags.Alpha,
    );
  }
}
