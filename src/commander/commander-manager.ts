import { DistanceType, V3 } from "../utils/vector-math";
import { Teams } from "../teams/teams";
import { Player } from "../player/player";
import { Logger } from "../utils/debugger";
import { PlayerStateChecks } from "../player/player-helpers";
import { CameraZoomLevel, CommanderCameraManager } from "./camera";
import {
  CommanderActionMenuUI,
  CommanderTargetUI,
  CommanderViewUI,
} from "../ui/ui-commander";
import {
  CommanderActionRegistry,
  CommanderActionId,
  CommanderActionsEnabledWhenOnlineDisrupted,
  CommanderActionCharges,
  CommanderTargeting,
  CommanderTargetStatus,
} from "./action";
import {
  CommanderSFXManager,
  CommanderSFX,
  CommanderTeamSFX,
  CommanderPlayerSFX,
} from "./sound";
import {
  CommanderControlRoom,
  CommanderControlRoomsManager,
} from "./control-room";
import { OutpostStates, CommanderOutpost } from "./outposts";
import { WorldIcons } from "../ui/worldicons";
import { UITheme } from "../ui/ui-theme";
import { ScoreManager } from "../score/score-manager";
import {
  UINotification,
  UINotificationType,
  UINotificationNeutrality,
} from "../ui/ui-notification";
import { GamemodeConfig } from "../config/gamemode-config";

export enum CommanderStatus {
  Initializing = "Initializing...",
  Online = "Online",
  OnlineDisrupted = "OnlineDisrupted",
  SignalLost = "SignalLost",
  Offline = "Offline",
}

interface CommanderPlayer {
  playerObject: mod.Player;
  playerId: number;
}

export enum CommanderOrderType {
  Attack = "attack",
  Defend = "defend",
}

export type CommanderOrderState = {
  type: CommanderOrderType;
  targetPos: V3;
  worldIconId: string;
  inProgressAnnounced: boolean;
};

export class CommanderManager {
  private static readonly commanderPlayerByTeamId = new Map<
    number,
    CommanderPlayer
  >();

  private static readonly commanderStatusByTeamId = new Map<
    number,
    CommanderStatus
  >();

  private static readonly commanderOrderByKey = new Map<
    string,
    CommanderOrderState
  >();

  private static readonly commanderAltitudeByTeamId = new Map<number, number>();

  private static readonly signalLostRunIdByTeamId = new Map<number, number>();

  public static Init(): void {
    CommanderManager.commanderPlayerByTeamId.clear();
    CommanderManager.commanderStatusByTeamId.clear();

    CommanderManager.ClearAllOrders();

    CommanderManager.commanderStatusByTeamId.set(
      Teams.Team1Id,
      CommanderStatus.Offline,
    );

    CommanderManager.commanderStatusByTeamId.set(
      Teams.Team2Id,
      CommanderStatus.Offline,
    );
  }

  // Commander Player

  public static GetCommanderPlayerForTeamId(
    teamId: number,
  ): CommanderPlayer | null {
    const commanderPlayer =
      CommanderManager.commanderPlayerByTeamId.get(teamId);
    return commanderPlayer ? commanderPlayer : null;
  }

  public static GetCommanderPlayerIdForTeamId(teamId: number): number | null {
    const commanderPlayer =
      CommanderManager.commanderPlayerByTeamId.get(teamId);
    return commanderPlayer ? commanderPlayer.playerId : null;
  }

  public static GetTeamIdHasCommander(teamId: number): boolean {
    return CommanderManager.commanderPlayerByTeamId.has(teamId);
  }

  public static SetCommanderPlayerForTeamId(
    teamId: number,
    commanderPlayer: mod.Player,
  ): void {
    const playerId = Player.GetId(commanderPlayer);
    if (playerId === null) return;

    CommanderManager.commanderPlayerByTeamId.set(teamId, {
      playerObject: commanderPlayer,
      playerId,
    });
  }

