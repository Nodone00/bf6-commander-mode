import { GamemodeRuntime } from "../gamemode/gamemode-runtime";
import { Player } from "../player/player";
import { Logger } from "../utils/debugger";

export enum RadioChannel {
  HipHop = 0,
  Rock = 1,
  BFThemes = 2,
  Reggaeton = 3,
  Biome = 4,
  Classical = 5,
  Pop = 6,
}

export enum RadioBiome {
  Gibraltar = 0,
  Tajikistan = 1,
  Egypt = 2,
  USWestCoast = 3,
  USEastCoast = 4,
  Bulgaria = 5,
  Turkmenistan = 6,
}

type RadioTarget =
  | { type: "global" }
  | { type: "team"; teamId: number }
  | { type: "player"; player: mod.Player };

export class RadioManager {
  private static isLoaded = false;

  private static readonly channelTrackCounts: number[] = [
    17, // 0 - Hip Hop
    18, // 1 - Rock
    10, // 2 - BF Themes
    2, // 3 - Reggaeton
    0, // 4 - Biome-specific, handled separately
    32, // 5 - Classical
    15, // 6 - Pop
  ];

  private static readonly biomeTrackCounts: number[] = [
    18, // 0 - Gibraltar
    16, // 1 - Tajikistan
    16, // 2 - Egypt
    19, // 3 - US West Coast
    18, // 4 - US East Coast
    2, // 5 - Bulgaria
    18, // 6 - Turkmenistan
  ];

  public static LoadPackage(): void {
    if (RadioManager.isLoaded) return;

    mod.LoadMusic(mod.MusicPackages.Radio);
    RadioManager.isLoaded = true;
  }

  public static UnloadPackage(): void {
    if (!RadioManager.isLoaded) return;

    mod.UnloadMusic(mod.MusicPackages.Radio);
    RadioManager.isLoaded = false;
  }

  public static IsPackageLoaded(): boolean {
    return RadioManager.isLoaded;
  }

  public static Play(): void {
    mod.PlayMusic(mod.MusicEvents.Radio_Play);
  }

  public static PlayForTeam(teamId: number): void {
    mod.PlayMusic(mod.MusicEvents.Radio_Play, mod.GetTeam(teamId));
  }

  public static PlayForPlayer(player: mod.Player): void {
    mod.PlayMusic(mod.MusicEvents.Radio_Play, player);
  }

  public static Stop(): void {
    mod.PlayMusic(mod.MusicEvents.Radio_Stop);
  }

  public static StopForTeam(teamId: number): void {
    mod.PlayMusic(mod.MusicEvents.Radio_Stop, mod.GetTeam(teamId));
  }

  public static StopForPlayer(player: mod.Player): void {
    mod.PlayMusic(mod.MusicEvents.Radio_Stop, player);
  }

  public static NextQueuedTrack(): void {
    mod.PlayMusic(mod.MusicEvents.Radio_NextQueuedTrack);
  }

  public static NextQueuedTrackForTeam(teamId: number): void {
    mod.PlayMusic(mod.MusicEvents.Radio_NextQueuedTrack, mod.GetTeam(teamId));
  }

  public static NextQueuedTrackForPlayer(player: mod.Player): void {
    mod.PlayMusic(mod.MusicEvents.Radio_NextQueuedTrack, player);
  }

  /**
   * NOTE:
   * Your notes list Radio_NextQueuedTrack twice.
   * I assume the second one is supposed to be something like Radio_ClearQueuedTracks.
   * Replace this event name with the real SDK name once available.
   */
  public static ClearQueue(): void {
    mod.PlayMusic(mod.MusicEvents.Radio_ClearQueue);
  }

  public static ClearQueueForTeam(teamId: number): void {
    mod.PlayMusic(mod.MusicEvents.Radio_ClearQueue, mod.GetTeam(teamId));
  }

  public static ClearQueueForPlayer(player: mod.Player): void {
    mod.PlayMusic(mod.MusicEvents.Radio_ClearQueue, player);
  }

  public static SetChannel(channel: RadioChannel): void {
    RadioManager.SetGlobalParam(mod.MusicParams.Radio_Channel, channel);
  }

