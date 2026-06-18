import { V3 } from "../utils/vector-math";
import { Teams } from "../teams/teams";
import { Player } from "../player/player";
import { Logger } from "../utils/debugger";
import { PlayerStates } from "../player/player-helpers";
import { CameraZoomLevel, CommanderCameraManager } from "./cameras";
import { CommanderTargetUI, CommanderViewUI } from "../ui/ui-commander";
import { CommanderTargeting, CommanderTargetStatus } from "./action";
import { CommanderSFXManager, CommanderSFX } from "./sound";
import {
  CommanderControlRoom,
  CommanderControlRoomsManager,
} from "./control-room";

export enum CommanderStatus {
  Initializing = "Initializing...",
  Online = "Online",
  Offline = "Offline",
}

export enum CommanderSignalStatus {
  Normal = "Normal",
  Disrupted = "Disrupted",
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

  private static readonly commanderSignalStatusByTeamId = new Map<
    number,
    CommanderSignalStatus
  >();

  private static readonly commanderAltitudeByTeamId = new Map<number, number>();

  private static readonly signalDisruptionRunIdByTeamId = new Map<
    number,
    number
  >();

  public static Init(): void {
    CommanderManager.commanderPlayerByTeamId.clear();
    CommanderManager.commanderStatusByTeamId.clear();
    CommanderManager.commanderSignalStatusByTeamId.clear();

    CommanderManager.commanderStatusByTeamId.set(
      Teams.Team1Id,
      CommanderStatus.Offline,
    );
    CommanderManager.commanderSignalStatusByTeamId.set(
      Teams.Team1Id,
      CommanderSignalStatus.Normal,
    );

    CommanderManager.commanderStatusByTeamId.set(
      Teams.Team2Id,
      CommanderStatus.Offline,
    );
    CommanderManager.commanderSignalStatusByTeamId.set(
      Teams.Team2Id,
      CommanderSignalStatus.Normal,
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

  public static GetStatusForTeamId(teamId: number): CommanderStatus {
    return (
      CommanderManager.commanderStatusByTeamId.get(teamId) ??
      CommanderStatus.Offline
    );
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

  public static async Set(commanderPlayer: mod.Player): Promise<void> {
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
        "CommanderManager.Init",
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

    CommanderCameraManager.StartForPlayer(commanderPlayer);
  }

  // Commander Status

  public static SetStatusForTeamId(
    commanderPlayer: mod.Player,
    teamId: number,
    status: CommanderStatus,
  ): void {
    CommanderManager.commanderStatusByTeamId.set(teamId, status);

    const ps = Player.Get(commanderPlayer);
    const ui = CommanderTargetUI.Get(commanderPlayer);

    if (!ui || !ps) {
      return;
    }

    CommanderManager.RefreshCommanderUIForTeamId(teamId);
    ps.SetCommanderMenuDisabled(status !== CommanderStatus.Online);

    if (status === CommanderStatus.Offline) {
      const targetState = CommanderTargeting.GetOrCreateTargetState(teamId);
      CommanderTargeting.SetTargetStatus(
        targetState,
        { commander: commanderPlayer, teamId },
        CommanderTargetStatus.Initializing,
      );
    } else if (status === CommanderStatus.Online) {
      const targetState = CommanderTargeting.GetOrCreateTargetState(teamId);
      CommanderTargeting.SetTargetStatus(
        targetState,
        { commander: commanderPlayer, teamId },
        CommanderTargetStatus.Ready,
      );
    }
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

  public static GetSignalStatusForTeam(teamId: number): CommanderSignalStatus {
    return (
      CommanderManager.commanderSignalStatusByTeamId.get(teamId) ??
      CommanderSignalStatus.Normal
    );
  }

  public static SetSignalStatusForTeam(
    teamId: number,
    status: CommanderSignalStatus,
  ): void {
    CommanderManager.commanderSignalStatusByTeamId.set(teamId, status);
    CommanderManager.RefreshCommanderUIForTeamId(teamId);
  }

  public static BeginSignalDisruptionForTeam(
    teamId: number,
    durationSeconds: number,
  ): void {
    const runId =
      (CommanderManager.signalDisruptionRunIdByTeamId.get(teamId) ?? 0) + 1;

    CommanderManager.signalDisruptionRunIdByTeamId.set(teamId, runId);

    CommanderManager.SetSignalStatusForTeam(
      teamId,
      CommanderSignalStatus.Disrupted,
    );

    void CommanderManager.RunSignalDisruption(teamId, durationSeconds, runId);
  }

  private static async RunSignalDisruption(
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

      if (
        CommanderManager.signalDisruptionRunIdByTeamId.get(teamId) === runId
      ) {
        CommanderManager.SetSignalStatusForTeam(
          teamId,
          CommanderSignalStatus.Normal,
        );
      }

      return;
    }

    const player = commanderPlayer.playerObject;

    mod.EnableUIInputMode(true, player);

    const cameraSession = CommanderCameraManager.GetSessionForPlayer(player);
    const initialCameraZoomLevel =
      cameraSession?.GetZoomLevel() ?? CameraZoomLevel.Normal;

    CommanderTargetUI.SetUIZoomMode(player, CameraZoomLevel.None);
    CommanderViewUI.ShowSignalLost(player);

    Player.Get(player)?.StopCommanderAmbiantSFX();

    await mod.Wait(durationSeconds);

    if (
      CommanderManager.signalDisruptionRunIdByTeamId.get(teamId) !== runId ||
      CommanderManager.GetCommanderPlayerIdForTeamId(teamId) !==
        commanderPlayerId
    ) {
      return;
    }

    CommanderManager.SetSignalStatusForTeam(
      teamId,
      CommanderSignalStatus.Normal,
    );

    const updatedCommanderPlayer =
      CommanderManager.GetCommanderPlayerForTeamId(teamId);

    if (!updatedCommanderPlayer) return;

    CommanderTargetUI.SetUIZoomMode(
      updatedCommanderPlayer.playerObject,
      initialCameraZoomLevel,
    );

    CommanderViewUI.HideSignalLost(updatedCommanderPlayer.playerObject);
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
