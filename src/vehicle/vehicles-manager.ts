import { V3, Vector } from "../utils/vector-math";
import { Logger } from "../utils/debugger";
import { MapConfig } from "../config/map-config";
import { GamemodeRuntime } from "../gamemode/gamemode-runtime";
import { GamemodeConfig } from "../config/gamemode-config";
import { VOEvents } from "../sound/vo-manager";

export type VehicleSpawnConfig = {
  position: V3;
  vehicleType: mod.VehicleList;
  rotation?: V3;
  autoSpawn?: boolean;
  respawnTime?: number;
  timeUntilAbandon?: number;
};

export class Vehicle {
  public readonly object: mod.Vehicle;
  public readonly objectId: number;

  public constructor(vehicle: mod.Vehicle) {
    this.object = vehicle;
    this.objectId = mod.GetObjId(vehicle);
  }

  public GetVehicle(): mod.Vehicle {
    return this.object;
  }

  public GetId(): number {
    return this.objectId;
  }
}

export class VehicleSpawn {
  public readonly id: string;
  public readonly object: mod.VehicleSpawner;
  public readonly objectId: number;
  public readonly position: V3;
  public readonly vehicleType: mod.VehicleList;

  private vehicle: mod.Vehicle | null = null;
  private vehicleId: number | null = null;
  private unspawned = false;

  public constructor(id: string, config: VehicleSpawnConfig) {
    this.id = id;
    this.position = config.position;
    this.vehicleType = config.vehicleType;

    const rotation = config.rotation ?? V3.Zero();

    this.object = mod.SpawnObject(
      mod.RuntimeSpawn_Common.VehicleSpawner,
      V3.ToVector(config.position),
      V3.ToVector(rotation),
    ) as mod.VehicleSpawner;

    this.objectId = mod.GetObjId(this.object);

    mod.SetVehicleSpawnerVehicleType(this.object, config.vehicleType);

    if (config.autoSpawn !== undefined) {
      mod.SetVehicleSpawnerAutoSpawn(this.object, config.autoSpawn);
    }

    if (config.respawnTime !== undefined) {
      mod.SetVehicleSpawnerRespawnTime(this.object, config.respawnTime);
    }

    if (config.timeUntilAbandon !== undefined) {
      mod.SetVehicleSpawnerTimeUntilAbandon(
        this.object,
        config.timeUntilAbandon,
      );
    }
  }

  public ForceSpawn(): void {
    if (this.unspawned) return;

    mod.ForceVehicleSpawnerSpawn(this.object);
  }

  public SetVehicle(vehicle: mod.Vehicle): void {
    this.vehicle = vehicle;
    this.vehicleId = mod.GetObjId(vehicle);
  }

  public ClearVehicle(): void {
    this.vehicle = null;
    this.vehicleId = null;
  }

  public GetVehicle(): mod.Vehicle | null {
    return this.vehicle;
  }

  public GetVehicleId(): number | null {
    return this.vehicleId;
  }

  public HasVehicle(): boolean {
    return this.vehicle !== null;
  }

  public IsUnspawned(): boolean {
    return this.unspawned;
  }

  public Unspawn(): void {
    if (this.unspawned) return;

    /*if (this.vehicle !== null) {
      mod.UnspawnObject(this.vehicle);
    }*/

    mod.UnspawnObject(this.object);

    this.unspawned = true;
    this.vehicle = null;
    this.vehicleId = null;
  }
}

export class VehicleManager {
  private static readonly spawnsById = new Map<string, VehicleSpawn>();
  private static readonly vehiclesById = new Map<number, Vehicle>();
  private static readonly pendingSpawnIds = new Set<string>();

  private static nextSpawnId = 1;

  public static CreateSpawn(config: VehicleSpawnConfig): VehicleSpawn | null {
    const spawnId = VehicleManager.GetNextSpawnId();
    const spawn = new VehicleSpawn(spawnId, config);

    if (spawn.objectId < 0) {
      Logger.NewError(
        VehicleManager.CreateSpawn.name,
        `Failed to create vehicle spawn ${spawnId}`,
        27,
      );
      return null;
    }

    VehicleManager.spawnsById.set(spawnId, spawn);

    Logger.NewEvent(
      VehicleManager.CreateSpawn.name,
      `Created vehicle spawn ${spawnId}, objectId: ${spawn.objectId}`,
    );

    return spawn;
  }

  public static ForceSpawn(spawn: VehicleSpawn): void {
    if (spawn.IsUnspawned()) return;

    VehicleManager.pendingSpawnIds.add(spawn.id);
    spawn.ForceSpawn();
  }

  public static CreateAndForceSpawn(
    config: VehicleSpawnConfig,
  ): VehicleSpawn | null {
    const spawn = VehicleManager.CreateSpawn(config);
    if (!spawn) return null;

    VehicleManager.ForceSpawn(spawn);

    return spawn;
  }

  public static GetSpawn(spawnId: string): VehicleSpawn | null {
    return VehicleManager.spawnsById.get(spawnId) ?? null;
  }

  public static GetVehicle(vehicleId: number): Vehicle | null {
    return VehicleManager.vehiclesById.get(vehicleId) ?? null;
  }

