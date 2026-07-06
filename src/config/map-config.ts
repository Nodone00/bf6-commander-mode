// src/config/map-config.ts

import { CapturePointRuntimeConfig } from "../capturepoint/capturepoint";
import { V3 } from "../utils/vector-math";

export interface XZPoint {
  x: number;
  z: number;
}

export interface VehicleSpawnerConfig {
  objective: string;
  teamId: number;
  vehicleCategory: mod.VehicleCategories;
  id: number;
  firstSpawnTimeSeconds: number;
  respawnTimeSeconds: number;
}

export namespace MapConfig {
  const TEAM_1 = 1; // Do not change
  const TEAM_2 = 2; // Do not change

  // ********************************
  // TEAM HEADQUARTERS
  //
  // INSTRUCTIONS:
  // Place one HQ per team in Godot and set the godotObjId below.
  // Also place one AreaTrigger per team in Godot (set its Polygon Volume in Godot to the HQ area) and set the areaTriggerGodotObjId below.
  // ********************************

  export const TEAM_HEADQUARTERS = {
    [TEAM_1]: {
      godotObjId: 201,
      position: V3.Create(0, 0, 0),
      areaTriggerGodotObjId: 211,
    },
    [TEAM_2]: {
      godotObjId: 202,
      position: V3.Create(0, 0, 0),
      areaTriggerGodotObjId: 212,
    },
  };

  // ********************************
  // VEHICLE SPAWNERS
  //
  // INSTRUCTIONS:
  // Place VehicleSpawner in Godot and set the godotObjId below. Only include vehicles that are spawning with delayed start.
  // You don't need to include VehicleSpawners that are spawning vehicles at the start of the match.
  // NOTE: For firstSpawnTimeSeconds: Auto spawn must be set to false in Godot, else it will default to 0.
  // NOTE: If vehicleCategory is set to Air_Plane, it will play a VoiceOver when the jet is first spawned.
  // ********************************

  export const VEHICLE_SPAWNERS: VehicleSpawnerConfig[] = [
    {
      objective: "A",
      teamId: 0,
      vehicleCategory: mod.VehicleCategories.Air_Heli,
      id: 3001,
      firstSpawnTimeSeconds: 0,
      respawnTimeSeconds: 30,
    },
    {
      objective: "HQ",
      teamId: 1,
      vehicleCategory: mod.VehicleCategories.Air_Heli,
      id: 2011,
      firstSpawnTimeSeconds: 120,
      respawnTimeSeconds: 30,
    },
    {
      objective: "HQ",
      teamId: 1,
      vehicleCategory: mod.VehicleCategories.Air_Plane,
      id: 2012,
      firstSpawnTimeSeconds: 150,
      respawnTimeSeconds: 30,
    },
    {
      objective: "HQ",
      teamId: 2,
      vehicleCategory: mod.VehicleCategories.Air_Heli,
      id: 2021,
      firstSpawnTimeSeconds: 120,
      respawnTimeSeconds: 30,
    },
    {
      objective: "HQ",
      teamId: 2,
      vehicleCategory: mod.VehicleCategories.Air_Plane,
      id: 2022,
      firstSpawnTimeSeconds: 150,
      respawnTimeSeconds: 30,
    },
  ];

  // ********************************
  // COMMANDER COMBAT AREA
  //
  // INSTRUCTIONS:
  // This is an array of {x, z} points that define the boundaries of the combat area for commanders.
  // Commanders will not be able to target outside of this area. This should correspond to the combat area in the map. This should exclude HQ areas.
  // Capture the points in-game by using a 3 to 5 second-loop recording the player's position in the console, while walking around the boundary of the combat area.
  // Then, copy the X and Z values of each point into this array (you may want to use AI to convert the portal log lines to the XZ array).
  // 4 decimals is precise enough for XZ points.
  // ********************************

