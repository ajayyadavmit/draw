const APP_CONFIG = {
  APP_NAME: "Super Sketch Studio",
  GRADE_LEVEL: "Class 5",

  // Theme configuration: "light" or "dark"
  THEME: {
    defaultMode: "light",
    storageKey: "super_sketch_studio_theme_v1"
  },

  IMAGE_SEARCH: {
    endpoint: "https://api.openverse.org/v1/images/",
    pageSize: 12
  },

  CANVAS: {
    width: 900,
    height: 600,
    backgroundColor: "#FFFFFF",
    maxUndoSteps: 25,
    traceOpacity: 0.24
  },

  BRUSH_SIZES: [
    { id: "xs", label: "Tiny", size: 4, dotPx: 6 },
    { id: "sm", label: "Small", size: 9, dotPx: 11 },
    { id: "md", label: "Medium", size: 18, dotPx: 17 },
    { id: "lg", label: "Chunky", size: 32, dotPx: 24 }
  ],

  COLORS: [
    { name: "Midnight Ink", hex: "#1E293B" },
    { name: "Berry Red", hex: "#EF4444" },
    { name: "Tangerine", hex: "#F97316" },
    { name: "Sunny Yellow", hex: "#EAB308" },
    { name: "Meadow Green", hex: "#22C55E" },
    { name: "Sky Blue", hex: "#0EA5E9" },
    { name: "Royal Indigo", hex: "#6366F1" },
    { name: "Grape Purple", hex: "#A855F7" },
    { name: "Bubblegum", hex: "#EC4899" },
    { name: "Cocoa Brown", hex: "#92400E" }
  ],

  STAMPS: ["⭐", "🌈", "🚀", "🎈", "🌸", "🐾", "⚡", "👑"]
};

window.APP_CONFIG = APP_CONFIG;
