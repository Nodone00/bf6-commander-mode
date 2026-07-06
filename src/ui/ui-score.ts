import { UI } from "./ui";
import { ObjectiveFlagShapeType, UIComponents_Score } from "./ui-capturepoint";
import { UITheme } from "./ui-theme";
import { CapturePointManager } from "../capturepoint/capturepoint-manager";
import { Teams } from "../teams/teams";
import { ScoreManager } from "../score/score-manager";
import { Logger } from "../utils/debugger";
import { CommanderManager } from "../commander/commander-manager";
import { Player } from "../player/player";

interface ScoreUIRootLayout {
  x: number;
  y: number;
  width: number;
  height: number;
  timeLeftFontSize: number;
  centerPadding: number;
}

export class ScoreUI {
  private readonly rootLayout: ScoreUIRootLayout = {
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

    new CommanderInfoUI(this.perspectiveTeamId, this.root, this.rootLayout);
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

    if (secondsLeft === 59) {
      this.timeLeftText?.setTextColor(UITheme.colors.BF.RED_BRIGHT);
    }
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

  public static DestroyAll(): void {
    while (ScoreUI.instances.length > 0) {
      ScoreUI.instances[0].Destroy();
    }
  }
}

type EndGameAnimatedTextPart = {
  text: UI.Text;
  finalX: number;
  finalY: number;
  finalAlpha: number;
};

export class EndGameScoreUI {
  private static readonly animationStepSeconds = 0.05;
  private static readonly animationStartYOffset = 35;

  private static readonly flashMaxAlpha = 0.95;
  private static readonly flashFadeDurationSeconds = 0.75;

  private readonly rootLayout = {
    x: 0,
    y: 0,
    width: 4000,
    height: 160,
    scoreTextWidth: 450,
    scoreTextPadding: 35,
    mainFontSize: 52,
    secondaryFontSize: 32,
  };

  private readonly root: UI.Container | null = null;

  private readonly resultTextParts: EndGameAnimatedTextPart[] = [];

  private friendlyScoreText: UI.Text | null = null;
  private enemyScoreText: UI.Text | null = null;
  private separator: UI.Container | null = null;
  private flash: UI.Container | null = null;

  private friendlyScoreFinalX = 0;
  private enemyScoreFinalX = 0;
  private scoreTextY = 25;
  private separatorFinalHeight = 0;

  private animationId = 0;

