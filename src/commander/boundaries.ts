import { V3 } from "../utils/vector-math";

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

// Goldmud Railway Combat Area Map Boundaries
export const commanderTargetBoundaryXZ: readonly XZPoint[] = [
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

const commanderTargetBoundary = CreateXZBoundary(commanderTargetBoundaryXZ);

function CreateXZBoundary(points: readonly XZPoint[]): XZBoundary {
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

export function IsCommanderTargetInsideBoundary(point: V3): boolean {
  return IsV3InsideXZBoundary(point, commanderTargetBoundary);
}

function IsV3InsideXZBoundary(point: V3, boundary: XZBoundary): boolean {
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

    if (IsPointOnXZSegment(point, a, b)) {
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

function IsPointOnXZSegment(point: V3, a: XZPoint, b: XZPoint): boolean {
  const epsilon = 0.001;

  const abX = b.x - a.x;
  const abZ = b.z - a.z;
  const apX = point.x - a.x;
  const apZ = point.z - a.z;

  const cross = apZ * abX - apX * abZ;
  if (Math.abs(cross) > epsilon) return false;

  const dot = apX * abX + apZ * abZ;
  if (dot < -epsilon) return false;

  const lengthSq = abX * abX + abZ * abZ;
  if (dot > lengthSq + epsilon) return false;

  return true;
}
