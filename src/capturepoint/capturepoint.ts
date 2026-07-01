import { V3 } from "../utils/vector-math";

export interface CapturePointRuntimeConfig {
  godotObjId: number;
  name: string;
  letter: string;
  approxPosition: V3;
  voFlag: mod.VoiceOverFlags;
  captureTime: number;
  neutralizationTime: number;
  ticketsBleedPerSecond: number;
}

export class CapturePoint {
  public readonly godotObjId: number;
  public readonly name: string;
  public readonly letter: string;
  public readonly point: mod.CapturePoint;
  public readonly voFlag: mod.VoiceOverFlags;
  public readonly ticketsBleedPerSecond: number;

  public approxPosition: V3;

  private isEnabled = false;

  public constructor(config: CapturePointRuntimeConfig) {
    this.godotObjId = config.godotObjId;
    this.name = config.name;
    this.letter = config.letter;
    this.approxPosition = config.approxPosition;
    this.point = mod.GetCapturePoint(config.godotObjId);
    this.voFlag = config.voFlag;
    this.ticketsBleedPerSecond = config.ticketsBleedPerSecond;

    mod.SetCapturePointCapturingTime(this.point, config.captureTime);
    mod.SetCapturePointNeutralizationTime(
      this.point,
      config.neutralizationTime,
    );
    mod.SetMaxCaptureMultiplier(this.point, 3);
  }

  public Enable(): void {
    this.isEnabled = true;
    mod.EnableGameModeObjective(this.point, true);
  }

  public Disable(): void {
    this.isEnabled = false;
    mod.EnableGameModeObjective(this.point, false);
  }

  public IsEnabled(): boolean {
    return this.isEnabled;
  }

  public GetOwnerId(): number {
    return mod.GetObjId(mod.GetCurrentOwnerTeam(this.point));
  }

  public GetProgressOwnerId(): number {
    return mod.GetObjId(mod.GetOwnerProgressTeam(this.point));
  }

  public GetProgress(): number {
    return mod.GetCaptureProgress(this.point);
  }

  public GetLetter(): string {
    return this.letter;
  }

  public SetOwner(team: mod.Team): void {
    mod.SetCapturePointOwner(this.point, team);
  }

  public SetOwnerId(teamId: number): void {
    mod.SetCapturePointOwner(this.point, mod.GetTeam(teamId));
  }
}

