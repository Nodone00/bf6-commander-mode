import { UI } from "./ui";
import { UITheme } from "./ui-theme";
import { Teams } from "../teams/teams";

export enum ObjectiveFlagShapeType {
  Circle = "circle",
  Square = "square",
}

export namespace UIComponents_Commander {
  const COLORS = UITheme.colors;
  const ALPHA = UITheme.alpha;
  const FONT_SIZE = UITheme.fontSize;

  export interface ProgressBarButtonParams {
    parent?: UI.UIParent;
    name?: string;

    x: number;
    y: number;
    width: number;
    height: number;

    anchor?: mod.UIAnchor;
    visible?: boolean;
    depth?: mod.UIDepth;

    progress?: number; // 0 to 1

    label: mod.Message;
    textSize?: number;
    textColor?: mod.Vector;
    textAlpha?: number;

    bgColor?: mod.Vector;
    bgAlpha?: number;

    fillColor?: mod.Vector;
    fillAlpha?: number;

    outlineColor?: mod.Vector;
    outlineAlpha?: number;

    buttonEnabled?: boolean;
    disabledOnClick?: boolean;
    onClick?: (player: mod.Player) => Promise<void>;
  }

  export class ProgressBarButton {
    /*Usage:
    const artilleryButton = new UIComponents_Commander.ProgressBarButton(
    {
        parent: root,
        name: "artillery_button",
        x: 0,
        y: 80,
        width: 260,
        height: 42,
        label: mod.Message("ARTILLERY"),
        progress: 0.35,
        onClick: async (btnPlayer: mod.Player): Promise<void> => {
            // Open artillery targeting mode.
        },
    },
    player,
    );*/

    public readonly root: UI.Container;
    public readonly fill: UI.Container;
    public readonly button: UI.Button;

    private readonly width: number;
    private readonly height: number;
    private progressValue: number;

    public constructor(params: ProgressBarButtonParams, receiver?: mod.Player) {
      this.width = params.width;
      this.height = params.height;
      this.progressValue = ProgressBarButton.Clamp01(params.progress ?? 0);

      this.root = new UI.Container(
        {
          parent: params.parent,
          name: params.name,
          x: params.x,
          y: params.y,
          width: params.width,
          height: params.height,
          anchor: params.anchor ?? mod.UIAnchor.Center,
          visible: params.visible ?? true,
          depth: params.depth ?? mod.UIDepth.AboveGameUI,
          bgFill: mod.UIBgFill.Solid,
          bgColor: params.bgColor ?? COLORS.BF.GREY_DARK,
          bgAlpha: params.bgAlpha ?? 0.75,
          showOutline: true,
          outlineColor: params.outlineColor ?? COLORS.BF.BLUE_BRIGHT,
          outlineAlpha: params.outlineAlpha ?? 0.5,
        },
        receiver,
      );

      this.fill = new UI.Container(
        {
          parent: this.root,
          name: params.name ? `${params.name}_fill` : "progress_fill",
          x: -params.width / 2,
          y: 0,
          width: params.width * this.progressValue,
          height: params.height,
          anchor: mod.UIAnchor.CenterLeft,
          visible: params.visible ?? true,
          depth: params.depth ?? mod.UIDepth.AboveGameUI,
          bgFill: mod.UIBgFill.Solid,
          bgColor: params.fillColor ?? COLORS.BF.BLUE_BRIGHT,
          bgAlpha: params.fillAlpha ?? 0.45,
        },
        receiver,
      );

      this.button = new UI.Button(
        {
          parent: this.root,
          name: params.name ? `${params.name}_button` : "progress_button",
          x: 0,
          y: 0,
          width: params.width,
          height: params.height,
          anchor: mod.UIAnchor.Center,
          visible: params.visible ?? true,
          depth: params.depth ?? mod.UIDepth.AboveGameUI,

          bgFill: mod.UIBgFill.Solid,
          bgAlpha: 0,

          buttonEnabled: params.buttonEnabled ?? true,
          disabledOnClick: params.disabledOnClick ?? true,
          onClick: params.onClick,

          baseColor: COLORS.WHITE,
          baseAlpha: 0.05,
          hoverColor: COLORS.WHITE,
          hoverAlpha: 0.15,
          pressedColor: COLORS.WHITE,
          pressedAlpha: 0.25,
          focusedColor: COLORS.WHITE,
          focusedAlpha: 0.15,
          disabledColor: COLORS.GREY,
          disabledAlpha: 0.1,

          label: {
            message: params.label,
            textSize: params.textSize ?? 24,
            textColor: params.textColor ?? COLORS.WHITE,
            textAlpha: params.textAlpha ?? 1,
            textAnchor: mod.UIAnchor.Center,
          },
        },
        receiver,
      );
    }

