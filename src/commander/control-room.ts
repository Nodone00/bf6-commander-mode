import { Player } from "../player/player";
import { UITheme } from "../ui/ui-theme";
import { WorldIcons } from "../ui/worldicons";
import { V3, Vector } from "../utils/vector-math";
import { CommanderManager } from "./commander-manager";

export type CommanderControlRoomOptions = {
  teamId: number;
  basePos: V3;
  yOffset?: number;
};

type SpawnScale = {
  uniformScale?: number;
  nonUniformScale?: V3;
};

export class CommanderControlRoom {
  private static readonly room = {
    size: 0.005,
    wallHeight: 6.4,
    wallFaceOffsetX: 0.94,
    wallFaceOffsetZ: 0.3,
    wallOverlap: 0.5,

    floor: {
      minX: 0.0,
      maxX: 5.0,
      maxY: 0.0,
      minZ: -3.56,
      maxZ: 0.0,
    },

    ceiling: {
      minX: -0.01,
      maxX: 18.01,
      minY: -0.01,
      minZ: -0.01,
      maxZ: 10.25,
    },
  };

  public static readonly controlRoomsByTeamId = new Map<
    number,
    CommanderControlRoom
  >();

  public readonly teamId: number;
  public readonly spawnPos: V3;

  private readonly spawnedObjects: mod.SpatialObject[] = [];

  /**
   *
   * @param options.teamId: The id of the team that owns the commander control room
   * @param options.basePos: The position that will be used to set the XZ location of the room
   * @param options.yOffset: Optional. Generally not required, as this is handled in the class
   */
  public constructor(options: CommanderControlRoomOptions) {
    this.teamId = options.teamId;

    const yOffset = options.yOffset ?? -50;
    this.spawnPos = V3.Add(options.basePos, V3.Create(0, yOffset, 0));

    // DEBUG ONLY
    WorldIcons.New(V3.ToVector(this.spawnPos), {
      iconVisible: true,
      icon: mod.WorldIconImages.DangerPing,
      color: UITheme.colors.BF.RED_BRIGHT,
    });

    this.Spawn();

    CommanderControlRoom.controlRoomsByTeamId.set(this.teamId, this);
  }

  public Spawn(): mod.SpatialObject[] {
    this.Unspawn();

    const room = CommanderControlRoom.room;

    const halfInterior = room.size / 2;

    const coverSize = Math.max(
      room.size + room.wallFaceOffsetX * 2,
      room.size + room.wallFaceOffsetZ * 2,
    );

    const floorUniformScale = Math.max(
      coverSize / (room.floor.maxX - room.floor.minX),
      coverSize / (room.floor.maxZ - room.floor.minZ),
    );

    const ceilingUniformScale = Math.max(
      coverSize / (room.ceiling.maxX - room.ceiling.minX),
      coverSize / (room.ceiling.maxZ - room.ceiling.minZ),
    );

    const floorCenterLocalX = (room.floor.minX + room.floor.maxX) / 2;
    const floorCenterLocalZ = (room.floor.minZ + room.floor.maxZ) / 2;
    const ceilingCenterLocalX = (room.ceiling.minX + room.ceiling.maxX) / 2;
    const ceilingCenterLocalZ = (room.ceiling.minZ + room.ceiling.maxZ) / 2;

    const leftX = this.spawnPos.x - halfInterior;
    const rightX = this.spawnPos.x + halfInterior;
    const frontZ = this.spawnPos.z + halfInterior;
    const backZ = this.spawnPos.z - halfInterior;

    const walls = [
      {
        pos: V3.Create(
          leftX - room.wallOverlap,
          this.spawnPos.y,
          frontZ + room.wallFaceOffsetZ,
        ),
        rot: V3.Zero(),
      },
      {
        pos: V3.Create(
          rightX + room.wallOverlap,
          this.spawnPos.y,
          backZ - room.wallFaceOffsetZ,
        ),
        rot: V3.Create(0, Math.PI, 0),
      },
      {
        pos: V3.Create(
          leftX - room.wallFaceOffsetX,
          this.spawnPos.y,
          frontZ + room.wallOverlap,
        ),
        rot: V3.Create(0, Math.PI / 2, 0),
      },
      {
        pos: V3.Create(
          rightX + room.wallFaceOffsetX,
          this.spawnPos.y,
          backZ - room.wallOverlap,
        ),
        rot: V3.Create(0, -Math.PI / 2, 0),
      },
    ];

    for (const wall of walls) {
      this.spawnedObjects.push(
        CommanderControlRoom.SpawnObject(
          mod.RuntimeSpawn_Common.FiringRange_Wall_2048_01,
          wall.pos,
          wall.rot,
        ),
      );
    }

    this.spawnedObjects.push(
      CommanderControlRoom.SpawnObject(
        mod.RuntimeSpawn_Common.FiringRange_Floor_A,
        V3.Create(
          this.spawnPos.x - floorCenterLocalX * floorUniformScale,
          this.spawnPos.y - room.floor.maxY * floorUniformScale,
          this.spawnPos.z - floorCenterLocalZ * floorUniformScale,
        ),
        V3.Zero(),
        { uniformScale: floorUniformScale },
      ),
    );

    this.spawnedObjects.push(
      CommanderControlRoom.SpawnObject(
        mod.RuntimeSpawn_Common.FiringRange_Ceiling_02,
        V3.Create(
          this.spawnPos.x - ceilingCenterLocalX * ceilingUniformScale,
          this.spawnPos.y -
            room.ceiling.minY * (ceilingUniformScale + 1) +
            room.wallHeight,
          this.spawnPos.z - ceilingCenterLocalZ * ceilingUniformScale,
        ),
        V3.Zero(),
        {
          nonUniformScale: V3.Create(
            ceilingUniformScale,
            ceilingUniformScale + 1,
            ceilingUniformScale,
          ),
        },
      ),
    );

    return this.spawnedObjects;
  }