  public constructor(perspectiveTeamId: number, winner: boolean) {
    let friendlyScore: number = 0;
    let enemyScore: number = 0;

    switch (perspectiveTeamId) {
      case Teams.Team1Id:
        friendlyScore = ScoreManager.GetTickets(Teams.Team1Id);
        enemyScore = ScoreManager.GetTickets(Teams.Team2Id);
        break;
      case Teams.Team2Id:
        friendlyScore = ScoreManager.GetTickets(Teams.Team2Id);
        enemyScore = ScoreManager.GetTickets(Teams.Team1Id);
        break;
    }

    const team = mod.GetTeam(perspectiveTeamId);

    this.root = new UI.Container(
      {
        x: this.rootLayout.x,
        y: this.rootLayout.y,
        width: this.rootLayout.width,
        height: this.rootLayout.height,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.Blur,
        bgAlpha: 1,
        depth: mod.UIDepth.AboveGameUI,
        showOutline: false,
        visible: false,
      },
      team,
    );

    const scoreTextCenterOffset =
      this.rootLayout.scoreTextWidth / 2 + this.rootLayout.scoreTextPadding;

    this.friendlyScoreFinalX = -scoreTextCenterOffset;
    this.enemyScoreFinalX = scoreTextCenterOffset;

    const isDraw = friendlyScore === enemyScore;

    let resultMessage: mod.Message;
    let resultColor: mod.Vector;
    let resultOutlineColor: mod.Vector;

    if (isDraw) {
      resultMessage = mod.Message(mod.stringkeys.score.endGameResultDraw);
      resultColor = UITheme.colors.BF.GREY_MID_LIGHT;
      resultOutlineColor = UITheme.colors.BF.GREY_DARK;
    } else {
      resultMessage = winner
        ? mod.Message(mod.stringkeys.score.endGameResultVictory)
        : mod.Message(mod.stringkeys.score.endGameResultDefeat);

      resultColor = winner
        ? UITheme.colors.BF.BLUE_BRIGHT
        : UITheme.colors.BF.RED_BRIGHT;

      resultOutlineColor = winner
        ? UITheme.colors.BF.BLUE_DARK
        : UITheme.colors.BF.RED_DARK;
    }

    //rootBg
    new UI.Container(
      {
        parent: this.root,
        x: 0,
        y: 0,
        width: this.rootLayout.width,
        height: this.rootLayout.height,
        anchor: mod.UIAnchor.TopCenter,
        bgFill: mod.UIBgFill.Solid,
        bgColor: resultOutlineColor,
        bgAlpha: 0.6,
        depth: mod.UIDepth.AboveGameUI,
        visible: true,
        showOutline: true,
        outlineThickness: mod.UIBgFill.OutlineThin,
        outlineColor: resultOutlineColor,
        outlineAlpha: 0.65,
      },
      team,
    );

    this.createOutlinedResultText(
      this.root,
      perspectiveTeamId,
      resultMessage,
      resultColor,
      resultOutlineColor,
    );

    this.friendlyScoreText = new UI.Text(
      {
        parent: this.root,
        x: this.friendlyScoreFinalX,
        y: this.scoreTextY + EndGameScoreUI.animationStartYOffset,
        width: this.rootLayout.scoreTextWidth,
        height: this.rootLayout.height / 2,
        textSize: this.rootLayout.secondaryFontSize,
        textColor: UITheme.colors.BF.BLUE_BRIGHT,
        textAlpha: 0,
        anchor: mod.UIAnchor.Center,
        textAnchor: mod.UIAnchor.CenterRight,
        visible: true,
        message: mod.Message(
          mod.stringkeys.score.endGameScoreFriendly,
          friendlyScore,
        ),
      },
      team,
    );

    this.separatorFinalHeight = Math.max(
      1,
      this.rootLayout.height / 2 - this.rootLayout.scoreTextPadding,
    );

    this.separator = new UI.Container(
      {
        parent: this.root,
        x: 0,
        y: this.scoreTextY,
        width: 1,
        height: this.separatorFinalHeight,
        bgColor: resultColor,
        bgFill: mod.UIBgFill.Solid,
        bgAlpha: 0.55,
        anchor: mod.UIAnchor.Center,
        visible: true,
      },
      team,
    );

    this.enemyScoreText = new UI.Text(
      {
        parent: this.root,
        x: this.enemyScoreFinalX,
        y: this.scoreTextY + EndGameScoreUI.animationStartYOffset,
        width: this.rootLayout.scoreTextWidth,
        height: this.rootLayout.height / 2,
        textSize: this.rootLayout.secondaryFontSize,
        textColor: UITheme.colors.BF.RED_BRIGHT,
        textAlpha: 0,
        anchor: mod.UIAnchor.Center,
        textAnchor: mod.UIAnchor.CenterLeft,
        visible: true,
        message: mod.Message(
          mod.stringkeys.score.endGameScoreEnemy,
          enemyScore,
        ),
      },
      team,
    );

    this.flash = new UI.Container(
      {
        parent: this.root,
        x: 0,
        y: 0,
        width: this.rootLayout.width,
        height: this.rootLayout.height,
        bgColor: resultColor,
        bgFill: mod.UIBgFill.Solid,
        bgAlpha: EndGameScoreUI.flashMaxAlpha,
        anchor: mod.UIAnchor.Center,
        visible: true,
      },
      team,
    );
  }

