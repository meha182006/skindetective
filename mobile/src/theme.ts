export const colors = {
  // Sonara-inspired Blood Moon OLED Obsidian Black palette
  bg: "#000000", // true OLED pitch black
  surface: "#0F0A0D", // velvety obsidian-wine card
  surfaceElevated: "#181014", // raised charcoal-burgundy
  surfaceMuted: "#140B10", // inset dark surface
  border: "rgba(255, 255, 255, 0.11)",
  borderStrong: "rgba(224, 82, 127, 0.30)",

  // User-chosen Blood Moon anchors (#7A1F3D & #4A1020)
  bloodMoon: "#7A1F3D",
  bloodWine: "#4A1020",
  navy: "#1A0910", // deep eclipse card base
  navySoft: "#4A1020",

  primary: "#7A1F3D", // rich Blood Moon fill
  primaryDark: "#F26A93", // crisp high-contrast rose highlight on black
  primarySoft: "rgba(122, 31, 61, 0.30)",
  primaryBorder: "rgba(242, 106, 147, 0.45)",

  secondary: "#9F2A4F", // vibrant crimson-rose
  secondaryDark: "#FDA4AF",
  secondarySoft: "rgba(159, 42, 79, 0.24)",

  coral: "#FB7185",
  coralSoft: "rgba(251, 113, 133, 0.18)",

  text: "#FFFFFF", // stark crisp white
  textSecondary: "#E4E4E7", // bright readable silver
  textMuted: "#A1A1AA", // clear zinc-silver
  textInverse: "#FFFFFF",

  success: "#34D399",
  successSoft: "rgba(16, 185, 129, 0.16)",
  warning: "#FBBF24",
  warningSoft: "rgba(245, 158, 11, 0.13)",
  warningBorder: "rgba(251, 191, 36, 0.38)",
  danger: "#FB7185",
  dangerSoft: "rgba(244, 63, 94, 0.16)",
  dangerBorder: "rgba(251, 113, 133, 0.42)",

  chartPalette: [
    "#F26A93",
    "#E11D48",
    "#7A1F3D",
    "#FDA4AF",
    "#FBBF24",
    "#34D399",
    "#38BDF8",
    "#C084FC",
    "#A1A1AA",
  ],
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
};

export const shadow = {
  card: {
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 4,
  },
  floating: {
    shadowColor: "#7A1F3D",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 10,
  },
};
