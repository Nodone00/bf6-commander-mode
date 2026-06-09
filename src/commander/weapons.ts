import {
  CommanderAction,
  CommanderActionExecutionContext,
  CommanderActionId,
  CommanderActionKind,
  CommanderActionRegistry,
} from "./action";
import { VFX } from "../vfx/vfx-spawner";
import { SFX } from "../sound/sfx-spawner";
import { VOManager } from "../sound/vo-manager";
import { V3, Vector } from "../utils/vector-math";
import { Teams } from "../teams/teams";
import { Logger } from "../utils/debugger";
import { CommanderCameraManager } from "./cameras";

export class MissileStrikeAction extends CommanderAction {
  public constructor() {
    super({
      id: CommanderActionId.MissileStrike,
      name: "Missile Strike",
      kind: CommanderActionKind.Weapon,
      cooldownSeconds: 60,
      castTimeSeconds: 1,
      maxCharges: 3,
    });
  }

  protected async execute(ctx: CommanderActionExecutionContext): Promise<void> {
    const targetPos = ctx.targetPos;

    VOManager.PlayForTeam(
      ctx.teamId,
      mod.VoiceOverEvents2D.GlobalAirstrikeWarning,
    );

    const otherTeamId = Teams.GetOtherTeamId(ctx.teamId);
    if (otherTeamId !== null) {
      VOManager.PlayForTeam(
        otherTeamId,
        mod.VoiceOverEvents2D.GlobalAirstrikeWarning,
      );
    }

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_SupplyVehicleStation_Range_Indicator,
      V3.ToVector(targetPos),
      true,
      {
        duration: 11,
      },
    );

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_Gadget_AirburstLauncher_Predicted_Line,
      V3.ToVector(targetPos),
      true,
    );

    const smokeRotationDegs = Math.random() * 160 + 100; // Random between 100 and 260

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_Granite_Strike_Smoke_Marker_Red,
      V3.ToVector(targetPos),
      true,
      {
        duration: 6,
        rotation: Vector.Create(smokeRotationDegs, 0, 0),
      },
    );

    await mod.Wait(1);

    SFX.SpawnAndPlay(
      mod.RuntimeSpawn_Common
        .SFX_Projectiles_Flybys_Large_Rocket_Missile_Trail_SimpleLoop3D,
      V3.ToVector(targetPos),
      {
        volume: 1,
        attenuationRange: 1000,
      },
    );

    await mod.Wait(4);

    SFX.SpawnAndPlay(
      mod.RuntimeSpawn_Common
        .SFX_Projectiles_Flybys_Large_Rocket_Missile_FlyBy_OneShot3D,
      V3.ToVector(targetPos),
      {
        volume: 1,
        attenuationRange: 1000,
      },
    );

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_CAP_AmbWar_Rocket_Strike,
      V3.ToVector(targetPos),
      true,
    );

    await mod.Wait(1);

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_Bomb_Mk82_AIR_Detonation,
      V3.ToVector(targetPos),
      true,
    );

    SFX.SpawnAndPlay(
      mod.RuntimeSpawn_Common
        .SFX_Destruction_Buildings_SolarArray_Large_Distant_OneShot3D,
      V3.ToVector(targetPos),
      {
        volume: 1,
        attenuationRange: 2000,
      },
    );

    if (mod.IsPlayerValid(ctx.commander)) {
      ApplyExplosionDamageToEnemies({
        explosionPos: V3.ToVector(targetPos),
        radius: 20,
        maxPlayerDamage: 120,
        maxVehicleDamage: 400,
        attackerTeamId: ctx.teamId,
        damageGiver: ctx.commander,
      });
    } else {
      ApplyExplosionDamageToEnemies({
        explosionPos: V3.ToVector(targetPos),
        radius: 20,
        maxPlayerDamage: 120,
        maxVehicleDamage: 400,
        attackerTeamId: ctx.teamId,
      });
    }

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_BASE_Smoke_Pillar_Black_L,
      V3.ToVector(targetPos),
      true,
      {
        duration: 30,
      },
    );

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_BD_Huge_Horizon_Exp,
      V3.ToVector(targetPos),
      true,
    );
  }
}

export class ArtilleryStrikeAction extends CommanderAction {
  public constructor() {
    super({
      id: CommanderActionId.ArtilleryStrike,
      name: "Artillery Strike",
      kind: CommanderActionKind.Weapon,
      cooldownSeconds: 20,
      castTimeSeconds: 1,
      maxCharges: 6,
    });
  }

  protected async execute(ctx: CommanderActionExecutionContext): Promise<void> {
    const targetPos = ctx.targetPos;
    if (targetPos === null) return;

    const flybyVolume = Math.random() * 0.5 + 0.8;

    SFX.SpawnAndPlay(
      mod.RuntimeSpawn_Common
        .SFX_Projectiles_FlyBys_Shells_Artillery_Incoming_OneShot3D,
      V3.ToVector(targetPos),
      {
        volume: flybyVolume,
        attenuationRange: 1000,
      },
    );

    await mod.Wait(1.5);

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_ArtilleryStrike_Explosion_GS,
      V3.ToVector(targetPos),
      true,
    );

    ApplyExplosionDamageToEnemies({
      explosionPos: V3.ToVector(targetPos),
      radius: 10,
      maxPlayerDamage: 40,
      maxVehicleDamage: 20,
      attackerTeamId: ctx.teamId,
      damageGiver: ctx.commander,
    });
  }
}

export class SmokeBarrageAction extends CommanderAction {
  public constructor() {
    super({
      id: CommanderActionId.SmokeBarrage,
      name: "Smoke Barrage",
      kind: CommanderActionKind.Weapon,
      cooldownSeconds: 30,
      castTimeSeconds: 1,
      maxCharges: 2,
    });
  }

