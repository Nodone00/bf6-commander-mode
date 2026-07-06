import { PlayerStateChecks } from "../player/player-helpers";
import { Teams } from "../teams/teams";
import { UITheme } from "../ui/ui-theme";
import { WorldIcons } from "../ui/worldicons";
import { Logger } from "../utils/debugger";
import { V3, Vector } from "../utils/vector-math";
import { CommanderSFX, CommanderSFXManager } from "./sound";
import { OutpostInteractionProgressUI } from "../ui/ui-commander-outpost";
import { CommanderStatus, CommanderManager } from "./commander-manager";
import { DebugConfig } from "../config/debug-config";
import { Player } from "../player/player";
import { GamemodeConfig } from "../config/gamemode-config";

export enum OutpostStates {
  Offline,
  Online,
  Compromised,
}

export enum OutpostStateTransitions {
  None,
  DisruptingSignal,
  EstablishingSignal,
}

export class CommanderOutpost {
  private static instances: { [teamId: number]: CommanderOutpost } = {};

  private static readonly stateTransitionDefaultProgress = 0;
  private static readonly stateTransitionEstablishingDuration =
    GamemodeConfig.VALUES.commanderOutpost.signalEstablishmentDuration;
  private static readonly stateTransitionDisruptingDuration =
    GamemodeConfig.VALUES.commanderOutpost.signalDisruptionDuration;
  private static readonly signalLostDuration =
    GamemodeConfig.VALUES.commanderOutpost.signalLostDuration;

  private state: OutpostStates = OutpostStates.Offline;
  private stateTransition: OutpostStateTransitions =
    OutpostStateTransitions.None;
  private stateTransitionProgress: number = 0;

