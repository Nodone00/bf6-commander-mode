import { Num, V3, Vector } from "../utils/vector-math";
import { Player } from "../player/player";
import { PlayerStateChecks } from "../player/player-helpers";
import { Logger } from "../utils/debugger";
import { Teams } from "../teams/teams";
import { MapConfig } from "../config/map-config";
import { CommanderManager, CommanderStatus } from "./commander-manager";
import { CommanderPlayerSFX, CommanderSFXManager } from "./sound";
import { CommanderTargetUI } from "../ui/ui-commander";
import { GamemodeConfig } from "../config/gamemode-config";
import { DebugConfig } from "../config/debug-config";

export class CommanderCameraManager {
  private static readonly rigs: CommanderCameraRig[] = [];
  private static readonly sessionsByPlayerId = new Map<
    number,
    CommanderCameraSession
  >();

  public static Init(cameraObjectIds: number[]): void {
    CommanderCameraManager.rigs.length = 0;
    CommanderCameraManager.sessionsByPlayerId.clear();

    for (let i = 0; i < cameraObjectIds.length; i++) {
      const cameraObjectId = cameraObjectIds[i];
      const cameraObject = mod.GetFixedCamera(cameraObjectId);
      if (!mod.IsValid(cameraObject)) {
        Logger.NewError(
          "CommanderCameraManager.Init",
          `Failed to get fixed camera for Godot object ID ${cameraObjectId}. Ensure one FixedCamera per team is placed in Godot and their Ids are correctly set in MapConfig.TEAM_FIXED_CAMERAS.`,
          2.2,
        );
        continue;
      }

      if (
        CommanderCameraManager.rigs.some((rig) => rig.id === cameraObjectId)
      ) {
        Logger.NewError(
          "CommanderCameraManager.Init",
          `Duplicate fixed camera Godot object ID ${cameraObjectId} found in MapConfig.TEAM_FIXED_CAMERAS. Ensure each team has a unique FixedCamera.`,
          2.21,
        );
        continue;
      }

      CommanderCameraManager.rigs.push(
        new CommanderCameraRig(mod.GetObjId(cameraObject), cameraObject),
      );
    }
  }

  public static async StartForPlayer(player: mod.Player): Promise<void> {
    const playerId = Player.GetId(player);
    if (playerId === null) return;

    const existingSession =
      CommanderCameraManager.sessionsByPlayerId.get(playerId);

    if (existingSession !== undefined && existingSession.IsRunning()) {
      return;
    }

    const teamId = Teams.GetId(mod.GetTeam(player));
    const rig = CommanderCameraManager.GetRigForTeam(teamId);
    if (rig === null) return;

    const session = new CommanderCameraSession(player, playerId, rig, () => {
      CommanderCameraManager.sessionsByPlayerId.delete(playerId);
      rig.Release();
    });

    CommanderCameraManager.sessionsByPlayerId.set(playerId, session);

    await session.Start();
  }

  public static StopForPlayer(player: mod.Player): void {
    const playerId = Player.GetId(player);
    if (playerId === null) return;

    const session = CommanderCameraManager.sessionsByPlayerId.get(playerId);

    if (session === undefined) return;

    session.Stop();
  }

  public static StopForPlayerId(playerId: number): void {
    const session = CommanderCameraManager.sessionsByPlayerId.get(playerId);
    if (session === undefined) return;

    session.Stop();
  }

  public static StopAll(): void {
    for (const session of CommanderCameraManager.sessionsByPlayerId.values()) {
      session.Stop();
    }

    CommanderCameraManager.sessionsByPlayerId.clear();

    for (const rig of CommanderCameraManager.rigs) {
      rig.Release();
    }
  }

  private static GetRigForTeam(teamId: number): CommanderCameraRig | null {
    const fixedCameraConfig =
      MapConfig.TEAM_FIXED_CAMERAS[
        teamId as keyof typeof MapConfig.TEAM_FIXED_CAMERAS
      ];

    if (!fixedCameraConfig) {
      return null;
    }

    for (const rig of CommanderCameraManager.rigs) {
      if (rig.id !== fixedCameraConfig.godotObjId) {
        continue;
      }

      if (rig.IsInUse()) {
        return null;
      }

      rig.Acquire();
      return rig;
    }

    return null;
  }

