import { UI } from "./ui";
import { UITheme } from "./ui-theme";

export class GameStartTimerUI {
  private static readonly COLORS = UITheme.colors;
  private static readonly ALPHA = UITheme.alpha;
  private static readonly FONT_SIZE = UITheme.fontSize;

  private static instance: GameStartTimerUI | null = null;

  private static readonly layout = {
    rootX: 0,
    rootY: -240,
    rootWidth: 4000,
    rootHeight: 160,

    titleY: 25,
    titleHeight: 36,

    secondsStartY: 50,
    secondsEndY: 55,
    secondsHeight: 90,
  };

  private static readonly animation = {
    durationSeconds: 0.25,
    stepSeconds: 0.05,
  };

  public readonly root: UI.Container;

  private readonly titleText: UI.Text;
  private readonly secondsText: UI.Text;

  private visibleValue = false;
  private animationRunId = 0;
  private lastRenderedSecond = -1;

  private constructor() {
    UITheme.Init();

    this.root = new UI.Container({
      x: GameStartTimerUI.layout.rootX,
      y: GameStartTimerUI.layout.rootY,
      width: GameStartTimerUI.layout.rootWidth,
      height: GameStartTimerUI.layout.rootHeight,
      anchor: mod.UIAnchor.Center,
      visible: false,
      bgFill: mod.UIBgFill.Blur,
      bgAlpha: 1,
      depth: mod.UIDepth.AboveGameUI,
      showOutline: true,
      outlineThickness: mod.UIBgFill.OutlineThin,
      outlineColor: GameStartTimerUI.COLORS.BF.GREY_MID,
      outlineAlpha: 0.65,
    });

    this.titleText = new UI.Text({
      parent: this.root,
      x: 0,
      y: GameStartTimerUI.layout.titleY,
      width: GameStartTimerUI.layout.rootWidth,
      height: GameStartTimerUI.layout.titleHeight,
      anchor: mod.UIAnchor.TopCenter,
      visible: false,
      bgFill: mod.UIBgFill.None,
      message: mod.Message(mod.stringkeys.gameStartTimer.title),
      textSize: GameStartTimerUI.FONT_SIZE.smallest,
      textColor: GameStartTimerUI.COLORS.WHITE,
      textAlpha: GameStartTimerUI.ALPHA.high,
      textAnchor: mod.UIAnchor.Center,
      depth: mod.UIDepth.AboveGameUI,
    });

    this.secondsText = new UI.Text({
      parent: this.root,
      x: 0,
      y: GameStartTimerUI.layout.secondsEndY,
      width: GameStartTimerUI.layout.rootWidth,
      height: GameStartTimerUI.layout.secondsHeight,
      anchor: mod.UIAnchor.TopCenter,
      visible: false,
      bgFill: mod.UIBgFill.None,
      message: mod.Message(""),
      textSize: GameStartTimerUI.FONT_SIZE.largest,
      textColor: GameStartTimerUI.COLORS.WHITE,
      textAlpha: GameStartTimerUI.ALPHA.hidden,
      textAnchor: mod.UIAnchor.Center,
      depth: mod.UIDepth.AboveGameUI,
    });
  }

  public static ShowOrCreate(): GameStartTimerUI {
    if (GameStartTimerUI.instance !== null) {
      GameStartTimerUI.instance.show();
      return GameStartTimerUI.instance;
    }

    const created = new GameStartTimerUI();
    GameStartTimerUI.instance = created;
    created.show();

    return created;
  }

  public static Update(secondsLeft: number): void {
    const instance = GameStartTimerUI.ShowOrCreate();
    instance.setSeconds(secondsLeft);
  }

  public static Hide(): void {
    GameStartTimerUI.instance?.hide();
  }

  public static Destroy(): void {
    if (GameStartTimerUI.instance === null) return;

    GameStartTimerUI.instance.destroy();
    GameStartTimerUI.instance = null;
  }

  private show(): void {
    if (this.visibleValue) return;

    this.visibleValue = true;
    this.root.show();
    this.titleText.show();
    this.secondsText.show();
  }

  private hide(): void {
    if (!this.visibleValue) return;

    this.visibleValue = false;
    this.animationRunId += 1;

    this.root.hide();
    this.titleText.hide();
    this.secondsText.hide();

    this.secondsText.setTextAlpha(GameStartTimerUI.ALPHA.hidden);
  }

  private destroy(): void {
    this.animationRunId += 1;
    this.root.destroy();
  }

  private setSeconds(secondsLeft: number): void {
    const wholeSecond = Math.ceil(Math.max(0, secondsLeft));

    if (this.lastRenderedSecond === wholeSecond) return;
    this.lastRenderedSecond = wholeSecond;

    if (secondsLeft === 0) {
      this.titleText.hide();
    }

    this.secondsText.setMessage(
      GameStartTimerUI.GetSecondsMessage(wholeSecond),
    );

    if (secondsLeft <= 0) {
      this.secondsText.setPosition({
        x: 0,
        y:
          GameStartTimerUI.layout.rootHeight / 2 -
          GameStartTimerUI.layout.secondsHeight / 2,
      });
      return;
    }

    void this.animateSecondText(++this.animationRunId);
  }

  private async animateSecondText(runId: number): Promise<void> {
    this.secondsText.setPosition({
      x: 0,
      y: GameStartTimerUI.layout.secondsStartY,
    });

    this.secondsText.setTextAlpha(GameStartTimerUI.ALPHA.hidden);

    let elapsed = 0;

    while (elapsed < GameStartTimerUI.animation.durationSeconds) {
      if (runId !== this.animationRunId) return;
      if (!this.visibleValue) return;

      const t = GameStartTimerUI.EaseOutCubic(
        elapsed / GameStartTimerUI.animation.durationSeconds,
      );

      const y =
        GameStartTimerUI.layout.secondsStartY +
        (GameStartTimerUI.layout.secondsEndY -
          GameStartTimerUI.layout.secondsStartY) *
          t;

      this.secondsText.setPosition({
        x: 0,
        y,
      });

      this.secondsText.setTextAlpha(t);

      await mod.Wait(GameStartTimerUI.animation.stepSeconds);
      elapsed += GameStartTimerUI.animation.stepSeconds;
    }

    if (runId !== this.animationRunId) return;
    if (!this.visibleValue) return;

    this.secondsText.setPosition({
      x: 0,
      y: GameStartTimerUI.layout.secondsEndY,
    });

    this.secondsText.setTextAlpha(GameStartTimerUI.ALPHA.full);
  }

  private static GetSecondsMessage(secondsLeft: number): mod.Message {
    if (secondsLeft <= 0) {
      return mod.Message(mod.stringkeys.gameStartTimer.starting);
    }

    return mod.Message(mod.stringkeys.gameStartTimer.seconds, secondsLeft);
  }

  private static EaseOutCubic(value: number): number {
    const t = GameStartTimerUI.Clamp01(value);
    return 1 - Math.pow(1 - t, 3);
  }

  private static Clamp01(value: number): number {
    return Math.max(0, Math.min(1, value));
  }
}