    public setProgress(value: number): this {
      this.progressValue = ProgressBarButton.Clamp01(value);

      this.fill.setSize({
        width: this.width * this.progressValue,
        height: this.height,
      });

      return this;
    }

    public getProgress(): number {
      return this.progressValue;
    }

    public setLabel(value: mod.Message): this {
      this.button.setLabelMessage(value);
      return this;
    }

    public setEnabled(value: boolean): this {
      this.button.setEnabled(value);
      return this;
    }

    public show(): this {
      this.root.show();
      this.fill.show();
      this.button.show();
      return this;
    }

    public hide(): this {
      this.root.hide();
      this.fill.hide();
      this.button.hide();
      return this;
    }

    public destroy(): void {
      this.root.destroy();
    }

    private static Clamp01(value: number): number {
      return Math.max(0, Math.min(1, value));
    }
  }
}

export namespace UIComponents_Score {
  export interface ObjectiveFlagParams {
    teamId: number;

    parent?: UI.UIParent;
    name?: string;

    x: number;
    y: number;

    anchor?: mod.UIAnchor;
    visible?: boolean;
    depth?: mod.UIDepth;

    shape: ObjectiveFlagShapeType;
    letter: string;

    circleColor?: mod.Vector;
    circleAlpha?: number;

    shadowColor?: mod.Vector;
    shadowAlpha?: number;

    squareColor?: mod.Vector;
    squareAlpha?: number;

    outlineColor?: mod.Vector;
    outlineAlpha?: number;

    textColor?: mod.Vector;
    textAlpha?: number;
    textSize?: number;
  }

  const COLORS = UITheme.colors;

  export class ObjectiveFlag {
    private static objectiveFlags: ObjectiveFlag[] = [];
    private static objectiveFlagsByKey: Record<string, ObjectiveFlag> = {};
    private static objectiveFlagsByLetter: Record<string, ObjectiveFlag[]> = {};

    public readonly teamId: number;

    public readonly root: UI.Container;
    public readonly label: UI.Text;

    private readonly square: UI.Container;
    private readonly outerCircle: UI.Text;
    private readonly innerCircle: UI.Text;

    public readonly x: number;
    public readonly y: number;
    public readonly anchor: mod.UIAnchor;

    private letterValue: string;
    private shapeValue: ObjectiveFlagShapeType;
    private visibleValue: boolean;

    private static rootSize = 45;

    private normalSquareBgColor: mod.Vector = COLORS.BF.BLUE_DARK;
    private normalInnerCircleColor: mod.Vector = COLORS.BLACK;