  public static GetSessionForPlayer(
    player: mod.Player,
  ): CommanderCameraSession | null {
    const playerId = Player.GetId(player);
    if (playerId === null) return null;

    const session = CommanderCameraManager.sessionsByPlayerId.get(playerId);
    if (session === undefined || !session.IsRunning()) return null;

    return session;
  }

  public static GetCameraPositionForPlayer(player: mod.Player): V3 | null {
    const session = CommanderCameraManager.GetSessionForPlayer(player);
    if (session === null) return null;

    return session.GetCameraPosition();
  }

  public static GetForwardPositionFromCameraForPlayer(
    player: mod.Player,
    distance: number,
  ): V3 | null {
    const session = CommanderCameraManager.GetSessionForPlayer(player);
    if (session === null) return null;

    const cameraPosition = session.GetCameraPosition();
    const forward = V3.ForwardFromYaw(session.GetCameraYaw());

    return V3.Add(cameraPosition, V3.Scale(forward, distance));
  }

  public static SetCameraTransform(
    cam: mod.FixedCamera,
    pos: V3,
    pitch: number,
    yaw: number,
  ): void {
    mod.SetObjectTransform(
      cam,
      mod.CreateTransform(
        mod.CreateVector(pos.x, pos.y, pos.z),
        mod.CreateVector(pitch, yaw, 0),
      ),
    );
  }

  public static GetCameraLookRayForPlayer(
    player: mod.Player,
    distance: number,
  ): { start: V3; end: V3 } | null {
    const session = CommanderCameraManager.GetSessionForPlayer(player);
    if (session === null) return null;

    const cameraPosition = session.GetCameraPosition();
    const cameraForward = session.GetCameraForward();

    return {
      start: cameraPosition,
      end: V3.Add(cameraPosition, V3.Scale(cameraForward, distance)),
    };
  }
}

export class CommanderCameraRig {
  private inUse = false;

  public constructor(
    public readonly id: number,
    public readonly cameraObject: mod.FixedCamera,
  ) {}

  public IsInUse(): boolean {
    return this.inUse;
  }

  public Acquire(): void {
    this.inUse = true;
  }

  public Release(): void {
    this.inUse = false;
  }
}

export enum CameraZoomLevel {
  None,
  Initializing,
  Close,
  Normal,
  Far,
}

export class CommanderCameraSession {
  private running = false;
  private loopVersion = 0;

  private cameraInitialized = false;

  private static deltaTime =
    GamemodeConfig.VALUES.commanderCamera.updateRateSeconds;
  private baseSpeed =
    GamemodeConfig.VALUES.commanderCamera.moveSpeedByZoomLevel.none;

  private currentPosition: V3 = V3.Zero();
  private currentYaw = 0;
  private currentPitch = 0;

  private lastRenderedPosition: V3 | null = null;
  //private lastRenderedPitch = 0;
  private lastRenderedYaw = 0;

  private static readonly viewRotationEnabled =
    GamemodeConfig.VALUES.commanderCamera.viewRotation.enabled;

  private static readonly viewRotationDurationSeconds =
    GamemodeConfig.VALUES.commanderCamera.viewRotation.durationSeconds;

  private viewRotationActive = false;
  private viewRotationElapsedSeconds = 0;

  private viewRotationStartYaw = 0;
  private viewRotationTargetYaw = 0;

  public static readonly lockedPitch = Num.DegToRad(
    GamemodeConfig.VALUES.commanderCamera.lockedPitchDegrees,
  );

  private static readonly zoomHeightsByLevel: Record<CameraZoomLevel, number> =
    {
      [CameraZoomLevel.None]:
        GamemodeConfig.VALUES.commanderCamera.zoomHeights.none,
      [CameraZoomLevel.Initializing]:
        GamemodeConfig.VALUES.commanderCamera.zoomHeights.initializing,
      [CameraZoomLevel.Close]:
        GamemodeConfig.VALUES.commanderCamera.zoomHeights.close,
      [CameraZoomLevel.Normal]:
        GamemodeConfig.VALUES.commanderCamera.zoomHeights.normal,
      [CameraZoomLevel.Far]:
        GamemodeConfig.VALUES.commanderCamera.zoomHeights.far,
    };

