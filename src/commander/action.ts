import { V3, Vector } from "../utils/vector-math";
import { CommanderCameraManager } from "./camera";
import { Logger } from "../utils/debugger";
import { Player } from "../player/player";
import { WorldIcons } from "../ui/worldicons";
import { PlayerStates } from "../player/player-helpers";
import { CommanderTargetUI, CommanderActionMenuUI } from "../ui/ui-commander";
import { UITheme } from "../ui/ui-theme";
import { CommanderPlayerSFX, CommanderSFXManager } from "./sound";
import { IsCommanderTargetInsideBoundary } from "./boundaries";
import { DEBUG_CONFIG } from "../main";

export enum CommanderActionKind {
  Weapon = "weapon",
  Supply = "supply",
}

export enum CommanderActionId {
  MissileStrike = "missile_strike",
  Artillery = "artillery",
  SmokeBarrage = "smoke_barrage",
  SupplyDrop = "supply_drop",
  SetOrder = "set_order",
  VehicleDropTank = "vehicle_drop_tank",
  //VehicleDropLightTransport = "vehicle_drop_light_transport",
  VehicleDropHeavyTransport = "vehicle_drop_heavy_transport",
  //VehicleDropAntiAir = "vehicle_drop_anti_air",
  //VehicleDropSupportHelicopter = "vehicle_drop_support_helicopter",
  UAV = "uav",
  InfantryScan = "infantry_scan",
}

export type CommanderActionEnabledSetting = readonly [
  CommanderActionId,
  boolean,
];

export const CommanderActionsEnabledWhenOnlineDisrupted: readonly CommanderActionEnabledSetting[] =
  [
    [CommanderActionId.MissileStrike, false],
    [CommanderActionId.Artillery, true],
    [CommanderActionId.SmokeBarrage, true],
    [CommanderActionId.SupplyDrop, true],
    [CommanderActionId.SetOrder, true],
    [CommanderActionId.VehicleDropTank, false],
    [CommanderActionId.VehicleDropHeavyTransport, false],
    [CommanderActionId.UAV, true],
    [CommanderActionId.InfantryScan, true],
  ];

export enum CommanderTargetStatus {
  Initializing = "initializing",
  Ready = "ready",
  Acquiring = "acquiring",
  Locked = "locked",
  Failed = "failed",
}

export type CommanderActionContext = {
  commander: mod.Player;
  teamId: number;
};

export type CommanderActionExecutionContext = CommanderActionContext & {
  targetPos: V3;
};

export type Order = {
  position: V3;
  worldIconId: string | null;
};

export type CommanderActionConfig = {
  id: CommanderActionId;
  name: string;
  kind: CommanderActionKind;
  cooldownSeconds: number;
  startupCooldownSeconds: number;
  castTimeSeconds: number;
  maxCharges: number;
  previousOrder?: Order;
};

type CommanderTargetState = {
  status: CommanderTargetStatus;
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
    const playerId = Player.GetId(ctx.commander);
    if (playerId === null) return false;

    return (
      CommanderActionRegistry.IsActionEnabledForTeam(
        ctx.teamId,
        this.config.id,
      ) &&
      CommanderActionCharges.CanSpend(playerId, this.config.id) &&
      this.GetTargetPosition(ctx) !== null &&
      this.isValidTarget(ctx)
    );
  }

  public async use(ctx: CommanderActionContext): Promise<boolean> {
    const playerId = Player.GetId(ctx.commander);
    if (playerId === null) return false;

    const targetPos = this.GetTargetPosition(ctx);
    if (targetPos === null) return false;

    if (
      !CommanderActionRegistry.IsActionEnabledForTeam(
        ctx.teamId,
        this.config.id,
      ) ||
      !CommanderActionCharges.CanSpend(playerId, this.config.id) ||
      !this.isValidTarget(ctx)
    ) {
      return false;
    }

    if (!CommanderActionCharges.Spend(playerId, this.config.id)) return false;

    CommanderSFXManager.PlayForPlayer(
      ctx.commander,
      CommanderPlayerSFX.ActionSelected,
    );

    const executionCtx: CommanderActionExecutionContext = {
      ...ctx,
      targetPos,
    };

    await this.onBeforeExecute(executionCtx);

    if (this.config.castTimeSeconds > 0) {
      await mod.Wait(this.config.castTimeSeconds);
    }

    CommanderTargeting.ClearTarget(ctx);

    await this.execute(executionCtx);
    await this.onAfterExecute(executionCtx);

    return true;
  }

  protected isValidTarget(_ctx: CommanderActionContext): boolean {
    return true;
  }

  protected async onBeforeExecute(
    _ctx: CommanderActionExecutionContext,
  ): Promise<void> {}

  protected abstract execute(
    ctx: CommanderActionExecutionContext,
  ): Promise<void>;

  protected async onAfterExecute(
    _ctx: CommanderActionExecutionContext,
  ): Promise<void> {}
}

