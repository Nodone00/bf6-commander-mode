import { CommanderActionContext, CommanderTargeting } from "./action";
import { WorldIcons } from "../ui/worldicons";
import { UITheme } from "../ui/ui-theme";
import { V3 } from "../utils/vector-math";
import { CommanderTeamSFX, CommanderSFXManager } from "./sound";

export enum CommanderOrderType {
  Attack = "attack",
  Defend = "defend",
}

type CommanderOrderState = {
  type: CommanderOrderType;
  targetPos: V3;
  worldIconId: string;
};

export class CommanderOrders {
  private static readonly orderByTeamId = new Map<
    number,
    CommanderOrderState
  >();

  public static Give(
    ctx: CommanderActionContext,
    type: CommanderOrderType,
  ): boolean {
    const targetPos = CommanderTargeting.GetTargetPosition(ctx);
    if (targetPos === null) return false;

    let logMessage: mod.Message;
    switch (type) {
      case CommanderOrderType.Attack:
        logMessage = mod.Message(mod.stringkeys.commanderActionLog.attackOrder);
        break;
      case CommanderOrderType.Defend:
        logMessage = mod.Message(mod.stringkeys.commanderActionLog.defendOrder);
        break;
    }

    mod.DisplayHighlightedWorldLogMessage(logMessage, mod.GetTeam(ctx.teamId));

    CommanderOrders.ClearForTeam(ctx.teamId);

    const iconPos = V3.Create(targetPos.x, targetPos.y + 15, targetPos.z);
    const iconColor = CommanderOrders.GetColor(type);

    const worldIconId = WorldIcons.New(V3.ToVector(iconPos), {
      text: CommanderOrders.GetText(type),
      textVisible: true,
      icon: CommanderOrders.GetIcon(type),
      iconVisible: true,
      teamReceiver: mod.GetTeam(ctx.teamId),
      color: iconColor,
    });

    WorldIcons.PulseColor(worldIconId, iconColor, UITheme.colors.BLACK, 10);

    CommanderSFXManager.PlayForTeam(ctx.teamId, CommanderTeamSFX.OrderGiven);

    CommanderOrders.orderByTeamId.set(ctx.teamId, {
      type,
      targetPos,
      worldIconId,
    });

    return true;
  }

  public static ClearForTeam(teamId: number): void {
    const state = CommanderOrders.orderByTeamId.get(teamId);
    if (state === undefined) return;

    WorldIcons.Delete(state.worldIconId);
    CommanderOrders.orderByTeamId.delete(teamId);
  }

  public static ClearAll(): void {
    for (const teamId of CommanderOrders.orderByTeamId.keys()) {
      CommanderOrders.ClearForTeam(teamId);
    }
  }

  private static GetText(type: CommanderOrderType): mod.Message {
    switch (type) {
      case CommanderOrderType.Attack:
        return mod.Message(mod.stringkeys.commanderActions.attackOrder);
      case CommanderOrderType.Defend:
        return mod.Message(mod.stringkeys.commanderActions.defendOrder);
    }
  }

  private static GetIcon(type: CommanderOrderType): mod.WorldIconImages {
    switch (type) {
      case CommanderOrderType.Attack:
        return mod.WorldIconImages.DangerPing;
      case CommanderOrderType.Defend:
        return mod.WorldIconImages.Flag;
    }
  }

  private static GetColor(type: CommanderOrderType): mod.Vector {
    switch (type) {
      case CommanderOrderType.Attack:
        return UITheme.colors.BF.RED_BRIGHT;
      case CommanderOrderType.Defend:
        return UITheme.colors.BF.BLUE_BRIGHT;
    }
  }
}
