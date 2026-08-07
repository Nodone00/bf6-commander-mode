import { Logger } from "./utils/debugger";
import { DebugConfig } from "./config/debug-config";

import { GamemodeConfig } from "./config/gamemode-config";
import { PreGameTimerManager } from "./timer/time-manager";
import { GamemodeRuntime } from "./gamemode/gamemode-runtime";

import { Player, PlayerInteractPointManager } from "./player/player";
import { PlayerStateChecks } from "./player/player-helpers";
import { Teams } from "./teams/teams";

import { UI } from "./ui/ui";
import { InteractPointUI } from "./ui/ui-interact-point";

import { CommanderOutpost } from "./commander/outposts";
import { CapturePointManager } from "./capturepoint/capturepoint-manager";
import { ScoreManager } from "./score/score-manager";

import { CommanderPlayerSFX, CommanderSFXManager } from "./commander/sound";
import { RadioManager } from "./sound/radio-manager";

import {
  CameraZoomLevel,
  CommanderCameraManager,
  CommanderCameraSession,
} from "./commander/camera";
import { CommanderTargeting } from "./commander/action";
import { CommanderGroundRaycast } from "./commander/weapons";

import { VehicleManager } from "./vehicle/vehicles-manager";

import { PCT } from "./utils/pct";
import { Scoreboard } from "./ui/ui-scoreboard";
import { PortalDebug } from "./utils/portal-debug";
import { GameModeInfoUI } from "./ui/ui-gamemode-info";

//********************************
//********************************
// COMMANDER MODE
// BY: NODONE
// VERSION: 1.2.0
//
// THANK YOU:
// TabbedScamper: High-Poly Portal Project + Extended Terrain (Godot plugin)
//********************************
//********************************

// ********************************
// GAMEMODE
// ********************************

export async function OnGameModeStarted(): Promise<void> {
  await mod.Wait(1);

  Scoreboard.Init();
  GameModeInfoUI.Init();

  // ***
  // Debug and Performance Tools
  // ***

  Logger.SetDebugLevel(DebugConfig.DEFAULTS.debugMode);

  if (DebugConfig.DEFAULTS.portalPerformanceEnabled) {
    PortalDebug.InitPortalPerformanceUI();
  }

  // ***
  // Portal Camera Toolkit (PCT)
  // ***

  if (DebugConfig.DEFAULTS.portalCameraToolkitEnabled) {
    PCT.Initialize(3003, "3296");
  }

  // ***
  // BF6 Commander Mode initialization
  // ***

  console.log(`BF6 Commander Mode: Initializing...`);
  mod.SendPortalLogToAdmin();

  mod.AutoBalanceTeams();

  GamemodeRuntime.Initialize();

  console.log(
    `BF6 Commander Mode: Initialized. Starting pre-match countdown timer...`,
  );
  mod.SendPortalLogToAdmin();

  PreGameTimerManager.Init(
    GamemodeConfig.VALUES.gameTime.preMatchCountdownSeconds,
    GamemodeRuntime.StartMatch,
  );

  console.log(`BF6 Commander Mode: Match started.`);
  mod.SendPortalLogToAdmin();
}

// ********************************
// PLAYER JOIN / LEAVE GAME
// ********************************

export async function OnPlayerJoinGame(player: mod.Player): Promise<void> {
  const playerIsAI = PlayerStateChecks.IsPlayerAI(player);

  if (!playerIsAI) {
    Logger.NewEvent(
      "OnPlayerJoinGame",
      `Player joined game, playerId: ${mod.GetObjId(player)}`,
    );
  }

  // ***
  // Player state initialization
  // ***

  Player.GetOrCreate(player);

  // ***
  // Screen effect and Radio SFX for human players
  // ***

  if (!playerIsAI) {
    if (GamemodeConfig.VALUES.nightMode) {
      mod.EnableScreenEffect(player, mod.ScreenEffects.Night, true);
    }

    RadioManager.PlayPlayerJoinRadio(player);
  }
}

export function OnPlayerLeaveGame(eventNumber: number): void {
  Player.RemoveById(eventNumber);
}

// ********************************
// PLAYER SWITCH TEAM
// ********************************