  private createOutlinedResultText(
    root: UI.Container,
    perspectiveTeamId: number,
    message: mod.Message,
    textColor: mod.Vector,
    outlineColor: mod.Vector,
  ): void {
    const team = mod.GetTeam(perspectiveTeamId);

    const x = 0;
    const y = -this.rootLayout.height / 2 + 50;
    const width = this.rootLayout.width;
    const height = 60;
    const textSize = this.rootLayout.mainFontSize;

    const outlineOffset = 2;
    const startOffsetY = EndGameScoreUI.animationStartYOffset;

    const outlineOffsets = [
      { x: -outlineOffset, y: 0 },
      { x: outlineOffset, y: 0 },
      { x: 0, y: -outlineOffset },
      { x: 0, y: outlineOffset },
      { x: -outlineOffset, y: -outlineOffset },
      { x: outlineOffset, y: -outlineOffset },
      { x: -outlineOffset, y: outlineOffset },
      { x: outlineOffset, y: outlineOffset },
    ];

    for (const offset of outlineOffsets) {
      const finalX = x + offset.x;
      const finalY = y + offset.y;

      const text = new UI.Text(
        {
          parent: root,
          x: finalX,
          y: finalY + startOffsetY,
          width,
          height,
          textSize,
          textColor: outlineColor,
          textAlpha: 0,
          anchor: mod.UIAnchor.Center,
          textAnchor: mod.UIAnchor.Center,
          visible: true,
          message,
        },
        team,
      );

      this.resultTextParts.push({
        text,
        finalX,
        finalY,
        finalAlpha: 1,
      });
    }

    const mainText = new UI.Text(
      {
        parent: root,
        x,
        y: y + startOffsetY,
        width,
        height,
        textSize,
        textColor,
        textAlpha: 0,
        anchor: mod.UIAnchor.Center,
        textAnchor: mod.UIAnchor.Center,
        visible: true,
        message,
      },
      team,
    );

    this.resultTextParts.push({
      text: mainText,
      finalX: x,
      finalY: y,
      finalAlpha: 1,
    });
  }

  public async animateIn(): Promise<void> {
    const root = this.root;
    if (root === null) return;

    const animationId = ++this.animationId;

    const duration = 1;
    const step = EndGameScoreUI.animationStepSeconds;

    if (this.flash !== null) {
      this.flash.show();
      this.flash.setBgAlpha(EndGameScoreUI.flashMaxAlpha);
    }

    root.show();

    if (this.flash !== null) {
      this.flash.show();
      this.flash.setBgAlpha(EndGameScoreUI.flashMaxAlpha);
    }

    let elapsed = 0;

    while (elapsed < duration) {
      if (animationId !== this.animationId) return;

      this.renderIntroFrame(elapsed);

      await mod.Wait(step);
      elapsed += step;
    }

    if (animationId !== this.animationId) return;

    this.renderIntroFrame(duration);

    if (this.flash !== null) {
      this.flash.setBgAlpha(0);
      this.flash.hide();
    }
  }

  private renderIntroFrame(elapsed: number): void {
    const startOffsetY = EndGameScoreUI.animationStartYOffset;

    const titleMoveT = EndGameScoreUI.EaseOutCubic(
      EndGameScoreUI.Window01(elapsed, 0, 0.45),
    );

    const titleAlphaT = EndGameScoreUI.EaseOutCubic(
      EndGameScoreUI.Window01(elapsed, 0, 0.3),
    );

    for (const part of this.resultTextParts) {
      part.text.setPosition({
        x: part.finalX,
        y: EndGameScoreUI.Lerp(
          part.finalY + startOffsetY,
          part.finalY,
          titleMoveT,
        ),
      });

      part.text.setTextAlpha(
        EndGameScoreUI.Clamp01(part.finalAlpha * titleAlphaT),
      );
    }

    const friendlyMoveT = EndGameScoreUI.EaseOutCubic(
      EndGameScoreUI.Window01(elapsed, 0.35, 0.45),
    );

    const enemyMoveT = EndGameScoreUI.EaseOutCubic(
      EndGameScoreUI.Window01(elapsed, 0.42, 0.45),
    );

    const friendlyAlphaT = EndGameScoreUI.EaseOutCubic(
      EndGameScoreUI.Window01(elapsed, 0.35, 0.3),
    );

    const enemyAlphaT = EndGameScoreUI.EaseOutCubic(
      EndGameScoreUI.Window01(elapsed, 0.42, 0.3),
    );

    if (this.friendlyScoreText !== null) {
      this.friendlyScoreText.setPosition({
        x: this.friendlyScoreFinalX,
        y: EndGameScoreUI.Lerp(
          this.scoreTextY + startOffsetY,
          this.scoreTextY,
          friendlyMoveT,
        ),
      });

      this.friendlyScoreText.setTextAlpha(friendlyAlphaT);
    }

    if (this.enemyScoreText !== null) {
      this.enemyScoreText.setPosition({
        x: this.enemyScoreFinalX,
        y: EndGameScoreUI.Lerp(
          this.scoreTextY + startOffsetY,
          this.scoreTextY,
          enemyMoveT,
        ),
      });

      this.enemyScoreText.setTextAlpha(enemyAlphaT);
    }

    const flashT = EndGameScoreUI.Window01(
      elapsed,
      0,
      EndGameScoreUI.flashFadeDurationSeconds,
    );

    if (this.flash !== null) {
      const flashAlpha = EndGameScoreUI.Lerp(
        EndGameScoreUI.flashMaxAlpha,
        0,
        flashT,
      );

      this.flash.setBgAlpha(flashAlpha);

      if (flashT >= 1) {
        this.flash.setBgAlpha(0);
        this.flash.hide();
      }
    }
  }

