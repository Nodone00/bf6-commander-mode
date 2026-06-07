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

  EidosEnable: mod.RuntimeSpawn_Common.SFX_Gadgets_EIDOS_Enable_OneShot3D,

  CommanderLoadIntoPosition:
    mod.RuntimeSpawn_Common
      .SFX_GameModes_BR_MidroundRespawn_RespawnTower_Capture_OneShot2D,

  CommanderInPosition:
    mod.RuntimeSpawn_Common.SFX_Soldier_Revive_Epipen_Prepare_OneShot3D,

  RespawnTowerStow:
    mod.RuntimeSpawn_Common
      .SFX_GameModes_BR_MidroundRespawn_RespawnTower_Stow_OneShot2D,

  CtfDownload:
    mod.RuntimeSpawn_Common.SFX_GameModes_BR_Mission_CTF_Download_OneShot3D,

  DemoCrewAlarmDistant:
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

  OpenCommanderMenu: mod.RuntimeSpawn_Common.SFX_UI_Submenu_Open_2D,

  CloseCommanderMenu: mod.RuntimeSpawn_Common.SFX_UI_Submenu_Close_2D,

  VehicleAvailable:
    mod.RuntimeSpawn_Common.SFX_UI_Deploy_Screen_VehicleAvailable_OneShot2D,

  JetFlyBy: mod.RuntimeSpawn_Common.SFX_UI_EOR_Vehicles_JetFlyBy_OneShot2D,

  CalibrationBegin:
    mod.RuntimeSpawn_Common.SFX_UI_Gauntlet_Beacons_CalibrationBegin_OneShot2D,

  CalibrationComplete:
    mod.RuntimeSpawn_Common
      .SFX_UI_Gauntlet_Beacons_CalibrationComplete_OneShot2D,

  WeaponReady:
    mod.RuntimeSpawn_Common.SFX_UI_Gauntlet_Beacons_CalibrationTick_OneShot2D,

  ActionBlocked:
    mod.RuntimeSpawn_Common.SFX_UI_Map_MapMovement_ZoomBlocked_OneShot2D,

  PrimaryActivation:
    mod.RuntimeSpawn_Common
      .SFX_UI_MenuNavigation_Default_PrimaryActivation_OneShot2D,

  ToasterPopUp:
    mod.RuntimeSpawn_Common
      .SFX_UI_MenuNavigation_Notification_ToasterPopUp_OneShot2D,

  ObjectiveSecuredNegative:
    mod.RuntimeSpawn_Common
      .SFX_UI_Notification_ObjectiveSecured_FillIn_Negative_OneShot2D,

  SelectArmoredCarrier:
    mod.RuntimeSpawn_Common
      .SFX_UI_MenuNavigation_VehicleLoadout_SelectVehicleArmoredCarrier_OneShot2D,

  SelectTank:
    mod.RuntimeSpawn_Common
      .SFX_UI_MenuNavigation_VehicleLoadout_SelectVehicleTank_OneShot2D,

  SectorTakenPositive:
    mod.RuntimeSpawn_Common
      .SFX_UI_Notification_SectorTaken_Counter_Positive_OneShot2D,

  ObjectiveReceived:
    mod.RuntimeSpawn_Common.SFX_UI_SP_ObjectiveReceived_In_OneShot2D,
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

  public static Init(): void {
    CommanderSFXManager.SpawnForAll();
  }

  private static GetAllRuntimeSpawns(): CommanderSFX[] {
    const runtimeSpawns: CommanderSFX[] = [];

    for (const key of Object.keys(CommanderSFX)) {
      runtimeSpawns.push(CommanderSFX[key as keyof typeof CommanderSFX]);
    }

    return runtimeSpawns;
  }

  public static SpawnForAll(): void {
    CommanderSFXManager.UnspawnAll();

    CommanderSFXManager.SpawnForTeam(Teams.Team1Id);
    CommanderSFXManager.SpawnForTeam(Teams.Team2Id);
  }

  public static SpawnForTeam(teamId: number): void {
    if (!Teams.IsPlayableTeamId(teamId)) return;

    CommanderSFXManager.UnspawnForTeam(teamId);

    const teamSFX = new Map<CommanderSFX, mod.SFX>();
    const runtimeSpawns = CommanderSFXManager.GetAllRuntimeSpawns();

    for (let i = 0; i < runtimeSpawns.length; i++) {
      const runtimeSpawn = runtimeSpawns[i];

      teamSFX.set(runtimeSpawn, SFX.Spawn(runtimeSpawn, Vector.Zero()));
    }

    CommanderSFXManager.sfxByTeamId.set(teamId, teamSFX);
  }

  public static SpawnForPlayer(player: mod.Player): void {
    const playerId = Player.GetId(player);
    if (playerId === null) return;

    CommanderSFXManager.UnspawnForPlayer(playerId);

    const playerSFX = new Map<CommanderSFX, mod.SFX>();
    const runtimeSpawns = CommanderSFXManager.GetAllRuntimeSpawns();

    for (let i = 0; i < runtimeSpawns.length; i++) {
      const runtimeSpawn = runtimeSpawns[i];

      playerSFX.set(runtimeSpawn, SFX.Spawn(runtimeSpawn, Vector.Zero()));
    }

    CommanderSFXManager.sfxByPlayerId.set(playerId, playerSFX);
  }

  public static PlayForAll(
    sfxId: CommanderSFX,
    volume: number = 1,
    position: mod.Vector = Vector.Zero(),
    attenuationRange: number = 100,
  ): void {
    CommanderSFXManager.PlayForTeam(
      Teams.Team1Id,
      sfxId,
      volume,
      position,
      attenuationRange,
    );

    CommanderSFXManager.PlayForTeam(
      Teams.Team2Id,
      sfxId,
      volume,
      position,
      attenuationRange,
    );
  }

  public static PlayForTeam(
    teamId: number,
    sfxId: CommanderSFX,
    volume: number = 1,
    position: mod.Vector = Vector.Zero(),
    attenuationRange: number = 100,
  ): void {
    const team = Teams.Get(teamId);
    if (team === null) return;

    const sfx = CommanderSFXManager.GetForTeam(teamId, sfxId);
    if (sfx === null) return;

    mod.SetSoundAmplitude(sfx, volume, team);
    mod.PlaySound(sfx, volume, position, attenuationRange, team);
  }

  public static PlayForPlayer(
    player: mod.Player,
    sfxId: CommanderSFX,
    volume: number = 1,
    position: mod.Vector = Vector.Zero(),
    attenuationRange: number = 100,
  ): void {
    const playerId = Player.GetId(player);
    if (playerId === null) return;

    let sfx = CommanderSFXManager.GetForPlayer(playerId, sfxId);

    if (sfx === null) {
      CommanderSFXManager.SpawnForPlayer(player);
      sfx = CommanderSFXManager.GetForPlayer(playerId, sfxId);
    }

    if (sfx === null) return;

    mod.SetSoundAmplitude(sfx, volume, player);
    mod.PlaySound(sfx, volume, position, attenuationRange, player);
  }

  public static GetForTeam(
    teamId: number,
    sfxId: CommanderSFX,
  ): mod.SFX | null {
    return CommanderSFXManager.sfxByTeamId.get(teamId)?.get(sfxId) ?? null;
  }

  public static GetForPlayer(
    playerId: number,
    sfxId: CommanderSFX,
  ): mod.SFX | null {
    return CommanderSFXManager.sfxByPlayerId.get(playerId)?.get(sfxId) ?? null;
  }

  public static UnspawnForTeam(teamId: number): void {
    const teamSFX = CommanderSFXManager.sfxByTeamId.get(teamId);
    if (teamSFX === undefined) return;

    for (const sfx of teamSFX.values()) {
      SFX.Unspawn(sfx);
    }

    CommanderSFXManager.sfxByTeamId.delete(teamId);
  }

  public static UnspawnForPlayer(playerId: number): void {
    const playerSFX = CommanderSFXManager.sfxByPlayerId.get(playerId);
    if (playerSFX === undefined) return;

    for (const sfx of playerSFX.values()) {
      SFX.Unspawn(sfx);
    }

    CommanderSFXManager.sfxByPlayerId.delete(playerId);
  }

  public static UnspawnAll(): void {
    const teamIds = Array.from(CommanderSFXManager.sfxByTeamId.keys());
    const playerIds = Array.from(CommanderSFXManager.sfxByPlayerId.keys());

    for (let i = 0; i < teamIds.length; i++) {
      CommanderSFXManager.UnspawnForTeam(teamIds[i]);
    }

    for (let i = 0; i < playerIds.length; i++) {
      CommanderSFXManager.UnspawnForPlayer(playerIds[i]);
    }
  }
}
