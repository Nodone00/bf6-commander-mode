import { Vector } from "../utils/vector-math";

export type VFXSpawnParams = {
  isContinuous?: boolean;
  duration?: number;
  rotation?: mod.Vector;
};

export class VFX {
  private static readonly defaultDuration = 10;
  private static readonly despawnDelay = 1;

  /**
   * @param enabled - Whether the VFX should be enabled (visible) immediately after spawning. Defaults to true.
   * @param params.duration - The duration in seconds before the VFX is automatically despawned (if not continuous). Defaults to 10.
   * @param params.isContinuous - Whether the VFX should play continuously until manually despawned. Defaults to false. If true, the duration parameter is ignored.
   * @param params.rotation - Defaults to zero rotation.
   */
  public static async Spawn(
    vfx: mod.RuntimeSpawn_Common,
    pos: mod.Vector,
    enabled: boolean = true,
    params?: VFXSpawnParams,
  ): Promise<mod.VFX> {
    const nParams = VFX.NormalizeParams(params);

    const spawnedVFX: mod.VFX = mod.SpawnObject(vfx, pos, nParams.rotation);

    await mod.Wait(0.1);

    mod.EnableVFX(spawnedVFX, enabled);

    if (!nParams.isContinuous) {
      void VFX.UnspawnAfterDuration(spawnedVFX, nParams.duration);
    }

    return spawnedVFX;
  }

  private static NormalizeParams(
    params?: VFXSpawnParams,
  ): Required<VFXSpawnParams> {
    return {
      isContinuous: params?.isContinuous ?? false,
      duration: params?.duration ?? VFX.defaultDuration,
      rotation: params?.rotation ?? Vector.Zero(),
    };
  }

  private static async UnspawnAfterDuration(
    spawnedVFX: mod.VFX,
    duration: number,
  ): Promise<void> {
    await mod.Wait(duration);

    mod.EnableVFX(spawnedVFX, false);

    await mod.Wait(VFX.despawnDelay);

    mod.UnspawnObject(spawnedVFX);
  }

  public static Unspawn(vfx: mod.VFX): void {
    mod.EnableVFX(vfx, false);
    mod.UnspawnObject(vfx);
  }
}
