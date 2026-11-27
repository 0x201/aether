export const queryKeys = {
  capture: {
    all: ["capture"] as const,
    start: () => ["capture", "start"] as const,
    stop: () => [] as const,
  },
};
