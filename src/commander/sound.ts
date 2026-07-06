import { Player } from "../player/player";
import { Teams } from "../teams/teams";
import { Vector } from "../utils/vector-math";
import { SFX } from "../sound/sfx-spawner";

/*
  Tree_whoosh_Large_SimpleLoop3D = background white noise
  SFX_Gadgets_Defibrillator_Equipped_Charged_OneShot2D: Double in quick succession - perhapos armament ready?

SFX_Gadgets_EIDOS_Enable_OneShot3D: like someone typing, very brief. perhaps when activating strike
SFX_GameModes_BR_MidroundRespawn_RespawnTower_Capture_OneShot2D: large equipment movement. Perhaps when first getting into commander, or when zooming camera.
SFX_GameModes_BR_MidroundRespawn_RespawnTower_Stow_OneShot2D: like reloading 6 missiles in slow succession.  
SFX_GameModes_BR_Mission_CTF_Download_OneShot3D: Maybe sound when deploying a vehicle?
SFX_GameModes_BR_Mission_DemoCrew_Alarm_Distant_SimpleLoop3D: sound when enemy captures the friendly command outpost.
SFX_GameModes_Gauntlet_Mission_Beacons_Beeping_SimpleLoop3D: sound at active uav pos for commander
SFX_GameModes_Gauntlet_Mission_Wreckage_ActiveBombNearby_OneShot3D: when weapon#supply becomes available
SFX_GameModes_Rush_Armed_OneShot3D: weapon armed (double bip)

SFX_Projectiles_Flybys_Large_Cannon_Shell_120mm_Distant_SimpleLoop3D: while artillery is dropping on location
SFX_Projectiles_Flybys_Shared_RocketStart_OneShot3D: laucnhing missile
SFX_Soldier_Revive_Epipen_Prepare_OneShot3D: commander gets into position
SFX_UI_Submenu_Open_2D: commander menu opens
SFX_UI_Deploy_Screen_VehicleAvailable_OneShot2D: vehicle available to spawn
SFX_UI_EOR_Vehicles_JetFlyBy_OneShot2D: at missile explosion
SFX_UI_Gauntlet_Beacons_CalibrationBegin_OneShot2D: suuply crate deployed
SFX_UI_Gauntlet_Beacons_CalibrationComplete_OneShot2D: uav deployed
SFX_UI_Gauntlet_Beacons_CalibrationTick_OneShot2D: weapon ready
SFX_UI_Map_MapMovement_ZoomBlocked_OneShot2D: open manu failed
SFX_UI_MenuNavigation_Default_PrimaryActivation_OneShot2D: open sub menu button
SFX_UI_Submenu_Close_2D: cancel button pressed
SFX_UI_MenuNavigation_Notification_ToasterPopUp_OneShot2D: give order
SFX_UI_Notification_ObjectiveSecured_FillIn_Negative_OneShot2D: remove order
SFX_UI_MenuNavigation_VehicleLoadout_SelectVehicleArmoredCarrier_OneShot2D: spawn vehicle
SFX_UI_MenuNavigation_VehicleLoadout_SelectVehicleTank_OneShot2D: spawn tank
SFX_UI_Notification_SectorTaken_Counter_Positive_OneShot2D: launch missile
SFX_UI_SP_ObjectiveReceived_In_OneShot2D: objective received from commander
*/