export class CommanderActionRegistry {
  private static readonly actionsById = new Map<
    CommanderActionId,
    CommanderAction
  >();

  private static readonly actionEnabledByTeamId = new Map<
    number,
    Map<CommanderActionId, boolean>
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

  public static IsActionEnabledForTeam(
    teamId: number,
    actionId: CommanderActionId,
  ): boolean {
    return (
      CommanderActionRegistry.actionEnabledByTeamId
        .get(teamId)
        ?.get(actionId) ?? true
    );
  }

  public static SetActionEnabledForTeam(
    teamId: number,
    actionId: CommanderActionId,
    enabled: boolean,
  ): void {
    let teamActionMap =
      CommanderActionRegistry.actionEnabledByTeamId.get(teamId);

    if (teamActionMap === undefined) {
      teamActionMap = new Map<CommanderActionId, boolean>();
      CommanderActionRegistry.actionEnabledByTeamId.set(teamId, teamActionMap);
    }

    teamActionMap.set(actionId, enabled);
  }

  public static SetActionEnabledSettingsForTeam(
    teamId: number,
    settings: readonly CommanderActionEnabledSetting[],
  ): void {
    for (let i = 0; i < settings.length; i++) {
      CommanderActionRegistry.SetActionEnabledForTeam(
        teamId,
        settings[i][0],
        settings[i][1],
      );
    }
  }

  public static SetAllActionsEnabledForTeam(
    teamId: number,
    enabled: boolean,
  ): void {
    const actions = CommanderActionRegistry.GetAll();

    for (let i = 0; i < actions.length; i++) {
      CommanderActionRegistry.SetActionEnabledForTeam(
        teamId,
        actions[i].config.id,
        enabled,
      );
    }
  }

  public static Clear(): void {
    CommanderActionRegistry.actionsById.clear();
    CommanderActionRegistry.actionEnabledByTeamId.clear();
  }
}

type CommanderActionChargeState = {
  charges: number;
};

export class CommanderActionCharges {
  private static readonly stateByKey = new Map<
    string,
    CommanderActionChargeState
  >();

  private static readonly uiUpdateByPlayerId = new Map<number, () => void>();

  public static RegisterUIUpdate(playerId: number, update: () => void): void {
    CommanderActionCharges.uiUpdateByPlayerId.set(playerId, update);
  }

  public static UnregisterUIUpdate(playerId: number): void {
    CommanderActionCharges.uiUpdateByPlayerId.delete(playerId);
  }

  public static AddCharge(
    playerId: number,
    actionId: CommanderActionId,
    updateUI = true,
  ): void {
    const action = CommanderActionRegistry.Get(actionId);
    if (action === null) return;

    const state = CommanderActionCharges.GetOrCreateState(
      playerId,
      actionId,
      action.config.maxCharges,
    );

    state.charges = Math.min(action.config.maxCharges, state.charges + 1);

    if (updateUI) {
      CommanderActionCharges.UpdateUI(playerId);
    }
  }

