// Desktop mouse events bubble with page coordinates. Touch events can instead
// contain a changed touch (including on release, when touches is empty).
export function tablePoint(event, scale, offset) {
  for (const point of [event.changedTouches?.[0], event.touches?.[0], event.detail, event]) {
    const x = point?.pageX ?? point?.clientX;
    const y = point?.pageY ?? point?.clientY;
    if (Number.isFinite(x) && Number.isFinite(y))
      return { x: x / scale - offset.x, y: y / scale - offset.y };
  }
}

// Only the left mouse button plays. Touch events carry no button.
export function primaryButton(event) {
  return !(event.button ?? event.detail?.button);
}

// A Mac press may produce mouse, touch and tap notifications. Track a single
// gesture across the table and let the first release consume it.
export function createInput() {
  let press = null;
  let previous = null;
  let ignoreTap = false;
  function cancel() {
    press = null;
    ignoreTap = false;
  }
  function click(layer, point, now) {
    // The first click already tries an automatic move. A double click should
    // never move the card just exposed underneath it.
    const x = point?.x ?? layer.x + layer.w / 2;
    const y = point?.y ?? layer.y + layer.h / 2;
    const repeat =
      previous &&
      now - previous.time < 350 &&
      Math.abs(previous.x - x) < 5 &&
      Math.abs(previous.y - y) < 5;
    previous = repeat ? null : { x, y, time: now };
    return !repeat;
  }
  return {
    cancel,
    get dragging() {
      return !!press?.moved;
    },
    get pressing() {
      return !!press;
    },
    start(layer, point) {
      if (!layer.run || !point) return;
      ignoreTap = false;
      press = { layer, point, moved: false };
    },
    move(point) {
      if (!press || !point) return;
      const dx = point.x - press.point.x,
        dy = point.y - press.point.y;
      if (dx * dx + dy * dy > 25) press.moved = true;
      if (press.moved) return { run: press.layer.run, dx, dy };
    },
    release(point, now) {
      if (!press) return;
      const { layer } = press;
      const drag = this.move(point);
      const moved = press.moved;
      press = null;
      ignoreTap = now + 150;
      if (moved) {
        previous = null;
        if (drag) return { layer, point };
      } else if (click(layer, point, now)) return { layer };
    },
    tap(layer, point, now) {
      if (!layer.ref) return true;
      if (press?.moved || now < ignoreTap) return false;
      press = null;
      return click(layer, point, now);
    },
  };
}
