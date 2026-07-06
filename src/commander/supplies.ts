import { PlayerStateChecks } from "../player/player-helpers";
import { Teams } from "../teams/teams";
import { UITheme } from "../ui/ui-theme";
import { WorldIcons } from "../ui/worldicons";
import { Logger } from "../utils/debugger";
import { V3, Vector } from "../utils/vector-math";
import { VehicleManager } from "../vehicle/vehicles-manager";
import { VFX } from "../vfx/vfx-spawner";
import {
  CommanderAction,
  CommanderActionExecutionContext,
  CommanderActionId,
  CommanderActionKind,
  CommanderActionRegistry,
} from "./action";
import { GamemodeConfig } from "../config/gamemode-config";
import { VOEvents } from "../sound/vo-manager";

export class SupplyDropAction extends CommanderAction {
  public constructor() {
    super({
      id: CommanderActionId.SupplyDrop,
      name: "Supply Drop",
      kind: CommanderActionKind.Supply,
      startupCooldownSeconds:
        GamemodeConfig.VALUES.commanderAbilities.supplyDrop
          .startupCooldownSeconds,
      cooldownSeconds:
        GamemodeConfig.VALUES.commanderAbilities.supplyDrop.cooldownSeconds,
      castTimeSeconds:
        GamemodeConfig.VALUES.commanderAbilities.supplyDrop.castTimeSeconds,
      maxCharges:
        GamemodeConfig.VALUES.commanderAbilities.supplyDrop.maxCharges,
    });
  }

  protected async onBeforeExecute(
    ctx: CommanderActionExecutionContext,
  ): Promise<void> {
    mod.DisplayHighlightedWorldLogMessage(
      mod.Message(mod.stringkeys.commanderActionLog.supplyCrate),
      mod.GetTeam(ctx.teamId),
    );
  }

  protected async execute(ctx: CommanderActionExecutionContext): Promise<void> {
    const targetPos = ctx.targetPos;

    const ammoCrate = mod.SpawnObject(
      mod.RuntimeSpawn_Common.FiringRangeCrate_01,
      V3.ToVector(targetPos),
      Vector.Zero(),
    );

    const durationSeconds =
      GamemodeConfig.VALUES.commanderAbilities.supplyDrop.durationSeconds;
    const radius = GamemodeConfig.VALUES.commanderAbilities.supplyDrop.radius;
    const healPerTick =
      GamemodeConfig.VALUES.commanderAbilities.supplyDrop.healPerTick;

    const ammoWorldIcon = WorldIcons.New(V3.ToVector(targetPos), {
      text: mod.Message(mod.stringkeys.commanderActionWorldicons.supplyCrate),
      textVisible: true,
      icon: mod.WorldIconImages.Triangle,
      iconVisible: true,
      teamReceiver: mod.GetTeam(ctx.teamId),
      color: UITheme.colors.BF.GREEN_BRIGHT,
    });

    WorldIcons.PulseColor(
      ammoWorldIcon,
      UITheme.colors.BF.GREEN_BRIGHT,
      UITheme.colors.BLACK,
      durationSeconds,
    );

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_Gadget_Trophy_Range_Indicator,
      V3.ToVector(targetPos),
      true,
      {
        duration: durationSeconds,
      },
    );

    for (let i = 0; i < durationSeconds; i++) {
      ForEachTeamPlayerInRadius(ctx.teamId, targetPos, radius, (player) => {
        mod.Resupply(player, mod.ResupplyTypes.AmmoCrate);
        mod.Heal(player, healPerTick, ctx.commander);

        Logger.NewEvent(
          "SupplyDropAction.Execute",
          `Resupplied and healed Player ${mod.GetObjId(player)} for ${healPerTick} HP`,
        );
      });

      await mod.Wait(1);
    }

    mod.UnspawnObject(ammoCrate);
    WorldIcons.Delete(ammoWorldIcon);
  }
}

