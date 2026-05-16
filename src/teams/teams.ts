export interface TeamState {
  teamId: number;
  previousUpdatedScore: number;
  score: number;
  capturePointsOwned: number;
  commanderPlayerId: number | null;
}

export class Teams {
  public static readonly NeutralId = 0;
  public static readonly Team1Id = 1;
  public static readonly Team2Id = 2;

  public static Get(teamId: number): mod.Team | null {
    if (teamId !== Teams.NeutralId && !Teams.IsPlayableTeamId(teamId)) {
      return null;
    }

    return mod.GetTeam(teamId);
  }

  public static GetId(team: mod.Team): number {
    return mod.GetObjId(team);
  }

  public static IsPlayableTeamId(teamId: number): boolean {
    return teamId === Teams.Team1Id || teamId === Teams.Team2Id;
  }

  public static GetOtherTeamId(teamId: number): number | null {
    if (teamId === Teams.Team1Id) return Teams.Team2Id;
    if (teamId === Teams.Team2Id) return Teams.Team1Id;
    return null;
  }
}

export class TeamsManager {
  private static readonly states = new Map<number, TeamState>();

  public static Init(): void {
    TeamsManager.states.clear();

    TeamsManager.states.set(Teams.Team1Id, {
      teamId: Teams.Team1Id,
      previousUpdatedScore: 0,
      score: 0,
      capturePointsOwned: 0,
      commanderPlayerId: null,
    });

    TeamsManager.states.set(Teams.Team2Id, {
      teamId: Teams.Team2Id,
      previousUpdatedScore: 0,
      score: 0,
      capturePointsOwned: 0,
      commanderPlayerId: null,
    });
  }

  public static Get(teamOrId: mod.Team | number): TeamState | null {
    const teamId =
      typeof teamOrId === "number" ? teamOrId : Teams.GetId(teamOrId);

    return TeamsManager.states.get(teamId) ?? null;
  }

  public static GetScore(teamOrId: mod.Team | number): number {
    const state = TeamsManager.Get(teamOrId);
    if (state === null) return 0;

    return state.score;
  }

  public static GetPreviousUpdatedScore(teamOrId: mod.Team | number): number {
    const state = TeamsManager.Get(teamOrId);
    if (state === null) return 0;

    return state.previousUpdatedScore;
  }

  public static SetScore(teamOrId: mod.Team | number, score: number): void {
    const state = TeamsManager.Get(teamOrId);
    if (state === null) return;

    state.score = score;
    state.previousUpdatedScore = score;
  }

  public static AddScore(teamOrId: mod.Team | number, amount: number): void {
    if (amount === 0) return;

    const state = TeamsManager.Get(teamOrId);
    if (state === null) return;

    state.score += amount;
    state.previousUpdatedScore = state.score;
  }

  public static ResetScore(): void {
    TeamsManager.SetScore(Teams.Team1Id, 0);
    TeamsManager.SetScore(Teams.Team2Id, 0);
  }

  public static GetCapturePointsOwned(teamOrId: mod.Team | number): number {
    const state = TeamsManager.Get(teamOrId);
    if (state === null) return 0;

    return state.capturePointsOwned;
  }

  public static SetCapturePointsOwned(
    teamOrId: mod.Team | number,
    count: number,
  ): void {
    const state = TeamsManager.Get(teamOrId);
    if (state === null) return;

    state.capturePointsOwned = count;
  }

  public static AddCapturePointsOwned(
    teamOrId: mod.Team | number,
    amount: number,
  ): void {
    if (amount === 0) return;

    const state = TeamsManager.Get(teamOrId);
    if (state === null) return;

    state.capturePointsOwned += amount;
  }

  public static GetCommanderPlayerId(
    teamOrId: mod.Team | number,
  ): number | null {
    const state = TeamsManager.Get(teamOrId);
    if (state === null) return null;

    return state.commanderPlayerId;
  }

  public static SetCommanderPlayerId(
    teamOrId: mod.Team | number,
    playerId: number | null,
  ): void {
    const state = TeamsManager.Get(teamOrId);
    if (state === null) return;

    state.commanderPlayerId = playerId;
  }
}
