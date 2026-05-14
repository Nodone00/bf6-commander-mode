export class Teams {
  public static readonly NeutralId = 0;
  public static readonly Team1Id = 1;
  public static readonly Team2Id = 2;

  public static Neutral(): mod.Team {
    return mod.GetTeam(Teams.NeutralId);
  }

  public static Team1(): mod.Team {
    return mod.GetTeam(Teams.Team1Id);
  }

  public static Team2(): mod.Team {
    return mod.GetTeam(Teams.Team2Id);
  }

  public static GetId(team: mod.Team): number {
    return mod.GetObjId(team);
  }

  public static IsNeutral(team: mod.Team): boolean {
    return Teams.GetId(team) === Teams.NeutralId;
  }

  public static IsTeam1(team: mod.Team): boolean {
    return Teams.GetId(team) === Teams.Team1Id;
  }

  public static IsTeam2(team: mod.Team): boolean {
    return Teams.GetId(team) === Teams.Team2Id;
  }

  public static IsPlayableTeam(team: mod.Team): boolean {
    const teamId = Teams.GetId(team);
    return teamId === Teams.Team1Id || teamId === Teams.Team2Id;
  }

  public static IsPlayableTeamId(teamId: number): boolean {
    return teamId === Teams.Team1Id || teamId === Teams.Team2Id;
  }

  public static GetOtherTeamOf(teamId: number): mod.Team | null;
  public static GetOtherTeamOf(team: mod.Team): mod.Team | null;
  public static GetOtherTeamOf(teamOrId: mod.Team | number): mod.Team | null {
    if (typeof teamOrId === "number") {
      if (teamOrId === Teams.Team1Id) return Teams.Team2();
      if (teamOrId === Teams.Team2Id) return Teams.Team1();
    } else {
      if (Teams.IsTeam1(teamOrId)) return Teams.Team2();
      if (Teams.IsTeam2(teamOrId)) return Teams.Team1();
    }
    return null;
  }

  public static GetOtherTeamIdOf(teamId: number): number | null;
  public static GetOtherTeamIdOf(team: mod.Team): number | null;
  public static GetOtherTeamIdOf(teamOrId: mod.Team | number): number | null {
    if (typeof teamOrId === "number") {
      if (teamOrId === Teams.Team1Id) return Teams.Team2Id;
      if (teamOrId === Teams.Team2Id) return Teams.Team1Id;
    } else {
      if (Teams.IsTeam1(teamOrId)) return Teams.Team2Id;
      if (Teams.IsTeam2(teamOrId)) return Teams.Team1Id;
    }
    return null;
  }
}

export interface TeamState {
  teamId: number;
  team: mod.Team;
  score: number;
  capturePointsOwned: number;
  commanderPlayerId: number | null;
}

export class TeamStateManager {
  private static readonly states = new Map<number, TeamState>();

  public static Init(): void {
    TeamStateManager.states.clear();

    TeamStateManager.states.set(Teams.Team1Id, {
      teamId: Teams.Team1Id,
      team: Teams.Team1(),
      score: 0,
      capturePointsOwned: 0,
      commanderPlayerId: null,
    });

    TeamStateManager.states.set(Teams.Team2Id, {
      teamId: Teams.Team2Id,
      team: Teams.Team2(),
      score: 0,
      capturePointsOwned: 0,
      commanderPlayerId: null,
    });
  }

  public static Get(teamId: number): TeamState | null;
  public static Get(team: mod.Team): TeamState | null;
  public static Get(teamOrId: mod.Team | number): TeamState | null {
    const teamId =
      typeof teamOrId === "number" ? teamOrId : Teams.GetId(teamOrId);

    return TeamStateManager.states.get(teamId) ?? null;
  }

  public static GetScore(teamId: number): number;
  public static GetScore(team: mod.Team): number;
  public static GetScore(teamOrId: mod.Team | number): number {
    const state = TeamStateManager.Get(teamOrId as mod.Team);
    if (state === null) return 0;

    return state.score;
  }

  public static SetScore(teamId: number, score: number): void;
  public static SetScore(team: mod.Team, score: number): void;
  public static SetScore(teamOrId: mod.Team | number, score: number): void {
    const state = TeamStateManager.Get(teamOrId as mod.Team);
    if (state === null) return;

    state.score = score;
  }

  public static AddScore(teamId: number, amount: number): void;
  public static AddScore(team: mod.Team, amount: number): void;
  public static AddScore(teamOrId: mod.Team | number, amount: number): void {
    const state = TeamStateManager.Get(teamOrId as mod.Team);
    if (state === null) return;

    state.score += amount;
  }

  public static GetCapturePointsOwned(teamId: number): number;
  public static GetCapturePointsOwned(team: mod.Team): number;
  public static GetCapturePointsOwned(teamOrId: mod.Team | number): number {
    const state = TeamStateManager.Get(teamOrId as mod.Team);
    if (state === null) return 0;

    return state.capturePointsOwned;
  }

  public static SetCapturePointsOwned(teamId: number, count: number): void;
  public static SetCapturePointsOwned(team: mod.Team, count: number): void;
  public static SetCapturePointsOwned(
    teamOrId: mod.Team | number,
    count: number,
  ): void {
    const state = TeamStateManager.Get(teamOrId as mod.Team);
    if (state === null) return;

    state.capturePointsOwned = count;
  }

  public static AddCapturePointOwned(teamId: number, amount: number): void;
  public static AddCapturePointOwned(team: mod.Team, amount: number): void;
  public static AddCapturePointOwned(
    teamOrId: mod.Team | number,
    amount: number,
  ): void {
    const state = TeamStateManager.Get(teamOrId as mod.Team);
    if (state === null) return;

    state.capturePointsOwned += amount;
  }

  public static GetCommanderPlayerId(teamId: number): number | null;
  public static GetCommanderPlayerId(team: mod.Team): number | null;
  public static GetCommanderPlayerId(
    teamOrId: mod.Team | number,
  ): number | null {
    const state = TeamStateManager.Get(teamOrId as mod.Team);
    if (state === null) return null;

    return state.commanderPlayerId;
  }

  public static SetCommanderPlayerId(
    teamId: number,
    playerId: number | null,
  ): void;
  public static SetCommanderPlayerId(
    team: mod.Team,
    playerId: number | null,
  ): void;
  public static SetCommanderPlayerId(
    teamOrId: mod.Team | number,
    playerId: number | null,
  ): void {
    const state = TeamStateManager.Get(teamOrId as mod.Team);
    if (state === null) return;

    state.commanderPlayerId = playerId;
  }

  public static ResetScore(): void {
    const team1 = TeamStateManager.Get(Teams.Team1Id);
    const team2 = TeamStateManager.Get(Teams.Team2Id);

    if (team1 !== null) team1.score = 0;
    if (team2 !== null) team2.score = 0;
  }

  public static ResetAll(): void {
    TeamStateManager.Init();
  }
}
