import { Logger } from "../utils/debugger";

export namespace DebugConfig {
  export const VERSION = "1.1.0"; // Required format: MAJOR.MINOR.PATCH

  export const DEFAULTS = {
    debugMode: Logger.DebugLevel.Error,
    portalPerformanceEnabled: false, // For release: false
    portalCameraToolkitEnabled: false, // For release: false
    playerDeployInteractPointEnabled: false, // For release: false
    posLoopEnabled: false, // For release: false
    commanderSpawnMode: "camera" as "camera" | "ground", // For release: "camera"
    generalHudEnabled: true, // For release: true
    teleport: {
      enabled: true,
      coords: [
        mod.CreateVector(192.4122, 706.2247, 485.3783), //T1 Outpost
        mod.CreateVector(-446.8736, 706.251, 483.1371), //T2 Outpost
      ],
    },
  };

  // Note: Teleport is activated by PortalGadget laser toggle button when commanderSpawnMode is set to "ground".
  export const STATE = {
    teleportIndex: 0,
  };

  export function SetCommanderSpawnMode(mode: "camera" | "ground"): void {
    DebugConfig.DEFAULTS.commanderSpawnMode = mode;
  }
}
