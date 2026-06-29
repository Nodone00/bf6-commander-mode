import { Num, V3 } from "../utils/vector-math";
import { END_GAME_CAMERA_CONFIG } from "../main";
import { Logger } from "../utils/debugger";
import { CapturePointManager } from "../capturepoint/capturepoint-manager";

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

    const capturePointPosition = capturePoint.position;
    const endGamePosition = V3.Add(capturePointPosition, config.cameraOffset);

    const yaw = V3.YawTowards(endGamePosition, capturePointPosition);
    const pitch = V3.PitchTowards(endGamePosition, capturePointPosition);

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
