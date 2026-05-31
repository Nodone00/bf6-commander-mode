import { Teams } from "../teams/teams";
import { UITheme } from "../ui/ui-theme";
import { WorldIcons } from "../ui/worldicons";
import { V3, Vector } from "../utils/vector-math";
import { VehicleManager } from "../vehicle/vehicle";
import { VFX } from "../vfx/vfx-spawner";
import {
  CommanderAction,
  CommanderActionContext,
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
      cooldownSeconds: 20,
      castTimeSeconds: 1,
      maxActive: 2,
    });
  }

  protected async execute(ctx: CommanderActionContext): Promise<void> {
    const targetPos = this.GetTargetPosition(ctx);
    if (targetPos === null) return;

    const ammoCrate = mod.SpawnObject(
      mod.RuntimeSpawn_Common.FiringRangeCrate_01,
      V3.ToVector(targetPos),
      Vector.Zero(),
    );

    const ammoWorldIcon = WorldIcons.New(V3.ToVector(targetPos), {
      text: mod.Message(mod.stringkeys.supplyCrateWorldIcon),
      textVisible: true,
      teamReceiver: mod.GetTeam(ctx.teamId),
      color: UITheme.colors.BF.GREEN_BRIGHT,
    });

    const durationSeconds = 30;
    const radius = 5;
    const healPerTick = 10;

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
      });

      await mod.Wait(1);
    }

    mod.UnspawnObject(ammoCrate);
    WorldIcons.Delete(ammoWorldIcon);
  }
}

export class VehicleDropAction extends CommanderAction {
  public constructor() {
    super({
      id: CommanderActionId.VehicleDrop,
      name: "Vehicle Drop",
      kind: CommanderActionKind.Supply,
      cooldownSeconds: 30,
      castTimeSeconds: 1,
      maxActive: 1,
    });
  }

  protected async execute(ctx: CommanderActionContext): Promise<void> {
    const targetPos = this.GetTargetPosition(ctx);
    if (targetPos === null) return;

    VehicleManager.CreateAndForceSpawn({
      vehicleType: mod.VehicleList.Abrams,
      position: V3.Create(targetPos.x, targetPos.y + 10, targetPos.z),
    });

    const vehicleWorldIcon = WorldIcons.New(V3.ToVector(targetPos), {
      text: mod.Message(mod.stringkeys.vehicleWorldIcon),
      textVisible: true,
      teamReceiver: mod.GetTeam(ctx.teamId),
      color: UITheme.colors.BF.BLUE_BRIGHT,
    });

    const durationSeconds = 5;

    VFX.Spawn(
      mod.RuntimeSpawn_Common.FX_Gadget_Trophy_Range_Indicator,
      V3.ToVector(targetPos),
      true,
      {
        duration: durationSeconds,
      },
    );

    await mod.Wait(durationSeconds);

    WorldIcons.Delete(vehicleWorldIcon);
  }
}

export function RegisterCommanderSupplies(): void {
  CommanderActionRegistry.Register(new SupplyDropAction());
  CommanderActionRegistry.Register(new VehicleDropAction());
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

    const isAlive = mod.GetSoldierState(player, mod.SoldierStateBool.IsAlive);
    const isManDown = mod.GetSoldierState(
      player,
      mod.SoldierStateBool.IsManDown,
    );

    if (!isAlive || isManDown) continue;

    const playerPos = Vector.ToV3(
      mod.GetSoldierState(player, mod.SoldierStateVector.GetPosition),
    );

    if (DistanceSqXZ(center, playerPos) > radiusSq) continue;

    callback(player);
  }
}

function DistanceSqXZ(a: V3, b: V3): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;

  return dx * dx + dz * dz;
}
