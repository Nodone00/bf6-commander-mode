// src/ui/ui-interact-point.ts

import { CommanderManager } from "../commander/commander-manager";
import { CommanderOutpost } from "../commander/outposts";
import {
  DEBUG_CONFIG,
  SetCommanderSpawnMode,
  TEAM_FIXED_CAMERAS,
} from "../main";
import { Player } from "../player/player";
import { Teams, TeamsManager } from "../teams/teams";
import { Logger } from "../utils/debugger";
import { UI } from "./ui";
import { UITheme } from "./ui-theme";

type InteractPointButtonClick = (player: mod.Player) => Promise<void>;

export type InteractPointButtonDefinition = {
  id: string;
  label: mod.Message;
  buttonEnabled?: boolean;
  disabledOnClick?: boolean;
  onClick: InteractPointButtonClick;
};

export class InteractPointUI {
  private static readonly COLORS = UITheme.colors;
  private static readonly ALPHA = UITheme.alpha;
  private static readonly FONT_SIZE = UITheme.fontSize;

  private static readonly layout = {
    menuWidth: 220,

    padding: 0,
    buttonGap: 2,

    buttonWidth: 220,
    buttonHeight: 30,

    buttonX: 0,
    buttonY: 0,
  };

  private static instanceByPlayerId: Record<number, InteractPointUI | null> =
    {};

  public static readonly defaultButtonDefinitions: InteractPointButtonDefinition[] =
    [
      {
        id: "switch_team",
        label: mod.Message(mod.stringkeys.interactPointMenu.switchTeam),
        onClick: async (player: mod.Player): Promise<void> => {
          InteractPointUI.Hide(player);

          const currentTeamId = Teams.GetId(mod.GetTeam(player));
          const otherTeamId = Teams.GetOtherTeamId(currentTeamId);

          if (otherTeamId === null) return;

          mod.SetTeam(player, mod.GetTeam(otherTeamId));
          mod.UndeployPlayer(player);
        },
      },
      {
        id: "enroll_commander",
        label: mod.Message(mod.stringkeys.interactPointMenu.enrollAsCommander),
        onClick: async (player: mod.Player): Promise<void> => {
          const ps = Player.Get(player);
          if (!ps) return;

          SetCommanderSpawnMode("camera"); // TODO: Remove

          const teamId = Teams.GetId(mod.GetTeam(player));

          InteractPointUI.Hide(player);

          if (CommanderManager.GetTeamIdHasCommander(teamId)) {
            mod.DisplayHighlightedWorldLogMessage(
              mod.Message(
                mod.stringkeys.interactPointMenu.commanderAlreadyExists,
              ),
              player,
            );
            return;
          }

          ps.SetIsCommander(true);

          const fixedCameraConfig =
            TEAM_FIXED_CAMERAS[teamId as keyof typeof TEAM_FIXED_CAMERAS];
          if (!fixedCameraConfig) {
            Logger.NewError(
              "InteractPointUI",
              `No fixed camera configured for team id ${teamId}`,
              5,
            );
            return;
          }

          mod.SetCameraTypeForPlayer(
            player,
            mod.Cameras.Fixed,
            fixedCameraConfig.godotObjId,
          );
          //mod.UndeployPlayer(player);

          // TODO: BELOW IS FOR DEBUG ONLY - REMOVE
          await mod.Wait(20);
          const outpost = CommanderOutpost.GetByTeamId(teamId);
          if (outpost) {
            CommanderOutpost.OnPlayerInteractWithFriendlyOutpost(
              player,
              outpost,
            );
            await mod.Wait(30);
            CommanderOutpost.OnPlayerInteractWithEnemyOutpost(player, outpost);
            await mod.Wait(30);
            CommanderOutpost.OnPlayerInteractWithFriendlyOutpost(
              player,
              outpost,
            );
          }
        },
      },
      {
        id: "enroll_commander_ground",
        label: mod.Message(
          mod.stringkeys.interactPointMenu.enrollAsCommanderGround,
        ),
        onClick: async (player: mod.Player): Promise<void> => {
          const ps = Player.Get(player);
          if (!ps) return;

          SetCommanderSpawnMode("ground"); // TODO: Remove

          const teamId = Teams.GetId(mod.GetTeam(player));

          InteractPointUI.Hide(player);

          if (CommanderManager.GetTeamIdHasCommander(teamId)) {
            mod.DisplayHighlightedWorldLogMessage(
              mod.Message(
                mod.stringkeys.interactPointMenu.commanderAlreadyExists,
              ),
              player,
            );
            return;
          }

          ps.SetIsCommander(true);

          const fixedCameraConfig =
            TEAM_FIXED_CAMERAS[teamId as keyof typeof TEAM_FIXED_CAMERAS];
          if (!fixedCameraConfig) {
            Logger.NewError(
              "InteractPointUI",
              `No fixed camera configured for team id ${teamId}`,
              5,
            );
            return;
          }
        },
      },
      {
        id: "cancel",
        label: mod.Message(mod.stringkeys.interactPointMenu.cancel),
        onClick: async (player: mod.Player): Promise<void> => {
          InteractPointUI.Hide(player);
        },
      },
    ];

  public readonly root: UI.Container;

  private readonly receiver: mod.Player;
  private readonly definitions: InteractPointButtonDefinition[];
  private readonly buttonsById: Record<string, UI.Button> = {};

  private visibleValue = true;

