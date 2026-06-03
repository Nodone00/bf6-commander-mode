import { V3, Vector } from "../utils/vector-math";
import { CommanderCameraManager } from "./cameras";
import { Logger } from "../utils/debugger";
import { Player } from "../player/player";
import { WorldIcons } from "../ui/worldicons";
import { PlayerStates } from "../player/player-helpers";

export enum CommanderActionKind {
  Weapon = "weapon",
  Supply = "supply",
}

export enum CommanderActionId {
  MissileStrike = "missile_strike",
  ArtilleryStrike = "artillery_strike",
  SmokeBarrage = "smoke_barrage",
  SupplyDrop = "supply_drop",
  VehicleDropTank = "vehicle_drop_tank",
  VehicleDropLightTransport = "vehicle_drop_light_transport",
  VehicleDropHeavyTransport = "vehicle_drop_heavy_transport",
  VehicleDropAntiAir = "vehicle_drop_anti_air",
  VehicleDropSupportHelicopter = "vehicle_drop_support_helicopter",
}

export type CommanderActionContext = {
  commander: mod.Player;
  teamId: number;
};

export type CommanderActionConfig = {
  id: CommanderActionId;
  name: string;
  kind: CommanderActionKind;
  cooldownSeconds: number;
  castTimeSeconds: number;
  maxActive: number;
};

type CommanderTargetState = {
  targetPos: V3 | null;
  worldIconId: string | null;
};

export abstract class CommanderAction {
  public readonly config: CommanderActionConfig;

  protected constructor(config: CommanderActionConfig) {
    this.config = config;
  }

  protected GetTargetPosition(ctx: CommanderActionContext): V3 | null {
    return CommanderTargeting.GetTargetPosition(ctx);
  }

  public canUse(ctx: CommanderActionContext): boolean {
    return this.GetTargetPosition(ctx) !== null && this.isValidTarget(ctx);
  }

  public async use(ctx: CommanderActionContext): Promise<void> {
    if (!this.canUse(ctx)) return;

    await this.onBeforeExecute(ctx);

    if (this.config.castTimeSeconds > 0) {
      await mod.Wait(this.config.castTimeSeconds);
    }

    await this.execute(ctx);
    await this.onAfterExecute(ctx);

    CommanderTargeting.ClearTarget(ctx);
  }

  protected isValidTarget(_ctx: CommanderActionContext): boolean {
    return true;
  }

  protected async onBeforeExecute(
    _ctx: CommanderActionContext,
  ): Promise<void> {}

  protected abstract execute(ctx: CommanderActionContext): Promise<void>;

  protected async onAfterExecute(_ctx: CommanderActionContext): Promise<void> {}
}

export class CommanderActionRegistry {
  private static readonly actionsById = new Map<
    CommanderActionId,
    CommanderAction
  >();

  public static Register(action: CommanderAction): void {
    CommanderActionRegistry.actionsById.set(action.config.id, action);
  }

  public static Get(id: CommanderActionId): CommanderAction | null {
    return CommanderActionRegistry.actionsById.get(id) ?? null;
  }

  public static GetAll(): CommanderAction[] {
    const actions: CommanderAction[] = [];

    for (const action of CommanderActionRegistry.actionsById.values()) {
      actions.push(action);
    }

    return actions;
  }

  public static Clear(): void {
    CommanderActionRegistry.actionsById.clear();
  }
}

export class CommanderTargeting {
  private static readonly targetStateByTeamId = new Map<
    number,
    CommanderTargetState
  >();

  private static readonly pendingContextByPlayerId = new Map<
    number,
    CommanderActionContext
  >();

  private static GetOrCreateTargetState(teamId: number): CommanderTargetState {
    let state = CommanderTargeting.targetStateByTeamId.get(teamId);

    if (state === undefined) {
      state = {
        targetPos: null,
        worldIconId: null,
      };

      CommanderTargeting.targetStateByTeamId.set(teamId, state);
    }

    return state;
  }

