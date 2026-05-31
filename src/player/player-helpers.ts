import { V3, Vector } from "../utils/vector-math";
import { Player } from "../player/player";

export namespace PlayerStates {
  export const IsAI = "IsAI";
  export const IsAlive = "IsAlive";
  export const IsDead = "IsDead";
  export const IsManDown = "IsManDown";
  export const IsInWater = "IsInWater";
  export const IsJumping = "IsJumping";
  export const IsCrouching = "IsCrouching";
  export const IsSprinting = "IsSprinting";
  export const IsProne = "IsProne";
  export const IsFiring = "IsFiring";
  export const IsAiming = "IsAiming";
  export const IsInteracting = "IsInteracting";
  export const Position = "Position";
  export const EyePosition = "EyePosition";
  export const FacingDirection = "FacingDirection";
  export const LinearVelocity = "LinearVelocity";

  export interface PlayerStateSnapshotRequest {
    IsAI?: typeof IsAI;
    IsAlive?: typeof IsAlive;
    IsDead?: typeof IsDead;
    IsManDown?: typeof IsManDown;
    IsInWater?: typeof IsInWater;
    IsJumping?: typeof IsJumping;
    IsCrouching?: typeof IsCrouching;
    IsSprinting?: typeof IsSprinting;
    IsProne?: typeof IsProne;
    IsFiring?: typeof IsFiring;
    IsAiming?: typeof IsAiming;
    IsInteracting?: typeof IsInteracting;

    Position?: typeof Position;
    EyePosition?: typeof EyePosition;
    FacingDirection?: typeof FacingDirection;
    LinearVelocity?: typeof LinearVelocity;
  }

  export interface PlayerStateSnapshot {
    player: mod.Player;
    playerId: number;

    isAI?: boolean;
    isAlive?: boolean;
    isDead?: boolean;
    isManDown?: boolean;
    isInWater?: boolean;
    isJumping?: boolean;
    isCrouching?: boolean;
    isSprinting?: boolean;
    isProne?: boolean;
    isFiring?: boolean;
    isAiming?: boolean;
    isInteracting?: boolean;
    isDeployed?: boolean;

    V3Position?: V3;
    V3EyePosition?: V3;
    V3FacingDirection?: V3;
    V3LinearVelocity?: V3;

    VectorPosition?: mod.Vector;
    VectorEyePosition?: mod.Vector;
    VectorFacingDirection?: mod.Vector;
    VectorLinearVelocity?: mod.Vector;
  }

  // General Snapshot Getter

  /**
   * @param request specify which states to include in the snapshot. Includes: IsAI, IsAlive, IsDead, IsManDown, IsInWater, IsJumping, IsCrouching, IsSprinting, IsProne, IsFiring, IsAiming, IsInteracting, Position, EyePosition, FacingDirection, LinearVelocity
   * @param checkIfDeployed if true, will check if the player is deployed.
   */
  export function GetStateSnapshot(
    player: mod.Player,
    request: PlayerStateSnapshotRequest,
    checkIfDeployed: boolean = true,
  ): PlayerStateSnapshot | null {
    const playerId = Player.GetId(player);
    if (playerId === null) return null;

    const snapshot: PlayerStateSnapshot = {
      player,
      playerId,
    };

    if (request.IsAI !== undefined) {
      snapshot.isAI = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsAISoldier,
      );
    }