    public constructor(params: ObjectiveFlagParams, receiver?: mod.Player) {
      this.teamId = params.teamId;
      this.x = params.x;
      this.y = params.y;
      this.anchor = params.anchor ?? mod.UIAnchor.Center;
      this.letterValue = params.letter;
      this.shapeValue = params.shape;
      this.visibleValue = params.visible ?? true;

      const depth = params.depth ?? mod.UIDepth.AboveGameUI;
      const isCircle = params.shape === ObjectiveFlagShapeType.Circle;
      const isSquare = params.shape === ObjectiveFlagShapeType.Square;

      this.root = new UI.Container(
        {
          parent: params.parent,
          name: params.name,
          x: params.x,
          y: params.y,
          width: ObjectiveFlag.rootSize,
          height: ObjectiveFlag.rootSize,
          anchor: this.anchor,
          bgFill: mod.UIBgFill.None,
          depth: depth,
          showOutline: false,
          visible: this.visibleValue,
        },
        receiver,
      );

      this.square = new UI.Container(
        {
          parent: this.root,
          name: params.name ? `${params.name}_square` : "score_square",
          x: 0,
          y: 0,
          width: 32,
          height: 32,
          anchor: mod.UIAnchor.Center,
          bgFill: mod.UIBgFill.Solid,
          bgColor: params.squareColor ?? COLORS.BF.BLUE_DARK,
          bgAlpha: params.squareAlpha ?? 0.6,
          depth: depth,
          showOutline: true,
          outlineColor: params.outlineColor ?? COLORS.BF.BLUE_BRIGHT,
          outlineAlpha: params.outlineAlpha ?? 0.8,
          visible: this.visibleValue && isSquare,
        },
        receiver,
      );

      this.outerCircle = new UI.Text(
        {
          parent: this.root,
          name: params.name
            ? `${params.name}_outer_circle`
            : "score_outer_circle",
          x: 0,
          y: 0,
          width: ObjectiveFlag.rootSize,
          height: ObjectiveFlag.rootSize,
          anchor: mod.UIAnchor.Center,
          textSize: 40,
          textAlpha: params.circleAlpha ?? 0.5,
          textColor: params.circleColor ?? COLORS.BF.BLUE_BRIGHT,
          textAnchor: mod.UIAnchor.Center,
          message: mod.Message(mod.stringkeys.score.circle),
          visible: this.visibleValue && isCircle,
          depth: depth,
        },
        receiver,
      );

      this.innerCircle = new UI.Text(
        {
          parent: this.root,
          name: params.name
            ? `${params.name}_inner_circle`
            : "score_inner_circle",
          x: 0,
          y: 0,
          width: ObjectiveFlag.rootSize,
          height: ObjectiveFlag.rootSize,
          anchor: mod.UIAnchor.Center,
          textSize: 36,
          textAlpha: params.shadowAlpha ?? 0.5,
          textColor: params.shadowColor ?? COLORS.BLACK,
          textAnchor: mod.UIAnchor.Center,
          message: mod.Message(mod.stringkeys.score.circle),
          visible: this.visibleValue && isCircle,
          depth: depth,
        },
        receiver,
      );

      this.label = new UI.Text(
        {
          parent: this.root,
          name: params.name ? `${params.name}_label` : "score_objective_label",
          x: 0,
          y: 0,
          width: ObjectiveFlag.rootSize,
          height: ObjectiveFlag.rootSize,
          anchor: mod.UIAnchor.Center,
          textAnchor: mod.UIAnchor.Center,
          textSize: 22,
          textAlpha: params.textAlpha ?? 1,
          textColor: params.textColor ?? COLORS.WHITE,
          message: UIComponents_Score.ObjectiveFlag.GetMessageForLetter(
            params.letter,
          ),
          visible: this.visibleValue,
          depth: depth,
        },
        receiver,
      );

      ObjectiveFlag.objectiveFlags.push(this);
      ObjectiveFlag.objectiveFlagsByKey[
        ObjectiveFlag.GetRegistryKey(params.letter, params.teamId)
      ] = this;

      if (ObjectiveFlag.objectiveFlagsByLetter[params.letter] === undefined) {
        ObjectiveFlag.objectiveFlagsByLetter[params.letter] = [];
      }

      ObjectiveFlag.objectiveFlagsByLetter[params.letter].push(this);
    }

    private static GetRegistryKey(letter: string, teamId: number): string {
      return `${teamId}:${letter}`;
    }

    public static ResetRegistry(): void {
      ObjectiveFlag.objectiveFlags.length = 0;
      ObjectiveFlag.objectiveFlagsByKey = {};
      ObjectiveFlag.objectiveFlagsByLetter = {};
    }

    private static GetMessageForLetter(letter: string): mod.Message {
      switch (letter) {
        case "A":
          return mod.Message(mod.stringkeys.score.flagA);
        case "B":
          return mod.Message(mod.stringkeys.score.flagB);
        case "C":
          return mod.Message(mod.stringkeys.score.flagC);
        case "D":
          return mod.Message(mod.stringkeys.score.flagD);
        case "E":
          return mod.Message(mod.stringkeys.score.flagE);
        default:
          return mod.Message(mod.stringkeys.score.flagA);
      }
    }

    public setShape(value: ObjectiveFlagShapeType): this {
      if (this.shapeValue === value) return this;

      this.shapeValue = value;
      this.applyShapeVisibility();

      return this;
    }

    public getShape(): ObjectiveFlagShapeType {
      return this.shapeValue;
    }

    public setLetter(value: string): this {
      this.letterValue = value;
      this.label.setMessage(mod.Message(mod.stringkeys.score.flag + value));
      return this;
    }

    public getLetter(): string {
      return this.letterValue;
    }

    public show(): this {
      this.visibleValue = true;

      this.root.show();
      this.label.show();
      this.applyShapeVisibility();

      return this;
    }

    public hide(): this {
      this.visibleValue = false;

      this.root.hide();
      this.square.hide();
      this.outerCircle.hide();
      this.innerCircle.hide();
      this.label.hide();

      return this;
    }

    public async dimOutline(): Promise<void> {
      await this.animateOutlineAlpha([0.5, 0.1], [0.5, 0.1], [1, 0.1]);
    }