  private static readonly zoomSpeedsByLevel: Record<CameraZoomLevel, number> = {
    [CameraZoomLevel.None]:
      GamemodeConfig.VALUES.commanderCamera.moveSpeedByZoomLevel.none,
    [CameraZoomLevel.Initializing]:
      GamemodeConfig.VALUES.commanderCamera.moveSpeedByZoomLevel.initializing,
    [CameraZoomLevel.Close]:
      GamemodeConfig.VALUES.commanderCamera.moveSpeedByZoomLevel.close,
    [CameraZoomLevel.Normal]:
      GamemodeConfig.VALUES.commanderCamera.moveSpeedByZoomLevel.normal,
    [CameraZoomLevel.Far]:
      GamemodeConfig.VALUES.commanderCamera.moveSpeedByZoomLevel.far,
  };

  private static readonly zoomTransitionDurationSeconds =
    GamemodeConfig.VALUES.commanderCamera.zoomTransitionDurationSeconds;

  private zoomStartHeight = 0;
  private zoomTargetHeight = 0;
  private zoomElapsedSeconds = 0;
  private zoomTransitionActive = false;

  private zoomLookTarget: V3 = V3.Zero();
  private viewRotationLookTarget: V3 = V3.Zero();

  private zoomLevel: CameraZoomLevel = CameraZoomLevel.Initializing;

  public constructor(
    private readonly player: mod.Player,
    private readonly playerId: number,
    private readonly rig: CommanderCameraRig,
    private readonly onStopped: () => void,
  ) {}

  public IsRunning(): boolean {
    return this.running;
  }

  public IsInitialized(): boolean {
    return this.cameraInitialized;
  }

  public async Start(): Promise<void> {
    if (this.running) return;

    this.running = true;
    this.cameraInitialized = false;
    this.loopVersion++;

    const version = this.loopVersion;

    await this.RunLoop_FixedDown(version);
  }

  public GetZoomLevel(): CameraZoomLevel {
    return this.zoomLevel;
  }

  public SetZoomLevel(zoomLevel: CameraZoomLevel): void {
    if (this.cameraInitialized === false) return;
    if (this.zoomLevel === zoomLevel) return;

    const ps = Player.Get(this.player);
    if (!ps) return;

    this.zoomLookTarget = this.GetLookTargetOnBasePlane();

    this.zoomLevel = zoomLevel;
    this.zoomTransitionActive = true;
    this.zoomElapsedSeconds = 0;
    this.zoomStartHeight = this.currentPosition.y;

    this.baseSpeed = CommanderCameraSession.zoomSpeedsByLevel[zoomLevel];

    CommanderTargetUI.Get(this.player)?.setUIZoomMode(zoomLevel);

    CommanderSFXManager.PlayForPlayer(
      this.player,
      CommanderPlayerSFX.CameraZoomSet,
    );
  }

  private GetTargetHeight(baseY: number): number {
    return baseY + CommanderCameraSession.zoomHeightsByLevel[this.zoomLevel];
  }

  private static EaseZoom(t: number): number {
    const clamped = Num.Clamp(t, 0, 1);

    return clamped * clamped * (3 - 2 * clamped);
  }

  public Stop(): void {
    this.running = false;
    this.cameraInitialized = false;
    this.loopVersion++;
  }

  private CanContinue(version: number): boolean {
    return (
      this.running &&
      this.loopVersion === version &&
      mod.IsPlayerValid(this.player) &&
      Player.Get(this.player) !== null
    );
  }

  public GetCameraPosition(): V3 {
    return this.currentPosition;
  }

  public GetCameraYaw(): number {
    return this.currentYaw;
  }

  public GetCameraPitch(): number {
    return this.currentPitch;
  }

  public GetCameraForward(): V3 {
    const horizontalForward = V3.ForwardFromYaw(this.currentYaw);

    const horizontalScale = Math.cos(this.currentPitch);
    const verticalScale = -Math.sin(this.currentPitch);

    return V3.Normalize(
      V3.Create(
        horizontalForward.x * horizontalScale,
        verticalScale,
        horizontalForward.z * horizontalScale,
      ),
    );
  }

