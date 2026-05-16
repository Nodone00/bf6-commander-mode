import { UI } from "./ui";
import { UITheme } from "./ui-theme";
import { Teams } from "../teams/teams";

export namespace UIComponents_Commander {
  export type ComponentReceiver = mod.Player | mod.Team;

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

    public constructor(
      params: ProgressBarButtonParams,
      receiver?: ComponentReceiver,
    ) {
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
  export type ComponentReceiver = mod.Player | mod.Team;

  export enum ObjectiveFlagShapeType {
    Circle = "circle",
    Square = "square",
  }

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

    public constructor(
      params: ObjectiveFlagParams,
      receiver?: ComponentReceiver,
    ) {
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
          bgAlpha: params.squareAlpha ?? 0.5,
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

    private static readonly dimTransitionDuration = 0.5;
    private static readonly dimTransitionStep = 0.033;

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
      const normalSquareBgColor = this.square.bgColor;
      const normalInnerCircleColor = this.innerCircle.textColor;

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
      return mod.CreateVector(
        mod.XComponentOf(from) +
          (mod.XComponentOf(to) - mod.XComponentOf(from)) * t,
        mod.YComponentOf(from) +
          (mod.YComponentOf(to) - mod.YComponentOf(from)) * t,
        mod.ZComponentOf(from) +
          (mod.ZComponentOf(to) - mod.ZComponentOf(from)) * t,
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
      const flagCount = this.objectiveFlags.length;
      const flagSpacing = ObjectiveFlag.rootSize;

      const startX = -((flagCount - 1) * flagSpacing) / 2;

      for (let i = 0; i < flagCount; i++) {
        const xPos = startX + i * flagSpacing;

        this.objectiveFlags[i].root.setPosition({
          x: xPos,
          y: this.objectiveFlags[i].y,
        });
      }
    }

    public applyOwnerState(ownerId: number): this {
      if (ownerId === Teams.NeutralId) {
        this.setShape(ObjectiveFlagShapeType.Square);

        this.square.setBgColor(COLORS.BF.GREY_DARK);
        this.square.setOutlineColor(COLORS.BF.GREY_LIGHT);
        this.outerCircle.setTextColor(COLORS.BF.GREY_LIGHT);
        this.label.setTextColor(COLORS.BF.GREY_LIGHT);

        return this;
      }

      if (ownerId === this.teamId) {
        this.setShape(ObjectiveFlagShapeType.Circle);

        this.square.setBgColor(COLORS.BF.BLUE_DARK);
        this.square.setOutlineColor(COLORS.BF.BLUE_BRIGHT);
        this.outerCircle.setTextColor(COLORS.BF.BLUE_BRIGHT);
        this.label.setTextColor(COLORS.BF.BLUE_BRIGHT);

        return this;
      }

      this.setShape(ObjectiveFlagShapeType.Square);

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