export const CommanderSFX = {
  DefibrillatorCharged:
    mod.RuntimeSpawn_Common
      .SFX_Gadgets_Defibrillator_Equipped_Charged_OneShot2D,

  //set
  CameraEnabled: mod.RuntimeSpawn_Common.SFX_Gadgets_EIDOS_Enable_OneShot3D,

  //set
  SignalLostLoop:
    mod.RuntimeSpawn_Common
      .SFX_Levels_Brooklyn_Spots_PoliceChatter_SimpleLoop3D,

  //set
  CommanderLoadIntoPosition:
    mod.RuntimeSpawn_Common
      .SFX_GameModes_BR_MidroundRespawn_RespawnTower_Capture_OneShot2D,

  //set
  CommanderInPosition:
    mod.RuntimeSpawn_Common.SFX_Soldier_Revive_Epipen_Prepare_OneShot3D,

  RespawnTowerStow:
    mod.RuntimeSpawn_Common
      .SFX_GameModes_BR_MidroundRespawn_RespawnTower_Stow_OneShot2D,

  //set
  CommanderOutpostInteract:
    mod.RuntimeSpawn_Common.SFX_GameModes_BR_Mission_CTF_Download_OneShot3D,

  //set
  CommanderOutpostAlarm:
    mod.RuntimeSpawn_Common
      .SFX_GameModes_BR_Mission_DemoCrew_Alarm_Distant_SimpleLoop3D,

  BeaconBeeping:
    mod.RuntimeSpawn_Common
      .SFX_GameModes_Gauntlet_Mission_Beacons_Beeping_SimpleLoop3D,

  ActiveBombNearby:
    mod.RuntimeSpawn_Common
      .SFX_GameModes_Gauntlet_Mission_Wreckage_ActiveBombNearby_OneShot3D,

  RushArmed: mod.RuntimeSpawn_Common.SFX_GameModes_Rush_Armed_OneShot3D,

  ArtilleryShellFlyby:
    mod.RuntimeSpawn_Common
      .SFX_Projectiles_Flybys_Large_Cannon_Shell_120mm_Distant_SimpleLoop3D,

  RocketStart:
    mod.RuntimeSpawn_Common.SFX_Projectiles_Flybys_Shared_RocketStart_OneShot3D,

  //set
  OpenCommanderMenu: mod.RuntimeSpawn_Common.SFX_UI_Submenu_Open_2D,

  //set
  CloseCommanderMenu: mod.RuntimeSpawn_Common.SFX_UI_Submenu_Close_2D,

  VehicleAvailable:
    mod.RuntimeSpawn_Common.SFX_UI_Deploy_Screen_VehicleAvailable_OneShot2D,

  JetFlyBy: mod.RuntimeSpawn_Common.SFX_UI_EOR_Vehicles_JetFlyBy_OneShot2D,

  CalibrationBegin:
    mod.RuntimeSpawn_Common.SFX_UI_Gauntlet_Beacons_CalibrationBegin_OneShot2D,

  //set
  CommanderOutpostOnline:
    mod.RuntimeSpawn_Common
      .SFX_UI_Gauntlet_Beacons_CalibrationComplete_OneShot2D,

  //set
  WeaponReady:
    mod.RuntimeSpawn_Common.SFX_UI_Gauntlet_Beacons_CalibrationTick_OneShot2D,

  //set
  ActionBlocked:
    mod.RuntimeSpawn_Common.SFX_UI_Map_MapMovement_ZoomBlocked_OneShot2D,

  PrimaryActivation:
    mod.RuntimeSpawn_Common
      .SFX_UI_MenuNavigation_Default_PrimaryActivation_OneShot2D,

  //set
  OrderGiven:
    mod.RuntimeSpawn_Common
      .SFX_UI_MenuNavigation_Notification_ToasterPopUp_OneShot2D,

  //set
  OrderCompleted: mod.RuntimeSpawn_Common.SFX_UI_EOR_RankUp_Extra_OneShot2D,

  //set
  CommanderOutpostLost:
    mod.RuntimeSpawn_Common
      .SFX_UI_Notification_ObjectiveSecured_FillIn_Negative_OneShot2D,

  SelectArmoredCarrier:
    mod.RuntimeSpawn_Common
      .SFX_UI_MenuNavigation_VehicleLoadout_SelectVehicleArmoredCarrier_OneShot2D,

  SelectTank:
    mod.RuntimeSpawn_Common
      .SFX_UI_MenuNavigation_VehicleLoadout_SelectVehicleTank_OneShot2D,

  //set
  CapturePointSecured:
    mod.RuntimeSpawn_Common
      .SFX_UI_Notification_SectorTaken_Counter_Positive_OneShot2D,

  ObjectiveReceived:
    mod.RuntimeSpawn_Common.SFX_UI_SP_ObjectiveReceived_In_OneShot2D,

  //set
  EnemyHit: mod.RuntimeSpawn_Common.SFX_Soldier_Damage_Throwable_OneShot2D,

  //set
  CameraZoomSet:
    mod.RuntimeSpawn_Common.SFX_UI_Map_MapMovement_ZoomIn_OneShot2D,

  //set
  ActionSelected:
    mod.RuntimeSpawn_Common.SFX_UI_MenuNavigation_Home_PlayItemScroll_OneShot2D,
} as const;

