interface WorldIconOptions {
  text?: mod.Message;
  textVisible?: boolean;
  icon?: mod.WorldIconImages;
  iconVisible?: boolean;
  color?: mod.Vector;
  teamReceiver?: mod.Team;
  playerReceiver?: mod.Player;
}

interface WorldIconState extends WorldIconOptions {
  id: string;
  position: mod.Vector;
  textVisible: boolean;
  iconVisible: boolean;
}

export class WorldIcons {
  private static readonly icons = new Map<string, mod.WorldIcon>();
  private static readonly states = new Map<string, WorldIconState>();
  private static nextId = 0;

  public static New(position: mod.Vector, options?: WorldIconOptions): string {
    const id = WorldIcons.GenerateId();

    const icon = mod.SpawnObject(
      mod.RuntimeSpawn_Common.WorldIcon,
      position,
      mod.CreateVector(0, 0, 0),
    ) as mod.WorldIcon;

    const state: WorldIconState = {
      id,
      position,
      text: options?.text,
      textVisible: options?.textVisible ?? false,
      icon: options?.icon,
      iconVisible: options?.iconVisible ?? false,
      color: options?.color,
      teamReceiver: options?.teamReceiver,
      playerReceiver: options?.playerReceiver,
    };

    WorldIcons.ApplyState(icon, state);

    WorldIcons.icons.set(id, icon);
    WorldIcons.states.set(id, state);

    return id;
  }

  public static Get(id: string): mod.WorldIcon | undefined {
    return WorldIcons.icons.get(id);
  }

  public static Exists(id: string): boolean {
    return WorldIcons.icons.has(id);
  }

  public static SetPosition(id: string, position: mod.Vector): void {
    const managed = WorldIcons.GetManaged(id);
    if (managed === null) return;

    managed.state.position = position;
    mod.SetWorldIconPosition(managed.icon, position);
  }

  public static SetText(id: string, text: mod.Message): void {
    const managed = WorldIcons.GetManaged(id);
    if (managed === null) return;

    managed.state.text = text;
    mod.SetWorldIconText(managed.icon, text);
  }

  public static SetIcon(id: string, iconImage: mod.WorldIconImages): void {
    const managed = WorldIcons.GetManaged(id);
    if (managed === null) return;

    managed.state.icon = iconImage;
    mod.SetWorldIconImage(managed.icon, iconImage);
  }

  public static SetColor(id: string, color: mod.Vector): void {
    const managed = WorldIcons.GetManaged(id);
    if (managed === null) return;

    managed.state.color = color;
    mod.SetWorldIconColor(managed.icon, color);
  }

  public static SetTextVisible(id: string, visible: boolean): void {
    const managed = WorldIcons.GetManaged(id);
    if (managed === null) return;

    managed.state.textVisible = visible;
    mod.EnableWorldIconText(managed.icon, visible);
  }

  public static SetIconVisible(id: string, visible: boolean): void {
    const managed = WorldIcons.GetManaged(id);
    if (managed === null) return;

    managed.state.iconVisible = visible;
    mod.EnableWorldIconImage(managed.icon, visible);
  }

  public static SetVisible(
    id: string,
    iconVisible: boolean,
    textVisible: boolean,
  ): void {
    const managed = WorldIcons.GetManaged(id);
    if (managed === null) return;

    managed.state.iconVisible = iconVisible;
    managed.state.textVisible = textVisible;

    mod.EnableWorldIconImage(managed.icon, iconVisible);
    mod.EnableWorldIconText(managed.icon, textVisible);
  }

  public static SetTeamReceiver(id: string, team: mod.Team): void {
    const managed = WorldIcons.GetManaged(id);
    if (managed === null) return;

    managed.state.teamReceiver = team;
    managed.state.playerReceiver = undefined;

    mod.SetWorldIconOwner(managed.icon, team);
  }

  public static SetPlayerReceiver(id: string, player: mod.Player): void {
    const managed = WorldIcons.GetManaged(id);
    if (managed === null) return;

    managed.state.playerReceiver = player;
    managed.state.teamReceiver = undefined;

    mod.SetWorldIconOwner(managed.icon, player);
  }

  public static Delete(id: string): void {
    const icon = WorldIcons.icons.get(id);
    if (icon === undefined) return;

    mod.UnspawnObject(icon);
    WorldIcons.icons.delete(id);
    WorldIcons.states.delete(id);
  }

  private static GenerateId(): string {
    WorldIcons.nextId += 1;
    return `world-icon-${WorldIcons.nextId}`;
  }

  private static GetManaged(
    id: string,
  ): { icon: mod.WorldIcon; state: WorldIconState } | null {
    const icon = WorldIcons.icons.get(id);
    const state = WorldIcons.states.get(id);

    if (icon === undefined || state === undefined) {
      return null;
    }

    return { icon, state };
  }

  private static ApplyReceiver(
    icon: mod.WorldIcon,
    state: Pick<WorldIconState, "teamReceiver" | "playerReceiver">,
  ): void {
    if (state.teamReceiver !== undefined) {
      mod.SetWorldIconOwner(icon, state.teamReceiver);
      return;
    }

    if (state.playerReceiver !== undefined) {
      mod.SetWorldIconOwner(icon, state.playerReceiver);
    }
  }

  private static ApplyState(icon: mod.WorldIcon, state: WorldIconState): void {
    WorldIcons.ApplyReceiver(icon, state);
    mod.SetWorldIconPosition(icon, state.position);

    if (state.text !== undefined) {
      mod.SetWorldIconText(icon, state.text);
    }

    if (state.icon !== undefined) {
      mod.SetWorldIconImage(icon, state.icon);
    }

    if (state.color !== undefined) {
      mod.SetWorldIconColor(icon, state.color);
    }

    mod.EnableWorldIconText(icon, state.textVisible);
    mod.EnableWorldIconImage(icon, state.iconVisible);
  }

  public static async PulseColor(
    worldIconId: string,
    colorA: mod.Vector,
    colorB: mod.Vector,
    totalDurationSeconds: number,
  ): Promise<void> {
    const updateRateSeconds = 0.25;
    const cycleDurationSeconds = 3;

    let elapsedSeconds = 0;

    while (
      elapsedSeconds < totalDurationSeconds &&
      WorldIcons.Exists(worldIconId)
    ) {
      const cycleElapsed = elapsedSeconds % cycleDurationSeconds;
      const halfCycle = cycleDurationSeconds / 2;

      const progress =
        cycleElapsed < halfCycle
          ? cycleElapsed / halfCycle
          : 1 - (cycleElapsed - halfCycle) / halfCycle;

      WorldIcons.SetColor(
        worldIconId,
        WorldIcons.LerpColor(colorA, colorB, progress),
      );

      await mod.Wait(updateRateSeconds);
      elapsedSeconds += updateRateSeconds;
    }

    if (WorldIcons.Exists(worldIconId)) {
      WorldIcons.SetColor(worldIconId, colorA);
    }
  }

  private static LerpColor(
    from: mod.Vector,
    to: mod.Vector,
    t: number,
  ): mod.Vector {
    const clampedT = Math.max(0, Math.min(1, t));

    return mod.CreateVector(
      mod.XComponentOf(from) +
        (mod.XComponentOf(to) - mod.XComponentOf(from)) * clampedT,
      mod.YComponentOf(from) +
        (mod.YComponentOf(to) - mod.YComponentOf(from)) * clampedT,
      mod.ZComponentOf(from) +
        (mod.ZComponentOf(to) - mod.ZComponentOf(from)) * clampedT,
    );
  }
}
