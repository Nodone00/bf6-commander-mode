export const UITheme = {
  colors: {
    BLACK: mod.CreateVector(0, 0, 0),
    GREY: mod.CreateVector(0.5, 0.5, 0.5),
    WHITE: mod.CreateVector(1, 1, 1),

    BF: {
      GREY_LIGHT: mod.CreateVector(0.8353, 0.9216, 0.9765),
      GREY_MID_LIGHT: mod.CreateVector(0.3294, 0.3686, 0.3882),
      GREY_MID: mod.CreateVector(0.2118, 0.2235, 0.2353),
      GREY_DARK: mod.CreateVector(0.0314, 0.0431, 0.0431),
      BLUE_BRIGHT: mod.CreateVector(0.4392, 0.9216, 1.0),
      BLUE_DARK: mod.CreateVector(0.0745, 0.1843, 0.2471),
      RED_BRIGHT: mod.CreateVector(1.0, 0.5137, 0.3804),
      RED_DARK: mod.CreateVector(0.251, 0.0941, 0.0667),
      GREEN_BRIGHT: mod.CreateVector(0.6784, 0.9922, 0.5255),
      GREEN_DARK: mod.CreateVector(0.2784, 0.4471, 0.2118),
      YELLOW_BRIGHT: mod.CreateVector(1.0, 0.9882, 0.6118),
      YELLOW_DARK: mod.CreateVector(0.4431, 0.3765, 0.0),
    },
  },

  alpha: {
    hidden: 0,
    faint: 0.05,
    low: 0.1,
    medium: 0.5,
    high: 0.75,
    highest: 0.9,
    full: 1,
  },

  fontSize: {
    normal: 36,
    small: 24,
    smallest: 16,
    large: 48,
  },
};
