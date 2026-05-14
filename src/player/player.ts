import { V3, Vector } from "../utils/vector-math";
import { SFX } from "../sound/sfx-spawner";
import { Teams } from "../teams/teams";
import {
  CapturePoint,
  CapturePointStatus,
} from "../capturepoints/capturepoint";
import { CapturePointManager } from "../capturepoints/capturepoint-manager";

export interface PlayerCaptureState {
  isOnPoint: boolean;
  currentPointId: number | null;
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

  private captureSFXRunId = 0;
  private capturingFriendlySFX: mod.SFX | null = null;
  private capturingEnemySFX: mod.SFX | null = null;
  private activeCaptureSFXType: CaptureSFXType = CaptureSFXType.None;

  private capturingSFXVolume = 0.2;

  public constructor(playerObject: mod.Player, playerId: number) {
    this.playerId = playerId;
    this.playerObject = playerObject;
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
    if (!existing) return;

    existing.DestroySFX();

    delete Player.registry[playerId];
  }

  // Death Handler

  public OnDeath(): void {
    this.ResetCaptureState();
    this.StopCapturingSFX();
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

  public async OnCapturePointEntered(pointId: number): Promise<void> {
    const captureState = this.SetCaptureState(true, pointId);
    if (!captureState) return;

    const pointSnapshot =
      CapturePointManager.GetPointById(pointId)?.GetCurrentSnapshot();

    if (!pointSnapshot) return;

    const playerTeamId = Teams.GetId(mod.GetTeam(this.playerObject));

    const isNeutralPoint = pointSnapshot.ownerId === Teams.NeutralId;
    const isEnemyPoint =
      pointSnapshot.ownerId !== Teams.NeutralId &&
      pointSnapshot.ownerId !== playerTeamId;

    if (isNeutralPoint) {
      void this.PlayCapturingSFX(CaptureSFXType.Friendly);
      return;
    }

    if (isEnemyPoint) {
      void this.PlayCapturingSFX(CaptureSFXType.Enemy);
      return;
    }

    this.StopCapturingSFX();
  }

  public OnCapturePointExited(): void {
    this.ResetCaptureState();
    this.StopCapturingSFX();
  }

  // Capture Point SFX

  private GetCapturingFriendlySFX(): mod.SFX {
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

  private GetCapturingEnemySFX(): mod.SFX {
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

  private async PlayCapturingSFX(type: CaptureSFXType): Promise<void> {
    if (this.activeCaptureSFXType === type) return;

    this.captureSFXRunId += 1;
    const currentRunId = this.captureSFXRunId;

    this.StopCapturingSFX();

    const sfx =
      type === CaptureSFXType.Friendly
        ? this.GetCapturingFriendlySFX()
        : this.GetCapturingEnemySFX();

    SFX.Play(sfx, Vector.Zero(), {
      isContinuous: true,
      volume: this.capturingSFXVolume,
      receiverPlayer: this.playerObject,
    });

    this.activeCaptureSFXType = type;

    while (
      currentRunId === this.captureSFXRunId &&
      this.GetCaptureState()?.isOnPoint &&
      CapturePointManager.GetActivePoint()?.GetCurrentSnapshot()?.status !==
        CapturePointStatus.Capturing
    ) {
      await mod.Wait(0.5);
    }

    while (
      currentRunId === this.captureSFXRunId &&
      this.GetCaptureState()?.isOnPoint &&
      CapturePointManager.GetActivePoint()?.GetCurrentSnapshot()?.status ===
        CapturePointStatus.Capturing
    ) {
      await mod.Wait(1);
    }

    if (currentRunId === this.captureSFXRunId) this.StopCapturingSFX();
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
