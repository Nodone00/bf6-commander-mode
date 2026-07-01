export namespace UITheme {
  export const colors = {
    BLACK: mod.CreateVector(0, 0, 0),
    GREY: mod.CreateVector(0.5, 0.5, 0.5),
    WHITE: mod.CreateVector(1, 1, 1),

    BF: {
      GREY_LIGHT: mod.CreateVector(0, 0, 0),
      GREY_MID_LIGHT: mod.CreateVector(0, 0, 0),
      GREY_MID: mod.CreateVector(0, 0, 0),
      GREY_DARK: mod.CreateVector(0, 0, 0),

      BLUE_BRIGHT: mod.CreateVector(0, 0, 0),
      BLUE_DARK: mod.CreateVector(0, 0, 0),

      RED_BRIGHT: mod.CreateVector(0, 0, 0),
      RED_DARK: mod.CreateVector(0, 0, 0),

      GREEN_BRIGHT: mod.CreateVector(0, 0, 0),
      GREEN_DARK: mod.CreateVector(0, 0, 0),

      YELLOW_BRIGHT: mod.CreateVector(0, 0, 0),
      YELLOW_DARK: mod.CreateVector(0, 0, 0),
    },
  };

  export const alpha = {
    hidden: 0,
    faint: 0.05,
    low: 0.1,
    medium: 0.5,
    high: 0.75,
    highest: 0.9,
    full: 1,
  };

  export const fontSize = {
    normal: 36,
    small: 24,
    smaller: 18,
    smallest: 16,
    large: 48,
    largest: 72,
  };

  let isSetup = false;

  export function Init(): void {
    if (isSetup) return;
    isSetup = true;

    colors.BLACK = HexToVector("#000000");
    colors.GREY = HexToVector("#808080");
    colors.WHITE = HexToVector("#ffffff");

    colors.BF.GREY_LIGHT = HexToVector("#b8c2c9");
    colors.BF.GREY_MID_LIGHT = HexToVector("#98a0a8");
    colors.BF.GREY_MID = HexToVector("#36393c");
    colors.BF.GREY_DARK = HexToVector("#081111");

    colors.BF.BLUE_BRIGHT = HexToVector("#50a2f0");
    colors.BF.BLUE_DARK = HexToVector("#132f3f");

    colors.BF.RED_BRIGHT = HexToVector("#e97657");
    colors.BF.RED_DARK = HexToVector("#40170b");

    colors.BF.GREEN_BRIGHT = HexToVector("#93eb6a");
    colors.BF.GREEN_DARK = HexToVector("#476f36");

    colors.BF.YELLOW_BRIGHT = HexToVector("#fefc9c");
    colors.BF.YELLOW_DARK = HexToVector("#715f00");
  }

  function HexToVector(hex: string): mod.Vector {
    const clean = hex.charAt(0) === "#" ? hex.substring(1) : hex;

    return mod.CreateVector(
      HexByteToNumber(clean.charAt(0), clean.charAt(1)) / 255,
      HexByteToNumber(clean.charAt(2), clean.charAt(3)) / 255,
      HexByteToNumber(clean.charAt(4), clean.charAt(5)) / 255,
    );
  }

  function HexByteToNumber(a: string, b: string): number {
    return HexCharToNumber(a) * 16 + HexCharToNumber(b);
  }

  function HexCharToNumber(value: string): number {
    switch (value) {
      case "0":
        return 0;
      case "1":
        return 1;
      case "2":
        return 2;
      case "3":
        return 3;
      case "4":
        return 4;
      case "5":
        return 5;
      case "6":
        return 6;
      case "7":
        return 7;
      case "8":
        return 8;
      case "9":
        return 9;
      case "a":
      case "A":
        return 10;
      case "b":
      case "B":
        return 11;
      case "c":
      case "C":
        return 12;
      case "d":
      case "D":
        return 13;
      case "e":
      case "E":
        return 14;
      case "f":
      case "F":
        return 15;
      default:
        return 0;
    }
  }
}
