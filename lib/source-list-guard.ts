export const SOURCE_LIST = "sources/approved.yaml";

/** A change to the approved-source list must be its own pull request, so the owner approves it on its own. */
export function checkSourceListChange(files: string[]): string | null {
  if (!files.includes(SOURCE_LIST)) return null;
  const others = files.filter((f) => f !== SOURCE_LIST);
  if (others.length === 0) return null;
  return `${SOURCE_LIST} was changed together with ${others.length} other file(s). Adding or changing an approved source must be its own pull request, so the owner can approve it separately.`;
}
