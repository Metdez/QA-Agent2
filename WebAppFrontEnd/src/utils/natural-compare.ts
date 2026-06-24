/**
 * Sorts strings naturally by treating numeric prefixes as numbers (1, 2, 10) rather than lexicographically (1, 10, 2)
 */
export const naturalSort = (a: string, b: string): number => {
  const aMatch = a.match(/^(\d+)/);
  const bMatch = b.match(/^(\d+)/);

  if (aMatch && bMatch) {
    const aNum = parseInt(aMatch[1], 10);
    const bNum = parseInt(bMatch[1], 10);

    if (aNum !== bNum) return aNum - bNum;

    const aRest = a.slice(aMatch[1].length);
    const bRest = b.slice(bMatch[1].length);
    return aRest.localeCompare(bRest);
  }
  if (aMatch && !bMatch) return -1;
  if (!aMatch && bMatch) return 1;

  return a.localeCompare(b);
};
