import { V3, Vector } from "../utils/vector-math";
import { SFX } from "../sound/sfx-spawner";
import { Teams, TeamsManager } from "../teams/teams";
import { CapturePoint } from "../capturepoint/capturepoint";
import { CapturePointManager } from "../capturepoint/capturepoint-manager";
import {
  CommanderActionCooldownUI,
  CommanderActionMenuUI,
  CommanderInfoUI,
  CommanderViewUI,
} from "../ui/ui-commander";
import { Logger } from "../utils/debugger";
import { PlayerStates } from "./player-helpers";
import { CommanderManager } from "../commander/core";
import { COMMANDER_SPAWN_MODE } from "../main";

export interface PlayerCaptureState {
  isOnPoint: boolean;
  currentPointId: number | null;
}

interface CommanderPlayerState {
  isCommander: boolean;
  controlRoomPosition: V3 | null;
  commanderMenuLocked: boolean;
}

enum CaptureSFXType {
  Friendly,
  Enemy,
  None,
}

export class Player {
  private static readonly registry: Record<number, Player> = {};

  public readonly playerId: number;
  public playerObject: mod.Player;
  public captureState: PlayerCaptureState = {
    isOnPoint: false,
    currentPointId: null,
  };

  private commanderState: CommanderPlayerState | null = null;

  private captureSFXRunId = 0;
  private capturingFriendlySFX: mod.SFX | null = null;
  private capturingEnemySFX: mod.SFX | null = null;
  private activeCaptureSFXType: CaptureSFXType = CaptureSFXType.None;

  private capturingSFXVolume = 0.3;

  public constructor(playerObject: mod.Player, playerId: number) {
    this.playerId = playerId;
    this.playerObject = playerObject;
    this.commanderState = {
      isCommander: false,
      controlRoomPosition: null,
      commanderMenuLocked: false,
    };
  }

  public static GetId(player: mod.Player): number | null {
    if (!mod.IsPlayerValid(player)) return null;
    return mod.GetObjId(player);
  }

  public static Get(player: mod.Player): Player | null;
  public static Get(playerId: number): Player | null;
  public static Get(playerOrId: mod.Player | number): Player | null {
    const pid =
      typeof playerOrId === "number" ? playerOrId : Player.GetId(playerOrId);

    if (pid === null) {
      return null;
    }

    const existing = Player.registry[pid] ?? null;

    if (existing && typeof playerOrId !== "number") {
      existing.playerObject = playerOrId;
    }

    return existing;
  }

  public static GetOrCreate(player: mod.Player): Player | null {
    const pid = Player.GetId(player);
    if (pid === null) return null;

    const existing = Player.registry[pid] ?? null;
    if (existing) {
      existing.playerObject = player;
      return existing;
    }

    const created = new Player(player, pid);
    Player.registry[pid] = created;
    return created;
  }

  public static Remove(player: mod.Player): void {
    const pid = Player.GetId(player);
    if (pid === null) return;

    Player.RemoveById(pid);
  }

  public static RemoveById(playerId: number): void {
    const existing = Player.registry[playerId];

    if (existing) {
      existing.DestroySFX();
      CapturePointManager.DestroyCaptureAreaFlagForPlayerId(playerId);

      if (existing.commanderState?.isCommander) {
        existing.ClearCommanderStateAfterLeave();
      }
    }

    TeamsManager.ClearCommanderPlayerId(playerId);
    CommanderActionMenuUI.DestroyByPlayerId(playerId);
    CommanderViewUI.DestroyByPlayerId(playerId);
    CommanderActionCooldownUI.DestroyByPlayerId(playerId);
    CommanderInfoUI.UpdateForAllTeams();

    delete Player.registry[playerId];
  }

  // Death Handler

  public OnDeath(): void {
    this.ResetCaptureState();
    this.StopCapturingSFX();
    CapturePointManager.DestroyCaptureAreaFlagForPlayerId(this.playerId);
  }

  // Commander

