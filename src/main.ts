import { Player } from "./player/player";
import { CapturePointManager } from "./capturepoints/capturepoint-manager";
import { Teams, TeamStateManager } from "./teams/teams";
import { VOManager } from "./sound/vo-manager";

export async function OnGameModeStarted(): Promise<void> {
  await mod.Wait(1);

  TeamStateManager.Init();
  CapturePointManager.Init();
  CapturePointManager.StartLoop();
  VOManager.Init();
}

export async function OnPlayerDeployed(player: mod.Player): Promise<void> {
  Player.GetOrCreate(player);

  await mod.Wait(0.5);

  if (Teams.GetId(mod.GetTeam(player)) === Teams.Team1Id) {
    mod.SetTeam(player, mod.GetTeam(Teams.Team2Id));
  } else {
    mod.SetTeam(player, mod.GetTeam(Teams.Team1Id));
  }
}

export function OnPlayerEnterCapturePoint(
  eventPlayer: mod.Player,
  eventCapturePoint: mod.CapturePoint,
): void {
  console.log(
    "[CP Event Enter]",
    "player:",
    mod.GetObjId(eventPlayer),
    "point:",
    mod.GetObjId(eventCapturePoint),
  );

  Player.Get(eventPlayer)?.OnCapturePointEntered(
    mod.GetObjId(eventCapturePoint),
  );
}

export function OnPlayerExitCapturePoint(
  eventPlayer: mod.Player,
  eventCapturePoint: mod.CapturePoint,
): void {
  console.log(
    "[CP Event Exit]",
    "player:",
    mod.GetObjId(eventPlayer),
    "point:",
    mod.GetObjId(eventCapturePoint),
  );

  Player.Get(eventPlayer)?.OnCapturePointExited();
}

export function OnCapturePointCapturing(
  eventCapturePoint: mod.CapturePoint,
): void {
  CapturePointManager.OnCapturePointCapturing(eventCapturePoint);
}

export function OnCapturePointCaptured(
  eventCapturePoint: mod.CapturePoint,
): void {
  CapturePointManager.OnCapturePointCaptured(eventCapturePoint);
}

export function OnCapturePointLost(eventCapturePoint: mod.CapturePoint): void {
  CapturePointManager.OnCapturePointLost(eventCapturePoint);
}

export function OnPlayerDied(
  eventPlayer: mod.Player,
  eventOtherPlayer: mod.Player,
  eventDeathType: mod.DeathType,
  eventWeaponUnlock: mod.WeaponUnlock,
): void {
  Player.Get(eventPlayer)?.OnDeath();
}

export function OnPlayerLeaveGame(eventNumber: number): void {
  Player.RemoveById(eventNumber);
}