  public static SetChannelForTeam(teamId: number, channel: RadioChannel): void {
    RadioManager.SetTeamParam(mod.MusicParams.Radio_Channel, channel, teamId);
  }

  public static SetChannelForPlayer(
    player: mod.Player,
    channel: RadioChannel,
  ): void {
    RadioManager.SetPlayerParam(mod.MusicParams.Radio_Channel, channel, player);
  }

  public static SetBiome(biome: RadioBiome): void {
    RadioManager.SetGlobalParam(mod.MusicParams.Radio_Biome, biome);
  }

  public static SetBiomeForTeam(teamId: number, biome: RadioBiome): void {
    RadioManager.SetTeamParam(mod.MusicParams.Radio_Biome, biome, teamId);
  }

  public static SetBiomeForPlayer(player: mod.Player, biome: RadioBiome): void {
    RadioManager.SetPlayerParam(mod.MusicParams.Radio_Biome, biome, player);
  }

  public static QueueTrack(trackNumber: number): void {
    RadioManager.SetGlobalParam(
      mod.MusicParams.Radio_QueueTrackNumber,
      trackNumber,
    );
  }

  public static QueueTrackForTeam(teamId: number, trackNumber: number): void {
    RadioManager.SetTeamParam(
      mod.MusicParams.Radio_QueueTrackNumber,
      trackNumber,
      teamId,
    );
  }

  public static QueueTrackForPlayer(
    player: mod.Player,
    trackNumber: number,
  ): void {
    RadioManager.SetPlayerParam(
      mod.MusicParams.Radio_QueueTrackNumber,
      trackNumber,
      player,
    );
  }

  public static SetContinueQueueOnTrackEnd(enabled: boolean): void {
    RadioManager.SetGlobalParam(
      mod.MusicParams.Radio_ContinueQueueOnTrackEnd,
      enabled ? 1 : 0,
    );
  }

  public static SetContinueQueueOnTrackEndForTeam(
    teamId: number,
    enabled: boolean,
  ): void {
    RadioManager.SetTeamParam(
      mod.MusicParams.Radio_ContinueQueueOnTrackEnd,
      enabled ? 1 : 0,
      teamId,
    );
  }

  public static SetContinueQueueOnTrackEndForPlayer(
    player: mod.Player,
    enabled: boolean,
  ): void {
    RadioManager.SetPlayerParam(
      mod.MusicParams.Radio_ContinueQueueOnTrackEnd,
      enabled ? 1 : 0,
      player,
    );
  }

  public static SetLoopQueuedTracks(enabled: boolean): void {
    RadioManager.SetGlobalParam(
      mod.MusicParams.Radio_LoopQueuedTracks,
      enabled ? 1 : 0,
    );
  }

  public static SetLoopQueuedTracksForTeam(
    teamId: number,
    enabled: boolean,
  ): void {
    RadioManager.SetTeamParam(
      mod.MusicParams.Radio_LoopQueuedTracks,
      enabled ? 1 : 0,
      teamId,
    );
  }

  public static SetLoopQueuedTracksForPlayer(
    player: mod.Player,
    enabled: boolean,
  ): void {
    RadioManager.SetPlayerParam(
      mod.MusicParams.Radio_LoopQueuedTracks,
      enabled ? 1 : 0,
      player,
    );
  }

  public static SetAmplitude(value: number): void {
    RadioManager.SetGlobalParam(
      mod.MusicParams.Radio_Amplitude,
      RadioManager.Clamp(value, 0, 3),
    );
  }

  public static SetAmplitudeForTeam(teamId: number, value: number): void {
    RadioManager.SetTeamParam(
      mod.MusicParams.Radio_Amplitude,
      RadioManager.Clamp(value, 0, 3),
      teamId,
    );
  }

  public static SetAmplitudeForPlayer(player: mod.Player, value: number): void {
    RadioManager.SetPlayerParam(
      mod.MusicParams.Radio_Amplitude,
      RadioManager.Clamp(value, 0, 3),
      player,
    );
  }

