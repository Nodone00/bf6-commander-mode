/************************
 * Vector Math Utilities
 ************************/

export interface V3 {
  x: number;
  y: number;
  z: number;
}

export enum DistanceType {
  XYZ,
  XZ,
}

export interface DistanceResult {
  whole: number;
  fraction: number;
  full: number;
}

/************************
 * Number Helpers
 ************************/

export const Num = {
  Clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  },

  Lerp(a: number, b: number, t: number): number {
    return a + (b - a) * t;
  },

  DegToRad(deg: number): number {
    return (deg * Math.PI) / 180;
  },

  RadToDeg(rad: number): number {
    return (rad * 180) / Math.PI;
  },

  NormalizeAngleRad(angle: number): number {
    let result = angle;

    while (result > Math.PI) result -= Math.PI * 2;
    while (result < -Math.PI) result += Math.PI * 2;

    return result;
  },

  LerpAngleRad(a: number, b: number, t: number): number {
    const delta = Num.NormalizeAngleRad(b - a);
    return Num.NormalizeAngleRad(a + delta * t);
  },
};

/************************
 * Plain V3 Helpers
 ************************/

export const V3 = {
  Create(x: number, y: number, z: number): V3 {
    return { x, y, z };
  },

  Zero(): V3 {
    return { x: 0, y: 0, z: 0 };
  },

  Add(a: V3, b: V3): V3 {
    return {
      x: a.x + b.x,
      y: a.y + b.y,
      z: a.z + b.z,
    };
  },

  Sub(a: V3, b: V3): V3 {
    return {
      x: a.x - b.x,
      y: a.y - b.y,
      z: a.z - b.z,
    };
  },

  Scale(a: V3, s: number): V3 {
    return {
      x: a.x * s,
      y: a.y * s,
      z: a.z * s,
    };
  },

  Dot(a: V3, b: V3): number {
    return a.x * b.x + a.y * b.y + a.z * b.z;
  },

  Length(a: V3): number {
    return Math.sqrt(V3.Dot(a, a));
  },

  LengthXZ(a: V3): number {
    return Math.sqrt(a.x * a.x + a.z * a.z);
  },

  Normalize(a: V3): V3 {
    const len = V3.Length(a);
    if (len <= 0) return V3.Zero();

    return {
      x: a.x / len,
      y: a.y / len,
      z: a.z / len,
    };
  },

  NormalizeXZ(a: V3): V3 {
    const len = V3.LengthXZ(a);
    if (len <= 0) return V3.Zero();

    return {
      x: a.x / len,
      y: 0,
      z: a.z / len,
    };
  },

  DistanceParts(
    a: V3,
    b: V3,
    distanceType?: DistanceType,
    NumberOfDecimals?: number,
  ): { whole: number; fraction: number; full: number } {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dz = a.z - b.z;

    let dist: number;

    if (distanceType === DistanceType.XYZ) {
      dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    } else {
      dist = Math.sqrt(dx * dx + dz * dz);
    }

    const factor = 10 ** (NumberOfDecimals ?? 2);

    const scaled = Math.round(dist * factor);

    return {
      whole: Math.floor(scaled / factor),
      fraction: scaled % factor,
      full: dist,
    };
  },

  IsWithinDistance(
    a: V3,
    b: V3,
    maxDistance: number,
    distanceType: DistanceType = DistanceType.XZ,
  ): boolean {
    const dx = a.x - b.x;
    const dz = a.z - b.z;
    const maxDistanceSq = maxDistance * maxDistance;

    if (distanceType === DistanceType.XZ) {
      return dx * dx + dz * dz <= maxDistanceSq;
    }

    const dy = a.y - b.y;
    return dx * dx + dy * dy + dz * dz <= maxDistanceSq;
  },

  IsZero(a: V3): boolean {
    return a.x === 0 && a.y === 0 && a.z === 0;
  },

  ToVector(v: V3): mod.Vector {
    return mod.CreateVector(v.x, v.y, v.z);
  },

  YawTowards(from: V3, to: V3): number {
    const dx = to.x - from.x;
    const dz = to.z - from.z;

    return Math.atan2(dx, dz); // radians
  },

  ForwardFromYaw(yaw: number): V3 {
    return V3.Normalize(V3.Create(Math.sin(yaw), 0, Math.cos(yaw)));
  },

  PitchTowards(from: V3, to: V3): number {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dz = to.z - from.z;

    const horizontalDist = Math.max(Math.sqrt(dx * dx + dz * dz), 0.0001);
    return -Math.atan2(dy, horizontalDist); // radians
  },

  GetQuadraticBezierPoint(p0: V3, p1: V3, p2: V3, t: number): V3 {
    const u = 1 - t;
    const tt = t * t;
    const uu = u * u;

    return V3.Create(
      uu * p0.x + 2 * u * t * p1.x + tt * p2.x,
      uu * p0.y + 2 * u * t * p1.y + tt * p2.y,
      uu * p0.z + 2 * u * t * p1.z + tt * p2.z,
    );
  },
};

/************************
 * BF6 mod.Vector Helpers
 ************************/

const ZERO_VEC = mod.CreateVector(0, 0, 0);

export const Vector = {
  Create(x: number, y: number, z: number): mod.Vector {
    return mod.CreateVector(x, y, z);
  },

  Zero(): mod.Vector {
    return ZERO_VEC;
  },

  ToV3(v: mod.Vector): V3 {
    return {
      x: mod.XComponentOf(v),
      y: mod.YComponentOf(v),
      z: mod.ZComponentOf(v),
    };
  },

  FromV3(v: V3): mod.Vector {
    return mod.CreateVector(v.x, v.y, v.z);
  },
};