  public static ClearCommanderForTeamId(teamId: number): void {
    CommanderManager.commanderPlayerByTeamId.delete(teamId);
  }

  public static ClearCommanderByPlayerId(playerId: number): void {
    for (const [
      teamId,
      commanderPlayer,
    ] of CommanderManager.commanderPlayerByTeamId.entries()) {
      if (commanderPlayer.playerId === playerId) {
        CommanderManager.commanderPlayerByTeamId.delete(teamId);
        return;
      }
    }
  }

  // Commander Set

  public static async InitializeCommanderCore(
    commanderPlayer: mod.Player,
  ): Promise<void> {
    const ps = Player.Get(commanderPlayer);
    if (ps === null) return;

    const playerTeamId = Teams.GetId(mod.GetTeam(commanderPlayer));

    CommanderManager.SetStatusForTeamId(
      commanderPlayer,
      playerTeamId,
      CommanderStatus.Initializing,
    );

    const teamControlRoom =
      CommanderControlRoomsManager.GetControlRoomForTeamId(playerTeamId);

    if (!teamControlRoom) {
      Logger.NewError(
        "CommanderManager.InitializeCommanderCore",
        `No control room found for team id ${playerTeamId}`,
        3,
      );
      return;
    }

    const commanderPlayerId = ps.playerId;

    const deployed = await CommanderManager.WaitForCommanderDeployed(
      commanderPlayer,
      commanderPlayerId,
      playerTeamId,
      30,
    );

    if (!deployed) return;

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.CameraPitch,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.CameraYaw,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.Jump,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.Crouch,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.Prone,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.Reload,
      true,
    );