export class UAVAction extends CommanderAction {
  public constructor() {
    super({
      id: CommanderActionId.UAV,
      name: "UAV",
      kind: CommanderActionKind.Supply,
      cooldownSeconds:
        GamemodeConfig.VALUES.commanderAbilities.uav.cooldownSeconds,
      startupCooldownSeconds:
        GamemodeConfig.VALUES.commanderAbilities.uav.startupCooldownSeconds,
      castTimeSeconds:
        GamemodeConfig.VALUES.commanderAbilities.uav.castTimeSeconds,
      maxCharges: GamemodeConfig.VALUES.commanderAbilities.uav.maxCharges,
    });
  }

  protected async onBeforeExecute(
    ctx: CommanderActionExecutionContext,
  ): Promise<void> {
    mod.DisplayHighlightedWorldLogMessage(
      mod.Message(mod.stringkeys.commanderActionLog.uav),
      mod.GetTeam(ctx.teamId),
    );
  }

  protected async execute(ctx: CommanderActionExecutionContext): Promise<void> {
    const targetPos = ctx.targetPos;

    const durationSeconds =
      GamemodeConfig.VALUES.commanderAbilities.uav.durationSeconds;
    const maxSpotDurationSeconds =
      GamemodeConfig.VALUES.commanderAbilities.uav.maxSpotDurationSeconds;
    const spotUpdateRateSeconds =
      GamemodeConfig.VALUES.commanderAbilities.uav.spotUpdateRateSeconds;
    const radius = GamemodeConfig.VALUES.commanderAbilities.uav.radius;

    const iconSpawnPos = V3.Create(
      targetPos.x,
      targetPos.y + GamemodeConfig.VALUES.commanderAbilities.uav.iconYOffset,
      targetPos.z,
    );

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_AmbWar_UAV_Circling,
      V3.ToVector(V3.Add(iconSpawnPos, V3.Create(0, 500, 0))),
      true,
      {
        duration: durationSeconds,
      },
    );

    const uavWorldIconFriendly = WorldIcons.New(V3.ToVector(iconSpawnPos), {
      text: mod.Message(mod.stringkeys.commanderActionWorldicons.uav),
      textVisible: true,
      icon: mod.WorldIconImages.Triangle,
      iconVisible: true,
      teamReceiver: mod.GetTeam(ctx.teamId),
      color: UITheme.colors.BF.BLUE_BRIGHT,
    });

    let uavWorldIconEnemy: string | null = null;
    const otherTeamId = Teams.GetOtherTeamId(ctx.teamId);

    if (otherTeamId !== null) {
      uavWorldIconEnemy = WorldIcons.New(V3.ToVector(iconSpawnPos), {
        text: mod.Message(mod.stringkeys.commanderActionWorldicons.uav),
        textVisible: true,
        icon: mod.WorldIconImages.Triangle,
        iconVisible: true,
        teamReceiver: mod.GetTeam(otherTeamId),
        color: UITheme.colors.BF.RED_BRIGHT,
      });
    }

    void WorldIcons.PulseColor(
      uavWorldIconFriendly,
      UITheme.colors.BF.BLUE_BRIGHT,
      UITheme.colors.BLACK,
      durationSeconds,
    );

    if (uavWorldIconEnemy) {
      void WorldIcons.PulseColor(
        uavWorldIconEnemy,
        UITheme.colors.BF.RED_BRIGHT,
        UITheme.colors.BLACK,
        durationSeconds,
      );
    }

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_Gadget_Trophy_Range_Indicator,
      V3.ToVector(targetPos),
      true,
      {
        duration: durationSeconds,
      },
    );

    for (let i = 0; i < durationSeconds / spotUpdateRateSeconds; i++) {
      ForEachEnemyPlayerInRadius(ctx.teamId, targetPos, radius, (player) => {
        mod.SpotTarget(
          player,
          ctx.commander,
          Math.min(
            maxSpotDurationSeconds,
            durationSeconds - i * spotUpdateRateSeconds,
          ),
          mod.SpotStatus.SpotInBoth,
        );
      });

      await mod.Wait(spotUpdateRateSeconds);
    }

    WorldIcons.Delete(uavWorldIconFriendly);
    if (uavWorldIconEnemy) {
      WorldIcons.Delete(uavWorldIconEnemy);
    }
  }
}

