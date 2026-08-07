import {
  CommanderAction,
  CommanderActionExecutionContext,
  CommanderActionId,
  CommanderActionKind,
  CommanderActionRegistry,
} from "./action";
import { VFX } from "../vfx/vfx-spawner";
import { SFX } from "../sound/sfx-spawner";
import { CommanderPlayerSFX, CommanderSFXManager } from "./sound";
import { VOManager } from "../sound/vo-manager";
import { V3, Vector } from "../utils/vector-math";
import { Teams } from "../teams/teams";
import { Logger } from "../utils/debugger";
import { PlayerStateChecks } from "../player/player-helpers";
import { GamemodeConfig } from "../config/gamemode-config";

export class MissileStrikeAction extends CommanderAction {
  public constructor() {
    super({
      id: CommanderActionId.MissileStrike,
      name: "Missile Strike",
      kind: CommanderActionKind.Weapon,
      cooldownSeconds:
        GamemodeConfig.VALUES.commanderAbilities.precisionStrike
          .cooldownSeconds,
      startupCooldownSeconds:
        GamemodeConfig.VALUES.commanderAbilities.precisionStrike
          .startupCooldownSeconds,
      castTimeSeconds:
        GamemodeConfig.VALUES.commanderAbilities.precisionStrike
          .castTimeSeconds,
      maxCharges:
        GamemodeConfig.VALUES.commanderAbilities.precisionStrike.maxCharges,
    });
  }

  protected async onBeforeExecute(
    ctx: CommanderActionExecutionContext,
  ): Promise<void> {
    mod.DisplayHighlightedWorldLogMessage(
      mod.Message(mod.stringkeys.commanderActionLog.precisionAirstrike),
      mod.GetTeam(ctx.teamId),
    );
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

    const impactPos = mod.IsPlayerValid(ctx.commander)
      ? await CommanderGroundRaycast.GetGroundPosition(
          ctx.commander,
          targetPos.x,
          targetPos.z,
          targetPos.y,
        )
      : targetPos;

    const impactPosVector = V3.ToVector(impactPos);

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_Bomb_Mk82_AIR_Detonation,
      impactPosVector,
      true,
    );

    mod.SpawnObject(
      mod.RuntimeSpawn_GolmudRailway.CraterMaker_Large_Dynamic,
      impactPosVector,
      Vector.Zero(),
    );

    SFX.SpawnAndPlay(
      mod.RuntimeSpawn_Common
        .SFX_Destruction_Buildings_SolarArray_Large_Distant_OneShot3D,
      impactPosVector,
      {
        volume: 1.4,
        attenuationRange: 3000,
      },
    );

    if (mod.IsPlayerValid(ctx.commander)) {
      ApplyExplosionDamageToEnemies({
        source: "Missile Strike",
        explosionPos: impactPosVector,
        radius:
          GamemodeConfig.VALUES.commanderAbilities.precisionStrike.damageRadius,
        maxPlayerDamage:
          GamemodeConfig.VALUES.commanderAbilities.precisionStrike
            .maxPlayerDamage,
        maxVehicleDamage:
          GamemodeConfig.VALUES.commanderAbilities.precisionStrike
            .maxVehicleDamage,
        attackerTeamId: ctx.teamId,
        damageGiver: ctx.commander,
      });
    } else {
      ApplyExplosionDamageToEnemies({
        source: "Missile Strike",
        explosionPos: impactPosVector,
        radius:
          GamemodeConfig.VALUES.commanderAbilities.precisionStrike.damageRadius,
        maxPlayerDamage:
          GamemodeConfig.VALUES.commanderAbilities.precisionStrike
            .maxPlayerDamage,
        maxVehicleDamage:
          GamemodeConfig.VALUES.commanderAbilities.precisionStrike
            .maxVehicleDamage,
        attackerTeamId: ctx.teamId,
      });
    }

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_BASE_Smoke_Pillar_Black_L,
      impactPosVector,
      true,
      {
        duration: 30,
      },
    );

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_BD_Huge_Horizon_Exp,
      impactPosVector,
      true,
    );
  }
}

export class ArtilleryAction extends CommanderAction {
  public constructor() {
    super({
      id: CommanderActionId.Artillery,
      name: "Artillery Strike",
      kind: CommanderActionKind.Weapon,
      cooldownSeconds:
        GamemodeConfig.VALUES.commanderAbilities.artillery.cooldownSeconds,
      startupCooldownSeconds:
        GamemodeConfig.VALUES.commanderAbilities.artillery
          .startupCooldownSeconds,
      castTimeSeconds:
        GamemodeConfig.VALUES.commanderAbilities.artillery.castTimeSeconds,
      maxCharges: GamemodeConfig.VALUES.commanderAbilities.artillery.maxCharges,
    });
  }

