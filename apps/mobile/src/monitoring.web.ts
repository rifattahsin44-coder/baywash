// Crash reporting is phones-only for now; the browser app skips the library
// to start faster.
export const monitor: undefined | (<T>(component: T) => T) = undefined;
