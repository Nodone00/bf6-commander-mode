import { V3, Vector } from "../utils/vector-math";
import { SFX } from "../sound/sfx-spawner";
import { Teams } from "../teams/teams";
import { CapturePoint } from "../capturepoint/capturepoint";
import { CapturePointManager } from "../capturepoint/capturepoint-manager";
import {
  CommanderTargetUI,
  CommanderActionMenuUI,
  CommanderViewUI,
  CommanderControlsUI,
} from "../ui/ui-commander";
import { CommanderInfoUI } from "../ui/ui-score";
import { Logger } from "../utils/debugger";
import { PlayerStateChecks } from "./player-helpers";
import {
  CommanderManager,
  CommanderStatus,
} from "../commander/commander-manager";
import { DebugConfig } from "../config/debug-config";
import { CommanderCameraManager } from "../commander/camera";
import { CommanderTargeting } from "../commander/action";
import { CommanderOutpost } from "../commander/outposts";
import { Scoreboard } from "../ui/ui-scoreboard";

enum CaptureSFXType {
  Friendly,
  Enemy,
  None,
}

export interface PlayerCaptureState {
  isOnPoint: boolean;
  currentPointId: number | null;
}

interface PlayerInputState {
  restricted: boolean;
}

interface CommanderPlayerState {
  isCommander: boolean;
  controlRoomPosition: V3 | null;
  commanderMenuLocked: boolean;
  commanderMenuDisabled: boolean;
}

interface CommanderAmbientSFXState {
  name: string;
  sfx: mod.SFX;
}

export interface PlayerScoreValues {
  kills: number;
  assists: number;
  deaths: number;
  ordersFollowed: number;
  score: number;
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
  private commanderAmbiantSFX: CommanderAmbientSFXState[] | null = null;

  private inputState: PlayerInputState = {
    restricted: false,
  };

  private captureSFXRunId = 0;
  private capturingFriendlySFX: mod.SFX | null = null;
  private capturingEnemySFX: mod.SFX | null = null;
  private activeCaptureSFXType: CaptureSFXType = CaptureSFXType.None;

  private capturingSFXVolume = 0.3;

  private scoreValues: PlayerScoreValues = {
    kills: 0,
    assists: 0,
    deaths: 0,
    ordersFollowed: 0,
    score: 0,
  };