    public async undimOutline(): Promise<void> {
      await this.animateOutlineAlpha([0.1, 0.5], [0.1, 0.5], [0.1, 1]);
    }

    private static readonly dimTransitionDuration = 0.25;
    private static readonly dimTransitionStep = 0.1;

    private dimTransitionId = 0;

    private async animateOutlineAlpha(
      squareOutlineAlpha: [number, number],
      circleAlpha: [number, number],
      labelAlpha: [number, number],
    ): Promise<void> {
      const transitionId = ++this.dimTransitionId;

      const duration = ObjectiveFlag.dimTransitionDuration;
      const step = ObjectiveFlag.dimTransitionStep;

      let elapsed = 0;

      while (elapsed < duration) {
        if (transitionId !== this.dimTransitionId) return;

        const t = elapsed / duration;

        this.square.setOutlineAlpha(
          squareOutlineAlpha[0] +
            (squareOutlineAlpha[1] - squareOutlineAlpha[0]) * t,
        );

        this.outerCircle.setTextAlpha(
          circleAlpha[0] + (circleAlpha[1] - circleAlpha[0]) * t,
        );

        this.label.setTextAlpha(
          labelAlpha[0] + (labelAlpha[1] - labelAlpha[0]) * t,
        );

        await mod.Wait(step);
        elapsed += step;
      }

      if (transitionId !== this.dimTransitionId) return;

      this.square.setOutlineAlpha(squareOutlineAlpha[1]);
      this.outerCircle.setTextAlpha(circleAlpha[1]);
      this.label.setTextAlpha(labelAlpha[1]);
    }

    public async flashCaptured(): Promise<void> {
      const normalSquareBgColor = this.normalSquareBgColor;
      const normalInnerCircleColor = this.normalInnerCircleColor;

      await this.animateFillFlash(
        [normalSquareBgColor, COLORS.WHITE],
        [normalInnerCircleColor, COLORS.WHITE],
        0.2,
      );

      await this.animateFillFlash(
        [COLORS.WHITE, normalSquareBgColor],
        [COLORS.WHITE, normalInnerCircleColor],
        1,
      );
    }

    private flashTransitionId = 0;

    private async animateFillFlash(
      squareBgColor: [mod.Vector, mod.Vector],
      innerCircleColor: [mod.Vector, mod.Vector],
      duration: number,
    ): Promise<void> {
      const transitionId = ++this.flashTransitionId;
      const step = 0.033;

      let elapsed = 0;

      while (elapsed < duration) {
        if (transitionId !== this.flashTransitionId) return;

        const t = elapsed / duration;

        this.square.setBgColor(
          ObjectiveFlag.LerpColor(squareBgColor[0], squareBgColor[1], t),
        );

        this.innerCircle.setTextColor(
          ObjectiveFlag.LerpColor(innerCircleColor[0], innerCircleColor[1], t),
        );

        await mod.Wait(step);
        elapsed += step;
      }

      if (transitionId !== this.flashTransitionId) return;

      this.square.setBgColor(squareBgColor[1]);
      this.innerCircle.setTextColor(innerCircleColor[1]);
    }

    private static LerpColor(
      from: mod.Vector,
      to: mod.Vector,
      t: number,
    ): mod.Vector {
      const clampedT = Math.max(0, Math.min(1, t));

      return mod.CreateVector(
        mod.XComponentOf(from) +
          (mod.XComponentOf(to) - mod.XComponentOf(from)) * clampedT,
        mod.YComponentOf(from) +
          (mod.YComponentOf(to) - mod.YComponentOf(from)) * clampedT,
        mod.ZComponentOf(from) +
          (mod.ZComponentOf(to) - mod.ZComponentOf(from)) * clampedT,
      );
    }

    public static GetObjectiveFlagsByLetter(
      letter: string,
    ): readonly ObjectiveFlag[] {
      return ObjectiveFlag.objectiveFlagsByLetter[letter] ?? [];
    }

    public static GetObjectiveFlagByLetterAndTeamId(
      letter: string,
      teamId: number,
    ): ObjectiveFlag | null {
      return (
        ObjectiveFlag.objectiveFlagsByKey[
          ObjectiveFlag.GetRegistryKey(letter, teamId)
        ] ?? null
      );
    }

    public static UpdateLayout(): void {
      ObjectiveFlag.UpdateLayoutForTeam(Teams.Team1Id);
      ObjectiveFlag.UpdateLayoutForTeam(Teams.Team2Id);
    }