export const CommanderTeamSFX = {
  WeaponReady: CommanderSFX.WeaponReady,
  OrderGiven: CommanderSFX.OrderGiven,
  OrderCompleted: CommanderSFX.OrderCompleted,
  CommanderOutpostOnline: CommanderSFX.CommanderOutpostOnline,
  CommanderOutpostLost: CommanderSFX.CommanderOutpostLost,
  CapturePointSecured: CommanderSFX.CapturePointSecured,
} as const;

export const CommanderPlayerSFX = {
  OpenCommanderMenu: CommanderSFX.OpenCommanderMenu,
  CloseCommanderMenu: CommanderSFX.CloseCommanderMenu,
  ActionBlocked: CommanderSFX.ActionBlocked,
  CommanderLoadIntoPosition: CommanderSFX.CommanderLoadIntoPosition,
  CommanderInPosition: CommanderSFX.CommanderInPosition,
  WeaponReady: CommanderSFX.WeaponReady,
  EnemyHit: CommanderSFX.EnemyHit,
  CameraEnabled: CommanderSFX.CameraEnabled,
  SignalLostLoop: CommanderSFX.SignalLostLoop,
  CameraZoomSet: CommanderSFX.CameraZoomSet,
  ActionSelected: CommanderSFX.ActionSelected,
} as const;

export const CommanderWorldSFX = {
  CommanderOutpostInteract: CommanderSFX.CommanderOutpostInteract,
  CommanderOutpostAlarm: CommanderSFX.CommanderOutpostAlarm,
} as const;

export type CommanderSFX = (typeof CommanderSFX)[keyof typeof CommanderSFX];

export class CommanderSFXManager {
  private static readonly sfxByTeamId = new Map<
    number,
    Map<CommanderSFX, mod.SFX>
  >();

  private static readonly sfxByPlayerId = new Map<
    number,
    Map<CommanderSFX, mod.SFX>
  >();

  private static readonly worldSfxByKey = new Map<CommanderSFX, mod.SFX>();

  private static readonly worldSfxByTeamId = new Map<
    number,
    Map<CommanderSFX, mod.SFX>
  >();

  private static readonly timedStopVersionByKey = new Map<string, number>();

  public static Init(): void {
    // No preload. SFX are spawned lazily on first use.
  }

  private static GetOrSpawnForTeam(
    teamId: number,
    sfxId: CommanderSFX,
  ): mod.SFX | null {
    if (!Teams.IsPlayableTeamId(teamId)) return null;

    let teamSfx = CommanderSFXManager.sfxByTeamId.get(teamId);

    if (teamSfx === undefined) {
      teamSfx = new Map<CommanderSFX, mod.SFX>();
      CommanderSFXManager.sfxByTeamId.set(teamId, teamSfx);
    }

    let sfx = teamSfx.get(sfxId);

    if (sfx === undefined) {
      sfx = SFX.Spawn(sfxId, Vector.Zero());
      teamSfx.set(sfxId, sfx);
    }

    return sfx;
  }

  private static GetOrSpawnForPlayer(
    playerId: number,
    sfxId: CommanderSFX,
  ): mod.SFX {
    let playerSfx = CommanderSFXManager.sfxByPlayerId.get(playerId);

    if (playerSfx === undefined) {
      playerSfx = new Map<CommanderSFX, mod.SFX>();
      CommanderSFXManager.sfxByPlayerId.set(playerId, playerSfx);
    }

    let sfx = playerSfx.get(sfxId);

    if (sfx === undefined) {
      sfx = SFX.Spawn(sfxId, Vector.Zero());
      playerSfx.set(sfxId, sfx);
    }

    return sfx;
  }

