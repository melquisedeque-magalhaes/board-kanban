// DESKTOP = problema nos dois sistemas. Quem filtra por Windows ou macOS também
// precisa ver esses cards; quem filtra por DESKTOP vê só os que são dos dois.
export function platformsMatching<P extends string>(platform: P): (P | "DESKTOP")[] {
  return platform === "DESKTOP_WINDOWS" || platform === "DESKTOP_MACOS" ? [platform, "DESKTOP"] : [platform];
}