    /*mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.Zoom,
      true,
    );*/

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.SelectPrimary,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.SelectSecondary,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.SelectThrowable,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.SelectMelee,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.SelectCharacterGadget,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.SelectOpenGadget,
      true,
    );

    mod.Teleport(commanderPlayer, V3.ToVector(teamControlRoom.spawnPos), 0);
    ps.SetCommanderControlRoomPosition(teamControlRoom.spawnPos);

    void WaterCheck(teamControlRoom);

    async function WaterCheck(
      teamControlRoom: CommanderControlRoom,
      ps = Player.Get(commanderPlayer),
    ): Promise<void> {
      if (ps === null) return;

      await mod.Wait(1);

      if (PlayerStateChecks.IsPlayerInWater(commanderPlayer)) {
        teamControlRoom.Unspawn();
        const newControlRoom = new CommanderControlRoom({
          teamId: teamControlRoom.teamId,
          basePos: teamControlRoom.spawnPos,
          skySpawn: true,
        });

        await mod.Wait(0.1);

        const commanderPlayerId = ps.playerId;

        const deployed = await CommanderManager.WaitForCommanderDeployed(
          commanderPlayer,
          commanderPlayerId,
          playerTeamId,
          30,
        );

        if (!deployed) return;

        if (ps === null || !mod.IsPlayerValid(commanderPlayer)) {
          Logger.NewError(
            "CommanderManager.Set.WaterCheck",
            "Player state is null or player is invalid at water check",
            4,
          );
          return;
        }

        mod.Teleport(commanderPlayer, V3.ToVector(newControlRoom.spawnPos), 0);
        ps.SetCommanderControlRoomPosition(newControlRoom.spawnPos);
      }
    }
  }

  private static async WaitForCommanderDeployed(
    commanderPlayer: mod.Player,
    commanderPlayerId: number,
    teamId: number,
    timeoutSeconds: number,
  ): Promise<boolean> {
    let waitedSeconds = 0;

    while (waitedSeconds < timeoutSeconds) {
      if (!mod.IsPlayerValid(commanderPlayer)) return false;

      const ps = Player.Get(commanderPlayer);
      if (ps === null || !ps.GetIsCommander()) return false;

      if (Teams.GetId(mod.GetTeam(commanderPlayer)) !== teamId) return false;

      if (
        CommanderManager.GetCommanderPlayerIdForTeamId(teamId) !==
        commanderPlayerId
      ) {
        return false;
      }

      if (PlayerStateChecks.IsDeployed(commanderPlayer)) return true;

      await mod.Wait(1);
      waitedSeconds += 1;
    }

    return false;
  }

  public static InitializeGroundCommanderCore(
    commanderPlayer: mod.Player,
  ): void {
    const ps = Player.Get(commanderPlayer);
    if (ps === null) return;

    const playerTeamId = Teams.GetId(mod.GetTeam(commanderPlayer));

    CommanderManager.SetStatusForTeamId(
      commanderPlayer,
      playerTeamId,
      CommanderStatus.Online,
    );

    ps.SetCommanderMenuDisabled(false);
    ps.SetCommanderMenuLocked(false);
  }

  // Commander Status

  public static GetStatusForTeamId(teamId: number): CommanderStatus {
    return (
      CommanderManager.commanderStatusByTeamId.get(teamId) ??
      CommanderStatus.Offline
    );
  }

  public static SetStatusForTeamId(
    commanderPlayer: mod.Player | null,
    teamId: number,
    status: CommanderStatus,
  ): void {
    const previousStatus = CommanderManager.GetStatusForTeamId(teamId);

    const startupCooldownActionIds =
      status === CommanderStatus.Online
        ? CommanderManager.GetActionIdsDisabledBeforeStatusChange(
            teamId,
            previousStatus,
          )
        : [];

    CommanderManager.commanderStatusByTeamId.set(teamId, status);

    if (status === CommanderStatus.Offline) {
      CommanderManager.ClearAllOrdersForTeamId(teamId);
    }

    CommanderManager.RefreshCommanderUIForTeamId(teamId);

    if (status === CommanderStatus.Online) {
      CommanderActionRegistry.SetAllActionsEnabledForTeam(teamId, true);
    } else if (status === CommanderStatus.SignalLost) {
      CommanderActionRegistry.SetAllActionsEnabledForTeam(teamId, false);
    } else if (status === CommanderStatus.OnlineDisrupted) {
      CommanderActionRegistry.SetAllActionsEnabledForTeam(teamId, true);
      CommanderActionRegistry.SetActionEnabledSettingsForTeam(
        teamId,
        CommanderActionsEnabledWhenOnlineDisrupted,
      );
    } else {
      CommanderActionRegistry.SetAllActionsEnabledForTeam(teamId, false);
    }

    if (commanderPlayer === null || !mod.IsPlayerValid(commanderPlayer)) {
      return;
    }

    const commanderPlayerId = Player.GetId(commanderPlayer);
    if (commanderPlayerId !== null) {
      if (status === CommanderStatus.Online) {
        CommanderTargetUI.StartStartupCooldowns(
          commanderPlayer,
          startupCooldownActionIds,
        );
      }

      CommanderActionCharges.UpdateUI(commanderPlayerId);
    }

    const ps = Player.Get(commanderPlayer);
    if (ps)
      ps.SetCommanderMenuDisabled(
        status !== CommanderStatus.Online &&
          status !== CommanderStatus.OnlineDisrupted,
      );

    const targetState = CommanderTargeting.GetOrCreateTargetState(teamId);

    if (
      status === CommanderStatus.Offline ||
      status === CommanderStatus.SignalLost
    ) {
      CommanderTargeting.SetTargetStatus(
        targetState,
        { commander: commanderPlayer, teamId },
        CommanderTargetStatus.Failed,
      );
    } else if (
      status === CommanderStatus.Online ||
      status === CommanderStatus.OnlineDisrupted
    ) {
      CommanderTargeting.SetTargetStatus(
        targetState,
        { commander: commanderPlayer, teamId },
        CommanderTargetStatus.Ready,
      );
    }
  }

  private static GetActionIdsDisabledBeforeStatusChange(
    teamId: number,
    previousStatus: CommanderStatus,
  ): CommanderActionId[] {
    const disabledActionIds: CommanderActionId[] = [];

    const previousStatusDisabledAllActions =
      previousStatus !== CommanderStatus.Online &&
      previousStatus !== CommanderStatus.OnlineDisrupted;

    const actions = CommanderActionRegistry.GetAll();

    for (let i = 0; i < actions.length; i++) {
      const actionId = actions[i].config.id;

      const wasDisabled =
        previousStatusDisabledAllActions ||
        !CommanderActionRegistry.IsActionEnabledForTeam(teamId, actionId);

      if (wasDisabled) {
        disabledActionIds.push(actionId);
      }
    }

    return disabledActionIds;
  }

  // Commander UI Refresh

  private static RefreshCommanderUIForTeamId(teamId: number): void {
    const commanderPlayerId =
      CommanderManager.GetCommanderPlayerIdForTeamId(teamId);

    if (commanderPlayerId === null) return;

    const ui = CommanderTargetUI.GetByPlayerId(commanderPlayerId);
    if (!ui) return;

    ui.updateCommanderStatus(
      CommanderManager.GetStatusForTeamId(teamId),
      CommanderManager.GetOrCreateAltitudeForTeamId(teamId),
    );
  }

  private static GetOrCreateAltitudeForTeamId(teamId: number): number {
    let altitude = CommanderManager.commanderAltitudeByTeamId.get(teamId);

    if (altitude === undefined) {
      altitude = Math.round(Math.random() * 8000 + 39000);
      CommanderManager.commanderAltitudeByTeamId.set(teamId, altitude);
    }

    return altitude;
  }

  // Commander Signal

  public static BeginSignalDisruptionForTeam(
    teamId: number,
    durationSeconds: number,
  ): void {
    const runId =
      (CommanderManager.signalLostRunIdByTeamId.get(teamId) ?? 0) + 1;

    CommanderManager.signalLostRunIdByTeamId.set(teamId, runId);

    const commanderPlayer =
      CommanderManager.GetCommanderPlayerForTeamId(teamId);
    CommanderManager.SetStatusForTeamId(
      commanderPlayer?.playerObject ?? null,
      teamId,
      CommanderStatus.SignalLost,
    );
    if (commanderPlayer?.playerObject) {
      CommanderActionMenuUI.Hide(commanderPlayer.playerObject);
    }

    void CommanderManager.RunSignalLost(teamId, durationSeconds, runId);
  }

  private static async RunSignalLost(
    teamId: number,
    durationSeconds: number,
    runId: number,
  ): Promise<void> {
    const commanderPlayer =
      CommanderManager.GetCommanderPlayerForTeamId(teamId);
    const commanderPlayerId =
      CommanderManager.GetCommanderPlayerIdForTeamId(teamId);

    if (!commanderPlayer || commanderPlayerId === null) {
      await mod.Wait(durationSeconds);

      if (CommanderManager.signalLostRunIdByTeamId.get(teamId) === runId) {
        const outpostState =
          CommanderOutpost.GetByTeamId(teamId)?.GetCurrentState();
        const newStatus =
          outpostState === OutpostStates.Compromised
            ? CommanderStatus.OnlineDisrupted
            : CommanderStatus.Online;
        CommanderManager.SetStatusForTeamId(null, teamId, newStatus);
      }

      return;
    }

    const player = commanderPlayer.playerObject;

    CommanderSFXManager.PlayForPlayer(
      player,
      CommanderPlayerSFX.CloseCommanderMenu,
    );
    CommanderActionMenuUI.Hide(player, true);

    mod.EnableUIInputMode(true, player);

    const cameraSession = CommanderCameraManager.GetSessionForPlayer(player);
    const initialCameraZoomLevel =
      cameraSession?.GetZoomLevel() ?? CameraZoomLevel.Normal;

    CommanderTargetUI.SetUIZoomMode(player, CameraZoomLevel.None);
    CommanderViewUI.ShowSignalNotice(player, true);

    Player.Get(player)?.StopCommanderAmbiantSFX();

    CommanderSFXManager.PlayForPlayer(
      player,
      CommanderPlayerSFX.SignalLostLoop,
      0.5,
      V3.ToVector(cameraSession?.GetCameraPosition() ?? V3.Zero()),
      200,
      30,
    );

    await mod.Wait(durationSeconds);

    if (CommanderManager.signalLostRunIdByTeamId.get(teamId) !== runId) {
      return;
    }

    const outpostState =
      CommanderOutpost.GetByTeamId(teamId)?.GetCurrentState();

    const returnStatus =
      outpostState === OutpostStates.Compromised
        ? CommanderStatus.OnlineDisrupted
        : CommanderStatus.Online;

    const updatedCommanderPlayer =
      CommanderManager.GetCommanderPlayerForTeamId(teamId);
    let commanderChanged = false;

    if (
      updatedCommanderPlayer === null ||
      updatedCommanderPlayer.playerObject === null ||
      !mod.IsPlayerValid(updatedCommanderPlayer.playerObject)
    ) {
      commanderChanged = true;
    } else if (
      mod.GetObjId(updatedCommanderPlayer.playerObject) !== commanderPlayerId
    ) {
      commanderChanged = true;
    }

    if (mod.IsPlayerValid(player)) {
      CommanderSFXManager.StopForPlayer(
        player,
        CommanderPlayerSFX.SignalLostLoop,
      );
    }

    if (commanderChanged) {
      CommanderManager.SetStatusForTeamId(null, teamId, returnStatus);
      return;
    }

    CommanderManager.SetStatusForTeamId(
      updatedCommanderPlayer?.playerObject ?? null,
      teamId,
      returnStatus,
    );

    if (
      CommanderManager.GetCommanderPlayerIdForTeamId(teamId) !==
      commanderPlayerId
    ) {
      return;
    }

    if (!updatedCommanderPlayer) return;

    CommanderTargetUI.SetUIZoomMode(
      updatedCommanderPlayer.playerObject,
      initialCameraZoomLevel,
    );

    CommanderViewUI.HideSignalNotice(updatedCommanderPlayer.playerObject, true);
    mod.EnableUIInputMode(false, updatedCommanderPlayer.playerObject);

    const cameraPosition = cameraSession?.GetCameraPosition() ?? V3.Zero();

    CommanderSFXManager.PlayForPlayer(
      updatedCommanderPlayer.playerObject,
      CommanderSFX.CommanderInPosition,
      1,
      V3.ToVector(cameraPosition),
    );

    CommanderSFXManager.PlayForPlayer(
      updatedCommanderPlayer.playerObject,
      CommanderPlayerSFX.CameraEnabled,
      1,
      V3.ToVector(cameraPosition),
    );

    Player.Get(updatedCommanderPlayer.playerObject)?.StartCommanderAmbiantSFX();
  }

  // Commander Orders

  public static GiveOrderForTeamId(
    teamId: number,
    type: CommanderOrderType,
    targetPos: V3,
  ): boolean {
    if (!Teams.IsPlayableTeamId(teamId)) return false;

    const team = mod.GetTeam(teamId);

    CommanderManager.ClearOrderForTeamId(teamId, type);

    const iconPos = V3.Create(targetPos.x, targetPos.y + 10, targetPos.z);
    const iconColor = CommanderManager.GetOrderColor(type);

    const worldIconId = WorldIcons.New(V3.ToVector(iconPos), {
      text: CommanderManager.GetOrderText(type),
      textVisible: true,
      icon: CommanderManager.GetOrderIcon(type),
      iconVisible: true,
      teamReceiver: team,
      color: iconColor,
    });

    void WorldIcons.PulseColor(
      worldIconId,
      iconColor,
      UITheme.colors.BLACK,
      10,
    );

    mod.DisplayHighlightedWorldLogMessage(
      CommanderManager.GetOrderLogMessage(type),
      team,
    );

    CommanderSFXManager.PlayForTeam(teamId, CommanderTeamSFX.OrderGiven);

    CommanderManager.commanderOrderByKey.set(
      CommanderManager.GetOrderKey(teamId, type),
      {
        type,
        targetPos,
        worldIconId,
        inProgressAnnounced: false,
      },
    );

    return true;
  }

  public static GetCurrentOrderForTeamId(
    teamId: number,
    type: CommanderOrderType,
  ): CommanderOrderState | null {
    return (
      CommanderManager.commanderOrderByKey.get(
        CommanderManager.GetOrderKey(teamId, type),
      ) ?? null
    );
  }

  public static ClearOrderForTeamId(
    teamId: number,
    type: CommanderOrderType,
  ): void {
    const key = CommanderManager.GetOrderKey(teamId, type);
    const order = CommanderManager.commanderOrderByKey.get(key);

    if (order === undefined) return;

    WorldIcons.Delete(order.worldIconId);
    CommanderManager.commanderOrderByKey.delete(key);
  }

  public static ClearAllOrdersForTeamId(teamId: number): void {
    CommanderManager.ClearOrderForTeamId(teamId, CommanderOrderType.Attack);
    CommanderManager.ClearOrderForTeamId(teamId, CommanderOrderType.Defend);
  }

  public static ClearAllOrders(): void {
    const keysToClear: string[] = [];

    for (const key of CommanderManager.commanderOrderByKey.keys()) {
      keysToClear.push(key);
    }

    for (let i = 0; i < keysToClear.length; i++) {
      const order = CommanderManager.commanderOrderByKey.get(keysToClear[i]);

      if (order !== undefined) {
        WorldIcons.Delete(order.worldIconId);
      }

      CommanderManager.commanderOrderByKey.delete(keysToClear[i]);
    }
  }

  public static NewAttackOrderForTeamId(
    teamId: number,
    order: CommanderOrderState,
  ): void {
    CommanderManager.GiveOrderForTeamId(
      teamId,
      CommanderOrderType.Attack,
      order.targetPos,
    );
  }

  public static GetCurrentAttackOrderForTeamId(
    teamId: number,
  ): CommanderOrderState | null {
    return CommanderManager.GetCurrentOrderForTeamId(
      teamId,
      CommanderOrderType.Attack,
    );
  }

  public static ClearAttackOrderForTeamId(teamId: number): void {
    CommanderManager.ClearOrderForTeamId(teamId, CommanderOrderType.Attack);
  }

  public static NewDefendOrderForTeamId(
    teamId: number,
    order: CommanderOrderState,
  ): void {
    CommanderManager.GiveOrderForTeamId(
      teamId,
      CommanderOrderType.Defend,
      order.targetPos,
    );
  }

  public static GetCurrentDefendOrderForTeamId(
    teamId: number,
  ): CommanderOrderState | null {
    return CommanderManager.GetCurrentOrderForTeamId(
      teamId,
      CommanderOrderType.Defend,
    );
  }

  public static ClearDefendOrderForTeamId(teamId: number): void {
    CommanderManager.ClearOrderForTeamId(teamId, CommanderOrderType.Defend);
  }

  public static CheckAttackOrderInProgressForTeamId(
    teamId: number,
    position: V3,
  ): void {
    const order = CommanderManager.GetCurrentAttackOrderForTeamId(teamId);
    if (order === null) return;
    if (order.inProgressAnnounced) return;

    const maxXZDistance =
      GamemodeConfig.VALUES.commanderOrder.targetRadiusMeters;

    const isWithinDistance = V3.IsWithinDistance(
      position,
      order.targetPos,
      maxXZDistance,
      DistanceType.XZ,
    );

    Logger.NewEvent(
      "CommanderManager.CheckAttackOrderInProgressForTeamId",
      `Checking attack order in progress for team ${teamId}. Is within distance: ${isWithinDistance}`,
    );

    if (!isWithinDistance) return;

    order.inProgressAnnounced = true;

    mod.DisplayHighlightedWorldLogMessage(
      mod.Message(mod.stringkeys.commanderActionLog.attackOrderInProgress),
      mod.GetTeam(teamId),
    );
  }

  public static CheckAttackOrderCompletedForTeamId(
    objectiveLetter: string,
    teamId: number,
    position: V3,
  ): boolean {
    const order = CommanderManager.GetCurrentAttackOrderForTeamId(teamId);
    if (order === null) {
      return false;
    }

    if (!order.inProgressAnnounced) {
      return false;
    }

    const ticketsAward =
      GamemodeConfig.VALUES.commanderOrder.completedAttackOrderTicketsAward;
    const maxXZDistance =
      GamemodeConfig.VALUES.commanderOrder.targetRadiusMeters;

    const isWithinDistance = V3.IsWithinDistance(
      position,
      order.targetPos,
      maxXZDistance,
      DistanceType.XZ,
    );

    Logger.NewEvent(
      "CommanderManager.CheckAttackOrderCompletedForTeamId",
      `Checking attack order completion for team ${teamId}. Is within distance: ${isWithinDistance}`,
    );

    if (!isWithinDistance) {
      return false;
    }

    UINotification.New(
      UINotificationType.FriendlyAttackOrderCompleted,
      UINotificationNeutrality.Positive,
      {
        teamId,
        flag: objectiveLetter,
        value1: ticketsAward,
      },
    );

    const otherTeamId = Teams.GetOtherTeamId(teamId);
    if (otherTeamId !== null) {
      UINotification.New(
        UINotificationType.EnemyAttackOrderCompleted,
        UINotificationNeutrality.Negative,
        {
          teamId: otherTeamId,
          flag: objectiveLetter,
          value1: ticketsAward,
        },
      );
    }

    CommanderManager.ClearAttackOrderForTeamId(teamId);
    ScoreManager.AddTickets(teamId, ticketsAward);

    CommanderSFXManager.PlayForTeam(
      teamId,
      CommanderTeamSFX.OrderCompleted,
      0.7,
    );

    return true;
  }

  private static GetOrderKey(teamId: number, type: CommanderOrderType): string {
    return `${teamId}:${type}`;
  }

  private static GetOrderLogMessage(type: CommanderOrderType): mod.Message {
    switch (type) {
      case CommanderOrderType.Attack:
        return mod.Message(mod.stringkeys.commanderActionLog.attackOrder);
      case CommanderOrderType.Defend:
        return mod.Message(mod.stringkeys.commanderActionLog.defendOrder);
    }
  }

  private static GetOrderText(type: CommanderOrderType): mod.Message {
    switch (type) {
      case CommanderOrderType.Attack:
        return mod.Message(
          mod.stringkeys.commanderActionWorldicons.attackOrder,
        );
      case CommanderOrderType.Defend:
        return mod.Message(
          mod.stringkeys.commanderActionWorldicons.defendOrder,
        );
    }
  }

  private static GetOrderIcon(type: CommanderOrderType): mod.WorldIconImages {
    switch (type) {
      case CommanderOrderType.Attack:
        return mod.WorldIconImages.DangerPing;
      case CommanderOrderType.Defend:
        return mod.WorldIconImages.Flag;
    }
  }

  private static GetOrderColor(type: CommanderOrderType): mod.Vector {
    switch (type) {
      case CommanderOrderType.Attack:
        return UITheme.colors.BF.RED_BRIGHT;
      case CommanderOrderType.Defend:
        return UITheme.colors.BF.BLUE_BRIGHT;
    }
  }
}
