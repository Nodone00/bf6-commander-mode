import { ScoreManager } from "../score/score-manager";
import { MusicManager } from "../sound/music-manager";
import { SFX } from "../sound/sfx-spawner";
import { VOEvents } from "../sound/vo-manager";
import { GameStartTimerUI } from "../ui/ui-gamestart-timer";
import { ScoreUI } from "../ui/ui-score";
import { Vector } from "../utils/vector-math";
import { GameCountdownTimer } from "./countdown-timer";

export class PreGameTimerManager {
  private static readonly updateRateSeconds = 0.5;

  private static running = false;
  private static loopVersion = 0;
  private static secondsLeftValue = 0;
  private static lastPublishedSecond = -1;

  private static onCompleteCallback: (() => void) | null = null;

  public static Init(startSeconds: number, onComplete?: () => void): void {
    PreGameTimerManager.Stop();

    PreGameTimerManager.secondsLeftValue = Math.max(0, startSeconds);
    PreGameTimerManager.lastPublishedSecond = -1;
    PreGameTimerManager.onCompleteCallback = onComplete ?? null;
    PreGameTimerManager.running = true;
    PreGameTimerManager.loopVersion++;

    PreGameTimerManager.PublishSecond();

    void PreGameTimerManager.RunLoop(PreGameTimerManager.loopVersion);
  }

  public static Stop(): void {
    if (!PreGameTimerManager.running) return;

    PreGameTimerManager.running = false;
    PreGameTimerManager.loopVersion++;
    PreGameTimerManager.secondsLeftValue = 0;
    PreGameTimerManager.lastPublishedSecond = -1;

    GameStartTimerUI.Hide();
  }

  public static ForceRefresh(): void {
    PreGameTimerManager.lastPublishedSecond = -1;
    PreGameTimerManager.PublishSecond();
  }

  public static GetSecondsLeft(): number {
    return PreGameTimerManager.secondsLeftValue;
  }

  private static async RunLoop(version: number): Promise<void> {
    while (
      PreGameTimerManager.running &&
      version === PreGameTimerManager.loopVersion
    ) {
      await mod.Wait(PreGameTimerManager.updateRateSeconds);

      if (
        !PreGameTimerManager.running ||
        version !== PreGameTimerManager.loopVersion
      ) {
        return;
      }

      PreGameTimerManager.secondsLeftValue = Math.max(
        0,
        PreGameTimerManager.secondsLeftValue -
          PreGameTimerManager.updateRateSeconds,
      );

      PreGameTimerManager.PublishSecond();

      if (PreGameTimerManager.secondsLeftValue <= 0) {
        PreGameTimerManager.Complete();
        return;
      }
    }
  }

  private static PublishSecond(): void {
    const wholeSecond = Math.ceil(PreGameTimerManager.secondsLeftValue);

    if (wholeSecond === PreGameTimerManager.lastPublishedSecond) return;

    if (wholeSecond <= 5 && wholeSecond > 0) {
      SFX.SpawnAndPlay(
        mod.RuntimeSpawn_Common
          .SFX_UI_Gamemode_Shared_Intro_Countdown_OneShot2D,
        Vector.Zero(),
        {
          volume: 0.4,
        },
      );
    } else if (wholeSecond === 0) {
      SFX.SpawnAndPlay(
        mod.RuntimeSpawn_Common
          .SFX_UI_Gamemode_Shared_Intro_FinalImpact_OneShot2D,
        Vector.Zero(),
        {
          volume: 0.6,
        },
      );

      void (async () => {
        await mod.Wait(1);
        VOEvents.OnGameStart();
      })();
    }

    PreGameTimerManager.lastPublishedSecond = wholeSecond;
    GameStartTimerUI.Update(wholeSecond);
  }

  private static async Complete(): Promise<void> {
    if (!PreGameTimerManager.running) return;

    const onComplete = PreGameTimerManager.onCompleteCallback;

    PreGameTimerManager.running = false;
    PreGameTimerManager.loopVersion++;
    PreGameTimerManager.secondsLeftValue = 0;
    PreGameTimerManager.lastPublishedSecond = -1;
    PreGameTimerManager.onCompleteCallback = null;

    //mod.PauseGameModeTime(false);

    onComplete?.();

    await mod.Wait(2);

    GameStartTimerUI.Destroy();
  }
}

export class GameTimerManager {
  private static timer: GameCountdownTimer | null = null;

  public static Init(): void {
    GameTimerManager.Stop();

    GameTimerManager.timer = new GameCountdownTimer({
      updateRateSeconds: 0.5,
      onSecond: (secondsLeft: number) => {
        ScoreUI.UpdateAllTimeLeft(secondsLeft);

        if (secondsLeft === 121) {
          VOEvents.On120SecondsLeft();
        } else if (secondsLeft === 61) {
          VOEvents.On60SecondsLeft();
        } else if (secondsLeft === 31) {
          VOEvents.On30SecondsLeft();
          MusicManager.SetGlobalParam(mod.MusicParams.Core_Amplitude, 1.2);
          MusicManager.Play(mod.MusicEvents.Core_Overtime_Loop);
        }
      },
      onComplete: () => {
        ScoreManager.OnGameTimeEnded();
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
