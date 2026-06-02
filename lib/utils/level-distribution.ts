import { Level } from "@prisma/client";

export function getLevelDistribution(
  levels: Level[]
): Record<string, number> {
  return levels.reduce(
    (acc, level) => {
      acc[level] = (acc[level] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );
}