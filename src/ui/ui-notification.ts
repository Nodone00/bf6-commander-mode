import { Teams } from "../teams/teams";
import { UI } from "./ui";
import { UITheme } from "./ui-theme";

export type UINotificationOptions = {
  duration?: number;
  teamId?: number;

  flag?: string;
  value?: number;
  value1?: number;
  value2?: number;
  value3?: number;

  player?: mod.Player;
};

export enum UINotificationNeutrality {
  Positive = "positive",
  Negative = "negative",
  Neutral = "neutral",
}

type UINotificationMessageValue = number | string | mod.Player;

type UINotificationMessageOptionKey =
  | "flag"
  | "value"
  | "value1"
  | "value2"
  | "value3"
  | "player";

type UINotificationMessageArg = {
  key: UINotificationMessageOptionKey;
  fallback?: UINotificationMessageValue;
  resolve?: (value: UINotificationMessageValue) => any;
};

type UINotificationFlag = "A" | "B" | "C" | "D" | "E";

const UINotificationFlagStringKeys: Record<UINotificationFlag, any> = {
  A: mod.stringkeys.score.flagA,
  B: mod.stringkeys.score.flagB,
  C: mod.stringkeys.score.flagC,
  D: mod.stringkeys.score.flagD,
  E: mod.stringkeys.score.flagE,
};

function ResolveNotificationFlagStringKey(
  value: string | number | mod.Player,
): any {
  if (value === "A") return UINotificationFlagStringKeys.A;
  if (value === "B") return UINotificationFlagStringKeys.B;
  if (value === "C") return UINotificationFlagStringKeys.C;
  if (value === "D") return UINotificationFlagStringKeys.D;
  if (value === "E") return UINotificationFlagStringKeys.E;

  return UINotificationFlagStringKeys.A;
}

type UINotificationDefinition = {
  stringkey: any;
  args?: UINotificationMessageArg[];
};

export enum UINotificationType {
  FriendlyAttackOrderCompleted = "friendlyAttackOrderCompleted",
  EnemyAttackOrderCompleted = "enemyAttackOrderCompleted",
  LowTickets = "lowTickets",
  MatchStarted = "matchStarted",
}

// Define the notification types and their corresponding string keys and arguments
const UINotificationDefinitions: Record<
  UINotificationType,
  UINotificationDefinition
> = {
  [UINotificationType.MatchStarted]: {
    stringkey: mod.stringkeys.uiNotification.matchStarted,
  },

  [UINotificationType.FriendlyAttackOrderCompleted]: {
    stringkey: mod.stringkeys.uiNotification.friendlyAttackOrderCompleted,
    args: [
      {
        key: "flag",
        fallback: "A",
        resolve: ResolveNotificationFlagStringKey,
      },
      {
        key: "value1",
        fallback: 0,
      },
    ],
  },

  [UINotificationType.EnemyAttackOrderCompleted]: {
    stringkey: mod.stringkeys.uiNotification.enemyAttackOrderCompleted,
    args: [
      {
        key: "flag",
        fallback: "A",
        resolve: ResolveNotificationFlagStringKey,
      },
      {
        key: "value1",
        fallback: 0,
      },
    ],
  },

  [UINotificationType.LowTickets]: {
    stringkey: mod.stringkeys.uiNotification.lowTickets,
  },
};

export class UINotification {
  private static readonly COLORS = UITheme.colors;
  private static readonly ALPHA = UITheme.alpha;
  private static readonly FONT_SIZE = UITheme.fontSize;

  private static readonly defaultDurationSeconds = 4;

  private static readonly maxBgAlpha = 0.82;
  private static readonly maxOutlineAlpha = 0.65;
  private static readonly minVisibleBgAlpha = 0.02;
  private static readonly minVisibleOutlineAlpha = 0.02;

  private static readonly layout = {
    x: 0,
    shownY: 190,
    hiddenY: 140,
    width: 520,
    height: 58,
  };

  private static readonly animation = {
    enterSeconds: 0.25,
    exitSeconds: 0.25,
    stepSeconds: 0.1,
  };

