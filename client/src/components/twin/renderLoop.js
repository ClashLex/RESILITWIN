// The caller owns elapsed time; each frame receives the browser's RAF timestamp.
export function createViewportLoop(frame, {
  requestFrame = (callback) => globalThis.requestAnimationFrame(callback),
  cancelFrame = (id) => globalThis.cancelAnimationFrame(id),
} = {}) {
  let visible = true;
  let disposed = false;
  let pending = null;

  function invalidate() {
    if (disposed || !visible || pending !== null) return;

    const request = { id: null };
    request.id = requestFrame((timestamp) => {
      if (pending !== request) return;
      pending = null;
      if (frame(timestamp)) invalidate();
    });
    pending = request;
  }

  function cancelPendingFrame() {
    if (pending === null) return;
    const { id } = pending;
    pending = null;
    cancelFrame(id);
  }

  function setVisible(nextVisible) {
    if (disposed || visible === nextVisible) return;
    visible = nextVisible;
    if (visible) invalidate();
    else cancelPendingFrame();
  }

  function dispose() {
    disposed = true;
    cancelPendingFrame();
  }

  return { invalidate, setVisible, dispose };
}
