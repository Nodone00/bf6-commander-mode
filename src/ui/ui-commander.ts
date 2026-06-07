import { UI } from "./ui";
import { UITheme } from "./ui-theme";
import { Player } from "../player/player";
import { Teams, TeamsManager } from "../teams/teams";
import { Logger } from "../utils/debugger";
import {
  CommanderTargetStatus,
  CommanderActionCharges,
  CommanderActionContext,
  CommanderActionId,
  CommanderActionRegistry,
  CommanderTargeting,
  CommanderAction,
} from "../commander/action";
import { CooldownTimer } from "../timer/cooldown-timer";
import { CommanderSFX, CommanderSFXManager } from "../commander/sound";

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
          /*{
            id: "vehicle_support_helicopter",
            label: mod.Message(
              mod.stringkeys.commanderMenu.supportVehicleSupportHelicopter,
            ),
            actionId: CommanderActionId.VehicleDropSupportHelicopter,
          },*/
        ],
      },
      {
        id: "cancel",
        label: mod.Message(mod.stringkeys.commanderMenu.cancel),
        onClick: async (player: mod.Player): Promise<void> => {
          const ps = Player.Get(player);
          if (!ps) return;

          CommanderSFXManager.PlayForPlayer(
            player,
            CommanderSFX.CloseCommanderMenu,
          );

          CommanderActionMenuUI.Hide(player);

          await mod.Wait(0.5);
          CommanderActionMenuUI.Hide(player, true);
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
      CommanderSFXManager.PlayForPlayer(
        receiver,
        CommanderSFX.OpenCommanderMenu,
      );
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
    CommanderSFXManager.PlayForPlayer(receiver, CommanderSFX.OpenCommanderMenu);
    menu.show();
  }

  public static async Hide(
    receiver: mod.Player,
    clearCommanderTarget: boolean = false,
  ): Promise<void> {
    const ps = Player.Get(receiver);
    if (!ps) return;

    const menu = CommanderActionMenuUI.Get(receiver);
    if (!menu) return;

    menu.hideAllSubButtons();
    menu.hide();

    mod.EnableUIInputMode(false, receiver);

    if (clearCommanderTarget === true) {
      const ctx: CommanderActionContext = {
        commander: receiver,
        teamId: Teams.GetId(mod.GetTeam(receiver)),
      };

      CommanderTargeting.ClearTarget(ctx);
    }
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

    if (!action.canUse(ctx)) return;

    void CommanderActionMenuUI.Hide(player);

    CommanderActionCooldownUI.ShowOrCreate(player);

    const didUse = await action.use(ctx);
    if (!didUse) return;

    CommanderActionCooldownUI.StartCooldown(player, actionId);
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

  private static instanceByPlayerId: Record<number, CommanderViewUI | null> =
    {};

  public readonly root: UI.Container;

  private readonly receiver: mod.Player;
  private readonly playerId: number;

  public constructor(receiver: mod.Player) {
    UITheme.Init();

    const playerId = Player.GetId(receiver);
    if (playerId === null) {
      throw new Error("CommanderViewUI constructor received invalid player");
    }

    this.receiver = receiver;
    this.playerId = playerId;

    const fullScreenSurface = {
      width: 7800, // Covers at least 7680, for 2x 4k width.
      height: 2200, // Covers at least 2160, for 4k height.
    };

    const gradientSurface = {
      width: 2800, // 3600
      height: 1080, // 1600
    };

    const sideSolidWidth =
      (fullScreenSurface.width - gradientSurface.width) / 2;

    const topSolidHeight =
      (fullScreenSurface.height - gradientSurface.height) / 2;

    this.root = new UI.Container(
      {
        x: 0,
        y: 0,
        width: fullScreenSurface.width,
        height: fullScreenSurface.height,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.None,
        bgColor: CommanderViewUI.COLORS.BLACK,
        bgAlpha: 0,
        visible: true,
        depth: mod.UIDepth.BelowGameUI,
      },
      receiver,
    );

    // Solid top black fill.
    new UI.Container(
      {
        parent: this.root,
        x: 0,
        y: -(gradientSurface.height / 2 + topSolidHeight / 2),
        width: fullScreenSurface.width,
        height: topSolidHeight,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.Solid,
        bgColor: CommanderViewUI.COLORS.BLACK,
        bgAlpha: 1,
        visible: true,
        depth: mod.UIDepth.BelowGameUI,
      },
      receiver,
    );

    // Solid bottom black fill.
    new UI.Container(
      {
        parent: this.root,
        x: 0,
        y: gradientSurface.height / 2 + topSolidHeight / 2,
        width: fullScreenSurface.width,
        height: topSolidHeight,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.Solid,
        bgColor: CommanderViewUI.COLORS.BLACK,
        bgAlpha: 1,
        visible: true,
        depth: mod.UIDepth.BelowGameUI,
      },
      receiver,
    );

    // Solid left black fill.
    new UI.Container(
      {
        parent: this.root,
        x: -(gradientSurface.width / 2 + sideSolidWidth / 2),
        y: 0,
        width: sideSolidWidth,
        height: fullScreenSurface.height,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.Solid,
        bgColor: CommanderViewUI.COLORS.BLACK,
        bgAlpha: 1,
        visible: true,
        depth: mod.UIDepth.BelowGameUI,
      },
      receiver,
    );

    // Solid right black fill.
    new UI.Container(
      {
        parent: this.root,
        x: gradientSurface.width / 2 + sideSolidWidth / 2,
        y: 0,
        width: sideSolidWidth,
        height: fullScreenSurface.height,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.Solid,
        bgColor: CommanderViewUI.COLORS.BLACK,
        bgAlpha: 1,
        visible: true,
        depth: mod.UIDepth.BelowGameUI,
      },
      receiver,
    );

    // Vertical top gradient.
    new UI.Container(
      {
        parent: this.root,
        x: 0,
        y: -gradientSurface.height / 4,
        width: fullScreenSurface.width,
        height: gradientSurface.height / 2,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.GradientTop,
        bgColor: CommanderViewUI.COLORS.BLACK,
        bgAlpha: 1,
        visible: true,
        depth: mod.UIDepth.BelowGameUI,
      },
      receiver,
    );

    // Vertical bottom gradient.
    new UI.Container(
      {
        parent: this.root,
        x: 0,
        y: gradientSurface.height / 4,
        width: fullScreenSurface.width,
        height: gradientSurface.height / 2,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.GradientBottom,
        bgColor: CommanderViewUI.COLORS.BLACK,
        bgAlpha: 1,
        visible: true,
        depth: mod.UIDepth.BelowGameUI,
      },
      receiver,
    );

    // Horizontal left gradient.
    new UI.Container(
      {
        parent: this.root,
        x: -gradientSurface.width / 4,
        y: 0,
        width: gradientSurface.width / 2,
        height: fullScreenSurface.height,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.GradientLeft,
        bgColor: CommanderViewUI.COLORS.BLACK,
        bgAlpha: 1,
        visible: true,
        depth: mod.UIDepth.BelowGameUI,
      },
      receiver,
    );

    // Horizontal right gradient.
    new UI.Container(
      {
        parent: this.root,
        x: gradientSurface.width / 4,
        y: 0,
        width: gradientSurface.width / 2,
        height: fullScreenSurface.height,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.GradientRight,
        bgColor: CommanderViewUI.COLORS.BLACK,
        bgAlpha: 1,
        visible: true,
        depth: mod.UIDepth.BelowGameUI,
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

type CommanderAc130HudActionRow = {
  actionId: CommanderActionId;
  label: mod.Message;
  cooldownSeconds: number;
  maxCharges: number;
  root: UI.Container;
  labelText: UI.Text;
  statusText: UI.Text;
};

type CommanderTargetActionSource = {
  actionId: CommanderActionId;
  label: mod.Message;
  cooldownSeconds: number;
  maxCharges: number;
};

enum CommanderStatus {
  Initializing = "Initializing...",
  Online = "Online",
  Offline = "Offline",
}

export class CommanderTargetUI {
  private static readonly COLORS = UITheme.colors;

  private static readonly instanceByPlayerId: Record<
    number,
    CommanderTargetUI | null
  > = {};

  private layout = {
    rootSize: 4000,

    lineColorAlpha: 1,
    textAlpha: 0.85,
    dimTextAlpha: 0.4,

    centerBoxSize: 30,
    centerGap: 22,

    centerLargerBoxSize: 460,

    innerLineLength: 58,
    crossLineLength: 376,
    horizontalLineLength: 300,
    lineThickness: 1,

    cornerSize: 68,

    actionPanelX: 0, // computed in constructor
    actionPanelY: -75,
    actionRowWidth: 250,
    actionRowHeight: 29,
    actionRowGap: 8,
    actionLabelWidth: 280,
    actionStatusWidth: 120,

    statusX: 0, // computed in constructor
    statusY: 0,
    statusWidth: 300,

    targetX: 40,
    targetY: 175,
    targetWidth: 560,
    targetHeight: 170,

    ladderY: 0,
    ladderHeight: 268,
    ladderTickLarge: 50,
    ladderTickSmall: 25,
    ladderWidth: 110,
  };

  public readonly root: UI.Container;

  private readonly receiver: mod.Player;
  private readonly playerId: number;

  private readonly rightStatusTextRoot: UI.Container;
  private readonly statusText: UI.Text;
  private readonly altitudeText: UI.Text;
  private readonly headingText: UI.Text;
  private readonly targetKeyText: UI.Text;
  private readonly targetStatusText: UI.Text;
  private readonly targetLineText: UI.Text;
  private readonly targetGridText: UI.Text;
  private readonly targetElevationText: UI.Text;

  private readonly actionRows: CommanderAc130HudActionRow[] = [];

  private visibleValue = true;
  private loopVersion = 0;

  public constructor(receiver: mod.Player) {
    const playerId = Player.GetId(receiver);
    if (playerId === null) {
      throw new Error("CommanderTargetUI constructor received invalid player");
    }

    this.receiver = receiver;
    this.playerId = playerId;

    this.layout.statusX =
      this.layout.statusWidth / 2 +
      this.layout.centerLargerBoxSize / 2 +
      this.layout.centerGap +
      100;

    this.layout.actionPanelX =
      -this.layout.actionRowWidth / 2 -
      this.layout.centerLargerBoxSize / 2 -
      this.layout.centerGap -
      100;

    this.root = new UI.Container(
      {
        x: 0,
        y: 0,
        width: this.layout.rootSize,
        height: this.layout.rootSize,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.None,
        bgAlpha: 0,
        visible: true,
        depth: mod.UIDepth.BelowGameUI,
      },
      receiver,
    );

    this.createReticle();
    this.createCornerBrackets();

    const statusUIElements = this.createRightStatusText();
    this.rightStatusTextRoot = statusUIElements.statusRoot;
    this.statusText = statusUIElements.statusText;
    this.altitudeText = statusUIElements.altitudeText;
    this.headingText = statusUIElements.headingText;
    this.targetKeyText = statusUIElements.targetKeyText;
    this.targetStatusText = statusUIElements.targetStatusText;
    this.targetLineText = statusUIElements.targetLineText;
    this.targetGridText = statusUIElements.targetGridText;
    this.targetElevationText = statusUIElements.targetElevationText;

    this.createActionRows();
    this.createElevationLadder();

    CommanderTargetUI.instanceByPlayerId[this.playerId] = this;
    Player.GetOrCreate(receiver);

    this.updateActions();
    this.startUpdateLoop();
  }

  public static ShowOrCreate(receiver: mod.Player): CommanderTargetUI | null {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return null;

    const existing = CommanderTargetUI.instanceByPlayerId[playerId] ?? null;
    if (existing) {
      existing.show();
      return existing;
    }

    return new CommanderTargetUI(receiver);
  }

  public static Get(receiver: mod.Player): CommanderTargetUI | null {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return null;

    return CommanderTargetUI.instanceByPlayerId[playerId] ?? null;
  }

  public static GetByPlayerId(playerId: number): CommanderTargetUI | null {
    return CommanderTargetUI.instanceByPlayerId[playerId] ?? null;
  }

  public static Show(receiver: mod.Player): void {
    CommanderTargetUI.ShowOrCreate(receiver)?.show();
  }

  public static Hide(receiver: mod.Player): void {
    CommanderTargetUI.Get(receiver)?.hide();
  }

  public static Destroy(receiver: mod.Player): void {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return;

    CommanderTargetUI.DestroyByPlayerId(playerId);
  }

  public static DestroyByPlayerId(playerId: number): void {
    const instance = CommanderTargetUI.instanceByPlayerId[playerId] ?? null;
    if (!instance) return;

    instance.destroy();
    CommanderTargetUI.instanceByPlayerId[playerId] = null;
  }

  private createRightStatusText(): {
    statusRoot: UI.Container;
    statusText: UI.Text;
    altitudeText: UI.Text;
    headingText: UI.Text;
    targetKeyText: UI.Text;
    targetStatusText: UI.Text;
    targetLineText: UI.Text;
    targetGridText: UI.Text;
    targetElevationText: UI.Text;
  } {
    const textX = 25;
    const textBaseY = 25;
    const textHeight = 30;

    const rightStatusTextRoot = new UI.Container(
      {
        parent: this.root,
        x: this.layout.statusX,
        y: this.layout.statusY,
        width: this.layout.statusWidth,
        height: this.layout.centerLargerBoxSize,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.None,
        bgAlpha: 1,
        visible: true,
      },
      this.receiver,
    );

    const statusText = this.createText({
      root: rightStatusTextRoot,
      x: textX,
      y: textBaseY,
      width: this.layout.statusWidth,
      height: textHeight,
      anchor: mod.UIAnchor.TopLeft,
      message: mod.Message(mod.stringkeys.commanderView.status_initializing),
      textSize: UITheme.fontSize.smaller,
      textAnchor: mod.UIAnchor.TopLeft,
      textAlpha: this.layout.textAlpha,
    });

    const altitudeText = this.createText({
      root: rightStatusTextRoot,
      x: textX,
      y: textBaseY + textHeight,
      width: this.layout.statusWidth,
      height: textHeight,
      anchor: mod.UIAnchor.TopLeft,
      message: mod.Message(mod.stringkeys.commanderView.altitude, 0),
      textSize: UITheme.fontSize.smaller,
      textAnchor: mod.UIAnchor.TopLeft,
      textAlpha: this.layout.textAlpha,
    });

    const headingText = this.createText({
      root: rightStatusTextRoot,
      x: textX,
      y: textBaseY + textHeight * 2,
      width: this.layout.statusWidth,
      height: textHeight,
      anchor: mod.UIAnchor.TopLeft,
      message: mod.Message(mod.stringkeys.commanderView.heading),
      textSize: UITheme.fontSize.smaller,
      textAnchor: mod.UIAnchor.TopLeft,
      textAlpha: this.layout.textAlpha,
    });

    const targetKeyText = this.createText({
      root: rightStatusTextRoot,
      x: textX,
      y: textBaseY + textHeight * 5,
      width: this.layout.statusWidth,
      height: textHeight,
      anchor: mod.UIAnchor.TopLeft,
      message: mod.Message(mod.stringkeys.commanderView.target),
      textSize: UITheme.fontSize.smaller,
      textAnchor: mod.UIAnchor.TopLeft,
      textAlpha: this.layout.textAlpha,
    });

    const targetLineText = this.createText({
      root: rightStatusTextRoot,
      x: textX,
      y: textBaseY + textHeight * 6,
      width: this.layout.statusWidth,
      height: textHeight,
      anchor: mod.UIAnchor.TopLeft,
      message: mod.Message(mod.stringkeys.commanderView.target_line),
      textSize: UITheme.fontSize.smaller,
      textAnchor: mod.UIAnchor.TopLeft,
      textAlpha: this.layout.textAlpha,
    });

    const targetStatusText = this.createText({
      root: rightStatusTextRoot,
      x: textX,
      y: textBaseY + textHeight * 7,
      width: this.layout.statusWidth,
      height: textHeight,
      anchor: mod.UIAnchor.TopLeft,
      message: mod.Message(
        mod.stringkeys.commanderView.target_status_initializing,
      ),
      textSize: UITheme.fontSize.smaller,
      textAnchor: mod.UIAnchor.TopLeft,
      textAlpha: this.layout.textAlpha,
    });

    const targetGridText = this.createText({
      root: rightStatusTextRoot,
      x: textX,
      y: textBaseY + textHeight * 8,
      width: this.layout.statusWidth,
      height: textHeight,
      anchor: mod.UIAnchor.TopLeft,
      message: mod.Message(mod.stringkeys.commanderView.target_grid_XZ, 0, 0),
      textSize: UITheme.fontSize.smaller,
      textAnchor: mod.UIAnchor.TopLeft,
      textAlpha: this.layout.textAlpha,
    });

    const targetElevationText = this.createText({
      root: rightStatusTextRoot,
      x: textX,
      y: textBaseY + textHeight * 9,
      width: this.layout.statusWidth,
      height: textHeight,
      anchor: mod.UIAnchor.TopLeft,
      message: mod.Message(mod.stringkeys.commanderView.target_elevation_Y, 0),
      textSize: UITheme.fontSize.smaller,
      textAnchor: mod.UIAnchor.TopLeft,
      textAlpha: this.layout.textAlpha,
    });

    return {
      statusRoot: rightStatusTextRoot,
      statusText: statusText,
      altitudeText: altitudeText,
      headingText: headingText,
      targetKeyText: targetKeyText,
      targetStatusText: targetStatusText,
      targetLineText: targetLineText,
      targetGridText: targetGridText,
      targetElevationText: targetElevationText,
    };
  }

  private createReticle(): void {
    const lineLength = this.layout.crossLineLength;
    const horizontalLength = this.layout.horizontalLineLength;
    const gap = this.layout.centerGap;
    const center = this.layout.centerBoxSize;

    this.createBox({
      x: 0,
      y: 0,
      width: center,
      height: center,
      anchor: mod.UIAnchor.Center,
      bgFill: mod.UIBgFill.OutlineThin,
      bgAlpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      x: 0,
      y: -(gap + lineLength / 2),
      width: this.layout.lineThickness,
      height: lineLength,
      anchor: mod.UIAnchor.Center,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      x: 0,
      y: gap + lineLength / 2,
      width: this.layout.lineThickness,
      height: lineLength,
      anchor: mod.UIAnchor.Center,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      x: -(gap + horizontalLength / 2),
      y: 0,
      width: horizontalLength,
      height: this.layout.lineThickness,
      anchor: mod.UIAnchor.Center,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      x: gap + horizontalLength / 2,
      y: 0,
      width: horizontalLength,
      height: this.layout.lineThickness,
      anchor: mod.UIAnchor.Center,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      x: -73,
      y: 0,
      width: this.layout.innerLineLength,
      height: this.layout.lineThickness,
      anchor: mod.UIAnchor.Center,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      x: 73,
      y: 0,
      width: this.layout.innerLineLength,
      height: this.layout.lineThickness,
      anchor: mod.UIAnchor.Center,
      alpha: this.layout.lineColorAlpha,
    });
  }

  private createCornerBrackets(): void {
    const x = this.layout.centerLargerBoxSize / 2 + this.layout.centerGap;
    const y = this.layout.centerLargerBoxSize / 2 + this.layout.centerGap;
    const size = this.layout.cornerSize;
    const thickness = this.layout.lineThickness;

    this.createCornerBracket(-x, -y, size, thickness, true, true);
    this.createCornerBracket(x, -y, size, thickness, false, true);
    this.createCornerBracket(-x, y, size, thickness, true, false);
    this.createCornerBracket(x, y, size, thickness, false, false);
  }

  private createCornerBracket(
    x: number,
    y: number,
    size: number,
    thickness: number,
    left: boolean,
    top: boolean,
  ): void {
    const horizontalX = left ? x + size / 2 : x - size / 2;
    const verticalY = top ? y + size / 2 : y - size / 2;

    this.createLine({
      x: horizontalX,
      y,
      width: size,
      height: thickness,
      anchor: mod.UIAnchor.Center,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      x,
      y: verticalY,
      width: thickness,
      height: size,
      anchor: mod.UIAnchor.Center,
      alpha: this.layout.lineColorAlpha,
    });
  }

  private static GetActionSources(): CommanderTargetActionSource[] {
    const sources: CommanderTargetActionSource[] = [];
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
            maxCharges: action.config.maxCharges,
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
          maxCharges: action.config.maxCharges,
        });
      }
    }

    return sources;
  }

  private createActionRows(): void {
    const actions = CommanderTargetUI.GetActionSources();

    const actionRowsRootHeight =
      actions.length * this.layout.actionRowHeight +
      (actions.length - 1) * this.layout.actionRowGap;

    const actionRowsRoot = new UI.Container(
      {
        parent: this.root,
        x: this.layout.actionPanelX,
        y: this.layout.actionPanelY,
        width: this.layout.actionRowWidth,
        height: actionRowsRootHeight,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.None,
        bgAlpha: 0,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      this.receiver,
    );

    for (let i = 0; i < actions.length; i++) {
      const action = actions[i];

      const y = i * (this.layout.actionRowHeight + this.layout.actionRowGap);

      const rowRoot = new UI.Container(
        {
          parent: actionRowsRoot,
          x: 0,
          y,
          width: this.layout.actionRowWidth,
          height: this.layout.actionRowHeight,
          anchor: mod.UIAnchor.TopLeft,
          bgFill: mod.UIBgFill.None,
          bgAlpha: 0,
          visible: true,
          depth: mod.UIDepth.AboveGameUI,
        },
        this.receiver,
      );

      const labelText = new UI.Text(
        {
          parent: rowRoot,
          x: 0,
          y: 0,
          width: this.layout.actionLabelWidth,
          height: this.layout.actionRowHeight,
          anchor: mod.UIAnchor.TopLeft,
          bgFill: mod.UIBgFill.None,
          message: action.label,
          textSize: UITheme.fontSize.smaller,
          textColor: CommanderTargetUI.COLORS.WHITE,
          textAlpha: this.layout.textAlpha,
          textAnchor: mod.UIAnchor.CenterLeft,
          visible: true,
          depth: mod.UIDepth.AboveGameUI,
        },
        this.receiver,
      );

      const statusText = new UI.Text(
        {
          parent: rowRoot,
          x: 0,
          y: 0,
          width: this.layout.actionStatusWidth,
          height: this.layout.actionRowHeight,
          anchor: mod.UIAnchor.TopRight,
          bgFill: mod.UIBgFill.None,
          message: mod.Message(""),
          textSize: UITheme.fontSize.smaller,
          textColor: CommanderTargetUI.COLORS.BF.GREEN_BRIGHT,
          textAlpha: this.layout.textAlpha,
          textAnchor: mod.UIAnchor.CenterRight,
          visible: true,
          depth: mod.UIDepth.AboveGameUI,
        },
        this.receiver,
      );

      this.actionRows.push({
        actionId: action.actionId,
        label: action.label,
        cooldownSeconds: action.cooldownSeconds,
        maxCharges: action.maxCharges,
        root: rowRoot,
        labelText,
        statusText,
      });
    }
  }

  private createElevationLadder(): void {
    const width = this.layout.ladderWidth;
    const height = this.layout.ladderHeight;
    const tickLarge = this.layout.ladderTickLarge;
    const tickSmall = this.layout.ladderTickSmall;

    const elevationRoot = new UI.Container(
      {
        parent: this.root,
        x: this.layout.statusX + this.layout.statusWidth + 25,
        y: width / 2 + this.layout.ladderY,
        width,
        height,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.None,
        bgAlpha: 0,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      this.receiver,
    );

    this.createLine({
      root: elevationRoot,
      x: 0,
      y: 0,
      width: 1,
      height,
      anchor: mod.UIAnchor.CenterLeft,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      root: elevationRoot,
      x: 0,
      y: 0,
      width: tickLarge,
      height: 1,
      anchor: mod.UIAnchor.TopLeft,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      root: elevationRoot,
      x: 0,
      y: height / 2,
      width: tickLarge,
      height: 1,
      anchor: mod.UIAnchor.TopLeft,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      root: elevationRoot,
      x: 0,
      y: height,
      width: tickLarge,
      height: 1,
      anchor: mod.UIAnchor.TopLeft,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      root: elevationRoot,
      x: 0,
      y: height * 0.25,
      width: tickSmall,
      height: 1,
      anchor: mod.UIAnchor.TopLeft,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      root: elevationRoot,
      x: 0,
      y: height * 0.75,
      width: tickSmall,
      height: 1,
      anchor: mod.UIAnchor.TopLeft,
      alpha: this.layout.lineColorAlpha,
    });

    this.createBox({
      root: elevationRoot,
      x: -7,
      y: height / 2 - 7,
      width: 14,
      height: 14,
      anchor: mod.UIAnchor.TopLeft,
      bgFill: mod.UIBgFill.Solid,
      bgAlpha: 0.75,
    });

    this.createText({
      root: elevationRoot,
      x: 63,
      y: -9,
      width: 50,
      height: 20,
      anchor: mod.UIAnchor.TopLeft,
      message: mod.Message(mod.stringkeys.commanderView.fourtyfive),
      textSize: 16,
      textAnchor: mod.UIAnchor.CenterLeft,
      textAlpha: this.layout.textAlpha,
    });

    this.createText({
      root: elevationRoot,
      x: 63,
      y: height / 2 - 9,
      width: 50,
      height: 20,
      anchor: mod.UIAnchor.TopLeft,
      message: mod.Message(mod.stringkeys.commanderView.zero),
      textSize: 16,
      textAnchor: mod.UIAnchor.CenterLeft,
      textAlpha: this.layout.textAlpha,
    });

    this.createText({
      root: elevationRoot,
      x: 63,
      y: height - 9,
      width: 50,
      height: 20,
      anchor: mod.UIAnchor.TopLeft,
      message: mod.Message(mod.stringkeys.commanderView.minusfourtyfive),
      textSize: 16,
      textAnchor: mod.UIAnchor.CenterLeft,
      textAlpha: this.layout.textAlpha,
    });
  }

  private createLine(params: {
    root?: UI.Container;
    x: number;
    y: number;
    width: number;
    height: number;
    anchor: mod.UIAnchor;
    alpha: number;
  }): UI.Container {
    const parent = params.root ?? this.root;

    return new UI.Container(
      {
        parent: parent,
        x: params.x,
        y: params.y,
        width: params.width,
        height: params.height,
        anchor: params.anchor,
        bgFill: mod.UIBgFill.Solid,
        bgColor: CommanderTargetUI.COLORS.BF.GREY_LIGHT,
        bgAlpha: params.alpha,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      this.receiver,
    );
  }

  private createBox(params: {
    root?: UI.Container;
    x: number;
    y: number;
    width: number;
    height: number;
    anchor: mod.UIAnchor;
    bgFill: mod.UIBgFill;
    bgAlpha: number;
  }): UI.Container {
    const parent = params.root ?? this.root;

    return new UI.Container(
      {
        parent: parent,
        x: params.x,
        y: params.y,
        width: params.width,
        height: params.height,
        anchor: params.anchor,
        bgFill: params.bgFill,
        bgColor: CommanderTargetUI.COLORS.BF.GREY_LIGHT,
        bgAlpha: params.bgAlpha,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      this.receiver,
    );
  }

  private createText(params: {
    root?: UI.Container;
    x: number;
    y: number;
    width: number;
    height: number;
    anchor: mod.UIAnchor;
    message: mod.Message;
    textSize: number;
    textAnchor: mod.UIAnchor;
    textAlpha: number;
  }): UI.Text {
    const parent = params.root ?? this.root;

    return new UI.Text(
      {
        parent: parent,
        x: params.x,
        y: params.y,
        width: params.width,
        height: params.height,
        anchor: params.anchor,
        bgFill: mod.UIBgFill.None,
        message: params.message,
        textSize: params.textSize,
        textColor: CommanderTargetUI.COLORS.WHITE,
        textAlpha: params.textAlpha,
        textAnchor: params.textAnchor,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      this.receiver,
    );
  }

  public updateCommanderStatus(
    status: CommanderStatus,
    altitudeFeet?: number,
  ): void {
    let statusMessage: mod.Message;
    let statusColor: mod.Vector;

    switch (status) {
      case CommanderStatus.Initializing:
        statusMessage = mod.Message(
          mod.stringkeys.commanderView.status_initializing,
        );
        statusColor = CommanderTargetUI.COLORS.BF.GREY_MID_LIGHT;
        break;
      case CommanderStatus.Online:
        statusMessage = mod.Message(mod.stringkeys.commanderView.status_online);
        statusColor = CommanderTargetUI.COLORS.BF.GREY_LIGHT;
        break;
      case CommanderStatus.Offline:
        statusMessage = mod.Message(
          mod.stringkeys.commanderView.status_offline,
        );
        statusColor = CommanderTargetUI.COLORS.BF.RED_BRIGHT;
        break;
    }

    this.statusText.setMessage(statusMessage);
    this.statusText.setTextColor(statusColor);

    this.altitudeText.setMessage(
      altitudeFeet != null
        ? mod.Message(mod.stringkeys.commanderView.altitude, altitudeFeet)
        : mod.Message(mod.stringkeys.commanderView.altitude, 0),
    );
  }

  public updateTarget(
    status: CommanderTargetStatus,
    gridX?: number,
    gridZ?: number,
    elevationFeet?: number,
  ): void {
    let targetStatusMessage: mod.Message;
    let targetStatusColor: mod.Vector;

    switch (status) {
      case CommanderTargetStatus.Initializing:
        targetStatusMessage = mod.Message(
          mod.stringkeys.commanderView.target_status_initializing,
        );
        targetStatusColor = CommanderTargetUI.COLORS.BF.GREY_MID_LIGHT;
        break;
      case CommanderTargetStatus.Ready:
        targetStatusMessage = mod.Message(
          mod.stringkeys.commanderView.target_status_ready,
        );
        targetStatusColor = CommanderTargetUI.COLORS.BF.GREEN_BRIGHT;
        break;
      case CommanderTargetStatus.Locked:
        targetStatusMessage = mod.Message(
          mod.stringkeys.commanderView.target_status_locked,
        );
        targetStatusColor = CommanderTargetUI.COLORS.BF.RED_BRIGHT;
        break;
      case CommanderTargetStatus.Acquiring:
        targetStatusMessage = mod.Message(
          mod.stringkeys.commanderView.target_status_acquiring,
        );
        targetStatusColor = CommanderTargetUI.COLORS.BF.YELLOW_BRIGHT;
        break;
      case CommanderTargetStatus.Failed:
        targetStatusMessage = mod.Message(
          mod.stringkeys.commanderView.target_status_failed,
        );
        targetStatusColor = CommanderTargetUI.COLORS.BF.RED_BRIGHT;
        break;
    }

    this.targetStatusText.setMessage(targetStatusMessage);
    this.targetStatusText.setTextColor(targetStatusColor);

    this.targetGridText.setMessage(
      gridX != null && gridZ != null
        ? mod.Message(mod.stringkeys.commanderView.target_grid_XZ, gridX, gridZ)
        : mod.Message(mod.stringkeys.commanderView.target_grid_none),
    );
    this.targetGridText.setTextColor(
      gridX == null || gridZ == null
        ? CommanderTargetUI.COLORS.BF.GREY_LIGHT
        : CommanderTargetUI.COLORS.WHITE,
    );

    this.targetElevationText.setMessage(
      elevationFeet != null
        ? mod.Message(
            mod.stringkeys.commanderView.target_elevation_Y,
            elevationFeet,
          )
        : mod.Message(mod.stringkeys.commanderView.target_elevation_none),
    );
    this.targetElevationText.setTextColor(
      elevationFeet == null
        ? CommanderTargetUI.COLORS.BF.GREY_LIGHT
        : CommanderTargetUI.COLORS.WHITE,
    );
  }

  private updateActions(): void {
    for (const row of this.actionRows) {
      const charges = CommanderActionCharges.GetCharges(
        this.playerId,
        row.actionId,
      );

      const maxCharges = CommanderActionCharges.GetMaxCharges(row.actionId);

      const remaining = CommanderActionCooldownUI.GetRemainingSeconds(
        this.receiver,
        row.actionId,
      );

      const hasCharges = charges > 0;
      const statusMessage =
        hasCharges && remaining > 0
          ? mod.Message(
              mod.stringkeys.commanderActions.chargesReadyLoading,
              charges,
              maxCharges,
              remaining,
            )
          : hasCharges
            ? mod.Message(
                mod.stringkeys.commanderActions.chargesReady,
                charges,
                maxCharges,
              )
            : remaining <= 0
              ? mod.Message(mod.stringkeys.commanderActions.chargesEmpty)
              : mod.Message(
                  mod.stringkeys.commanderActions.chargesLoading,
                  remaining,
                );

      row.statusText.setMessage(statusMessage);
      row.statusText.setTextColor(
        hasCharges
          ? CommanderTargetUI.COLORS.BF.GREEN_BRIGHT
          : CommanderTargetUI.COLORS.BF.RED_BRIGHT,
      );
      row.statusText.setTextAlpha(this.layout.textAlpha);

      row.labelText.setTextAlpha(
        hasCharges ? this.layout.textAlpha : this.layout.dimTextAlpha,
      );
    }
  }

  private async startUpdateLoop(): Promise<void> {
    this.loopVersion++;
    const version = this.loopVersion;

    while (this.loopVersion === version) {
      if (this.visibleValue) {
        this.updateActions();
      }

      await mod.Wait(1);
    }
  }

  public show(): void {
    this.visibleValue = true;
    this.root.show();
    this.updateActions();
  }

  public hide(): void {
    this.visibleValue = false;
    this.root.hide();
  }

  public destroy(): void {
    this.loopVersion++;
    this.root.destroy();
    CommanderTargetUI.instanceByPlayerId[this.playerId] = null;
  }
}

type CommanderActionCooldownRow = {
  actionId: CommanderActionId;
  label: mod.Message;
  cooldownSeconds: number;
  maxCharges: number;
  root: UI.Container;
  fill: UI.Container;
  chargesText: UI.Text;
  labelText: UI.Text;
  timerText: UI.Text;
};

type CommanderActionCooldownSource = {
  actionId: CommanderActionId;
  label: mod.Message;
  cooldownSeconds: number;
  maxCharges: number;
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

    CommanderActionCharges.RegisterUIUpdate(playerId, () => {
      this.update();
    });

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
            maxCharges: action.config.maxCharges,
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
          maxCharges: action.config.maxCharges,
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

    CommanderActionCharges.UnregisterUIUpdate(playerId);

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

    CommanderActionCooldownUI.StartCooldownByPlayerId(playerId, actionId);
  }

  private static StartCooldownByPlayerId(
    playerId: number,
    actionId: CommanderActionId,
  ): void {
    const action = CommanderActionRegistry.Get(actionId);
    if (action === null) return;

    const cooldownSeconds = action.config.cooldownSeconds;
    if (cooldownSeconds <= 0) return;

    const key = CommanderActionCooldownUI.GetCooldownKey(playerId, actionId);
    const instance =
      CommanderActionCooldownUI.instanceByPlayerId[playerId] ?? null;

    if (CommanderActionCooldownUI.cooldownTimerByKey.has(key)) return;

    const timer = new CooldownTimer({
      durationSeconds: cooldownSeconds,
      updateRateSeconds: 1,
      onSecond: () => {
        instance?.update();
      },
      onComplete: () => {
        CommanderActionCooldownUI.cooldownTimerByKey.delete(key);

        const chargesBefore = CommanderActionCharges.GetCharges(
          playerId,
          actionId,
        );

        CommanderActionCharges.AddCharge(playerId, actionId);

        const charges = CommanderActionCharges.GetCharges(playerId, actionId);
        const maxCharges = CommanderActionCharges.GetMaxCharges(actionId);

        if (charges > chargesBefore) {
          const player = Player.Get(playerId)?.playerObject ?? null;

          if (player !== null) {
            CommanderSFXManager.PlayForPlayer(player, CommanderSFX.WeaponReady);
          }
        }

        if (charges < maxCharges) {
          CommanderActionCooldownUI.StartCooldownByPlayerId(playerId, actionId);
          return;
        }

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

      const chargesText = new UI.Text(
        {
          parent: rowRoot,
          name: `commander_action_cooldown_${action.actionId}_charges`,
          x: 8,
          y: 0,
          width: 48,
          height: CommanderActionCooldownUI.layout.rowHeight,
          anchor: mod.UIAnchor.CenterLeft,
          visible: true,
          depth: mod.UIDepth.AboveGameUI,
          bgFill: mod.UIBgFill.None,
          message: mod.Message(
            mod.stringkeys.commanderMenu.cooldownCharges,
            0,
            0,
          ),
          textSize: UITheme.fontSize.smaller,
          textColor: CommanderActionCooldownUI.COLORS.WHITE,
          textAlpha: 1,
          textAnchor: mod.UIAnchor.CenterLeft,
        },
        this.receiver,
      );

      const labelText = new UI.Text(
        {
          parent: rowRoot,
          name: `commander_action_cooldown_${action.actionId}_label`,
          x: 58,
          y: 0,
          width: CommanderActionCooldownUI.layout.rowWidth - 58,
          height: CommanderActionCooldownUI.layout.rowHeight,
          anchor: mod.UIAnchor.CenterLeft,
          visible: true,
          depth: mod.UIDepth.AboveGameUI,
          bgFill: mod.UIBgFill.None,
          message: action.label,
          textSize: UITheme.fontSize.smaller,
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
          textColor: CommanderActionCooldownUI.COLORS.WHITE,
          textAlpha: 0.8,
          textAnchor: mod.UIAnchor.CenterRight,
        },
        this.receiver,
      );

      this.rowsByActionId[action.actionId] = {
        actionId: action.actionId,
        label: action.label,
        cooldownSeconds: action.cooldownSeconds,
        maxCharges: action.maxCharges,
        root: rowRoot,
        fill,
        chargesText,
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

      const charges = CommanderActionCharges.GetCharges(
        this.playerId,
        row.actionId,
      );

      const maxCharges = CommanderActionCharges.GetMaxCharges(row.actionId);

      const isRecharging = remaining > 0;
      const hasCharges = charges > 0;
      const isFull = maxCharges > 0 && charges >= maxCharges;
      const isEmpty = charges <= 0;

      const fillProgress = isFull ? 1 : clampedProgress;

      row.chargesText.setMessage(
        mod.Message(
          mod.stringkeys.commanderMenu.cooldownCharges,
          charges,
          maxCharges,
        ),
      );

      row.root.setBgColor(
        isRecharging
          ? CommanderActionCooldownUI.COLORS.BF.GREY_MID
          : CommanderActionCooldownUI.COLORS.BF.GREY_DARK,
      );
      row.root.setOutlineColor(
        isEmpty
          ? CommanderActionCooldownUI.COLORS.BF.RED_BRIGHT
          : CommanderActionCooldownUI.COLORS.BF.BLUE_BRIGHT,
      );
      row.root.setOutlineAlpha(isEmpty ? 0.3 : 0.55);

      row.fill.setSize({
        width: CommanderActionCooldownUI.layout.rowWidth * fillProgress,
        height: CommanderActionCooldownUI.layout.rowHeight,
      });
      row.fill.setBgAlpha(isRecharging ? 0.35 : hasCharges ? 0.4 : 0.05);
      row.fill.setBgColor(
        isEmpty
          ? CommanderActionCooldownUI.COLORS.BF.RED_DARK
          : CommanderActionCooldownUI.COLORS.BF.BLUE_BRIGHT,
      );

      row.labelText.setTextAlpha(isEmpty ? 0.3 : 0.8);
      row.labelText.setMessage(row.label);

      row.timerText.setTextColor(
        isEmpty
          ? CommanderActionCooldownUI.COLORS.BF.RED_BRIGHT
          : CommanderActionCooldownUI.COLORS.WHITE,
      );
      row.timerText.setTextAlpha(hasCharges ? 0.8 : 0.5);
      row.timerText.setMessage(
        isRecharging ? mod.Message("{}", remaining) : mod.Message(""),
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