export class InfantryScan extends CommanderAction {
  public constructor() {
    super({
      id: CommanderActionId.InfantryScan,
      name: "Infantry Scan",
      kind: CommanderActionKind.Supply,
      cooldownSeconds:
        GamemodeConfig.VALUES.commanderAbilities.infantryScan.cooldownSeconds,
      startupCooldownSeconds:
        GamemodeConfig.VALUES.commanderAbilities.infantryScan
          .startupCooldownSeconds,
      castTimeSeconds:
        GamemodeConfig.VALUES.commanderAbilities.infantryScan.castTimeSeconds,
      maxCharges:
        GamemodeConfig.VALUES.commanderAbilities.infantryScan.maxCharges,
    });
  }

  protected async onBeforeExecute(
    ctx: CommanderActionExecutionContext,
  ): Promise<void> {
    mod.DisplayHighlightedWorldLogMessage(
      mod.Message(mod.stringkeys.commanderActionLog.infantryScan),
      mod.GetTeam(ctx.teamId),
    );
  }

  protected async execute(ctx: CommanderActionExecutionContext): Promise<void> {
    const spotDurationSeconds =
      GamemodeConfig.VALUES.commanderAbilities.infantryScan.spotDurationSeconds;

    ForEachEnemyPlayer(ctx.teamId, (player) => {
      mod.SpotTarget(
        player,
        ctx.commander,
        spotDurationSeconds,
        mod.SpotStatus.SpotInBoth,
      );
    });
  }
}

export class VehicleDropTankAction extends CommanderAction {
  public constructor() {
    super({
      id: CommanderActionId.VehicleDropTank,
      name: "Vehicle Drop (Tank)",
      kind: CommanderActionKind.Supply,
      cooldownSeconds:
        GamemodeConfig.VALUES.commanderAbilities.vehicleDropTank
          .cooldownSeconds,
      startupCooldownSeconds:
        GamemodeConfig.VALUES.commanderAbilities.vehicleDropTank
          .startupCooldownSeconds,
      castTimeSeconds:
        GamemodeConfig.VALUES.commanderAbilities.vehicleDropTank
          .castTimeSeconds,
      maxCharges:
        GamemodeConfig.VALUES.commanderAbilities.vehicleDropTank.maxCharges,
    });
  }

  protected async onBeforeExecute(
    ctx: CommanderActionExecutionContext,
  ): Promise<void> {
    mod.DisplayHighlightedWorldLogMessage(
      mod.Message(mod.stringkeys.commanderActionLog.vehicleTank),
      mod.GetTeam(ctx.teamId),
    );
  }

  protected async execute(ctx: CommanderActionExecutionContext): Promise<void> {
    const targetPos = ctx.targetPos;

    const rangeIndicatorDurationSeconds =
      GamemodeConfig.VALUES.commanderAbilities.vehicleDropTank
        .rangeIndicatorDurationSeconds;
    const spawnPosYOffset =
      GamemodeConfig.VALUES.commanderAbilities.vehicleDropTank.spawnPosYOffset;

    const vehicles = [
      mod.VehicleList.Abrams,
      mod.VehicleList.Leopard,
      mod.VehicleList.M2Bradley,
      mod.VehicleList.CV90,
    ];
    const randomVehicle = vehicles[Math.floor(Math.random() * vehicles.length)];

    VehicleManager.CreateAndForceSpawn({
      vehicleType: randomVehicle,
      position: V3.Create(
        targetPos.x,
        targetPos.y + spawnPosYOffset,
        targetPos.z,
      ),
    });

    const vehicleWorldIcon = WorldIcons.New(V3.ToVector(targetPos), {
      text: mod.Message(mod.stringkeys.commanderActionWorldicons.vehicle),
      textVisible: true,
      teamReceiver: mod.GetTeam(ctx.teamId),
      color: UITheme.colors.BF.BLUE_BRIGHT,
    });

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_Gadget_Trophy_Range_Indicator,
      V3.ToVector(targetPos),
      true,
      {
        duration: rangeIndicatorDurationSeconds,
      },
    );