  private static readonly instanceByKey: Record<string, UINotification | null> =
    {};

  public readonly root: UI.Container;
  private readonly label: UI.Text;

  private runId = 0;

  private constructor(receiver?: UI.Receiver) {
    UITheme.Init();

    this.root = new UI.Container(
      {
        x: UINotification.layout.x,
        y: UINotification.layout.hiddenY,
        width: UINotification.layout.width,
        height: UINotification.layout.height,
        anchor: mod.UIAnchor.TopCenter,
        visible: false,
        bgFill: mod.UIBgFill.Solid,
        bgColor: UINotification.COLORS.BF.GREY_DARK,
        bgAlpha: UINotification.ALPHA.hidden,
        depth: mod.UIDepth.AboveGameUI,
        showOutline: true,
        outlineThickness: mod.UIBgFill.OutlineThin,
        outlineColor: UINotification.COLORS.BF.GREY_MID_LIGHT,
        outlineAlpha: UINotification.ALPHA.hidden,
      },
      receiver,
    );

    this.label = new UI.Text(
      {
        parent: this.root,
        x: 0,
        y: 0,
        width: UINotification.layout.width,
        height: UINotification.layout.height,
        anchor: mod.UIAnchor.Center,
        visible: false,
        bgFill: mod.UIBgFill.None,
        message: mod.Message(""),
        textSize: UINotification.FONT_SIZE.smaller,
        textColor: UINotification.COLORS.WHITE,
        textAlpha: UINotification.ALPHA.hidden,
        textAnchor: mod.UIAnchor.Center,
        depth: mod.UIDepth.AboveGameUI,
      },
      receiver,
    );
  }

  public static New(
    type: UINotificationType,
    neutrality: UINotificationNeutrality,
    options?: UINotificationOptions,
  ): void {
    const instance = UINotification.GetOrCreate(options?.teamId);
    if (instance === null) return;

    const durationSeconds =
      options?.duration !== undefined && options.duration > 0
        ? options.duration
        : UINotification.defaultDurationSeconds;

    void instance.play(
      UINotification.GetMessage(type, options),
      durationSeconds,
      neutrality,
    );
  }

  public static Clear(teamId?: number): void {
    const key = UINotification.GetKey(teamId);
    if (key === null) return;

    const instance = UINotification.instanceByKey[key] ?? null;
    if (instance === null) return;

    instance.hideNow();
  }

  private static GetOrCreate(teamId?: number): UINotification | null {
    const key = UINotification.GetKey(teamId);
    if (key === null) return null;

    const existing = UINotification.instanceByKey[key] ?? null;
    if (existing !== null) return existing;

    const receiver = UINotification.GetReceiver(teamId);
    if (receiver === null) return null;

    const created = new UINotification(receiver);
    UINotification.instanceByKey[key] = created;

    return created;
  }

  private static GetKey(teamId?: number): string | null {
    if (teamId === undefined) return "global";
    if (!Teams.IsPlayableTeamId(teamId)) return null;

    return `team_${teamId}`;
  }

  private static GetReceiver(teamId?: number): UI.Receiver | undefined | null {
    if (teamId === undefined) return undefined;
    if (!Teams.IsPlayableTeamId(teamId)) return null;

    return mod.GetTeam(teamId);
  }

  private static GetMessage(
    type: UINotificationType,
    options?: UINotificationOptions,
  ): mod.Message {
    const definition = UINotificationDefinitions[type];

    if (definition.args === undefined || definition.args.length === 0) {
      return mod.Message(definition.stringkey);
    }

    const values = definition.args.map((arg) => {
      const optionValue = options?.[arg.key];
      const value = optionValue !== undefined ? optionValue : arg.fallback;

      if (value === undefined) return 0;

      if (arg.resolve !== undefined) {
        return arg.resolve(value);
      }

      return value;
    });

    if (values.length === 1) {
      return mod.Message(definition.stringkey, values[0]);
    }

    if (values.length === 2) {
      return mod.Message(definition.stringkey, values[0], values[1]);
    }

    return mod.Message(definition.stringkey, values[0], values[1], values[2]);
  }

