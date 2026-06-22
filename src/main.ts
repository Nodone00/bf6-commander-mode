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
import { CommanderControlRoomsManager } from "./commander/control-room";
import {
  CameraZoomLevel,
  CommanderCameraManager,
  CommanderCameraSession,
} from "./commander/camera";
import { CommanderTargeting } from "./commander/action";
import { CommanderActionRegistry } from "./commander/action";
import {
  CommanderGroundRaycast,
  RegisterCommanderWeapons,
} from "./commander/weapons";
import { RegisterCommanderSupplies } from "./commander/supplies";
import { VehicleManager } from "./vehicle/vehicle";
import {
  CommanderPlayerSFX,
  CommanderSFX,
  CommanderSFXManager,
} from "./commander/sound";
import { InteractPointUI } from "./ui/ui-interact-point";
import { VFX } from "./vfx/vfx-spawner";
import { WorldIcons } from "./ui/worldicons";
import { PCT } from "./utils/pct";
import { CommanderOutpost } from "./commander/outposts";
import { MusicManager } from "./sound/music-manager";

Logger.SetDebugLevel(Logger.DebugLevel.Event);

export const DEBUG_CONFIG = {
  commanderSpawnMode: "camera" as "camera" | "ground",
  generalHudEnabled: true,
  teleportConfig: {
    enabled: true,
    currentIndex: 0,
    teleportCoords: [
      mod.CreateVector(201.7916, 710.5, 537.0762),
      mod.CreateVector(-446.6875, 706.2178, 483.6308),
    ],
  },
};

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

export const TEAM_COMMANDER_OUTPOSTS = {
  [Teams.Team1Id]: {
    interactPointPosition: mod.CreateVector(201.7916, 710.5, 537.0762),
  },
  [Teams.Team2Id]: {
    interactPointPosition: mod.CreateVector(-446.6875, 706.2178, 483.6308),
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
    position: V3.Create(0, 0, 0), // Set in CapturePointManager.Init()
    captureTime: 20,
    neutralizationTime: 12,
    ticketsBleedPerSecond: 2,
  },
  {
    godotObjId: 102,
    name: "Bravo",
    letter: "B",
    voFlag: mod.VoiceOverFlags.Bravo,
    position: V3.Create(0, 0, 0), // Set in CapturePointManager.Init()
    captureTime: 20,
    neutralizationTime: 12,
    ticketsBleedPerSecond: 2,
  },
  {
    godotObjId: 103,
    name: "Charlie",
    letter: "C",
    voFlag: mod.VoiceOverFlags.Charlie,
    position: V3.Create(0, 0, 0), // Set in CapturePointManager.Init()
    captureTime: 20,
    neutralizationTime: 12,
    ticketsBleedPerSecond: 2,
  },
  {
    godotObjId: 104,
    name: "Delta",
    letter: "D",
    voFlag: mod.VoiceOverFlags.Delta,
    position: V3.Create(0, 0, 0), // Set in CapturePointManager.Init()
    captureTime: 20,
    neutralizationTime: 12,
    ticketsBleedPerSecond: 2,
  },
  {
    godotObjId: 105,
    name: "Echo",
    letter: "E",
    voFlag: mod.VoiceOverFlags.Echo,
    position: V3.Create(0, 0, 0), // Set in CapturePointManager.Init()
    captureTime: 20,
    neutralizationTime: 12,
    ticketsBleedPerSecond: 2,
  },
];

// Gamemode Globals

export const GAMEMODE_DEFAULTS = {
  matchTimeLimitMinutes: 45,
  startingTickets: 4000,
  scoreUpdateRateSeconds: 5,
  ticketsBleedPerPlayerDeploy: 1,
  captureAreaProgressUpdateRateSeconds: 1, // higher = more performance, lower = smoother capture area progress bar (0.5 is probably lowest acceptable)
  initialActiveCapturePoints: ["A", "B", "C", "D", "E"],
};

export const GAMEMODE_STATES = {
  initialized: false,
};

export const GAMEMODE_TEAM_UI = {
  ScoreTeam1: null as ScoreUI | null,
  ScoreTeam2: null as ScoreUI | null,
};

// Gamemode

export function SetCommanderSpawnMode(mode: "camera" | "ground"): void {
  DEBUG_CONFIG.commanderSpawnMode = mode;
}

