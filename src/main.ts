import { Player, PlayerInteractPointManager } from "./player/player";
import { CapturePointManager } from "./capturepoint/capturepoint-manager";
import { Teams, TeamsManager } from "./teams/teams";
import { VOManager } from "./sound/vo-manager";
import { PlayerStates } from "./player/player-helpers";
import { ScoreManager } from "./score/score-manager";
import { Logger } from "./utils/debugger";
import { CapturePointRuntimeConfig } from "./capturepoint/capturepoint";
import { RadioChannel, RadioManager, RadioBiome } from "./sound/radio-manager";
import { ScoreUI } from "./ui/ui-score";
import { UITheme } from "./ui/ui-theme";
import { UIComponents_Score } from "./ui/ui-components";
import { GameTimerManager } from "./timer/time-manager";
import { CommanderInfoUI } from "./ui/ui-commander";
import { UI } from "./ui/ui";
import { V3, Vector } from "./utils/vector-math";
import { CommanderControlRoomsManager } from "./commander/core";
import { CommanderCameraManager } from "./commander/cameras";
import { CommanderTargeting } from "./commander/action";
import { CommanderActionRegistry } from "./commander/action";
import { RegisterCommanderWeapons } from "./commander/weapons";
import { RegisterCommanderSupplies } from "./commander/supplies";
import { VehicleManager } from "./vehicle/vehicle";
import { CommanderSFX, CommanderSFXManager } from "./commander/sound";

Logger.SetDebugLevel(Logger.DebugLevel.Event);

export const COMMANDER_SPAWN_MODE: "camera" | "ground" = "camera";

// HQ Configurations (position is set in Teams.Init())

export const TEAM_HEADQUARTERS = {
  [Teams.Team1Id]: {
    godotObjId: 201,
    position: V3.Create(0, 0, 0),
  },
  [Teams.Team2Id]: {
    godotObjId: 202,
    position: V3.Create(0, 0, 0),
  },
};

export const TEAM_FIXED_CAMERAS = {
  [Teams.Team1Id]: {
    godotObjId: 301,
  },
  [Teams.Team2Id]: {
    godotObjId: 302,
  },
};

// Capture Point Configurations

const CAPTURE_POINTS: CapturePointRuntimeConfig[] = [
  {
    godotObjId: 101,
    name: "Alpha",
    letter: "A",
    voFlag: mod.VoiceOverFlags.Alpha,
    captureTime: 20,
    neutralizationTime: 12,
    ticketsBleedPerSecond: 1,
  },
  {
    godotObjId: 102,
    name: "Bravo",
    letter: "B",
    voFlag: mod.VoiceOverFlags.Bravo,
    captureTime: 20,
    neutralizationTime: 12,
    ticketsBleedPerSecond: 5,
  },
];

// Gamemode Globals

export const GAMEMODE_DEFAULTS = {
  matchTimeLimitMinutes: 1,
  startingTickets: 1500,
  scoreUpdateRateSeconds: 5,
  captureAreaProgressUpdateRateSeconds: 0.5,
  initialActiveCapturePoints: ["A", "B"],
};

export const GAMEMODE_STATES = {
  initialized: false,
};

export const GAMEMODE_TEAM_UI = {
  ScoreTeam1: null as ScoreUI | null,
  ScoreTeam2: null as ScoreUI | null,
};

// Gamemode

export async function OnGameModeStarted(): Promise<void> {
  await mod.Wait(1);

  UITheme.Init();
  TeamsManager.Init();

  mod.SetGameModeTimeLimit(GAMEMODE_DEFAULTS.matchTimeLimitMinutes * 60);
  GameTimerManager.Init();

  CapturePointManager.Init(
    CAPTURE_POINTS,
    GAMEMODE_DEFAULTS.initialActiveCapturePoints,
    GAMEMODE_DEFAULTS.captureAreaProgressUpdateRateSeconds,
  );

  ScoreManager.Init(
    GAMEMODE_DEFAULTS.scoreUpdateRateSeconds,
    GAMEMODE_DEFAULTS.startingTickets,
  );

  CommanderControlRoomsManager.Init([
    {
      teamId: Teams.Team1Id,
      basePos: TEAM_HEADQUARTERS[Teams.Team1Id].position,
    },
    {
      teamId: Teams.Team2Id,
      basePos: TEAM_HEADQUARTERS[Teams.Team2Id].position,
    },
  ]);

  CommanderCameraManager.Init([
    mod.GetFixedCamera(TEAM_FIXED_CAMERAS[Teams.Team1Id].godotObjId),
    mod.GetFixedCamera(TEAM_FIXED_CAMERAS[Teams.Team2Id].godotObjId),
  ]);

  UIComponents_Score.ObjectiveFlag.ResetRegistry();
  GAMEMODE_TEAM_UI.ScoreTeam1 = new ScoreUI(Teams.Team1Id);
  GAMEMODE_TEAM_UI.ScoreTeam2 = new ScoreUI(Teams.Team2Id);
  UIComponents_Score.ObjectiveFlag.UpdateLayout();
  CapturePointManager.UpdateAllObjectiveFlagStates();

  CommanderActionRegistry.Clear();
  RegisterCommanderWeapons();
  RegisterCommanderSupplies();

  new CommanderInfoUI(Teams.Team1Id);
  new CommanderInfoUI(Teams.Team2Id);

  VOManager.Init();
  RadioManager.LoadPackage();

  GAMEMODE_STATES.initialized = true;
}

