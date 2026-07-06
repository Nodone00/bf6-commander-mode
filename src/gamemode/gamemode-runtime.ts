import { Player } from "../player/player";
import { CapturePointManager } from "../capturepoint/capturepoint-manager";
import { Teams, TeamsManager } from "../teams/teams";
import { VOManager } from "../sound/vo-manager";
import { ScoreManager } from "../score/score-manager";
import { RadioChannel, RadioManager, RadioBiome } from "../sound/radio-manager";
import { EndGameScoreUI, ScoreUI } from "../ui/ui-score";
import { UITheme } from "../ui/ui-theme";
import { UIComponents_Score } from "../ui/ui-capturepoint";
import { GameTimerManager } from "../timer/time-manager";
import { CommanderControlRoomsManager } from "../commander/control-room";
import { CommanderCameraManager } from "../commander/camera";
import { CommanderActionRegistry } from "../commander/action";
import { RegisterCommanderWeapons } from "../commander/weapons";
import { RegisterCommanderSupplies } from "../commander/supplies";
import { CommanderOutpost } from "../commander/outposts";
import { MusicManager } from "../sound/music-manager";
import { EndGameCamera } from "../score/endgame-camera";
import { Scoreboard } from "../ui/ui-scoreboard";
import { MapConfig } from "../config/map-config";
import { GamemodeConfig } from "../config/gamemode-config";
import { DebugConfig } from "../config/debug-config";
import { CommanderBoundaries } from "../commander/boundaries";
import { Logger } from "../utils/debugger";
import { PlayerStateChecks } from "../player/player-helpers";
import { CommanderManager } from "../commander/commander-manager";
import {
  CommanderActionMenuUI,
  CommanderControlsUI,
  CommanderTargetUI,
  CommanderViewUI,
} from "../ui/ui-commander";
import { MapVehicleSpawnersManager } from "../vehicle/vehicles-manager";

interface MatchEndResults {
  isDraw: boolean;
  winningTeam: mod.Team;
  losingTeam: mod.Team;
}

export class GamemodeRuntime {
  private static initialized = false;
  private static matchStarted = false;
  private static matchEnding = false;

  public static GetIsInitialized(): boolean {
    return GamemodeRuntime.initialized;
  }

  public static SetInitialized(value: boolean): void {
    GamemodeRuntime.initialized = value;
  }

  public static GetHasMatchStarted(): boolean {
    return GamemodeRuntime.matchStarted;
  }

  public static SetMatchStarted(value: boolean): void {
    GamemodeRuntime.matchStarted = value;
  }

  private static SetMatchEnding(value: boolean): void {
    GamemodeRuntime.matchEnding = value;
  }

  public static GetMatchEnding(): boolean {
    return GamemodeRuntime.matchEnding;
  }

  public static Initialize(): void {
    GamemodeRuntime.SetInitialized(false);
    GamemodeRuntime.SetMatchStarted(false);
    GamemodeRuntime.SetMatchEnding(false);

    UITheme.Init();
    TeamsManager.Init();

    DebugConfig.SetCommanderSpawnMode("camera"); // TODO: Remove

    mod.SetGameModeTimeLimit(
      GamemodeConfig.VALUES.gameTime.matchTimeLimitMinutes * 60 +
        GamemodeConfig.VALUES.gameTime.preMatchCountdownSeconds,
    );

    CapturePointManager.Init(
      MapConfig.CAPTURE_POINTS,
      GamemodeConfig.VALUES.captureAreaProgressUpdateRateSeconds,
    );

    CommanderControlRoomsManager.Init([
      {
        teamId: Teams.Team1Id,
        basePos: MapConfig.TEAM_HEADQUARTERS[Teams.Team1Id].position,
      },
      {
        teamId: Teams.Team2Id,
        basePos: MapConfig.TEAM_HEADQUARTERS[Teams.Team2Id].position,
      },
    ]);

    CommanderOutpost.Init(MapConfig.TEAM_COMMANDER_OUTPOSTS);

    CommanderCameraManager.Init([
      MapConfig.TEAM_FIXED_CAMERAS[Teams.Team1Id].godotObjId,
      MapConfig.TEAM_FIXED_CAMERAS[Teams.Team2Id].godotObjId,
    ]);

    CommanderActionRegistry.Clear();
    RegisterCommanderWeapons();
    RegisterCommanderSupplies();

    CommanderBoundaries.Init();

    EndGameCamera.Init(MapConfig.ENDGAME_FIXED_CAMERA);

    VOManager.Init();
    RadioManager.LoadPackage();

    MusicManager.LoadPackage(mod.MusicPackages.Core);

    GamemodeRuntime.SetInitialized(true);
  }