export function OnPlayerSwitchTeam(
  eventPlayer: mod.Player,
  eventTeam: mod.Team,
): void {
  void eventTeam;

  const ps = Player.Get(eventPlayer);
  if (!ps) return;

  if (ps.GetIsCommander()) {
    ps.SetIsCommander(false);
  }

  CapturePointManager.DestroyCaptureAreaFlagForPlayerId(ps.playerId);
}

// ********************************
// PLAYER DEPLOY / UNDEPLOY
// ********************************

export async function OnPlayerDeployed(player: mod.Player): Promise<void> {
  PCT.PCTOnPlayerDeployed(player).catch((error: unknown) => {
    void error;
  });

  const ps = Player.GetOrCreate(player);
  if (!ps) return;

  // ***
  // Debug/Testing only: Console log position loop
  // ***

  if (DebugConfig.DEFAULTS.posLoopEnabled) {
    void PortalDebug.PosLoopCheck(player);
  }

  // ***
  // Pre-match input restrictions
  // ***

  if (
    !GamemodeRuntime.GetHasMatchStarted() ||
    GamemodeRuntime.GetMatchEnding()
  ) {
    ps.SetPreMatchInputRestrictions(true);
  } else if (ps.GetPlayerInputState().restricted) {
    ps.SetPreMatchInputRestrictions(false);
  }

  // ***
  // Remove tickets on deploy
  // ***

  const playerTeamId = Teams.GetId(mod.GetTeam(player));

  ScoreManager.RemoveTickets(
    playerTeamId,
    GamemodeConfig.VALUES.tickets.bleedPerPlayerDeploy,
  );

  // ***
  // Debug/Testing only: Deploy interact point for human players
  // ***

  if (
    DebugConfig.DEFAULTS.playerDeployInteractPointEnabled &&
    !PlayerStateChecks.IsPlayerAI(player)
  ) {
    void PlayerInteractPointManager.SpawnPlayerInteractPoint(player).catch(
      (error: unknown) => {
        void Logger.NewError(
          "OnPlayerDeployed",
          `Failed to spawn player interact point: ${String(error)}`,
          20,
        );
      },
    );
    //mod.SetPlayerIncomingDamageFactor(player, 0);
  }
}

export function OnPlayerUndeploy(eventPlayer: mod.Player): void {
  PCT.OnPlayerUndeploy(eventPlayer);

  const playerId = Player.GetId(eventPlayer);
  if (playerId === null) return;

  CapturePointManager.ClearCaptureAreaForPlayerId(playerId);
  PlayerInteractPointManager.ClearPlayerInteractPoint(playerId);

  const ps = Player.Get(eventPlayer);
  if (ps === null) return;

  ps.StopCapturingSFX();
}

// ********************************
// PLAYER INTERACT
// ********************************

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

// ********************************
// PLAYER DEATH / KILL / ASSIST
// ********************************

export function OnPlayerDied(
  eventPlayer: mod.Player,
  eventOtherPlayer: mod.Player,
  eventDeathType: mod.DeathType,
  eventWeaponUnlock: mod.WeaponUnlock,
): void {
  void eventOtherPlayer;
  void eventDeathType;
  void eventWeaponUnlock;

  const ps = Player.Get(eventPlayer);
  if (!ps) return;

  ps.OnDeath();
  ps.AddDeath();
}

export function OnPlayerEarnedKill(
  eventPlayer: mod.Player,
  eventOtherPlayer: mod.Player,
  eventDeathType: mod.DeathType,
  eventWeaponUnlock: mod.WeaponUnlock,
): void {
  if (mod.GetObjId(eventPlayer) === mod.GetObjId(eventOtherPlayer)) {
    return;
  }

  const ps = Player.Get(eventPlayer);
  if (!ps) return;

  ps.AddKill();
  ps.AddScore(GamemodeConfig.VALUES.scoreAwards.kill);
}

export function OnPlayerEarnedKillAssist(
  eventPlayer: mod.Player,
  eventOtherPlayer: mod.Player,
): void {
  if (mod.GetObjId(eventPlayer) === mod.GetObjId(eventOtherPlayer)) {
    return;
  }

  const ps = Player.Get(eventPlayer);
  if (!ps) return;

  ps.AddAssist();
  ps.AddScore(GamemodeConfig.VALUES.scoreAwards.assist);
}

// ********************************
// PLAYER AREA TRIGGER
// ********************************

