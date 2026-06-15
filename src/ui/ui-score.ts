import { UI } from "./ui";
import { ObjectiveFlagShapeType, UIComponents_Score } from "./ui-components";
import { UITheme } from "./ui-theme";
import { CapturePointManager } from "../capturepoint/capturepoint-manager";
import { Teams } from "../teams/teams";
import { ScoreManager } from "../score/score-manager";

export class ScoreUI {
  private readonly rootLayout = {
    x: 0,
    y: 30,
    width: 500,
    height: 65,
    timeLeftFontSize: 20,
    centerPadding: 90,
  };

  private readonly teamBarsLayout = {
    width: this.rootLayout.width / 2 - this.rootLayout.centerPadding / 2,
    height: 17,
    scoreFontSize: 17,
    alpha: 0.7,
    bgAlpha: 0.7,
    bottomPadding: 8,
  };

  private static readonly instances: ScoreUI[] = [];

  private readonly perspectiveTeamId: number;
  private readonly receiver: mod.Team;

  private timeLeftText: UI.Text | null = null;
  private leftScoreText: UI.Text | null = null;
  private rightScoreText: UI.Text | null = null;
  private leftScoreBarBg: UI.Container | null = null;
  private rightScoreBarBg: UI.Container | null = null;
  private leftScoreBar: UI.Container | null = null;
  private rightScoreBar: UI.Container | null = null;

  private root: UI.Container | null = null;

  public constructor(perspectiveTeamId: number, enabled: boolean) {
    this.perspectiveTeamId = perspectiveTeamId;
    this.receiver = mod.GetTeam(perspectiveTeamId);

    ScoreUI.instances.push(this);
    this.Init();
    if (!enabled) {
      this.root?.hide();
    }
  }

  public GetRoot(): UI.Container | null {
    return this.root;
  }