  public static SetupStation(params: {
    channel: RadioChannel;
    biome?: RadioBiome;
    amplitude?: number;
    continueQueueOnTrackEnd?: boolean;
    loopQueuedTracks?: boolean;
  }): void {
    RadioManager.SetChannel(params.channel);

    if (params.channel === RadioChannel.Biome && params.biome !== undefined) {
      RadioManager.SetBiome(params.biome);
    }

    if (params.amplitude !== undefined) {
      RadioManager.SetAmplitude(params.amplitude);
    }

    if (params.continueQueueOnTrackEnd !== undefined) {
      RadioManager.SetContinueQueueOnTrackEnd(params.continueQueueOnTrackEnd);
    }

    if (params.loopQueuedTracks !== undefined) {
      RadioManager.SetLoopQueuedTracks(params.loopQueuedTracks);
    }
  }

  public static SetupStationForTeam(params: {
    teamId: number;
    channel: RadioChannel;
    biome?: RadioBiome;
    amplitude?: number;
    continueQueueOnTrackEnd?: boolean;
    loopQueuedTracks?: boolean;
  }): void {
    RadioManager.SetChannelForTeam(params.teamId, params.channel);

    if (params.channel === RadioChannel.Biome && params.biome !== undefined) {
      RadioManager.SetBiomeForTeam(params.teamId, params.biome);
    }

    if (params.amplitude !== undefined) {
      RadioManager.SetAmplitudeForTeam(params.teamId, params.amplitude);
    }

    if (params.continueQueueOnTrackEnd !== undefined) {
      RadioManager.SetContinueQueueOnTrackEndForTeam(
        params.teamId,
        params.continueQueueOnTrackEnd,
      );
    }

    if (params.loopQueuedTracks !== undefined) {
      RadioManager.SetLoopQueuedTracksForTeam(
        params.teamId,
        params.loopQueuedTracks,
      );
    }
  }

  public static SetupStationForPlayer(params: {
    player: mod.Player;
    channel: RadioChannel;
    biome?: RadioBiome;
    amplitude?: number;
    continueQueueOnTrackEnd?: boolean;
    loopQueuedTracks?: boolean;
  }): void {
    RadioManager.SetChannelForPlayer(params.player, params.channel);

    if (params.channel === RadioChannel.Biome && params.biome !== undefined) {
      RadioManager.SetBiomeForPlayer(params.player, params.biome);
    }

    if (params.amplitude !== undefined) {
      RadioManager.SetAmplitudeForPlayer(params.player, params.amplitude);
    }

    if (params.continueQueueOnTrackEnd !== undefined) {
      RadioManager.SetContinueQueueOnTrackEndForPlayer(
        params.player,
        params.continueQueueOnTrackEnd,
      );
    }

    if (params.loopQueuedTracks !== undefined) {
      RadioManager.SetLoopQueuedTracksForPlayer(
        params.player,
        params.loopQueuedTracks,
      );
    }
  }

  public static QueueTracks(trackNumbers: number[]): void {
    for (const trackNumber of trackNumbers) {
      RadioManager.QueueTrack(trackNumber);
    }
  }

  public static QueueTracksForTeam(
    teamId: number,
    trackNumbers: number[],
  ): void {
    for (const trackNumber of trackNumbers) {
      RadioManager.QueueTrackForTeam(teamId, trackNumber);
    }
  }

  public static QueueTracksForPlayer(
    player: mod.Player,
    trackNumbers: number[],
  ): void {
    for (const trackNumber of trackNumbers) {
      RadioManager.QueueTrackForPlayer(player, trackNumber);
    }
  }

  public static QueueValidatedTrack(
    channel: RadioChannel,
    trackNumber: number,
    biome?: RadioBiome,
  ): boolean {
    if (!RadioManager.IsValidTrack(channel, trackNumber, biome)) {
      return false;
    }

    RadioManager.QueueTrack(trackNumber);
    return true;
  }

  public static QueueValidatedTrackForTeam(
    teamId: number,
    channel: RadioChannel,
    trackNumber: number,
    biome?: RadioBiome,
  ): boolean {
    if (!RadioManager.IsValidTrack(channel, trackNumber, biome)) {
      return false;
    }

    RadioManager.QueueTrackForTeam(teamId, trackNumber);
    return true;
  }