export async function OnGameModeStarted(): Promise<void> {
  await mod.Wait(1);

  PCT.Initialize(303, "1234");

  UITheme.Init();
  TeamsManager.Init();

  SetCommanderSpawnMode("camera"); // TODO: Remove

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

  CommanderOutpost.Init(TEAM_COMMANDER_OUTPOSTS);

  CommanderCameraManager.Init([
    mod.GetFixedCamera(TEAM_FIXED_CAMERAS[Teams.Team1Id].godotObjId),
    mod.GetFixedCamera(TEAM_FIXED_CAMERAS[Teams.Team2Id].godotObjId),
  ]);

  UIComponents_Score.ObjectiveFlag.ResetRegistry();
  GAMEMODE_TEAM_UI.ScoreTeam1 = new ScoreUI(
    Teams.Team1Id,
    DEBUG_CONFIG.generalHudEnabled,
  );
  GAMEMODE_TEAM_UI.ScoreTeam2 = new ScoreUI(
    Teams.Team2Id,
    DEBUG_CONFIG.generalHudEnabled,
  );
  UIComponents_Score.ObjectiveFlag.UpdateLayout();
  CapturePointManager.UpdateAllObjectiveFlagStates();

  new CommanderInfoUI(Teams.Team1Id, DEBUG_CONFIG.generalHudEnabled);
  new CommanderInfoUI(Teams.Team2Id, DEBUG_CONFIG.generalHudEnabled);

  CommanderActionRegistry.Clear();
  RegisterCommanderWeapons();
  RegisterCommanderSupplies();

  VOManager.Init();
  RadioManager.LoadPackage();

  //MusicManager.LoadPackage(mod.MusicPackages.Core);
  //MusicManager.SetGlobalParam(mod.MusicParams.Core_Amplitude, 0.5);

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
  const playerIsAI = PlayerStates.IsPlayerAI(player);

  if (!playerIsAI) {
    Logger.NewEvent(
      "OnPlayerJoinGame",
      `Player joined game, playerId: ${mod.GetObjId(player)}`,
    );
  }

  Player.GetOrCreate(player);

  if (!playerIsAI) {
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
  }
}

export async function OnPlayerDeployed(player: mod.Player): Promise<void> {
  PCT.PCTOnPlayerDeployed(player).catch((error: unknown) => {
    void error;
  });

  const ps = Player.GetOrCreate(player);
  if (!ps) return;

  const playerTeamId = Teams.GetId(mod.GetTeam(player));

  if (!PlayerStates.IsPlayerAI(player)) {
    PlayerInteractPointManager.SpawnPlayerInteractPoint(player);
  }

  ScoreManager.RemoveTickets(
    playerTeamId,
    GAMEMODE_DEFAULTS.ticketsBleedPerPlayerDeploy,
  );
}

export function OnPlayerUndeploy(eventPlayer: mod.Player): void {
  PCT.OnPlayerUndeploy(eventPlayer);
}

export function OnPlayerInteract(
  eventPlayer: mod.Player,
  eventInteractPoint: mod.InteractPoint,
): void {
  PCT.PCTOnPlayerInteract(eventPlayer, eventInteractPoint).catch(
    (error: unknown) => {
      void error;
    },
  );

  const pid = Player.GetId(eventPlayer);
  if (pid === null) return;

  if (
    CommanderOutpost.IsOutpostInteractPoint(mod.GetObjId(eventInteractPoint))
  ) {
    CommanderOutpost.OnPlayerInteract(eventPlayer, eventInteractPoint);
    return;
  }

  if (
    PlayerInteractPointManager.IsPlayerInteractPointId(
      eventPlayer,
      mod.GetObjId(eventInteractPoint),
    )
  ) {
    InteractPointUI.ShowOrCreate(eventPlayer);
    PlayerInteractPointManager.ClearPlayerInteractPoint(pid);
  }
}

export function OnPlayerEnterCapturePoint(
  eventPlayer: mod.Player,
  eventCapturePoint: mod.CapturePoint,
): void {
  /*Logger.NewEvent(
    OnPlayerEnterCapturePoint.name,
    `[CP Event Enter] player: ${mod.GetObjId(eventPlayer)}, point: ${mod.GetObjId(eventCapturePoint)}`,
  );*/
  CapturePointManager.OnPlayerEnterCapturePoint(eventPlayer, eventCapturePoint);
}

export function OnPlayerExitCapturePoint(
  eventPlayer: mod.Player,
  eventCapturePoint: mod.CapturePoint,
): void {
  /*Logger.NewEvent(
    OnPlayerExitCapturePoint.name,
    `[CP Event Exit] player: ${mod.GetObjId(eventPlayer)}, point: ${mod.GetObjId(eventCapturePoint)}`,
  );*/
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
  PCT.PCTOnPlayerUIButtonEvent(player, widget, event).catch(
    (error: unknown) => {
      void error;
    },
  );

  UI.OnButtonClick(player, widget, event);
}

// Portal Gadget

export function OnPortalGadgetFireStart(eventPlayer: mod.Player): void {
  if (PCT.IsPlayerDirector(eventPlayer)) {
    PCT.PCTOnPortalGadgetFireStart(eventPlayer);
  }

  const ps = Player.Get(eventPlayer);
  if (!ps || !ps.GetIsCommander()) return;

  if (ps.GetIsCommanderMenuDisabled()) {
    return;
  }

  if (ps.GetIsCommanderMenuLocked()) {
    CommanderSFXManager.PlayForPlayer(
      eventPlayer,
      CommanderPlayerSFX.ActionBlocked,
    );
    return;
  }

  if (CommanderGroundRaycast.HasPending(eventPlayer)) {
    CommanderSFXManager.PlayForPlayer(
      eventPlayer,
      CommanderPlayerSFX.ActionBlocked,
    );
    return;
  }

  const teamId = Teams.GetId(mod.GetTeam(eventPlayer));
  if (teamId === null) return;

  const didStartTargeting = CommanderTargeting.AcquireTargetForMenu(
    {
      commander: eventPlayer,
      teamId,
    },
    DEBUG_CONFIG.commanderSpawnMode === "ground", // fromPlayer = true to start raycast from player position instead of camera / tied to Set in Player.SetIsCommander
  );

  if (!didStartTargeting) {
    // logic on failed to start raycast (TBD)
  }
}

