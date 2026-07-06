import { V3, Vector } from "../utils/vector-math";
import { Player } from "../player/player";
import { DebugConfig } from "../config/debug-config";

export namespace PlayerStateChecks {
  export type PlayerStateChecksnapshotRequest = {
    isAI?: true;
    isAlive?: true;
    isDead?: true;
    isManDown?: true;
    isDeployed?: true;

    isInWater?: true;
    isJumping?: true;
    isCrouching?: true;
    isSprinting?: true;
    isProne?: true;
    isFiring?: true;
    isAiming?: true;
    isInteracting?: true;

    position?: true;
    eyePosition?: true;
    facingDirection?: true;
    linearVelocity?: true;
  };

  export type PlayerStateChecksnapshotOptions = {
    requireDeployed?: boolean;
  };

  type PlayerStateCheckSnapshotBase = {
    player: mod.Player;
    playerId: number;
  };

  type RequestedSnapshot<T extends PlayerStateChecksnapshotRequest> =
    PlayerStateCheckSnapshotBase &
      (T["isAI"] extends true ? { isAI: boolean } : unknown) &
      (T["isAlive"] extends true ? { isAlive: boolean } : unknown) &
      (T["isDead"] extends true ? { isDead: boolean } : unknown) &
      (T["isManDown"] extends true ? { isManDown: boolean } : unknown) &
      (T["isDeployed"] extends true ? { isDeployed: boolean } : unknown) &
      (T["isInWater"] extends true ? { isInWater: boolean } : unknown) &
      (T["isJumping"] extends true ? { isJumping: boolean } : unknown) &
      (T["isCrouching"] extends true ? { isCrouching: boolean } : unknown) &
      (T["isSprinting"] extends true ? { isSprinting: boolean } : unknown) &
      (T["isProne"] extends true ? { isProne: boolean } : unknown) &
      (T["isFiring"] extends true ? { isFiring: boolean } : unknown) &
      (T["isAiming"] extends true ? { isAiming: boolean } : unknown) &
      (T["isInteracting"] extends true ? { isInteracting: boolean } : unknown) &
      (T["position"] extends true
        ? {
            V3Position: V3;
            VectorPosition: mod.Vector;
          }
        : unknown) &
      (T["eyePosition"] extends true
        ? {
            V3EyePosition: V3;
            VectorEyePosition: mod.Vector;
          }
        : unknown) &
      (T["facingDirection"] extends true
        ? {
            V3FacingDirection: V3;
            VectorFacingDirection: mod.Vector;
          }
        : unknown) &
      (T["linearVelocity"] extends true
        ? {
            V3LinearVelocity: V3;
            VectorLinearVelocity: mod.Vector;
          }
        : unknown);

  // General Snapshot Getter

  /**
   * @player the player to get the snapshot of
   * @param request specifies which states to include in the snapshot. Includes: isAI, isAlive, isDead, isManDown, isDeployed, isInWater, isJumping, isCrouching, isSprinting, isProne, isFiring, isAiming, isInteracting, position, eyePosition, facingDirection, linearVelocity
   * @param options specify additional options for the snapshot. Options include: requireDeployed (if true, will return null if the player is not deployed)
   */
  export function GetStateSnapshot<T extends PlayerStateChecksnapshotRequest>(
    player: mod.Player,
    request: T,
    options: PlayerStateChecksnapshotOptions = {},
  ): RequestedSnapshot<T> | null {
    const playerId = Player.GetId(player);
    if (playerId === null) return null;

    const snapshot: PlayerStateCheckSnapshotBase & Record<string, unknown> = {
      player,
      playerId,
    };

    const needsDeployedCheck =
      request.isDeployed === true || options.requireDeployed === true;

    let isAlive: boolean | null = null;
    let isManDown: boolean | null = null;

    if (request.isAI === true) {
      snapshot.isAI = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsAISoldier,
      );
    }

    const needsAliveCheck =
      request.isAlive === true ||
      request.isManDown === true ||
      needsDeployedCheck;

    if (needsAliveCheck) {
      isAlive = mod.GetSoldierState(player, mod.SoldierStateBool.IsAlive);

      if (request.isAlive === true) {
        snapshot.isAlive = isAlive;
      }
    }

    if (
      isAlive === true &&
      (request.isManDown === true || needsDeployedCheck)
    ) {
      isManDown = mod.GetSoldierState(player, mod.SoldierStateBool.IsManDown);

      if (request.isManDown === true) {
        snapshot.isManDown = isManDown;
      }
    } else if (request.isManDown === true || needsDeployedCheck) {
      isManDown = false;

      if (request.isManDown === true) {
        snapshot.isManDown = false;
      }
    }