    if (request.IsAlive !== undefined || checkIfDeployed) {
      snapshot.isAlive = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsAlive,
      );
    }

    if (request.IsDead !== undefined) {
      snapshot.isDead = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsDead,
      );
    }

    if (request.IsManDown !== undefined || checkIfDeployed) {
      snapshot.isManDown = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsManDown,
      );
    }

    if (checkIfDeployed) {
      snapshot.isDeployed =
        snapshot.isAlive === true && snapshot.isManDown !== true;

      if (!snapshot.isDeployed) {
        return snapshot;
      }
    }

    if (request.IsInWater !== undefined) {
      snapshot.isInWater = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsInWater,
      );
    }

    if (request.IsJumping !== undefined) {
      snapshot.isJumping = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsJumping,
      );
    }

    if (request.IsCrouching !== undefined) {
      snapshot.isCrouching = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsCrouching,
      );
    }

    if (request.IsSprinting !== undefined) {
      snapshot.isSprinting = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsSprinting,
      );
    }

    if (request.IsProne !== undefined) {
      snapshot.isProne = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsProne,
      );
    }

    if (request.IsFiring !== undefined) {
      snapshot.isFiring = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsFiring,
      );
    }

    if (request.IsAiming !== undefined) {
      snapshot.isAiming = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsZooming,
      );
    }

    if (request.IsInteracting !== undefined) {
      snapshot.isInteracting = mod.GetSoldierState(
        player,
        mod.SoldierStateBool.IsInteracting,
      );
    }

    if (request.Position !== undefined) {
      const value = mod.GetSoldierState(
        player,
        mod.SoldierStateVector.GetPosition,
      );

      snapshot.VectorPosition = value;
      snapshot.V3Position = Vector.ToV3(value);
    }

    if (request.EyePosition !== undefined) {
      const value = mod.GetSoldierState(
        player,
        mod.SoldierStateVector.EyePosition,
      );

      snapshot.VectorEyePosition = value;
      snapshot.V3EyePosition = Vector.ToV3(value);
    }

    if (request.FacingDirection !== undefined) {
      const value = mod.GetSoldierState(
        player,
        mod.SoldierStateVector.GetFacingDirection,
      );

      snapshot.VectorFacingDirection = value;
      snapshot.V3FacingDirection = Vector.ToV3(value);
    }

    if (request.LinearVelocity !== undefined) {
      const value = mod.GetSoldierState(
        player,
        mod.SoldierStateVector.GetLinearVelocity,
      );

      snapshot.VectorLinearVelocity = value;
      snapshot.V3LinearVelocity = Vector.ToV3(value);
    }

    return snapshot;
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

  export function IsAIPlayer(player: mod.Player): boolean {
    return GetStateBool(player, mod.SoldierStateBool.IsAISoldier);
  }

  export function IsAlivePlayer(player: mod.Player): boolean {
    return GetStateBool(player, mod.SoldierStateBool.IsAlive);
  }

  export function IsDeadPlayer(player: mod.Player): boolean {
    return GetStateBool(player, mod.SoldierStateBool.IsDead);
  }

  export function IsManDownPlayer(player: mod.Player): boolean {
    return GetStateBool(player, mod.SoldierStateBool.IsManDown);
  }

  export function IsInWaterPlayer(player: mod.Player): boolean {
    return (
      IsDeployed(player) && GetStateBool(player, mod.SoldierStateBool.IsInWater)
    );
  }

  export function IsInVehicle(player: mod.Player): boolean {
    return IsDeployed(player) && mod.GetPlayerVehicleSeat(player) !== -1;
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

  export function IsJumpingPlayer(player: mod.Player): boolean {
    return (
      IsDeployed(player) && GetStateBool(player, mod.SoldierStateBool.IsJumping)
    );
  }

  export function IsCrouchingPlayer(player: mod.Player): boolean {
    return (
      IsDeployed(player) &&
      GetStateBool(player, mod.SoldierStateBool.IsCrouching)
    );
  }

  export function IsSprintingPlayer(player: mod.Player): boolean {
    return (
      IsDeployed(player) &&
      GetStateBool(player, mod.SoldierStateBool.IsSprinting)
    );
  }

  export function IsPronePlayer(player: mod.Player): boolean {
    return (
      IsDeployed(player) && GetStateBool(player, mod.SoldierStateBool.IsProne)
    );
  }

  export function IsFiringPlayer(player: mod.Player): boolean {
    return (
      IsDeployed(player) && GetStateBool(player, mod.SoldierStateBool.IsFiring)
    );
  }

  export function IsAimingPlayer(player: mod.Player): boolean {
    return (
      IsDeployed(player) && GetStateBool(player, mod.SoldierStateBool.IsZooming)
    );
  }

  export function IsInteractingPlayer(player: mod.Player): boolean {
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
    if (!PlayerStates.IsDeployed(player)) return;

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
    if (!PlayerStates.IsDeployed(player)) return;

    PlayerStates.RemoveAllEquipment(player);

    mod.AddEquipment(
      player,
      mod.Gadgets.Misc_PortalGadget,
      mod.InventorySlots.GadgetOne,
    );

    mod.AddEquipment(
      player,
      mod.Weapons.Sidearm_ES_57,
      mod.InventorySlots.SecondaryWeapon,
    );

    await mod.Wait(0.1);

    mod.ForceSwitchInventory(player, mod.InventorySlots.GadgetOne);
  }

  export function RemovePortalGadget(player: mod.Player): void {
    if (!PlayerStates.IsDeployed(player)) return;
    mod.RemoveEquipment(player, mod.Gadgets.Misc_PortalGadget);
  }
}