    VOEvents.TankSpawned(ctx.teamId);

    await mod.Wait(rangeIndicatorDurationSeconds);

    WorldIcons.Delete(vehicleWorldIcon);
  }
}

/*export class VehicleDropLightTransportAction extends CommanderAction {
  public constructor() {
    super({
      id: CommanderActionId.VehicleDropLightTransport,
      name: "Vehicle Drop (Light Transport)",
      kind: CommanderActionKind.Supply,
      cooldownSeconds: 90,
      castTimeSeconds: 1,
      maxCharges: 1,
    });
  }

  protected async execute(ctx: CommanderActionExecutionContext): Promise<void> {
    const targetPos = ctx.targetPos;

    //WORLD LOG HERE

    const rangeIndicatorDurationSeconds = 5;
    const spawnPosYOffset = 10;

    const vehicles = [mod.VehicleList.Flyer60, mod.VehicleList.Vector];
    const randomVehicle = vehicles[Math.floor(Math.random() * vehicles.length)];

    VehicleManager.CreateAndForceSpawn({
      vehicleType: randomVehicle,
      position: V3.Create(
        targetPos.x,
        targetPos.y + spawnPosYOffset,
        targetPos.z,
      ),
    });

    const vehicleWorldIcon = WorldIcons.New(V3.ToVector(targetPos), {
      text: mod.Message(mod.stringkeys.commanderActionWorldicons.vehicle),
      textVisible: true,
      teamReceiver: mod.GetTeam(ctx.teamId),
      color: UITheme.colors.BF.BLUE_BRIGHT,
    });

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_Gadget_Trophy_Range_Indicator,
      V3.ToVector(targetPos),
      true,
      {
        duration: rangeIndicatorDurationSeconds,
      },
    );

    await mod.Wait(rangeIndicatorDurationSeconds);

    WorldIcons.Delete(vehicleWorldIcon);
  }
}*/

export class VehicleDropHeavyTransportAction extends CommanderAction {
  public constructor() {
    super({
      id: CommanderActionId.VehicleDropHeavyTransport,
      name: "Vehicle Drop (Heavy Transport)",
      kind: CommanderActionKind.Supply,
      cooldownSeconds:
        GamemodeConfig.VALUES.commanderAbilities.vehicleDropHeavyTransport
          .cooldownSeconds,
      startupCooldownSeconds:
        GamemodeConfig.VALUES.commanderAbilities.vehicleDropHeavyTransport
          .startupCooldownSeconds,
      castTimeSeconds:
        GamemodeConfig.VALUES.commanderAbilities.vehicleDropHeavyTransport
          .castTimeSeconds,
      maxCharges:
        GamemodeConfig.VALUES.commanderAbilities.vehicleDropHeavyTransport
          .maxCharges,
    });
  }

  protected async onBeforeExecute(
    ctx: CommanderActionExecutionContext,
  ): Promise<void> {
    mod.DisplayHighlightedWorldLogMessage(
      mod.Message(mod.stringkeys.commanderActionLog.vehicleTransport),
      mod.GetTeam(ctx.teamId),
    );
  }

