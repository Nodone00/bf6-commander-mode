import { CapturePointManager } from "../capturepoint/capturepoint-manager";
import { Teams, TeamsManager } from "../teams/teams";
import { Logger } from "../utils/debugger";
import { RadioManager, RadioChannel, RadioBiome } from "../sound/radio-manager";
import { ScoreUI, EndGameScoreUI } from "../ui/ui-score";
import { GameTimerManager } from "../timer/time-manager";
import { EndGameCamera } from "./endgame-camera";
import { SFX } from "../sound/sfx-spawner";
import { Vector } from "../utils/vector-math";
import { MusicManager } from "../sound/music-manager";
import { PlayerStates } from "../player/player-helpers";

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
    if (amount <= 0) return;
    if (!ScoreManager.isRunning) return;

    const previousTickets = ScoreManager.GetTickets(teamId);
    if (previousTickets <= 0) return;

    TeamsManager.RemoveTickets(teamId, amount);

    const currentTickets = ScoreManager.GetTickets(teamId);

    if (currentTickets <= 0) {
      void ScoreManager.OnZeroTicketsReached();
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
      ScoreManager.startingTickets,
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

    ScoreManager.OnGameEnding();
  }

  public static OnGameTimeEnded(): void {
    Logger.NewEvent(
      "ScoreManager.OnTimeEnded",
      "Time limit reached. Ending game.",
    );

    if (!ScoreManager.isRunning) return;

    this.StopLoop();
    GameTimerManager.Stop();

    void ScoreManager.OnGameEnding();
  }

  private static async OnGameEnding(): Promise<void> {
    ScoreUI.UpdateAllTickets(
      ScoreManager.GetTickets(Teams.Team1Id),
      ScoreManager.GetTickets(Teams.Team2Id),
      ScoreManager.startingTickets,
    );

    const team1Tickets = ScoreManager.GetTickets(Teams.Team1Id);
    const team2Tickets = ScoreManager.GetTickets(Teams.Team2Id);

    const isDraw = team1Tickets === team2Tickets;

    const winningTeamId =
      team1Tickets > team2Tickets ? Teams.Team1Id : Teams.Team2Id;

    const losingTeamId = Teams.GetOtherTeamId(winningTeamId);

    if (winningTeamId === null || losingTeamId === null) {
      Logger.NewError(
        "ScoreManager.OnGameEnding",
        "Could not determine winning or losing team.",
        1001,
      );
      mod.EndGameMode(mod.GetTeam(0));
      return;
    }

    const winningTeam = Teams.Get(winningTeamId);
    const losingTeam = Teams.Get(losingTeamId);

    if (winningTeam === null || losingTeam === null) {
      Logger.NewError(
        "ScoreManager.OnGameEnding",
        `Could not retrieve winning or losing team object for team IDs: ${winningTeamId}, ${losingTeamId}`,
        1002,
      );
      mod.EndGameMode(mod.GetTeam(0));
      return;
    }

    await mod.Wait(1);

    Logger.NewEvent(
      "ScoreManager.OnGameEnding",
      `Final scores = Winning Team: ${winningTeamId} - Team ${winningTeamId}: ${ScoreManager.GetTickets(winningTeamId)} / Team ${losingTeamId}: ${ScoreManager.GetTickets(losingTeamId)} - Draw: ${isDraw}`,
    );

    const allPlayers = mod.AllPlayers();
    for (let i = 0; i < mod.CountOf(allPlayers); i++) {
      const player = mod.ValueInArray(allPlayers, i) as mod.Player;
      if (!mod.IsPlayerValid(player)) continue;
      if (!PlayerStates.IsDeployed(player)) continue;
      mod.SetPlayerIncomingDamageFactor(player, 0);
      mod.SetPlayerMaxHealth(player, 500);
      mod.Heal(player, 500);
    }

    MusicManager.PlayForTeam(mod.MusicEvents.Core_Stinger_Negative, losingTeam);
    MusicManager.PlayForTeam(
      mod.MusicEvents.Core_Stinger_Positive,
      winningTeam,
    );

    /*SFX.SpawnAndPlay(
      mod.RuntimeSpawn_Common
        .SFX_UI_Gamemode_Shared_LeadChange_Positive_OneShot2D,
      Vector.Zero(),
      {
        volume: 0.8,
        receiverTeam: winningTeam,
      },
    );

    SFX.SpawnAndPlay(
      mod.RuntimeSpawn_Common
        .SFX_UI_Gamemode_Shared_LeadChange_Negative_OneShot2D,
      Vector.Zero(),
      {
        volume: 0.8,
        receiverTeam: losingTeam,
      },
    );*/

    EndGameCamera.EnableForAll();
    EndGameScoreUI.Init(winningTeamId);

    await mod.Wait(2);

    MusicManager.StopCore();

    const track = Math.random() < 0.5 ? 2 : 9;
    RadioManager.PlayStation({
      channel: RadioChannel.BFThemes,
      biome: RadioBiome.USEastCoast,
      amplitude: 3,
      tracks: [track],
    });

    await mod.Wait(8);

    ScoreManager.InitGameEnd(isDraw, winningTeam);
  }

  private static InitGameEnd(isDraw: boolean, winningTeam: mod.Team): void {
    if (isDraw) {
      mod.EndGameMode(mod.GetTeam(0));
    } else {
      mod.EndGameMode(winningTeam);
    }
  }
}
