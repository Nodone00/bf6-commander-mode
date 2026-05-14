import { UI } from "./ui-core";
import { UITheme } from "./ui-theme";

export namespace UIComponents {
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
    const artilleryButton = new UIComponents.ProgressBarButton(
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