  protected async execute(ctx: CommanderActionExecutionContext): Promise<void> {
    const targetPos = ctx.targetPos;

    const rangeIndicatorDurationSeconds =
      GamemodeConfig.VALUES.commanderAbilities.vehicleDropHeavyTransport
        .rangeIndicatorDurationSeconds;
    const spawnPosYOffset =
      GamemodeConfig.VALUES.commanderAbilities.vehicleDropHeavyTransport
        .spawnPosYOffset;

    const vehicles = [mod.VehicleList.Marauder, mod.VehicleList.Marauder_Pax];
    const randomVehicle = vehicles[Math.floor(Math.random() * vehicles.length)];

    VehicleManager.CreateAndForceSpawn({
      vehicleType: randomVehicle,
      position: V3.Create(
        targetPos.x,
        targetPos.y + spawnPosYOffset,
        targetPos.z,
      ),
    });

    const vehicleWorldIcon = WorldIcons.New(V3.ToVector(targetPos), {
      text: mod.Message(mod.stringkeys.commanderActionWorldicons.vehicle),
      textVisible: true,
      teamReceiver: mod.GetTeam(ctx.teamId),
      color: UITheme.colors.BF.BLUE_BRIGHT,
    });

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_Gadget_Trophy_Range_Indicator,
      V3.ToVector(targetPos),
      true,
      {
        duration: rangeIndicatorDurationSeconds,
      },
    );

    await mod.Wait(rangeIndicatorDurationSeconds);

    WorldIcons.Delete(vehicleWorldIcon);
  }
}

/*export class VehicleDropAntiAirAction extends CommanderAction {
  public constructor() {
    super({
      id: CommanderActionId.VehicleDropAntiAir,
      name: "Vehicle Drop (Anti-Air)",
      kind: CommanderActionKind.Supply,
      cooldownSeconds: 180,
      castTimeSeconds: 1,
      maxCharges: 1,
    });
  }

  protected async execute(ctx: CommanderActionExecutionContext): Promise<void> {
    const targetPos = ctx.targetPos;

    // WORLD LOG HERE

    const rangeIndicatorDurationSeconds = 5;
    const spawnPosYOffset = 10;

    const vehicles = [mod.VehicleList.Gepard, mod.VehicleList.Cheetah];
    const randomVehicle = vehicles[Math.floor(Math.random() * vehicles.length)];

    VehicleManager.CreateAndForceSpawn({
      vehicleType: randomVehicle,
      position: V3.Create(
        targetPos.x,
        targetPos.y + spawnPosYOffset,
        targetPos.z,
      ),
    });

    const vehicleWorldIcon = WorldIcons.New(V3.ToVector(targetPos), {
      text: mod.Message(mod.stringkeys.commanderActionWorldicons.vehicle),
      textVisible: true,
      teamReceiver: mod.GetTeam(ctx.teamId),
      color: UITheme.colors.BF.BLUE_BRIGHT,
    });

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_Gadget_Trophy_Range_Indicator,
      V3.ToVector(targetPos),
      true,
      {
        duration: rangeIndicatorDurationSeconds,
      },
    );

    await mod.Wait(rangeIndicatorDurationSeconds);

    WorldIcons.Delete(vehicleWorldIcon);
  }
}*/

/*export class VehicleDropSupportHelicopterAction extends CommanderAction {
  public constructor() {
    super({
      id: CommanderActionId.VehicleDropSupportHelicopter,
      name: "Vehicle Drop (Support Helicopter)",
      kind: CommanderActionKind.Supply,
      cooldownSeconds: 180,
      castTimeSeconds: 1,
      maxCharges: 1,
    });
  }

  protected async execute(ctx: CommanderActionContext): Promise<void> {
    const targetPos = ctx.targetPos;

    // WORLD LOG HERE

    const rangeIndicatorDurationSeconds = 5;
    const spawnPosYOffset = 10;

    const vehicle = mod.VehicleList.UH60;

    VehicleManager.CreateAndForceSpawn({
      vehicleType: vehicle,
      position: V3.Create(
        targetPos.x,
        targetPos.y + spawnPosYOffset,
        targetPos.z,
      ),
    });

    const vehicleWorldIcon = WorldIcons.New(V3.ToVector(targetPos), {
      text: mod.Message(mod.stringkeys.commanderActionWorldicons.vehicle),
      textVisible: true,
      teamReceiver: mod.GetTeam(ctx.teamId),
      color: UITheme.colors.BF.BLUE_BRIGHT,
    });

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_Gadget_Trophy_Range_Indicator,
      V3.ToVector(targetPos),
      true,
      {
        duration: rangeIndicatorDurationSeconds,
      },
    );

    await mod.Wait(rangeIndicatorDurationSeconds);

    WorldIcons.Delete(vehicleWorldIcon);
  }
}*/

