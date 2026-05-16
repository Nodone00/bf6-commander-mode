import { UI } from "./ui";
import { UIComponents_Score } from "./ui-components";
import { UITheme } from "./ui-theme";
import { CapturePointManager } from "../capturepoint/capturepoint-manager";

export class ScoreUI {
  private readonly rootLayout = {
    x: 0,
    y: 25,

    width: 500,
    height: 65,
    centerPadding: 90,
  };

  private readonly teamBarsLayout = {
    width: this.rootLayout.width / 2 - this.rootLayout.centerPadding / 2,
    height: 20,
    alpha: 0.7,
    bgAlpha: 0.7,
    bottomPadding: 8,
  };

  private root: UI.Container | null = null;

  public constructor() {
    this.Init();
  }

  public GetRoot(): UI.Container | null {
    return this.root;
  }

  private Init(): void {
    const rootLayout = this.rootLayout;
    const teamBarsLayout = this.teamBarsLayout;

    this.root = new UI.Container({
      x: rootLayout.x,
      y: rootLayout.y,
      width: rootLayout.width,
      height: rootLayout.height,
      anchor: mod.UIAnchor.TopCenter,
      bgFill: mod.UIBgFill.None,
      bgAlpha: 0.6,
      depth: mod.UIDepth.AboveGameUI,
      showOutline: false,
      visible: true,
      childrenParams: [
        {
          type: UI.Type.Container,
          x: -teamBarsLayout.width / 2 - rootLayout.centerPadding / 2,
          y: 0,
          width: teamBarsLayout.width,
          height: teamBarsLayout.height,
          anchor: mod.UIAnchor.TopCenter,
          bgFill: mod.UIBgFill.Solid,
          bgColor: UITheme.colors.BLACK,
          bgAlpha: teamBarsLayout.bgAlpha,
          depth: mod.UIDepth.AboveGameUI,
          showOutline: false,
          visible: true,
        },
        {
          type: UI.Type.Container,
          x: teamBarsLayout.width + rootLayout.centerPadding,
          y: 0,
          width: teamBarsLayout.width - 60,
          height: teamBarsLayout.height,
          anchor: mod.UIAnchor.TopRight,
          bgFill: mod.UIBgFill.Solid,
          bgColor: UITheme.colors.BF.BLUE_BRIGHT,
          bgAlpha: teamBarsLayout.alpha,
          depth: mod.UIDepth.AboveGameUI,
          showOutline: false,
          visible: true,
          childrenParams: [
            {
              type: UI.Type.Text,
              x: 5,
              y: 0,
              width: teamBarsLayout.width,
              height: teamBarsLayout.height,
              anchor: mod.UIAnchor.CenterRight,
              textSize: 22,
              textColor: UITheme.colors.WHITE,
              textAnchor: mod.UIAnchor.BottomRight,
              message: mod.Message(mod.stringkeys.score.team1Score),
            },
          ],
        },
        {
          type: UI.Type.Container,
          x: teamBarsLayout.width / 2 + rootLayout.centerPadding / 2,
          y: 0,
          width: teamBarsLayout.width,
          height: teamBarsLayout.height,
          anchor: mod.UIAnchor.TopCenter,
          bgFill: mod.UIBgFill.Solid,
          bgColor: UITheme.colors.BLACK,
          bgAlpha: teamBarsLayout.bgAlpha,
          depth: mod.UIDepth.AboveGameUI,
          showOutline: false,
          visible: true,
        },
        {
          type: UI.Type.Container,
          x: teamBarsLayout.width + rootLayout.centerPadding,
          y: 0,
          width: teamBarsLayout.width - 30,
          height: teamBarsLayout.height,
          anchor: mod.UIAnchor.TopLeft,
          bgFill: mod.UIBgFill.Solid,
          bgColor: UITheme.colors.BF.RED_BRIGHT,
          bgAlpha: teamBarsLayout.alpha,
          depth: mod.UIDepth.AboveGameUI,
          showOutline: false,
          visible: true,
          childrenParams: [
            {
              type: UI.Type.Text,
              x: 5,
              y: 0,
              width: teamBarsLayout.width,
              height: teamBarsLayout.height,
              anchor: mod.UIAnchor.CenterLeft,
              textSize: 22,
              textColor: UITheme.colors.WHITE,
              textAnchor: mod.UIAnchor.BottomLeft,
              message: mod.Message(mod.stringkeys.score.team2Score),
            },
          ],
        },
        {
          type: UI.Type.Text,
          x: 0,
          y: 0,
          width: rootLayout.centerPadding,
          height: teamBarsLayout.height,
          anchor: mod.UIAnchor.TopCenter,
          textSize: 26,
          textColor: UITheme.colors.WHITE,
          textAnchor: mod.UIAnchor.BottomCenter,
          message: mod.Message(mod.stringkeys.score.timeLeft),
        },
      ],
    });

    const flagsContainer = new UI.Container({
      parent: this.root,
      x: 0,
      y: teamBarsLayout.height + teamBarsLayout.bottomPadding,
      width: rootLayout.width,
      height:
        rootLayout.height -
        teamBarsLayout.height -
        teamBarsLayout.bottomPadding,
      anchor: mod.UIAnchor.TopCenter,
      bgFill: mod.UIBgFill.None,
      depth: mod.UIDepth.AboveGameUI,
      showOutline: false,
      visible: true,
    });

    UIComponents_Score.ObjectiveFlag.ResetRegistry();

    // Team 1

    for (let i = 0; i < CapturePointManager.points.length; i++) {
      const point = CapturePointManager.points[i];
      new UIComponents_Score.ObjectiveFlag({
        teamId: 1,
        parent: flagsContainer,
        anchor: mod.UIAnchor.Center,
        x: 0,
        y: 0,
        shape: UIComponents_Score.ObjectiveFlagShapeType.Circle,
        letter: point.GetLetter(),
      });
    }

    // Team 2

    for (let i = 0; i < CapturePointManager.points.length; i++) {
      const point = CapturePointManager.points[i];
      new UIComponents_Score.ObjectiveFlag({
        teamId: 2,
        parent: flagsContainer,
        anchor: mod.UIAnchor.Center,
        x: 0,
        y: 0,
        shape: UIComponents_Score.ObjectiveFlagShapeType.Circle,
        letter: point.GetLetter(),
      });
    }

    UIComponents_Score.ObjectiveFlag.UpdateLayout();
    CapturePointManager.UpdateAllObjectiveFlagStates();
  }

  public Destroy(): void {
    this.root?.destroy();
    this.root = null;
  }
}