  public constructor(
    receiver: mod.Player,
    definitions: InteractPointButtonDefinition[] = InteractPointUI.defaultButtonDefinitions,
  ) {
    this.receiver = receiver;
    this.definitions = definitions;

    const menuOffset = 10;

    const menuHeight =
      this.definitions.length *
      (InteractPointUI.layout.buttonHeight + InteractPointUI.layout.buttonGap);

    this.root = new UI.Container(
      {
        x: InteractPointUI.layout.menuWidth / 2 + menuOffset,
        y: menuHeight / 2 + menuOffset,

        width: InteractPointUI.layout.menuWidth,
        height: menuHeight,
        anchor: mod.UIAnchor.Center,

        visible: true,
        depth: mod.UIDepth.AboveGameUI,

        bgFill: mod.UIBgFill.Blur,
        bgAlpha: 1,

        showOutline: false,
      },
      receiver,
    );

    this.createButtons();

    const playerId = Player.GetId(receiver);
    if (playerId !== null) {
      InteractPointUI.instanceByPlayerId[playerId] = this;
      Player.GetOrCreate(receiver);
    }
  }

  public static ShowOrCreate(
    receiver: mod.Player,
    definitions: InteractPointButtonDefinition[] = InteractPointUI.defaultButtonDefinitions,
  ): InteractPointUI | null {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return null;

    const existing = InteractPointUI.instanceByPlayerId[playerId] ?? null;
    if (existing) {
      mod.EnableUIInputMode(true, receiver);
      existing.show();
      return existing;
    }

    mod.EnableUIInputMode(true, receiver);
    return new InteractPointUI(receiver, definitions);
  }

  public static Get(receiver: mod.Player): InteractPointUI | null {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return null;

    return InteractPointUI.instanceByPlayerId[playerId] ?? null;
  }

  public static Show(receiver: mod.Player): void {
    const menu =
      InteractPointUI.Get(receiver) ?? InteractPointUI.ShowOrCreate(receiver);

    if (!menu) return;

    mod.EnableUIInputMode(true, receiver);
    menu.show();
  }

  public static Hide(receiver: mod.Player): void {
    const menu = InteractPointUI.Get(receiver);
    if (!menu) return;

    menu.hide();
    mod.EnableUIInputMode(false, receiver);
  }

  public static Destroy(receiver: mod.Player): void {
    const playerId = Player.GetId(receiver);
    if (playerId === null) return;

    InteractPointUI.DestroyByPlayerId(playerId);
  }

  public static DestroyByPlayerId(playerId: number): void {
    const instance = InteractPointUI.instanceByPlayerId[playerId] ?? null;
    if (!instance) return;

    instance.destroy();
    InteractPointUI.instanceByPlayerId[playerId] = null;
  }

  private createButtons(): void {
    for (let i = 0; i < this.definitions.length; i++) {
      const definition = this.definitions[i];

      const button = this.createButton(definition, i);
      this.buttonsById[definition.id] = button;
    }
  }

  private createButton(
    definition: InteractPointButtonDefinition,
    index: number,
  ): UI.Button {
    const isCancel = definition.id === "cancel";

    return new UI.Button(
      {
        parent: this.root,

        x: InteractPointUI.layout.buttonX,
        y:
          InteractPointUI.layout.buttonY +
          index *
            (InteractPointUI.layout.buttonHeight +
              InteractPointUI.layout.buttonGap),

        width: InteractPointUI.layout.buttonWidth,
        height: InteractPointUI.layout.buttonHeight,
        anchor: mod.UIAnchor.TopLeft,

        visible: true,
        depth: mod.UIDepth.AboveGameUI,

        bgFill: mod.UIBgFill.Solid,
        bgColor: isCancel
          ? InteractPointUI.COLORS.BF.RED_DARK
          : InteractPointUI.COLORS.BF.GREY_MID,
        bgAlpha: 0.98,

        buttonEnabled: definition.buttonEnabled ?? true,
        disabledOnClick: definition.disabledOnClick ?? true,

        baseColor: isCancel
          ? InteractPointUI.COLORS.BF.RED_DARK
          : InteractPointUI.COLORS.BF.GREY_MID,
        baseAlpha: 0.85,
        hoverColor: InteractPointUI.COLORS.BF.BLUE_BRIGHT,
        hoverAlpha: 1,
        pressedColor: InteractPointUI.COLORS.BF.BLUE_BRIGHT,
        pressedAlpha: 0.45,
        focusedColor: InteractPointUI.COLORS.BF.BLUE_DARK,
        focusedAlpha: 1,
        disabledColor: InteractPointUI.COLORS.BF.GREY_MID,
        disabledAlpha: 0.25,

        label: {
          message: definition.label,
          textSize: InteractPointUI.FONT_SIZE.smallest,
          textColor: InteractPointUI.COLORS.WHITE,
          textAlpha: InteractPointUI.ALPHA.full,
          textAnchor: mod.UIAnchor.Center,
          bgFill: mod.UIBgFill.OutlineThin,
          bgColor: InteractPointUI.COLORS.BF.GREY_LIGHT,
          bgAlpha: 0.2,
        },

        onClick: async (player: mod.Player): Promise<void> => {
          await definition.onClick(player);
        },
      },
      this.receiver,
    );
  }

  public show(): void {
    this.visibleValue = true;

    this.root.show();

    for (const id of this.getButtonIds()) {
      this.buttonsById[id]?.show();
    }
  }

  public hide(): void {
    this.visibleValue = false;

    this.root.hide();

    for (const id of this.getButtonIds()) {
      this.buttonsById[id]?.hide();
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
      InteractPointUI.instanceByPlayerId[playerId] = null;
    }
  }

  private getButtonIds(): string[] {
    const ids: string[] = [];

    for (const definition of this.definitions) {
      ids.push(definition.id);
    }

    return ids;
  }
}