  protected async execute(ctx: CommanderActionExecutionContext): Promise<void> {
    const targetPos = ctx.targetPos;
    if (targetPos === null) return;

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_Gadget_SmokeBarrage_Cluster_Det,
      V3.ToVector(targetPos),
      true,
      {
        duration: 35,
      },
    );
  }
}

export function RegisterCommanderWeapons(): void {
  CommanderActionRegistry.Register(new MissileStrikeAction());
  CommanderActionRegistry.Register(new ArtilleryStrikeAction());
  CommanderActionRegistry.Register(new SmokeBarrageAction());
}

type ExplosionDamageOptions = {
  explosionPos: mod.Vector;
  radius: number;
  maxPlayerDamage: number;
  maxVehicleDamage: number;
  attackerTeamId: number;
  damageGiver?: mod.Player;
};

function ApplyExplosionDamageToEnemies(options: ExplosionDamageOptions): void {
  ApplyExplosionDamageToEnemyPlayers(options);
  ApplyExplosionDamageToEnemyVehicles(options);
}

function ApplyExplosionDamageToEnemyPlayers(
  options: ExplosionDamageOptions,
): void {
  const players = mod.AllPlayers();
  const radiusSq = options.radius * options.radius;

  const explosionPosY = mod.YComponentOf(options.explosionPos);

  for (let i = 0; i < mod.CountOf(players); i++) {
    const player = mod.ValueInArray(players, i) as mod.Player;

    if (!mod.IsPlayerValid(player)) continue;

    const playerTeamId = Teams.GetId(mod.GetTeam(player));
    //if (playerTeamId === options.attackerTeamId) continue; TODO: REVERT COMMENT

    const playerPos = mod.GetObjectPosition(player);

    const playerPosY = mod.YComponentOf(playerPos);
    const verticalDistance = explosionPosY - playerPosY;
    if (verticalDistance > 5) {
      Logger.NewEvent(
        ApplyExplosionDamageToEnemyPlayers.name,
        `Skipping Player ${mod.GetObjId(player)} damage due to vertical distance of ${Math.round(verticalDistance)} (explosion Y: ${Math.round(explosionPosY)}, player Y: ${Math.round(playerPosY)})`,
      );
      continue; // No damage if the player below the explosion
    }

    const damage = GetExplosionDamage(
      options.explosionPos,
      playerPos,
      options.radius,
      radiusSq,
      options.maxPlayerDamage,
    );

    if (damage <= 0) continue;

    Logger.NewEvent(
      ApplyExplosionDamageToEnemyPlayers.name,
      `Dealing ${damage} damage to Player ${mod.GetObjId(player)} (explosion Y: ${Math.round(explosionPosY)}, player Y: ${Math.round(playerPosY)})`,
    );

    if (options.damageGiver) {
      mod.DealDamage(player, damage, options.damageGiver);
    } else {
      mod.DealDamage(player, damage);
    }
  }
}

function ApplyExplosionDamageToEnemyVehicles(
  options: ExplosionDamageOptions,
): void {
  const vehicles = mod.AllVehicles();
  const radiusSq = options.radius * options.radius;

  const explosionPosY = mod.YComponentOf(options.explosionPos);

  for (let i = 0; i < mod.CountOf(vehicles); i++) {
    const vehicle = mod.ValueInArray(vehicles, i) as mod.Vehicle;

    if (!mod.IsVehicleOccupied(vehicle)) continue;

    const vehicleTeamId = Teams.GetId(mod.GetVehicleTeam(vehicle));
    //if (vehicleTeamId === options.attackerTeamId) continue; TODO: REVERT COMMENT

    const vehiclePos = mod.GetVehicleState(
      vehicle,
      mod.VehicleStateVector.VehiclePosition,
    );

    const vehiclePosY = mod.YComponentOf(vehiclePos);
    const verticalDistance = explosionPosY - vehiclePosY;

    if (verticalDistance > 8) {
      Logger.NewEvent(
        ApplyExplosionDamageToEnemyVehicles.name,
        `Skipping Vehicle ${mod.GetObjId(vehicle)} damage due to vertical distance of ${Math.round(verticalDistance)} (explosion Y: ${Math.round(explosionPosY)}, vehicle Y: ${Math.round(vehiclePosY)})`,
      );
      continue; // No damage if the vehicle below the explosion
    }

    let damage = GetExplosionDamage(
      options.explosionPos,
      vehiclePos,
      options.radius,
      radiusSq,
      options.maxVehicleDamage,
    );

    if (damage <= 0) continue;

    Logger.NewEvent(
      ApplyExplosionDamageToEnemyVehicles.name,
      `Dealing ${damage} damage to Vehicle ${mod.GetObjId(vehicle)} (explosion Y: ${Math.round(explosionPosY)}, vehicle Y: ${Math.round(vehiclePosY)})`,
    );
    mod.DealDamage(vehicle, damage);
  }
}

function GetExplosionDamage(
  explosionPos: mod.Vector,
  targetPos: mod.Vector,
  radius: number,
  radiusSq: number,
  maxDamage: number,
): number {
  const dx = mod.XComponentOf(targetPos) - mod.XComponentOf(explosionPos);
  const dy = mod.YComponentOf(targetPos) - mod.YComponentOf(explosionPos);
  const dz = mod.ZComponentOf(targetPos) - mod.ZComponentOf(explosionPos);

  const distSq = dx * dx + dy * dy + dz * dz;
  if (distSq > radiusSq) return 0;

  const dist = Math.sqrt(distSq);
  const damageRatio = 1 - dist / radius;

  return maxDamage * damageRatio;
}
