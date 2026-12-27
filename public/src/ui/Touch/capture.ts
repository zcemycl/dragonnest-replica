/** Some touch pointers reject capture; the control still has to run. */
export function capturePointer(e: React.PointerEvent) {
  try {
    e.currentTarget.setPointerCapture(e.pointerId);
  } catch {
    /* InvalidStateError on some phones / device emulation */
  }
}
