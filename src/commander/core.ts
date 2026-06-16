import { V3, Vector } from "../utils/vector-math";
import { Teams } from "../teams/teams";
import { TeamsManager } from "../teams/teams";
import { Player } from "../player/player";
import { Logger } from "../utils/debugger";
import { PlayerStates } from "../player/player-helpers";
import { CommanderCameraManager } from "./cameras";
import { CommanderTargetUI } from "../ui/ui-commander";
import { CommanderTargeting, CommanderTargetStatus } from "./action";

export namespace CommanderManager {
  export enum CommanderStatus {
    Initializing = "Initializing...",
    Online = "Online",
    Offline = "Offline",
  }

  const commanderStatusByTeamId = new Map<number, CommanderStatus>();

  export function Init(): void {
    commanderStatusByTeamId.clear();

    commanderStatusByTeamId.set(Teams.Team1Id, CommanderStatus.Offline);

    commanderStatusByTeamId.set(Teams.Team2Id, CommanderStatus.Offline);
  }

  export function GetStatusForTeam(teamId: number): CommanderStatus {
    return commanderStatusByTeamId.get(teamId) ?? CommanderStatus.Offline;
  }

  export function SetStatusForTeam(
    commanderPlayer: mod.Player,
    teamId: number,
    status: CommanderStatus,
  ): void {
    commanderStatusByTeamId.set(teamId, status);

    const ps = Player.Get(commanderPlayer);
    const ui = CommanderTargetUI.Get(commanderPlayer);

    if (!ui || !ps) {
      return;
    }

    const altitude = Math.round(Math.random() * 8000 + 41000); // between 41000 and 49000 feet, for fun
    ui.updateCommanderStatus(status, altitude);
    ps.SetCommanderMenuDisabled(status !== CommanderStatus.Online);

    if (status === CommanderStatus.Online) {
      const targetState = CommanderTargeting.GetOrCreateTargetState(teamId);
      CommanderTargeting.SetTargetStatus(
        targetState,
        { commander: commanderPlayer, teamId },
        CommanderTargetStatus.Ready,
      );
    }
  }

  export async function Set(commanderPlayer: mod.Player): Promise<void> {
    const ps = Player.Get(commanderPlayer);
    if (ps === null) return;

    const playerTeamId = Teams.GetId(mod.GetTeam(commanderPlayer));

    SetStatusForTeam(
      commanderPlayer,
      playerTeamId,
      CommanderStatus.Initializing,
    );

    const teamControlRoom =
      CommanderControlRoomsManager.GetControlRoomForTeamId(playerTeamId);

    if (!teamControlRoom) {
      Logger.NewError(
        "CommanderManager.Init",
        `No control room found for team id ${playerTeamId}`,
        4,
      );
      return;
    }

    while (!PlayerStates.IsDeployed(commanderPlayer)) {
      await mod.Wait(1);
    }

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.CameraPitch,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.CameraYaw,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.Jump,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.Crouch,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.Prone,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.Reload,
      true,
    );

    /*mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.Zoom,
      true,
    );*/

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.SelectPrimary,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.SelectSecondary,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.SelectThrowable,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.SelectMelee,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.SelectCharacterGadget,
      true,
    );

    mod.EnableInputRestriction(
      commanderPlayer,
      mod.RestrictedInputs.SelectOpenGadget,
      true,
    );

    while (!PlayerStates.IsDeployed(commanderPlayer)) {
      await mod.Wait(1);
    }

    mod.Teleport(commanderPlayer, V3.ToVector(teamControlRoom.spawnPos), 0);
    ps.SetCommanderControlRoomPosition(teamControlRoom.spawnPos);

    WaterCheck(teamControlRoom);

    async function WaterCheck(
      teamControlRoom: CommanderControlRoom,
      ps = Player.Get(commanderPlayer),
    ): Promise<void> {
      await mod.Wait(1);

      if (PlayerStates.IsPlayerInWater(commanderPlayer)) {
        teamControlRoom.Unspawn();
        const newControlRoom = new CommanderControlRoom({
          teamId: teamControlRoom.teamId,
          basePos: teamControlRoom.spawnPos,
          skySpawn: true,
        });

        await mod.Wait(0.1);

        if (ps === null || !mod.IsPlayerValid(commanderPlayer)) {
          Logger.NewError(
            "CommanderManager.Set.WaterCheck",
            "Player state is null or player is invalid at water check",
            5,
          );
          return;
        }

        mod.Teleport(commanderPlayer, V3.ToVector(newControlRoom.spawnPos), 0);
        ps.SetCommanderControlRoomPosition(newControlRoom.spawnPos);
      }
    }

    CommanderCameraManager.StartForPlayer(commanderPlayer);
  }
}

export type CommanderControlRoomOptions = {
  teamId: number;
  basePos: V3;
  skySpawn?: boolean;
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
   * @param options.skySpawn: Optional. Whether to spawn the control room under or above ground (i.e., in maps with water, should spawn above)
   * @param options.yOffset: Optional. Generally not required, as this is handled in the class
   */
  public constructor(options: CommanderControlRoomOptions) {
    this.teamId = options.teamId;

    const skySpawn = options.skySpawn ?? false;
    const yOffset = options.yOffset ?? (skySpawn ? 300 : -50);

    this.spawnPos = V3.Add(options.basePos, V3.Create(0, yOffset, 0));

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
    const commanderPlayerId = TeamsManager.GetCommanderPlayerId(this.teamId);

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
    for (const options of controlRoomOptions) {
      new CommanderControlRoom(options);
    }
  }

  public static GetControlRoomForTeamId(
    teamId: number,
  ): CommanderControlRoom | null {
    return CommanderControlRoom.controlRoomsByTeamId.get(teamId) ?? null;
  }
}