  public static OnVehicleSpawned(vehicle: mod.Vehicle): void {
    const registeredVehicle = new Vehicle(vehicle);
    VehicleManager.vehiclesById.set(
      registeredVehicle.GetId(),
      registeredVehicle,
    );

    const spawn = VehicleManager.FindClosestPendingSpawn(vehicle);
    if (!spawn) return;

    spawn.SetVehicle(vehicle);
    VehicleManager.pendingSpawnIds.delete(spawn.id);

    Logger.NewEvent(
      VehicleManager.OnVehicleSpawned.name,
      `Vehicle ${registeredVehicle.GetId()} linked to spawn ${spawn.id}`,
    );
  }

  private static FindClosestPendingSpawn(
    vehicle: mod.Vehicle,
  ): VehicleSpawn | null {
    const vehiclePos = Vector.ToV3(
      mod.GetVehicleState(vehicle, mod.VehicleStateVector.VehiclePosition),
    );

    let closestSpawn: VehicleSpawn | null = null;
    let closestDistanceSq = Number.MAX_VALUE;

    for (const spawnId of VehicleManager.pendingSpawnIds) {
      const spawn = VehicleManager.spawnsById.get(spawnId);
      if (!spawn || spawn.IsUnspawned()) continue;

      const dx = vehiclePos.x - spawn.position.x;
      const dy = vehiclePos.y - spawn.position.y;
      const dz = vehiclePos.z - spawn.position.z;

      const distanceSq = dx * dx + dy * dy + dz * dz;

      if (distanceSq < closestDistanceSq) {
        closestDistanceSq = distanceSq;
        closestSpawn = spawn;
      }
    }

    return closestSpawn;
  }

  public static OnVehicleDestroyed(vehicle: mod.Vehicle): void {
    const vehicleId = mod.GetObjId(vehicle);

    VehicleManager.vehiclesById.delete(vehicleId);

    for (const spawn of VehicleManager.spawnsById.values()) {
      if (spawn.GetVehicleId() === vehicleId) {
        VehicleManager.UnspawnSpawn(spawn);
        break;
      }
    }
  }

  public static UnspawnSpawn(spawn: VehicleSpawn): void {
    const vehicleId = spawn.GetVehicleId();

    spawn.Unspawn();

    if (vehicleId !== null) {
      VehicleManager.vehiclesById.delete(vehicleId);
    }

    VehicleManager.spawnsById.delete(spawn.id);
  }

  public static UnspawnSpawnById(spawnId: string): void {
    const spawn = VehicleManager.spawnsById.get(spawnId);
    if (!spawn) return;

    VehicleManager.UnspawnSpawn(spawn);
  }

  public static Reset(): void {
    for (const spawn of VehicleManager.spawnsById.values()) {
      spawn.Unspawn();
    }

    VehicleManager.spawnsById.clear();
    VehicleManager.vehiclesById.clear();
    VehicleManager.pendingSpawnIds.clear();
    VehicleManager.nextSpawnId = 1;
  }

  private static GetNextSpawnId(): string {
    const spawnId = `vehicle-spawn-${VehicleManager.nextSpawnId}`;
    VehicleManager.nextSpawnId++;

    return spawnId;
  }
}

export class MapVehicleSpawnersManager {
  private static readonly vehicleSpawnersById = new Map<
    number,
    mod.VehicleSpawner
  >();

  public static Init(): void {
    MapVehicleSpawnersManager.vehicleSpawnersById.clear();

    for (const spawnConfig of MapConfig.VEHICLE_SPAWNERS) {
      const vehicleSpawner = mod.GetVehicleSpawner(spawnConfig.id);
      if (!mod.IsValid(vehicleSpawner)) {
        Logger.NewError(
          MapVehicleSpawnersManager.Init.name,
          `Failed to get vehicle spawner with ID ${spawnConfig.id}`,
          27,
        );
        continue;
      }

      mod.SetVehicleSpawnerRespawnTime(
        vehicleSpawner,
        spawnConfig.respawnTimeSeconds,
      );

      MapVehicleSpawnersManager.vehicleSpawnersById.set(
        spawnConfig.id,
        vehicleSpawner,
      );

      if (spawnConfig.firstSpawnTimeSeconds > 0) {
        MapVehicleSpawnersManager.StartSpawnLoop(
          spawnConfig.teamId,
          vehicleSpawner,
          spawnConfig.vehicleCategory,
          spawnConfig.firstSpawnTimeSeconds,
        );
      }
    }
  }

  private static async StartSpawnLoop(
    teamId: number,
    vehicleSpawner: mod.VehicleSpawner,
    vehicleCategory: mod.VehicleCategories,
    timer: number,
  ): Promise<void> {
    await mod.Wait(timer);

    if (GamemodeRuntime.GetMatchEnding()) {
      return;
    }

    if (!mod.IsValid(vehicleSpawner)) {
      Logger.NewError(
        MapVehicleSpawnersManager.StartSpawnLoop.name,
        `Vehicle spawner is no longer valid`,
        28,
      );
      return;
    }

    if (vehicleCategory === mod.VehicleCategories.Air_Plane) {
      VOEvents.AirplaneFirstSpawn(teamId);
    }

    mod.ForceVehicleSpawnerSpawn(vehicleSpawner);

    await mod.Wait(0.1);

    mod.SetVehicleSpawnerAutoSpawn(vehicleSpawner, true);
  }
}