export function RegisterCommanderSupplies(): void {
  CommanderActionRegistry.Register(new SupplyDropAction());
  CommanderActionRegistry.Register(new UAVAction());
  CommanderActionRegistry.Register(new InfantryScan());
  CommanderActionRegistry.Register(new VehicleDropTankAction());
  //CommanderActionRegistry.Register(new VehicleDropLightTransportAction());
  CommanderActionRegistry.Register(new VehicleDropHeavyTransportAction());
  //CommanderActionRegistry.Register(new VehicleDropAntiAirAction());
  //CommanderActionRegistry.Register(new VehicleDropSupportHelicopterAction());
}

function ForEachTeamPlayerInRadius(
  teamId: number,
  center: V3,
  radius: number,
  callback: (player: mod.Player) => void,
): void {
  const players = mod.AllPlayers();
  const count = mod.CountOf(players);
  const radiusSq = radius * radius;

  for (let i = 0; i < count; i++) {
    const player = mod.ValueInArray(players, i) as mod.Player;

    if (!mod.IsPlayerValid(player)) continue;
    if (Teams.GetId(mod.GetTeam(player)) !== teamId) continue;

    const playerSnapshot = PlayerStateChecks.GetStateSnapshot(
      player,
      { isAlive: true, isManDown: true, position: true },
      { requireDeployed: true },
    );
    if (playerSnapshot === null) continue; // null if player is not deployed, since requireDeployed is true.

    const playerPos = playerSnapshot.V3Position;
    if (!playerPos) continue;

    if (DistanceSqXZ(center, playerPos) > radiusSq) continue;

    callback(player);
  }
}

function ForEachEnemyPlayerInRadius(
  teamId: number,
  center: V3,
  radius: number,
  callback: (player: mod.Player) => void,
): void {
  const players = mod.AllPlayers();
  const count = mod.CountOf(players);
  const radiusSq = radius * radius;

  for (let i = 0; i < count; i++) {
    const player = mod.ValueInArray(players, i) as mod.Player;

    if (!mod.IsPlayerValid(player)) continue;
    if (Teams.GetId(mod.GetTeam(player)) === teamId) continue;

    const playerSnapshot = PlayerStateChecks.GetStateSnapshot(
      player,
      { isAlive: true, isManDown: true, position: true },
      { requireDeployed: true },
    );
    if (playerSnapshot === null) continue; // null if player is not deployed, since requireDeployed is true.

    const isAlive = playerSnapshot.isAlive;
    if (!isAlive) continue;

    const isManDown = playerSnapshot.isManDown;
    if (isManDown) continue;

    const playerPos = playerSnapshot.V3Position;
    if (!playerPos) continue;

    if (DistanceSqXZ(center, playerPos) > radiusSq) continue;

    callback(player);
  }
}

function ForEachEnemyPlayer(
  teamId: number,
  callback: (player: mod.Player) => void,
): void {
  const players = mod.AllPlayers();
  const count = mod.CountOf(players);

  for (let i = 0; i < count; i++) {
    const player = mod.ValueInArray(players, i) as mod.Player;

    if (!mod.IsPlayerValid(player)) continue;
    if (Teams.GetId(mod.GetTeam(player)) === teamId) continue;

    const playerSnapshot = PlayerStateChecks.GetStateSnapshot(
      player,
      { isAlive: true, isManDown: true },
      { requireDeployed: true },
    );
    if (playerSnapshot === null) continue; // null if player is not deployed, since requireDeployed is true.

    callback(player);
  }
}

function DistanceSqXZ(a: V3, b: V3): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;

  return dx * dx + dz * dz;
}
