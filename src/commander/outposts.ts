import { Player } from "../player/player";
import { PlayerStates } from "../player/player-helpers";
import { Teams } from "../teams/teams";
import { UITheme } from "../ui/ui-theme";
import { WorldIcons } from "../ui/worldicons";
import { Logger } from "../utils/debugger";
import { V3, Vector } from "../utils/vector-math";
import { CommanderSFX, CommanderSFXManager } from "./sound";
import { OutpostInteractionProgressUI } from "../ui/ui-commander-outpost";

enum OutpostStates {
  Offline,
  Online,
  Disrupted,
}

enum OutpostStateTransitions {
  None,
  DisruptingSignal,
  EstablishingSignal,
}

export class CommanderOutpost {
  private static instances: { [teamId: number]: CommanderOutpost } = {};

  private static readonly stateTransitionDefaultProgress = 0;
  private static readonly stateTransitionEstablishingDuration = 10;
  private static readonly stateTransitionDisruptingDuration = 15;

  private state: OutpostStates = OutpostStates.Offline;
  private stateTransition: OutpostStateTransitions =
    OutpostStateTransitions.None;
  private stateTransitionProgress: number = 0;

  private interactPointObj: mod.InteractPoint | null = null;
  private interactPointObjId: number | null = null;

  private friendlyWorldIconId: string | null = null;
  private enemyWorldIconId: string | null = null;

  private readonly worldIconYOffset = 5;

  public constructor(
    public teamId: number,
    public interactPointPosition: mod.Vector,
  ) {
    if (CommanderOutpost.instances[teamId]) {
      Logger.NewError(
        "CommanderOutpost",
        `Attempted to create multiple CommanderOutpost instances for team ${teamId}`,
        3,
      );
    } else {
      CommanderOutpost.instances[teamId] = this;

      this.interactPointObj = mod.SpawnObject(
        mod.RuntimeSpawn_Common.InteractPoint,
        interactPointPosition,
        Vector.Zero(),
      );

      if (!this.interactPointObj) {
        Logger.NewError(
          "CommanderOutpost",
          `Failed to spawn interact point object for team ${teamId}`,
          3,
        );
        return;
      }

      this.interactPointObjId = mod.GetObjId(this.interactPointObj);

      this.Setup();
    }
  }

  public static Init(commanderOutpostConfigs: {
    [teamId: number]: { interactPointPosition: mod.Vector };
  }) {
    for (const teamId in commanderOutpostConfigs) {
      const outpost = commanderOutpostConfigs[teamId as unknown as number];
      new CommanderOutpost(Number(teamId), outpost.interactPointPosition);
    }
  }

  private Setup() {
    if (!this.interactPointObj || !this.interactPointObjId) {
      return;
    }

    const interactPointTransform = mod.GetObjectTransform(
      mod.GetSpatialObject(this.interactPointObjId),
    );
    if (!interactPointTransform) {
      Logger.NewError(
        "CommanderOutpost",
        `Could not get transform of interact point object with ID ${this.interactPointObjId} for team ${this.teamId}`,
        3,
      );
      return;
    }

    this.friendlyWorldIconId = WorldIcons.New(this.interactPointPosition, {
      icon: mod.WorldIconImages.Cross,
      iconVisible: true,
      text: mod.Message(mod.stringkeys.commanderOutpost.worldIconOffline),
      textVisible: true,
      color: UITheme.colors.BF.GREY_MID,
      teamReceiver: mod.GetTeam(this.teamId),
    });

    const otherTeamId = Teams.GetOtherTeamId(this.teamId);
    if (otherTeamId === null) {
      Logger.NewError(
        "CommanderOutpost",
        `Could not determine opposing team for team ${this.teamId} when setting up world icons`,
        3,
      );
      return;
    }

    this.enemyWorldIconId = WorldIcons.New(this.interactPointPosition, {
      icon: mod.WorldIconImages.Cross,
      iconVisible: false,
      text: mod.Message(mod.stringkeys.commanderOutpost.worldIconOffline),
      textVisible: false,
      color: UITheme.colors.BF.GREY_MID,
      teamReceiver: mod.GetTeam(otherTeamId),
    });
  }