export function OnGameModeEnding(): void {
  VOManager.UnspawnAll();

  //VehicleManager.Reset(); TBD

  GAMEMODE_TEAM_UI.ScoreTeam1?.Destroy();
  GAMEMODE_TEAM_UI.ScoreTeam2?.Destroy();
}

// Player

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
  const ps = Player.GetOrCreate(player);

  if (ps && !PlayerStates.IsAIPlayer(player)) {
    const playerTeamId = Teams.GetId(mod.GetTeam(player));
    const pid = Player.GetId(player);

    PlayerInteractPointManager.SpawnPlayerInteractPoint(player);

    if (!ps.GetIsCommander() && !TeamsManager.HasCommander(playerTeamId)) {
      await mod.Wait(1);

      ps.SetIsCommander(true);

      const playerTeamId = Teams.GetId(mod.GetTeam(player));
      if (playerTeamId == null) {
        Logger.NewError(
          "OnPlayerDeployed",
          `Could not determine team for player ${ps.playerId} on deploy`,
          4,
        );
        return;
      }

      const fixedCameraConfig =
        TEAM_FIXED_CAMERAS[playerTeamId as keyof typeof TEAM_FIXED_CAMERAS];
      if (!fixedCameraConfig) {
        Logger.NewError(
          "OnPlayerDeployed",
          `No fixed camera configured for team id ${playerTeamId}`,
          5,
        );
        return;
      }

      await mod.Wait(1);

      if (COMMANDER_SPAWN_MODE === "camera") {
        mod.SetCameraTypeForPlayer(
          player,
          mod.Cameras.Fixed,
          fixedCameraConfig.godotObjId,
        );
        //mod.UndeployPlayer(player);
      }

      CommanderSFXManager.PlayForPlayer(
        player,
        CommanderSFX.CommanderLoadIntoPosition,
      );
      CommanderSFXManager.PlayForPlayer(
        player,
        CommanderSFX.CommanderInPosition,
      );
    } else if (ps.GetIsCommander()) {
      await mod.Wait(0.5);
      ps.SetIsCommander(true);
    }
  }
}

export function OnPlayerInteract(
  eventPlayer: mod.Player,
  eventInteractPoint: mod.InteractPoint,
): void {
  const pid = Player.GetId(eventPlayer);
  if (!pid) return;

  if (
    PlayerInteractPointManager.IsPlayerInteractPointId(
      eventPlayer,
      mod.GetObjId(eventInteractPoint),
    )
  ) {
    const otherTeamId = Teams.GetOtherTeamId(
      Teams.GetId(mod.GetTeam(eventPlayer)),
    );
    if (otherTeamId) {
      mod.SetTeam(eventPlayer, mod.GetTeam(otherTeamId));
      mod.UndeployPlayer(eventPlayer);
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

export function OnPlayerSwitchTeam(
  eventPlayer: mod.Player,
  eventTeam: mod.Team,
): void {
  void eventTeam;

  const ps = Player.Get(eventPlayer);
  if (!ps) return;

  CapturePointManager.DestroyCaptureAreaFlagForPlayerId(ps.playerId);

  if (ps.GetIsCommander()) {
    ps.SetIsCommander(false);
  }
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

export function OnPlayerUIButtonEvent(
  player: mod.Player,
  widget: mod.UIWidget,
  event: mod.UIButtonEvent,
): void {
  UI.OnButtonClick(player, widget, event);
}

// Portal Gadget

export function OnPortalGadgetFireStart(eventPlayer: mod.Player): void {
  const ps = Player.Get(eventPlayer);
  if (!ps || !ps.GetIsCommander()) return;

  if (ps.GetIsCommanderMenuLocked()) {
    CommanderSFXManager.PlayForPlayer(eventPlayer, CommanderSFX.ActionBlocked);
    return;
  }

  const teamId = Teams.GetId(mod.GetTeam(eventPlayer));
  if (teamId === null) return;

  const didStartTargeting = CommanderTargeting.AcquireTargetForMenu(
    {
      commander: eventPlayer,
      teamId,
    },
    COMMANDER_SPAWN_MODE === "ground", // fromPlayer = true to start raycast from player position instead of camera / tied to Set in Player.SetIsCommander
  );

  if (!didStartTargeting) {
    // logic on failed to start raycast (TBD)
  }
}

export function OnPortalGadgetLaserToggle(
  eventPlayer: mod.Player,
  eventBoolean: boolean,
): void {
  const ps = Player.Get(eventPlayer);
  if (!ps || !ps.GetIsCommander()) return;

  if (!eventBoolean) {
    mod.EnableScreenEffect(eventPlayer, mod.ScreenEffects.Stealth, true);
  } else {
    mod.EnableScreenEffect(eventPlayer, mod.ScreenEffects.Stealth, false);
  }
}

// Raycast

export function OnRayCastHit(
  eventPlayer: mod.Player,
  eventPoint: mod.Vector,
  eventNormal: mod.Vector,
): void {
  CommanderTargeting.OnRayCastHit(eventPlayer, eventPoint, eventNormal);
}

export function OnRayCastMissed(eventPlayer: mod.Player): void {
  CommanderTargeting.OnRayCastMissed(eventPlayer);
}

// Vehicles

export function OnVehicleSpawned(eventVehicle: mod.Vehicle): void {
  VehicleManager.OnVehicleSpawned(eventVehicle);
}

export function OnVehicleDestroyed(eventVehicle: mod.Vehicle): void {
  VehicleManager.OnVehicleDestroyed(eventVehicle);
}