    if (needsDeployedCheck) {
      const isDeployed = isAlive === true && isManDown !== true;

      if (request.isDeployed === true) {
        snapshot.isDeployed = isDeployed;
      }

      if (options.requireDeployed === true && !isDeployed) {
        return null;
      }
    }

    if (request.isDead === true) {
      snapshot.isDead = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsDead,
      );
    }

    if (request.isInWater === true) {
      snapshot.isInWater = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsInWater,
      );
    }

    if (request.isJumping === true) {
      snapshot.isJumping = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsJumping,
      );
    }

    if (request.isCrouching === true) {
      snapshot.isCrouching = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsCrouching,
      );
    }

    if (request.isSprinting === true) {
      snapshot.isSprinting = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsSprinting,
      );
    }

    if (request.isProne === true) {
      snapshot.isProne = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsProne,
      );
    }

    if (request.isFiring === true) {
      snapshot.isFiring = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsFiring,
      );
    }

    if (request.isAiming === true) {
      snapshot.isAiming = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsZooming,
      );
    }

    if (request.isInteracting === true) {
      snapshot.isInteracting = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsInteracting,
      );
    }

    if (request.position === true) {
      const value = mod.GetSoldierState(
        player,
        mod.SoldierStateVector.GetPosition,
      );

      snapshot.VectorPosition = value;
      snapshot.V3Position = Vector.ToV3(value);
    }

    if (request.eyePosition === true) {
      const value = mod.GetSoldierState(
        player,
        mod.SoldierStateVector.EyePosition,
      );

      snapshot.VectorEyePosition = value;
      snapshot.V3EyePosition = Vector.ToV3(value);
    }

    if (request.facingDirection === true) {
      const value = mod.GetSoldierState(
        player,
        mod.SoldierStateVector.GetFacingDirection,
      );

      snapshot.VectorFacingDirection = value;
      snapshot.V3FacingDirection = Vector.ToV3(value);
    }

    if (request.linearVelocity === true) {
      const value = mod.GetSoldierState(
        player,
        mod.SoldierStateVector.GetLinearVelocity,
      );

      snapshot.VectorLinearVelocity = value;
      snapshot.V3LinearVelocity = Vector.ToV3(value);
    }

    return snapshot as RequestedSnapshot<T>;
  }

  // Individual Getters

  function GetStateBool(
    player: mod.Player,
    state: mod.SoldierStateBool,
  ): boolean {
    if (!mod.IsPlayerValid(player)) return false;
    return mod.GetSoldierState(player, state);
  }

  function GetStateVector(
    player: mod.Player,
    state: mod.SoldierStateVector,
  ): V3 {
    if (!mod.IsPlayerValid(player)) return V3.Zero();
    return Vector.ToV3(mod.GetSoldierState(player, state));
  }

  export function IsDeployed(player: mod.Player): boolean {
    return (
      mod.IsPlayerValid(player) &&
      mod.GetSoldierState(player, mod.SoldierStateBool.IsAlive) &&
      !mod.GetSoldierState(player, mod.SoldierStateBool.IsManDown)
    );
  }

  export function IsPlayerAI(player: mod.Player): boolean {
    return GetStateBool(player, mod.SoldierStateBool.IsAISoldier);
  }

  export function IsPlayerAlive(player: mod.Player): boolean {
    return GetStateBool(player, mod.SoldierStateBool.IsAlive);
  }

  export function IsPlayerDead(player: mod.Player): boolean {
    return GetStateBool(player, mod.SoldierStateBool.IsDead);
  }

  export function IsPlayerManDown(player: mod.Player): boolean {
    return GetStateBool(player, mod.SoldierStateBool.IsManDown);
  }

  export function IsPlayerInWater(player: mod.Player): boolean {
    return (
      IsDeployed(player) && GetStateBool(player, mod.SoldierStateBool.IsInWater)
    );
  }

  export function IsPlayerInVehicle(player: mod.Player): boolean {
    return IsDeployed(player) && mod.GetVehicleFromPlayer(player) != null;
  }

  export function GetPosition(player: mod.Player): V3 {
    return IsDeployed(player)
      ? GetStateVector(player, mod.SoldierStateVector.GetPosition)
      : V3.Zero();
  }

  export function GetEyePosition(player: mod.Player): V3 {
    return IsDeployed(player)
      ? GetStateVector(player, mod.SoldierStateVector.EyePosition)
      : V3.Zero();
  }

  export function GetFacingDirection(player: mod.Player): V3 {
    return IsDeployed(player)
      ? GetStateVector(player, mod.SoldierStateVector.GetFacingDirection)
      : V3.Zero();
  }

  export function GetLinearVelocity(player: mod.Player): V3 {
    return IsDeployed(player)
      ? GetStateVector(player, mod.SoldierStateVector.GetLinearVelocity)
      : V3.Zero();
  }

  export function IsPlayerJumping(player: mod.Player): boolean {
    return (
      IsDeployed(player) && GetStateBool(player, mod.SoldierStateBool.IsJumping)
    );
  }

  export function IsPlayerCrouching(player: mod.Player): boolean {
    return (
      IsDeployed(player) &&
      GetStateBool(player, mod.SoldierStateBool.IsCrouching)
    );
  }

  export function IsPlayerSprinting(player: mod.Player): boolean {
    return (
      IsDeployed(player) &&
      GetStateBool(player, mod.SoldierStateBool.IsSprinting)
    );
  }

  export function IsPlayerProne(player: mod.Player): boolean {
    return (
      IsDeployed(player) && GetStateBool(player, mod.SoldierStateBool.IsProne)
    );
  }

  export function IsPlayerFiring(player: mod.Player): boolean {
    return (
      IsDeployed(player) && GetStateBool(player, mod.SoldierStateBool.IsFiring)
    );
  }

  export function IsPlayerAiming(player: mod.Player): boolean {
    return (
      IsDeployed(player) && GetStateBool(player, mod.SoldierStateBool.IsZooming)
    );
  }

  export function IsPlayerInteracting(player: mod.Player): boolean {
    return (
      IsDeployed(player) &&
      GetStateBool(player, mod.SoldierStateBool.IsInteracting)
    );
  }

  // Other Helpers

  /**
   * @param factor between 0 and 200, where 0 means no damage taken and 100 means normal damage taken
   */
  export function SetIncomingDamageFactor(
    player: mod.Player,
    factor: number,
  ): void {
    if (!mod.IsPlayerValid(player)) return;
    mod.SetPlayerIncomingDamageFactor(player, factor);
  }

  export function RemoveAllEquipment(player: mod.Player): void {
    if (!PlayerStateChecks.IsDeployed(player)) return;

    mod.RemoveEquipment(player, mod.InventorySlots.PrimaryWeapon);
    mod.RemoveEquipment(player, mod.InventorySlots.SecondaryWeapon);
    mod.RemoveEquipment(player, mod.InventorySlots.Throwable);
    mod.RemoveEquipment(player, mod.InventorySlots.GadgetOne);
    mod.RemoveEquipment(player, mod.InventorySlots.GadgetTwo);
    mod.RemoveEquipment(player, mod.InventorySlots.ClassGadget);
    mod.RemoveEquipment(player, mod.InventorySlots.Callins);
    mod.RemoveEquipment(player, mod.InventorySlots.MeleeWeapon);
  }

  export async function GivePortalGadget(player: mod.Player): Promise<void> {
    if (!PlayerStateChecks.IsDeployed(player)) return;

    const playerId = Player.GetId(player);
    if (playerId === null) return;

    if (DebugConfig.DEFAULTS.commanderSpawnMode === "camera") {
      PlayerStateChecks.RemoveAllEquipment(player);
    }

    mod.AddEquipment(
      player,
      mod.Gadgets.Misc_PortalGadget,
      mod.InventorySlots.GadgetOne,
    );

    await mod.Wait(0.1);

    if (
      !mod.IsPlayerValid(player) ||
      Player.GetId(player) !== playerId ||
      !PlayerStateChecks.IsDeployed(player)
    ) {
      return;
    }

    mod.ForceSwitchInventory(player, mod.InventorySlots.GadgetOne);
  }

  export function RemovePortalGadget(player: mod.Player): void {
    if (!PlayerStateChecks.IsDeployed(player)) return;
    mod.RemoveEquipment(player, mod.Gadgets.Misc_PortalGadget);
    mod.RemoveEquipment(player, mod.Gadgets.Mask_NVG);
    mod.EnableScreenEffect(player, mod.ScreenEffects.Night, false);
    mod.EnableScreenEffect(player, mod.ScreenEffects.Stealth, false);
  }
}