  // Goldmud Railway Combat Area Map Boundaries
  export const COMBAT_AREA_POINTS: XZPoint[] = [
    { x: 432.1732, z: 567.3956 },
    { x: 432.0878, z: 566.2415 },
    { x: 431.6526, z: 523.9965 },
    { x: 434.7604, z: 481.1516 },
    { x: 436.7098, z: 438.4975 },
    { x: 422.1198, z: 398.4879 },
    { x: 391.8972, z: 376.9114 },
    { x: 352.4791, z: 363.4211 },
    { x: 312.8289, z: 350.7783 },
    { x: 272.8866, z: 335.2776 },
    { x: 230.6246, z: 328.9069 },
    { x: 188.6555, z: 324.2275 },
    { x: 145.7191, z: 320.2899 },
    { x: 103.3756, z: 311.7549 },
    { x: 60.6111, z: 306.385 },
    { x: 17.8002, z: 303.8625 },
    { x: -23.807, z: 303.194 },
    { x: -63.0483, z: 299.2928 },
    { x: -106.1381, z: 296.3318 },
    { x: -149.2704, z: 295.5608 },
    { x: -188.7593, z: 295.1847 },
    { x: -231.7599, z: 298.2957 },
    { x: -274.7252, z: 301.2247 },
    { x: -316.8901, z: 308.0922 },
    { x: -358.2689, z: 304.528 },
    { x: -401.0314, z: 307.9391 },
    { x: -444.1176, z: 310.2238 },
    { x: -484.0301, z: 311.2883 },
    { x: -525.614, z: 314.6971 },
    { x: -555.379, z: 344.0538 },
    { x: -587.7449, z: 372.0327 },
    { x: -617.3741, z: 402.5381 },
    { x: -641.3368, z: 434.3571 },
    { x: -667.7944, z: 467.6226 },
    { x: -677.1021, z: 505.8462 },
    { x: -672.2312, z: 546.6772 },
    { x: -665.8608, z: 589.2092 },
    { x: -660.3198, z: 630.0566 },
    { x: -654.8511, z: 664.2441 },
    { x: -648.9482, z: 704.3632 },
    { x: -644.1202, z: 742.8964 },
    { x: -638.011, z: 784.1575 },
    { x: -633.7468, z: 817.8258 },
    { x: -607.0878, z: 844.037 },
    { x: -567.7067, z: 861.1243 },
    { x: -529.154, z: 880.1539 },
    { x: -493.2624, z: 903.1456 },
    { x: -459.424, z: 925.2589 },
    { x: -424.4219, z: 946.6746 },
    { x: -386.0255, z: 964.481 },
    { x: -352.2054, z: 989.8028 },
    { x: -319.8582, z: 1018.3593 },
    { x: -284.667, z: 1035.5354 },
    { x: -245.7343, z: 1048.5864 },
    { x: -203.903, z: 1051.105 },
    { x: -175.2236, z: 1082.4196 },
    { x: -138.767, z: 1099.655 },
    { x: -100.8724, z: 1111.2406 },
    { x: -73.2429, z: 1117.4437 },
    { x: -54.9141, z: 1098.5431 },
    { x: -28.0352, z: 1075.288 },
    { x: -8.3067, z: 1038.5431 },
    { x: 27.8214, z: 1017.4991 },
    { x: 66.0748, z: 1003.8112 },
    { x: 107.8973, z: 993.2252 },
    { x: 147.4845, z: 976.5503 },
    { x: 185.713, z: 958.1279 },
    { x: 224.6076, z: 939.8254 },
    { x: 262.5007, z: 923.9413 },
    { x: 297.5923, z: 903.4426 },
    { x: 323.7733, z: 870.1398 },
    { x: 349.6806, z: 836.828 },
    { x: 376.3412, z: 803.2706 },
    { x: 404.3719, z: 770.7192 },
    { x: 426.6763, z: 735.9901 },
    { x: 425.7852, z: 693.5492 },
    { x: 417.6655, z: 656.38 },
    { x: 429.6171, z: 616.9468 },
    { x: 430.7046, z: 574.1273 },
  ];

  // ********************************
  // TEAM COMMANDER OUTPOSTS
  //
  // INSTRUCTIONS:
  // Set the XYZ position for each Outpost interact point (capture in-game using Player Eye Position).
  // 4 decimals is precise enough for XYZ positions.
  // ********************************

