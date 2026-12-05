/**
 * Reusable Axis-Aligned Bounding Box (AABB) collision utilities.
 * Rectangles use top-left coordinates: { x, y, w, h }.
 */

/**
 * Convert a center-positioned entity into an AABB { x, y, w, h }.
 * @param {{ x: number, y: number, width: number, height: number }} entity
 * @returns {{ x: number, y: number, w: number, h: number }}
 */
(function (ns) {
  function getEntityAABB(entity) {
  return {
    x: entity.x - entity.width / 2,
    y: entity.y - entity.height / 2,
    w: entity.width,
    h: entity.height,
  };
}

/**
 * Test overlap between two AABBs and compute penetration depths & normal.
 * @param {{ x: number, y: number, w: number, h: number }} a
 * @param {{ x: number, y: number, w: number, h: number }} b
 * @returns {{ hit: boolean, overlapX: number, overlapY: number, normalX: number, normalY: number } | null}
 */
  function aabbOverlap(a, b) {
  const aCenterX = a.x + a.w / 2;
  const aCenterY = a.y + a.h / 2;
  const bCenterX = b.x + b.w / 2;
  const bCenterY = b.y + b.h / 2;

  const dx = aCenterX - bCenterX;
  const dy = aCenterY - bCenterY;

  const combinedHalfW = (a.w + b.w) / 2;
  const combinedHalfH = (a.h + b.h) / 2;

  const overlapX = combinedHalfW - Math.abs(dx);
  const overlapY = combinedHalfH - Math.abs(dy);

  if (overlapX <= 0 || overlapY <= 0) {
    return null;
  }

  return {
    hit: true,
    overlapX,
    overlapY,
    normalX: dx < 0 ? -1 : 1,
    normalY: dy < 0 ? -1 : 1,
  };
}

/**
 * Resolve AABB overlap between a center-positioned entity and a solid rect
 * along a single axis ('x' or 'y') or minimum penetration axis.
 * @param {{ x: number, y: number, vx: number, vy: number, width: number, height: number }} entity
 * @param {{ x: number, y: number, w: number, h: number }} solid
 * @param {'x' | 'y' | 'auto'} [axis='auto']
 * @returns {{ hit: boolean, side: 'left' | 'right' | 'top' | 'bottom' | null }}
 */
  function resolveSolidAABB(entity, solid, axis = 'auto') {
  const box = getEntityAABB(entity);
  const overlap = aabbOverlap(box, solid);
  if (!overlap) {
    return { hit: false, side: null };
  }

  const resolveX =
    axis === 'x' || (axis === 'auto' && overlap.overlapX < overlap.overlapY);

  if (resolveX) {
    entity.x += overlap.normalX * overlap.overlapX;
    if (overlap.normalX < 0 && entity.vx > 0) entity.vx = 0;
    if (overlap.normalX > 0 && entity.vx < 0) entity.vx = 0;
    return {
      hit: true,
      side: overlap.normalX < 0 ? 'right' : 'left',
    };
  }

  entity.y += overlap.normalY * overlap.overlapY;
  if (overlap.normalY < 0 && entity.vy > 0) entity.vy = 0;
  if (overlap.normalY > 0 && entity.vy < 0) entity.vy = 0;
  return {
    hit: true,
    side: overlap.normalY < 0 ? 'top' : 'bottom',
  };
}

/**
 * Resolve one-way platform collision when an entity is descending from above.
 * Prevents falling through thin platforms even at higher vertical speeds.
 * @param {{ x: number, y: number, vy: number, width: number, height: number }} entity
 * @param {number} prevBottom
 * @param {{ x: number, y: number, w: number, h: number }} platform
 * @returns {{ hit: boolean, side: 'top' | null }}
 */
  function resolveOneWayPlatform(entity, prevBottom, platform) {
  if (entity.vy < 0) {
    return { hit: false, side: null };
  }

  const box = getEntityAABB(entity);
  const horizOverlap = box.x + box.w > platform.x && box.x < platform.x + platform.w;
  if (!horizOverlap) {
    return { hit: false, side: null };
  }

  const currBottom = box.y + box.h;
  const liftAllowance = platform.vy && platform.vy < 0 ? Math.abs(platform.vy) * 0.06 : 0;
  const crossedTop = prevBottom <= platform.y + 6 + liftAllowance && currBottom >= platform.y;
  if (!crossedTop) {
    return { hit: false, side: null };
  }

  entity.y = platform.y - entity.height / 2;
  entity.vy = 0;
  return { hit: true, side: 'top' };
}

  ns.getEntityAABB = getEntityAABB;
  ns.aabbOverlap = aabbOverlap;
  ns.resolveSolidAABB = resolveSolidAABB;
  ns.resolveOneWayPlatform = resolveOneWayPlatform;
})((window.GeodeShift = window.GeodeShift || {}));