  private static Window01(
    elapsed: number,
    start: number,
    duration: number,
  ): number {
    if (duration <= 0) return 1;

    return EndGameScoreUI.Clamp01((elapsed - start) / duration);
  }

  private static Clamp01(value: number): number {
    return Math.max(0, Math.min(1, value));
  }

  private static Lerp(a: number, b: number, t: number): number {
    return a + (b - a) * EndGameScoreUI.Clamp01(t);
  }

  private static EaseOutCubic(t: number): number {
    const clampedT = EndGameScoreUI.Clamp01(t);
    const inverted = 1 - clampedT;

    return 1 - inverted * inverted * inverted;
  }

  public static Init(winningTeamId: number): void {
    const team1UI = new EndGameScoreUI(
      Teams.Team1Id,
      winningTeamId === Teams.Team1Id,
    );

    const team2UI = new EndGameScoreUI(
      Teams.Team2Id,
      winningTeamId === Teams.Team2Id,
    );

    void team1UI.animateIn();
    void team2UI.animateIn();
  }
}

export class CommanderInfoUI {
  private static readonly COLORS = UITheme.colors;
  private static readonly ALPHA = UITheme.alpha;
  private static readonly FONT_SIZE = UITheme.fontSize;

  private static instanceByTeamId: Record<number, CommanderInfoUI | null> = {};

  public readonly root: UI.Container;

  private readonly receiverTeam: mod.Team | null;
  private readonly ownTeamLabel: UI.Text;
  private readonly enemyTeamLabel: UI.Text;