  private UpdateWorldIcon() {
    if (
      !this.friendlyWorldIconId ||
      !WorldIcons.Exists(this.friendlyWorldIconId)
    )
      return;
    if (!this.enemyWorldIconId || !WorldIcons.Exists(this.enemyWorldIconId))
      return;

    const otherTeamId = Teams.GetOtherTeamId(this.teamId);
    if (otherTeamId === null) {
      Logger.NewError(
        "CommanderOutpost",
        `Could not determine opposing team for team ${this.teamId} when updating world icon`,
        3,
      );
      return;
    }

    switch (this.GetCurrentState()) {
      case OutpostStates.Offline:
        WorldIcons.SetText(
          this.friendlyWorldIconId,
          mod.Message(mod.stringkeys.commanderOutpost.worldIconOffline),
        );
        WorldIcons.SetColor(
          this.friendlyWorldIconId,
          UITheme.colors.BF.GREY_MID,
        );
        WorldIcons.SetIcon(this.friendlyWorldIconId, mod.WorldIconImages.Cross);

        WorldIcons.SetVisible(this.enemyWorldIconId, false, false);
        break;
      case OutpostStates.Disrupted:
        WorldIcons.SetText(
          this.friendlyWorldIconId,
          mod.Message(mod.stringkeys.commanderOutpost.worldIconDisrupted),
        );
        WorldIcons.SetColor(
          this.friendlyWorldIconId,
          UITheme.colors.BF.RED_BRIGHT,
        );
        WorldIcons.SetIcon(this.friendlyWorldIconId, mod.WorldIconImages.Alert);

        WorldIcons.SetText(
          this.enemyWorldIconId,
          mod.Message(mod.stringkeys.commanderOutpost.worldIconDisrupted),
        );
        WorldIcons.SetColor(
          this.enemyWorldIconId,
          UITheme.colors.BF.RED_BRIGHT,
        );
        WorldIcons.SetIcon(this.enemyWorldIconId, mod.WorldIconImages.Alert);
        WorldIcons.SetVisible(this.enemyWorldIconId, true, true);
        break;
      case OutpostStates.Online:
        WorldIcons.SetText(
          this.friendlyWorldIconId,
          mod.Message(mod.stringkeys.commanderOutpost.worldIconOnline),
        );
        WorldIcons.SetColor(
          this.friendlyWorldIconId,
          UITheme.colors.BF.GREEN_BRIGHT,
        );
        WorldIcons.SetIcon(this.friendlyWorldIconId, mod.WorldIconImages.EMP);

        WorldIcons.SetText(
          this.enemyWorldIconId,
          mod.Message(mod.stringkeys.commanderOutpost.worldIconOnline),
        );
        WorldIcons.SetColor(
          this.enemyWorldIconId,
          UITheme.colors.BF.RED_BRIGHT,
        );
        WorldIcons.SetIcon(this.enemyWorldIconId, mod.WorldIconImages.EMP);
        WorldIcons.SetVisible(this.enemyWorldIconId, true, true);
        break;
    }
  }

  private GetCurrentState(): OutpostStates {
    return this.state;
  }

  private SetState(state: OutpostStates) {
    this.state = state;

    let newOwnerTeamId: number | null = null;

    switch (state) {
      case OutpostStates.Offline:
        newOwnerTeamId = 0;
        break;
      case OutpostStates.Online:
        newOwnerTeamId = this.teamId;
        break;
      case OutpostStates.Disrupted:
        newOwnerTeamId = Teams.GetOtherTeamId(this.teamId);
        break;
    }

    this.SetStateTransition(OutpostStateTransitions.None);

    this.UpdateWorldIcon();
  }

  private GetCurrentStateTransition(): OutpostStateTransitions {
    return this.stateTransition;
  }

  private SetStateTransition(stateTransition: OutpostStateTransitions) {
    this.stateTransition = stateTransition;
  }

  public static GetByTeamId(teamId: number): CommanderOutpost | null {
    return this.instances[teamId] || null;
  }

  public static IsOutpostInteractPoint(objId: number): boolean {
    return Object.values(this.instances).some(
      (outpost) => outpost.interactPointObjId === objId,
    );
  }

  public static OnPlayerInteract(
    player: mod.Player,
    interactPoint: mod.InteractPoint,
  ): void {
    const playerTeamId = Teams.GetId(mod.GetTeam(player));
    const opposingTeamId = Teams.GetOtherTeamId(playerTeamId);
    const ownOutpost = this.instances[playerTeamId];
    const isOwnOutpost =
      ownOutpost &&
      ownOutpost.interactPointObjId === mod.GetObjId(interactPoint);

    if (isOwnOutpost) {
      Logger.NewEvent(
        "CommanderOutpost",
        `Player ${mod.GetObjId(player)} interacted with their own outpost`,
      );

      const outpost = this.instances[playerTeamId];
      if (outpost) {
        this.OnPlayerInteractWithFriendlyOutpost(player, outpost);
      }
    } else if (opposingTeamId) {
      Logger.NewEvent(
        "CommanderOutpost",
        `Player ${mod.GetObjId(player)} interacted with enemy outpost`,
      );
      const outpost = this.instances[opposingTeamId];
      if (outpost) {
        this.OnPlayerInteractWithEnemyOutpost(player, outpost);
      }
    } else {
      Logger.NewError(
        "CommanderOutpost",
        `Could not determine team for player ${mod.GetObjId(player)} when they interacted with an outpost`,
        3,
      );
    }
  }