  public SetIsCommander(isCommander: boolean): void {
    const playerIsAlreadyCommander = this.GetIsCommander();

    if (isCommander && playerIsAlreadyCommander) {
      PlayerStates.GivePortalGadget(this.playerObject);
      CommanderViewUI.ShowOrCreate(this.playerObject);
      CommanderActionCooldownUI.ShowOrCreate(this.playerObject);
      if (COMMANDER_SPAWN_MODE === "camera") {
        CommanderManager.Set(this.playerObject);
      }
      return;
    }

    const playerTeam = mod.GetTeam(this.playerObject);
    const teamHasCommander =
      TeamsManager.Get(playerTeam)?.commanderPlayerId !== null;

    if (teamHasCommander && isCommander) {
      Logger.NewError(
        "Player.SetIsCommander",
        `Cannot set player ${this.playerId} as commander because their team already has a commander.`,
        3,
      );
      return;
    }

    if (this.commanderState) {
      this.commanderState.isCommander = isCommander;
    }

    TeamsManager.SetCommanderPlayerId(
      mod.GetTeam(this.playerObject),
      isCommander ? this.playerId : null,
    );

    if (isCommander) {
      PlayerStates.GivePortalGadget(this.playerObject);
      CommanderViewUI.ShowOrCreate(this.playerObject);
      CommanderActionCooldownUI.ShowOrCreate(this.playerObject);
    } else {
      if (this.commanderState) {
        this.commanderState.controlRoomPosition = null;
      }
      PlayerStates.RemovePortalGadget(this.playerObject);
      CommanderActionMenuUI.DestroyByPlayerId(this.playerId);
      CommanderViewUI.DestroyByPlayerId(this.playerId);
      CommanderActionCooldownUI.DestroyByPlayerId(this.playerId);
      mod.UndeployPlayer(this.playerObject);
      mod.SetCameraTypeForPlayer(this.playerObject, mod.Cameras.FirstPerson);
    }

    CommanderInfoUI.UpdateForAllTeams();

    if (COMMANDER_SPAWN_MODE === "camera") {
      CommanderManager.Set(this.playerObject);
    }
    return;
  }

  public SetCommanderMenuLocked(locked: boolean): void {
    if (this.commanderState) {
      this.commanderState.commanderMenuLocked = locked;
    }
  }

  public GetIsCommanderMenuLocked(): boolean {
    return this.commanderState?.commanderMenuLocked ?? false;
  }

  public SetCommanderControlRoomPosition(pos: V3): void {
    if (this.commanderState) {
      this.commanderState.controlRoomPosition = pos;
    }
  }

  public GetCommanderControlRoomPosition(): V3 | null {
    return this.commanderState?.controlRoomPosition ?? null;
  }

  public GetIsCommander(): boolean {
    return this.commanderState?.isCommander ?? false;
  }

  private ClearCommanderStateAfterLeave(): void {
    if (this.commanderState) {
      this.commanderState.isCommander = false;
      this.commanderState.controlRoomPosition = null;
      this.commanderState.commanderMenuLocked = false;
    }

    TeamsManager.ClearCommanderPlayerId(this.playerId);

    CommanderActionMenuUI.DestroyByPlayerId(this.playerId);
    CommanderViewUI.DestroyByPlayerId(this.playerId);
    CommanderActionCooldownUI.DestroyByPlayerId(this.playerId);
    CommanderInfoUI.UpdateForAllTeams();
  }

  // Capture Point

  private SetCaptureState(
    isOnPoint: boolean,
    pointId: number,
  ): PlayerCaptureState | null {
    const captureState = this.captureState ?? null;
    if (captureState) {
      captureState.isOnPoint = isOnPoint;
      captureState.currentPointId = pointId;
    }
    return captureState;
  }

  private ResetCaptureState(): void {
    const captureState = this.captureState ?? null;
    if (captureState) {
      captureState.isOnPoint = false;
      captureState.currentPointId = null;
    }
  }

  public GetCaptureState(): PlayerCaptureState | null {
    return this.captureState ?? null;
  }

  public OnCapturePointEntered(activePoint: CapturePoint): void {
    const pointObjId = mod.GetObjId(activePoint.point);

    this.SetCaptureState(true, pointObjId);
    this.UpdateCaptureSFX(activePoint);
  }

  public OnCapturePointExited(activePoint: CapturePoint): void {
    void activePoint;

    this.ResetCaptureState();
    this.StopCapturingSFX();
  }

  // Capture Point SFX

