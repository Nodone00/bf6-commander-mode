import { Vector } from "../utils/vector-math";

export interface SFXParams {
  volume?: number;
  attenuationRange?: number;
  duration?: number;
  isContinuous?: boolean;
  receiverPlayer?: mod.Player | null;
  receiverTeam?: mod.Team | null;
}

export class SFX {
  private static readonly defaultParams: Required<SFXParams> = {
    volume: 1,
    attenuationRange: 100,
    duration: 5,
    isContinuous: false,
    receiverPlayer: null,
    receiverTeam: null,
  };

  private static NormalizeParams(params?: SFXParams): Required<SFXParams> {
    return {
      volume: params?.volume ?? SFX.defaultParams.volume,
      attenuationRange:
        params?.attenuationRange ?? SFX.defaultParams.attenuationRange,
      duration: params?.duration ?? SFX.defaultParams.duration,
      isContinuous: params?.isContinuous ?? SFX.defaultParams.isContinuous,
      receiverPlayer:
        params?.receiverPlayer ?? SFX.defaultParams.receiverPlayer,
      receiverTeam: params?.receiverTeam ?? SFX.defaultParams.receiverTeam,
    };
  }

  /**
   * Spawns an SFX object but does not play it.
   */
  public static Spawn(sfx: mod.RuntimeSpawn_Common, pos: mod.Vector): mod.SFX {
    return mod.SpawnObject(sfx, pos, Vector.Zero()) as mod.SFX;
  }

  /**
   * Plays an already-spawned SFX object.
   *
   * @param params.volume - The volume of the sound, from 0 to 1. Defaults to 1.
   * @param params.attenuationRange - The distance at which the sound can be heard. Defaults to 100.
   * @param params.duration - The duration in seconds before the sound is automatically stopped if not continuous. Defaults to 5.
   * @param params.isContinuous - Whether the sound should play continuously until manually stopped. Defaults to false. If true, the duration parameter is ignored.
   */
  public static Play(
    spawnedSFX: mod.SFX,
    pos: mod.Vector,
    params?: SFXParams,
  ): void {
    const nParams = SFX.NormalizeParams(params);

    if (nParams.receiverPlayer !== null) {
      mod.PlaySound(
        spawnedSFX,
        nParams.volume,
        pos,
        nParams.attenuationRange,
        nParams.receiverPlayer,
      );
    } else if (nParams.receiverTeam !== null) {
      mod.PlaySound(
        spawnedSFX,
        nParams.volume,
        pos,
        nParams.attenuationRange,
        nParams.receiverTeam,
      );
    } else {
      mod.PlaySound(spawnedSFX, nParams.volume, pos, nParams.attenuationRange);
    }

    if (!nParams.isContinuous) {
      void SFX.UnspawnAfterDuration(spawnedSFX, nParams.duration);
    }
  }

  /**
   * Spawns an SFX object and immediately plays it.
   *
   * @param params.volume - The volume of the sound, from 0 to 1. Defaults to 1.
   * @param params.attenuationRange - The distance at which the sound can be heard. Defaults to 100.
   * @param params.duration - The duration in seconds before the sound is automatically stopped if not continuous. Defaults to 5.
   * @param params.isContinuous - Whether the sound should play continuously until manually stopped. Defaults to false. If true, the duration parameter is ignored.
   */
  public static SpawnAndPlay(
    sfx: mod.RuntimeSpawn_Common,
    pos: mod.Vector,
    params?: SFXParams,
  ): mod.SFX {
    const spawnedSFX = SFX.Spawn(sfx, pos);

    SFX.Play(spawnedSFX, pos, params);

    return spawnedSFX;
  }

  public static Stop(spawnedSFX: mod.SFX): void {
    mod.StopSound(spawnedSFX);
  }

  public static Unspawn(spawnedSFX: mod.SFX): void {
    mod.UnspawnObject(spawnedSFX);
  }

  private static async UnspawnAfterDuration(
    spawnedSFX: mod.SFX,
    duration: number,
  ): Promise<void> {
    await mod.Wait(duration);

    mod.StopSound(spawnedSFX);
    mod.UnspawnObject(spawnedSFX);
  }
}