  public static SetCharges(
    playerId: number,
    actionId: CommanderActionId,
    charges: number,
    updateUI = true,
  ): void {
    const action = CommanderActionRegistry.Get(actionId);
    if (action === null) return;

    const state = CommanderActionCharges.GetOrCreateState(
      playerId,
      actionId,
      action.config.maxCharges,
    );

    state.charges = Math.max(0, Math.min(action.config.maxCharges, charges));

    if (updateUI) {
      CommanderActionCharges.UpdateUI(playerId);
    }
  }

  public static GetCharges(
    playerId: number,
    actionId: CommanderActionId,
  ): number {
    const action = CommanderActionRegistry.Get(actionId);
    if (action === null) return 0;

    if (DEBUG_CONFIG.commanderSpawnMode === "ground") {
      return action.config.maxCharges;
    }

    return CommanderActionCharges.GetOrCreateState(
      playerId,
      actionId,
      action.config.maxCharges,
    ).charges;
  }

  public static GetMaxCharges(actionId: CommanderActionId): number {
    const action = CommanderActionRegistry.Get(actionId);
    return action?.config.maxCharges ?? 0;
  }

  public static CanSpend(
    playerId: number,
    actionId: CommanderActionId,
  ): boolean {
    if (DEBUG_CONFIG.commanderSpawnMode === "ground") return true;
    return CommanderActionCharges.GetCharges(playerId, actionId) > 0;
  }

  public static Spend(playerId: number, actionId: CommanderActionId): boolean {
    const action = CommanderActionRegistry.Get(actionId);
    if (action === null) return false;

    if (DEBUG_CONFIG.commanderSpawnMode === "ground") return true;

    const state = CommanderActionCharges.GetOrCreateState(
      playerId,
      actionId,
      action.config.maxCharges,
    );

    if (state.charges <= 0) return false;

    state.charges -= 1;
    CommanderActionCharges.UpdateUI(playerId);

    return true;
  }

  public static ClearPlayer(playerId: number): void {
    const prefix = `${playerId}_`;

    for (const key of CommanderActionCharges.stateByKey.keys()) {
      if (key.startsWith(prefix)) {
        CommanderActionCharges.stateByKey.delete(key);
      }
    }

    CommanderActionCharges.UnregisterUIUpdate(playerId);
  }

  private static GetOrCreateState(
    playerId: number,
    actionId: CommanderActionId,
    maxCharges: number,
  ): CommanderActionChargeState {
    const key = CommanderActionCharges.GetKey(playerId, actionId);
    let state = CommanderActionCharges.stateByKey.get(key);

    if (state === undefined) {
      state = {
        charges: maxCharges,
      };

      CommanderActionCharges.stateByKey.set(key, state);
    }

    return state;
  }

  private static GetKey(playerId: number, actionId: CommanderActionId): string {
    return `${playerId}_${actionId}`;
  }

  public static UpdateUI(playerId: number): void {
    CommanderActionCharges.uiUpdateByPlayerId.get(playerId)?.();
    CommanderActionMenuUI.RefreshForPlayerId(playerId);
  }
}

export class CommanderTargeting {
  private static readonly targetStateByTeamId = new Map<
    number,
    CommanderTargetState
  >();

  private static readonly pendingRaycastByPlayerId = new Map<
    number,
    {
      ctx: CommanderActionContext;
      phase: "camera_look" | "vertical_ground";
      requestId: number;
    }
  >();

  private static readonly pendingMenuOpenByPlayerId = new Set<number>();

  private static readonly raycastTimeoutSeconds = 1;
  private static readonly failedStatusSeconds = 2;
  private static raycastRequestId = 0;

  public static GetOrCreateTargetState(teamId: number): CommanderTargetState {
    let state = CommanderTargeting.targetStateByTeamId.get(teamId);

    if (state === undefined) {
      state = {
        status: CommanderTargetStatus.Initializing,
        targetPos: null,
        worldIconId: null,
      };

      CommanderTargeting.targetStateByTeamId.set(teamId, state);
    }

    return state;
  }

  private static UpdateTargetUI(ctx: CommanderActionContext): void {
    const ui = CommanderTargetUI.Get(ctx.commander);
    if (ui === null) return;

    const state = CommanderTargeting.GetOrCreateTargetState(ctx.teamId);
    const targetPos = state.targetPos;

    if (targetPos === null) {
      ui.updateTarget(state.status);
      return;
    }

    ui.updateTarget(
      state.status,
      Math.round(targetPos.x),
      Math.round(targetPos.z),
      Math.round(targetPos.y),
    );
  }

