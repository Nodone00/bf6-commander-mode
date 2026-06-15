import { TEAM_COMMANDER_OUTPOSTS } from "../main";
import { Teams } from "../teams/teams";
import { UITheme } from "../ui/ui-theme";
import { WorldIcons } from "../ui/worldicons";
import { Logger } from "../utils/debugger";
import { Vector } from "../utils/vector-math";
import { CommanderSFX, CommanderSFXManager } from "./sound";

export class CommanderOutpost {
  private static instances: { [teamId: number]: CommanderOutpost } = {};

  private currentOwnerTeamId: number | null = null;

  private interactPointObj: mod.InteractPoint | null = null;
  private interactPointObjId: number | null = null;

  private interactPointPos: mod.Vector | null = null;

  private worldIconId: string | null = null;

  private readonly worldIconYOffset = 5;

  public constructor(
    public teamId: number,
    public godotInteractObjId: number,
  ) {
    if (CommanderOutpost.instances[teamId]) {
      Logger.NewError(
        "CommanderOutpost",
        `Attempted to create multiple CommanderOutpost instances for team ${teamId}`,
        3,
      );
    } else {
      CommanderOutpost.instances[teamId] = this;

      this.interactPointObj = mod.GetInteractPoint(godotInteractObjId);

      if (!this.interactPointObj) {
        Logger.NewError(
          "CommanderOutpost",
          `Could not find interact point object with ID ${godotInteractObjId} for team ${teamId}`,
          3,
        );
        return;
      }

      this.interactPointObjId = godotInteractObjId;

      this.Setup();
    }
  }

  public static Init(commanderOutpostConfigs: {
    [teamId: number]: { godotInteractObjId: number };
  }) {
    for (const teamId in commanderOutpostConfigs) {
      const outpost = commanderOutpostConfigs[teamId as unknown as number];
      new CommanderOutpost(Number(teamId), outpost.godotInteractObjId);
    }
  }

  private Setup() {
    if (!this.interactPointObj || !this.interactPointObjId) {
      return;
    }

    this.SetCurrentOwnerTeamId(0);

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

    const interactPointPos = mod.GetTransformPosition(interactPointTransform);

    this.worldIconId = WorldIcons.New(interactPointPos, {
      icon: mod.WorldIconImages.Hazard,
      iconVisible: true,
      text: mod.Message(mod.stringkeys.commanderOutpost.worldIconNotSecured),
      textVisible: true,
      color: UITheme.colors.BF.RED_BRIGHT,
      teamReceiver: mod.GetTeam(this.teamId),
    });

    this.interactPointPos = interactPointPos;
  }

  private UpdateWorldIcon() {
    if (!this.worldIconId || !WorldIcons.Exists(this.worldIconId)) return;

    const otherTeamId = Teams.GetOtherTeamId(this.teamId);
    if (otherTeamId === null) {
      Logger.NewError(
        "CommanderOutpost",
        `Could not determine opposing team for team ${this.teamId} when updating world icon`,
        3,
      );
      return;
    }

    switch (this.GetCurrentOwnerTeamId()) {
      case 0:
        WorldIcons.SetText(
          this.worldIconId,
          mod.Message(mod.stringkeys.commanderOutpost.worldIconNotSecured),
        );
        WorldIcons.SetColor(this.worldIconId, UITheme.colors.BF.YELLOW_BRIGHT);
        break;
      case otherTeamId:
        WorldIcons.SetText(
          this.worldIconId,
          mod.Message(mod.stringkeys.commanderOutpost.worldIconDisrupted),
        );
        WorldIcons.SetColor(this.worldIconId, UITheme.colors.BF.RED_BRIGHT);
        break;
      default:
        WorldIcons.SetText(
          this.worldIconId,
          mod.Message(mod.stringkeys.commanderOutpost.worldIconSecured),
        );
        WorldIcons.SetColor(this.worldIconId, UITheme.colors.BF.GREEN_BRIGHT);
        break;
    }
  }

  private GetCurrentOwnerTeamId(): number {
    return this.currentOwnerTeamId!;
  }

  private SetCurrentOwnerTeamId(teamId: number) {
    this.currentOwnerTeamId = teamId;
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
        this.OnPlayerInteractWithOwnOutpost(player, outpost);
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

  public static OnPlayerInteractWithOwnOutpost(
    player: mod.Player,
    outpost: CommanderOutpost,
  ): void {
    if (!outpost.interactPointObjId) {
      Logger.NewError(
        "CommanderOutpost",
        `Outpost for team ${outpost.teamId} does not have a valid interact point object ID`,
        3,
      );
      return;
    }

    if (outpost.GetCurrentOwnerTeamId() !== outpost.teamId) {
      outpost.SetCurrentOwnerTeamId(outpost.teamId);
    } else {
      outpost.SetCurrentOwnerTeamId(0);
    }

    outpost.UpdateWorldIcon();

    CommanderSFXManager.PlayForAll(
      CommanderSFX.CommanderOutpostInteract,
      1,
      outpost.interactPointPos ?? Vector.Zero(),
      3000,
      3,
    );
  }

  public static OnPlayerInteractWithEnemyOutpost(
    player: mod.Player,
    outpost: CommanderOutpost,
  ): void {
    const playerTeamId = Teams.GetId(mod.GetTeam(player));

    if (outpost.GetCurrentOwnerTeamId() === playerTeamId) {
      return;
    }

    outpost.SetCurrentOwnerTeamId(playerTeamId);
    outpost.UpdateWorldIcon();
  }
}
