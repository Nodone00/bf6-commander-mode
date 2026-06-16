import { UI } from "./ui";
import { UITheme } from "./ui-theme";
import { Player } from "../player/player";
import { Logger } from "../utils/debugger";

export class OutpostInteractionProgressUI {
  private static readonly COLORS = UITheme.colors;
  private static readonly ALPHA = UITheme.alpha;
  private static readonly FONT_SIZE = UITheme.fontSize;

  private static readonly instanceByPlayerId: Record<
    number,
    OutpostInteractionProgressUI | null
  > = {};

  private static readonly layout = {
    rootX: 0,
    rootY: 0,

    barWidth: 250,
    barHeight: 32,

    textSize: OutpostInteractionProgressUI.FONT_SIZE.smallest,
  };

  public readonly root: UI.Container;

  private readonly receiver: mod.Player;
  private readonly playerId: number;

  private readonly fill: UI.Container;
  private readonly timeText: UI.Text;

  private static readonly renderStepSeconds = 0.1;
  private static readonly expectedUpdateSeconds = 1;

  private visibleValue = false;
  private smoothLoopVersion = 0;
  private smoothLoopRunning = false;

  private durationSeconds = 0.001;
  private displayedProgressSeconds = 0;
  private targetProgressSeconds = 0;

  private lastRenderedTimeLeft: number | null = null;

