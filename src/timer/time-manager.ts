import { ScoreManager } from "../score/score-manager";
import { ScoreUI } from "../ui/ui-score";
import { GameCountdownTimer } from "./countdown-timer";

export class GameTimerManager {
  private static timer: GameCountdownTimer | null = null;

  public static Init(): void {
    GameTimerManager.Stop();

    GameTimerManager.timer = new GameCountdownTimer({
      updateRateSeconds: 0.5,
      onSecond: (secondsLeft: number) => {
        ScoreUI.UpdateAllTimeLeft(secondsLeft);
      },
      onComplete: () => {
        ScoreManager.StopLoop();
      },
    });

    GameTimerManager.timer.start();
  }

  public static Stop(): void {
    GameTimerManager.timer?.stop();
    GameTimerManager.timer = null;
  }

  public static ForceRefresh(): void {
    GameTimerManager.timer?.forceRefresh();
  }

  public static GetSecondsLeft(): number {
    return (
      GameTimerManager.timer?.secondsLeft ?? GameCountdownTimer.GetSecondsLeft()
    );
  }
}
