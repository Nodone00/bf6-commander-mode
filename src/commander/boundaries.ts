import { V3 } from "../utils/vector-math";
import { MapConfig } from "../config/map-config";
import { Logger } from "../utils/debugger";

export type XZPoint = {
  x: number;
  z: number;
};

type XZBoundary = {
  points: readonly XZPoint[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
};

export class CommanderBoundaries {
  private static readonly epsilon = 0.001;

  private static commanderTargetBoundary: XZBoundary | null = null;
  private static commanderTargetBoundaryIsValid = false;
  private static commanderTargetBoundaryInitialized = false;

  public static Init(): void {
    CommanderBoundaries.commanderTargetBoundary = null;
    CommanderBoundaries.commanderTargetBoundaryIsValid = false;
    CommanderBoundaries.commanderTargetBoundaryInitialized = true;

    const points = MapConfig.COMBAT_AREA_POINTS;

    if (!CommanderBoundaries.ValidateBoundaryPolygon(points)) {
      void Logger.NewError(
        "CommanderBoundaries.Init",
        "Commander combat boundary based on MapConfig.COMBAT_AREA_POINTS is not a valid polygon. Commander targeting will be blocked. Ensure COMBAT_AREA_POINTS has at least 3 unique points, no consecutive duplicates, and no self-intersections.",
        21,
      );

      return;
    }

    CommanderBoundaries.commanderTargetBoundary =
      CommanderBoundaries.CreateXZBoundary(points);

    CommanderBoundaries.commanderTargetBoundaryIsValid = true;
  }

  public static IsCommanderTargetInsideBoundary(point: V3): boolean {
    const boundary = CommanderBoundaries.GetCommanderTargetBoundary();
    if (boundary === null) return false;
    if (!CommanderBoundaries.commanderTargetBoundaryIsValid) return false;

    return CommanderBoundaries.IsV3InsideXZBoundary(point, boundary);
  }

  public static IsCommanderTargetBoundaryValid(): boolean {
    if (!CommanderBoundaries.commanderTargetBoundaryInitialized) {
      CommanderBoundaries.Init();
    }

    return CommanderBoundaries.commanderTargetBoundaryIsValid;
  }

  private static GetCommanderTargetBoundary(): XZBoundary | null {
    if (!CommanderBoundaries.commanderTargetBoundaryInitialized) {
      CommanderBoundaries.Init();
    }

    return CommanderBoundaries.commanderTargetBoundary;
  }

  private static CreateXZBoundary(points: readonly XZPoint[]): XZBoundary {
    let minX = points[0].x;
    let maxX = points[0].x;
    let minZ = points[0].z;
    let maxZ = points[0].z;

    for (let i = 1; i < points.length; i++) {
      const point = points[i];

      if (point.x < minX) minX = point.x;
      if (point.x > maxX) maxX = point.x;
      if (point.z < minZ) minZ = point.z;
      if (point.z > maxZ) maxZ = point.z;
    }

    return {
      points,
      minX,
      maxX,
      minZ,
      maxZ,
    };
  }

  private static ValidateBoundaryPolygon(points: readonly XZPoint[]): boolean {
    if (points.length < 3) {
      return false;
    }

    if (
      Math.abs(CommanderBoundaries.GetSignedPolygonArea(points)) <=
      CommanderBoundaries.epsilon
    ) {
      return false;
    }

    for (let i = 0; i < points.length; i++) {
      const nextIndex = CommanderBoundaries.GetNextPointIndex(points, i);

      if (CommanderBoundaries.AreSameXZPoint(points[i], points[nextIndex])) {
        return false;
      }
    }

    for (let a = 0; a < points.length; a++) {
      const aNext = CommanderBoundaries.GetNextPointIndex(points, a);

      for (let b = a + 1; b < points.length; b++) {
        const bNext = CommanderBoundaries.GetNextPointIndex(points, b);

        if (CommanderBoundaries.AreAdjacentSegments(points.length, a, b)) {
          continue;
        }

        if (
          CommanderBoundaries.DoXZSegmentsIntersect(
            points[a],
            points[aNext],
            points[b],
            points[bNext],
          )
        ) {
          return false;
        }
      }
    }

    return true;
  }

  private static GetSignedPolygonArea(points: readonly XZPoint[]): number {
    let area = 0;

    for (let i = 0; i < points.length; i++) {
      const next = points[CommanderBoundaries.GetNextPointIndex(points, i)];

      area += points[i].x * next.z - next.x * points[i].z;
    }

    return area / 2;
  }

  private static GetNextPointIndex(
    points: readonly XZPoint[],
    index: number,
  ): number {
    return index === points.length - 1 ? 0 : index + 1;
  }

  private static AreSameXZPoint(a: XZPoint, b: XZPoint): boolean {
    return (
      Math.abs(a.x - b.x) <= CommanderBoundaries.epsilon &&
      Math.abs(a.z - b.z) <= CommanderBoundaries.epsilon
    );
  }

  private static AreAdjacentSegments(
    pointCount: number,
    a: number,
    b: number,
  ): boolean {
    if (a === b) return true;
    if (Math.abs(a - b) === 1) return true;

    return a === 0 && b === pointCount - 1;
  }

  private static DoXZSegmentsIntersect(
    a: XZPoint,
    b: XZPoint,
    c: XZPoint,
    d: XZPoint,
  ): boolean {
    const o1 = CommanderBoundaries.GetXZOrientation(a, b, c);
    const o2 = CommanderBoundaries.GetXZOrientation(a, b, d);
    const o3 = CommanderBoundaries.GetXZOrientation(c, d, a);
    const o4 = CommanderBoundaries.GetXZOrientation(c, d, b);

    if (o1 !== o2 && o3 !== o4) {
      return true;
    }

    if (o1 === 0 && CommanderBoundaries.IsXZPointOnSegment(c, a, b)) {
      return true;
    }

    if (o2 === 0 && CommanderBoundaries.IsXZPointOnSegment(d, a, b)) {
      return true;
    }

    if (o3 === 0 && CommanderBoundaries.IsXZPointOnSegment(a, c, d)) {
      return true;
    }

    if (o4 === 0 && CommanderBoundaries.IsXZPointOnSegment(b, c, d)) {
      return true;
    }

    return false;
  }

  private static GetXZOrientation(a: XZPoint, b: XZPoint, c: XZPoint): number {
    const value = (b.z - a.z) * (c.x - b.x) - (b.x - a.x) * (c.z - b.z);

    if (Math.abs(value) <= CommanderBoundaries.epsilon) {
      return 0;
    }

    return value > 0 ? 1 : 2;
  }

  private static IsXZPointOnSegment(
    point: XZPoint,
    a: XZPoint,
    b: XZPoint,
  ): boolean {
    return (
      point.x <= Math.max(a.x, b.x) + CommanderBoundaries.epsilon &&
      point.x >= Math.min(a.x, b.x) - CommanderBoundaries.epsilon &&
      point.z <= Math.max(a.z, b.z) + CommanderBoundaries.epsilon &&
      point.z >= Math.min(a.z, b.z) - CommanderBoundaries.epsilon
    );
  }

  private static IsV3InsideXZBoundary(
    point: V3,
    boundary: XZBoundary,
  ): boolean {
    if (boundary.points.length < 3) return false;

    if (
      point.x < boundary.minX ||
      point.x > boundary.maxX ||
      point.z < boundary.minZ ||
      point.z > boundary.maxZ
    ) {
      return false;
    }

    let inside = false;
    const points = boundary.points;

    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[i];
      const b = points[j];

      if (CommanderBoundaries.IsPointOnXZSegment(point, a, b)) {
        return true;
      }

      const crossesZ = a.z > point.z !== b.z > point.z;

      if (!crossesZ) {
        continue;
      }

      const intersectX = ((b.x - a.x) * (point.z - a.z)) / (b.z - a.z) + a.x;

      if (point.x < intersectX) {
        inside = !inside;
      }
    }

    return inside;
  }

  private static IsPointOnXZSegment(
    point: V3,
    a: XZPoint,
    b: XZPoint,
  ): boolean {
    const abX = b.x - a.x;
    const abZ = b.z - a.z;
    const apX = point.x - a.x;
    const apZ = point.z - a.z;

    const cross = apZ * abX - apX * abZ;
    if (Math.abs(cross) > CommanderBoundaries.epsilon) return false;

    const dot = apX * abX + apZ * abZ;
    if (dot < -CommanderBoundaries.epsilon) return false;

    const lengthSq = abX * abX + abZ * abZ;
    if (dot > lengthSq + CommanderBoundaries.epsilon) return false;

    return true;
  }
}