    private static UpdateLayoutForTeam(teamId: number): void {
      const flags: ObjectiveFlag[] = [];

      for (const flag of ObjectiveFlag.objectiveFlags) {
        if (flag.teamId === teamId) {
          flags.push(flag);
        }
      }

      const flagCount = flags.length;
      if (flagCount === 0) return;

      const flagSpacing = ObjectiveFlag.rootSize;
      const startX = -((flagCount - 1) * flagSpacing) / 2;

      for (let i = 0; i < flagCount; i++) {
        const xPos = startX + i * flagSpacing;

        flags[i].root.setPosition({
          x: xPos,
          y: flags[i].y,
        });
      }
    }

    public applyOwnerState(ownerId: number): this {
      if (ownerId === Teams.NeutralId) {
        this.setShape(ObjectiveFlagShapeType.Square);

        this.normalSquareBgColor = COLORS.BF.GREY_DARK;
        this.normalInnerCircleColor = COLORS.BLACK;

        this.square.setBgColor(COLORS.BF.GREY_MID);
        this.square.setOutlineColor(COLORS.BF.GREY_MID_LIGHT);
        this.outerCircle.setTextColor(COLORS.BF.GREY_MID_LIGHT);
        this.label.setTextColor(COLORS.WHITE);

        return this;
      }

      if (ownerId === this.teamId) {
        this.setShape(ObjectiveFlagShapeType.Circle);

        this.normalSquareBgColor = COLORS.BF.BLUE_DARK;
        this.normalInnerCircleColor = COLORS.BLACK;

        this.square.setBgColor(COLORS.BF.BLUE_DARK);
        this.square.setOutlineColor(COLORS.BF.BLUE_BRIGHT);
        this.outerCircle.setTextColor(COLORS.BF.BLUE_BRIGHT);
        this.label.setTextColor(COLORS.BF.BLUE_BRIGHT);

        return this;
      }

      this.setShape(ObjectiveFlagShapeType.Square);

      this.normalSquareBgColor = COLORS.BF.RED_DARK;
      this.normalInnerCircleColor = COLORS.BLACK;

      this.square.setBgColor(COLORS.BF.RED_DARK);
      this.square.setOutlineColor(COLORS.BF.RED_BRIGHT);
      this.outerCircle.setTextColor(COLORS.BF.RED_BRIGHT);
      this.label.setTextColor(COLORS.BF.RED_BRIGHT);

      return this;
    }

    public destroy(): void {
      this.root.destroy();
    }

    private applyShapeVisibility(): void {
      if (!this.visibleValue) {
        this.square.hide();
        this.outerCircle.hide();
        this.innerCircle.hide();
        return;
      }

      if (this.shapeValue === ObjectiveFlagShapeType.Circle) {
        this.square.hide();
        this.outerCircle.show();
        this.innerCircle.show();
        return;
      }

      this.outerCircle.hide();
      this.innerCircle.hide();
      this.square.show();
    }
  }
}

export namespace UIComponents_CaptureArea {
  export interface CaptureAreaFlagParams {
    teamId: number;
    letter: string;
    name?: string;
    visible?: boolean;
    depth?: mod.UIDepth;
  }

  export class Flag {
    public readonly teamId: number;
    public readonly root: UI.Container;
    public readonly letterLabel: UI.Text;
    public readonly stateLabel: UI.Text;

    private readonly square: UI.Container;
    private readonly outerCircle: UI.Text;
    private readonly innerCircle: UI.Text;

    private readonly captureProgressFill: UI.Container;

    private letterValue: string;
    private shapeValue: ObjectiveFlagShapeType;
    private visibleValue: boolean;
    private stateLabelVisibleValue = false;

    private lastRenderedProgressHeight = -1;
    private lastRenderedIsActivelyCapturing = false;
    private lastRenderedOwnerId = -1;

    private static readonly rootSize = 100;
    private static readonly squareSize = 60;
    private static readonly outerCircleSize = 72;
    private static readonly innerCircleSize = 66;
    private static readonly letterLabelSize = 36;
    private static readonly stateLabelSize = 16;

    private normalSquareBgColor: mod.Vector = UITheme.colors.BF.BLUE_DARK;
    private normalInnerCircleColor: mod.Vector = UITheme.colors.BLACK;