  private static GetOrSpawnWorldForTeam(
    teamId: number,
    sfxId: CommanderSFX,
  ): mod.SFX {
    let teamSfx = CommanderSFXManager.worldSfxByTeamId.get(teamId);

    if (teamSfx === undefined) {
      teamSfx = new Map<CommanderSFX, mod.SFX>();
      CommanderSFXManager.worldSfxByTeamId.set(teamId, teamSfx);
    }

    let sfx = teamSfx.get(sfxId);

    if (sfx === undefined) {
      sfx = SFX.Spawn(sfxId, Vector.Zero());
      teamSfx.set(sfxId, sfx);
    }

    return sfx;
  }

  private static GetOrSpawnForWorld(sfxId: CommanderSFX): mod.SFX {
    let sfx = CommanderSFXManager.worldSfxByKey.get(sfxId);

    if (sfx === undefined) {
      sfx = SFX.Spawn(sfxId, Vector.Zero());
      CommanderSFXManager.worldSfxByKey.set(sfxId, sfx);
    }

    return sfx;
  }

  public static PlayWorldForTeam(
    teamId: number,
    sfxId: CommanderSFX,
    volume: number = 1,
    position: mod.Vector = Vector.Zero(),
    attenuationRange: number = 100,
    duration: number = 0,
  ): mod.SFX {
    const sfx = CommanderSFXManager.GetOrSpawnWorldForTeam(teamId, sfxId);

    mod.PlaySound(sfx, volume, position, attenuationRange);

    if (duration > 0) {
      CommanderSFXManager.ScheduleStopWorld(
        `world_team:${teamId}:${String(sfxId)}`,
        sfx,
        duration,
      );
    }

    return sfx;
  }

  public static PlayWorld(
    sfxId: CommanderSFX,
    volume: number = 1,
    position: mod.Vector = Vector.Zero(),
    attenuationRange: number = 100,
    duration: number = 0,
  ): mod.SFX {
    const sfx = CommanderSFXManager.GetOrSpawnForWorld(sfxId);

    mod.PlaySound(sfx, volume, position, attenuationRange);

    if (duration > 0) {
      CommanderSFXManager.ScheduleStopWorld(
        `world:${String(sfxId)}`,
        sfx,
        duration,
      );
    }
    return sfx;
  }

  public static PlayForTeam(
    teamId: number,
    sfxId: CommanderSFX,
    volume: number = 1,
    position: mod.Vector = Vector.Zero(),
    attenuationRange: number = 100,
    duration: number = 0,
  ): mod.SFX | null {
    const team = Teams.Get(teamId);
    if (team === null) return null;

    const sfx = CommanderSFXManager.GetOrSpawnForTeam(teamId, sfxId);
    if (sfx === null) return null;

    mod.PlaySound(sfx, volume, position, attenuationRange, team);

    if (duration > 0) {
      CommanderSFXManager.ScheduleStopForTeam(
        `team:${teamId}:${String(sfxId)}`,
        team,
        sfx,
        duration,
      );
    }
    return sfx;
  }

  public static PlayForPlayer(
    player: mod.Player,
    sfxId: CommanderSFX,
    volume: number = 1,
    position: mod.Vector = Vector.Zero(),
    attenuationRange: number = 100,
    duration: number = 0,
  ): mod.SFX | null {
    const playerId = Player.GetId(player);
    if (playerId === null) return null;

    const sfx = CommanderSFXManager.GetOrSpawnForPlayer(playerId, sfxId);

    mod.PlaySound(sfx, volume, position, attenuationRange, player);

    if (duration > 0) {
      CommanderSFXManager.ScheduleStopForPlayer(
        `player:${playerId}:${String(sfxId)}`,
        playerId,
        player,
        sfx,
        duration,
      );
    }
    return sfx;
  }

  private static GetTimedStopVersion(key: string): number {
    return CommanderSFXManager.timedStopVersionByKey.get(key) ?? 0;
  }

  private static IncrementTimedStopVersion(key: string): number {
    const version = CommanderSFXManager.GetTimedStopVersion(key) + 1;
    CommanderSFXManager.timedStopVersionByKey.set(key, version);
    return version;
  }