  private activeInteractionPlayerId: number | null = null;
  private activeInteractionRunId = 0;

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
        5,
      );
    } else {
      this.interactPointObj = mod.SpawnObject(
        mod.RuntimeSpawn_Common.InteractPoint,
        interactPointPosition,
        Vector.Zero(),
      );

      if (!this.interactPointObj) {
        Logger.NewError(
          "CommanderOutpost",
          `Failed to spawn interact point object for team ${teamId}`,
          6,
        );
        return;
      }

      this.interactPointObjId = mod.GetObjId(this.interactPointObj);
      CommanderOutpost.instances[teamId] = this;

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
      Logger.NewError(
        "CommanderOutpost.Setup",
        `Cannot setup commander outpost for team ${this.teamId}: interact point object or object id is missing`,
        6.1,
      );
      return;
    }

    const interactPointTransform = mod.GetObjectTransform(
      mod.GetSpatialObject(this.interactPointObjId),
    );
    if (!interactPointTransform) {
      Logger.NewError(
        "CommanderOutpost",
        `Could not get transform of interact point object with ID ${this.interactPointObjId} for team ${this.teamId}`,
        7,
      );
      return;
    }

    this.friendlyWorldIconId = WorldIcons.New(this.interactPointPosition, {
      icon: mod.WorldIconImages.Cross,
      iconVisible: true,
      text: mod.Message(mod.stringkeys.commanderOutpostWorldicons.Offline),
      textVisible: true,
      color: UITheme.colors.BF.GREY_MID,
      teamReceiver: mod.GetTeam(this.teamId),
    });

    const otherTeamId = Teams.GetOtherTeamId(this.teamId);
    if (otherTeamId === null) {
      Logger.NewError(
        "CommanderOutpost",
        `Could not determine opposing team for team ${this.teamId} when setting up world icons`,
        9,
      );
      return;
    }

    this.enemyWorldIconId = WorldIcons.New(this.interactPointPosition, {
      icon: mod.WorldIconImages.Cross,
      iconVisible: false,
      text: mod.Message(mod.stringkeys.commanderOutpostWorldicons.Offline),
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
        10,
      );
      return;
    }

    switch (this.GetCurrentState()) {
      case OutpostStates.Offline:
        WorldIcons.SetText(
          this.friendlyWorldIconId,
          mod.Message(mod.stringkeys.commanderOutpostWorldicons.Offline),
        );
        WorldIcons.SetColor(
          this.friendlyWorldIconId,
          UITheme.colors.BF.GREY_MID,
        );
        WorldIcons.SetIcon(this.friendlyWorldIconId, mod.WorldIconImages.Cross);

        WorldIcons.SetVisible(this.enemyWorldIconId, false, false);
        break;
      case OutpostStates.Compromised:
        WorldIcons.SetText(
          this.friendlyWorldIconId,
          mod.Message(mod.stringkeys.commanderOutpostWorldicons.Compromised),
        );
        WorldIcons.SetColor(
          this.friendlyWorldIconId,
          UITheme.colors.BF.RED_BRIGHT,
        );
        WorldIcons.SetIcon(this.friendlyWorldIconId, mod.WorldIconImages.Alert);
        WorldIcons.PulseColor(
          this.friendlyWorldIconId,
          UITheme.colors.BF.RED_BRIGHT,
          UITheme.colors.BLACK,
          5,
        );
        WorldIcons.SetVisible(this.friendlyWorldIconId, true, true);

        WorldIcons.SetText(
          this.enemyWorldIconId,
          mod.Message(mod.stringkeys.commanderOutpostWorldicons.Compromised),
        );
        WorldIcons.SetColor(
          this.enemyWorldIconId,
          UITheme.colors.BF.RED_BRIGHT,
        );
        WorldIcons.SetIcon(this.enemyWorldIconId, mod.WorldIconImages.Alert);
        WorldIcons.PulseColor(
          this.enemyWorldIconId,
          UITheme.colors.BF.RED_BRIGHT,
          UITheme.colors.BLACK,
          5,
        );
        WorldIcons.SetVisible(this.enemyWorldIconId, true, true);
        break;
      case OutpostStates.Online:
        WorldIcons.SetText(
          this.friendlyWorldIconId,
          mod.Message(mod.stringkeys.commanderOutpostWorldicons.Online),
        );
        WorldIcons.SetColor(
          this.friendlyWorldIconId,
          UITheme.colors.BF.GREEN_BRIGHT,
        );
        WorldIcons.SetIcon(this.friendlyWorldIconId, mod.WorldIconImages.EMP);
        WorldIcons.PulseColor(
          this.friendlyWorldIconId,
          UITheme.colors.BF.GREEN_BRIGHT,
          UITheme.colors.BLACK,
          5,
        );
        WorldIcons.SetVisible(this.friendlyWorldIconId, true, true);

        WorldIcons.SetText(
          this.enemyWorldIconId,
          mod.Message(mod.stringkeys.commanderOutpostWorldicons.Online),
        );
        WorldIcons.SetColor(
          this.enemyWorldIconId,
          UITheme.colors.BF.RED_BRIGHT,
        );
        WorldIcons.SetIcon(this.enemyWorldIconId, mod.WorldIconImages.EMP);
        WorldIcons.PulseColor(
          this.enemyWorldIconId,
          UITheme.colors.BF.RED_BRIGHT,
          UITheme.colors.BLACK,
          5,
        );
        WorldIcons.SetVisible(this.enemyWorldIconId, true, true);
        break;
    }
  }

  public GetCurrentState(): OutpostStates {
    return this.state;
  }

  private SetState(state: OutpostStates) {
    this.state = state;
    this.SetStateTransition(OutpostStateTransitions.None);
    this.UpdateWorldIcon();

    let logMessage: mod.Message | null = null;

    switch (state) {
      case OutpostStates.Offline:
        logMessage = mod.Message(
          mod.stringkeys.commanderOutpostWorldicons.Offline,
        );
        break;
      case OutpostStates.Online:
        logMessage = mod.Message(
          mod.stringkeys.commanderOutpostWorldicons.Online,
        );
        break;
      case OutpostStates.Compromised:
        logMessage = mod.Message(
          mod.stringkeys.commanderOutpostWorldicons.Compromised,
        );
        break;
    }

    mod.DisplayHighlightedWorldLogMessage(
      logMessage ?? mod.Message(""),
      mod.GetTeam(this.teamId),
    );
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
    const ps = Player.Get(player);
    if (!ps) return;

    if (PlayerStateChecks.IsPlayerAI(player)) {
      return;
    }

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

      if (!outpost) {
        void Logger.NewError(
          "CommanderOutpost.OnPlayerInteract",
          `Player ${mod.GetObjId(player)} interacted with enemy outpost, but no outpost exists for opposing team ${opposingTeamId}.`,
          10.1,
        );
        return;
      }

      this.OnPlayerInteractWithEnemyOutpost(player, outpost);
    } else {
      Logger.NewError(
        "CommanderOutpost",
        `Could not determine team for player ${mod.GetObjId(player)} when they interacted with an outpost`,
        11,
      );
    }
  }

  private TryBeginInteraction(
    player: mod.Player,
    transition: OutpostStateTransitions,
  ): number | null {
    if (!this.interactPointObj) {
      return null;
    }

    const playerId = Player.GetId(player);
    if (playerId === null) {
      return null;
    }

    if (!PlayerStateChecks.IsPlayerAlive(player)) {
      return null;
    }

    if (this.activeInteractionPlayerId !== null) {
      return null;
    }

    if (this.stateTransition !== OutpostStateTransitions.None) {
      return null;
    }

    this.activeInteractionPlayerId = playerId;
    this.activeInteractionRunId += 1;

    this.SetStateTransition(transition);
    this.stateTransitionProgress =
      CommanderOutpost.stateTransitionDefaultProgress;

    mod.EnableInteractPoint(this.interactPointObj, false);
    mod.EnableUIInputMode(true, player);

    return this.activeInteractionRunId;
  }

  private IsCurrentInteraction(
    player: mod.Player,
    runId: number,
    transition: OutpostStateTransitions,
  ): boolean {
    const playerId = Player.GetId(player);

    return (
      playerId !== null &&
      this.activeInteractionPlayerId === playerId &&
      this.activeInteractionRunId === runId &&
      this.stateTransition === transition
    );
  }

  private IsCurrentInteractionForPlayerState(
    playerId: number,
    playerTeamId: number,
    player: mod.Player,
    runId: number,
    transition: OutpostStateTransitions,
  ): boolean {
    if (!mod.IsPlayerValid(player)) return false;
    if (Player.GetId(player) !== playerId) return false;
    if (Teams.GetId(mod.GetTeam(player)) !== playerTeamId) return false;
    if (!PlayerStateChecks.IsPlayerAlive(player)) return false;

    return (
      this.activeInteractionPlayerId === playerId &&
      this.activeInteractionRunId === runId &&
      this.stateTransition === transition
    );
  }

  private EndInteraction(player: mod.Player, runId: number): void {
    const playerId = Player.GetId(player);

    if (playerId !== null) {
      OutpostInteractionProgressUI.DestroyByPlayerId(playerId);
      mod.EnableUIInputMode(false, player);
    }

    const ownsInteraction =
      this.activeInteractionPlayerId !== null &&
      this.activeInteractionRunId === runId;

    if (!ownsInteraction) {
      return;
    }

    this.activeInteractionPlayerId = null;

    if (this.stateTransition !== OutpostStateTransitions.None) {
      this.SetStateTransition(OutpostStateTransitions.None);
    }

    if (this.interactPointObj) {
      mod.EnableInteractPoint(this.interactPointObj, true);
    }
  }

  public static EndAllInteractions(): void {
    for (const teamId in CommanderOutpost.instances) {
      const outpost = CommanderOutpost.instances[Number(teamId)];
      if (!outpost) continue;

      const activePlayerId = outpost.activeInteractionPlayerId;
      if (activePlayerId === null) continue;

      const runId = outpost.activeInteractionRunId;

      OutpostInteractionProgressUI.DestroyByPlayerId(activePlayerId);

      const player = Player.Get(activePlayerId)?.playerObject;
      if (player && mod.IsPlayerValid(player)) {
        mod.EnableUIInputMode(false, player);
      }

      if (
        outpost.activeInteractionPlayerId === activePlayerId &&
        outpost.activeInteractionRunId === runId
      ) {
        outpost.activeInteractionPlayerId = null;
        outpost.activeInteractionRunId++;

        if (outpost.stateTransition !== OutpostStateTransitions.None) {
          outpost.SetStateTransition(OutpostStateTransitions.None);
        }

        outpost.stateTransitionProgress =
          CommanderOutpost.stateTransitionDefaultProgress;

        if (outpost.interactPointObj) {
          mod.EnableInteractPoint(outpost.interactPointObj, true);
        }
      }
    }
  }

  public static async OnPlayerInteractWithFriendlyOutpost(
    player: mod.Player,
    outpost: CommanderOutpost,
  ): Promise<void> {
    const initialState = outpost.GetCurrentState();
    const initialStateTransition = outpost.GetCurrentStateTransition();

    if (!outpost.interactPointObj) {
      Logger.NewError(
        "CommanderOutpost",
        `Interact point object is null for team ${outpost.teamId} when player ${mod.GetObjId(player)} interacted with friendly outpost`,
        12,
      );
      return;
    }

    if (initialState === OutpostStates.Online) {
      return;
    }

    if (initialStateTransition !== OutpostStateTransitions.None) {
      return;
    }

    if (
      initialState === OutpostStates.Offline ||
      initialState === OutpostStates.Compromised
    ) {
      const playerId = Player.GetId(player);
      if (playerId === null) {
        return;
      }

      const playerTeamId = Teams.GetId(mod.GetTeam(player));

      const interactionRunId = outpost.TryBeginInteraction(
        player,
        OutpostStateTransitions.EstablishingSignal,
      );

      if (interactionRunId === null) {
        return;
      }

      let loadingSFX: mod.SFX | null = null;

      try {
        OutpostInteractionProgressUI.ShowOrCreate(player)?.update(
          outpost.stateTransitionProgress,
          CommanderOutpost.stateTransitionEstablishingDuration,
          OutpostStateTransitions.EstablishingSignal,
        );

        loadingSFX = CommanderSFXManager.PlayWorldForTeam(
          outpost.teamId,
          CommanderSFX.CommanderOutpostInteract,
          1,
          outpost.interactPointPosition,
          100,
          CommanderOutpost.stateTransitionEstablishingDuration + 2,
        );

        while (
          outpost.IsCurrentInteraction(
            player,
            interactionRunId,
            OutpostStateTransitions.EstablishingSignal,
          )
        ) {
          await mod.Wait(1);

          if (
            !outpost.IsCurrentInteractionForPlayerState(
              playerId,
              playerTeamId,
              player,
              interactionRunId,
              OutpostStateTransitions.EstablishingSignal,
            )
          ) {
            break;
          }

          outpost.stateTransitionProgress += 1;

          OutpostInteractionProgressUI.Get(player)?.update(
            outpost.stateTransitionProgress,
            CommanderOutpost.stateTransitionEstablishingDuration,
            OutpostStateTransitions.EstablishingSignal,
          );

          if (
            outpost.stateTransitionProgress >
            CommanderOutpost.stateTransitionEstablishingDuration
          ) {
            CommanderOutpost.CompleteFriendlyRestore(
              initialState,
              player,
              outpost,
            );
            break;
          }
        }
      } finally {
        if (loadingSFX) {
          mod.StopSound(loadingSFX);
        }

        outpost.EndInteraction(player, interactionRunId);
      }
    }
  }

  private static CompleteFriendlyRestore(
    initialState: OutpostStates,
    player: mod.Player,
    outpost: CommanderOutpost,
  ): void {
    outpost.SetState(OutpostStates.Online);

    const pid = Player.GetId(player);
    if (pid !== null) {
      OutpostInteractionProgressUI.DestroyByPlayerId(pid);
    }

    let commanderPlayer: mod.Player | null = null;

    if (initialState === OutpostStates.Offline) {
      commanderPlayer = outpost.SetInteractPlayerCommander(player);
    } else if (initialState === OutpostStates.Compromised) {
      //Show UI
    }

    CommanderManager.SetStatusForTeamId(
      commanderPlayer ?? null,
      outpost.teamId,
      CommanderStatus.Online,
    );

    CommanderSFXManager.PlayForTeam(
      outpost.teamId,
      CommanderSFX.CommanderOutpostOnline,
      1,
      outpost.interactPointPosition,
      100,
      2,
    );
  }

  private SetInteractPlayerCommander(player: mod.Player): mod.Player | null {
    const teamId = Teams.GetId(mod.GetTeam(player));
    if (CommanderManager.GetTeamIdHasCommander(teamId)) {
      return null;
    }
    if (DebugConfig.DEFAULTS.commanderSpawnMode === "camera") {
      DebugConfig.SetCommanderSpawnMode("camera");
    }

    const ps = Player.Get(player);
    if (!ps) return null;

    ps.SetIsCommander(true);
    return player;
  }

  public static async OnPlayerInteractWithEnemyOutpost(
    player: mod.Player,
    outpost: CommanderOutpost,
  ): Promise<void> {
    if (!outpost.interactPointObj) {
      Logger.NewError(
        "CommanderOutpost",
        `Interact point object is null for team ${outpost.teamId} when player ${mod.GetObjId(player)} interacted with enemy outpost`,
        13,
      );
      return;
    }

    const initialState = outpost.GetCurrentState();
    const initialStateTransition = outpost.GetCurrentStateTransition();

    if (
      initialState === OutpostStates.Offline ||
      initialState === OutpostStates.Compromised
    ) {
      return;
    }

    if (initialStateTransition !== OutpostStateTransitions.None) {
      return;
    }

    if (initialState === OutpostStates.Online) {
      const playerId = Player.GetId(player);
      if (playerId === null) {
        return;
      }

      const playerTeamId = Teams.GetId(mod.GetTeam(player));

      const interactionRunId = outpost.TryBeginInteraction(
        player,
        OutpostStateTransitions.DisruptingSignal,
      );

      if (interactionRunId === null) {
        return;
      }

      let loadingSFX: mod.SFX | null = null;
      let alarmSFX: mod.SFX | null = null;

      try {
        OutpostInteractionProgressUI.ShowOrCreate(player)?.update(
          outpost.stateTransitionProgress,
          CommanderOutpost.stateTransitionDisruptingDuration,
          OutpostStateTransitions.DisruptingSignal,
        );

        loadingSFX = CommanderSFXManager.PlayWorldForTeam(
          outpost.teamId,
          CommanderSFX.CommanderOutpostInteract,
          1,
          outpost.interactPointPosition,
          100,
          CommanderOutpost.stateTransitionDisruptingDuration + 2,
        );

        alarmSFX = CommanderSFXManager.PlayWorldForTeam(
          outpost.teamId,
          CommanderSFX.CommanderOutpostAlarm,
          1,
          outpost.interactPointPosition,
          2000,
          CommanderOutpost.stateTransitionDisruptingDuration + 2,
        );

        while (
          outpost.IsCurrentInteraction(
            player,
            interactionRunId,
            OutpostStateTransitions.DisruptingSignal,
          )
        ) {
          await mod.Wait(1);

          if (
            !outpost.IsCurrentInteractionForPlayerState(
              playerId,
              playerTeamId,
              player,
              interactionRunId,
              OutpostStateTransitions.DisruptingSignal,
            )
          ) {
            break;
          }

          outpost.stateTransitionProgress += 1;

          OutpostInteractionProgressUI.Get(player)?.update(
            outpost.stateTransitionProgress,
            CommanderOutpost.stateTransitionDisruptingDuration,
            OutpostStateTransitions.DisruptingSignal,
          );

          if (
            outpost.stateTransitionProgress >
            CommanderOutpost.stateTransitionDisruptingDuration
          ) {
            CommanderOutpost.CompleteEnemyDisruption(
              initialState,
              player,
              outpost,
            );
            break;
          }
        }
      } finally {
        if (loadingSFX) {
          mod.StopSound(loadingSFX);
        }
        if (alarmSFX) {
          mod.StopSound(alarmSFX);
        }

        outpost.EndInteraction(player, interactionRunId);
      }
    }
  }

  private static CompleteEnemyDisruption(
    initialState: OutpostStates,
    player: mod.Player,
    outpost: CommanderOutpost,
  ): void {
    outpost.SetState(OutpostStates.Compromised);

    const pid = Player.GetId(player);

    if (pid !== null) {
      OutpostInteractionProgressUI.DestroyByPlayerId(pid);
      const playerTeamId = Teams.GetId(mod.GetTeam(player));

      CommanderSFXManager.PlayForTeam(
        playerTeamId,
        CommanderSFX.CommanderOutpostOnline,
        1,
        outpost.interactPointPosition,
        100,
        2,
      );
    }

    CommanderSFXManager.PlayForTeam(
      outpost.teamId,
      CommanderSFX.CommanderOutpostLost,
      1,
      outpost.interactPointPosition,
      100,
      2,
    );

    CommanderManager.BeginSignalDisruptionForTeam(
      outpost.teamId,
      CommanderOutpost.signalLostDuration,
    );
  }

  public static SetOfflineForTeamId(teamId: number): void {
    const outpost = this.instances[teamId];
    if (!outpost) {
      Logger.NewError(
        "CommanderOutpost",
        `Attempted to set offline for team ${teamId}, but no outpost instance exists for that team`,
        14,
      );
      return;
    }

    outpost.SetState(OutpostStates.Offline);
  }
}
