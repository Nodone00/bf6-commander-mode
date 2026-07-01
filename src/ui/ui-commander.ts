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
} from "../commander/action";
import {
  CommanderPlayerSFX,
  CommanderSFX,
  CommanderSFXManager,
} from "../commander/sound";
import {
  CommanderManager,
  CommanderStatus,
} from "../commander/commander-manager";
import { CameraZoomLevel } from "../commander/camera";
import { DEBUG_CONFIG } from "../main";
import { CommanderOrders } from "../commander/orders";
import { CommanderOrderType } from "../commander/commander-manager";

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

type CommanderActionMenuButtonVisualState = {
  available: boolean;
  selected: boolean;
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
        id: "team_order",
        label: mod.Message(mod.stringkeys.commanderActionsUI.commanderOrder),
        subButtons: [
          {
            id: "team_order_attack",
            label: mod.Message(mod.stringkeys.commanderActionsUI.attackOrder),
            disabledOnClick: true,
            onClick: async (player: mod.Player): Promise<void> => {
              await CommanderActionMenuUI.GiveTeamOrder(
                player,
                CommanderOrderType.Attack,
              );
            },
          },
          {
            id: "team_order_defend",
            label: mod.Message(mod.stringkeys.commanderActionsUI.defendOrder),
            disabledOnClick: true,
            onClick: async (player: mod.Player): Promise<void> => {
              await CommanderActionMenuUI.GiveTeamOrder(
                player,
                CommanderOrderType.Defend,
              );
            },
          },
        ],
      },
      {
        id: "infantry_scan",
        label: mod.Message(mod.stringkeys.commanderMenu.supportInfantryScan),
        actionId: CommanderActionId.InfantryScan,
      },
      {
        id: "uav",
        label: mod.Message(mod.stringkeys.commanderMenu.supportUAV),
        actionId: CommanderActionId.UAV,
      },
      {
        id: "missile_strike",
        label: mod.Message(
          mod.stringkeys.commanderMenu.airstrikePrecisionStrike,
        ),
        actionId: CommanderActionId.MissileStrike,
      },
      {
        id: "artillery_strike",
        label: mod.Message(mod.stringkeys.commanderMenu.artillery),
        actionId: CommanderActionId.Artillery,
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
          /*{
            id: "vehicle_light_transport",
            label: mod.Message(
              mod.stringkeys.commanderMenu.supportVehicleLightTransport,
            ),
            actionId: CommanderActionId.VehicleDropLightTransport,
          },*/
          {
            id: "vehicle_heavy_transport",
            label: mod.Message(
              mod.stringkeys.commanderMenu.supportVehicleHeavyTransport,
            ),
            actionId: CommanderActionId.VehicleDropHeavyTransport,
          },
          /*{
            id: "vehicle_antiair",
            label: mod.Message(
              mod.stringkeys.commanderMenu.supportVehicleAntiAir,
            ),
            actionId: CommanderActionId.VehicleDropAntiAir,
          },*/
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
            CommanderPlayerSFX.CloseCommanderMenu,
          );

          CommanderActionMenuUI.Hide(player, true);

          ps.SetCommanderMenuDisabled(true);
          await mod.Wait(0.5);
          ps.SetCommanderMenuDisabled(false);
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
  private readonly mainDefinitionById: Record<
    string,
    CommanderMainButtonDefinition
  > = {};

  private readonly subButtonsByMainId: Record<string, UI.Button[]> = {};
  private readonly subDefinitionsByMainId: Record<
    string,
    CommanderSubButtonDefinition[]
  > = {};

  private readonly buttonVisualStateById: Record<
    string,
    CommanderActionMenuButtonVisualState | undefined
  > = {};

  private selectedMainButtonId: string | null = null;
  private visibleValue = true;

  public constructor(
    receiver: mod.Player,
    definitions: CommanderMainButtonDefinition[] = CommanderActionMenuUI.defaultButtonDefinitions,
  ) {
    this.receiver = receiver;
    this.definitions = definitions;

    const menuOffset = 15;

    this.root = new UI.Container(
      {
        // Top-left corner starts at screen center (+10).
        x: CommanderActionMenuUI.layout.menuWidth / 2 + menuOffset,
        y: CommanderActionMenuUI.layout.menuHeight / 2 + menuOffset,

        width: CommanderActionMenuUI.layout.menuWidth,
        height: CommanderActionMenuUI.layout.menuHeight,
        anchor: mod.UIAnchor.Center,

        visible: false,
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

    this.root.show();
  }

  public static ShowOrCreate(
    receiver: mod.Player,
    definitions: CommanderMainButtonDefinition[] = CommanderActionMenuUI.defaultButtonDefinitions,
  ): CommanderActionMenuUI | null {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return null;
    mod.EnableUIInputMode(true, receiver);

    mod.EnableUIInputMode(true, receiver);
    CommanderSFXManager.PlayForPlayer(
      receiver,
      CommanderPlayerSFX.OpenCommanderMenu,
    );

    const existing = CommanderActionMenuUI.instanceByPlayerId[playerId] ?? null;
    if (existing) {
      existing.show();
      return existing;
    }

    return new CommanderActionMenuUI(receiver, definitions);
  }

  public static Get(receiver: mod.Player): CommanderActionMenuUI | null {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return null;

    return CommanderActionMenuUI.instanceByPlayerId[playerId] ?? null;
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
    const ps = Player.Get(player);
    if (!ps) return;

    const teamId = Teams.GetId(mod.GetTeam(player));

    const action = CommanderActionRegistry.Get(actionId);
    if (action === null) {
      ps.SetCommanderMenuDisabled(false);
      Logger.NewError(
        "CommanderActionMenuUI.UseAction",
        `Invalid action ID: ${actionId}`,
        3,
      );
      return;
    }
    const ctx: CommanderActionContext = {
      commander: player,
      teamId,
    };

    if (!action.canUse(ctx)) {
      CommanderActionMenuUI.Get(player)?.refreshButtonAvailabilityVisuals();
      ps.SetCommanderMenuDisabled(false);
      return;
    }

    void CommanderActionMenuUI.Hide(player);

    if (DEBUG_CONFIG.commanderSpawnMode === "camera") {
      CommanderTargetUI.ShowOrCreate(player);
    }

    void mod.Wait(0.1).then(() => ps.SetCommanderMenuDisabled(false));

    const didUse = await action.use(ctx);
    if (!didUse) return;

    if (DEBUG_CONFIG.commanderSpawnMode !== "ground") {
      CommanderTargetUI.StartCooldown(player, actionId);
    }
  }

  private static async GiveTeamOrder(
    player: mod.Player,
    orderType: CommanderOrderType,
  ): Promise<void> {
    const ps = Player.Get(player);
    if (!ps) return;

    ps.SetCommanderMenuDisabled(true);

    const ctx: CommanderActionContext = {
      commander: player,
      teamId: Teams.GetId(mod.GetTeam(player)),
    };

    const didGiveOrder = CommanderOrders.Give(ctx, orderType);

    if (didGiveOrder) {
      await CommanderActionMenuUI.Hide(player, true);
    }

    await mod.Wait(0.1);
    ps.SetCommanderMenuDisabled(false);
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
      this.mainDefinitionById[definition.id] = definition;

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
      this.subDefinitionsByMainId[definition.id] = subButtonDefinitions;
    }
  }

  private getReceiverTeamId(): number {
    return Teams.GetId(mod.GetTeam(this.receiver));
  }

  private getReceiverPlayerId(): number | null {
    return Player.GetId(this.receiver);
  }

  private isActionAvailable(actionId: CommanderActionId): boolean {
    const playerId = this.getReceiverPlayerId();
    if (playerId === null) return false;

    const teamId = this.getReceiverTeamId();

    const isEnabled = CommanderActionRegistry.IsActionEnabledForTeam(
      teamId,
      actionId,
    );

    if (!isEnabled) return false;

    const charges = CommanderActionCharges.GetCharges(playerId, actionId);

    return charges > 0;
  }

  private isDefinitionAvailable(
    definition: CommanderMainButtonDefinition | CommanderSubButtonDefinition,
  ): boolean {
    if (definition.buttonEnabled === false) return false;

    if (definition.actionId === undefined) {
      return true;
    }

    return this.isActionAvailable(definition.actionId);
  }

  private hasAnyAvailableSubButton(mainButtonId: string): boolean {
    const subDefinitions = this.subDefinitionsByMainId[mainButtonId] ?? [];

    if (subDefinitions.length === 0) return false;

    for (let i = 0; i < subDefinitions.length; i++) {
      if (this.isDefinitionAvailable(subDefinitions[i])) {
        return true;
      }
    }

    return false;
  }

  private isMainButtonVisuallyAvailable(
    definition: CommanderMainButtonDefinition,
  ): boolean {
    if (definition.buttonEnabled === false) return false;

    if (definition.actionId !== undefined) {
      return this.isActionAvailable(definition.actionId);
    }

    const subDefinitions = definition.subButtons ?? [];

    if (subDefinitions.length > 0) {
      return this.hasAnyAvailableSubButton(definition.id);
    }

    return true;
  }

  private refreshButtonAvailabilityVisuals(): void {
    for (const id of this.getMainButtonIds()) {
      const mainButton = this.mainButtonsById[id] ?? null;
      const mainDefinition = this.mainDefinitionById[id] ?? null;

      if (mainButton !== null && mainDefinition !== null) {
        const isSelected = id === this.selectedMainButtonId;
        const isAvailable = this.isMainButtonVisuallyAvailable(mainDefinition);

        this.applyButtonAvailabilityVisualIfChanged(
          id,
          mainButton,
          isAvailable,
          isSelected,
          mainDefinition.id === "cancel",
        );
      }

      const subButtons = this.subButtonsByMainId[id] ?? [];
      const subDefinitions = this.subDefinitionsByMainId[id] ?? [];

      for (let i = 0; i < subButtons.length; i++) {
        const subButton = subButtons[i];
        const subDefinition = subDefinitions[i];

        if (subDefinition === undefined) continue;

        const isAvailable = this.isDefinitionAvailable(subDefinition);
        const subVisualId = `${id}:${subDefinition.id}`;

        this.applyButtonAvailabilityVisualIfChanged(
          subVisualId,
          subButton,
          isAvailable,
          false,
          subDefinition.id === "cancel",
        );
      }
    }
  }

  public static RefreshForPlayerId(playerId: number): void {
    const instance = CommanderActionMenuUI.instanceByPlayerId[playerId] ?? null;
    if (instance === null) return;

    instance.refreshButtonAvailabilityVisuals();
  }

  private applyButtonAvailabilityVisualIfChanged(
    visualId: string,
    button: UI.Button,
    available: boolean,
    selected: boolean,
    isCancelButton: boolean,
  ): void {
    const previous = this.buttonVisualStateById[visualId];

    if (
      previous !== undefined &&
      previous.available === available &&
      previous.selected === selected
    ) {
      return;
    }

    this.buttonVisualStateById[visualId] = {
      available,
      selected,
    };

    this.applyButtonAvailabilityVisual(
      button,
      available,
      selected,
      isCancelButton,
    );
  }

  private applyButtonAvailabilityVisual(
    button: UI.Button,
    available: boolean,
    selected: boolean,
    isCancelButton: boolean,
  ): void {
    const normalColor = isCancelButton
      ? CommanderActionMenuUI.COLORS.BF.RED_DARK
      : CommanderActionMenuUI.COLORS.BF.GREY_MID;

    const selectedColor = isCancelButton
      ? CommanderActionMenuUI.COLORS.BF.RED_DARK
      : CommanderActionMenuUI.COLORS.BF.BLUE_DARK;

    const baseColor = selected ? selectedColor : normalColor;

    //button.setEnabled(available);
    button.setColorBase(baseColor);
    button.setColorDisabled(normalColor);

    if (available) {
      button.setAlphaBase(selected ? 1 : 0.85);
      button.setAlphaHover(1);
      button.setAlphaFocused(1);
      button.setAlphaPressed(0.45);
      button.setAlphaDisabled(0.25);
      button.setLabelTextAlpha(CommanderActionMenuUI.ALPHA.full);
      button.setColorHover(CommanderActionMenuUI.COLORS.BF.BLUE_DARK);
      button.setColorFocused(CommanderActionMenuUI.COLORS.BF.BLUE_DARK);
      return;
    }

    button.setAlphaBase(0.25);
    button.setAlphaHover(0.6);
    button.setAlphaFocused(0.6);
    button.setAlphaPressed(0.25);
    button.setAlphaDisabled(0.18);
    button.setLabelTextAlpha(0.25);
    button.setColorHover(CommanderActionMenuUI.COLORS.BF.RED_DARK);
    button.setColorFocused(CommanderActionMenuUI.COLORS.BF.RED_DARK);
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
        bgColor:
          definition.id === "cancel"
            ? CommanderActionMenuUI.COLORS.BF.RED_DARK
            : CommanderActionMenuUI.COLORS.BF.GREY_MID,
        bgAlpha: 0.98,

        buttonEnabled: definition.buttonEnabled ?? true,
        disabledOnClick: definition.disabledOnClick ?? false,

        baseColor:
          definition.id === "cancel"
            ? CommanderActionMenuUI.COLORS.BF.RED_DARK
            : CommanderActionMenuUI.COLORS.BF.GREY_MID,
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
            const ps = Player.Get(player);
            if (!ps) return;

            ps.SetCommanderMenuDisabled(true);
            await CommanderActionMenuUI.UseAction(player, definition.actionId);
            ps.SetCommanderMenuDisabled(false);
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
      const ps = Player.Get(player);
      if (!ps) return;

      ps.SetCommanderMenuDisabled(true);
      await CommanderActionMenuUI.UseAction(player, definition.actionId);

      return;
    }

    if (definition.onClick) {
      await definition.onClick(player);
    }

    if (this.selectedMainButtonId === null) {
      this.showSubButtonsFor(definition.id);
    } else {
      this.hideAllSubButtons();
    }
  }

  public showSubButtonsFor(mainButtonId: string): void {
    this.selectedMainButtonId = mainButtonId;

    for (const id of this.getMainButtonIds()) {
      const isSelected = id === mainButtonId;

      const subButtons = this.subButtonsByMainId[id] ?? [];

      for (const subButton of subButtons) {
        subButton.setVisible(isSelected && this.visibleValue);
      }
    }

    this.refreshButtonAvailabilityVisuals();
  }

  public hideAllSubButtons(): void {
    this.selectedMainButtonId = null;

    for (const id of this.getMainButtonIds()) {
      const subButtons = this.subButtonsByMainId[id] ?? [];

      for (const subButton of subButtons) {
        subButton.hide();
      }
    }

    this.refreshButtonAvailabilityVisuals();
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
  public readonly signalContainer: UI.Container;
  public readonly signalPrimaryLabel: UI.Text;
  public readonly signalSecondaryLabel: UI.Text;

  private readonly receiver: mod.Player;
  private readonly playerId: number;

  public constructor(receiver: mod.Player) {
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
      width: 2100, // 3600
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
        bgFill: mod.UIBgFill.Solid,
        bgColor: CommanderViewUI.COLORS.BLACK,
        bgAlpha: 0.1,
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

    this.signalContainer = new UI.Container(
      {
        parent: this.root,
        x: 0,
        y: 0,
        width: fullScreenSurface.width,
        height: fullScreenSurface.height,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.Blur,
        bgAlpha: 1,
        visible: false,
        depth: mod.UIDepth.AboveGameUI,
      },
      receiver,
    );

    this.signalPrimaryLabel = new UI.Text(
      {
        parent: this.signalContainer,
        x: 0,
        y: -25,
        width: fullScreenSurface.width,
        height: fullScreenSurface.height,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.Solid,
        bgColor: CommanderViewUI.COLORS.BLACK,
        bgAlpha: 0.9,
        message: mod.Message(""),
        textColor: CommanderViewUI.COLORS.BF.GREY_LIGHT,
        textSize: UITheme.fontSize.small,
        textAnchor: mod.UIAnchor.Center,
      },
      receiver,
    );

    this.signalSecondaryLabel = new UI.Text(
      {
        parent: this.signalContainer,
        x: 0,
        y: 0,
        width: 400,
        height: 25,
        anchor: mod.UIAnchor.Center,
        message: mod.Message(""),
        textColor: CommanderViewUI.COLORS.BF.GREY_LIGHT,
        textSize: UITheme.fontSize.smaller,
        textAnchor: mod.UIAnchor.Center,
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

  public static ShowSignalNotice(
    receiver: mod.Player,
    signalLost: boolean,
  ): void {
    const ui = CommanderViewUI.Get(receiver);
    if (!ui) return;

    let primaryMessage: mod.Message;
    let secondaryMessage: mod.Message;

    if (signalLost) {
      primaryMessage = mod.Message(
        mod.stringkeys.commanderView.outpostSignalLost,
      );
      secondaryMessage = mod.Message(
        mod.stringkeys.commanderView.reestablishingPartialSignal,
      );
    } else {
      primaryMessage = mod.Message(mod.stringkeys.commanderView.initializing);
      secondaryMessage = mod.Message(
        mod.stringkeys.commanderView.establishingSignal,
      );
    }

    ui.signalPrimaryLabel.setMessage(primaryMessage);
    ui.signalSecondaryLabel.setMessage(secondaryMessage);
    ui.signalContainer.show();
  }

  public static async HideSignalNotice(
    receiver: mod.Player,
    fadeOut?: boolean,
  ): Promise<void> {
    const ui = CommanderViewUI.Get(receiver);
    if (!ui) return;

    if (fadeOut) {
      const fadeDuration = 1;
      const stepSeconds = 0.1;
      const initialBgAlpha = ui.signalPrimaryLabel.bgAlpha;

      let elapsed = 0;

      for (let t = 0; t < fadeDuration; t += stepSeconds) {
        await mod.Wait(stepSeconds);

        const alpha = initialBgAlpha * (1 - elapsed / fadeDuration);
        ui.signalPrimaryLabel.setBgAlpha(alpha);
        elapsed += stepSeconds;
      }

      ui.signalPrimaryLabel.setBgAlpha(0);
      ui.signalContainer.hide();
      ui.signalPrimaryLabel.setBgAlpha(initialBgAlpha);
    } else {
      CommanderViewUI.Get(receiver)?.signalContainer.hide();
    }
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

export class CommanderControlsUI {
  private static readonly COLORS = UITheme.colors;

  private static instanceByPlayerId: Record<
    number,
    CommanderControlsUI | null
  > = {};

  public readonly root: UI.Container;

  private readonly layout = {
    x: 0,
    y: 30,
    width: 700,
    height: 80,
  };

  private readonly receiver: mod.Player;
  private readonly playerId: number;

  public constructor(receiver: mod.Player) {
    const playerId = Player.GetId(receiver);
    if (playerId === null) {
      throw new Error(
        "CommanderControlsUI constructor received invalid player",
      );
    }

    this.receiver = receiver;
    this.playerId = playerId;

    this.root = new UI.Container(
      {
        x: this.layout.x,
        y: this.layout.y,
        width: this.layout.width,
        height: this.layout.height,
        anchor: mod.UIAnchor.BottomCenter,
        bgFill: mod.UIBgFill.Blur,
        bgAlpha: 1,
        depth: mod.UIDepth.AboveGameUI,
      },
      receiver,
    );

    // black bg
    new UI.Container(
      {
        parent: this.root,
        x: 0,
        y: 0,
        width: this.layout.width,
        height: this.layout.height,
        anchor: mod.UIAnchor.TopLeft,
        bgFill: mod.UIBgFill.Solid,
        bgColor: CommanderControlsUI.COLORS.BLACK,
        bgAlpha: 0.9,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      receiver,
    );

    new UI.Text(
      {
        parent: this.root,
        x: 0,
        y: 0,
        width: this.layout.width,
        height: this.layout.height / 2,
        anchor: mod.UIAnchor.TopCenter,
        textSize: UITheme.fontSize.smallest,
        textColor: CommanderControlsUI.COLORS.WHITE,
        textAlpha: 0.6,
        textAnchor: mod.UIAnchor.BottomCenter,
        message: mod.Message(mod.stringkeys.commanderControls.line1),
      },
      receiver,
    );

    new UI.Text(
      {
        parent: this.root,
        x: 0,
        y: this.layout.height / 2,
        width: this.layout.width,
        height: this.layout.height / 2,
        anchor: mod.UIAnchor.TopCenter,
        textSize: UITheme.fontSize.smallest,
        textColor: CommanderControlsUI.COLORS.WHITE,
        textAlpha: 0.6,
        textAnchor: mod.UIAnchor.TopCenter,
        message: mod.Message(mod.stringkeys.commanderControls.line2),
      },
      receiver,
    );

    CommanderControlsUI.instanceByPlayerId[this.playerId] = this;
  }

  public static ShowOrCreate(receiver: mod.Player): CommanderControlsUI | null {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return null;

    const existing = CommanderControlsUI.instanceByPlayerId[playerId] ?? null;
    if (existing) {
      existing.show();
      return existing;
    }
    return new CommanderControlsUI(receiver);
  }

  public static Get(receiver: mod.Player): CommanderControlsUI | null {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return null;

    return CommanderControlsUI.instanceByPlayerId[playerId] ?? null;
  }

  public static GetByPlayerId(playerId: number): CommanderControlsUI | null {
    return CommanderControlsUI.instanceByPlayerId[playerId] ?? null;
  }

  public static Show(receiver: mod.Player): void {
    CommanderControlsUI.ShowOrCreate(receiver)?.show();
  }

  public static Hide(receiver: mod.Player): void {
    CommanderControlsUI.Get(receiver)?.hide();
  }

  public static Toggle(receiver: mod.Player): void {
    const instance = CommanderControlsUI.ShowOrCreate(receiver);
    if (!instance) return;

    instance.toggle();
  }

  public static Destroy(receiver: mod.Player): void {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return;

    CommanderControlsUI.DestroyByPlayerId(playerId);
  }

  public static DestroyByPlayerId(playerId: number): void {
    const instance = CommanderControlsUI.instanceByPlayerId[playerId] ?? null;
    if (!instance) return;

    instance.destroy();
    CommanderControlsUI.instanceByPlayerId[playerId] = null;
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
    CommanderControlsUI.instanceByPlayerId[this.playerId] = null;
  }
}

type CommanderHudActionRow = {
  actionId: CommanderActionId;
  label: mod.Message;
  cooldownSeconds: number;
  maxCharges: number;
  root: UI.Container;
  labelText: UI.Text;
  statusText: UI.Text;

  lastActionEnabled: boolean | null;
  lastCharges: number;
  lastMaxCharges: number;
  lastRemaining: number;
  lastHasCharges: boolean | null;
};

type CommanderTargetActionSource = {
  actionId: CommanderActionId;
  label: mod.Message;
  cooldownSeconds: number;
  maxCharges: number;
};

type ElevationLadderPosition = {
  zoomedOut: number;
  zoomedIn: number;
  standard: number;
};

type CommanderCooldownState = {
  playerId: number;
  actionId: CommanderActionId;
  durationSeconds: number;
  secondsLeft: number;
};

export class CommanderTargetUI {
  private static readonly COLORS = UITheme.colors;

  private static readonly instanceByPlayerId: Record<
    number,
    CommanderTargetUI | null
  > = {};

  private static readonly cooldownStateByKey = new Map<
    string,
    CommanderCooldownState
  >();

  private static cooldownLoopRunning = false;
  private static cooldownLoopVersion = 0;
  private static readonly cooldownUpdateRateSeconds = 1;

  private currentStatus: CommanderStatus;

  private layout = {
    rootSize: 4000,

    reticleAlpha: 0.75,
    lineColorAlpha: 1,
    textAlpha: 0.85,
    statusTextAlpha: 0.95,
    dimTextAlpha: 0.4,

    centerBoxSize: 30,
    centerGap: 22,

    centerLargerBoxWidth: 500,
    centerLargerBoxHeight: 225,

    innerLineLength: 58,
    crossLineLength: 250,
    horizontalLineLength: 200,
    lineThickness: 2,

    cornerSize: 68,

    actionPanelX: 0, // computed in constructor
    actionPanelY: 0,
    actionRowWidth: 275,
    actionRowHeight: 20,
    actionRowGap: 5,
    actionLabelWidth: 280,
    actionStatusWidth: 120,

    statusX: 0, // computed in constructor
    statusY: 0,
    statusWidth: 200,

    targetX: 40,
    targetY: 175,
    targetWidth: 560,
    targetHeight: 170,

    ladderY: 0,
    ladderHeight: 268,
    ladderTickLarge: 50,
    ladderTickSmall: 25,
    ladderWidth: 110,
    elevationPointDefaultX: -6,
  };

  public readonly root: UI.Container;

  private readonly receiver: mod.Player;
  private readonly playerId: number;

  private readonly reticleRoot: UI.Container;

  private readonly actionRowsRoot: UI.Container;

  private readonly elevationRoot: UI.Container;
  private readonly elevationPoint: UI.Text;
  private readonly elevationYPositions: ElevationLadderPosition;

  private readonly rightStatusTextRoot: UI.Container;
  private readonly statusText: UI.Text;
  private readonly altitudeText: UI.Text;
  private readonly headingText: UI.Text;
  private readonly targetKeyText: UI.Text;
  private readonly targetStatusText: UI.Text;
  private readonly targetLineText: UI.Text;
  private readonly targetGridText: UI.Text;
  private readonly targetElevationText: UI.Text;

  private readonly actionRows: CommanderHudActionRow[] = [];

  private visibleValue = true;
  private loopVersion = 0;

  public constructor(receiver: mod.Player, createOnlyMenu: boolean = false) {
    const playerId = Player.GetId(receiver);
    if (playerId === null) {
      throw new Error("CommanderTargetUI constructor received invalid player");
    }

    this.currentStatus = CommanderStatus.Initializing;

    this.receiver = receiver;
    this.playerId = playerId;

    this.layout.statusX =
      this.layout.statusWidth / 2 +
      this.layout.centerLargerBoxWidth / 2 +
      this.layout.centerGap +
      20;

    this.layout.actionPanelX =
      -this.layout.actionRowWidth / 2 -
      this.layout.centerLargerBoxWidth / 2 -
      this.layout.centerGap -
      40;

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

    this.reticleRoot = this.createReticle();
    if (!createOnlyMenu) {
      this.createCornerBrackets();
    }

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

    this.actionRowsRoot = this.createActionRows();

    const elevationLadder = this.createElevationLadder();
    this.elevationRoot = elevationLadder.root;
    this.elevationPoint = elevationLadder.point;
    this.elevationYPositions = elevationLadder.yPositions;

    CommanderTargetUI.instanceByPlayerId[this.playerId] = this;
    Player.GetOrCreate(receiver);

    CommanderActionCharges.RegisterUIUpdate(this.playerId, () => {
      this.updateActions();
    });

    this.updateActions();

    this.setUIZoomMode(CameraZoomLevel.None);

    if (createOnlyMenu) {
      this.hideReticle();
      this.hideActionRows();
      this.hideElevationLadder();
      this.hideRightStatusText();
    }
  }

  public static ShowOrCreate(
    receiver: mod.Player,
    createOnlyMenu: boolean = false,
  ): CommanderTargetUI | null {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return null;

    const existing = CommanderTargetUI.instanceByPlayerId[playerId] ?? null;
    if (existing) {
      existing.show();
      return existing;
    }

    return new CommanderTargetUI(receiver, createOnlyMenu);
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

  public static HideReticle(receiver: mod.Player): void {
    CommanderTargetUI.Get(receiver)?.reticleRoot.hide();
  }

  public static ShowReticle(receiver: mod.Player): void {
    CommanderTargetUI.Get(receiver)?.reticleRoot.show();
  }

  public static ShowActionRows(receiver: mod.Player): void {
    CommanderTargetUI.Get(receiver)?.showActionRows();
  }

  public static HideActionRows(receiver: mod.Player): void {
    CommanderTargetUI.Get(receiver)?.hideActionRows();
  }

  public static SetUIZoomMode(
    receiver: mod.Player,
    zoomLevel: CameraZoomLevel,
  ): void {
    const ui = CommanderTargetUI.Get(receiver);
    if (!ui) return;

    ui.setUIZoomMode(zoomLevel);
  }

  public static Destroy(receiver: mod.Player): void {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return;

    CommanderTargetUI.DestroyByPlayerId(playerId);
  }

  public static DestroyByPlayerId(playerId: number): void {
    CommanderTargetUI.StopCooldownsForPlayerId(playerId);
    CommanderActionCharges.UnregisterUIUpdate(playerId);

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
    const textBaseY = 0;
    const textHeight = 20;

    const rootHeight = textBaseY * 2 + textHeight * 10;

    const rightStatusTextRoot = new UI.Container(
      {
        parent: this.root,
        x: this.layout.statusX,
        y: this.layout.statusY,
        width: this.layout.statusWidth,
        height: rootHeight,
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
      textColor: CommanderTargetUI.COLORS.BF.YELLOW_BRIGHT,
      textSize: UITheme.fontSize.smallest,
      textAnchor: mod.UIAnchor.CenterLeft,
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
      textSize: UITheme.fontSize.smallest,
      textAnchor: mod.UIAnchor.CenterLeft,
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
      textSize: UITheme.fontSize.smallest,
      textAnchor: mod.UIAnchor.CenterLeft,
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
      textSize: UITheme.fontSize.smallest,
      textAnchor: mod.UIAnchor.CenterLeft,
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
      textSize: UITheme.fontSize.smallest,
      textAnchor: mod.UIAnchor.CenterLeft,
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
      textSize: UITheme.fontSize.smallest,
      textAnchor: mod.UIAnchor.CenterLeft,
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
      textSize: UITheme.fontSize.smallest,
      textAnchor: mod.UIAnchor.CenterLeft,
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
      textSize: UITheme.fontSize.smallest,
      textAnchor: mod.UIAnchor.CenterLeft,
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

  private createReticle(): UI.Container {
    const lineLength = this.layout.crossLineLength;
    const horizontalLength = this.layout.horizontalLineLength;
    const gap = this.layout.centerGap;
    const center = this.layout.centerBoxSize;

    const reticleRoot = new UI.Container({
      parent: this.root,
      x: 0,
      y: 0,
      width: this.layout.rootSize,
      height: this.layout.rootSize,
      anchor: mod.UIAnchor.Center,
      bgFill: mod.UIBgFill.None,
      visible: false,
    });

    this.createBox({
      root: reticleRoot,
      x: 0,
      y: 0,
      width: center,
      height: center,
      anchor: mod.UIAnchor.Center,
      bgFill: mod.UIBgFill.OutlineThin,
      bgAlpha: this.layout.reticleAlpha,
    });

    this.createLine({
      root: reticleRoot,
      x: 0,
      y: -(gap + lineLength / 2),
      width: this.layout.lineThickness,
      height: lineLength,
      anchor: mod.UIAnchor.Center,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      root: reticleRoot,
      x: 0,
      y: gap + lineLength / 2,
      width: this.layout.lineThickness,
      height: lineLength,
      anchor: mod.UIAnchor.Center,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      root: reticleRoot,
      x: -(gap + horizontalLength / 2),
      y: 0,
      width: horizontalLength,
      height: this.layout.lineThickness,
      anchor: mod.UIAnchor.Center,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      root: reticleRoot,
      x: gap + horizontalLength / 2,
      y: 0,
      width: horizontalLength,
      height: this.layout.lineThickness,
      anchor: mod.UIAnchor.Center,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      root: reticleRoot,
      x: -73,
      y: 0,
      width: this.layout.innerLineLength,
      height: this.layout.lineThickness,
      anchor: mod.UIAnchor.Center,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      root: reticleRoot,
      x: 73,
      y: 0,
      width: this.layout.innerLineLength,
      height: this.layout.lineThickness,
      anchor: mod.UIAnchor.Center,
      alpha: this.layout.lineColorAlpha,
    });

    return reticleRoot;
  }

  private createCornerBrackets(): void {
    const x = this.layout.centerLargerBoxWidth / 2 + this.layout.centerGap;
    const y = this.layout.centerLargerBoxHeight / 2 + this.layout.centerGap;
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

  private createActionRows(): UI.Container {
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
        visible: false,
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
          textSize: UITheme.fontSize.smallest,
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
          textSize: UITheme.fontSize.smallest,
          textColor: CommanderTargetUI.COLORS.BF.GREEN_BRIGHT,
          textAlpha: this.layout.statusTextAlpha,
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

        lastActionEnabled: null,
        lastCharges: -1,
        lastMaxCharges: -1,
        lastRemaining: -1,
        lastHasCharges: null,
      });
    }

    return actionRowsRoot;
  }

  private createElevationLadder(): {
    root: UI.Container;
    point: UI.Text;
    yPositions: ElevationLadderPosition;
  } {
    const width = this.layout.ladderWidth;
    const height = this.layout.ladderHeight;
    const tickLarge = this.layout.ladderTickLarge;
    const tickSmall = this.layout.ladderTickSmall;

    const lineTickness = this.layout.lineThickness;

    const elevationRoot = new UI.Container(
      {
        parent: this.root,
        x: this.layout.statusX + this.layout.statusWidth + 25,
        y: 0,
        width,
        height,
        anchor: mod.UIAnchor.Center,
        bgFill: mod.UIBgFill.None,
        bgAlpha: 0,
        visible: false,
        depth: mod.UIDepth.AboveGameUI,
      },
      this.receiver,
    );

    this.createLine({
      root: elevationRoot,
      x: 0,
      y: 0,
      width: lineTickness,
      height,
      anchor: mod.UIAnchor.CenterLeft,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      root: elevationRoot,
      x: 0,
      y: 0,
      width: tickLarge,
      height: lineTickness,
      anchor: mod.UIAnchor.TopLeft,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      root: elevationRoot,
      x: 0,
      y: height / 2,
      width: tickLarge,
      height: lineTickness,
      anchor: mod.UIAnchor.TopLeft,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      root: elevationRoot,
      x: 0,
      y: height,
      width: tickLarge,
      height: lineTickness,
      anchor: mod.UIAnchor.TopLeft,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      root: elevationRoot,
      x: 0,
      y: height * 0.25,
      width: tickSmall,
      height: lineTickness,
      anchor: mod.UIAnchor.TopLeft,
      alpha: this.layout.lineColorAlpha,
    });

    this.createLine({
      root: elevationRoot,
      x: 0,
      y: height * 0.75,
      width: tickSmall,
      height: lineTickness,
      anchor: mod.UIAnchor.TopLeft,
      alpha: this.layout.lineColorAlpha,
    });

    const elevationPoint = new UI.Text(
      {
        parent: elevationRoot,
        x: this.layout.elevationPointDefaultX,
        y: height / 2 - 7,
        width: 14,
        height: 12,
        message: mod.Message(mod.stringkeys.commanderElevation.point),
        textSize: 16,
        textColor: CommanderTargetUI.COLORS.WHITE,
        anchor: mod.UIAnchor.TopLeft,
        bgFill: mod.UIBgFill.None,
      },
      this.receiver,
    );

    this.createText({
      root: elevationRoot,
      x: 63,
      y: -9,
      width: 50,
      height: 20,
      anchor: mod.UIAnchor.TopLeft,
      message: mod.Message(mod.stringkeys.commanderView.plus),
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
      message: mod.Message(mod.stringkeys.commanderView.minus),
      textSize: 16,
      textAnchor: mod.UIAnchor.CenterLeft,
      textAlpha: this.layout.textAlpha,
    });

    const elevationPointMiddleY = height / 2 - 6;
    const elevationPointTopY = -6;
    const elevationPointBottomY = height - 7;

    return {
      root: elevationRoot,
      point: elevationPoint,
      yPositions: {
        zoomedOut: elevationPointBottomY,
        standard: elevationPointMiddleY,
        zoomedIn: elevationPointTopY,
      },
    };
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
    textColor?: mod.Vector;
    textAnchor: mod.UIAnchor;
    textAlpha: number;
  }): UI.Text {
    const parent = params.root ?? this.root;
    const textColor = params.textColor ?? CommanderTargetUI.COLORS.WHITE;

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
        textColor: textColor,
        textAlpha: params.textAlpha,
        textAnchor: params.textAnchor,
        visible: true,
        depth: mod.UIDepth.AboveGameUI,
      },
      this.receiver,
    );
  }

  public updateCommanderStatus(
    status?: CommanderStatus,
    altitudeFeet?: number,
  ): void {
    const newStatus = status ?? this.currentStatus;
    this.currentStatus = newStatus;

    let statusMessage: mod.Message;
    let statusColor: mod.Vector;

    switch (newStatus) {
      case CommanderStatus.Initializing:
        statusMessage = mod.Message(
          mod.stringkeys.commanderView.status_initializing,
        );
        statusColor = CommanderTargetUI.COLORS.WHITE;
        break;
      case CommanderStatus.Online:
        statusMessage = mod.Message(mod.stringkeys.commanderView.status_online);
        statusColor = CommanderTargetUI.COLORS.WHITE;
        break;
      case CommanderStatus.OnlineDisrupted:
        statusMessage = mod.Message(
          mod.stringkeys.commanderView.status_online_disrupted,
        );
        statusColor = CommanderTargetUI.COLORS.BF.YELLOW_BRIGHT;
        break;
      case CommanderStatus.SignalLost:
        statusMessage = mod.Message(
          mod.stringkeys.commanderView.status_signal_lost,
        );
        statusColor = CommanderTargetUI.COLORS.BF.RED_BRIGHT;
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
        targetStatusColor = CommanderTargetUI.COLORS.BF.YELLOW_BRIGHT;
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
    const teamId = Teams.GetId(mod.GetTeam(this.receiver));

    for (const row of this.actionRows) {
      const actionEnabled = CommanderActionRegistry.IsActionEnabledForTeam(
        teamId,
        row.actionId,
      );

      if (!actionEnabled) {
        if (row.lastActionEnabled !== false) {
          row.labelText.setTextAlpha(this.layout.dimTextAlpha);
          row.statusText.setMessage(
            mod.Message(mod.stringkeys.commanderActionsUI.noSignal),
          );
          row.statusText.setTextColor(CommanderTargetUI.COLORS.BF.RED_BRIGHT);

          row.lastActionEnabled = false;
        }

        continue;
      }

      const charges = CommanderActionCharges.GetCharges(
        this.playerId,
        row.actionId,
      );

      const maxCharges = CommanderActionCharges.GetMaxCharges(row.actionId);

      const remaining = CommanderTargetUI.GetRemainingSeconds(
        this.receiver,
        row.actionId,
      );

      const hasCharges = charges > 0;

      const needsFullRefresh =
        row.lastActionEnabled !== true ||
        row.lastCharges !== charges ||
        row.lastMaxCharges !== maxCharges ||
        row.lastRemaining !== remaining ||
        row.lastHasCharges !== hasCharges;

      if (!needsFullRefresh) {
        continue;
      }

      row.lastActionEnabled = true;
      row.lastCharges = charges;
      row.lastMaxCharges = maxCharges;
      row.lastRemaining = remaining;
      row.lastHasCharges = hasCharges;

      const statusMessage =
        hasCharges && remaining > 0
          ? mod.Message(
              mod.stringkeys.commanderActionsUI.chargesReadyLoading,
              charges,
              maxCharges,
              remaining,
            )
          : hasCharges
            ? mod.Message(
                mod.stringkeys.commanderActionsUI.chargesReady,
                charges,
                maxCharges,
              )
            : remaining <= 0
              ? mod.Message(mod.stringkeys.commanderActionsUI.chargesEmpty)
              : mod.Message(
                  mod.stringkeys.commanderActionsUI.chargesLoading,
                  remaining,
                );

      row.statusText.setMessage(statusMessage);

      row.statusText.setTextColor(
        hasCharges
          ? CommanderTargetUI.COLORS.BF.GREEN_BRIGHT
          : CommanderTargetUI.COLORS.BF.RED_BRIGHT,
      );

      row.labelText.setTextAlpha(
        hasCharges ? this.layout.textAlpha : this.layout.dimTextAlpha,
      );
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

  public hideActionRows(): void {
    this.actionRowsRoot.hide();
  }

  public showActionRows(): void {
    this.actionRowsRoot.show();
  }

  public hideReticle(): void {
    this.reticleRoot.hide();
  }

  public showReticle(): void {
    this.reticleRoot.show();
  }

  public hideRightStatusText(): void {
    this.rightStatusTextRoot.hide();
  }

  public showRightStatusText(): void {
    this.rightStatusTextRoot.show();
  }

  public showElevationLadder(): void {
    this.elevationRoot.show();
  }

  public hideElevationLadder(): void {
    this.elevationRoot.hide();
  }

  public setUIZoomMode(zoomLevel: CameraZoomLevel): void {
    const ps = Player.Get(this.receiver);
    if (ps == null) return;

    switch (zoomLevel) {
      case CameraZoomLevel.None:
        if (DEBUG_CONFIG.commanderSpawnMode === "ground") {
          ps.SetCommanderMenuDisabled(false);
        } else {
          ps.SetCommanderMenuDisabled(true);
          this.hideActionRows();
          this.hideReticle();
          this.showElevationLadder();
          this.show();
        }
        break;
      case CameraZoomLevel.Initializing:
        ps.SetCommanderMenuDisabled(true);
        this.elevationPoint.setPosition({
          x: this.layout.elevationPointDefaultX,
          y: this.elevationYPositions.standard,
        });
        this.hideActionRows();
        this.hideReticle();
        this.showElevationLadder();
        this.show();
        break;
      case CameraZoomLevel.Close:
        ps.SetCommanderMenuDisabled(true);
        this.elevationPoint.setPosition({
          x: this.layout.elevationPointDefaultX,
          y: this.elevationYPositions.zoomedIn,
        });
        this.hideActionRows();
        this.hideReticle();
        this.showElevationLadder();
        this.show();
        break;
      case CameraZoomLevel.Normal:
        ps.SetCommanderMenuDisabled(false);
        this.elevationPoint.setPosition({
          x: this.layout.elevationPointDefaultX,
          y: this.elevationYPositions.standard,
        });
        this.showActionRows();
        this.showReticle();
        this.showElevationLadder();
        this.show();
        break;
      case CameraZoomLevel.Far:
        ps.SetCommanderMenuDisabled(false);
        this.elevationPoint.setPosition({
          x: this.layout.elevationPointDefaultX,
          y: this.elevationYPositions.zoomedOut,
        });
        this.showActionRows();
        this.showReticle();
        this.showElevationLadder();
        this.show();
        break;
    }
  }

  public destroy(): void {
    this.loopVersion++;

    CommanderTargetUI.StopCooldownsForPlayerId(this.playerId);
    CommanderActionCharges.UnregisterUIUpdate(this.playerId);

    this.root.destroy();
    CommanderTargetUI.instanceByPlayerId[this.playerId] = null;
  }

  public static StartStartupCooldowns(
    player: mod.Player,
    actionIds: readonly CommanderActionId[],
  ): void {
    const playerId = Player.GetId(player);
    if (playerId === null) return;

    for (let i = 0; i < actionIds.length; i++) {
      CommanderTargetUI.StartStartupCooldownByPlayerId(
        playerId,
        actionIds[i],
        false,
      );
    }

    CommanderTargetUI.RefreshCooldownUIForPlayer(playerId);
  }

  private static StartStartupCooldownByPlayerId(
    playerId: number,
    actionId: CommanderActionId,
    updateUI = true,
  ): void {
    const action = CommanderActionRegistry.Get(actionId);
    if (action === null) return;

    const startupCooldownSeconds = action.config.startupCooldownSeconds;
    if (startupCooldownSeconds <= 0) return;

    CommanderActionCharges.SetCharges(playerId, actionId, 0, false);

    CommanderTargetUI.StartCooldownByPlayerId(
      playerId,
      actionId,
      startupCooldownSeconds,
      true,
      updateUI,
    );
  }

  public static StartCooldown(
    player: mod.Player,
    actionId: CommanderActionId,
  ): void {
    const playerId = Player.GetId(player);
    if (playerId === null) return;

    CommanderTargetUI.StartCooldownByPlayerId(playerId, actionId);
  }

  private static StartCooldownByPlayerId(
    playerId: number,
    actionId: CommanderActionId,
    durationOverrideSeconds?: number,
    replaceExistingShorter = false,
    updateUI = true,
  ): void {
    const action = CommanderActionRegistry.Get(actionId);
    if (action === null) return;

    const cooldownSeconds = Math.ceil(
      Math.max(0, durationOverrideSeconds ?? action.config.cooldownSeconds),
    );

    if (cooldownSeconds <= 0) return;

    const key = CommanderTargetUI.GetCooldownKey(playerId, actionId);
    const existingState = CommanderTargetUI.cooldownStateByKey.get(key);

    if (existingState !== undefined) {
      if (
        !replaceExistingShorter ||
        existingState.secondsLeft >= cooldownSeconds
      ) {
        return;
      }

      CommanderTargetUI.cooldownStateByKey.delete(key);
    }

    CommanderTargetUI.cooldownStateByKey.set(key, {
      playerId,
      actionId,
      durationSeconds: cooldownSeconds,
      secondsLeft: cooldownSeconds,
    });

    CommanderTargetUI.StartCooldownLoop();

    if (updateUI) {
      CommanderTargetUI.RefreshCooldownUIForPlayer(playerId);
    }
  }

  private static StartCooldownLoop(): void {
    if (CommanderTargetUI.cooldownLoopRunning) return;

    CommanderTargetUI.cooldownLoopRunning = true;

    const loopVersion = ++CommanderTargetUI.cooldownLoopVersion;

    void CommanderTargetUI.RunCooldownLoop(loopVersion);
  }

  private static async RunCooldownLoop(loopVersion: number): Promise<void> {
    while (
      CommanderTargetUI.cooldownLoopVersion === loopVersion &&
      CommanderTargetUI.cooldownStateByKey.size > 0
    ) {
      await mod.Wait(CommanderTargetUI.cooldownUpdateRateSeconds);

      if (CommanderTargetUI.cooldownLoopVersion !== loopVersion) {
        return;
      }

      CommanderTargetUI.TickCooldowns();
    }

    if (CommanderTargetUI.cooldownLoopVersion === loopVersion) {
      CommanderTargetUI.cooldownLoopRunning = false;
    }
  }

  private static TickCooldowns(): void {
    const completedStates: CommanderCooldownState[] = [];
    const playersToUpdate = new Set<number>();

    for (const state of CommanderTargetUI.cooldownStateByKey.values()) {
      state.secondsLeft = Math.max(
        0,
        state.secondsLeft - CommanderTargetUI.cooldownUpdateRateSeconds,
      );

      playersToUpdate.add(state.playerId);

      if (state.secondsLeft <= 0) {
        completedStates.push(state);
      }
    }

    for (let i = 0; i < completedStates.length; i++) {
      CommanderTargetUI.CompleteCooldownState(
        completedStates[i],
        playersToUpdate,
      );
    }

    for (const playerId of playersToUpdate) {
      CommanderTargetUI.RefreshCooldownUIForPlayer(playerId);
    }
  }

  private static CompleteCooldownState(
    state: CommanderCooldownState,
    playersToUpdate: Set<number>,
  ): void {
    const key = CommanderTargetUI.GetCooldownKey(
      state.playerId,
      state.actionId,
    );

    if (CommanderTargetUI.cooldownStateByKey.get(key) !== state) {
      return;
    }

    CommanderTargetUI.cooldownStateByKey.delete(key);

    const chargesBefore = CommanderActionCharges.GetCharges(
      state.playerId,
      state.actionId,
    );

    CommanderActionCharges.AddCharge(state.playerId, state.actionId, false);

    const charges = CommanderActionCharges.GetCharges(
      state.playerId,
      state.actionId,
    );

    const maxCharges = CommanderActionCharges.GetMaxCharges(state.actionId);
    CommanderActionMenuUI.RefreshForPlayerId(state.playerId);

    if (charges > chargesBefore) {
      const player = Player.Get(state.playerId)?.playerObject ?? null;

      if (player !== null) {
        CommanderSFXManager.PlayForPlayer(
          player,
          CommanderPlayerSFX.WeaponReady,
        );
      }
    }

    if (charges < maxCharges) {
      CommanderTargetUI.StartCooldownByPlayerId(
        state.playerId,
        state.actionId,
        undefined,
        false,
        false,
      );
    }

    playersToUpdate.add(state.playerId);
  }

  private static RefreshCooldownUIForPlayer(playerId: number): void {
    const instance = CommanderTargetUI.instanceByPlayerId[playerId] ?? null;
    if (instance === null) return;

    instance.updateActions();
  }

  public static IsOnCooldown(
    player: mod.Player,
    actionId: CommanderActionId,
  ): boolean {
    const playerId = Player.GetId(player);
    if (playerId === null) return false;

    return (
      CommanderTargetUI.GetRemainingSecondsByPlayerId(playerId, actionId) > 0
    );
  }

  public static GetRemainingSeconds(
    player: mod.Player,
    actionId: CommanderActionId,
  ): number {
    const playerId = Player.GetId(player);
    if (playerId === null) return 0;

    return CommanderTargetUI.GetRemainingSecondsByPlayerId(playerId, actionId);
  }

  private static GetRemainingSecondsByPlayerId(
    playerId: number,
    actionId: CommanderActionId,
  ): number {
    const key = CommanderTargetUI.GetCooldownKey(playerId, actionId);
    const state = CommanderTargetUI.cooldownStateByKey.get(key);

    return state?.secondsLeft ?? 0;
  }

  private static StopCooldownsForPlayerId(playerId: number): void {
    const prefix = `${playerId}_`;
    const keysToDelete: string[] = [];

    for (const key of CommanderTargetUI.cooldownStateByKey.keys()) {
      if (key.startsWith(prefix)) {
        keysToDelete.push(key);
      }
    }

    for (let i = 0; i < keysToDelete.length; i++) {
      CommanderTargetUI.cooldownStateByKey.delete(keysToDelete[i]);
    }

    CommanderTargetUI.RefreshCooldownUIForPlayer(playerId);
  }

  private static GetCooldownKey(
    playerId: number,
    actionId: CommanderActionId,
  ): string {
    return `${playerId}_${actionId}`;
  }
}
