import { GolmudRailwayMapConfig } from "./map-config-golmud";
import { IsolatedMapConfig } from "./map-config-tsurureef";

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

function GetCurrentMapConfig() {
  if (mod.IsCurrentMap(mod.Maps.GolmudRailway)) {
    return GolmudRailwayMapConfig;
  }

  if (mod.IsCurrentMap(mod.Maps.Isolated)) {
    return IsolatedMapConfig;
  }

  throw new Error("Unsupported map.");
}

const CURRENT_MAP_CONFIG = GetCurrentMapConfig();

export namespace MapConfig {
  export const TEAM_HEADQUARTERS = CURRENT_MAP_CONFIG.TEAM_HEADQUARTERS;

  export const VEHICLE_SPAWNERS = CURRENT_MAP_CONFIG.VEHICLE_SPAWNERS;

  export const COMBAT_AREA_POINTS = CURRENT_MAP_CONFIG.COMBAT_AREA_POINTS;

  export const TEAM_COMMANDER_OUTPOSTS =
    CURRENT_MAP_CONFIG.TEAM_COMMANDER_OUTPOSTS;

  export const TEAM_FIXED_CAMERAS = CURRENT_MAP_CONFIG.TEAM_FIXED_CAMERAS;

  export const CAPTURE_POINTS = CURRENT_MAP_CONFIG.CAPTURE_POINTS;

  export const ENDGAME_FIXED_CAMERA = CURRENT_MAP_CONFIG.ENDGAME_FIXED_CAMERA;
}