export function OnPortalGadgetFireStop(eventPlayer: mod.Player): void {
  if (PCT.IsPlayerDirector(eventPlayer)) {
    PCT.PCTOnPortalGadgetFireStop(eventPlayer);
  }
}

export function OnPortalGadgetLaserToggle(
  eventPlayer: mod.Player,
  eventBoolean: boolean,
): void {
  if (PCT.IsPlayerDirector(eventPlayer)) {
    PCT.PCTOnPortalGadgetLaserToggle(eventPlayer, eventBoolean);
  }

  const ps = Player.Get(eventPlayer);
  if (!ps || !ps.GetIsCommander()) return;

  const cameraSession = CommanderCameraManager.GetSessionForPlayer(eventPlayer);
  if (!cameraSession) {
    if (DEBUG_CONFIG.teleportConfig.enabled) {
      const teleportCoords =
        DEBUG_CONFIG.teleportConfig.teleportCoords[
          DEBUG_CONFIG.teleportConfig.currentIndex
        ];
      mod.Teleport(eventPlayer, teleportCoords, 0);
      DEBUG_CONFIG.teleportConfig.currentIndex =
        (DEBUG_CONFIG.teleportConfig.currentIndex + 1) %
        DEBUG_CONFIG.teleportConfig.teleportCoords.length;
    }
    return;
  }

  const currentZoomLevel = cameraSession.GetZoomLevel();
  let nextZoomLevel: CameraZoomLevel;

  if (CommanderCameraSession.IsViewRotationEnabled()) {
    if (currentZoomLevel === CameraZoomLevel.Normal) {
      nextZoomLevel = CameraZoomLevel.Far;
    } else if (currentZoomLevel === CameraZoomLevel.Far) {
      nextZoomLevel = CameraZoomLevel.Close;
    } else {
      nextZoomLevel = CameraZoomLevel.Normal;
    }
  } else {
    if (currentZoomLevel === CameraZoomLevel.Normal) {
      nextZoomLevel = CameraZoomLevel.Far;
    } else {
      nextZoomLevel = CameraZoomLevel.Normal;
    }
  }

  cameraSession.SetZoomLevel(nextZoomLevel);
}

export function OnPortalGadgetAimStart(eventPlayer: mod.Player): void {
  if (PCT.IsPlayerDirector(eventPlayer)) {
    PCT.PCTOnPortalGadgetAimStart(eventPlayer);
  }

  const ps = Player.Get(eventPlayer);
  if (!ps || !ps.GetIsCommander()) return;

  const cameraSession = CommanderCameraManager.GetSessionForPlayer(eventPlayer);
  if (!cameraSession) return;

  if (CommanderCameraSession.IsViewRotationEnabled()) {
    cameraSession.RotateViewQuarterTurn();
  } else {
    const cameraZoomLevel = cameraSession.GetZoomLevel();

    cameraSession.SetZoomLevel(
      cameraZoomLevel === CameraZoomLevel.Close
        ? CameraZoomLevel.Normal
        : CameraZoomLevel.Close,
    );
  }
}

export function OnPortalGadgetAimStop(eventPlayer: mod.Player): void {
  if (PCT.IsPlayerDirector(eventPlayer)) {
    PCT.PCTOnPortalGadgetAimStop(eventPlayer);
  }
}

// Raycast

export function OnRayCastHit(
  eventPlayer: mod.Player,
  eventPoint: mod.Vector,
  eventNormal: mod.Vector,
): void {
  Logger.NewEvent(
    "OnRayCastHit",
    `Raycast hit by player ${mod.GetObjId(eventPlayer)}`,
  );

  if (CommanderGroundRaycast.OnRayCastHit(eventPlayer, eventPoint)) return;

  CommanderTargeting.OnRayCastHit(eventPlayer, eventPoint, eventNormal);
}

export function OnRayCastMissed(eventPlayer: mod.Player): void {
  Logger.NewEvent(
    "OnRayCastMissed",
    `Raycast missed by player ${mod.GetObjId(eventPlayer)}`,
  );
  if (CommanderGroundRaycast.OnRayCastMissed(eventPlayer)) return;

  CommanderTargeting.OnRayCastMissed(eventPlayer);
}

// Vehicles

export function OnVehicleSpawned(eventVehicle: mod.Vehicle): void {
  VehicleManager.OnVehicleSpawned(eventVehicle);
}

export function OnVehicleDestroyed(eventVehicle: mod.Vehicle): void {
  VehicleManager.OnVehicleDestroyed(eventVehicle);
}