  private GetDesiredCaptureSFXType(activePoint: CapturePoint): CaptureSFXType {
    const playerTeamId = Teams.GetId(mod.GetTeam(this.playerObject));
    if (!Teams.IsPlayableTeamId(playerTeamId)) return CaptureSFXType.None;

    const ownerId = activePoint.GetOwnerId();

    if (ownerId === Teams.NeutralId) {
      return CaptureSFXType.Friendly;
    }

    if (ownerId !== playerTeamId) {
      return CaptureSFXType.Enemy;
    }

    return CaptureSFXType.None;
  }

  private UpdateCaptureSFX(activePoint: CapturePoint): void {
    const desiredType = this.GetDesiredCaptureSFXType(activePoint);

    if (desiredType === this.activeCaptureSFXType) return;

    if (desiredType === CaptureSFXType.None) {
      this.StopCapturingSFX();
      return;
    }

    void this.PlayCapturingSFX(activePoint, desiredType);
  }

  private async PlayCapturingSFX(
    activePoint: CapturePoint,
    type: CaptureSFXType,
  ): Promise<void> {
    if (this.activeCaptureSFXType === type) return;

    this.StopCapturingSFX();

    this.captureSFXRunId += 1;
    const runId = this.captureSFXRunId;

    const sfx =
      type === CaptureSFXType.Friendly
        ? this.GetOrSpawnCapturingFriendlySFX()
        : this.GetOrSpawnCapturingEnemySFX();

    SFX.Play(sfx, Vector.Zero(), {
      isContinuous: true,
      volume: this.capturingSFXVolume,
      receiverPlayer: this.playerObject,
    });

    this.activeCaptureSFXType = type;

    const activePointObjId = mod.GetObjId(activePoint.point);

    while (
      runId === this.captureSFXRunId &&
      this.captureState.isOnPoint &&
      this.captureState.currentPointId === activePointObjId
    ) {
      await mod.Wait(1);

      if (
        runId !== this.captureSFXRunId ||
        !this.captureState.isOnPoint ||
        this.captureState.currentPointId !== activePointObjId
      ) {
        return;
      }

      const desiredType = this.GetDesiredCaptureSFXType(activePoint);

      if (desiredType !== this.activeCaptureSFXType) {
        this.UpdateCaptureSFX(activePoint);
        return;
      }
    }
  }

  private GetOrSpawnCapturingFriendlySFX(): mod.SFX {
    if (this.capturingFriendlySFX !== null) {
      return this.capturingFriendlySFX;
    }

    this.capturingFriendlySFX = SFX.Spawn(
      mod.RuntimeSpawn_Common
        .SFX_UI_Gamemode_Shared_CaptureObjectives_CapturingTick_IsFriendly_SimpleLoop2D,
      Vector.Zero(),
    );

    return this.capturingFriendlySFX;
  }

  private GetOrSpawnCapturingEnemySFX(): mod.SFX {
    if (this.capturingEnemySFX !== null) {
      return this.capturingEnemySFX;
    }

    this.capturingEnemySFX = SFX.Spawn(
      mod.RuntimeSpawn_Common
        .SFX_UI_Gamemode_Shared_CaptureObjectives_CapturingTick_IsEnemy_SimpleLoop2D,
      Vector.Zero(),
    );

    return this.capturingEnemySFX;
  }

  public StopCapturingSFX(): void {
    this.captureSFXRunId += 1;

    if (this.capturingFriendlySFX !== null) {
      SFX.Stop(this.capturingFriendlySFX);
    }

    if (this.capturingEnemySFX !== null) {
      SFX.Stop(this.capturingEnemySFX);
    }

    this.activeCaptureSFXType = CaptureSFXType.None;
  }

  // SFX

  public DestroySFX(): void {
    if (this.capturingFriendlySFX !== null) {
      SFX.Stop(this.capturingFriendlySFX);
      SFX.Unspawn(this.capturingFriendlySFX);
      this.capturingFriendlySFX = null;
    }

    if (this.capturingEnemySFX !== null) {
      SFX.Stop(this.capturingEnemySFX);
      SFX.Unspawn(this.capturingEnemySFX);
      this.capturingEnemySFX = null;
    }

    this.activeCaptureSFXType = CaptureSFXType.None;
  }
}