    public constructor(params: CaptureAreaFlagParams, receiver: mod.Player) {
      this.teamId = params.teamId;
      this.letterValue = params.letter;
      this.shapeValue = ObjectiveFlagShapeType.Square;
      this.visibleValue = params.visible ?? false;

      const depth = params.depth ?? mod.UIDepth.AboveGameUI;

      this.root = new UI.Container(
        {
          name: params.name ?? "capture_area_flag_root",
          x: 0,
          y: 110,
          width: Flag.rootSize,
          height: Flag.rootSize,
          anchor: mod.UIAnchor.TopCenter,
          bgFill: mod.UIBgFill.None,
          depth: depth,
          showOutline: false,
          visible: this.visibleValue,
        },
        receiver,
      );

      this.square = new UI.Container(
        {
          parent: this.root,
          name: params.name ? `${params.name}_square` : "capture_area_square",
          x: 0,
          y: 0,
          width: Flag.squareSize,
          height: Flag.squareSize,
          anchor: mod.UIAnchor.Center,
          bgFill: mod.UIBgFill.Solid,
          bgColor: UITheme.colors.BF.GREY_MID,
          bgAlpha: 0.7,
          depth: depth,
          showOutline: true,
          outlineThickness: mod.UIBgFill.OutlineThin,
          outlineColor: UITheme.colors.BF.GREY_MID_LIGHT,
          outlineAlpha: 0.9,
          visible: this.visibleValue,
        },
        receiver,
      );

      this.captureProgressFill = new UI.Container(
        {
          parent: this.square,
          name: params.name
            ? `${params.name}_capture_progress_fill`
            : "capture_area_progress_fill",
          x: 0,
          y: 0,
          width: Flag.squareSize,
          height: 0,
          anchor: mod.UIAnchor.BottomCenter,
          bgFill: mod.UIBgFill.Solid,
          bgColor: UITheme.colors.WHITE,
          bgAlpha: 0.6,
          depth: depth,
          showOutline: false,
          visible: false,
        },
        receiver,
      );

      this.outerCircle = new UI.Text(
        {
          parent: this.root,
          name: params.name
            ? `${params.name}_outer_circle`
            : "capture_area_outer_circle",
          x: 0,
          y: 0,
          width: Flag.rootSize,
          height: Flag.rootSize,
          anchor: mod.UIAnchor.Center,
          textSize: Flag.outerCircleSize,
          textAlpha: 0.55,
          textColor: UITheme.colors.BF.BLUE_BRIGHT,
          textAnchor: mod.UIAnchor.Center,
          message: mod.Message(mod.stringkeys.score.circle),
          visible: false,
          depth: depth,
        },
        receiver,
      );

      this.innerCircle = new UI.Text(
        {
          parent: this.root,
          name: params.name
            ? `${params.name}_inner_circle`
            : "capture_area_inner_circle",
          x: 0,
          y: 0,
          width: Flag.rootSize,
          height: Flag.rootSize,
          anchor: mod.UIAnchor.Center,
          textSize: Flag.innerCircleSize,
          textAlpha: 0.55,
          textColor: UITheme.colors.BLACK,
          textAnchor: mod.UIAnchor.Center,
          message: mod.Message(mod.stringkeys.score.circle),
          visible: false,
          depth: depth,
        },
        receiver,
      );

      this.letterLabel = new UI.Text(
        {
          parent: this.root,
          name: params.name ? `${params.name}_label` : "capture_area_label",
          x: 0,
          y: 0,
          width: Flag.rootSize,
          height: Flag.rootSize,
          anchor: mod.UIAnchor.Center,
          textAnchor: mod.UIAnchor.Center,
          textSize: Flag.letterLabelSize,
          textAlpha: 1,
          textColor: UITheme.colors.WHITE,
          message: Flag.GetMessageForLetter(params.letter),
          visible: this.visibleValue,
          depth: depth,
        },
        receiver,
      );

      this.stateLabel = new UI.Text(
        {
          parent: this.root,
          name: params.name
            ? `${params.name}_state_label`
            : "capture_area_state_label",
          x: 0,
          y: -8,
          width: 200,
          height: 30,
          anchor: mod.UIAnchor.BottomCenter,
          textAnchor: mod.UIAnchor.Center,
          textSize: Flag.stateLabelSize,
          textAlpha: 0.8,
          textColor: UITheme.colors.WHITE,
          message: mod.Message(mod.stringkeys.capturingState.capturing),
          visible: false,
          depth: depth,
        },
        receiver,
      );

      this.applyOwnerState(Teams.NeutralId);
      this.applyShapeVisibility();
    }

    private static GetMessageForLetter(letter: string): mod.Message {
      switch (letter) {
        case "A":
          return mod.Message(mod.stringkeys.score.flagA);
        case "B":
          return mod.Message(mod.stringkeys.score.flagB);
        case "C":
          return mod.Message(mod.stringkeys.score.flagC);
        case "D":
          return mod.Message(mod.stringkeys.score.flagD);
        case "E":
          return mod.Message(mod.stringkeys.score.flagE);
        default:
          return mod.Message(mod.stringkeys.score.flagA);
      }
    }

