import { Player } from "./player/player";
import { CapturePointManager } from "./capturepoint/capturepoint-manager";
import { Teams, TeamsManager } from "./teams/teams";
import { VOManager } from "./sound/vo-manager";
import { PlayerStates } from "./player/player-helpers";
import { ScoreManager } from "./score/score-manager";
import { Logger } from "./utils/debugger";
import { CapturePointRuntimeConfig } from "./capturepoint/capturepoint";
import { RadioChannel, RadioManager, RadioBiome } from "./sound/radio-manager";
import { ScoreUI } from "./ui/ui-score";

Logger.SetDebugLevel(Logger.DebugLevel.Event);

// Capture Point Configurations

const INITIAL_ACTIVE_POINT_LETTERS = ["A", "B"];

const CAPTURE_POINTS: CapturePointRuntimeConfig[] = [
  {
    godotObjId: 101,
    name: "Alpha",
    letter: "A",
    voFlag: mod.VoiceOverFlags.Alpha,
    captureTime: 20,
    neutralizationTime: 12,
    scorePerSecond: 1,
  },
  {
    godotObjId: 102,
    name: "Bravo",
    letter: "B",
    voFlag: mod.VoiceOverFlags.Bravo,
    captureTime: 20,
    neutralizationTime: 12,
    scorePerSecond: 5,
  },
];

// Gamemode Globals

const GAMEMODE_DEFAULTS = {
  scoreUpdateRateSeconds: 5,
  scoreMaximum: 100,
};

const GAMEMODE_STATES = {
  initialized: false,
};

const GAMEMODE_UI = {
  Score: null as ScoreUI | null,
};

// Event Handlers

export async function OnGameModeStarted(): Promise<void> {
  await mod.Wait(1);

  TeamsManager.Init();
  CapturePointManager.Init(CAPTURE_POINTS, INITIAL_ACTIVE_POINT_LETTERS);
  ScoreManager.Init(
    GAMEMODE_DEFAULTS.scoreUpdateRateSeconds,
    GAMEMODE_DEFAULTS.scoreMaximum,
  );

  GAMEMODE_UI.Score = new ScoreUI();

  VOManager.Init();
  RadioManager.LoadPackage();

  GAMEMODE_STATES.initialized = true;
}

export async function OnPlayerJoinGame(player: mod.Player): Promise<void> {
  Logger.NewEvent(
    "OnPlayerJoinGame",
    `Player joined game, playerId: ${mod.GetObjId(player)}`,
  );

  Player.GetOrCreate(player);

  (async () => {
    while (!GAMEMODE_STATES.initialized) {
      await mod.Wait(1);
    }

    Logger.NewEvent(
      "OnPlayerJoinGame",
      `Playing radio station for player ${mod.GetObjId(player)} on join`,
    );

    const track = Math.random() < 0.5 ? 2 : 9;

    RadioManager.PlayStationForPlayer({
      channel: RadioChannel.BFThemes,
      biome: RadioBiome.USEastCoast,
      amplitude: 3,
      tracks: [track],
      player: player,
    });

    await mod.Wait(20);

    const fadeDuration = 5;
    const steps = 10;
    const waitPerStep = fadeDuration / steps;
    const startVolume = 3;

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const volume = startVolume * (1 - t);

      mod.SetMusicParam(mod.MusicParams.Radio_Amplitude, volume, player);

      await mod.Wait(waitPerStep);
    }

    mod.PlayMusic(mod.MusicEvents.Radio_Stop, player);
  })();

  /*let playingTrackIndex = 0;

    while (true) {
      await mod.Wait(120);

      ++playingTrackIndex;

      RadioManager.QueueValidatedTrack(
        RadioChannel.BFThemes,
        RadioBiome.USEastCoast,
        playingTrackIndex,
      );

      RadioManager.NextQueuedTrackForTeam(Teams.Team1Id);
      RadioManager.NextQueuedTrackForTeam(Teams.Team2Id);

      Logger.NewEvent(
        "ScoreManager.OnScoreLimitReached",
        `Queued next track for both teams: ${playingTrackIndex}`,
      );
    }*/
}

export async function OnPlayerDeployed(player: mod.Player): Promise<void> {
  Player.GetOrCreate(player);

  if (!PlayerStates.IsAIPlayer(player)) {
    await mod.Wait(0.5);

    if (Teams.GetId(mod.GetTeam(player)) === Teams.Team1Id) {
      mod.SetTeam(player, mod.GetTeam(Teams.Team2Id));
    } else {
      mod.SetTeam(player, mod.GetTeam(Teams.Team1Id));
    }
  }
}

export function OnPlayerEnterCapturePoint(
  eventPlayer: mod.Player,
  eventCapturePoint: mod.CapturePoint,
): void {
  Logger.NewEvent(
    OnPlayerEnterCapturePoint.name,
    `[CP Event Enter] player: ${mod.GetObjId(eventPlayer)}, point: ${mod.GetObjId(eventCapturePoint)}`,
  );

  CapturePointManager.OnPlayerEnterCapturePoint(eventPlayer, eventCapturePoint);
}

export function OnPlayerExitCapturePoint(
  eventPlayer: mod.Player,
  eventCapturePoint: mod.CapturePoint,
): void {
  Logger.NewEvent(
    OnPlayerExitCapturePoint.name,
    `[CP Event Exit] player: ${mod.GetObjId(eventPlayer)}, point: ${mod.GetObjId(eventCapturePoint)}`,
  );

  CapturePointManager.OnPlayerExitCapturePoint(eventPlayer, eventCapturePoint);
}

export function OnCapturePointCapturing(
  eventCapturePoint: mod.CapturePoint,
): void {
  CapturePointManager.OnCapturePointCapturing(eventCapturePoint);
}

export function OnCapturePointCaptured(
  eventCapturePoint: mod.CapturePoint,
): void {
  CapturePointManager.OnCapturePointCaptured(eventCapturePoint);
}

export function OnCapturePointLost(eventCapturePoint: mod.CapturePoint): void {
  CapturePointManager.OnCapturePointLost(eventCapturePoint);
}

export function OnPlayerDied(
  eventPlayer: mod.Player,
  eventOtherPlayer: mod.Player,
  eventDeathType: mod.DeathType,
  eventWeaponUnlock: mod.WeaponUnlock,
): void {
  void eventOtherPlayer;
  void eventDeathType;
  void eventWeaponUnlock;

  Player.Get(eventPlayer)?.OnDeath();
}

export function OnPlayerLeaveGame(eventNumber: number): void {
  Player.RemoveById(eventNumber);
}

export function OnGameModeEnding(): void {
  VOManager.UnspawnAll();

  GAMEMODE_UI.Score?.Destroy();
}