  public static StartMatch(): void {
    ScoreManager.Init(
      GamemodeConfig.VALUES.scoreUpdateRateSeconds,
      GamemodeConfig.VALUES.tickets.startingAmount,
    );

    UIComponents_Score.ObjectiveFlag.ResetRegistry();

    new ScoreUI(Teams.Team1Id, DebugConfig.DEFAULTS.generalHudEnabled);
    new ScoreUI(Teams.Team2Id, DebugConfig.DEFAULTS.generalHudEnabled);

    Player.ResetAllPlayersScoreValues();

    UIComponents_Score.ObjectiveFlag.UpdateLayout();
    CapturePointManager.UpdateAllObjectiveFlagStates();

    GamemodeRuntime.SetMatchStarted(true);

    GameTimerManager.Init();

    const allPlayers = mod.AllPlayers();
    const playerCount = mod.CountOf(allPlayers);

    for (let i = 0; i < playerCount; i++) {
      const player = mod.ValueInArray(allPlayers, i);
      const ps = Player.GetOrCreate(player);
      if (ps) {
        ps.SetPreMatchInputRestrictions(false);
        Scoreboard.UpdatePlayer(player);
      }
    }

    MapVehicleSpawnersManager.Init();
  }

  public static async EndMatch(): Promise<void> {
    if (GamemodeRuntime.GetMatchEnding()) return;

    GamemodeRuntime.SetMatchEnding(true);

    ScoreManager.StopLoop();
    GameTimerManager.Stop();
    CommanderCameraManager.StopAll();

    ScoreUI.UpdateAllTickets(
      ScoreManager.GetTickets(Teams.Team1Id),
      ScoreManager.GetTickets(Teams.Team2Id),
      ScoreManager.GetStartingTickets(),
    );

    const matchEndResults = GamemodeRuntime.GetMatchEndResults();
    if (!matchEndResults) {
      GamemodeRuntime.InitGamemodeEnd(true);
      return;
    }

    const { isDraw, winningTeam, losingTeam } = matchEndResults;

    await mod.Wait(1);

    Logger.NewEvent(
      "ScoreManager.OnGameEnding",
      `Final scores = Winning Team: ${mod.GetObjId(winningTeam)} - Team ${mod.GetObjId(winningTeam)}: ${ScoreManager.GetTickets(mod.GetObjId(winningTeam))} / Team ${mod.GetObjId(losingTeam)}: ${ScoreManager.GetTickets(mod.GetObjId(losingTeam))} - Draw: ${isDraw}`,
    );

    GamemodeRuntime.DestroyCommanderUIs();
    ScoreUI.DestroyAll();
    CommanderOutpost.EndAllInteractions();

    GamemodeRuntime.ApplyMatchEndPlayerStateChecks();

    GamemodeRuntime.PlayMatchEndResultSFX(isDraw, winningTeam, losingTeam);

    EndGameCamera.EnableForAll();
    EndGameScoreUI.Init(mod.GetObjId(winningTeam));

    await mod.Wait(2);

    GamemodeRuntime.StartMatchEndRadioMusic();

    await mod.Wait(8);

    GamemodeRuntime.InitGamemodeEnd(isDraw, winningTeam);
  }

