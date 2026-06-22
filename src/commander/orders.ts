import { CommanderActionContext, CommanderTargeting } from "./action";
import { CommanderManager, CommanderOrderType } from "./commander-manager";

export class CommanderOrders {
  public static Give(
    ctx: CommanderActionContext,
    type: CommanderOrderType,
  ): boolean {
    const targetPos = CommanderTargeting.GetTargetPosition(ctx);
    if (targetPos === null) return false;

    return CommanderManager.GiveOrderForTeamId(ctx.teamId, type, targetPos);
  }

  public static ClearForTeam(
    ctxOrTeamId: CommanderActionContext | number,
  ): void {
    const teamId =
      typeof ctxOrTeamId === "number" ? ctxOrTeamId : ctxOrTeamId.teamId;

    CommanderManager.ClearAllOrdersForTeamId(teamId);
  }

  public static ClearAll(): void {
    CommanderManager.ClearAllOrders();
  }
}