  private static async OnPlayerInteractWithFriendlyOutpost(
    player: mod.Player,
    outpost: CommanderOutpost,
  ): Promise<void> {
    const state = outpost.GetCurrentState();
    const stateTransition = outpost.GetCurrentStateTransition();

    if (state === OutpostStates.Online) {
      return;
    }

    if (stateTransition !== OutpostStateTransitions.None) {
      return;
    }

    if (state === OutpostStates.Offline || state === OutpostStates.Disrupted) {
      outpost.SetStateTransition(OutpostStateTransitions.EstablishingSignal);
      outpost.stateTransitionProgress = this.stateTransitionDefaultProgress;

      mod.EnableUIInputMode(true, player);

      OutpostInteractionProgressUI.ShowOrCreate(player)?.update(
        outpost.stateTransitionProgress,
        CommanderOutpost.stateTransitionEstablishingDuration,
      );

      const alarmSFX = CommanderSFXManager.PlayForAll(
        CommanderSFX.CommanderOutpostInteract,
        1,
        outpost.interactPointPosition,
        1000,
        CommanderOutpost.stateTransitionEstablishingDuration + 2,
      );

      while (
        PlayerStates.IsPlayerAlive(player) &&
        outpost.GetCurrentStateTransition() ===
          OutpostStateTransitions.EstablishingSignal
      ) {
        await mod.Wait(1);
        outpost.stateTransitionProgress += 1;

        OutpostInteractionProgressUI.Get(player)?.update(
          outpost.stateTransitionProgress,
          CommanderOutpost.stateTransitionEstablishingDuration,
        );

        if (
          outpost.stateTransitionProgress >=
          CommanderOutpost.stateTransitionEstablishingDuration
        ) {
          outpost.SetState(OutpostStates.Online);
          break;
        }
      }

      mod.StopSound(alarmSFX);
      OutpostInteractionProgressUI.Destroy(player);
      mod.EnableUIInputMode(false, player);
    }

    outpost.UpdateWorldIcon();
  }

  private static async OnPlayerInteractWithEnemyOutpost(
    player: mod.Player,
    outpost: CommanderOutpost,
  ): Promise<void> {
    const state = outpost.GetCurrentState();
    const stateTransition = outpost.GetCurrentStateTransition();

    if (state === OutpostStates.Offline || state === OutpostStates.Disrupted) {
      return;
    }

    if (stateTransition !== OutpostStateTransitions.None) {
      return;
    }

    if (state === OutpostStates.Online) {
      outpost.SetStateTransition(OutpostStateTransitions.DisruptingSignal);
      outpost.stateTransitionProgress = this.stateTransitionDefaultProgress;

      mod.EnableUIInputMode(true, player);

      OutpostInteractionProgressUI.ShowOrCreate(player)?.update(
        outpost.stateTransitionProgress,
        CommanderOutpost.stateTransitionDisruptingDuration,
      );

      const alarmSFX = CommanderSFXManager.PlayForAll(
        CommanderSFX.CommanderOutpostInteract,
        1,
        outpost.interactPointPosition,
        1000,
        CommanderOutpost.stateTransitionDisruptingDuration + 2,
      );

      while (
        PlayerStates.IsPlayerAlive(player) &&
        outpost.GetCurrentStateTransition() ===
          OutpostStateTransitions.DisruptingSignal
      ) {
        await mod.Wait(1);
        outpost.stateTransitionProgress += 1;

        OutpostInteractionProgressUI.Get(player)?.update(
          outpost.stateTransitionProgress,
          CommanderOutpost.stateTransitionDisruptingDuration,
        );

        if (
          outpost.stateTransitionProgress >=
          CommanderOutpost.stateTransitionDisruptingDuration
        ) {
          outpost.SetState(OutpostStates.Disrupted);
          break;
        }
      }
      mod.StopSound(alarmSFX);
      OutpostInteractionProgressUI.Destroy(player);
      mod.EnableUIInputMode(false, player);
    }

    outpost.UpdateWorldIcon();
  }
}