  public constructor(playerObject: mod.Player, playerId: number) {
    this.playerId = playerId;
    this.playerObject = playerObject;
    this.commanderState = {
      isCommander: false,
      controlRoomPosition: null,
      commanderMenuLocked: false,
      commanderMenuDisabled: false,
    };
    this.scoreValues = {
      kills: 0,
      assists: 0,
      deaths: 0,
      ordersFollowed: 0,
      score: 0,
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

    CommanderCameraManager.StopForPlayerId(playerId);

    if (existing) {
      existing.StopCommanderAmbiantSFX();
      existing.DestroySFX();
      CapturePointManager.DestroyCaptureAreaFlagForPlayerId(playerId);

      if (existing.commanderState?.isCommander) {
        existing.ClearCommanderStateAfterLeave();
      }
    }

    CommanderTargeting.ClearPendingForPlayerId(playerId);
    CommanderManager.ClearCommanderByPlayerId(playerId);
    CommanderActionMenuUI.DestroyByPlayerId(playerId);
    CommanderViewUI.DestroyByPlayerId(playerId);
    CommanderControlsUI.DestroyByPlayerId(playerId);
    CommanderTargetUI.DestroyByPlayerId(playerId);
    CommanderInfoUI.UpdateForAllTeams();

    delete Player.registry[playerId];
  }

  // Death Handler
  public OnDeath(): void {
    this.ResetCaptureState();
    this.StopCapturingSFX();
    CapturePointManager.ClearCaptureAreaForPlayerId(this.playerId);

    if (this.GetIsCommander()) {
      this.SetIsCommander(false);
    }
  }

  public async SetPreMatchInputRestrictions(
    restrictionsEnabled: boolean,
  ): Promise<void> {
    await mod.Wait(0.5); // Wait to ensure player is fully deployed

    if (!PlayerStateChecks.IsDeployed(this.playerObject)) {
      return;
    }

    this.inputState.restricted = restrictionsEnabled;

    mod.EnableAllInputRestrictions(this.playerObject, restrictionsEnabled);
    mod.EnableInputRestriction(
      this.playerObject,
      mod.RestrictedInputs.FireWeapon,
      restrictionsEnabled,
    );
  }

  public GetPlayerInputState(): PlayerInputState {
    return this.inputState;
  }

  // Commander

  public SetIsCommander(isCommander: boolean): void {
    const playerIsAlreadyCommander = this.GetIsCommander();

    if (isCommander && playerIsAlreadyCommander) {
      PlayerStateChecks.GivePortalGadget(this.playerObject);
      CommanderViewUI.ShowOrCreate(this.playerObject);
      if (this.commanderState) {
        this.commanderState.commanderMenuDisabled = false;
        this.commanderState.commanderMenuLocked = false;
      }
      if (DebugConfig.DEFAULTS.commanderSpawnMode === "camera") {
        CommanderManager.InitializeCommanderCore(this.playerObject);
      } else if (DebugConfig.DEFAULTS.commanderSpawnMode === "ground") {
        CommanderManager.InitializeGroundCommanderCore(this.playerObject);
      }
      return;
    }

    const playerTeam = mod.GetTeam(this.playerObject);
    const teamHasCommander = CommanderManager.GetTeamIdHasCommander(
      Teams.GetId(playerTeam),
    );

    if (teamHasCommander && isCommander) {
      Logger.NewError(
        "Player.SetIsCommander",
        `Cannot set player ${this.playerId} as commander because their team already has a commander.`,
        15,
      );
      return;
    }

    if (this.commanderState) {
      this.commanderState.isCommander = isCommander;
    }

    const teamOnePid = CommanderManager.GetCommanderPlayerIdForTeamId(
      Teams.Team1Id,
    );
    const teamTwoPid = CommanderManager.GetCommanderPlayerIdForTeamId(
      Teams.Team2Id,
    );

    const teamIdToUpdate =
      teamOnePid === this.playerId
        ? Teams.Team1Id
        : teamTwoPid === this.playerId
          ? Teams.Team2Id
          : null;

    if (isCommander) {
      if (DebugConfig.DEFAULTS.commanderSpawnMode === "camera") {
        CommanderCameraManager.StartForPlayer(this.playerObject);

        void (async () => {
          await mod.Wait(8);
          await CommanderViewUI.HideSignalNotice(this.playerObject, true);
        })();
      }

      CommanderManager.SetCommanderPlayerForTeamId(
        teamIdToUpdate ?? mod.GetObjId(mod.GetTeam(this.playerObject)),
        this.playerObject,
      );

      PlayerStateChecks.GivePortalGadget(this.playerObject);

      if (DebugConfig.DEFAULTS.commanderSpawnMode === "camera") {
        CommanderViewUI.ShowOrCreate(this.playerObject);
        CommanderViewUI.ShowSignalNotice(this.playerObject, false);
        CommanderControlsUI.ShowOrCreate(this.playerObject);
        CommanderTargetUI.ShowOrCreate(this.playerObject);
        this.StartCommanderAmbiantSFX();
      } else if (DebugConfig.DEFAULTS.commanderSpawnMode === "ground") {
        CommanderTargetUI.ShowOrCreate(this.playerObject, true);
        CommanderManager.InitializeGroundCommanderCore(this.playerObject);
      }
    } else if (!isCommander) {
      CommanderManager.ClearCommanderForTeamId(
        teamIdToUpdate ?? mod.GetObjId(mod.GetTeam(this.playerObject)),
      );

      if (this.commanderState) {
        this.commanderState.controlRoomPosition = null;
        this.commanderState.commanderMenuDisabled = true;
        this.commanderState.commanderMenuLocked = false;
      }

      const teamId = Teams.GetId(mod.GetTeam(this.playerObject));

      CommanderTargeting.ClearTarget({
        commander: this.playerObject,
        teamId,
      });

      CommanderCameraManager.StopForPlayer(this.playerObject);
      mod.EnableUIInputMode(false, this.playerObject);

      PlayerStateChecks.RemovePortalGadget(this.playerObject);

      CommanderActionMenuUI.DestroyByPlayerId(this.playerId);
      CommanderViewUI.DestroyByPlayerId(this.playerId);
      CommanderControlsUI.DestroyByPlayerId(this.playerId);
      CommanderTargetUI.DestroyByPlayerId(this.playerId);

      mod.EnableUIInputMode(false, this.playerObject);
      mod.SetCameraTypeForPlayer(this.playerObject, mod.Cameras.FirstPerson);

      CommanderOutpost.SetOfflineForTeamId(teamId);
      CommanderManager.SetStatusForTeamId(
        null,
        teamId,
        CommanderStatus.Offline,
      );

      this.StopCommanderAmbiantSFX();
    }

    CommanderInfoUI.UpdateForAllTeams();
    //Scoreboard.UpdateHeader();

    if (isCommander && DebugConfig.DEFAULTS.commanderSpawnMode === "camera") {
      CommanderManager.InitializeCommanderCore(this.playerObject);
    }
    return;
  }

  // Disabled used to silently prevent opening
  public SetCommanderMenuDisabled(disabled: boolean): void {
    if (this.commanderState) {
      this.commanderState.commanderMenuDisabled = disabled;
    }
  }

  public GetIsCommanderMenuDisabled(): boolean {
    return this.commanderState?.commanderMenuDisabled ?? false;
  }

  // Locked used to prevent opening with sound feedback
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
      this.commanderState.commanderMenuDisabled = true;
      this.commanderState.commanderMenuLocked = false;
    }