  public constructor(receiver: mod.Player) {
    const playerId = Player.GetId(receiver);
    if (playerId === null) {
      Logger.NewError(
        "OutpostInteractionProgressUI",
        "Failed to get player ID from receiver",
        3,
      );
      throw new Error("Failed to get player ID from receiver");
    }

    this.receiver = receiver;
    this.playerId = playerId;

    this.root = new UI.Container(
      {
        x: OutpostInteractionProgressUI.layout.rootX,
        y: OutpostInteractionProgressUI.layout.rootY,
        width: OutpostInteractionProgressUI.layout.barWidth,
        height: OutpostInteractionProgressUI.layout.barHeight,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.Solid,
        bgColor: OutpostInteractionProgressUI.COLORS.BF.GREY_MID_LIGHT,
        bgAlpha: 0.4,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
        showOutline: true,
        outlineColor: OutpostInteractionProgressUI.COLORS.BF.GREY_LIGHT,
        outlineAlpha: 0.8,
      },
      receiver,
    );

    this.fill = new UI.Container(
      {
        parent: this.root,
        x: 0,
        y: 0,
        width: 0,
        height: OutpostInteractionProgressUI.layout.barHeight,
        anchor: mod.UIAnchor.TopLeft,
        bgFill: mod.UIBgFill.Solid,
        bgColor: OutpostInteractionProgressUI.COLORS.BF.GREY_LIGHT,
        bgAlpha: 0.6,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      receiver,
    );

    this.timeText = new UI.Text(
      {
        parent: this.root,
        x: 0,
        y: 0,
        width: OutpostInteractionProgressUI.layout.barWidth,
        height: OutpostInteractionProgressUI.layout.barHeight,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.None,
        message: mod.Message(""),
        textSize: OutpostInteractionProgressUI.layout.textSize,
        textColor: OutpostInteractionProgressUI.COLORS.BF.GREY_DARK,
        textAlpha: OutpostInteractionProgressUI.ALPHA.full,
        textAnchor: mod.UIAnchor.Center,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      receiver,
    );

    OutpostInteractionProgressUI.instanceByPlayerId[playerId] = this;
    this.hide();
  }

  public static ShowOrCreate(
    receiver: mod.Player,
  ): OutpostInteractionProgressUI | null {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return null;

    const existing =
      OutpostInteractionProgressUI.instanceByPlayerId[playerId] ?? null;

    if (existing) {
      existing.show();
      return existing;
    }

    const created = new OutpostInteractionProgressUI(receiver);
    created.show();
    return created;
  }

  public static Get(receiver: mod.Player): OutpostInteractionProgressUI | null {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return null;

    return OutpostInteractionProgressUI.instanceByPlayerId[playerId] ?? null;
  }

  public static Hide(receiver: mod.Player): void {
    OutpostInteractionProgressUI.Get(receiver)?.hide();
  }

  public static Destroy(receiver: mod.Player): void {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return;

    OutpostInteractionProgressUI.DestroyByPlayerId(playerId);
  }

  public static DestroyByPlayerId(playerId: number): void {
    const instance =
      OutpostInteractionProgressUI.instanceByPlayerId[playerId] ?? null;

    if (!instance) return;

    instance.destroy();
    OutpostInteractionProgressUI.instanceByPlayerId[playerId] = null;
  }

  public update(progressSeconds: number, durationSeconds: number): void {
    const safeDuration = Math.max(0.001, durationSeconds);
    const clampedProgress = Math.max(
      0,
      Math.min(progressSeconds, safeDuration),
    );

    this.durationSeconds = safeDuration;

    // If a new interaction starts from 0, reset the visual progress.
    if (clampedProgress < this.displayedProgressSeconds) {
      this.displayedProgressSeconds = clampedProgress;
    }

    // Predict the next 1-second update so the bar moves smoothly
    // while your outpost logic still only updates once per second.
    this.targetProgressSeconds = Math.min(
      clampedProgress + OutpostInteractionProgressUI.expectedUpdateSeconds,
      safeDuration,
    );

    this.render(this.displayedProgressSeconds);
    this.startSmoothLoop();
  }

  private startSmoothLoop(): void {
    if (this.smoothLoopRunning) return;

    this.smoothLoopVersion++;
    const loopVersion = this.smoothLoopVersion;

    this.smoothLoopRunning = true;
    void this.runSmoothLoop(loopVersion);
  }

  private async runSmoothLoop(loopVersion: number): Promise<void> {
    while (
      this.visibleValue &&
      loopVersion === this.smoothLoopVersion &&
      this.displayedProgressSeconds < this.targetProgressSeconds
    ) {
      this.displayedProgressSeconds = Math.min(
        this.displayedProgressSeconds +
          OutpostInteractionProgressUI.renderStepSeconds,
        this.targetProgressSeconds,
      );

      this.render(this.displayedProgressSeconds);

      await mod.Wait(OutpostInteractionProgressUI.renderStepSeconds);
    }

    if (loopVersion === this.smoothLoopVersion) {
      this.smoothLoopRunning = false;
    }
  }

  private render(progressSeconds: number): void {
    const clampedProgress = Math.max(
      0,
      Math.min(progressSeconds, this.durationSeconds),
    );

    const progressRatio = clampedProgress / this.durationSeconds;
    const fillWidth =
      OutpostInteractionProgressUI.layout.barWidth * progressRatio;

    this.fill.setSize({
      width: fillWidth,
      height: OutpostInteractionProgressUI.layout.barHeight,
    });

    const timeLeft = Math.max(
      0,
      Math.ceil(this.durationSeconds - clampedProgress),
    );

    if (this.lastRenderedTimeLeft !== timeLeft) {
      this.lastRenderedTimeLeft = timeLeft;
      this.timeText.setMessage(mod.Message("{}", timeLeft));
    }
  }

  public show(): void {
    this.visibleValue = true;

    this.root.show();
    this.fill.show();
    this.timeText.show();

    this.startSmoothLoop();
  }

  public hide(): void {
    this.visibleValue = false;
    this.smoothLoopVersion++;
    this.smoothLoopRunning = false;

    this.root.hide();
    this.fill.hide();
    this.timeText.hide();
  }

  public destroy(): void {
    this.visibleValue = false;
    this.smoothLoopVersion++;
    this.smoothLoopRunning = false;

    this.root.destroy();
    OutpostInteractionProgressUI.instanceByPlayerId[this.playerId] = null;
  }
}