  public Unspawn(): void {
    for (const obj of this.spawnedObjects) {
      mod.UnspawnObject(obj);
    }

    this.spawnedObjects.length = 0;
  }

  public GetSpawnedObjects(): mod.SpatialObject[] {
    return this.spawnedObjects;
  }

  public GetCommanderPlayer(): Player | null {
    const commanderPlayerId = CommanderManager.GetCommanderPlayerIdForTeamId(
      this.teamId,
    );

    if (commanderPlayerId === null) {
      return null;
    }

    return Player.Get(commanderPlayerId);
  }

  public HasCommander(): boolean {
    return this.GetCommanderPlayer() !== null;
  }

  public GetSpawnPosition(): V3 {
    return this.spawnPos;
  }

  private static SpawnObject(
    runtimeSpawn: mod.RuntimeSpawn_Common,
    pos: V3,
    rot: V3,
    scale?: SpawnScale,
  ): mod.SpatialObject {
    if (scale?.nonUniformScale) {
      return mod.SpawnObject(
        runtimeSpawn,
        V3.ToVector(pos),
        V3.ToVector(rot),
        V3.ToVector(scale.nonUniformScale),
      );
    }

    if (scale?.uniformScale !== undefined) {
      const uniformScale = scale.uniformScale;

      return mod.SpawnObject(
        runtimeSpawn,
        V3.ToVector(pos),
        V3.ToVector(rot),
        Vector.Create(uniformScale, uniformScale, uniformScale),
      );
    }

    return mod.SpawnObject(runtimeSpawn, V3.ToVector(pos), V3.ToVector(rot));
  }
}

export class CommanderControlRoomsManager {
  public static Init(controlRoomOptions: CommanderControlRoomOptions[]): void {
    let yOffsetPosition: number;

    if (mod.IsCurrentMap(mod.Maps.Isolated)) {
      yOffsetPosition = -10;
    } else if (mod.IsCurrentMap(mod.Maps.GolmudRailway)) {
      yOffsetPosition = -50;
    } else {
      yOffsetPosition = -50;
    }

    for (const options of controlRoomOptions) {
      options.yOffset = yOffsetPosition;
      new CommanderControlRoom(options);
    }
  }

  public static GetControlRoomForTeamId(
    teamId: number,
  ): CommanderControlRoom | null {
    return CommanderControlRoom.controlRoomsByTeamId.get(teamId) ?? null;
  }
}
