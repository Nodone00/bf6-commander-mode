import { Logger } from "../utils/debugger";
import { V3 } from "../utils/vector-math";

export interface CapturePointRuntimeConfig {
  godotObjId: number;
  name: string;
  letter: string;
  approxPosition: V3;
  voFlag: mod.VoiceOverFlags;
  captureTime: number;
  neutralizationTime: number;
  capturePointMaxCaptureMultiplier: number;
  ticketsBleedPerSecond: number;
  enabledAtGameStart: boolean;
}

export class CapturePoint {
  public readonly godotObjId: number;
  public readonly name: string;
  public readonly letter: string;
  public readonly point: mod.CapturePoint;
  public readonly voFlag: mod.VoiceOverFlags;
  public readonly ticketsBleedPerSecond: number;
  public readonly enabledAtGameStart: boolean;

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
    this.enabledAtGameStart = config.enabledAtGameStart;

    if (!mod.IsValid(this.point)) {
      Logger.NewError(
        "CapturePoint.Constructor",
        `Failed to get capture point object for godotObjId: ${config.godotObjId}`,
        28,
      );
      return;
    }

    mod.SetCapturePointCapturingTime(this.point, config.captureTime);
    mod.SetCapturePointNeutralizationTime(
      this.point,
      config.neutralizationTime,
    );
    mod.SetMaxCaptureMultiplier(
      this.point,
      config.capturePointMaxCaptureMultiplier,
    );
  }

  public Enable(): void {
    this.isEnabled = true;
    mod.EnableGameModeObjective(this.point, true);
    mod.SetObjectiveUIEnabled(this.point, true);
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
