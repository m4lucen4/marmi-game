/* Late-bound forward references: functions defined in modules that are evaluated after their
   callers. Each defining module assigns itself here right after the declaration. */
export const late = {} as {
  resetBoss: typeof import('../entities/boss').resetBoss;
  clearCave: typeof import('../world/cave').clearCave;
  caveRespawnPoint: typeof import('../world/cave').caveRespawnPoint;
};
