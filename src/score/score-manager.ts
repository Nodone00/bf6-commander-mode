import { CapturePointManager } from "../capturepoint/capturepoint-manager";
import { Teams, TeamsManager } from "../teams/teams";
import { Logger } from "../utils/debugger";
import { RadioManager, RadioChannel, RadioBiome } from "../sound/radio-manager";
import { ScoreUI } from "../ui/ui-score";
import { GameTimerManager } from "../timer/time-manager";

export class ScoreManager {
  private static isRunning = false;
  private static updateRate: number; // seconds
  private static startingTickets: number;

  /**
   * @param updateRate Score refresh rate in seconds
   * @param startingTickets Starting tickets for each team
   */
  public static Init(updateRate: number, startingTickets: number): void {
    ScoreManager.updateRate = updateRate;
    ScoreManager.startingTickets = startingTickets;

    Logger.NewEvent(
      "ScoreManager.Init",
      `Initializing with update rate: ${updateRate} seconds, starting tickets: ${startingTickets}`,
    );

    ScoreManager.StopLoop();
    TeamsManager.ResetTickets();
    ScoreManager.SetTickets(Teams.Team1Id, startingTickets);
    ScoreManager.SetTickets(Teams.Team2Id, startingTickets);

    ScoreUI.UpdateAllTickets(
      ScoreManager.GetTickets(Teams.Team1Id),
      ScoreManager.GetTickets(Teams.Team2Id),
      ScoreManager.startingTickets,
    );

    ScoreManager.StartLoop();
  }

  public static StartLoop(): void {
    if (ScoreManager.isRunning) {
      Logger.NewEvent(
        "ScoreManager.StartLoop",
        "Aborted. Loop already running",
      );
      return;
    }

    ScoreManager.isRunning = true;

    Logger.NewEvent("ScoreManager.StartLoop", "Started");

    (async () => {
      while (ScoreManager.isRunning) {
        ScoreManager.Update();
        await mod.Wait(ScoreManager.updateRate);
      }
    })();
  }

  public static StopLoop(): void {
    ScoreManager.isRunning = false;
    Logger.NewEvent("ScoreManager.StopLoop", "Stopped");
  }

  public static GetTickets(teamId: number): number {
    return TeamsManager.GetTickets(teamId);
  }

  public static GetTeam1Tickets(): number {
    return TeamsManager.GetTickets(Teams.Team1Id);
  }

  public static GetTeam2Tickets(): number {
    return TeamsManager.GetTickets(Teams.Team2Id);
  }

  public static RemoveTickets(teamId: number, amount: number): void {
    TeamsManager.RemoveTickets(teamId, amount);
  }

  public static SetTickets(teamId: number, tickets: number): void {
    TeamsManager.SetTickets(teamId, tickets);
  }

  private static Update(): void {
    const enabledPoints = CapturePointManager.GetEnabledPointsById();
    if (enabledPoints.size === 0) return;

    let team1TicketsToSubstract = 0;
    let team2TicketsToSubstract = 0;

    for (const point of enabledPoints.values()) {
      const ownerId = point.GetOwnerId();

      const ticketsToSubstract =
        point.ticketsBleedPerSecond * ScoreManager.updateRate;

      if (ownerId === Teams.Team1Id) {
        team2TicketsToSubstract += ticketsToSubstract;
      } else if (ownerId === Teams.Team2Id) {
        team1TicketsToSubstract += ticketsToSubstract;
      }
    }

    if (team1TicketsToSubstract <= 0 && team2TicketsToSubstract <= 0) return;

    if (team1TicketsToSubstract > 0) {
      ScoreManager.RemoveTickets(Teams.Team1Id, team1TicketsToSubstract);
    }

    if (team2TicketsToSubstract > 0) {
      ScoreManager.RemoveTickets(Teams.Team2Id, team2TicketsToSubstract);
    }

    const team1Tickets = ScoreManager.GetTickets(Teams.Team1Id);
    const team2Tickets = ScoreManager.GetTickets(Teams.Team2Id);

    ScoreUI.UpdateAllTickets(
      team1Tickets,
      team2Tickets,
      ScoreManager.startingTickets,
    );

    // Log only if at least one of the teams lost 100 or more tickets since the last update, or if any team reached 0 tickets
    if (team1Tickets % 100 === 0 || team2Tickets % 100 === 0) {
      Logger.NewEvent(
        "ScoreManager.Update",
        `Score update: Team ${Teams.Team1Id} : ${team1Tickets} (-${team1TicketsToSubstract}) / Team ${Teams.Team2Id} : ${team2Tickets} (-${team2TicketsToSubstract})`,
      );
    }

    if (team1Tickets <= 0) {
      ScoreManager.OnZeroTicketsReached(Teams.Team1Id);
      return;
    }

    if (team2Tickets <= 0) {
      ScoreManager.OnZeroTicketsReached(Teams.Team2Id);
    }
  }

  private static async OnZeroTicketsReached(
    losingTeamId: number,
  ): Promise<void> {
    Logger.NewEvent(
      "ScoreManager.OnZeroTicketsReached",
      `Zero tickets reached by Team ${losingTeamId}`,
    );

    if (!ScoreManager.isRunning) return;

    this.StopLoop();
    GameTimerManager.Stop();

    const winningTeamId = Teams.GetOtherTeamId(losingTeamId) ?? -1;
    ScoreManager.SetTickets(losingTeamId, 0);

    ScoreUI.UpdateAllTickets(
      ScoreManager.GetTickets(Teams.Team1Id),
      ScoreManager.GetTickets(Teams.Team2Id),
      ScoreManager.startingTickets,
    );

    Logger.NewEvent(
      "ScoreManager.OnZeroTicketsReached",
      `Final scores - Team ${winningTeamId}: ${ScoreManager.GetTickets(winningTeamId)} / Team ${losingTeamId}: ${ScoreManager.GetTickets(losingTeamId)}`,
    );

    const track = Math.random() < 0.5 ? 2 : 9;

    RadioManager.PlayStation({
      channel: RadioChannel.BFThemes,
      biome: RadioBiome.USEastCoast,
      amplitude: 3,
      tracks: [track],
    });

    await mod.Wait(5);

    mod.EndGameMode(mod.GetTeam(winningTeamId));
  }
}
