/**
 * Page scroll offset to apply when the cycle detail page opens or closes.
 * Returns null when the state did not change, so the caller leaves the scroll
 * offset alone.
 *
 * Open: jump to the top so the title and Back control are in the viewport.
 * Close: go back to the offset the list had before the row was tapped.
 */
export function detailScrollY(wasOpen: boolean, isOpen: boolean, savedY: number): number | null {
  if (isOpen && !wasOpen) return 0
  if (!isOpen && wasOpen) return savedY
  return null
}
