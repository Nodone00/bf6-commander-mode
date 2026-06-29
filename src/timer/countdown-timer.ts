export type GameCountdownTimerOptions = {
  updateRateSeconds?: number;
  onSecond?: (secondsLeft: number) => void | Promise<void>;
  onComplete?: () => void | Promise<void>;
};

export class GameCountdownTimer {
  private readonly updateRateSeconds: number;
  private readonly onSecond?: (secondsLeft: number) => void | Promise<void>;
  private readonly onComplete?: () => void | Promise<void>;

  private running = false;
  private completed = false;
  private finalCountdownMode = false;
  private loopVersion = 0;
  private lastPublishedSecond = -1;
  private frozenSecondsLeft: number | null = null;

  public constructor(options?: GameCountdownTimerOptions) {
    this.updateRateSeconds = options?.updateRateSeconds ?? 0.5;
    this.onSecond = options?.onSecond;
    this.onComplete = options?.onComplete;
  }

  public get isRunning(): boolean {
    return this.running;
  }

  public get isComplete(): boolean {
    return this.completed;
  }

  public get secondsLeft(): number {
    if (this.frozenSecondsLeft !== null) return this.frozenSecondsLeft;
    return GameCountdownTimer.GetSecondsLeft();
  }

  public start(): void {
    if (this.running || this.completed) return;

    this.frozenSecondsLeft = null;
    this.finalCountdownMode = false;
    this.running = true;
    this.loopVersion++;

    this.PublishSecond();
    this.RunLoop(this.loopVersion);
  }

  public stop(): void {
    if (!this.running && !this.completed) return;

    //mod.PauseGameModeTime(false);

    this.running = false;
    this.completed = false;
    this.frozenSecondsLeft = null;
    this.finalCountdownMode = false;
    this.loopVersion++;
    this.lastPublishedSecond = -1;
  }

  public pause(): void {
    if (!this.running || this.completed) return;

    mod.PauseGameModeTime(true);

    this.running = false;
    this.loopVersion++;
  }

  public resume(): void {
    if (this.running || this.completed) return;

    mod.PauseGameModeTime(false);
    this.start();
  }

  public forceRefresh(): void {
    this.lastPublishedSecond = -1;
    this.PublishSecond();
  }

  private async RunLoop(version: number): Promise<void> {
    while (this.running && version === this.loopVersion) {
      await mod.Wait(this.updateRateSeconds);

      if (!this.running || version !== this.loopVersion) return;

      const engineSecondsLeft = GameCountdownTimer.GetSecondsLeft();
      const wholeSecond = Math.ceil(engineSecondsLeft);

      if (!this.finalCountdownMode && wholeSecond <= 2) {
        await this.StartFinalCountdown(version);
        return;
      }

      this.PublishSecond();
    }
  }

  private PublishSecond(): void {
    const wholeSecond = Math.ceil(this.secondsLeft);

    if (wholeSecond === this.lastPublishedSecond) return;

    this.lastPublishedSecond = wholeSecond;
    this.onSecond?.(wholeSecond);
  }

  private async StartFinalCountdown(version: number): Promise<void> {
    if (this.finalCountdownMode) return;

    this.finalCountdownMode = true;
    this.frozenSecondsLeft = 2;

    mod.PauseGameModeTime(true);

    this.PublishSecond();

    await mod.Wait(1);

    if (!this.running || version !== this.loopVersion) return;

    this.frozenSecondsLeft = 1;
    this.PublishSecond();

    await mod.Wait(1);

    if (!this.running || version !== this.loopVersion) return;

    this.frozenSecondsLeft = 0;
    this.PublishSecond();

    this.Complete();
  }

  private Complete(): void {
    if (this.completed) return;

    this.running = false;
    this.completed = true;
    this.frozenSecondsLeft = 0;
    this.finalCountdownMode = false;
    this.loopVersion++;

    this.PublishSecond();

    this.onComplete?.();
  }

  public static GetSecondsLeft(): number {
    return Math.max(0, mod.GetMatchTimeRemaining());
  }

  public static GetSecondsElapsed(): number {
    return Math.max(0, mod.GetMatchTimeElapsed());
  }

  public static Format(seconds: number): string {
    const wholeSeconds = Math.ceil(Math.max(0, seconds));
    const minutes = Math.floor(wholeSeconds / 60);
    const remainingSeconds = wholeSeconds % 60;

    if (remainingSeconds < 10) {
      return `${minutes}:0${remainingSeconds}`;
    }

    return `${minutes}:${remainingSeconds}`;
  }
}