  export const TEAM_COMMANDER_OUTPOSTS = {
    [TEAM_1]: {
      interactPointPosition: mod.CreateVector(192.4122, 706.2247, 485.3783),
    },
    [TEAM_2]: {
      interactPointPosition: mod.CreateVector(-446.8736, 706.251, 483.1371),
    },
  };

  // ********************************
  // TEAM FIXED CAMERAS
  //
  // INSTRUCTIONS:
  // Place one FixedCamera per team in Godot (location and orientation do not matter) and set the godotObjId below.
  // ********************************

  export const TEAM_FIXED_CAMERAS = {
    [TEAM_1]: {
      godotObjId: 301,
    },
    [TEAM_2]: {
      godotObjId: 302,
    },
  };

  // ********************************
  // CAPTURE POINTS
  //
  // INSTRUCTIONS:
  // Place CapturePoint in Godot and set the godotObjId below.
  // Set the name (e.g. Alpha) to the name of the capture point.
  // Set the letter (e.g. A) to the letter of the capture point (A, B, C, D, etc.).
  // Set the position to the XYZ position of the capture point in the world (capture in-game using Player Position). 4 decimals is precise enough for XYZ positions.
  // Set the voFlag to the appropriate VoiceOverFlags enum value for the capture point (e.g., mod.VoiceOverFlags.Alpha).
  // Set the captureTime and neutralizationTime to the desired values in seconds.
  // Set the ticketsBleedPerSecond to the desired value for how many tickets are lost per second for the enemy team when this point is captured.
  // Set the enabledAtGameStart to true or false depending on whether this capture point should be enabled at the start of the game.
  // ********************************

  export const CAPTURE_POINTS: CapturePointRuntimeConfig[] = [
    {
      godotObjId: 101,
      name: "Alpha",
      letter: "A",
      voFlag: mod.VoiceOverFlags.Alpha,
      approxPosition: V3.Create(-124.9661, 756.843, 1009.9119),
      captureTime: 20,
      neutralizationTime: 12,
      capturePointMaxCaptureMultiplier: 3,
      ticketsBleedPerSecond: 2,
      enabledAtGameStart: true,
    },
    {
      godotObjId: 102,
      name: "Bravo",
      letter: "B",
      voFlag: mod.VoiceOverFlags.Bravo,
      approxPosition: V3.Create(-131.4582, 739.5833, 877.035),
      captureTime: 20,
      neutralizationTime: 12,
      capturePointMaxCaptureMultiplier: 3,
      ticketsBleedPerSecond: 2,
      enabledAtGameStart: true,
    },
    {
      godotObjId: 103,
      name: "Charlie",
      letter: "C",
      voFlag: mod.VoiceOverFlags.Charlie,
      approxPosition: V3.Create(-131.9953, 729.1379, 684.7285),
      captureTime: 20,
      neutralizationTime: 12,
      capturePointMaxCaptureMultiplier: 3,
      ticketsBleedPerSecond: 2,
      enabledAtGameStart: true,
    },
    {
      godotObjId: 104,
      name: "Delta",
      letter: "D",
      voFlag: mod.VoiceOverFlags.Delta,
      approxPosition: V3.Create(-115.0479, 705.2788, 562.3452),
      captureTime: 20,
      neutralizationTime: 12,
      capturePointMaxCaptureMultiplier: 3,
      ticketsBleedPerSecond: 2,
      enabledAtGameStart: true,
    },
  ];

  // ********************************
  // END GAME CAMERA
  //
  // INSTRUCTIONS:
  // Place FixedCamera in Godot (location and orientation do not matter) and set the godotObjId below.
  // Set the lookAtCapturePointLetter to the letter of the capture point you want the camera to look at.
  // Set the cameraOffset to the offset from the capture point that you want the camera to be at.
  // ********************************

  export const ENDGAME_FIXED_CAMERA = {
    godotObjId: 303,
    lookAtCapturePointLetter: "C",
    cameraOffset: V3.Create(0, 400, -350),
  };
}
