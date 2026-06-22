//NOTE: THIS WAS REPLACED. THIS IS DEAD CODE

export type CooldownTimerOptions = {
  durationSeconds: number;
  updateRateSeconds?: number;
  onSecond?: (secondsLeft: number) => void | Promise<void>;
  onComplete?: () => void | Promise<void>;
};

export class CooldownTimer {
  private readonly durationSeconds: number;
  private readonly updateRateSeconds: number;
  private readonly onSecond?: (secondsLeft: number) => void | Promise<void>;
  private readonly onComplete?: () => void | Promise<void>;

  private running = false;
  private completed = false;
  private loopVersion = 0;
  private secondsRemaining = 0;
  private lastPublishedSecond = -1;

  public constructor(options: CooldownTimerOptions) {
    this.durationSeconds = Math.ceil(Math.max(0, options.durationSeconds));
    this.updateRateSeconds = options.updateRateSeconds ?? 1;
    this.onSecond = options.onSecond;
    this.onComplete = options.onComplete;
  }

  public get isRunning(): boolean {
    return this.running;
  }

  public get isComplete(): boolean {
    return this.completed;
  }

  public get secondsLeft(): number {
    return this.secondsRemaining;
  }

  public get progress01(): number {
    if (this.durationSeconds <= 0) return 1;

    return (
      1 - Math.max(0, Math.min(1, this.secondsRemaining / this.durationSeconds))
    );
  }

  public start(): void {
    if (this.running) return;

    this.completed = false;
    this.running = true;
    this.secondsRemaining = this.durationSeconds;
    this.lastPublishedSecond = -1;
    this.loopVersion++;

    this.publishSecond();
    void this.runLoop(this.loopVersion);
  }

  public stop(): void {
    if (!this.running && !this.completed) return;

    this.running = false;
    this.completed = false;
    this.secondsRemaining = 0;
    this.lastPublishedSecond = -1;
    this.loopVersion++;

    this.publishSecond();
  }

  public restart(): void {
    this.stop();
    this.start();
  }

  private async runLoop(version: number): Promise<void> {
    while (this.running && version === this.loopVersion) {
      await mod.Wait(this.updateRateSeconds);

      if (!this.running || version !== this.loopVersion) return;

      this.secondsRemaining = Math.max(
        0,
        this.secondsRemaining - this.updateRateSeconds,
      );

      this.publishSecond();

      if (this.secondsRemaining <= 0) {
        this.complete();
        return;
      }
    }
  }

  private publishSecond(): void {
    const wholeSecond = Math.ceil(this.secondsRemaining);

    if (wholeSecond === this.lastPublishedSecond) return;

    this.lastPublishedSecond = wholeSecond;
    void this.onSecond?.(wholeSecond);
  }

  private complete(): void {
    if (this.completed) return;

    this.running = false;
    this.completed = true;
    this.secondsRemaining = 0;
    this.loopVersion++;

    this.publishSecond();
    void this.onComplete?.();
  }
}