  private static RotateXZAround(point: V3, center: V3, angleRad: number): V3 {
    const dx = point.x - center.x;
    const dz = point.z - center.z;

    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);

    return V3.Create(
      center.x + dx * cos + dz * sin,
      point.y,
      center.z - dx * sin + dz * cos,
    );
  }

  private GetBaseY(): number {
    const teamId = Teams.GetId(mod.GetTeam(this.player));

    if (teamId === Teams.Team2Id) {
      return MapConfig.TEAM_HEADQUARTERS[Teams.Team2Id].position.y;
    }

    return MapConfig.TEAM_HEADQUARTERS[Teams.Team1Id].position.y;
  }

  private GetLookTargetOnBasePlane(): V3 {
    const baseY = this.GetBaseY();

    const heightAboveBase = this.currentPosition.y - baseY;
    const horizontalDistance =
      heightAboveBase / Math.tan(CommanderCameraSession.lockedPitch);

    const forward = V3.ForwardFromYaw(this.currentYaw);

    return V3.Create(
      this.currentPosition.x + forward.x * horizontalDistance,
      baseY,
      this.currentPosition.z + forward.z * horizontalDistance,
    );
  }

  public static IsViewRotationEnabled(): boolean {
    return CommanderCameraSession.viewRotationEnabled;
  }

  public RotateViewQuarterTurn(): void {
    if (!CommanderCameraSession.viewRotationEnabled) return;
    if (this.cameraInitialized === false) return;
    if (this.zoomLevel === CameraZoomLevel.Initializing) return;

    const lookTarget = this.GetLookTargetOnBasePlane();

    this.viewRotationLookTarget = lookTarget;

    const targetPos = CommanderCameraSession.RotateXZAround(
      this.currentPosition,
      lookTarget,
      Num.DegToRad(90),
    );

    const targetYaw = V3.YawTowards(targetPos, lookTarget);

    this.viewRotationActive = true;
    this.viewRotationElapsedSeconds = 0;

    this.viewRotationStartYaw = this.currentYaw;
    this.viewRotationTargetYaw = targetYaw;
  }

  private static GetCameraPositionLookingAt(
    lookTarget: V3,
    cameraY: number,
    yaw: number,
    pitch: number,
  ): V3 {
    const forward = V3.ForwardFromYaw(yaw);

    const heightAboveTarget = Math.max(cameraY - lookTarget.y, 0.001);
    const horizontalDistance = heightAboveTarget / Math.tan(pitch);

    return V3.Create(
      lookTarget.x - forward.x * horizontalDistance,
      cameraY,
      lookTarget.z - forward.z * horizontalDistance,
    );
  }

  private static EaseRotation(t: number): number {
    const clamped = Num.Clamp(t, 0, 1);

    return clamped * clamped * clamped * (clamped * (clamped * 6 - 15) + 10);
  }

  private async RunLoop_FixedDown(version: number): Promise<void> {
    try {
      const teamId = Teams.GetId(mod.GetTeam(this.player));

      const baseOutpost = MapConfig.TEAM_COMMANDER_OUTPOSTS[Teams.Team1Id];
      const baseY = Vector.ToV3(baseOutpost.interactPointPosition).y;

      const teamOutpost =
        teamId === Teams.Team2Id
          ? MapConfig.TEAM_COMMANDER_OUTPOSTS[Teams.Team2Id]
          : MapConfig.TEAM_COMMANDER_OUTPOSTS[Teams.Team1Id];

      const outpostLookTarget = Vector.ToV3(teamOutpost.interactPointPosition);

      this.zoomLookTarget = outpostLookTarget;

      const lockedPitch = CommanderCameraSession.lockedPitch;
      const lockedYaw = 0;

      const startHeightOffset = 800;

      let currentHeight = this.GetTargetHeight(baseY);

      this.zoomTargetHeight = currentHeight;
      this.zoomStartHeight = currentHeight;
      this.zoomElapsedSeconds = 0;
      this.zoomTransitionActive = false;

      const PlayerStateChecksnapshot = PlayerStateChecks.GetStateSnapshot(
        this.player,
        {
          position: true,
        },
        {
          requireDeployed: true,
        },
      );

      if (!PlayerStateChecksnapshot || !PlayerStateChecksnapshot.V3Position) {
        Logger.NewEvent(
          "CommanderCameraSession.RunLoop_FixedDown",
          `Failed to get initial player state snapshot for player ${Player.GetId(this.player)}`,
        );
        return;
      }

      const camInitialStartPos =
        CommanderCameraSession.GetCameraPositionLookingAt(
          outpostLookTarget,
          currentHeight + startHeightOffset,
          lockedYaw,
          lockedPitch,
        );

      const camFinalStartPos =
        CommanderCameraSession.GetCameraPositionLookingAt(
          outpostLookTarget,
          currentHeight,
          lockedYaw,
          lockedPitch,
        );

      this.currentPosition = camInitialStartPos;
      this.currentYaw = lockedYaw;
      this.currentPitch = lockedPitch;

      CommanderCameraManager.SetCameraTransform(
        this.rig.cameraObject,
        camInitialStartPos,
        lockedPitch,
        lockedYaw,
      );

      await mod.Wait(0.1);

      if (!this.CanContinue(version)) {
        return;
      }

      if (DebugConfig.DEFAULTS.commanderSpawnMode === "camera") {
        mod.SetCameraTypeForPlayer(this.player, mod.Cameras.Fixed, this.rig.id);
      }

      const initializeDurationSeconds =
        GamemodeConfig.VALUES.commanderCamera.initializationDurationSeconds;
      let initializeElapsedSeconds = 0;
      let cameraInitialized = false;

      CommanderSFXManager.PlayForPlayer(
        this.player,
        CommanderPlayerSFX.CommanderLoadIntoPosition,
        0.7,
      );

      CommanderTargetUI.Get(this.player)?.setUIZoomMode(
        CameraZoomLevel.Initializing,
      );

      while (!cameraInitialized && this.CanContinue(version)) {
        await mod.Wait(CommanderCameraSession.deltaTime);

        if (!this.CanContinue(version)) {
          return;
        }

        initializeElapsedSeconds += CommanderCameraSession.deltaTime;

        const progress = Num.Clamp(
          initializeElapsedSeconds / initializeDurationSeconds,
          0,
          1,
        );

        const easedProgress = CommanderCameraSession.EaseZoom(progress);

        const nextCamPos = V3.Create(
          Num.Lerp(camInitialStartPos.x, camFinalStartPos.x, easedProgress),
          Num.Lerp(camInitialStartPos.y, camFinalStartPos.y, easedProgress),
          Num.Lerp(camInitialStartPos.z, camFinalStartPos.z, easedProgress),
        );

        this.currentPosition = nextCamPos;
        this.currentYaw = lockedYaw;
        this.currentPitch = lockedPitch;

        CommanderCameraManager.SetCameraTransform(
          this.rig.cameraObject,
          nextCamPos,
          lockedPitch,
          lockedYaw,
        );

        if (progress >= 1) {
          cameraInitialized = true;
        }
      }

      if (!cameraInitialized || !this.CanContinue(version)) {
        return;
      }

      this.cameraInitialized = true;
      this.zoomLevel = CameraZoomLevel.Normal;
      this.baseSpeed =
        CommanderCameraSession.zoomSpeedsByLevel[CameraZoomLevel.Normal];

      currentHeight = this.GetTargetHeight(baseY);
      this.zoomTargetHeight = currentHeight;
      this.zoomStartHeight = currentHeight;
      this.zoomElapsedSeconds = 0;
      this.zoomTransitionActive = false;

      CommanderManager.SetStatusForTeamId(
        this.player,
        Teams.GetId(mod.GetTeam(this.player)),
        CommanderStatus.Online,
      );

      CommanderTargetUI.Get(this.player)?.setUIZoomMode(CameraZoomLevel.Normal);

      const cameraPosition = this.GetCameraPosition() ?? V3.Zero();

      CommanderSFXManager.PlayForPlayer(
        this.player,
        CommanderPlayerSFX.CommanderInPosition,
        1,
        V3.ToVector(cameraPosition),
      );

      CommanderSFXManager.PlayForPlayer(
        this.player,
        CommanderPlayerSFX.CameraEnabled,
        1,
        V3.ToVector(cameraPosition),
      );

      let smoothedForward = 0;
      let smoothedRight = 0;

      this.lastRenderedPosition = null;
      //this.lastRenderedPitch = this.lockedPitch;
      this.lastRenderedYaw = this.currentYaw;

      const teleportIntervalIterations =
        GamemodeConfig.VALUES.commanderCamera.playerTeleportIntervalIterations;
      let iterationsUntilTeleport = teleportIntervalIterations;

      while (this.CanContinue(version)) {
        await mod.Wait(CommanderCameraSession.deltaTime);

        if (!this.CanContinue(version)) {
          break;
        }

        const ps = Player.Get(this.player);
        if (!ps) {
          break;
        }

        const snapshot = PlayerStateChecks.GetStateSnapshot(
          this.player,
          {
            linearVelocity: true,
            //isSprinting: true,
          },
          {
            requireDeployed: true,
          },
        );

        if (snapshot === null) {
          break;
        }

        iterationsUntilTeleport--;
        if (iterationsUntilTeleport <= 0) {
          iterationsUntilTeleport = teleportIntervalIterations;

          const commanderRoomPos = ps.GetCommanderControlRoomPosition();

          if (commanderRoomPos) {
            mod.Teleport(this.player, V3.ToVector(commanderRoomPos), 0);
          }
        }

        const targetHeight = this.GetTargetHeight(baseY);

        if (targetHeight !== this.zoomTargetHeight) {
          this.zoomLookTarget = this.GetLookTargetOnBasePlane();

          this.zoomTargetHeight = targetHeight;
          this.zoomStartHeight = currentHeight;
          this.zoomElapsedSeconds = 0;
          this.zoomTransitionActive = true;
        }

        const isZoomFrame = this.zoomTransitionActive;

        if (this.zoomTransitionActive) {
          this.zoomElapsedSeconds += CommanderCameraSession.deltaTime;

          const zoomProgress = Num.Clamp(
            this.zoomElapsedSeconds /
              CommanderCameraSession.zoomTransitionDurationSeconds,
            0,
            1,
          );

          const easedZoomProgress =
            CommanderCameraSession.EaseZoom(zoomProgress);

          currentHeight = Num.Lerp(
            this.zoomStartHeight,
            this.zoomTargetHeight,
            easedZoomProgress,
          );

          if (zoomProgress >= 1) {
            currentHeight = this.zoomTargetHeight;
            this.zoomTransitionActive = false;
          }
        } else {
          currentHeight = this.zoomTargetHeight;
        }

        if (
          CommanderCameraSession.viewRotationEnabled &&
          this.viewRotationActive
        ) {
          this.viewRotationElapsedSeconds += CommanderCameraSession.deltaTime;

          const rotationProgress = Num.Clamp(
            this.viewRotationElapsedSeconds /
              CommanderCameraSession.viewRotationDurationSeconds,
            0,
            1,
          );

          const easedRotationProgress =
            CommanderCameraSession.EaseRotation(rotationProgress);

          const nextYaw = Num.LerpAngleRad(
            this.viewRotationStartYaw,
            this.viewRotationTargetYaw,
            easedRotationProgress,
          );

          const nextCamPos = CommanderCameraSession.GetCameraPositionLookingAt(
            this.viewRotationLookTarget,
            currentHeight,
            nextYaw,
            lockedPitch,
          );

          this.currentPosition = nextCamPos;
          this.currentYaw = nextYaw;
          this.currentPitch = lockedPitch;

          CommanderCameraManager.SetCameraTransform(
            this.rig.cameraObject,
            nextCamPos,
            lockedPitch,
            nextYaw,
          );

          if (rotationProgress >= 1) {
            this.viewRotationActive = false;

            this.currentYaw = this.viewRotationTargetYaw;
            this.currentPosition =
              CommanderCameraSession.GetCameraPositionLookingAt(
                this.viewRotationLookTarget,
                currentHeight,
                this.currentYaw,
                lockedPitch,
              );

            CommanderCameraManager.SetCameraTransform(
              this.rig.cameraObject,
              this.currentPosition,
              lockedPitch,
              this.currentYaw,
            );
          }
          smoothedForward = 0;
          smoothedRight = 0;
          continue;
        }

        const linearVelocity = snapshot.V3LinearVelocity ?? V3.Zero();

        const camPos = this.currentPosition;

        const horizontalVelocity = V3.Create(
          linearVelocity.x,
          0,
          linearVelocity.z,
        );

        const horizontalSpeedSq =
          horizontalVelocity.x * horizontalVelocity.x +
          horizontalVelocity.z * horizontalVelocity.z;

        const minMoveSpeed = 0.05;
        const hasMoveInput = horizontalSpeedSq > minMoveSpeed * minMoveSpeed;

        let inputDirection = V3.Zero();

        if (hasMoveInput) {
          const moveInput = V3.Normalize(horizontalVelocity);

          // Raw control-room input:
          // W/S = z
          // A/D = x
          smoothedForward = Num.Lerp(smoothedForward, moveInput.z, 0.12);
          smoothedRight = Num.Lerp(smoothedRight, moveInput.x, 0.12);

          // Camera-relative axes.
          const cameraForward = V3.ForwardFromYaw(this.currentYaw);

          const cameraRight = V3.Normalize(
            V3.Create(cameraForward.z, 0, -cameraForward.x),
          );

          inputDirection = V3.Normalize(
            V3.Add(
              V3.Scale(cameraForward, smoothedForward),
              V3.Scale(cameraRight, smoothedRight),
            ),
          );
        } else {
          smoothedForward = Num.Lerp(smoothedForward, 0, 0.12);
          smoothedRight = Num.Lerp(smoothedRight, 0, 0.12);
        }

        const speed = this.baseSpeed;

        /*const speed =
          snapshot.isSprinting === true
            ? this.baseSpeed * 1
            : this.baseSpeed;*/

        const moveDelta = V3.Scale(
          inputDirection,
          speed * CommanderCameraSession.deltaTime,
        );

        let nextCamPos: V3;

        if (isZoomFrame) {
          this.zoomLookTarget = V3.Create(
            this.zoomLookTarget.x + moveDelta.x,
            this.zoomLookTarget.y,
            this.zoomLookTarget.z + moveDelta.z,
          );

          nextCamPos = CommanderCameraSession.GetCameraPositionLookingAt(
            this.zoomLookTarget,
            currentHeight,
            this.currentYaw,
            lockedPitch,
          );
        } else {
          const movedCamPos = V3.Add(camPos, moveDelta);

          nextCamPos = V3.Create(movedCamPos.x, currentHeight, movedCamPos.z);
        }

        this.currentPosition = nextCamPos;
        this.currentPitch = lockedPitch;

        if (this.ShouldRenderCameraTransform(nextCamPos, this.currentYaw)) {
          CommanderCameraManager.SetCameraTransform(
            this.rig.cameraObject,
            nextCamPos,
            lockedPitch,
            this.currentYaw,
          );

          this.lastRenderedPosition = nextCamPos;
          //this.lastRenderedPitch = lockedPitch;
          this.lastRenderedYaw = this.currentYaw;
        }
      }
    } finally {
      this.running = false;
      this.cameraInitialized = false;

      if (mod.IsPlayerValid(this.player)) {
        CommanderTargetUI.Get(this.player)?.setUIZoomMode(this.zoomLevel);
      }

      this.onStopped();
    }
  }

  private ShouldRenderCameraTransform(
    pos: V3,
    //pitch: number,
    yaw: number,
  ): boolean {
    if (this.lastRenderedPosition === null) return true;

    const dx = pos.x - this.lastRenderedPosition.x;
    const dy = pos.y - this.lastRenderedPosition.y;
    const dz = pos.z - this.lastRenderedPosition.z;

    if (dx * dx + dy * dy + dz * dz > 0.001) return true;
    //if (Math.abs(pitch - this.lastRenderedPitch) > 0.0001) return true;
    if (Math.abs(yaw - this.lastRenderedYaw) > 0.0001) return true;

    return false;
  }
}
