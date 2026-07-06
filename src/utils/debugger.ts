export namespace Logger {
  export enum DebugLevel {
    None,
    Error,
    Event,
  }

  let debugLevel = DebugLevel.Error;

  export function SetDebugLevel(level: DebugLevel): void {
    debugLevel = level;
  }

  function GetDebugLevel(): DebugLevel {
    return debugLevel;
  }

  export async function NewError(
    caller: string,
    message: string,
    errorNumber: number,
  ): Promise<void> {
    if (GetDebugLevel() < DebugLevel.Error) return;

    let callerTrace = "at <unknown>";

    const stack = new Error().stack;
    if (stack) {
      const lines = stack.split("\n");

      callerTrace = lines[2]?.trim() ?? lines[3]?.trim() ?? callerTrace;
    }

    const tagS = "\n***** BF6 COMMANDER MODE ERROR START *****\n";
    const tagE = "\n***** BF6 COMMANDER MODE ERROR END *****";

    console.log(
      tagS +
        `ERROR ${errorNumber} <${caller}> ${message} | Called ${callerTrace}` +
        tagE,
    );

    for (let i = 0; i < 10; i++) {
      mod.DisplayHighlightedWorldLogMessage(
        mod.Message(mod.stringkeys.errorLogger.error, errorNumber),
      );
      await mod.Wait(0.5);
    }

    mod.SendErrorReport(
      mod.Message(mod.stringkeys.errorLogger.error, errorNumber),
    );

    mod.SendPortalLogToAdmin();
  }

  export function NewEvent(caller: string, message: string): void {
    if (GetDebugLevel() < DebugLevel.Event) return;

    console.log(`[${caller}] ${message}`);

    mod.SendPortalLogToAdmin();
  }
}