  private async play(
    message: mod.Message,
    durationSeconds: number,
    neutrality: UINotificationNeutrality,
  ): Promise<void> {
    const currentRunId = ++this.runId;

    let borderColor = UINotification.COLORS.BF.GREY_MID_LIGHT;

    switch (neutrality) {
      case UINotificationNeutrality.Positive:
        borderColor = UINotification.COLORS.BF.BLUE_BRIGHT;
        break;
      case UINotificationNeutrality.Negative:
        borderColor = UINotification.COLORS.BF.RED_BRIGHT;
        break;
      case UINotificationNeutrality.Neutral:
        borderColor = UINotification.COLORS.BF.GREY_MID_LIGHT;
        break;
    }

    this.root.setBgFill(mod.UIBgFill.Solid);
    this.root.setBgColor(UINotification.COLORS.BF.GREY_DARK);
    this.root.setOutlineColor(borderColor);
    this.label.setMessage(message);

    this.applyAnimationState(
      UINotification.minVisibleBgAlpha,
      UINotification.layout.hiddenY,
    );

    this.root.show();
    this.label.show();

    await mod.Wait(0.05);

    await this.animate(
      currentRunId,
      UINotification.layout.hiddenY,
      UINotification.layout.shownY,
      UINotification.minVisibleBgAlpha,
      1,
      UINotification.animation.enterSeconds,
    );

    if (currentRunId !== this.runId) return;

    const holdSeconds = Math.max(
      0,
      durationSeconds -
        UINotification.animation.enterSeconds -
        UINotification.animation.exitSeconds,
    );

    await mod.Wait(holdSeconds);

    if (currentRunId !== this.runId) return;

    await this.animate(
      currentRunId,
      UINotification.layout.shownY,
      UINotification.layout.hiddenY,
      1,
      UINotification.minVisibleBgAlpha,
      UINotification.animation.exitSeconds,
    );

    if (currentRunId !== this.runId) return;

    this.applyAnimationState(0, UINotification.layout.hiddenY);
    this.root.hide();
    this.label.hide();
  }

  private hideNow(): void {
    this.runId += 1;
    this.applyAnimationState(0, UINotification.layout.hiddenY);
    this.root.hide();
    this.label.hide();
  }

  private async animate(
    currentRunId: number,
    fromY: number,
    toY: number,
    fromAlpha: number,
    toAlpha: number,
    durationSeconds: number,
  ): Promise<void> {
    let elapsed = 0;

    while (elapsed < durationSeconds) {
      if (currentRunId !== this.runId) return;

      const t = UINotification.EaseOutCubic(elapsed / durationSeconds);
      const y = fromY + (toY - fromY) * t;
      const alpha = fromAlpha + (toAlpha - fromAlpha) * t;

      this.applyAnimationState(alpha, y);

      await mod.Wait(UINotification.animation.stepSeconds);
      elapsed += UINotification.animation.stepSeconds;
    }

    if (currentRunId !== this.runId) return;

    this.applyAnimationState(toAlpha, toY);
  }

  private applyAnimationState(alpha: number, y: number): void {
    const clampedAlpha = UINotification.Clamp01(alpha);

    this.root.setPosition({
      x: UINotification.layout.x,
      y,
    });

    const bgAlpha =
      clampedAlpha <= 0
        ? 0
        : Math.max(
            UINotification.minVisibleBgAlpha,
            UINotification.maxBgAlpha * clampedAlpha,
          );

    const outlineAlpha =
      clampedAlpha <= 0
        ? 0
        : Math.max(
            UINotification.minVisibleOutlineAlpha,
            UINotification.maxOutlineAlpha * clampedAlpha,
          );

    this.root.setBgAlpha(bgAlpha);
    this.root.setOutlineAlpha(outlineAlpha);
    this.label.setTextAlpha(clampedAlpha);
  }

  private static EaseOutCubic(value: number): number {
    const t = UINotification.Clamp01(value);
    return 1 - Math.pow(1 - t, 3);
  }

  private static Clamp01(value: number): number {
    return Math.max(0, Math.min(1, value));
  }
}