  public constructor(
    receiverId: number,
    root: UI.Container,
    layout: ScoreUIRootLayout,
  ) {
    this.receiverTeam = Teams.Get(receiverId);

    if (!this.receiverTeam) {
      Logger.NewError(
        "CommanderInfoUI.Constructor",
        `Invalid receiver team ID: ${receiverId}`,
        24,
      );
      throw new Error(`Invalid receiver team ID: ${receiverId}`);
    }

    const rootWidth = layout.width;
    const rootHeight = 20;
    const rootX = layout.x;
    const rootY = -rootHeight;

    this.root = new UI.Container(
      {
        parent: root,
        x: rootX,
        y: rootY,
        width: rootWidth,
        height: rootHeight,
        anchor: mod.UIAnchor.TopCenter,
        bgFill: mod.UIBgFill.None,
        bgAlpha: 1,
        showOutline: false,
        outlineColor: CommanderInfoUI.COLORS.BF.GREY_MID_LIGHT,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      this.receiverTeam,
    );

    // root bg
    /*new UI.Container(
      {
        parent: this.root,
        x: 0,
        y: 0,
        width: rootWidth,
        height: rootHeight,
        anchor: mod.UIAnchor.TopLeft,
        bgFill: mod.UIBgFill.Solid,
        bgColor: CommanderInfoUI.COLORS.BLACK,
        bgAlpha: 0.1,
        showOutline: false,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      this.receiverTeam,
    );*/

    this.ownTeamLabel = new UI.Text(
      {
        parent: this.root,
        x: -50,
        y: 0,
        width: rootWidth / 2,
        height: rootHeight,
        anchor: mod.UIAnchor.TopLeft,
        message: mod.Message(""),
        textSize: UITheme.fontSize.smallest,
        textColor: CommanderInfoUI.COLORS.BF.BLUE_BRIGHT,
        textAlpha: CommanderInfoUI.ALPHA.full,
        textAnchor: mod.UIAnchor.CenterRight,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      this.receiverTeam,
    );

    this.enemyTeamLabel = new UI.Text(
      {
        parent: this.root,
        x: rootWidth / 2 + 50,
        y: 0,
        width: rootWidth / 2,
        height: rootHeight,
        anchor: mod.UIAnchor.TopLeft,
        message: mod.Message(""),
        textSize: UITheme.fontSize.smallest,
        textColor: CommanderInfoUI.COLORS.BF.RED_BRIGHT,
        textAlpha: CommanderInfoUI.ALPHA.full,
        textAnchor: mod.UIAnchor.CenterLeft,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      this.receiverTeam,
    );

    CommanderInfoUI.instanceByTeamId[receiverId] = this;
    CommanderInfoUI.UpdateForTeam(this.receiverTeam);
  }

  public static GetForTeamId(receiverId: number): CommanderInfoUI | null {
    const existing = CommanderInfoUI.instanceByTeamId[receiverId] ?? null;
    if (existing) {
      return existing;
    }
    return null;
  }

  public static UpdateForTeam(receiver: mod.Team): void {
    const ownTeamId = Teams.GetId(receiver);
    const enemyTeamId = Teams.GetOtherTeamId(ownTeamId);

    const instance = CommanderInfoUI.instanceByTeamId[ownTeamId] ?? null;
    if (!instance) return;

    const ownCommanderId =
      CommanderManager.GetCommanderPlayerIdForTeamId(ownTeamId) ?? null;

    const enemyCommanderId =
      enemyTeamId === null
        ? null
        : (CommanderManager.GetCommanderPlayerIdForTeamId(enemyTeamId) ?? null);

    const ownCommanderPlayer =
      ownCommanderId === null
        ? null
        : (Player.Get(ownCommanderId)?.playerObject ?? null);

    const enemyCommanderPlayer =
      enemyCommanderId === null
        ? null
        : (Player.Get(enemyCommanderId)?.playerObject ?? null);

    const ownTeamLabelColor = ownCommanderPlayer
      ? CommanderInfoUI.COLORS.BF.BLUE_BRIGHT
      : CommanderInfoUI.COLORS.BF.GREY_MID_LIGHT;
    const enemyTeamLabelColor = enemyCommanderPlayer
      ? CommanderInfoUI.COLORS.BF.RED_BRIGHT
      : CommanderInfoUI.COLORS.BF.GREY_MID_LIGHT;

    instance.ownTeamLabel.setMessage(
      ownCommanderPlayer
        ? mod.Message(
            mod.stringkeys.commanderInfo.ownTeamCommanderName,
            ownCommanderPlayer,
          )
        : mod.Message(mod.stringkeys.commanderInfo.ownTeamNoCommander),
    );

    instance.enemyTeamLabel.setMessage(
      enemyCommanderPlayer
        ? mod.Message(
            mod.stringkeys.commanderInfo.enemyTeamCommanderName,
            enemyCommanderPlayer,
          )
        : mod.Message(mod.stringkeys.commanderInfo.enemyTeamNoCommander),
    );

    instance.ownTeamLabel.setTextColor(ownTeamLabelColor);
    instance.enemyTeamLabel.setTextColor(enemyTeamLabelColor);
  }

  public static UpdateForAllTeams(): void {
    const team1 = Teams.Get(Teams.Team1Id);
    if (team1) {
      CommanderInfoUI.UpdateForTeam(team1);
    }

    const team2 = Teams.Get(Teams.Team2Id);
    if (team2) {
      CommanderInfoUI.UpdateForTeam(team2);
    }
  }

  public static GetByTeam(team: mod.Team): CommanderInfoUI | null {
    return CommanderInfoUI.instanceByTeamId[Teams.GetId(team)] ?? null;
  }

  public static DestroyByTeam(team: mod.Team): void {
    CommanderInfoUI.DestroyByTeamId(Teams.GetId(team));
  }

  public static DestroyByTeamId(teamId: number): void {
    const instance = CommanderInfoUI.instanceByTeamId[teamId] ?? null;
    if (!instance) return;

    instance.destroy();
    CommanderInfoUI.instanceByTeamId[teamId] = null;
  }

  public show(): void {
    this.root.show();
    this.ownTeamLabel.show();
    this.enemyTeamLabel.show();
  }

  public hide(): void {
    this.root.hide();
    this.ownTeamLabel.hide();
    this.enemyTeamLabel.hide();
  }

  public destroy(): void {
    this.root.destroy();
  }
}
