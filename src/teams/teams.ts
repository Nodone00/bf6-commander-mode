import { GAMEMODE_DEFAULTS, TEAM_FIXED_CAMERAS } from "../main";
import { TEAM_HEADQUARTERS } from "../main";
import { Vector } from "../utils/vector-math";

export interface TeamState {
  teamId: number;
  previousUpdatedTickets: number;
  tickets: number;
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
      previousUpdatedTickets: 0,
      tickets: 0,
      capturePointsOwned: 0,
      commanderPlayerId: null,
    });

    TeamsManager.states.set(Teams.Team2Id, {
      teamId: Teams.Team2Id,
      previousUpdatedTickets: 0,
      tickets: 0,
      capturePointsOwned: 0,
      commanderPlayerId: null,
    });

    TEAM_HEADQUARTERS[Teams.Team1Id].position = Vector.ToV3(
      mod.GetObjectPosition(
        mod.GetHQ(TEAM_HEADQUARTERS[Teams.Team1Id].godotObjId),
      ),
    );
    TEAM_HEADQUARTERS[Teams.Team2Id].position = Vector.ToV3(
      mod.GetObjectPosition(
        mod.GetHQ(TEAM_HEADQUARTERS[Teams.Team2Id].godotObjId),
      ),
    );
  }

  public static Get(teamOrId: mod.Team | number): TeamState | null {
    const teamId =
      typeof teamOrId === "number" ? teamOrId : Teams.GetId(teamOrId);

    return TeamsManager.states.get(teamId) ?? null;
  }

  public static GetTickets(teamOrId: mod.Team | number): number {
    const state = TeamsManager.Get(teamOrId);
    if (state === null) return 0;

    return state.tickets;
  }

  public static GetPreviousUpdatedTickets(teamOrId: mod.Team | number): number {
    const state = TeamsManager.Get(teamOrId);
    if (state === null) return 0;

    return state.previousUpdatedTickets;
  }

  public static SetTickets(teamOrId: mod.Team | number, tickets: number): void {
    const state = TeamsManager.Get(teamOrId);
    if (state === null) return;

    state.tickets = tickets;
    state.previousUpdatedTickets = tickets;
  }

  public static RemoveTickets(
    teamOrId: mod.Team | number,
    amount: number,
  ): void {
    if (amount === 0) return;

    const state = TeamsManager.Get(teamOrId);
    if (state === null) return;

    state.tickets -= amount;
    state.previousUpdatedTickets = state.tickets;
  }

  public static ResetTickets(): void {
    TeamsManager.SetTickets(Teams.Team1Id, GAMEMODE_DEFAULTS.startingTickets);
    TeamsManager.SetTickets(Teams.Team2Id, GAMEMODE_DEFAULTS.startingTickets);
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

  public static HasCommander(teamId: number): boolean {
    return TeamsManager.GetCommanderPlayerId(teamId) !== null;
  }

  public static SetCommanderPlayerId(
    teamOrId: mod.Team | number,
    playerId: number | null,
  ): void {
    const state = TeamsManager.Get(teamOrId);
    if (state === null) return;

    state.commanderPlayerId = playerId;
  }

  public static ClearCommanderPlayerId(playerId: number): void {
    for (const state of TeamsManager.states.values()) {
      if (state.commanderPlayerId === playerId) {
        state.commanderPlayerId = null;
      }
    }
  }
}
