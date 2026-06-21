import { V3 } from "../utils/vector-math";
import { Teams } from "../teams/teams";
import { Player } from "../player/player";
import { Logger } from "../utils/debugger";
import { PlayerStates } from "../player/player-helpers";
import { CameraZoomLevel, CommanderCameraManager } from "./camera";
import { CommanderTargetUI, CommanderViewUI } from "../ui/ui-commander";
import {
  CommanderActionRegistry,
  CommanderActionId,
  CommanderActionsEnabledWhenOnlineDisrupted,
  CommanderActionCharges,
  CommanderTargeting,
  CommanderTargetStatus,
} from "./action";
import { CommanderSFXManager, CommanderSFX } from "./sound";
import {
  CommanderControlRoom,
  CommanderControlRoomsManager,
} from "./control-room";
import { OutpostStates, CommanderOutpost } from "./outposts";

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

export class CommanderManager {
  private static readonly commanderPlayerByTeamId = new Map<
    number,
    CommanderPlayer
  >();

  private static readonly commanderStatusByTeamId = new Map<
    number,
    CommanderStatus
  >();

  private static readonly commanderAltitudeByTeamId = new Map<number, number>();

  private static readonly signalLostRunIdByTeamId = new Map<number, number>();

  public static Init(): void {
    CommanderManager.commanderPlayerByTeamId.clear();
    CommanderManager.commanderStatusByTeamId.clear();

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
        4,
      );
      return;
    }

    while (!PlayerStates.IsDeployed(commanderPlayer)) {
      await mod.Wait(1);
    }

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

    while (!PlayerStates.IsDeployed(commanderPlayer)) {
      await mod.Wait(1);
    }

    mod.Teleport(commanderPlayer, V3.ToVector(teamControlRoom.spawnPos), 0);
    ps.SetCommanderControlRoomPosition(teamControlRoom.spawnPos);

    WaterCheck(teamControlRoom);

    async function WaterCheck(
      teamControlRoom: CommanderControlRoom,
      ps = Player.Get(commanderPlayer),
    ): Promise<void> {
      await mod.Wait(1);

      if (PlayerStates.IsPlayerInWater(commanderPlayer)) {
        teamControlRoom.Unspawn();
        const newControlRoom = new CommanderControlRoom({
          teamId: teamControlRoom.teamId,
          basePos: teamControlRoom.spawnPos,
          skySpawn: true,
        });

        await mod.Wait(0.1);

        if (ps === null || !mod.IsPlayerValid(commanderPlayer)) {
          Logger.NewError(
            "CommanderManager.Set.WaterCheck",
            "Player state is null or player is invalid at water check",
            5,
          );
          return;
        }

        mod.Teleport(commanderPlayer, V3.ToVector(newControlRoom.spawnPos), 0);
        ps.SetCommanderControlRoomPosition(newControlRoom.spawnPos);
      }
    }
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

    mod.EnableUIInputMode(true, player);

    const cameraSession = CommanderCameraManager.GetSessionForPlayer(player);
    const initialCameraZoomLevel =
      cameraSession?.GetZoomLevel() ?? CameraZoomLevel.Normal;

    CommanderTargetUI.SetUIZoomMode(player, CameraZoomLevel.None);
    CommanderViewUI.ShowSignalNotice(player, true);

    Player.Get(player)?.StopCommanderAmbiantSFX();

    await mod.Wait(durationSeconds);

    if (CommanderManager.signalLostRunIdByTeamId.get(teamId) !== runId) {
      return;
    }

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

    if (commanderChanged) {
      CommanderManager.SetStatusForTeamId(
        null,
        teamId,
        CommanderStatus.OnlineDisrupted,
      );
      return;
    }

    CommanderManager.SetStatusForTeamId(
      updatedCommanderPlayer?.playerObject ?? null,
      teamId,
      CommanderStatus.OnlineDisrupted,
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

    CommanderSFXManager.PlayForPlayer(
      updatedCommanderPlayer.playerObject,
      CommanderSFX.CommanderInPosition,
      1,
      V3.ToVector(cameraSession?.GetCameraPosition() ?? V3.Zero()),
    );

    Player.Get(updatedCommanderPlayer.playerObject)?.StartCommanderAmbiantSFX();
  }
}