  protected async onBeforeExecute(
    ctx: CommanderActionExecutionContext,
  ): Promise<void> {
    mod.DisplayHighlightedWorldLogMessage(
      mod.Message(mod.stringkeys.commanderActionLog.artillery),
      mod.GetTeam(ctx.teamId),
    );
  }

  protected async execute(ctx: CommanderActionExecutionContext): Promise<void> {
    const targetPos = ctx.targetPos;

    const artilleryStrikeNumbers =
      GamemodeConfig.VALUES.commanderAbilities.artillery.shellCount;
    const artillerySpreadRadius =
      GamemodeConfig.VALUES.commanderAbilities.artillery.spreadRadius;
    const artilleryCenterBias =
      GamemodeConfig.VALUES.commanderAbilities.artillery.centerBias;

    const minDelaySeconds =
      GamemodeConfig.VALUES.commanderAbilities.artillery.minDelaySeconds;
    const maxDelaySeconds =
      GamemodeConfig.VALUES.commanderAbilities.artillery.maxDelaySeconds;

    const strikePositions: V3[] = [];

    for (let i = 0; i < artilleryStrikeNumbers; i++) {
      const angle = Math.random() * Math.PI * 2;
      const distance =
        Math.pow(Math.random(), artilleryCenterBias) * artillerySpreadRadius;

      const x = targetPos.x + Math.cos(angle) * distance;
      const z = targetPos.z + Math.sin(angle) * distance;

      const groundPos = await CommanderGroundRaycast.GetGroundPosition(
        ctx.commander,
        x,
        z,
        targetPos.y,
      );

      strikePositions.push(groundPos);

      await mod.Wait(0.1);
    }

    const strikeRadius =
      GamemodeConfig.VALUES.commanderAbilities.artillery.spreadRadius;
    const maxPlayerDamage =
      GamemodeConfig.VALUES.commanderAbilities.artillery.maxPlayerDamage;
    const maxVehicleDamage =
      GamemodeConfig.VALUES.commanderAbilities.artillery.maxVehicleDamage;

    for (const strikePos of strikePositions) {
      const flybyVolume = Math.random() * 0.4 + 0.8; // Random between 0.8 and 1.2

      SFX.SpawnAndPlay(
        mod.RuntimeSpawn_Common
          .SFX_Projectiles_FlyBys_Shells_Artillery_Incoming_OneShot3D,
        V3.ToVector(strikePos),
        {
          volume: flybyVolume,
          attenuationRange: 700,
        },
      );

      await mod.Wait(1.5);

      VFX.Spawn(
        mod.RuntimeSpawn_Common.FX_ArtilleryStrike_Explosion_GS,
        V3.ToVector(strikePos),
        true,
      );

      if (mod.IsPlayerValid(ctx.commander)) {
        ApplyExplosionDamageToEnemies({
          source: "Artillery Strike",
          explosionPos: V3.ToVector(strikePos),
          radius: strikeRadius,
          maxPlayerDamage: maxPlayerDamage,
          maxVehicleDamage: maxVehicleDamage,
          attackerTeamId: ctx.teamId,
          damageGiver: ctx.commander,
        });
      } else {
        ApplyExplosionDamageToEnemies({
          source: "Artillery Strike",
          explosionPos: V3.ToVector(strikePos),
          radius: strikeRadius,
          maxPlayerDamage: maxPlayerDamage,
          maxVehicleDamage: maxVehicleDamage,
          attackerTeamId: ctx.teamId,
        });
      }

      const delaySeconds =
        Math.random() * (maxDelaySeconds - minDelaySeconds) + minDelaySeconds;

      await mod.Wait(delaySeconds);
    }
  }
}

export class SmokeBarrageAction extends CommanderAction {
  public constructor() {
    super({
      id: CommanderActionId.SmokeBarrage,
      name: "Smoke Barrage",
      kind: CommanderActionKind.Weapon,
      cooldownSeconds:
        GamemodeConfig.VALUES.commanderAbilities.smokeBarrage.cooldownSeconds,
      startupCooldownSeconds:
        GamemodeConfig.VALUES.commanderAbilities.smokeBarrage
          .startupCooldownSeconds,
      castTimeSeconds:
        GamemodeConfig.VALUES.commanderAbilities.smokeBarrage.castTimeSeconds,
      maxCharges:
        GamemodeConfig.VALUES.commanderAbilities.smokeBarrage.maxCharges,
    });
  }

  protected async onBeforeExecute(
    ctx: CommanderActionExecutionContext,
  ): Promise<void> {
    mod.DisplayHighlightedWorldLogMessage(
      mod.Message(mod.stringkeys.commanderActionLog.smokeBarrage),
      mod.GetTeam(ctx.teamId),
    );
  }

