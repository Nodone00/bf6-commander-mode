export class MusicManager {
  private static readonly loadedPackages: mod.MusicPackages[] = [];

  public static LoadPackage(musicPackage: mod.MusicPackages): void {
    if (MusicManager.IsPackageLoaded(musicPackage)) return;

    mod.LoadMusic(musicPackage);
    MusicManager.loadedPackages.push(musicPackage);
  }

  public static LoadPackages(musicPackages: mod.MusicPackages[]): void {
    for (const musicPackage of musicPackages) {
      MusicManager.LoadPackage(musicPackage);
    }
  }

  public static UnloadPackage(musicPackage: mod.MusicPackages): void {
    if (!MusicManager.IsPackageLoaded(musicPackage)) return;

    mod.UnloadMusic(musicPackage);

    const packageIndex = MusicManager.loadedPackages.indexOf(musicPackage);
    if (packageIndex >= 0) {
      MusicManager.loadedPackages.splice(packageIndex, 1);
    }
  }

  public static UnloadAllPackages(): void {
    for (const musicPackage of MusicManager.loadedPackages) {
      mod.UnloadMusic(musicPackage);
    }

    MusicManager.loadedPackages.length = 0;
  }

  public static Play(event: mod.MusicEvents): void {
    mod.PlayMusic(event);
  }

  public static PlayForTeam(event: mod.MusicEvents, team: mod.Team): void {
    mod.PlayMusic(event, team);
  }

  public static PlayForSquad(event: mod.MusicEvents, squad: mod.Squad): void {
    mod.PlayMusic(event, squad);
  }

  public static PlayForPlayer(
    event: mod.MusicEvents,
    player: mod.Player,
  ): void {
    mod.PlayMusic(event, player);
  }

  public static StopCore(): void {
    MusicManager.Play(mod.MusicEvents.Core_Stop);
  }

  public static StopCoreForTeam(team: mod.Team): void {
    MusicManager.PlayForTeam(mod.MusicEvents.Core_Stop, team);
  }

  public static StopCoreForSquad(squad: mod.Squad): void {
    MusicManager.PlayForSquad(mod.MusicEvents.Core_Stop, squad);
  }

  public static StopCoreForPlayer(player: mod.Player): void {
    MusicManager.PlayForPlayer(mod.MusicEvents.Core_Stop, player);
  }

  public static StopBR(): void {
    MusicManager.Play(mod.MusicEvents.BR_Stop);
  }

  public static StopBRForTeam(team: mod.Team): void {
    MusicManager.PlayForTeam(mod.MusicEvents.BR_Stop, team);
  }

  public static StopBRForSquad(squad: mod.Squad): void {
    MusicManager.PlayForSquad(mod.MusicEvents.BR_Stop, squad);
  }

  public static StopBRForPlayer(player: mod.Player): void {
    MusicManager.PlayForPlayer(mod.MusicEvents.BR_Stop, player);
  }

  public static StopGauntlet(): void {
    MusicManager.Play(mod.MusicEvents.Gauntlet_Stop);
  }

  public static StopGauntletForTeam(team: mod.Team): void {
    MusicManager.PlayForTeam(mod.MusicEvents.Gauntlet_Stop, team);
  }

  public static StopGauntletForSquad(squad: mod.Squad): void {
    MusicManager.PlayForSquad(mod.MusicEvents.Gauntlet_Stop, squad);
  }

  public static StopGauntletForPlayer(player: mod.Player): void {
    MusicManager.PlayForPlayer(mod.MusicEvents.Gauntlet_Stop, player);
  }

  public static SetGlobalParam(param: mod.MusicParams, value: number): void {
    mod.SetMusicParam(param, value);
  }

  public static SetTeamParam(
    param: mod.MusicParams,
    value: number,
    team: mod.Team,
  ): void {
    mod.SetMusicParam(param, value, team);
  }

  public static SetSquadParam(
    param: mod.MusicParams,
    value: number,
    squad: mod.Squad,
  ): void {
    mod.SetMusicParam(param, value, squad);
  }

  public static SetPlayerParam(
    param: mod.MusicParams,
    value: number,
    player: mod.Player,
  ): void {
    mod.SetMusicParam(param, value, player);
  }

  public static SetCoreAmplitude(value: number): void {
    MusicManager.SetGlobalParam(
      mod.MusicParams.Core_Amplitude,
      MusicManager.Clamp(value, 0, 3),
    );
  }

  public static SetBRAmplitude(value: number): void {
    MusicManager.SetGlobalParam(
      mod.MusicParams.BR_Amplitude,
      MusicManager.Clamp(value, 0, 3),
    );
  }

  public static SetGauntletAmplitude(value: number): void {
    MusicManager.SetGlobalParam(
      mod.MusicParams.Gauntlet_Amplitude,
      MusicManager.Clamp(value, 0, 3),
    );
  }

  public static SetCoreIsWinning(isWinning: boolean): void {
    MusicManager.SetGlobalParam(
      mod.MusicParams.Core_IsWinning,
      isWinning ? 1 : 0,
    );
  }

  public static SetCoreIsWinningForTeam(
    team: mod.Team,
    isWinning: boolean,
  ): void {
    MusicManager.SetTeamParam(
      mod.MusicParams.Core_IsWinning,
      isWinning ? 1 : 0,
      team,
    );
  }

  public static SetCoreSector(sector: number): void {
    MusicManager.SetGlobalParam(
      mod.MusicParams.Core_Sector,
      MusicManager.Clamp(sector, 0, 3),
    );
  }

  public static SetCorePhaseUrgency(urgency: number): void {
    MusicManager.SetGlobalParam(
      mod.MusicParams.Core_PhaseUrgency,
      MusicManager.Clamp(urgency, 0, 3),
    );
  }

  public static SetBRGauntletLobbyTimerRemaining(seconds: number): void {
    MusicManager.SetGlobalParam(
      mod.MusicParams.BRGauntlet_LobbyTimerRemaining,
      MusicManager.Clamp(seconds, 0, 10),
    );
  }

  public static IsPackageLoaded(musicPackage: mod.MusicPackages): boolean {
    return MusicManager.loadedPackages.indexOf(musicPackage) >= 0;
  }

  private static Clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }
}