  private Init(): void {
    const rootLayout = this.rootLayout;
    const teamBarsLayout = this.teamBarsLayout;

    // Score UI
    this.root = new UI.Container(
      {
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
      },
      this.receiver,
    );

    const leftTeamId = this.perspectiveTeamId;
    const rightTeamId =
      Teams.GetOtherTeamId(this.perspectiveTeamId) ?? Teams.Team2Id;

    this.leftScoreBarBg = new UI.Container(
      {
        parent: this.root,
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
      this.receiver,
    );

    this.leftScoreBar = new UI.Container(
      {
        parent: this.leftScoreBarBg,
        x: 0,
        y: 0,
        width: teamBarsLayout.width,
        height: teamBarsLayout.height,
        anchor: mod.UIAnchor.CenterRight,
        bgFill: mod.UIBgFill.Solid,
        bgColor: UITheme.colors.BF.BLUE_BRIGHT,
        bgAlpha: teamBarsLayout.alpha,
        depth: mod.UIDepth.AboveGameUI,
        showOutline: false,
        visible: true,
      },
      this.receiver,
    );

    this.leftScoreText = new UI.Text(
      {
        parent: this.root,
        x: teamBarsLayout.width + rootLayout.centerPadding + 5,
        y: 1,
        width: teamBarsLayout.width,
        height: teamBarsLayout.height,
        anchor: mod.UIAnchor.TopRight,
        textSize: teamBarsLayout.scoreFontSize,
        textColor: UITheme.colors.WHITE,
        textAnchor: mod.UIAnchor.BottomRight,
        message: ScoreUI.GetTicketsMessage(
          leftTeamId,
          ScoreManager.GetTickets(leftTeamId),
        ),
      },
      this.receiver,
    );

    this.rightScoreBarBg = new UI.Container(
      {
        parent: this.root,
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
      this.receiver,
    );

    this.rightScoreBar = new UI.Container(
      {
        parent: this.rightScoreBarBg,
        x: 0,
        y: 0,
        width: teamBarsLayout.width,
        height: teamBarsLayout.height,
        anchor: mod.UIAnchor.CenterLeft,
        bgFill: mod.UIBgFill.Solid,
        bgColor: UITheme.colors.BF.RED_BRIGHT,
        bgAlpha: teamBarsLayout.alpha,
        depth: mod.UIDepth.AboveGameUI,
        showOutline: false,
        visible: true,
      },
      this.receiver,
    );

    this.rightScoreText = new UI.Text(
      {
        parent: this.root,
        x: teamBarsLayout.width + rootLayout.centerPadding + 5,
        y: 1,
        width: teamBarsLayout.width,
        height: teamBarsLayout.height,
        anchor: mod.UIAnchor.TopLeft,
        textSize: teamBarsLayout.scoreFontSize,
        textColor: UITheme.colors.WHITE,
        textAnchor: mod.UIAnchor.BottomLeft,
        message: ScoreUI.GetTicketsMessage(
          rightTeamId,
          ScoreManager.GetTickets(rightTeamId),
        ),
      },
      this.receiver,
    );

    this.timeLeftText = new UI.Text(
      {
        parent: this.root,
        x: 0,
        y: 2,
        width: rootLayout.centerPadding,
        height: teamBarsLayout.height,
        anchor: mod.UIAnchor.TopCenter,
        textSize: rootLayout.timeLeftFontSize,
        textColor: UITheme.colors.WHITE,
        textAnchor: mod.UIAnchor.BottomCenter,
        message: mod.Message(""),
      },
      this.receiver,
    );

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

    // Objective Flags UI
    for (let i = 0; i < CapturePointManager.points.length; i++) {
      const point = CapturePointManager.points[i];
      new UIComponents_Score.ObjectiveFlag({
        teamId: this.perspectiveTeamId,
        parent: flagsContainer,
        anchor: mod.UIAnchor.Center,
        x: 0,
        y: 0,
        shape: ObjectiveFlagShapeType.Circle,
        letter: point.GetLetter(),
      });
    }
  }

  public UpdateTickets(
    team1Tickets: number,
    team2Tickets: number,
    startingTickets: number,
  ): void {
    const leftTeamId = this.perspectiveTeamId;
    const rightTeamId =
      Teams.GetOtherTeamId(this.perspectiveTeamId) ?? Teams.Team2Id;

    const leftTickets =
      leftTeamId === Teams.Team1Id ? team1Tickets : team2Tickets;

    const rightTickets =
      rightTeamId === Teams.Team1Id ? team1Tickets : team2Tickets;

    this.leftScoreText?.setMessage(
      ScoreUI.GetTicketsMessage(leftTeamId, leftTickets),
    );

    this.rightScoreText?.setMessage(
      ScoreUI.GetTicketsMessage(rightTeamId, rightTickets),
    );

    const ticketBase = Math.max(1, startingTickets);

    const leftWidth = ScoreUI.GetBarWidth(
      this.teamBarsLayout.width,
      leftTickets / ticketBase,
    );

    const rightWidth = ScoreUI.GetBarWidth(
      this.teamBarsLayout.width,
      rightTickets / ticketBase,
    );

    this.leftScoreBar?.setSize({
      width: leftWidth,
      height: this.teamBarsLayout.height,
    });

    this.rightScoreBar?.setSize({
      width: rightWidth,
      height: this.teamBarsLayout.height,
    });

    this.leftScoreBar?.setPosition({
      x: 0,
      y: 0,
    });

    this.rightScoreBar?.setPosition({
      x: 0,
      y: 0,
    });
  }

  public static UpdateAllTickets(
    team1Tickets: number,
    team2Tickets: number,
    startingTickets: number,
  ): void {
    for (const instance of ScoreUI.instances) {
      instance.UpdateTickets(team1Tickets, team2Tickets, startingTickets);
    }
  }

  private static GetBarWidth(maxWidth: number, ratio: number): number {
    if (maxWidth <= 0) return 0;

    const clampedRatio = ScoreUI.Clamp01(ratio);
    const width = Math.round(maxWidth * clampedRatio);

    if (width <= 0) return 0;
    if (width >= maxWidth) return maxWidth;

    return width;
  }

  private static Clamp01(value: number): number {
    return Math.max(0, Math.min(1, value));
  }

  private static GetTicketsMessage(
    teamId: number,
    tickets: number,
  ): mod.Message {
    if (teamId === Teams.Team1Id) {
      return mod.Message(mod.stringkeys.score.team1Score, tickets);
    }

    return mod.Message(mod.stringkeys.score.team2Score, tickets);
  }

  public static UpdateAllTimeLeft(secondsLeft: number): void {
    for (const instance of ScoreUI.instances) {
      instance.UpdateTimeLeft(secondsLeft);
    }
  }

  public UpdateTimeLeft(secondsLeft: number): void {
    this.timeLeftText?.setMessage(ScoreUI.GetTimerMessage(secondsLeft));
  }

  private static GetTimerMessage(secondsLeft: number): mod.Message {
    const minutes = Math.floor(secondsLeft / 60);
    const seconds = Math.ceil(secondsLeft % 60);

    if (seconds <= 9) {
      return mod.Message(mod.stringkeys.score.timeLeft_x_0x, minutes, seconds);
    }

    return mod.Message(mod.stringkeys.score.timeLeft_x_xx, minutes, seconds);
  }

  public Destroy(): void {
    const index = ScoreUI.instances.indexOf(this);
    if (index >= 0) {
      ScoreUI.instances.splice(index, 1);
    }

    this.root?.destroy();
    this.root = null;
  }
}