  public static GetTargetStatus(
    ctx: CommanderActionContext,
  ): CommanderTargetStatus {
    return CommanderTargeting.GetOrCreateTargetState(ctx.teamId).status;
  }

  public static SetTargetStatus(
    state: CommanderTargetState,
    ctx: CommanderActionContext,
    status: CommanderTargetStatus,
  ): void {
    state.status = status;

    const ps = Player.Get(ctx.commander);
    if (ps === null) return;

    if (status != CommanderTargetStatus.Ready) {
      ps.SetCommanderMenuLocked(true);
    } else {
      ps.SetCommanderMenuLocked(false);
    }

    CommanderTargeting.UpdateTargetUI(ctx);
  }

  public static AcquireTargetForMenu(
    ctx: CommanderActionContext,
    fromPlayer?: boolean,
  ): boolean {
    const playerId = Player.GetId(ctx.commander);
    if (playerId === null) return false;

    const didStartTargeting = CommanderTargeting.AcquireTarget(ctx, fromPlayer);
    if (!didStartTargeting) return false;

    CommanderTargeting.pendingMenuOpenByPlayerId.add(playerId);

    return true;
  }

  public static AcquireTarget(
    ctx: CommanderActionContext,
    fromPlayer?: boolean,
  ): boolean {
    const playerId = Player.GetId(ctx.commander);
    if (playerId === null) return false;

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
      return false;
    }

    let rayStart: V3;
    let groundRayEnd: V3;

    if (fromPlayer) {
      const playerSnapshot = PlayerStates.GetStateSnapshot(
        ctx.commander,
        {
          eyePosition: true,
          facingDirection: true,
        },
        {
          requireDeployed: true,
        },
      );

      if (!playerSnapshot) {
        Logger.NewEvent(
          "CommanderTargeting.AcquireTarget",
          "Failed to acquire player eye position or facing direction",
        );
        return false;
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

      Logger.NewEvent(
        "CommanderTargeting.AcquireTarget",
        `Acquiring target from player. Eye position: ${Math.round(playerSnapshot.V3EyePosition.x)}, ${Math.round(playerSnapshot.V3EyePosition.y)}, ${Math.round(playerSnapshot.V3EyePosition.z)}. Facing direction: ${Math.round(playerSnapshot.V3FacingDirection.x)}, ${Math.round(playerSnapshot.V3FacingDirection.y)}, ${Math.round(playerSnapshot.V3FacingDirection.z)}. Ray start: ${Math.round(rayStart.x)}, ${Math.round(rayStart.y)}, ${Math.round(rayStart.z)}. Ground ray end: ${Math.round(groundRayEnd.x)}, ${Math.round(groundRayEnd.y)}, ${Math.round(groundRayEnd.z)}.`,
      );
    } else {
      const lookRay = CommanderCameraManager.GetCameraLookRayForPlayer(
        ctx.commander,
        1000,
      );

      if (lookRay === null) {
        Logger.NewError(
          "CommanderTargeting.AcquireTarget",
          "Failed to acquire camera look ray",
          5,
        );
        return false;
      }

      rayStart = lookRay.start;
      groundRayEnd = lookRay.end;
    }

    const requestId = ++CommanderTargeting.raycastRequestId;

    CommanderTargeting.pendingRaycastByPlayerId.set(playerId, {
      ctx,
      phase: fromPlayer ? "vertical_ground" : "camera_look",
      requestId,
    });

    const state = CommanderTargeting.GetOrCreateTargetState(ctx.teamId);
    CommanderTargeting.SetTargetStatus(
      state,
      ctx,
      CommanderTargetStatus.Acquiring,
    );

    void CommanderTargeting.StartRaycastTimeout(playerId, ctx, requestId);

    mod.RayCast(
      ctx.commander,
      V3.ToVector(rayStart),
      V3.ToVector(groundRayEnd),
    );

    return true;
  }