    public setLetter(value: string): this {
      if (this.letterValue === value) return this;

      this.letterValue = value;
      this.letterLabel.setMessage(Flag.GetMessageForLetter(value));

      return this;
    }

    public getLetter(): string {
      return this.letterValue;
    }

    public setShape(value: ObjectiveFlagShapeType): this {
      if (this.shapeValue === value) return this;

      this.shapeValue = value;
      this.applyShapeVisibility();

      return this;
    }

    public show(): this {
      this.visibleValue = true;

      this.root.show();
      this.letterLabel.show();
      this.applyShapeVisibility();
      this.setStateLabelVisible(this.stateLabelVisibleValue);

      return this;
    }

    public hide(): this {
      this.visibleValue = false;

      this.root.hide();
      this.square.hide();
      this.outerCircle.hide();
      this.innerCircle.hide();
      this.letterLabel.hide();
      this.stateLabel.hide();
      this.captureProgressFill.hide();

      this.lastRenderedProgressHeight = -1;
      this.lastRenderedIsActivelyCapturing = false;
      this.lastRenderedOwnerId = -1;

      return this;
    }

    public setStateLabelVisible(value: boolean): this {
      this.stateLabelVisibleValue = value;

      if (!this.visibleValue || !this.stateLabelVisibleValue) {
        this.stateLabel.hide();
        return this;
      }

      this.stateLabel.show();
      return this;
    }

    public applyOwnerState(ownerId: number): this {
      this.captureProgressFill.hide();

      if (ownerId === this.teamId) {
        this.setShape(ObjectiveFlagShapeType.Circle);

        this.normalSquareBgColor = UITheme.colors.BF.BLUE_DARK;
        this.normalInnerCircleColor = UITheme.colors.BLACK;

        this.square.setBgColor(UITheme.colors.BF.BLUE_DARK);
        this.square.setOutlineColor(UITheme.colors.BF.BLUE_BRIGHT);
        this.outerCircle.setTextColor(UITheme.colors.BF.BLUE_BRIGHT);
        this.innerCircle.setTextColor(UITheme.colors.BLACK);
        this.letterLabel.setTextColor(UITheme.colors.BF.BLUE_BRIGHT);

        this.stateLabel.setMessage(
          mod.Message(mod.stringkeys.capturingState.defending),
        );

        return this;
      }

      this.setShape(ObjectiveFlagShapeType.Square);

      if (ownerId === Teams.NeutralId) {
        this.normalSquareBgColor = UITheme.colors.BF.GREY_DARK;
        this.normalInnerCircleColor = UITheme.colors.BLACK;

        this.square.setBgColor(UITheme.colors.BF.GREY_MID);
        this.square.setOutlineColor(UITheme.colors.BF.GREY_MID_LIGHT);
        this.outerCircle.setTextColor(UITheme.colors.BF.GREY_MID_LIGHT);
        this.innerCircle.setTextColor(UITheme.colors.BLACK);
        this.letterLabel.setTextColor(UITheme.colors.WHITE);

        return this;
      }

      this.normalSquareBgColor = UITheme.colors.BF.RED_DARK;
      this.normalInnerCircleColor = UITheme.colors.BLACK;

      this.square.setBgColor(UITheme.colors.BF.RED_DARK);
      this.square.setOutlineColor(UITheme.colors.BF.RED_BRIGHT);
      this.outerCircle.setTextColor(UITheme.colors.BF.RED_BRIGHT);
      this.innerCircle.setTextColor(UITheme.colors.BLACK);
      this.letterLabel.setTextColor(UITheme.colors.BF.RED_BRIGHT);

      return this;
    }

    public async flashCaptured(): Promise<void> {
      const normalSquareBgColor = this.normalSquareBgColor;
      const normalInnerCircleColor = this.normalInnerCircleColor;

      await this.animateFillFlash(
        [normalSquareBgColor, UITheme.colors.WHITE],
        [normalInnerCircleColor, UITheme.colors.WHITE],
        0.2,
      );

      await this.animateFillFlash(
        [UITheme.colors.WHITE, normalSquareBgColor],
        [UITheme.colors.WHITE, normalInnerCircleColor],
        1,
      );
    }

    private flashTransitionId = 0;