  private static ScheduleStopForPlayer(
    key: string,
    playerId: number,
    player: mod.Player,
    sfx: mod.SFX,
    duration: number,
  ): void {
    const version = CommanderSFXManager.IncrementTimedStopVersion(key);

    void (async (): Promise<void> => {
      await mod.Wait(duration);

      if (CommanderSFXManager.GetTimedStopVersion(key) !== version) {
        return;
      }

      if (!mod.IsPlayerValid(player) || Player.GetId(player) !== playerId) {
        return;
      }

      mod.StopSound(sfx, player);
    })();
  }

  private static ScheduleStopForTeam(
    key: string,
    team: mod.Team,
    sfx: mod.SFX,
    duration: number,
  ): void {
    const version = CommanderSFXManager.IncrementTimedStopVersion(key);

    void (async (): Promise<void> => {
      await mod.Wait(duration);

      if (CommanderSFXManager.GetTimedStopVersion(key) !== version) {
        return;
      }

      mod.StopSound(sfx, team);
    })();
  }

  private static ScheduleStopWorld(
    key: string,
    sfx: mod.SFX,
    duration: number,
  ): void {
    const version = CommanderSFXManager.IncrementTimedStopVersion(key);

    void (async (): Promise<void> => {
      await mod.Wait(duration);

      if (CommanderSFXManager.GetTimedStopVersion(key) !== version) {
        return;
      }

      mod.StopSound(sfx);
    })();
  }

  public static ClearForPlayerId(playerId: number): void {
    const playerSfx = CommanderSFXManager.sfxByPlayerId.get(playerId);

    if (playerSfx !== undefined) {
      for (const sfx of playerSfx.values()) {
        mod.StopSound(sfx);
        mod.UnspawnObject(sfx);
      }

      CommanderSFXManager.sfxByPlayerId.delete(playerId);
    }

    const prefix = `player:${playerId}:`;

    for (const key of Array.from(
      CommanderSFXManager.timedStopVersionByKey.keys(),
    )) {
      if (key.startsWith(prefix)) {
        CommanderSFXManager.timedStopVersionByKey.delete(key);
      }
    }
  }

  public static StopForTeam(teamId: number, sfxId: CommanderSFX): void {
    const team = Teams.Get(teamId);
    if (team === null) return;

    const sfx = CommanderSFXManager.sfxByTeamId.get(teamId)?.get(sfxId);
    if (sfx === undefined) return;

    mod.StopSound(sfx, team);
  }

  public static StopForPlayer(player: mod.Player, sfxId: CommanderSFX): void {
    const playerId = Player.GetId(player);
    if (playerId === null) return;

    const sfx = CommanderSFXManager.sfxByPlayerId.get(playerId)?.get(sfxId);
    if (sfx === undefined) return;

    mod.StopSound(sfx, player);
  }

  public static StopForAll(sfxId: CommanderSFX): void {
    const sfx = CommanderSFXManager.worldSfxByKey.get(sfxId);
    if (sfx === undefined) return;

    mod.StopSound(sfx);
  }

  public static UnspawnForTeam(teamId: number): void {
    const teamSfx = CommanderSFXManager.sfxByTeamId.get(teamId);
    if (teamSfx === undefined) return;

    for (const sfx of teamSfx.values()) {
      SFX.Unspawn(sfx);
    }

    CommanderSFXManager.sfxByTeamId.delete(teamId);
  }

  public static UnspawnForPlayer(playerId: number): void {
    CommanderSFXManager.ClearForPlayerId(playerId);
  }

  public static UnspawnAll(): void {
    for (const teamSfx of CommanderSFXManager.sfxByTeamId.values()) {
      for (const sfx of teamSfx.values()) {
        SFX.Unspawn(sfx);
      }
    }

    for (const playerSfx of CommanderSFXManager.sfxByPlayerId.values()) {
      for (const sfx of playerSfx.values()) {
        SFX.Unspawn(sfx);
      }
    }

    for (const sfx of CommanderSFXManager.worldSfxByKey.values()) {
      SFX.Unspawn(sfx);
    }

    CommanderSFXManager.sfxByTeamId.clear();
    CommanderSFXManager.sfxByPlayerId.clear();
    CommanderSFXManager.worldSfxByKey.clear();
  }
}