/*import { PlayerActions } from "../player/player-helpers";
import { Teams } from "../teams/teams";

export enum CapturePointStatus {
  Locked = "Locked",
  Neutral = "Neutral",
  Neutralizing = "Neutralizing",
  Capturing = "Capturing",
  Contested = "Contested",
  Uncontested = "Uncontested",
}

export interface CapturePointRuntimeConfig {
  godotObjId: number;
  name: string;
  voFlag: mod.VoiceOverFlags;
  captureTime: number;
  neutralizationTime: number;
  scorePerSecond: number;
}

export interface CapturePointSnapshot {
  godotObjId: number;
  name: string;
  point: mod.CapturePoint;
  voFlag: mod.VoiceOverFlags;
  ownerId: number;
  ownerProgressId: number;
  progress: number;
  deployedPlayerCountOnPoint: number;
  team1DeployedPlayerCountOnPoint?: number;
  team2DeployedPlayerCountOnPoint?: number;
  status: CapturePointStatus;
}

export class CapturePoint {
  public readonly godotObjId: number;
  public readonly name: string;
  public readonly point: mod.CapturePoint;
  public readonly voFlag: mod.VoiceOverFlags;
  public readonly scorePerSecond: number;

  private isEnabled = false;
  private lastOwnerId: number | null = null;
  private currentSnapshot: CapturePointSnapshot | null = null;

  public constructor(config: CapturePointRuntimeConfig) {
    this.godotObjId = config.godotObjId;
    this.name = config.name;
    this.point = mod.GetCapturePoint(config.godotObjId);
    this.voFlag = config.voFlag;
    this.scorePerSecond = config.scorePerSecond;

    mod.SetCapturePointCapturingTime(this.point, config.captureTime);
    mod.SetCapturePointNeutralizationTime(
      this.point,
      config.neutralizationTime,
    );
    mod.SetMaxCaptureMultiplier(this.point, 3);
    //mod.EnableCapturePointDeploying(this.point, config.allowDeploying);
  }

  public Enable(): void {
    this.isEnabled = true;

    console.log(
      "[CP Enable]",
      "name:",
      this.name,
      "godotObjId:",
      this.godotObjId,
      "pointObjId:",
      mod.GetObjId(this.point),
    );

    mod.EnableGameModeObjective(this.point, true);
  }

  public Disable(): void {
    this.isEnabled = false;

    console.log(
      "[CP Disable]",
      "name:",
      this.name,
      "godotObjId:",
      this.godotObjId,
      "pointObjId:",
      mod.GetObjId(this.point),
    );

    mod.EnableGameModeObjective(this.point, false);
  }

  public SetOwner(team: mod.Team): void {
    mod.SetCapturePointOwner(this.point, team);
  }

  public GetCurrentSnapshot(): CapturePointSnapshot | null {
    return this.currentSnapshot;
  }

  public FetchSnapshot(): CapturePointSnapshot {
    const ownerId = mod.GetObjId(mod.GetCurrentOwnerTeam(this.point));
    const ownerProgressId = mod.GetObjId(mod.GetOwnerProgressTeam(this.point));
    const progress = mod.GetCaptureProgress(this.point);
    const playersOnPoint = mod.GetPlayersOnPoint(this.point);

    const playerCountOnPoint = mod.CountOf(playersOnPoint);

    let deployedPlayerCountOnPoint = 0;
    let team1DeployedPlayerCountOnPoint = 0;
    let team2DeployedPlayerCountOnPoint = 0;

    for (let i = 0; i < playerCountOnPoint; i++) {
      const player = mod.ValueInArray(playersOnPoint, i) as mod.Player;

      if (!PlayerActions.IsDeployed(player)) {
        continue;
      }

      deployedPlayerCountOnPoint += 1;

      const teamId = Teams.GetId(mod.GetTeam(player));

      if (teamId === 1) {
        team1DeployedPlayerCountOnPoint += 1;
      } else if (teamId === 2) {
        team2DeployedPlayerCountOnPoint += 1;
      }
    }

    const status = this.GetStatus(
      ownerId,
      ownerProgressId,
      progress,
      deployedPlayerCountOnPoint,
      team1DeployedPlayerCountOnPoint,
      team2DeployedPlayerCountOnPoint,
    );

    const snapshot: CapturePointSnapshot = {
      godotObjId: this.godotObjId,
      name: this.name,
      point: this.point,
      voFlag: this.voFlag,
      ownerId,
      ownerProgressId,
      progress,
      deployedPlayerCountOnPoint,
      team1DeployedPlayerCountOnPoint,
      team2DeployedPlayerCountOnPoint,
      status,
    };

    this.currentSnapshot = snapshot;

    return snapshot;
  }

  public CommitSnapshot(snapshot: CapturePointSnapshot): void {
    this.lastOwnerId = snapshot.ownerId;
  }

  public IsEnabled(): boolean {
    return this.isEnabled;
  }

  public HasOwnerChanged(snapshot: CapturePointSnapshot): boolean {
    if (this.lastOwnerId === null) return false;

    return this.lastOwnerId !== snapshot.ownerId;
  }

  private GetStatus(
    ownerId: number,
    ownerProgressId: number,
    progress: number,
    deployedPlayerCountOnPoint: number,
    team1DeployedPlayerCountOnPoint: number,
    team2DeployedPlayerCountOnPoint: number,
  ): CapturePointStatus {
    if (!this.isEnabled) {
      return CapturePointStatus.Locked;
    }

    const isNeutralOwner = ownerId === 0;
    const hasPlayers = deployedPlayerCountOnPoint > 0;

    const hasTeam1 = team1DeployedPlayerCountOnPoint > 0;
    const hasTeam2 = team2DeployedPlayerCountOnPoint > 0;

    if (!hasPlayers) {
      if (isNeutralOwner) {
        return CapturePointStatus.Neutral;
      }

      return CapturePointStatus.Uncontested;
    }

    if (hasTeam1 && hasTeam2) {
      return CapturePointStatus.Contested;
    }

    if (isNeutralOwner) {
      return CapturePointStatus.Capturing;
    }

    if (ownerId === Teams.Team1Id && hasTeam2) {
      return CapturePointStatus.Neutralizing;
    }

    if (ownerId === Teams.Team2Id && hasTeam1) {
      return CapturePointStatus.Neutralizing;
    }

    return CapturePointStatus.Uncontested;
  }
}*/
