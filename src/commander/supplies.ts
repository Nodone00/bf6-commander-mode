import { PlayerStates } from "../player/player-helpers";
import { Teams } from "../teams/teams";
import { UITheme } from "../ui/ui-theme";
import { WorldIcons } from "../ui/worldicons";
import { Logger } from "../utils/debugger";
import { V3, Vector } from "../utils/vector-math";
import { VehicleManager } from "../vehicle/vehicle";
import { VFX } from "../vfx/vfx-spawner";
import {
  CommanderAction,
  CommanderActionExecutionContext,
  CommanderActionId,
  CommanderActionKind,
  CommanderActionRegistry,
} from "./action";

export class SupplyDropAction extends CommanderAction {
  public constructor() {
    super({
      id: CommanderActionId.SupplyDrop,
      name: "Supply Drop",
      kind: CommanderActionKind.Supply,
      startupCooldownSeconds: 10,
      cooldownSeconds: 45,
      castTimeSeconds: 1,
      maxCharges: 1,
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

    const durationSeconds = 30;
    const radius = 5;
    const healPerTick = 10;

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
      cooldownSeconds: 60, // 90
      startupCooldownSeconds: 10,
      castTimeSeconds: 1,
      maxCharges: 1,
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

    const durationSeconds = 15;
    const maxSpotDurationSeconds = 2;
    const spotUpdateRateSeconds = 4;
    const radius = 30;

    const iconSpawnPos = V3.Create(targetPos.x, targetPos.y + 25, targetPos.z);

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
      cooldownSeconds: 60,
      startupCooldownSeconds: 30,
      castTimeSeconds: 1,
      maxCharges: 1,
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
    const spotDurationSeconds = 200; // todo change to 2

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
      cooldownSeconds: 300,
      startupCooldownSeconds: 180,
      castTimeSeconds: 1,
      maxCharges: 1,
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

    const rangeIndicatorDurationSeconds = 5;
    const spawnPosYOffset = 10;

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
      cooldownSeconds: 120,
      startupCooldownSeconds: 30,
      castTimeSeconds: 1,
      maxCharges: 1,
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

    const rangeIndicatorDurationSeconds = 5;
    const spawnPosYOffset = 10;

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

    const playerSnapshot = PlayerStates.GetStateSnapshot(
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

    const playerSnapshot = PlayerStates.GetStateSnapshot(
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

    const playerSnapshot = PlayerStates.GetStateSnapshot(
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
