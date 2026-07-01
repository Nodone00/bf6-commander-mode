import { Num, V3 } from "../utils/vector-math";
import { END_GAME_CAMERA_CONFIG } from "../main";
import { Logger } from "../utils/debugger";
import { CapturePointManager } from "../capturepoint/capturepoint-manager";
import { CommanderManager } from "../commander/commander-manager";
import { Teams } from "../teams/teams";
import { Player } from "../player/player";

export class EndGameCamera {
  private static camera: mod.FixedCamera | null = null;

  public static Init(config: typeof END_GAME_CAMERA_CONFIG): void {
    if (EndGameCamera.camera) {
      return;
    }

    const cameraObj = mod.GetFixedCamera(config.godotObjId);

    if (!cameraObj) {
      Logger.NewError(
        "EndGameCamera.Init",
        `Could not find fixed camera with Godot object ID: ${config.godotObjId}`,
        1001,
      );
      return;
    }

    const availablePointLetters = CapturePointManager.GetAllPointLetters();

    if (!availablePointLetters.includes(config.lookAtCapturePointLetter)) {
      const defaultPointLetter = availablePointLetters[0];

      Logger.NewError(
        "EndGameCamera.Init",
        `Capture point letter "${config.lookAtCapturePointLetter}" is not available. Defaulting to first available capture point letter: "${defaultPointLetter}"`,
        1002,
      );

      config.lookAtCapturePointLetter = defaultPointLetter;
    }

    const capturePoint = CapturePointManager.GetPointByLetter(
      config.lookAtCapturePointLetter,
    );

    if (!capturePoint) {
      Logger.NewError(
        "EndGameCamera.Init",
        `Could not find capture point with letter: ${config.lookAtCapturePointLetter}`,
        1003,
      );
      return;
    }

    const capturePointPosition = capturePoint.approxPosition;
    const endGamePosition = V3.Add(capturePointPosition, config.cameraOffset);

    const yaw = V3.YawTowards(endGamePosition, capturePointPosition);
    const pitch = V3.PitchTowards(endGamePosition, capturePointPosition);

    Logger.NewEvent(
      "EndGameCamera.Init",
      `Initializing end game camera to look at CAPTURE POINT "${capturePoint.name}" (letter: ${capturePoint.letter}) at POSITION x${capturePoint.approxPosition.x.toFixed(3)}, y${capturePoint.approxPosition.y.toFixed(3)}, z${capturePoint.approxPosition.z.toFixed(3)} with CAMERA OFFSET x${config.cameraOffset.x.toFixed(3)}, y${config.cameraOffset.y.toFixed(3)}, z${config.cameraOffset.z.toFixed(3)}; YAW: ${yaw}, PITCH: ${pitch}`,
    );

    EndGameCamera.camera = cameraObj;

    EndGameCamera.SetCameraTransform(
      EndGameCamera.camera,
      endGamePosition,
      pitch,
      yaw,
    );
  }

  public static SetCameraTransform(
    cam: mod.FixedCamera,
    pos: V3,
    pitch: number,
    yaw: number,
  ): void {
    mod.SetObjectTransform(
      cam,
      mod.CreateTransform(
        mod.CreateVector(pos.x, pos.y, pos.z),
        mod.CreateVector(pitch, yaw, 0),
      ),
    );
  }

  public static EnableForAll(): void {
    const team1CommanderId = CommanderManager.GetCommanderPlayerIdForTeamId(
      Teams.Team1Id,
    );
    const team2CommanderId = CommanderManager.GetCommanderPlayerIdForTeamId(
      Teams.Team2Id,
    );

    if (team1CommanderId !== null) {
      Player.Get(team1CommanderId)?.DestroyCommanderUI();
    }

    if (team2CommanderId !== null) {
      Player.Get(team2CommanderId)?.DestroyCommanderUI();
    }

    if (EndGameCamera.camera) {
      mod.SetCameraTypeForAll(
        mod.Cameras.Fixed,
        mod.GetObjId(EndGameCamera.camera),
      );
    }
  }

  public static EnableForPlayer(player: mod.Player): void {
    if (EndGameCamera.camera) {
      mod.SetCameraTypeForPlayer(
        player,
        mod.Cameras.Fixed,
        mod.GetObjId(EndGameCamera.camera),
      );
    }
  }

  public static DisableForPlayer(player: mod.Player): void {
    mod.SetCameraTypeForPlayer(player, mod.Cameras.FirstPerson);
  }
}
