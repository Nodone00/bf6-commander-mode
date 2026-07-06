import { UITheme } from "./ui-theme";
import { DebugConfig } from "../config/debug-config";
import { UI } from "./ui";

export class GameModeInfoUI {
  public static Init(): void {
    new UI.Text({
      x: 30,
      y: 5,
      width: 250,
      height: 20,
      anchor: mod.UIAnchor.BottomLeft,
      message: GameModeInfoUI.GetGamemodeVersionMessage(),
      textSize: UITheme.fontSize.smallest,
      textColor: UITheme.colors.WHITE,
      textAlpha: 1,
      textAnchor: mod.UIAnchor.CenterLeft,
      bgFill: mod.UIBgFill.Solid,
      bgColor: UITheme.colors.BLACK,
      bgAlpha: 0.3,
      visible: true,
    });
  }

  private static GetGamemodeVersionMessage(): mod.Message {
    const firstDigit = parseInt(DebugConfig.VERSION.split(".")[0]);
    const secondDigit = parseInt(DebugConfig.VERSION.split(".")[1]);
    const thirdDigit = parseInt(DebugConfig.VERSION.split(".")[2]);

    return mod.Message(
      mod.stringkeys.gamemodeInfo,
      Math.round(firstDigit),
      Math.round(secondDigit),
      Math.round(thirdDigit),
    );
  }
}
