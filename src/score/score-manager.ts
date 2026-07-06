import { CapturePointManager } from "../capturepoint/capturepoint-manager";
import { Teams, TeamsManager } from "../teams/teams";
import { Logger } from "../utils/debugger";
import { RadioManager, RadioChannel, RadioBiome } from "../sound/radio-manager";
import { ScoreUI, EndGameScoreUI } from "../ui/ui-score";
import { GameTimerManager } from "../timer/time-manager";
import { EndGameCamera } from "./endgame-camera";
import { MusicManager } from "../sound/music-manager";
import { PlayerStateChecks } from "../player/player-helpers";
import { VOEvents } from "../sound/vo-manager";
import { GamemodeConfig } from "../config/gamemode-config";
import { GamemodeRuntime } from "../gamemode/gamemode-runtime";

export class ScoreManager {
  private static isRunning = false;
  private static updateRate: number; // seconds
  public static startingTickets: number;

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
      ScoreManager.GetStartingTickets(),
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

  public static GetStartingTickets(): number {
    return ScoreManager.startingTickets;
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
    if (amount <= 0) return;
    if (!ScoreManager.isRunning) return;

    const previousTickets = ScoreManager.GetTickets(teamId);
    if (previousTickets <= 0) return;

    TeamsManager.RemoveTickets(teamId, amount);

    const currentTickets = ScoreManager.GetTickets(teamId);

    ScoreManager.PublishTicketsToUI();

    if (currentTickets <= 0) {
      void ScoreManager.OnZeroTicketsReached();
      return;
    }

    if (
      previousTickets >
        GamemodeConfig.VALUES.tickets.ticketsLowVoiceOverThreshold &&
      currentTickets <=
        GamemodeConfig.VALUES.tickets.ticketsLowVoiceOverThreshold
    ) {
      VOEvents.PlayTicketsLowWarning(teamId);
    }
  }

  public static AddTickets(teamId: number, amount: number): void {
    TeamsManager.AddTickets(teamId, amount);
  }

  public static SetTickets(teamId: number, tickets: number): void {
    TeamsManager.SetTickets(teamId, tickets);
  }

  private static Update(): void {
    const enabledPoints = CapturePointManager.GetEnabledPointsById();

    let team1TicketsToSubstract = 0;
    let team2TicketsToSubstract = 0;

    if (enabledPoints.size > 0) {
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
    }

    if (team1TicketsToSubstract > 0) {
      ScoreManager.RemoveTickets(Teams.Team1Id, team1TicketsToSubstract);
    }

    if (team2TicketsToSubstract > 0) {
      ScoreManager.RemoveTickets(Teams.Team2Id, team2TicketsToSubstract);
    }

    ScoreManager.PublishTicketsToUI();
  }

  private static PublishTicketsToUI(): void {
    ScoreUI.UpdateAllTickets(
      ScoreManager.GetTickets(Teams.Team1Id),
      ScoreManager.GetTickets(Teams.Team2Id),
      ScoreManager.GetStartingTickets(),
    );
  }

  private static OnZeroTicketsReached(): void {
    Logger.NewEvent(
      "ScoreManager.OnZeroTicketsReached",
      `Zero tickets reached by a team. Ending Game.`,
    );

    if (!ScoreManager.isRunning) return;

    this.StopLoop();
    GameTimerManager.Stop();

    void GamemodeRuntime.EndMatch();
  }

  public static OnGameTimeEnded(): void {
    Logger.NewEvent(
      "ScoreManager.OnTimeEnded",
      "Time limit reached. Ending game.",
    );

    if (!ScoreManager.isRunning) return;

    this.StopLoop();
    GameTimerManager.Stop();

    void GamemodeRuntime.EndMatch();
  }
}
