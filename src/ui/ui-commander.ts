import { UI } from "./ui";
import { UITheme } from "./ui-theme";
import { Player } from "../player/player";
import { Teams, TeamsManager } from "../teams/teams";
import { Logger } from "../utils/debugger";
import {
  CommanderActionContext,
  CommanderActionId,
  CommanderActionRegistry,
} from "../commander/action";
import { CooldownTimer } from "../timer/cooldown-timer";

export class CommanderInfoUI {
  private static readonly COLORS = UITheme.colors;
  private static readonly ALPHA = UITheme.alpha;
  private static readonly FONT_SIZE = UITheme.fontSize;

  private static readonly layout = {
    rootX: 35,
    rootY: 100,
    rootWidth: 300,
    rootHeight: 70,
    padding: 5,
    labelFontSize: CommanderInfoUI.FONT_SIZE.smallest,
  };

  private static instanceByTeamId: Record<number, CommanderInfoUI | null> = {};

  public readonly root: UI.Container;

  private readonly receiverTeam: mod.Team | null;
  private readonly ownTeamLabel: UI.Text;
  private readonly enemyTeamLabel: UI.Text;

  public constructor(receiverId: number) {
    this.receiverTeam = Teams.Get(receiverId);

    if (!this.receiverTeam) {
      Logger.NewError(
        "CommanderInfoUI.Constructor",
        `Invalid receiver team ID: ${receiverId}`,
        3,
      );
      throw new Error(`Invalid receiver team ID: ${receiverId}`);
    }

    this.root = new UI.Container(
      {
        x: CommanderInfoUI.layout.rootX,
        y: CommanderInfoUI.layout.rootY,
        width: CommanderInfoUI.layout.rootWidth,
        height: CommanderInfoUI.layout.rootHeight,
        anchor: mod.UIAnchor.CenterLeft,
        bgFill: mod.UIBgFill.Blur,
        bgAlpha: 1,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      this.receiverTeam,
    );

    this.ownTeamLabel = new UI.Text(
      {
        parent: this.root,
        x: CommanderInfoUI.layout.padding,
        y: 0,
        width: CommanderInfoUI.layout.rootWidth,
        height:
          CommanderInfoUI.layout.rootHeight / 2 -
          CommanderInfoUI.layout.padding / 2,
        anchor: mod.UIAnchor.TopLeft,
        message: mod.Message(""),
        textSize: CommanderInfoUI.layout.labelFontSize,
        textColor: CommanderInfoUI.COLORS.BF.BLUE_BRIGHT,
        textAlpha: CommanderInfoUI.ALPHA.full,
        textAnchor: mod.UIAnchor.CenterLeft,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      this.receiverTeam,
    );

    this.enemyTeamLabel = new UI.Text(
      {
        parent: this.root,
        x: CommanderInfoUI.layout.padding,
        y:
          CommanderInfoUI.layout.rootHeight / 2 +
          CommanderInfoUI.layout.padding / 2,
        width: CommanderInfoUI.layout.rootWidth,
        height:
          CommanderInfoUI.layout.rootHeight / 2 -
          CommanderInfoUI.layout.padding / 2,
        anchor: mod.UIAnchor.TopLeft,
        message: mod.Message(""),
        textSize: CommanderInfoUI.layout.labelFontSize,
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
      TeamsManager.Get(ownTeamId)?.commanderPlayerId ?? null;

    const enemyCommanderId =
      enemyTeamId === null
        ? null
        : (TeamsManager.Get(enemyTeamId)?.commanderPlayerId ?? null);

    const ownCommanderPlayer =
      ownCommanderId === null
        ? null
        : (Player.Get(ownCommanderId)?.playerObject ?? null);

    const enemyCommanderPlayer =
      enemyCommanderId === null
        ? null
        : (Player.Get(enemyCommanderId)?.playerObject ?? null);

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

type CommanderButtonClick = (player: mod.Player) => Promise<void>;

export type CommanderSubButtonDefinition = {
  id: string;
  label: mod.Message;
  actionId?: CommanderActionId;
  buttonEnabled?: boolean;
  disabledOnClick?: boolean;
  onClick?: CommanderButtonClick;
};

export type CommanderMainButtonDefinition = {
  id: string;
  label: mod.Message;
  actionId?: CommanderActionId;
  buttonEnabled?: boolean;
  disabledOnClick?: boolean;
  onClick?: CommanderButtonClick;
  subButtons?: CommanderSubButtonDefinition[];
};

export class CommanderActionMenuUI {
  private static readonly COLORS = UITheme.colors;
  private static readonly ALPHA = UITheme.alpha;
  private static readonly FONT_SIZE = UITheme.fontSize;

  private static readonly layout = {
    menuWidth: 220,
    menuHeight: 360, // adjusted automatically based on number of buttons; this is starting point only

    padding: 0,
    buttonGap: 2,

    mainButtonWidth: 220,
    subButtonWidth: 220,
    buttonHeight: 30,

    mainButtonX: 0,
    mainButtonY: 0,

    subButtonX: 237,
    subButtonY: -10,
  };

  public static readonly defaultButtonDefinitions: CommanderMainButtonDefinition[] =
    [
      {
        id: "missile_strike",
        label: mod.Message(
          mod.stringkeys.commanderMenu.airstrikePrecisionStrike,
        ),
        actionId: CommanderActionId.MissileStrike,
      },
      {
        id: "artillery_strike",
        label: mod.Message(mod.stringkeys.commanderMenu.artilleryHeavyStrike),
        actionId: CommanderActionId.ArtilleryStrike,
      },
      {
        id: "smoke_barrage",
        label: mod.Message(mod.stringkeys.commanderMenu.supportSmoke),
        actionId: CommanderActionId.SmokeBarrage,
      },
      {
        id: "supply_drop",
        label: mod.Message(mod.stringkeys.commanderMenu.supportSupply),
        actionId: CommanderActionId.SupplyDrop,
      },
      {
        id: "vehicle_drop",
        label: mod.Message(mod.stringkeys.commanderMenu.supportVehicle),
        subButtons: [
          {
            id: "vehicle_tank",
            label: mod.Message(mod.stringkeys.commanderMenu.supportVehicleTank),
            actionId: CommanderActionId.VehicleDropTank,
          },
          {
            id: "vehicle_light_transport",
            label: mod.Message(
              mod.stringkeys.commanderMenu.supportVehicleLightTransport,
            ),
            actionId: CommanderActionId.VehicleDropLightTransport,
          },
          {
            id: "vehicle_heavy_transport",
            label: mod.Message(
              mod.stringkeys.commanderMenu.supportVehicleHeavyTransport,
            ),
            actionId: CommanderActionId.VehicleDropHeavyTransport,
          },
          {
            id: "vehicle_antiair",
            label: mod.Message(
              mod.stringkeys.commanderMenu.supportVehicleAntiAir,
            ),
            actionId: CommanderActionId.VehicleDropAntiAir,
          },
          {
            id: "vehicle_support_helicopter",
            label: mod.Message(
              mod.stringkeys.commanderMenu.supportVehicleSupportHelicopter,
            ),
            actionId: CommanderActionId.VehicleDropSupportHelicopter,
          },
        ],
      },
      {
        id: "cancel",
        label: mod.Message(mod.stringkeys.commanderMenu.cancel),
        onClick: async (player: mod.Player): Promise<void> => {
          CommanderActionMenuUI.Hide(player);
        },
      },
    ];

  private static instanceByPlayerId: Record<
    number,
    CommanderActionMenuUI | null
  > = {};

  public readonly root: UI.Container;

  private readonly receiver: mod.Player;
  private readonly definitions: CommanderMainButtonDefinition[];

  private readonly mainButtonsById: Record<string, UI.Button> = {};
  private readonly subButtonsByMainId: Record<string, UI.Button[]> = {};

  private selectedMainButtonId: string | null = null;
  private visibleValue = true;

  public constructor(
    receiver: mod.Player,
    definitions: CommanderMainButtonDefinition[] = CommanderActionMenuUI.defaultButtonDefinitions,
  ) {
    this.receiver = receiver;
    this.definitions = definitions;

    const menuOffset = 10;

    this.root = new UI.Container(
      {
        // Top-left corner starts at screen center (+10).
        x: CommanderActionMenuUI.layout.menuWidth / 2 + menuOffset,
        y: CommanderActionMenuUI.layout.menuHeight / 2 + menuOffset,

        width: CommanderActionMenuUI.layout.menuWidth,
        height: CommanderActionMenuUI.layout.menuHeight,
        anchor: mod.UIAnchor.Center,

        visible: true,
        depth: mod.UIDepth.AboveGameUI,

        bgFill: mod.UIBgFill.Blur,
        //bgColor: CommanderActionMenuUI.COLORS.BF.GREY_DARK,
        bgAlpha: 1,

        showOutline: false,
        //outlineThickness: mod.UIBgFill.OutlineThin,
        //outlineColor: CommanderActionMenuUI.COLORS.BF.BLUE_BRIGHT,
        //outlineAlpha: 0.65,
      },
      receiver,
    );

    this.createButtons();
    this.hideAllSubButtons();

    const menuHeight =
      this.definitions.length *
      (CommanderActionMenuUI.layout.buttonHeight +
        CommanderActionMenuUI.layout.buttonGap);

    this.root.setSize({
      width: CommanderActionMenuUI.layout.menuWidth,
      height: menuHeight,
    });

    this.root.setPosition({
      x: CommanderActionMenuUI.layout.menuWidth / 2 + menuOffset,
      y: menuHeight / 2 + menuOffset,
    });

    const playerId = Player.GetId(receiver);
    if (playerId !== null) {
      CommanderActionMenuUI.instanceByPlayerId[playerId] = this;
      Player.GetOrCreate(receiver);
    }
  }

  public static ShowOrCreate(
    receiver: mod.Player,
    definitions: CommanderMainButtonDefinition[] = CommanderActionMenuUI.defaultButtonDefinitions,
  ): CommanderActionMenuUI | null {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return null;

    const existing = CommanderActionMenuUI.instanceByPlayerId[playerId] ?? null;
    if (existing) {
      mod.EnableUIInputMode(true, receiver);
      existing.show();
      return existing;
    }

    mod.EnableUIInputMode(true, receiver);
    return new CommanderActionMenuUI(receiver, definitions);
  }

  public static Get(receiver: mod.Player): CommanderActionMenuUI | null {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return null;

    return CommanderActionMenuUI.instanceByPlayerId[playerId] ?? null;
  }

  public static Show(receiver: mod.Player): void {
    const menu =
      CommanderActionMenuUI.Get(receiver) ??
      CommanderActionMenuUI.ShowOrCreate(receiver);

    if (!menu) return;
    mod.EnableUIInputMode(true, receiver);
    menu.show();
  }

  public static async Hide(receiver: mod.Player): Promise<void> {
    const ps = Player.Get(receiver);
    if (!ps) return;

    const menu = CommanderActionMenuUI.Get(receiver);
    if (!menu) return;

    menu.hideAllSubButtons();
    menu.hide();

    ps.SetCommanderMenuLocked(true);
    mod.EnableUIInputMode(false, receiver);
    await mod.Wait(0.5);
    ps.SetCommanderMenuLocked(false);
  }

  public static Toggle(receiver: mod.Player): void {
    const menu =
      CommanderActionMenuUI.Get(receiver) ??
      CommanderActionMenuUI.ShowOrCreate(receiver);
    menu?.toggle();
  }

  private static async UseAction(
    player: mod.Player,
    actionId: CommanderActionId,
  ): Promise<void> {
    const teamId = Teams.GetId(mod.GetTeam(player));

    const action = CommanderActionRegistry.Get(actionId);
    if (action === null) return;

    const ctx: CommanderActionContext = {
      commander: player,
      teamId,
    };

    //if (CommanderActionCooldownUI.IsOnCooldown(player, actionId)) return;
    if (!action.canUse(ctx)) return;

    void CommanderActionMenuUI.Hide(player);

    CommanderActionCooldownUI.ShowOrCreate(player);
    CommanderActionCooldownUI.StartCooldown(player, actionId);

    await action.use(ctx);
  }

  public static Destroy(receiver: mod.Player): void {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return;

    CommanderActionMenuUI.DestroyByPlayerId(playerId);
  }

  public static DestroyByPlayerId(playerId: number): void {
    const instance = CommanderActionMenuUI.instanceByPlayerId[playerId] ?? null;
    if (!instance) return;

    instance.destroy();
    CommanderActionMenuUI.instanceByPlayerId[playerId] = null;
  }

  private createButtons(): void {
    for (let i = 0; i < this.definitions.length; i++) {
      const definition = this.definitions[i];

      const mainButton = this.createMainButton(definition, i);
      this.mainButtonsById[definition.id] = mainButton;

      const subButtons: UI.Button[] = [];
      const subButtonDefinitions = definition.subButtons ?? [];

      for (let j = 0; j < subButtonDefinitions.length; j++) {
        const subButton = this.createSubButton(
          definition.id,
          subButtonDefinitions[j],
          i,
          j,
        );

        subButtons.push(subButton);
      }

      this.subButtonsByMainId[definition.id] = subButtons;
    }
  }

  private createMainButton(
    definition: CommanderMainButtonDefinition,
    index: number,
  ): UI.Button {
    return new UI.Button(
      {
        parent: this.root,

        x: CommanderActionMenuUI.layout.mainButtonX,
        y:
          CommanderActionMenuUI.layout.mainButtonY +
          index *
            (CommanderActionMenuUI.layout.buttonHeight +
              CommanderActionMenuUI.layout.buttonGap),

        width: CommanderActionMenuUI.layout.mainButtonWidth,
        height: CommanderActionMenuUI.layout.buttonHeight,
        anchor: mod.UIAnchor.TopLeft,

        visible: true,
        depth: mod.UIDepth.AboveGameUI,

        bgFill: mod.UIBgFill.Solid,
        bgColor: CommanderActionMenuUI.COLORS.BF.GREY_MID,
        bgAlpha: 0.98,

        buttonEnabled: definition.buttonEnabled ?? true,
        disabledOnClick: definition.disabledOnClick ?? false,

        baseColor: CommanderActionMenuUI.COLORS.BF.GREY_MID,
        baseAlpha: 0.85,
        hoverColor: CommanderActionMenuUI.COLORS.BF.BLUE_BRIGHT,
        hoverAlpha: 1,
        pressedColor: CommanderActionMenuUI.COLORS.BF.BLUE_BRIGHT,
        pressedAlpha: 0.45,
        focusedColor: CommanderActionMenuUI.COLORS.BF.BLUE_DARK,
        focusedAlpha: 1,
        disabledColor: CommanderActionMenuUI.COLORS.BF.GREY_MID,
        disabledAlpha: 0.25,

        label: {
          message: definition.label,
          textSize: CommanderActionMenuUI.FONT_SIZE.smallest,
          textColor: CommanderActionMenuUI.COLORS.WHITE,
          textAlpha: CommanderActionMenuUI.ALPHA.full,
          textAnchor: mod.UIAnchor.Center,
          bgFill: mod.UIBgFill.OutlineThin,
          bgColor: CommanderActionMenuUI.COLORS.BF.GREY_LIGHT,
          bgAlpha: 0.2,
        },

        onClick: async (player: mod.Player): Promise<void> => {
          await this.handleMainButtonClick(player, definition);
        },
      },
      this.receiver,
    );
  }

  private createSubButton(
    mainButtonId: string,
    definition: CommanderSubButtonDefinition,
    mainButtonIndex: number,
    subButtonIndex: number,
  ): UI.Button {
    const yPos =
      CommanderActionMenuUI.layout.mainButtonY +
      mainButtonIndex *
        (CommanderActionMenuUI.layout.buttonHeight +
          CommanderActionMenuUI.layout.buttonGap) +
      subButtonIndex *
        (CommanderActionMenuUI.layout.buttonHeight +
          CommanderActionMenuUI.layout.buttonGap);

    return new UI.Button(
      {
        parent: this.root,

        x: CommanderActionMenuUI.layout.subButtonX,
        y: yPos,

        width: CommanderActionMenuUI.layout.subButtonWidth,
        height: CommanderActionMenuUI.layout.buttonHeight,
        anchor: mod.UIAnchor.TopLeft,

        visible: true,
        depth: mod.UIDepth.AboveGameUI,

        bgFill: mod.UIBgFill.Solid,
        bgColor:
          mainButtonId === "cancel"
            ? CommanderActionMenuUI.COLORS.BF.RED_DARK
            : CommanderActionMenuUI.COLORS.BF.GREY_MID,
        bgAlpha: 0.98,

        buttonEnabled: definition.buttonEnabled ?? true,
        disabledOnClick: definition.disabledOnClick ?? true,

        baseColor:
          mainButtonId === "cancel"
            ? CommanderActionMenuUI.COLORS.BF.RED_DARK
            : CommanderActionMenuUI.COLORS.BF.GREY_MID,
        baseAlpha: 0.8,
        hoverColor: CommanderActionMenuUI.COLORS.BF.BLUE_BRIGHT,
        hoverAlpha: 1,
        pressedColor: CommanderActionMenuUI.COLORS.BF.BLUE_BRIGHT,
        pressedAlpha: 0.45,
        focusedColor: CommanderActionMenuUI.COLORS.BF.BLUE_DARK,
        focusedAlpha: 1,
        disabledColor: CommanderActionMenuUI.COLORS.BF.GREY_MID,
        disabledAlpha: 0.25,

        label: {
          message: definition.label,
          textSize: CommanderActionMenuUI.FONT_SIZE.smallest,
          textColor: CommanderActionMenuUI.COLORS.WHITE,
          textAlpha: CommanderActionMenuUI.ALPHA.full,
          textAnchor: mod.UIAnchor.Center,
          bgFill: mod.UIBgFill.OutlineThin,
          bgColor: CommanderActionMenuUI.COLORS.BF.GREY_LIGHT,
          bgAlpha: 0.2,
        },

        onClick: async (player: mod.Player): Promise<void> => {
          if (definition.actionId !== undefined) {
            await CommanderActionMenuUI.UseAction(player, definition.actionId);
            return;
          }

          if (definition.onClick) {
            await definition.onClick(player);
          }
        },
      },
      this.receiver,
    );
  }

  private async handleMainButtonClick(
    player: mod.Player,
    definition: CommanderMainButtonDefinition,
  ): Promise<void> {
    if (definition.actionId !== undefined) {
      await CommanderActionMenuUI.UseAction(player, definition.actionId);
      return;
    }

    if (definition.onClick) {
      await definition.onClick(player);
    }

    this.showSubButtonsFor(definition.id);
  }

  public showSubButtonsFor(mainButtonId: string): void {
    this.selectedMainButtonId = mainButtonId;

    for (const id of this.getMainButtonIds()) {
      const isSelected = id === mainButtonId;
      const mainButton = this.mainButtonsById[id] ?? null;

      if (mainButton) {
        mainButton.setColorBase(
          isSelected
            ? CommanderActionMenuUI.COLORS.BF.BLUE_DARK
            : CommanderActionMenuUI.COLORS.BF.GREY_MID,
        );

        mainButton.setAlphaBase(isSelected ? 1 : 0.85);
      }

      const subButtons = this.subButtonsByMainId[id] ?? [];

      for (const subButton of subButtons) {
        subButton.setVisible(isSelected && this.visibleValue);
      }
    }
  }

  public hideAllSubButtons(): void {
    this.selectedMainButtonId = null;

    for (const id of this.getMainButtonIds()) {
      const mainButton = this.mainButtonsById[id] ?? null;

      if (mainButton) {
        mainButton.setColorBase(CommanderActionMenuUI.COLORS.BF.GREY_MID);
        mainButton.setAlphaBase(0.85);
      }

      const subButtons = this.subButtonsByMainId[id] ?? [];

      for (const subButton of subButtons) {
        subButton.hide();
      }
    }
  }

  public show(): void {
    this.visibleValue = true;

    this.root.show();

    for (const id of this.getMainButtonIds()) {
      this.mainButtonsById[id]?.show();
    }

    if (this.selectedMainButtonId) {
      this.showSubButtonsFor(this.selectedMainButtonId);
      return;
    }

    this.hideAllSubButtons();
  }

  public hide(): void {
    this.visibleValue = false;

    this.root.hide();

    for (const id of this.getMainButtonIds()) {
      this.mainButtonsById[id]?.hide();

      const subButtons = this.subButtonsByMainId[id] ?? [];
      for (const subButton of subButtons) {
        subButton.hide();
      }
    }
  }

  public toggle(): void {
    if (this.visibleValue) {
      this.hide();
      return;
    }

    this.show();
  }

  public destroy(): void {
    const playerId = Player.GetId(this.receiver);

    this.root.destroy();

    if (playerId !== null) {
      CommanderActionMenuUI.instanceByPlayerId[playerId] = null;
    }
  }

  private getMainButtonIds(): string[] {
    const ids: string[] = [];

    for (const definition of this.definitions) {
      ids.push(definition.id);
    }

    return ids;
  }
}

export class CommanderViewUI {
  private static readonly COLORS = UITheme.colors;

  private static readonly layout = {
    centerSize: 20,
    topLineLength: 400,
    lineLength: 4000,
    gap: 20,
    lineThickness: 1,
  };

  private static instanceByPlayerId: Record<number, CommanderViewUI | null> =
    {};

  public readonly root: UI.Container;

  private readonly receiver: mod.Player;
  private readonly playerId: number;

  private readonly verticalTopLine: UI.Container;
  private readonly verticalBottomLine: UI.Container;
  private readonly horizontalRightLine: UI.Container;
  private readonly horizontalLeftLine: UI.Container;

  public constructor(receiver: mod.Player) {
    UITheme.Init();

    const playerId = Player.GetId(receiver);
    if (playerId === null) {
      throw new Error("CommanderViewUI constructor received invalid player");
    }

    this.receiver = receiver;
    this.playerId = playerId;

    this.root = new UI.Container(
      {
        x: 0,
        y: 0,
        width: CommanderViewUI.layout.centerSize,
        height: CommanderViewUI.layout.centerSize,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.OutlineThin,
        bgColor: CommanderViewUI.COLORS.WHITE,
        bgAlpha: 0.6,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      receiver,
    );

    this.verticalTopLine = new UI.Container(
      {
        parent: this.root,
        x: 0,
        y:
          -CommanderViewUI.layout.gap -
          CommanderViewUI.layout.topLineLength / 2,
        width: CommanderViewUI.layout.lineThickness,
        height: CommanderViewUI.layout.topLineLength,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.Solid,
        bgColor: CommanderViewUI.COLORS.BF.GREY_LIGHT,
        bgAlpha: 0.8,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      receiver,
    );

    this.verticalBottomLine = new UI.Container(
      {
        parent: this.root,
        x: 0,
        y: CommanderViewUI.layout.gap + CommanderViewUI.layout.lineLength / 2,
        width: CommanderViewUI.layout.lineThickness,
        height: CommanderViewUI.layout.lineLength,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.Solid,
        bgColor: CommanderViewUI.COLORS.BF.GREY_LIGHT,
        bgAlpha: 0.8,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      receiver,
    );

    this.horizontalRightLine = new UI.Container(
      {
        parent: this.root,
        x: CommanderViewUI.layout.gap + CommanderViewUI.layout.lineLength / 2,
        y: 0,
        width: CommanderViewUI.layout.lineLength,
        height: CommanderViewUI.layout.lineThickness,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.Solid,
        bgColor: CommanderViewUI.COLORS.BF.GREY_LIGHT,
        bgAlpha: 0.8,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      receiver,
    );

    this.horizontalLeftLine = new UI.Container(
      {
        parent: this.root,
        x: -CommanderViewUI.layout.gap - CommanderViewUI.layout.lineLength / 2,
        y: 0,
        width: CommanderViewUI.layout.lineLength,
        height: CommanderViewUI.layout.lineThickness,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.Solid,
        bgColor: CommanderViewUI.COLORS.BF.GREY_LIGHT,
        bgAlpha: 0.8,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      receiver,
    );

    CommanderViewUI.instanceByPlayerId[this.playerId] = this;
    Player.GetOrCreate(receiver);
  }

  public static ShowOrCreate(receiver: mod.Player): CommanderViewUI | null {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return null;

    const existing = CommanderViewUI.instanceByPlayerId[playerId] ?? null;
    if (existing) {
      existing.show();
      return existing;
    }

    return new CommanderViewUI(receiver);
  }

  public static Get(receiver: mod.Player): CommanderViewUI | null {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return null;

    return CommanderViewUI.instanceByPlayerId[playerId] ?? null;
  }

  public static GetByPlayerId(playerId: number): CommanderViewUI | null {
    return CommanderViewUI.instanceByPlayerId[playerId] ?? null;
  }

  public static Show(receiver: mod.Player): void {
    CommanderViewUI.ShowOrCreate(receiver)?.show();
  }

  public static Hide(receiver: mod.Player): void {
    CommanderViewUI.Get(receiver)?.hide();
  }

  public static Toggle(receiver: mod.Player): void {
    const instance = CommanderViewUI.ShowOrCreate(receiver);
    if (!instance) return;

    instance.toggle();
  }

  public static Destroy(receiver: mod.Player): void {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return;

    CommanderViewUI.DestroyByPlayerId(playerId);
  }

  public static DestroyByPlayerId(playerId: number): void {
    const instance = CommanderViewUI.instanceByPlayerId[playerId] ?? null;
    if (!instance) return;

    instance.destroy();
    CommanderViewUI.instanceByPlayerId[playerId] = null;
  }

  public show(): void {
    this.root.show();
  }

  public hide(): void {
    this.root.hide();
  }

  public toggle(): void {
    if (this.root.visible) {
      this.hide();
      return;
    }

    this.show();
  }

  public destroy(): void {
    this.root.destroy();
    CommanderViewUI.instanceByPlayerId[this.playerId] = null;
  }

  public getReceiver(): mod.Player {
    return this.receiver;
  }

  public getPlayerId(): number {
    return this.playerId;
  }
}

type CommanderActionCooldownRow = {
  actionId: CommanderActionId;
  label: mod.Message;
  cooldownSeconds: number;
  root: UI.Container;
  fill: UI.Container;
  labelText: UI.Text;
  timerText: UI.Text;
};

type CommanderActionCooldownSource = {
  actionId: CommanderActionId;
  label: mod.Message;
  cooldownSeconds: number;
};

export class CommanderActionCooldownUI {
  private static readonly COLORS = UITheme.colors;

  private static readonly instanceByPlayerId: Record<
    number,
    CommanderActionCooldownUI | null
  > = {};

  private static readonly cooldownTimerByKey = new Map<string, CooldownTimer>();

  private static readonly layout = {
    panelWidth: 260,
    rowWidth: 260,
    rowHeight: 30,
    rowGap: 6,
    x: 20,
    y: 260,
  };

  private readonly receiver: mod.Player;
  private readonly playerId: number;
  private readonly root: UI.Container;
  private readonly rowsByActionId: Partial<
    Record<CommanderActionId, CommanderActionCooldownRow>
  > = {};

  public constructor(receiver: mod.Player) {
    UITheme.Init();

    const playerId = Player.GetId(receiver);
    if (playerId === null) {
      throw new Error(
        "Cannot create CommanderActionCooldownUI without player id.",
      );
    }

    this.receiver = receiver;
    this.playerId = playerId;

    const actions = CommanderActionCooldownUI.GetActionSources();

    this.root = new UI.Container(
      {
        x: CommanderActionCooldownUI.layout.x,
        y: CommanderActionCooldownUI.layout.y,
        width: CommanderActionCooldownUI.layout.panelWidth,
        height:
          actions.length *
            (CommanderActionCooldownUI.layout.rowHeight +
              CommanderActionCooldownUI.layout.rowGap) -
          CommanderActionCooldownUI.layout.rowGap,
        anchor: mod.UIAnchor.TopLeft,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
        bgFill: mod.UIBgFill.Blur,
        bgAlpha: 1,
        showOutline: false,
      },
      receiver,
    );

    this.createRows(actions);

    CommanderActionCooldownUI.instanceByPlayerId[playerId] = this;

    this.update();
  }

  public static ShowOrCreate(
    receiver: mod.Player,
  ): CommanderActionCooldownUI | null {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return null;

    const existing =
      CommanderActionCooldownUI.instanceByPlayerId[playerId] ?? null;

    if (existing) {
      existing.show();
      return existing;
    }

    return new CommanderActionCooldownUI(receiver);
  }

  public static Get(receiver: mod.Player): CommanderActionCooldownUI | null {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return null;

    return CommanderActionCooldownUI.instanceByPlayerId[playerId] ?? null;
  }

  private static GetActionSources(): CommanderActionCooldownSource[] {
    const sources: CommanderActionCooldownSource[] = [];
    const definitions = CommanderActionMenuUI.defaultButtonDefinitions;

    for (let i = 0; i < definitions.length; i++) {
      const definition = definitions[i];

      if (definition.actionId !== undefined) {
        const action = CommanderActionRegistry.Get(definition.actionId);

        if (action !== null) {
          sources.push({
            actionId: definition.actionId,
            label: definition.label,
            cooldownSeconds: action.config.cooldownSeconds,
          });
        }
      }

      const subButtons = definition.subButtons ?? [];

      for (let j = 0; j < subButtons.length; j++) {
        const subButton = subButtons[j];

        if (subButton.actionId === undefined) continue;

        const action = CommanderActionRegistry.Get(subButton.actionId);

        if (action === null) continue;

        sources.push({
          actionId: subButton.actionId,
          label: subButton.label,
          cooldownSeconds: action.config.cooldownSeconds,
        });
      }
    }

    return sources;
  }

  public static Destroy(receiver: mod.Player): void {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return;

    CommanderActionCooldownUI.DestroyByPlayerId(playerId);
  }

  public static DestroyByPlayerId(playerId: number): void {
    CommanderActionCooldownUI.StopCooldownsForPlayerId(playerId);

    const instance =
      CommanderActionCooldownUI.instanceByPlayerId[playerId] ?? null;

    if (!instance) return;

    instance.destroy();
    CommanderActionCooldownUI.instanceByPlayerId[playerId] = null;
  }

  public static StartCooldown(
    player: mod.Player,
    actionId: CommanderActionId,
  ): void {
    const playerId = Player.GetId(player);
    if (playerId === null) return;

    const action = CommanderActionRegistry.Get(actionId);
    if (action === null) return;

    const cooldownSeconds = action.config.cooldownSeconds;
    if (cooldownSeconds <= 0) return;

    const key = CommanderActionCooldownUI.GetCooldownKey(playerId, actionId);
    const instance =
      CommanderActionCooldownUI.instanceByPlayerId[playerId] ?? null;

    const existingTimer = CommanderActionCooldownUI.cooldownTimerByKey.get(key);
    existingTimer?.stop();

    const timer = new CooldownTimer({
      durationSeconds: cooldownSeconds,
      updateRateSeconds: 1,
      onSecond: () => {
        instance?.update();
      },
      onComplete: () => {
        CommanderActionCooldownUI.cooldownTimerByKey.delete(key);
        instance?.update();
      },
    });

    CommanderActionCooldownUI.cooldownTimerByKey.set(key, timer);
    timer.start();

    instance?.update();
  }

  public static IsOnCooldown(
    player: mod.Player,
    actionId: CommanderActionId,
  ): boolean {
    const playerId = Player.GetId(player);
    if (playerId === null) return false;

    return (
      CommanderActionCooldownUI.GetRemainingSecondsByPlayerId(
        playerId,
        actionId,
      ) > 0
    );
  }

  private static StopCooldownsForPlayerId(playerId: number): void {
    const prefix = `${playerId}_`;

    for (const [key, timer] of CommanderActionCooldownUI.cooldownTimerByKey) {
      if (!key.startsWith(prefix)) continue;

      timer.stop();
      CommanderActionCooldownUI.cooldownTimerByKey.delete(key);
    }
  }

  public static GetRemainingSeconds(
    player: mod.Player,
    actionId: CommanderActionId,
  ): number {
    const playerId = Player.GetId(player);
    if (playerId === null) return 0;

    return CommanderActionCooldownUI.GetRemainingSecondsByPlayerId(
      playerId,
      actionId,
    );
  }

  private static GetRemainingSecondsByPlayerId(
    playerId: number,
    actionId: CommanderActionId,
  ): number {
    const key = CommanderActionCooldownUI.GetCooldownKey(playerId, actionId);
    const timer = CommanderActionCooldownUI.cooldownTimerByKey.get(key);

    return timer?.secondsLeft ?? 0;
  }

  private static GetCooldownKey(
    playerId: number,
    actionId: CommanderActionId,
  ): string {
    return `${playerId}_${actionId}`;
  }

  private static GetProgressByPlayerId(
    playerId: number,
    actionId: CommanderActionId,
  ): number {
    const key = CommanderActionCooldownUI.GetCooldownKey(playerId, actionId);
    const timer = CommanderActionCooldownUI.cooldownTimerByKey.get(key);

    return timer?.progress01 ?? 1;
  }

  private createRows(actions: CommanderActionCooldownSource[]): void {
    for (let i = 0; i < actions.length; i++) {
      const action = actions[i];
      const y =
        i *
        (CommanderActionCooldownUI.layout.rowHeight +
          CommanderActionCooldownUI.layout.rowGap);

      const rowRoot = new UI.Container(
        {
          parent: this.root,
          name: `commander_action_cooldown_${action.actionId}`,
          x: 0,
          y,
          width: CommanderActionCooldownUI.layout.rowWidth,
          height: CommanderActionCooldownUI.layout.rowHeight,
          anchor: mod.UIAnchor.TopLeft,
          visible: true,
          depth: mod.UIDepth.AboveGameUI,
          bgFill: mod.UIBgFill.Solid,
          bgColor: CommanderActionCooldownUI.COLORS.BF.GREY_DARK,
          bgAlpha: 0.85,
          showOutline: true,
          outlineColor: CommanderActionCooldownUI.COLORS.BF.BLUE_BRIGHT,
          outlineAlpha: 0.55,
        },
        this.receiver,
      );

      const fill = new UI.Container(
        {
          parent: rowRoot,
          name: `commander_action_cooldown_${action.actionId}_fill`,
          x: 0,
          y: 0,
          width: 0,
          height: CommanderActionCooldownUI.layout.rowHeight,
          anchor: mod.UIAnchor.CenterLeft,
          visible: true,
          depth: mod.UIDepth.AboveGameUI,
          bgFill: mod.UIBgFill.Solid,
          bgColor: CommanderActionCooldownUI.COLORS.BF.BLUE_BRIGHT,
          bgAlpha: 0.1,
        },
        this.receiver,
      );

      const labelText = new UI.Text(
        {
          parent: rowRoot,
          name: `commander_action_cooldown_${action.actionId}_label`,
          x: 8,
          y: 0,
          width: CommanderActionCooldownUI.layout.rowWidth - 50,
          height: CommanderActionCooldownUI.layout.rowHeight,
          anchor: mod.UIAnchor.CenterLeft,
          visible: true,
          depth: mod.UIDepth.AboveGameUI,
          bgFill: mod.UIBgFill.None,
          message: action.label,
          textSize: UITheme.fontSize.smallest,
          textColor: CommanderActionCooldownUI.COLORS.WHITE,
          textAlpha: 0.8,
          textAnchor: mod.UIAnchor.CenterLeft,
        },
        this.receiver,
      );

      const timerText = new UI.Text(
        {
          parent: rowRoot,
          name: `commander_action_cooldown_${action.actionId}_timer`,
          x: 8,
          y: 0,
          width: 45,
          height: CommanderActionCooldownUI.layout.rowHeight,
          anchor: mod.UIAnchor.CenterRight,
          visible: true,
          depth: mod.UIDepth.AboveGameUI,
          bgFill: mod.UIBgFill.None,
          message: mod.Message(""),
          textSize: UITheme.fontSize.smallest - 2,
          textColor: CommanderActionCooldownUI.COLORS.BF.RED_BRIGHT,
          textAlpha: 0.8,
          textAnchor: mod.UIAnchor.CenterRight,
        },
        this.receiver,
      );

      this.rowsByActionId[action.actionId] = {
        actionId: action.actionId,
        label: action.label,
        cooldownSeconds: action.cooldownSeconds,
        root: rowRoot,
        fill,
        labelText,
        timerText,
      };
    }
  }

  private update(): void {
    for (const actionIdString of Object.keys(this.rowsByActionId)) {
      const actionId = actionIdString as CommanderActionId;
      const row = this.rowsByActionId[actionId];
      if (!row) continue;

      const remaining = CommanderActionCooldownUI.GetRemainingSecondsByPlayerId(
        this.playerId,
        actionId,
      );

      const clampedProgress = CommanderActionCooldownUI.GetProgressByPlayerId(
        this.playerId,
        actionId,
      );

      const isOnCooldown = remaining > 0;

      row.root.setBgColor(
        isOnCooldown
          ? CommanderActionCooldownUI.COLORS.BF.GREY_MID
          : CommanderActionCooldownUI.COLORS.BF.GREY_DARK,
      );
      row.root.setOutlineColor(
        isOnCooldown
          ? CommanderActionCooldownUI.COLORS.BF.RED_BRIGHT
          : CommanderActionCooldownUI.COLORS.BF.BLUE_BRIGHT,
      );
      row.root.setOutlineAlpha(isOnCooldown ? 0.3 : 0.55);

      row.fill.setSize({
        width: CommanderActionCooldownUI.layout.rowWidth * clampedProgress,
        height: CommanderActionCooldownUI.layout.rowHeight,
      });

      row.fill.setBgAlpha(isOnCooldown ? 0.4 : 0.05);

      row.fill.setBgColor(
        isOnCooldown
          ? CommanderActionCooldownUI.COLORS.BF.RED_DARK
          : CommanderActionCooldownUI.COLORS.BF.BLUE_BRIGHT,
      );

      row.labelText.setTextAlpha(isOnCooldown ? 0.3 : 0.8);
      row.timerText.setTextAlpha(isOnCooldown ? 0.8 : 0.5);

      row.labelText.setMessage(row.label);
      row.timerText.setMessage(
        isOnCooldown ? mod.Message("{}", remaining) : mod.Message(""),
      );
    }
  }

  public show(): this {
    this.root.show();
    return this;
  }

  public hide(): this {
    this.root.hide();
    return this;
  }

  public destroy(): void {
    this.root.destroy();
  }
}
