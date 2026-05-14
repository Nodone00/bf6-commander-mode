import { CapturePointStatus } from "../capturepoints/capturepoint";
import { Teams } from "../teams/teams";

export class VOManager {
  private static readonly teamVO: Record<number, mod.VO | null> = {};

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
  }

  public static UnspawnAll(): void {
    for (const teamIdString of Object.keys(VOManager.teamVO)) {
      VOManager.UnspawnModuleForTeam(Number(teamIdString));
    }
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
}

export class VOEvents {
  public static OnCapturingPoint(
    capturingTeamId: number,
    losingTeamId: number,
    flag: mod.VoiceOverFlags = mod.VoiceOverFlags.Alpha,
  ): void {
    const capturingEvent = mod.VoiceOverEvents2D.ObjectiveCapturing;
    const loosingEvent = mod.VoiceOverEvents2D.ObjectiveContested;

    VOManager.PlayForTeam(capturingTeamId, capturingEvent, flag);
    VOManager.PlayForTeam(losingTeamId, loosingEvent, flag);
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
}