  public static AcquireTarget(
    ctx: CommanderActionContext,
    fromPlayer?: boolean,
  ): void {
    const playerId = Player.GetId(ctx.commander);
    if (playerId === null) return;

    CommanderTargeting.ClearTarget(ctx);

    const cameraPos =
      CommanderCameraManager.GetCameraPositionForPlayer(ctx.commander) ??
      V3.Zero();

    if (cameraPos === null) {
      Logger.NewError(
        "CommanderTargeting.AcquireTarget",
        "Failed to acquire camera position",
        5,
      );
      return;
    }

    let rayStart: V3;
    let groundRayEnd: V3;

    if (fromPlayer) {
      const playerSnapshot = PlayerStates.GetStateSnapshot(
        ctx.commander,
        {
          EyePosition: PlayerStates.EyePosition,
          FacingDirection: PlayerStates.FacingDirection,
        },
        true,
      );

      if (
        !playerSnapshot ||
        !playerSnapshot.V3EyePosition ||
        !playerSnapshot.V3FacingDirection
      ) {
        Logger.NewError(
          "CommanderTargeting.AcquireTarget",
          "Failed to acquire player eye position or facing direction",
          5,
        );
        return;
      }

      rayStart = V3.Create(
        playerSnapshot.V3EyePosition.x + playerSnapshot.V3FacingDirection.x,
        playerSnapshot.V3EyePosition.y + playerSnapshot.V3FacingDirection.y,
        playerSnapshot.V3EyePosition.z + playerSnapshot.V3FacingDirection.z,
      );

      groundRayEnd = V3.Create(
        rayStart.x + playerSnapshot.V3FacingDirection.x * 500,
        rayStart.y + playerSnapshot.V3FacingDirection.y * 500,
        rayStart.z + playerSnapshot.V3FacingDirection.z * 500,
      );

      console.log(
        `Acquiring target from player. Eye position: ${playerSnapshot.V3EyePosition.x}, ${playerSnapshot.V3EyePosition.y}, ${playerSnapshot.V3EyePosition.z}. Facing direction: ${playerSnapshot.V3FacingDirection.x}, ${playerSnapshot.V3FacingDirection.y}, ${playerSnapshot.V3FacingDirection.z}. Ray start: ${rayStart.x}, ${rayStart.y}, ${rayStart.z}. Ground ray end: ${groundRayEnd.x}, ${groundRayEnd.y}, ${groundRayEnd.z}.`,
      );
    } else {
      rayStart = cameraPos;
      groundRayEnd = V3.Create(cameraPos.x, cameraPos.y - 1000, cameraPos.z);
    }

    CommanderTargeting.pendingContextByPlayerId.set(playerId, ctx);

    mod.RayCast(
      ctx.commander,
      V3.ToVector(rayStart),
      V3.ToVector(groundRayEnd),
    );
  }

  public static GetTargetPosition(ctx: CommanderActionContext): V3 | null {
    const state = CommanderTargeting.GetOrCreateTargetState(ctx.teamId);
    return state.targetPos;
  }

  public static HasTarget(ctx: CommanderActionContext): boolean {
    return CommanderTargeting.GetTargetPosition(ctx) !== null;
  }

  public static ClearTarget(ctx: CommanderActionContext): void {
    const state = CommanderTargeting.GetOrCreateTargetState(ctx.teamId);

    if (state.worldIconId !== null) {
      WorldIcons.Delete(state.worldIconId);
      state.worldIconId = null;
    }

    state.targetPos = null;
  }

  private static SetTargetPosition(
    ctx: CommanderActionContext,
    targetPos: V3,
  ): void {
    const state = CommanderTargeting.GetOrCreateTargetState(ctx.teamId);

    if (state.worldIconId !== null) {
      WorldIcons.Delete(state.worldIconId);
      state.worldIconId = null;
    }

    state.targetPos = targetPos;

    state.worldIconId = WorldIcons.New(V3.ToVector(targetPos), {
      textVisible: true,
      text: mod.Message(mod.stringkeys.commander.target),
      playerReceiver: ctx.commander,
    });
  }

  public static OnRayCastHit(
    eventPlayer: mod.Player,
    eventPoint: mod.Vector,
    _eventNormal: mod.Vector,
  ): void {
    const playerId = Player.GetId(eventPlayer);
    if (playerId === null) return;

    const ctx = CommanderTargeting.pendingContextByPlayerId.get(playerId);
    if (ctx === undefined) return;

    CommanderTargeting.pendingContextByPlayerId.delete(playerId);

    CommanderTargeting.SetTargetPosition(ctx, Vector.ToV3(eventPoint));
  }

  public static OnRayCastMissed(eventPlayer: mod.Player): void {
    const playerId = Player.GetId(eventPlayer);
    if (playerId === null) return;

    const ctx = CommanderTargeting.pendingContextByPlayerId.get(playerId);
    if (ctx === undefined) return;

    CommanderTargeting.pendingContextByPlayerId.delete(playerId);

    CommanderTargeting.ClearTarget(ctx);

    Logger.NewError(
      "CommanderTargeting.OnRayCastMissed",
      `Raycast missed for player ${playerId}`,
      5,
    );
  }
}