  public static QueueValidatedTrackForPlayer(
    player: mod.Player,
    channel: RadioChannel,
    trackNumber: number,
    biome?: RadioBiome,
  ): boolean {
    if (!RadioManager.IsValidTrack(channel, trackNumber, biome)) {
      return false;
    }

    RadioManager.QueueTrackForPlayer(player, trackNumber);
    return true;
  }

  public static PlayStation(params: {
    channel: RadioChannel;
    biome?: RadioBiome;
    tracks: number[];
    amplitude?: number;
    continueQueueOnTrackEnd?: boolean;
    loopQueuedTracks?: boolean;
  }): void {
    RadioManager.SetupStation(params);
    RadioManager.QueueTracks(params.tracks);
    RadioManager.Play();
  }

  public static PlayStationForTeam(params: {
    teamId: number;
    channel: RadioChannel;
    biome?: RadioBiome;
    tracks: number[];
    amplitude?: number;
    continueQueueOnTrackEnd?: boolean;
    loopQueuedTracks?: boolean;
  }): void {
    RadioManager.SetupStationForTeam(params);
    RadioManager.QueueTracksForTeam(params.teamId, params.tracks);
    RadioManager.PlayForTeam(params.teamId);
  }

  public static PlayStationForPlayer(params: {
    player: mod.Player;
    channel: RadioChannel;
    biome?: RadioBiome;
    tracks: number[];
    amplitude?: number;
    continueQueueOnTrackEnd?: boolean;
    loopQueuedTracks?: boolean;
  }): void {
    RadioManager.SetupStationForPlayer(params);
    RadioManager.QueueTracksForPlayer(params.player, params.tracks);
    RadioManager.PlayForPlayer(params.player);
  }

  public static GetTrackCount(
    channel: RadioChannel,
    biome?: RadioBiome,
  ): number {
    if (channel === RadioChannel.Biome) {
      if (biome === undefined) return 0;
      return RadioManager.biomeTrackCounts[biome] ?? 0;
    }

    return RadioManager.channelTrackCounts[channel] ?? 0;
  }

  public static IsValidTrack(
    channel: RadioChannel,
    trackNumber: number,
    biome?: RadioBiome,
  ): boolean {
    const trackCount = RadioManager.GetTrackCount(channel, biome);

    return (
      Number.isFinite(trackNumber) &&
      trackNumber >= 0 &&
      trackNumber < trackCount
    );
  }

  public static SetGlobalParam(param: mod.MusicParams, value: number): void {
    mod.SetMusicParam(param, value);
  }

  public static SetTeamParam(
    param: mod.MusicParams,
    value: number,
    teamId: number,
  ): void {
    mod.SetMusicParam(param, value, mod.GetTeam(teamId));
  }

  public static SetPlayerParam(
    param: mod.MusicParams,
    value: number,
    player: mod.Player,
  ): void {
    mod.SetMusicParam(param, value, player);
  }

  private static Clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }

  public static PlayPlayerJoinRadio(player: mod.Player): void {
    (async () => {
      while (!GamemodeRuntime.GetIsInitialized()) {
        await mod.Wait(1);
      }

      Logger.NewEvent(
        "OnPlayerJoinGame",
        `Playing radio station for player ${mod.GetObjId(player)} on join`,
      );

      const track = Math.random() < 0.5 ? 2 : 9;

      RadioManager.PlayStationForPlayer({
        channel: RadioChannel.BFThemes,
        biome: RadioBiome.USEastCoast,
        amplitude: 3,
        tracks: [track],
        player: player,
      });

      await mod.Wait(40);

      if (Player.GetId(player) === null) {
        return;
      }

      const InitialRadioPlayConfig = {
        fadeDuration: 5,
        steps: 10,
        waitPerStep: 5 / 10,
        startVolume: 3,
      };

      for (let i = 0; i <= InitialRadioPlayConfig.steps; i++) {
        if (Player.GetId(player) === null) {
          return;
        }

        const t = i / InitialRadioPlayConfig.steps;
        const volume = InitialRadioPlayConfig.startVolume * (1 - t);

        mod.SetMusicParam(mod.MusicParams.Radio_Amplitude, volume, player);

        await mod.Wait(InitialRadioPlayConfig.waitPerStep);
      }

      mod.PlayMusic(mod.MusicEvents.Radio_Stop, player);
    })();
  }
}