/*export function OnPlayerEnterAreaTrigger(
  player: mod.Player,
  areaTrigger: mod.AreaTrigger,
): void {
  /*const ps = Player.Get(player);
  if (!ps) return;

  const playerTeamId = Teams.GetId(mod.GetTeam(player));

  let teamHeadquarters:
    | (typeof TEAM_HEADQUARTERS)[typeof Teams.Team1Id]
    | (typeof TEAM_HEADQUARTERS)[typeof Teams.Team2Id];

  if (playerTeamId === Teams.Team1Id) {
    teamHeadquarters = TEAM_HEADQUARTERS[Teams.Team1Id];
  } else if (playerTeamId === Teams.Team2Id) {
    teamHeadquarters = TEAM_HEADQUARTERS[Teams.Team2Id];
  } else {
    return;
  }

  const areaTriggerId = mod.GetObjId(areaTrigger);

  if (areaTriggerId !== teamHeadquarters.areaTriggerGodotObjId) {
    return;
  }

  Logger.NewEvent(
    "OnPlayerEnterAreaTrigger",
    `Player ${mod.GetObjId(player)} entered HQ area trigger for team ${playerTeamId}. Healing and Ressplying player`,
  );

  mod.Heal(player, 100);
  mod.Resupply(player, mod.ResupplyTypes.AmmoBox);

  const playerVehicle = mod.GetVehicleFromPlayer(player);

  Logger.NewEvent(
    "OnPlayerEnterAreaTrigger",
    `Player ${mod.GetObjId(player)} is in vehicle: ${
      playerVehicle != null ? "yes" : "no"
    }`,
  );

  if (playerVehicle !== null) {
    Logger.NewEvent(
      "OnPlayerEnterAreaTrigger",
      `Healing vehicle ${mod.GetObjId(playerVehicle)} for player ${mod.GetObjId(player)}`,
    );
    mod.Heal(playerVehicle as mod.Vehicle, 500);
  }
}*/

/*export function OnPlayerExitAreaTrigger(
  eventPlayer: mod.Player,
  eventAreaTrigger: mod.AreaTrigger,
): void {
  void
}*/

// ********************************
// PLAYER CAPTURE POINT
// ********************************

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

// ********************************
// PLAYER UI BUTTON
// ********************************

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

// ********************************
// PLAYER PORTAL GADGET
// ********************************

export function OnPortalGadgetFireStart(eventPlayer: mod.Player): void {
  if (PCT.IsPlayerDirector(eventPlayer)) {
    PCT.PCTOnPortalGadgetFireStart(eventPlayer);
  }

  const ps = Player.Get(eventPlayer);
  if (!ps || !ps.GetIsCommander()) return;

  const playerPos = PlayerStateChecks.GetEyePosition(eventPlayer);

  console.log(
    `PORTAL GADGET FIRE AT EYE POS: ${playerPos.x.toFixed(4)}, ${playerPos.y.toFixed(4)}, ${playerPos.z.toFixed(4)}`,
  );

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

  const usePCTFreeCamTargeting =
    PCT.GetIsInitialized() &&
    PCT.IsPlayerDirector(eventPlayer) &&
    PCT.GetIsFreeCameraActive();

  const targetFromPlayer =
    DebugConfig.DEFAULTS.commanderSpawnMode === "ground" &&
    !usePCTFreeCamTargeting;

  const didStartTargeting = CommanderTargeting.AcquireTargetForMenu(
    {
      commander: eventPlayer,
      teamId,
    },
    targetFromPlayer,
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
    if (DebugConfig.DEFAULTS.teleport.enabled) {
      const teleportCoords =
        DebugConfig.DEFAULTS.teleport.coords[DebugConfig.STATE.teleportIndex];
      mod.Teleport(eventPlayer, teleportCoords, 0);
      DebugConfig.STATE.teleportIndex =
        (DebugConfig.STATE.teleportIndex + 1) %
        DebugConfig.DEFAULTS.teleport.coords.length;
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

// ********************************
// CAPTURE POINT
// ********************************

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

// ********************************
// RAYCAST
// ********************************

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

// ********************************
// VEHICLE
// ********************************

export function OnVehicleSpawned(eventVehicle: mod.Vehicle): void {
  VehicleManager.OnVehicleSpawned(eventVehicle);
}

export function OnVehicleDestroyed(eventVehicle: mod.Vehicle): void {
  VehicleManager.OnVehicleDestroyed(eventVehicle);
}