    CommanderManager.ClearCommanderByPlayerId(this.playerId);

    CommanderActionMenuUI.DestroyByPlayerId(this.playerId);
    CommanderViewUI.DestroyByPlayerId(this.playerId);
    CommanderControlsUI.DestroyByPlayerId(this.playerId);
    CommanderTargetUI.DestroyByPlayerId(this.playerId);
    CommanderInfoUI.UpdateForAllTeams();
  }

  public DestroyCommanderUI(): void {
    CommanderActionMenuUI.DestroyByPlayerId(this.playerId);
    CommanderViewUI.DestroyByPlayerId(this.playerId);
    CommanderControlsUI.DestroyByPlayerId(this.playerId);
    CommanderTargetUI.DestroyByPlayerId(this.playerId);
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

  // Commander SFX

  public async StartCommanderAmbiantSFX(): Promise<void> {
    if (this.commanderAmbiantSFX !== null) {
      return;
    }

    this.commanderAmbiantSFX = [];
    await this.commanderAmbiantSFX.push({
      name: "Loop_Drone",
      sfx: SFX.SpawnAndPlay(
        mod.RuntimeSpawn_Common
          .SFX_Soldier_Events_SoldierDown_Drone_HighIntensity_SimpleLoop2D,
        Vector.Zero(),
        {
          isContinuous: true,
          volume: 0.1,
          attenuationRange: 1000,
          receiverPlayer: this.playerObject,
        },
      ),
    });
    await this.commanderAmbiantSFX.push({
      name: "Loop_Telemetry",
      sfx: SFX.SpawnAndPlay(
        mod.RuntimeSpawn_Common.SFX_UI_Map_MapMovement_IsZooming_SimpleLoop2D,
        Vector.Zero(),
        {
          isContinuous: true,
          volume: 0.1,
          receiverPlayer: this.playerObject,
        },
      ),
    });

    await this.commanderAmbiantSFX.push({
      name: "OneShot_PoliceChatter",
      sfx: SFX.Spawn(
        mod.RuntimeSpawn_Common
          .SFX_Levels_Brooklyn_Spots_PoliceChatter_OneShot_OneShot3D,
        Vector.Zero(),
      ),
    });

    await this.commanderAmbiantSFX.push({
      name: "OneShot_RadioChatter",
      sfx: SFX.Spawn(
        mod.RuntimeSpawn_Common
          .SFX_Levels_Brooklyn_Spots_RadioChatter_OneShot3D,
        Vector.Zero(),
      ),
    });

    const repeatedSFX = this.commanderAmbiantSFX.filter((sfx) =>
      sfx.name.startsWith("OneShot_"),
    );

    const playerCameraSession = CommanderCameraManager.GetSessionForPlayer(
      this.playerObject,
    );

    while (this.commanderAmbiantSFX) {
      const awaitTime = Math.floor(Math.random() * 5 + 2); // between 2 and 7 seconds
      await mod.Wait(awaitTime);

      if (!this.commanderAmbiantSFX || !mod.IsPlayerValid(this.playerObject)) {
        return;
      }

      const cameraPos = playerCameraSession?.GetCameraPosition() ?? V3.Zero();

      const loopedSFX =
        repeatedSFX[Math.floor(Math.random() * repeatedSFX.length)];
      SFX.Play(loopedSFX.sfx, V3.ToVector(cameraPos), {
        isContinuous: true,
        volume: 0.5,
        attenuationRange: 400,
        receiverPlayer: this.playerObject,
      });
    }
  }

  public SetCommanderAmbiantSFXPosition(position: V3): void {
    if (this.commanderAmbiantSFX === null) {
      return;
    }

    for (const sfx of this.commanderAmbiantSFX) {
      mod.SetObjectTransform(
        sfx.sfx,
        mod.CreateTransform(V3.ToVector(position), Vector.Zero()),
      );
    }
  }

  public StopCommanderAmbiantSFX(): void {
    if (this.commanderAmbiantSFX === null) {
      return;
    }

    for (const sfx of this.commanderAmbiantSFX) {
      SFX.Unspawn(sfx.sfx);
    }
    this.commanderAmbiantSFX = null;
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

  // Score

  public GetScoreValues(): PlayerScoreValues {
    return this.scoreValues;
  }

  public ResetScoreValues(): void {
    this.scoreValues = {
      kills: 0,
      assists: 0,
      deaths: 0,
      ordersFollowed: 0,
      score: 0,
    };
    Scoreboard.UpdatePlayer(this.playerObject);
  }

  public static ResetAllPlayersScoreValues(): void {
    for (const playerId in Player.registry) {
      const player = Player.registry[playerId];
      player.ResetScoreValues();
    }
    Scoreboard.UpdateAllPlayers();
  }

  public AddKill(updateScoreboard: boolean = true): void {
    this.scoreValues.kills += 1;
    if (updateScoreboard) {
      Scoreboard.UpdatePlayer(this.playerObject);
    }
  }

  public AddAssist(updateScoreboard: boolean = true): void {
    this.scoreValues.assists += 1;
    if (updateScoreboard) {
      Scoreboard.UpdatePlayer(this.playerObject);
    }
  }

  public AddDeath(updateScoreboard: boolean = true): void {
    this.scoreValues.deaths += 1;
    if (updateScoreboard) {
      Scoreboard.UpdatePlayer(this.playerObject);
    }
  }

  public AddScore(amount: number, updateScoreboard: boolean = true): void {
    this.scoreValues.score += amount;
    if (updateScoreboard) {
      Scoreboard.UpdatePlayer(this.playerObject);
    }
  }

  public AddOrdersFollowed(updateScoreboard: boolean = true): void {
    this.scoreValues.ordersFollowed += 1;
    if (updateScoreboard) {
      Scoreboard.UpdatePlayer(this.playerObject);
    }
  }
}

export namespace PlayerInteractPointManager {
  const interactPointsByPlayerId = new Map<number, mod.InteractPoint>();

  export async function SpawnPlayerInteractPoint(
    player: mod.Player,
  ): Promise<mod.InteractPoint | null> {
    const playerId = Player.GetId(player);
    if (playerId === null) return null;

    let spawnPos: V3 | null = null;

    for (let i = 0; i < 10; i++) {
      await mod.Wait(0.2);

      if (!mod.IsPlayerValid(player)) return null;
      if (!PlayerStateChecks.IsDeployed(player)) continue;

      const eyePos = PlayerStateChecks.GetEyePosition(player);
      if (V3.IsZero(eyePos)) continue;

      spawnPos = eyePos;
      break;
    }

    if (spawnPos === null) return null;

    const oldInteractPoint = interactPointsByPlayerId.get(playerId);
    if (oldInteractPoint) {
      mod.UnspawnObject(oldInteractPoint);
    }

    const interactPoint = mod.SpawnObject(
      mod.RuntimeSpawn_Common.InteractPoint,
      V3.ToVector(spawnPos),
      Vector.Zero(),
    ) as mod.InteractPoint;

    mod.EnableInteractPoint(interactPoint, true);

    interactPointsByPlayerId.set(playerId, interactPoint);

    void InteractPointDeleteLoop(playerId, mod.GetObjId(interactPoint));

    return interactPoint;
  }

  export async function InteractPointDeleteLoop(
    playerId: number,
    interactPointId: number,
  ): Promise<void> {
    await mod.Wait(50);

    const currentInteractPoint = interactPointsByPlayerId.get(playerId);
    if (!currentInteractPoint) return;

    if (mod.GetObjId(currentInteractPoint) !== interactPointId) {
      return;
    }

    ClearPlayerInteractPoint(playerId);
  }

  export function ClearPlayerInteractPoint(playerId: number): void {
    const interactPoint = interactPointsByPlayerId.get(playerId);
    if (!interactPoint) return;

    mod.UnspawnObject(interactPoint);
    interactPointsByPlayerId.delete(playerId);
  }

  export function IsPlayerInteractPointId(
    player: mod.Player,
    interactPointId: number,
  ): boolean {
    const playerId = Player.GetId(player);
    if (playerId === null) return false;

    const interactPoint = interactPointsByPlayerId.get(playerId);
    if (!interactPoint) return false;

    Logger.NewEvent(
      "PlayerInteractPointManager.IsPlayerInteractPointId",
      `Checking if interact point ${interactPointId} belongs to player ${playerId}. Player's interact point: ${mod.GetObjId(interactPoint)}.`,
    );

    return mod.GetObjId(interactPoint) === interactPointId;
  }
}
