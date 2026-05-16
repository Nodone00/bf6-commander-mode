import { CapturePointManager } from "../capturepoint/capturepoint-manager";
import { Teams, TeamsManager } from "../teams/teams";
import { Logger } from "../utils/debugger";
import { RadioManager, RadioChannel, RadioBiome } from "../sound/radio-manager";

export class ScoreManager {
  private static isRunning = false;
  private static updateRate: number; // seconds
  private static maxScore: number;

  /**
   * @param updateRate Score refresh rate in seconds
   * @param maxScore Maximum score before triggering score limit reached event
   */
  public static Init(updateRate: number, maxScore: number): void {
    ScoreManager.updateRate = updateRate;
    ScoreManager.maxScore = maxScore;

    Logger.NewEvent(
      "ScoreManager.Init",
      `Initializing with update rate: ${updateRate} seconds, max score: ${maxScore}`,
    );

    ScoreManager.StopLoop();
    TeamsManager.ResetScore();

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

  public static GetScore(teamId: number): number {
    return TeamsManager.GetScore(teamId);
  }

  public static GetTeam1Score(): number {
    return TeamsManager.GetScore(Teams.Team1Id);
  }

  public static GetTeam2Score(): number {
    return TeamsManager.GetScore(Teams.Team2Id);
  }

  public static AddScore(teamId: number, amount: number): void {
    TeamsManager.AddScore(teamId, amount);
  }

  public static SetScore(teamId: number, score: number): void {
    TeamsManager.SetScore(teamId, score);
  }

  private static Update(): void {
    const enabledPoints = CapturePointManager.GetEnabledPointsById();
    if (enabledPoints.size === 0) return;

    let team1ScoreToAdd = 0;
    let team2ScoreToAdd = 0;

    for (const point of enabledPoints.values()) {
      const ownerId = point.GetOwnerId();

      const scoreToAdd = point.scorePerSecond * ScoreManager.updateRate;

      if (ownerId === Teams.Team1Id) {
        team1ScoreToAdd += scoreToAdd;
      } else if (ownerId === Teams.Team2Id) {
        team2ScoreToAdd += scoreToAdd;
      }
    }

    if (team1ScoreToAdd <= 0 && team2ScoreToAdd <= 0) return;

    if (team1ScoreToAdd > 0) {
      ScoreManager.AddScore(Teams.Team1Id, team1ScoreToAdd);
    }

    if (team2ScoreToAdd > 0) {
      ScoreManager.AddScore(Teams.Team2Id, team2ScoreToAdd);
    }

    const team1Score = ScoreManager.GetScore(Teams.Team1Id);
    const team2Score = ScoreManager.GetScore(Teams.Team2Id);

    Logger.NewEvent(
      "ScoreManager.Update",
      `Score updated: Team ${Teams.Team1Id} : ${team1Score} (+${team1ScoreToAdd}) / Team ${Teams.Team2Id} : ${team2Score} (+${team2ScoreToAdd})`,
    );

    if (team1Score >= ScoreManager.maxScore) {
      ScoreManager.OnScoreLimitReached(Teams.Team1Id);
      return;
    }

    if (team2Score >= ScoreManager.maxScore) {
      ScoreManager.OnScoreLimitReached(Teams.Team2Id);
    }
  }

  private static async OnScoreLimitReached(
    winningTeamId: number,
  ): Promise<void> {
    Logger.NewEvent(
      "ScoreManager.OnScoreLimitReached",
      `Score limit reached by Team ${winningTeamId}`,
    );

    this.StopLoop();
    TeamsManager.SetScore(winningTeamId, ScoreManager.maxScore);

    Logger.NewEvent(
      "ScoreManager.OnScoreLimitReached",
      `Final scores - Team ${winningTeamId}: ${ScoreManager.GetScore(winningTeamId)} / Team ${Teams.GetOtherTeamId(winningTeamId)}: ${ScoreManager.GetScore(Teams.GetOtherTeamId(winningTeamId) ?? -1)}`,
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