  private static async StartRaycastTimeout(
    playerId: number,
    ctx: CommanderActionContext,
    requestId: number,
  ): Promise<void> {
    await mod.Wait(CommanderTargeting.raycastTimeoutSeconds);

    const pending = CommanderTargeting.pendingRaycastByPlayerId.get(playerId);
    if (pending === undefined) return;
    if (pending.requestId !== requestId) return;

    CommanderTargeting.pendingRaycastByPlayerId.delete(playerId);
    CommanderTargeting.pendingMenuOpenByPlayerId.delete(playerId);

    CommanderTargeting.FailTargeting(
      ctx,
      `Raycast timed out for player ${playerId}`,
      true,
    );
  }

  private static FailTargeting(
    ctx: CommanderActionContext,
    reason: string,
    playBlockedSound: boolean,
  ): void {
    if (playBlockedSound) {
      CommanderSFXManager.PlayForPlayer(
        ctx.commander,
        CommanderPlayerSFX.ActionBlocked,
      );
    }

    const state = CommanderTargeting.GetOrCreateTargetState(ctx.teamId);
    CommanderTargeting.SetTargetStatus(
      state,
      ctx,
      CommanderTargetStatus.Failed,
    );

    Logger.NewEvent("CommanderTargeting.FailTargeting", reason);

    void mod.Wait(CommanderTargeting.failedStatusSeconds).then(() => {
      if (
        CommanderTargeting.GetTargetStatus(ctx) !== CommanderTargetStatus.Failed
      ) {
        return;
      }

      CommanderTargeting.ClearTarget(ctx);
    });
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
    CommanderTargeting.SetTargetStatus(state, ctx, CommanderTargetStatus.Ready);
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
    CommanderTargeting.SetTargetStatus(
      state,
      ctx,
      CommanderTargetStatus.Locked,
    );

    state.worldIconId = WorldIcons.New(V3.ToVector(targetPos), {
      icon: mod.WorldIconImages.Cross,
      iconVisible: true,
      color: UITheme.colors.BF.RED_BRIGHT,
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

    Logger.NewEvent(
      "CommanderTargeting.OnRayCastHit",
      `Handling raycast hit for player ${playerId}`,
    );

    const pending = CommanderTargeting.pendingRaycastByPlayerId.get(playerId);
    if (pending === undefined) return;

    CommanderTargeting.pendingRaycastByPlayerId.delete(playerId);

    const ctx = pending.ctx;
    const hitPos = Vector.ToV3(eventPoint);
    const isMenuTarget =
      CommanderTargeting.pendingMenuOpenByPlayerId.has(playerId);

    if (isMenuTarget && !IsCommanderTargetInsideBoundary(hitPos)) {
      CommanderTargeting.pendingMenuOpenByPlayerId.delete(playerId);

      CommanderTargeting.FailTargeting(
        ctx,
        `Menu target outside commander boundary for player ${playerId}. x: ${Math.round(hitPos.x)}, z: ${Math.round(hitPos.z)}`,
        true,
      );

      CommanderSFXManager.PlayForPlayer(
        ctx.commander,
        CommanderPlayerSFX.ActionBlocked,
      );

      return;
    }

    CommanderTargeting.SetTargetPosition(ctx, hitPos);

    if (!isMenuTarget) return;

    CommanderTargeting.pendingMenuOpenByPlayerId.delete(playerId);

    CommanderActionMenuUI.ShowOrCreate(eventPlayer);
  }

  public static OnRayCastMissed(eventPlayer: mod.Player): void {
    const playerId = Player.GetId(eventPlayer);
    if (playerId === null) return;

    const pending = CommanderTargeting.pendingRaycastByPlayerId.get(playerId);
    if (pending === undefined) return;

    CommanderTargeting.pendingRaycastByPlayerId.delete(playerId);
    CommanderTargeting.pendingMenuOpenByPlayerId.delete(playerId);

    CommanderTargeting.FailTargeting(
      pending.ctx,
      `Raycast missed for player ${playerId}`,
      true,
    );
  }
}