    private async animateFillFlash(
      squareBgColor: [mod.Vector, mod.Vector],
      innerCircleColor: [mod.Vector, mod.Vector],
      duration: number,
    ): Promise<void> {
      const transitionId = ++this.flashTransitionId;
      const step = 0.033;

      let elapsed = 0;

      while (elapsed < duration) {
        if (transitionId !== this.flashTransitionId) return;

        const t = elapsed / duration;

        this.square.setBgColor(
          Flag.LerpColor(squareBgColor[0], squareBgColor[1], t),
        );

        this.innerCircle.setTextColor(
          Flag.LerpColor(innerCircleColor[0], innerCircleColor[1], t),
        );

        await mod.Wait(step);
        elapsed += step;
      }

      if (transitionId !== this.flashTransitionId) return;

      this.square.setBgColor(squareBgColor[1]);
      this.innerCircle.setTextColor(innerCircleColor[1]);
    }

    private static LerpColor(
      from: mod.Vector,
      to: mod.Vector,
      t: number,
    ): mod.Vector {
      const clampedT = Math.max(0, Math.min(1, t));

      return mod.CreateVector(
        mod.XComponentOf(from) +
          (mod.XComponentOf(to) - mod.XComponentOf(from)) * clampedT,
        mod.YComponentOf(from) +
          (mod.YComponentOf(to) - mod.YComponentOf(from)) * clampedT,
        mod.ZComponentOf(from) +
          (mod.ZComponentOf(to) - mod.ZComponentOf(from)) * clampedT,
      );
    }

    public setCaptureProgress(
      progress: number,
      isActivelyCapturing: boolean,
      ownerId: number,
    ): this {
      const progressHeight = Math.round(Flag.squareSize * progress);

      if (
        this.visibleValue &&
        this.lastRenderedProgressHeight === progressHeight &&
        this.lastRenderedIsActivelyCapturing === isActivelyCapturing &&
        this.lastRenderedOwnerId === ownerId
      ) {
        return this;
      }

      this.lastRenderedProgressHeight = progressHeight;
      this.lastRenderedIsActivelyCapturing = isActivelyCapturing;
      this.lastRenderedOwnerId = ownerId;

      if (!isActivelyCapturing) {
        this.applyOwnerState(ownerId);
        this.show();
        this.captureProgressFill.hide();
        return this;
      }

      if (ownerId === this.teamId) {
        this.captureProgressFill.hide();

        this.setShape(ObjectiveFlagShapeType.Circle);
        this.outerCircle.setTextColor(UITheme.colors.BF.BLUE_BRIGHT);
        this.innerCircle.setTextColor(UITheme.colors.BLACK);
        this.letterLabel.setTextColor(UITheme.colors.BF.BLUE_BRIGHT);

        this.stateLabel.setMessage(
          mod.Message(mod.stringkeys.capturingState.defending),
        );

        this.show();
        return this;
      }

      this.setShape(ObjectiveFlagShapeType.Square);

      if (ownerId === Teams.NeutralId) {
        this.square.setBgColor(UITheme.colors.BF.GREY_MID);
        this.square.setOutlineColor(UITheme.colors.BF.GREY_MID_LIGHT);
        this.captureProgressFill.setBgColor(UITheme.colors.BF.BLUE_BRIGHT);
        this.letterLabel.setTextColor(UITheme.colors.WHITE);
      } else {
        this.square.setBgColor(UITheme.colors.BF.RED_DARK);
        this.square.setOutlineColor(UITheme.colors.BF.RED_BRIGHT);
        this.captureProgressFill.setBgColor(UITheme.colors.BF.RED_BRIGHT);
        this.letterLabel.setTextColor(UITheme.colors.WHITE);
      }

      this.stateLabel.setMessage(
        mod.Message(mod.stringkeys.capturingState.capturing),
      );

      this.captureProgressFill.setSize({
        width: Flag.squareSize,
        height: progressHeight,
      });

      this.show();
      this.captureProgressFill.show();

      return this;
    }

    public destroy(): void {
      this.root.destroy();
    }

    private applyShapeVisibility(): void {
      if (!this.visibleValue) {
        this.square.hide();
        this.outerCircle.hide();
        this.innerCircle.hide();
        this.captureProgressFill.hide();
        return;
      }

      if (this.shapeValue === ObjectiveFlagShapeType.Circle) {
        this.square.hide();
        this.outerCircle.show();
        this.innerCircle.show();
        this.captureProgressFill.hide();
        return;
      }

      this.outerCircle.hide();
      this.innerCircle.hide();
      this.square.show();
    }
  }
}