  private static GetMatchEndResults(): MatchEndResults | null {
    const team1Tickets = ScoreManager.GetTickets(Teams.Team1Id);
    const team2Tickets = ScoreManager.GetTickets(Teams.Team2Id);

    const isDraw = team1Tickets === team2Tickets;
    const winningTeamId = isDraw
      ? Teams.NeutralId
      : team1Tickets > team2Tickets
        ? Teams.Team1Id
        : Teams.Team2Id;

    const losingTeamId = Teams.GetOtherTeamId(winningTeamId);

    if (winningTeamId === null || losingTeamId === null) {
      Logger.NewError(
        "ScoreManager.OnGameEnding",
        "Could not determine winning or losing team.",
        19,
      );
      mod.EndGameMode(mod.GetTeam(0));
      return null;
    }

    const winningTeam = Teams.Get(winningTeamId);
    const losingTeam = Teams.Get(losingTeamId);

    if (winningTeam === null || losingTeam === null) {
      Logger.NewError(
        "ScoreManager.OnGameEnding",
        `Could not retrieve winning or losing team object for team IDs: ${winningTeamId}, ${losingTeamId}`,
        20,
      );
      mod.EndGameMode(mod.GetTeam(0));
      return null;
    }

    return { isDraw, winningTeam, losingTeam };
  }

  private static DestroyCommanderUIs(): void {
    const team1CommanderPlayerId =
      CommanderManager.GetCommanderPlayerIdForTeamId(Teams.Team1Id);
    const team2CommanderPlayerId =
      CommanderManager.GetCommanderPlayerIdForTeamId(Teams.Team2Id);
    const commanderPlayerIds = [
      team1CommanderPlayerId,
      team2CommanderPlayerId,
    ].filter((id) => id !== null) as number[];

    for (const playerId of commanderPlayerIds) {
      CommanderActionMenuUI.DestroyByPlayerId(playerId);
      CommanderTargetUI.DestroyByPlayerId(playerId);
      CommanderViewUI.DestroyByPlayerId(playerId);
      CommanderControlsUI.DestroyByPlayerId(playerId);
    }
  }

  private static ApplyMatchEndPlayerStateChecks(): void {
    const allPlayers = mod.AllPlayers();
    for (let i = 0; i < mod.CountOf(allPlayers); i++) {
      const player = mod.ValueInArray(allPlayers, i) as mod.Player;
      if (!mod.IsPlayerValid(player)) continue;
      if (!PlayerStateChecks.IsDeployed(player)) continue;
      mod.EnableUIInputMode(true, player);
      mod.SetPlayerIncomingDamageFactor(player, 0);
      mod.SetPlayerMaxHealth(player, 500);
      mod.Heal(player, 500);
    }
  }

  private static PlayMatchEndResultSFX(
    isDraw: boolean,
    winningTeam: mod.Team,
    losingTeam: mod.Team,
  ): void {
    if (isDraw) {
      MusicManager.PlayForTeam(
        mod.MusicEvents.Core_Stinger_Negative,
        losingTeam,
      );
      MusicManager.PlayForTeam(
        mod.MusicEvents.Core_Stinger_Negative,
        winningTeam,
      );
    } else {
      MusicManager.PlayForTeam(
        mod.MusicEvents.Core_Stinger_Negative,
        losingTeam,
      );
      MusicManager.PlayForTeam(
        mod.MusicEvents.Core_Stinger_Positive,
        winningTeam,
      );
    }
  }

  private static async StartMatchEndRadioMusic(): Promise<void> {
    MusicManager.StopCore();

    RadioManager.Stop();
    RadioManager.ClearQueue();

    await mod.Wait(0.1);

    const track = Math.random() < 0.5 ? 2 : 9;
    RadioManager.PlayStation({
      channel: RadioChannel.BFThemes,
      biome: RadioBiome.USEastCoast,
      amplitude: 3,
      tracks: [track],
    });
  }

  private static InitGamemodeEnd(
    isDraw: boolean,
    winningTeam?: mod.Team,
  ): void {
    if (isDraw) {
      mod.EndGameMode(mod.GetTeam(0));
    } else if (winningTeam) {
      mod.EndGameMode(winningTeam);
    } else {
      Logger.NewError(
        "GamemodeRuntime.InitGamemodeEnd",
        "Winning team is undefined for non-draw match end.",
        21,
      );
      mod.EndGameMode(mod.GetTeam(0));
    }
  }
}
