import { PlayerStateChecks } from "../player/player-helpers";

export namespace PortalDebug {
  export function InitPortalPerformanceUI(): void {
    const currentFrameUI = PortalDebug.TrackerSetup(
      "PortalPerformanceCurrent",
      mod.CreateVector(300, 40, 0),
      mod.stringkeys.portalPerformance.current,
    );

    const average15FrameUI = PortalDebug.TrackerSetup(
      "PortalPerformanceAverage15",
      mod.CreateVector(300, 77, 0),
      mod.stringkeys.portalPerformance.average15,
    );

    const average60FrameUI = PortalDebug.TrackerSetup(
      "PortalPerformanceAverage60",
      mod.CreateVector(300, 114, 0),
      mod.stringkeys.portalPerformance.average60,
    );

    void PortalDebug.UpdateFrameTime(
      currentFrameUI,
      average15FrameUI,
      average60FrameUI,
    );
  }

  export async function UpdateFrameTime(
    currentFrameUI: mod.UIWidget,
    average15FrameUI: mod.UIWidget,
    average60FrameUI: mod.UIWidget,
  ): Promise<void> {
    const portalFrameTime15: number[] = [];
    const serverFrameTime15: number[] = [];

    const portalFrameTime60: number[] = [];
    const serverFrameTime60: number[] = [];

    let portalFrameTime15Sum = 0;
    let serverFrameTime15Sum = 0;

    let portalFrameTime60Sum = 0;
    let serverFrameTime60Sum = 0;

    while (true) {
      const portalFrameTime = mod.GetPortalAverageFrameTime();
      const serverFrameTime = mod.GetServerAverageFrameTime();

      portalFrameTime15Sum = PushSample(
        portalFrameTime15,
        portalFrameTime15Sum,
        portalFrameTime,
        15,
      );
      serverFrameTime15Sum = PushSample(
        serverFrameTime15,
        serverFrameTime15Sum,
        serverFrameTime,
        15,
      );

      portalFrameTime60Sum = PushSample(
        portalFrameTime60,
        portalFrameTime60Sum,
        portalFrameTime,
        60,
      );
      serverFrameTime60Sum = PushSample(
        serverFrameTime60,
        serverFrameTime60Sum,
        serverFrameTime,
        60,
      );

      const portalFrameTime15Avg = GetAverage(
        portalFrameTime15Sum,
        portalFrameTime15.length,
      );
      const serverFrameTime15Avg = GetAverage(
        serverFrameTime15Sum,
        serverFrameTime15.length,
      );

      const portalFrameTime60Avg = GetAverage(
        portalFrameTime60Sum,
        portalFrameTime60.length,
      );
      const serverFrameTime60Avg = GetAverage(
        serverFrameTime60Sum,
        serverFrameTime60.length,
      );

      mod.SetUITextLabel(
        currentFrameUI,
        mod.Message(
          mod.stringkeys.portalPerformance.current,
          +portalFrameTime.toFixed(2),
          +serverFrameTime.toFixed(2),
        ),
      );

      mod.SetUITextLabel(
        average15FrameUI,
        mod.Message(
          mod.stringkeys.portalPerformance.average15,
          +portalFrameTime15Avg.toFixed(2),
          +serverFrameTime15Avg.toFixed(2),
        ),
      );

      mod.SetUITextLabel(
        average60FrameUI,
        mod.Message(
          mod.stringkeys.portalPerformance.average60,
          +portalFrameTime60Avg.toFixed(2),
          +serverFrameTime60Avg.toFixed(2),
        ),
      );

      await mod.Wait(1);
    }
  }

  function PushSample(
    samples: number[],
    currentSum: number,
    value: number,
    maxSamples: number,
  ): number {
    samples.push(value);
    currentSum += value;

    if (samples.length > maxSamples) {
      const removedSample = samples.shift();

      if (removedSample !== undefined) {
        currentSum -= removedSample;
      }
    }

    return currentSum;
  }

  function GetAverage(sum: number, count: number): number {
    if (count <= 0) return 0;

    return sum / count;
  }

  export function TrackerSetup(
    name: string,
    pos: mod.Vector,
    message: string,
  ): mod.UIWidget {
    mod.AddUIText(
      name,
      pos,
      mod.CreateVector(400, 35, 0),
      mod.UIAnchor.TopRight,
      mod.Message(message, 0, 0),
    );

    const widget = mod.FindUIWidgetWithName(name);
    mod.SetUITextSize(widget, 18);
    mod.SetUITextAnchor(widget, mod.UIAnchor.CenterLeft);
    mod.SetUIWidgetVisible(widget, true);

    return widget;
  }

  // For boundary checking, debugging, and testing purposes; called in OnPlayerDeployed
  export async function PosLoopCheck(eventPlayer: mod.Player): Promise<void> {
    if (
      !mod.IsPlayerValid(eventPlayer) ||
      PlayerStateChecks.IsPlayerAI(eventPlayer)
    )
      return;

    while (true) {
      const playerPos = PlayerStateChecks.GetPosition(eventPlayer);

      console.log(
        `x: ${playerPos.x.toFixed(4)}, y: ${playerPos.y.toFixed(4)}, z: ${playerPos.z.toFixed(4)}`,
      );

      mod.SendPortalLogToAdmin();

      await mod.Wait(5);
    }
  }
}