  protected async execute(ctx: CommanderActionExecutionContext): Promise<void> {
    const targetPos = ctx.targetPos;
    if (targetPos === null) return;

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_Gadget_SmokeBarrage_Cluster_Det,
      V3.ToVector(targetPos),
      true,
      {
        duration: 35, // Not actual smoke duration; just to keep the FX alive long enough for the smoke to spawn
      },
    );
  }
}

export function RegisterCommanderWeapons(): void {
  CommanderActionRegistry.Register(new MissileStrikeAction());
  CommanderActionRegistry.Register(new ArtilleryAction());
  CommanderActionRegistry.Register(new SmokeBarrageAction());
}

type CommanderGroundRaycastPending = {
  resolve: (value: V3 | null) => void;
};

export class CommanderGroundRaycast {
  private static readonly pendingByPlayerId = new Map<
    number,
    CommanderGroundRaycastPending
  >();

  public static async GetGroundPosition(
    player: mod.Player,
    x: number,
    z: number,
    fallbackY: number,
  ): Promise<V3> {
    const playerId = mod.GetObjId(player);

    if (CommanderGroundRaycast.pendingByPlayerId.has(playerId)) {
      return V3.Create(x, fallbackY, z);
    }

    const rayStart = V3.Create(x, fallbackY + 500, z);
    const rayEnd = V3.Create(x, fallbackY - 500, z);

    const result = await new Promise<V3 | null>((resolve) => {
      let resolved = false;

      CommanderGroundRaycast.pendingByPlayerId.set(playerId, {
        resolve: (value: V3 | null): void => {
          if (resolved) return;

          resolved = true;
          CommanderGroundRaycast.pendingByPlayerId.delete(playerId);
          resolve(value);
        },
      });

      mod.RayCast(player, V3.ToVector(rayStart), V3.ToVector(rayEnd));

      void mod.Wait(0.25).then(() => {
        if (resolved) return;

        resolved = true;
        CommanderGroundRaycast.pendingByPlayerId.delete(playerId);
        resolve(null);
      });
    });

    return result ?? V3.Create(x, fallbackY, z);
  }

  public static OnRayCastHit(
    eventPlayer: mod.Player,
    eventPoint: mod.Vector,
  ): boolean {
    const playerId = mod.GetObjId(eventPlayer);
    const pending = CommanderGroundRaycast.pendingByPlayerId.get(playerId);

    if (pending === undefined) return false;

    pending.resolve(Vector.ToV3(eventPoint));
    return true;
  }

  public static OnRayCastMissed(eventPlayer: mod.Player): boolean {
    const playerId = mod.GetObjId(eventPlayer);
    const pending = CommanderGroundRaycast.pendingByPlayerId.get(playerId);

    if (pending === undefined) return false;

    pending.resolve(null);
    return true;
  }

  public static HasPending(player: mod.Player): boolean {
    return CommanderGroundRaycast.pendingByPlayerId.has(mod.GetObjId(player));
  }
}

type ExplosionDamageOptions = {
  source: string;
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
    if (playerTeamId === options.attackerTeamId) continue;

    const playerSnapshot = PlayerStateChecks.GetStateSnapshot(
      player,
      {
        position: true,
      },
      {
        requireDeployed: true,
      },
    );

    if (
      playerSnapshot === null ||
      playerSnapshot?.VectorPosition === Vector.Zero()
    )
      continue;

    const playerPosY = playerSnapshot.V3Position.y;
    const verticalDistance = explosionPosY - playerPosY;
    if (verticalDistance > 5) {
      continue; // No damage if the player below the explosion
    }

    const damage = GetExplosionDamage(
      options.explosionPos,
      playerSnapshot.VectorPosition,
      options.radius,
      radiusSq,
      options.maxPlayerDamage,
    );

    if (damage <= 0) continue;

    Logger.NewEvent(
      ApplyExplosionDamageToEnemyPlayers.name,
      `Dealing ${damage} damage to Player ${mod.GetObjId(player)} from ${options.source} (explosion Y: ${Math.round(explosionPosY)}, player Y: ${Math.round(playerPosY)})`,
    );

    if (options.damageGiver) {
      mod.DealDamage(player, damage, options.damageGiver);
      CommanderSFXManager.PlayForPlayer(
        options.damageGiver,
        CommanderPlayerSFX.EnemyHit,
      );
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
    if (vehicleTeamId === options.attackerTeamId) continue;

    const vehiclePos = mod.GetVehicleState(
      vehicle,
      mod.VehicleStateVector.VehiclePosition,
    );

    const vehiclePosY = mod.YComponentOf(vehiclePos);
    const verticalDistance = explosionPosY - vehiclePosY;

    if (verticalDistance > 8) {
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
      `Dealing ${damage} damage to Vehicle ${mod.GetObjId(vehicle)} from ${options.source} (explosion Y: ${Math.round(explosionPosY)}, vehicle Y: ${Math.round(vehiclePosY)})`,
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
