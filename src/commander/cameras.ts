import { Num, V3, Vector } from "../utils/vector-math";
import { Player } from "../player/player";
import { PlayerStates } from "../player/player-helpers";
import { Logger } from "../utils/debugger";
import { Teams } from "../teams/teams";
import { TEAM_HEADQUARTERS } from "../main";
import { CommanderManager } from "./core";
import { CommanderSFX, CommanderSFXManager } from "./sound";
import { CommanderAction } from "./action";

export class CommanderCameraManager {
  private static readonly rigs: CommanderCameraRig[] = [];
  private static readonly sessionsByPlayerId = new Map<
    number,
    CommanderCameraSession
  >();

  public static Init(cameraObjects: mod.FixedCamera[]): void {
    CommanderCameraManager.rigs.length = 0;
    CommanderCameraManager.sessionsByPlayerId.clear();

    for (let i = 0; i < cameraObjects.length; i++) {
      CommanderCameraManager.rigs.push(
        new CommanderCameraRig(
          mod.GetObjId(cameraObjects[i]),
          cameraObjects[i],
        ),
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

    const rig = CommanderCameraManager.GetAvailableRig();
    if (rig === null) return;

    const session = new CommanderCameraSession(player, rig, () => {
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

  public static StopAll(): void {
    for (const session of CommanderCameraManager.sessionsByPlayerId.values()) {
      session.Stop();
    }

    CommanderCameraManager.sessionsByPlayerId.clear();

    for (const rig of CommanderCameraManager.rigs) {
      rig.Release();
    }
  }

  private static GetAvailableRig(): CommanderCameraRig | null {
    for (const rig of CommanderCameraManager.rigs) {
      if (!rig.IsInUse()) {
        rig.Acquire();
        return rig;
      }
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
    const cameraPosition =
      CommanderCameraManager.GetCameraPositionForPlayer(player);

    if (cameraPosition === null) return null;

    const session = CommanderCameraManager.GetSessionForPlayer(player);
    if (session === null) return null;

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

export class CommanderCameraSession {
  private running = false;
  private loopVersion = 0;

  private static deltaTime = 0.0333; // 30 Hz
  private static baseSpeed = 30;

  private currentPosition: V3 = V3.Zero();
  private currentYaw = 0;

  public constructor(
    private readonly player: mod.Player,
    private readonly rig: CommanderCameraRig,
    private readonly onStopped: () => void,
  ) {}

  public IsRunning(): boolean {
    return this.running;
  }

  public async Start(): Promise<void> {
    if (this.running) return;

    this.running = true;
    this.loopVersion++;

    const version = this.loopVersion;

    await this.RunLoop_FixedDown(version);
  }

  public Stop(): void {
    this.running = false;
    this.loopVersion++;
  }

  public GetCameraPosition(): V3 {
    return this.currentPosition;
  }

  public GetCameraYaw(): number {
    return this.currentYaw;
  }

  /*private async RunLoop(version: number): Promise<void> {
    try {
      const playerStateSnapshot = PlayerStates.GetStateSnapshot(
        this.player,
        {
          Position: PlayerStates.Position,
          FacingDirection: PlayerStates.FacingDirection,
        },
        true,
      );

      if (
        !playerStateSnapshot ||
        !playerStateSnapshot.V3Position ||
        !playerStateSnapshot.V3FacingDirection
      ) {
        Logger.NewError(
          "CommanderCameraSession.RunLoop",
          `Failed to get initial player state snapshot for player ${Player.GetId(this.player)}`,
          5,
        );
        return;
      }

      const startPos = playerStateSnapshot.V3Position;
      const facing = playerStateSnapshot.V3FacingDirection;

      const camStartPos = V3.Add(startPos, V3.Scale(facing, -10));
      camStartPos.y += 100;

      const camStartYaw = V3.YawTowards(camStartPos, startPos);
      const camStartPitch = 0;

      this.currentPosition = camStartPos;
      this.currentYaw = camStartYaw;

      CommanderCameraManager.SetCameraTransform(
        this.rig.cameraObject,
        camStartPos,
        camStartPitch,
        camStartYaw,
      );

      await mod.Wait(0.1);

      let yaw: number | null = null;
      let pitch: number | null = null;
      let smoothedForward = 0;
      let smoothedRight = 0;

      while (this.running && this.loopVersion === version) {
        await mod.Wait(CommanderCameraSession.deltaTime);

        if (!mod.IsPlayerValid(this.player)) {
          break;
        }

        const snapshot = PlayerStates.GetStateSnapshot(
          this.player,
          {
            FacingDirection: PlayerStates.FacingDirection,
            LinearVelocity: PlayerStates.LinearVelocity,
            IsSprinting: PlayerStates.IsSprinting,
          },
          true,
        );

        if (snapshot === null || snapshot.isDeployed !== true) {
          break;
        }

        const facingDirection = snapshot.V3FacingDirection ?? V3.Zero();
        const linearVelocity = snapshot.V3LinearVelocity ?? V3.Zero();

        const camPos = Vector.ToV3(
          mod.GetObjectPosition(this.rig.cameraObject),
        );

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

          const horizontalFacing = V3.Normalize(
            V3.Create(facingDirection.x, 0, facingDirection.z),
          );

          const fullForward = V3.Normalize(facingDirection);

          const rightFromFacing = V3.Normalize(
            V3.Create(-horizontalFacing.z, 0, horizontalFacing.x),
          );

          const targetForward =
            moveInput.x * horizontalFacing.x + moveInput.z * horizontalFacing.z;

          const targetRight =
            moveInput.x * -horizontalFacing.z +
            moveInput.z * horizontalFacing.x;

          smoothedForward = Num.Lerp(smoothedForward, targetForward, 0.12);
          smoothedRight = Num.Lerp(smoothedRight, targetRight, 0.12);

          inputDirection = V3.Normalize(
            V3.Add(
              V3.Scale(fullForward, smoothedForward),
              V3.Scale(rightFromFacing, smoothedRight),
            ),
          );
        } else {
          smoothedForward = Num.Lerp(smoothedForward, 0, 0.12);
          smoothedRight = Num.Lerp(smoothedRight, 0, 0.12);
        }

        const speed =
          snapshot.isSprinting === true
            ? CommanderCameraSession.baseSpeed * 3
            : CommanderCameraSession.baseSpeed;

        const nextCamPos = V3.Add(
          camPos,
          V3.Scale(inputDirection, speed * CommanderCameraSession.deltaTime),
        );

        const targetYaw = V3.YawTowards(
          nextCamPos,
          V3.Add(nextCamPos, facingDirection),
        );

        const targetPitch = Num.Clamp(
          V3.PitchTowards(nextCamPos, V3.Add(nextCamPos, facingDirection)),
          -Num.DegToRad(89),
          Num.DegToRad(89),
        );

        yaw = yaw === null ? targetYaw : Num.LerpAngleRad(yaw, targetYaw, 0.18);

        pitch =
          pitch === null
            ? targetPitch
            : Num.LerpAngleRad(pitch, targetPitch, 0.18);

        this.currentPosition = nextCamPos;
        this.currentYaw = yaw;

        CommanderCameraManager.SetCameraTransform(
          this.rig.cameraObject,
          nextCamPos,
          pitch,
          yaw,
        );
      }
    } finally {
      this.running = false;

      if (mod.IsPlayerValid(this.player)) {
        mod.SetCameraTypeForPlayer(this.player, mod.Cameras.FirstPerson);
      }

      this.onStopped();
    }
  }*/

  private async RunLoop_FixedDown(version: number): Promise<void> {
    try {
      const baseY = TEAM_HEADQUARTERS[Teams.Team1Id].position.y;
      const lockedHeight = baseY + 200; // 150
      const lockedPitch = Num.DegToRad(90);
      const lockedYaw = 0;

      const playerStateSnapshot = PlayerStates.GetStateSnapshot(
        this.player,
        {
          position: true,
        },
        {
          requireDeployed: true,
        },
      );

      if (!playerStateSnapshot || !playerStateSnapshot.V3Position) {
        Logger.NewEvent(
          "CommanderCameraSession.RunLoop_FixedDown",
          `Failed to get initial player state snapshot for player ${Player.GetId(this.player)}`,
        );
        return;
      }

      const startPos = playerStateSnapshot.V3Position;

      const camInitialStartPos = V3.Create(
        startPos.x,
        lockedHeight + 600,
        startPos.z,
      );

      this.currentPosition = camInitialStartPos;
      this.currentYaw = lockedYaw;

      CommanderCameraManager.SetCameraTransform(
        this.rig.cameraObject,
        camInitialStartPos,
        lockedPitch,
        lockedYaw,
      );

      const camFinalStartPos = V3.Create(startPos.x, lockedHeight, startPos.z);

      await mod.Wait(0.1);

      const initializeDurationSeconds = 10;
      let initializeElapsedSeconds = 0;
      let cameraInitialized = false;

      CommanderSFXManager.PlayForPlayer(
        this.player,
        CommanderSFX.CommanderLoadIntoPosition,
        0.7,
      );

      while (
        !cameraInitialized &&
        this.running &&
        this.loopVersion === version
      ) {
        await mod.Wait(CommanderCameraSession.deltaTime);

        initializeElapsedSeconds += CommanderCameraSession.deltaTime;

        const progress = Num.Clamp(
          initializeElapsedSeconds / initializeDurationSeconds,
          0,
          1,
        );

        const nextCamPos = V3.Create(
          Num.Lerp(camInitialStartPos.x, camFinalStartPos.x, progress),
          Num.Lerp(camInitialStartPos.y, camFinalStartPos.y, progress),
          Num.Lerp(camInitialStartPos.z, camFinalStartPos.z, progress),
        );

        this.currentPosition = nextCamPos;
        this.currentYaw = lockedYaw;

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

      if (!mod.IsPlayerValid(this.player)) {
        return;
      }
      CommanderManager.SetStatusForTeam(
        this.player,
        Teams.GetId(mod.GetTeam(this.player)),
        CommanderManager.CommanderStatus.Online,
      );

      CommanderSFXManager.PlayForPlayer(
        this.player,
        CommanderSFX.CommanderInPosition,
      );

      let smoothedForward = 0;
      let smoothedRight = 0;

      const teleportIntervalIterations = 100;
      let iterationsUntilTeleport = teleportIntervalIterations;

      while (this.running && this.loopVersion === version) {
        await mod.Wait(CommanderCameraSession.deltaTime);

        const ps = Player.Get(this.player);
        if (!ps) {
          break;
        }

        const snapshot = PlayerStates.GetStateSnapshot(
          this.player,
          {
            //FacingDirection: PlayerStates.FacingDirection,
            linearVelocity: true,
            isSprinting: true,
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

          const ps = Player.Get(this.player); // IsPlayerValid check is integrated in Get method
          const commanderRoomPos = ps?.GetCommanderControlRoomPosition();

          if (commanderRoomPos) {
            mod.Teleport(this.player, V3.ToVector(commanderRoomPos), lockedYaw);
          }
        }

        const linearVelocity = snapshot.V3LinearVelocity ?? V3.Zero();

        const camPos = Vector.ToV3(
          mod.GetObjectPosition(this.rig.cameraObject),
        );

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

          smoothedForward = Num.Lerp(smoothedForward, moveInput.z, 0.12);
          smoothedRight = Num.Lerp(smoothedRight, moveInput.x, 0.12);

          inputDirection = V3.Normalize(
            V3.Create(smoothedRight, 0, smoothedForward),
          );
        } else {
          smoothedForward = Num.Lerp(smoothedForward, 0, 0.12);
          smoothedRight = Num.Lerp(smoothedRight, 0, 0.12);
        }

        const speed =
          snapshot.isSprinting === true
            ? CommanderCameraSession.baseSpeed * 1 // TODO: Probably remove sprinting speed boost for fixed down camera?
            : CommanderCameraSession.baseSpeed;

        const movedCamPos = V3.Add(
          camPos,
          V3.Scale(inputDirection, speed * CommanderCameraSession.deltaTime),
        );

        const nextCamPos = V3.Create(
          movedCamPos.x,
          lockedHeight,
          movedCamPos.z,
        );

        this.currentPosition = nextCamPos;
        this.currentYaw = lockedYaw;

        CommanderCameraManager.SetCameraTransform(
          this.rig.cameraObject,
          nextCamPos,
          lockedPitch,
          lockedYaw,
        );
      }
    } finally {
      this.running = false;

      this.onStopped();
    }
  }
}
