/** @typedef {{ x: number; y: number }} Pt */

/**
 * 仅用四向边（先横后竖或先竖后横）连接两点，避免斜向 Bresenham 穿墙拐角。
 *
 * @param {Pt} a
 * @param {Pt} b
 * @param {(p: Pt) => void} emit
 */
export function walkOrthCells(a, b, emit) {
  let x = a.x;
  let y = a.y;
  emit({ x, y });
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  /** 先走变化量更大的一轴，拐角更贴用户划向；两轴相等先横。 */
  const horizFirst = Math.abs(dx) >= Math.abs(dy);
  if (horizFirst) {
    while (x !== b.x) {
      x += dx > 0 ? 1 : -1;
      emit({ x, y });
    }
    while (y !== b.y) {
      y += dy > 0 ? 1 : -1;
      emit({ x, y });
    }
  } else {
    while (y !== b.y) {
      y += dy > 0 ? 1 : -1;
      emit({ x, y });
    }
    while (x !== b.x) {
      x += dx > 0 ? 1 : -1;
      emit({ x, y });
    }
  }
}

/** 触点落在当前路径前缀上更早的格子时删掉该格之后的后缀，等价于擦掉折返线段。 */

function rewindPathStackIfReturned(acc, curr) {
  for (let i = acc.length - 2; i >= 0; i -= 1) {
    const p = acc[i];
    if (p.x === curr.x && p.y === curr.y) {

      acc.length = i + 1;

      return;

    }

  }

}

/** 吸收一段正交加边：`…→prev→curr` 的逐步 `curr` 若等于 `prev` 前一格则从栈弹出（撤销最后一步）；否则顺延。 */

function absorbOrthoRibbon(acc, seg) {
  for (let k = 0; k < seg.length; k += 1) {
    const p = seg[k];

    if (acc.length === 0) {
      acc.push({ x: p.x, y: p.y });

      continue;

    }

    const last = acc[acc.length - 1];

    if (p.x === last.x && p.y === last.y) continue;

    if (acc.length >= 2) {

      const pre = acc[acc.length - 2];

      if (p.x === pre.x && p.y === pre.y) {

        acc.pop();

        continue;

      }

    }

    acc.push({ x: p.x, y: p.y });

  }

}

/**
 * 将触摸点列映射为有序的网格格序列（采样点间仅走四向）；触点回到更早经过的格子时会截断路径而不是绕圈。
 *
 * @param {{ x: number; y: number }[]} trail
 * @param {import('../render').GridLayout} L
 * @param {number} cols
 * @param {number} rows
 * @param {(sx: number, sy: number, L2: import('../render').GridLayout, c: number, r: number) => Pt | null} screenToCellFn
 */
export function trailToCellPath(trail, L, cols, rows, screenToCellFn) {

  /** @type {Pt[]} */

  const acc = [];

  /** @type {Pt|null} */
  let prev = null;


  for (let i = 0; i < trail.length; i += 1) {
    const { x, y } = trail[i];
    const cell = screenToCellFn(x, y, L, cols, rows);

    if (!cell) continue;

    if (!prev) {
      prev = cell;


      acc.push({ x: cell.x, y: cell.y });


      continue;

    }


    rewindPathStackIfReturned(acc, cell);


    const tail = acc[acc.length - 1];

    if (tail && tail.x === cell.x && tail.y === cell.y) {

      prev = cell;


      continue;

    }


    /** @type {Pt[]} */

    const seg = [];

    walkOrthCells(prev, cell, (p) => seg.push({ x: p.x, y: p.y }));


    absorbOrthoRibbon(acc, seg);


    prev = cell;


  }

  return acc;
}

/**
 * 从格路径得到与当前机器人衔接的四向步序列；折线不邻接则返回 null（是否可真正落地由模拟器干跑校验）。
 *
 * @param {Pt[]} cells
 * @param {Pt} robot
 */
export function cellPathToSteps(cells, robot) {
  if (!cells.length) return null;
  const work = cells.slice();
  let k = work.findIndex((p) => p.x === robot.x && p.y === robot.y);
  if (k === -1) {
    k = work.findIndex((p) => Math.abs(p.x - robot.x) + Math.abs(p.y - robot.y) === 1);
    if (k === -1) return null;
    work.splice(0, k);
    work.unshift({ x: robot.x, y: robot.y });
  } else {
    work.splice(0, k);
  }

  /** @type {Pt[]} */
  const steps = [];

  for (let i = 0; i < work.length - 1; i += 1) {
    const a = work[i];
    const b = work[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return null;
    steps.push({ x: dx, y: dy });
  }
  return steps;
}

/** 手势格路径规整为从当前机器人起始的连续毗邻格序列（与 `cellPathToSteps` 前段对齐）。 */

export function normalizedCellPathFromTrail(trailCells, robot) {
  if (!trailCells.length) return [];
  const work = trailCells.slice();
  let k = work.findIndex((p) => p.x === robot.x && p.y === robot.y);
  if (k === -1) {
    k = work.findIndex((p) => Math.abs(p.x - robot.x) + Math.abs(p.y - robot.y) === 1);
    if (k === -1) return [];
    work.splice(0, k);
    work.unshift({ x: robot.x, y: robot.y });
  } else {
    work.splice(0, k);
  }
  return work;
}

/**
 * 毗邻格序列映射为画布上格中心折线（每相邻两点为轴向一格的直线）。
 *
 * @param {import('../render').GridLayout} L
 * @param {Pt[]} cells
 */
export function cellsToScreenOrthoPolyline(L, cells) {
  if (!cells.length) return [];

  const { cell, ox, oy } = L;

  /** @type {{ x: number; y: number }[]} */

  const pts = [];

  for (let i = 0; i < cells.length; i += 1) {

    const c = cells[i];

    const pt = { x: ox + c.x * cell + cell / 2, y: oy + c.y * cell + cell / 2 };

    const last = pts[pts.length - 1];

    if (!last || last.x !== pt.x || last.y !== pt.y) pts.push(pt);

  }

  return pts;
}
