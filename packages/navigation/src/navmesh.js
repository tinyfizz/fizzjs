// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

const POINT_EPS = 1e-9;
const POINT_EPS_SQ = POINT_EPS * POINT_EPS;
const TRI_EPS = 1e-7;
const NORMALIZED_NAVMESHES = new WeakSet();

function triArea2(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function pointsEqual(a, b) {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  return dx * dx + dy * dy <= POINT_EPS_SQ;
}

function dist(a, b) {
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function normalizePoint(input, label) {
  if (Array.isArray(input) && input.length >= 2) {
    const x = input[0];
    const y = input[1];
    if (Number.isFinite(x) && Number.isFinite(y)) {
      return [x, y];
    }
  } else if (input && typeof input === 'object') {
    const x = input.x;
    const y = input.y;
    if (Number.isFinite(x) && Number.isFinite(y)) {
      return [x, y];
    }
  }
  throw new TypeError(`Expected finite 2D point [x, y] or { x, y } for ${label}`);
}

function pointInTriangle(px, py, tri) {
  if (
    px < tri.minX - TRI_EPS ||
    px > tri.maxX + TRI_EPS ||
    py < tri.minY - TRI_EPS ||
    py > tri.maxY + TRI_EPS
  ) {
    return false;
  }
  const [a, b, c] = tri.points;
  const p = [px, py];
  const d1 = triArea2(p, a, b);
  const d2 = triArea2(p, b, c);
  const d3 = triArea2(p, c, a);
  const hasNeg = d1 < -TRI_EPS || d2 < -TRI_EPS || d3 < -TRI_EPS;
  const hasPos = d1 > TRI_EPS || d2 > TRI_EPS || d3 > TRI_EPS;
  return !(hasNeg && hasPos);
}

function polylineLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    total += dist(points[i - 1], points[i]);
  }
  return total;
}

/**
 * Validate and normalize a `fizzdev geometry compile` NavMesh (`nav-collision.json`)
 * or a single triangulated region `{ vertices, triangles }`, precomputing shared portal edges
 * between neighboring triangles.
 */
export function parseNavMesh(input, regionNameOrIndex = 0) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Expected NavMesh document or region object');
  }

  let region = input;
  if (Array.isArray(input.regions)) {
    if (input.regions.length === 0) {
      throw new RangeError('NavMesh document contains no regions');
    }
    if (typeof regionNameOrIndex === 'string') {
      const found = input.regions.find(
        (r) => r && (r.id === regionNameOrIndex || r.name === regionNameOrIndex),
      );
      if (!found) {
        throw new RangeError(`NavMesh region not found: "${regionNameOrIndex}"`);
      }
      region = found;
    } else if (Number.isInteger(regionNameOrIndex)) {
      if (regionNameOrIndex < 0 || regionNameOrIndex >= input.regions.length) {
        throw new RangeError(
          `NavMesh region index out of bounds: ${regionNameOrIndex} (count: ${input.regions.length})`,
        );
      }
      region = input.regions[regionNameOrIndex];
    } else {
      throw new TypeError('regionNameOrIndex must be a string or integer index');
    }
  }

  if (!region || typeof region !== 'object') {
    throw new TypeError('Invalid NavMesh region object');
  }
  if (!Array.isArray(region.vertices) || region.vertices.length < 3) {
    throw new TypeError('NavMesh region must include a vertices array with at least 3 points');
  }
  if (!Array.isArray(region.triangles) || region.triangles.length === 0) {
    throw new TypeError('NavMesh region must include a non-empty triangles array');
  }

  const vertices = new Array(region.vertices.length);
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < region.vertices.length; i += 1) {
    const pt = normalizePoint(region.vertices[i], `vertices[${i}]`);
    vertices[i] = pt;
    if (pt[0] < minX) minX = pt[0];
    if (pt[1] < minY) minY = pt[1];
    if (pt[0] > maxX) maxX = pt[0];
    if (pt[1] > maxY) maxY = pt[1];
  }

  const triangles = new Array(region.triangles.length);
  const edgeToTri = new Map();

  for (let i = 0; i < region.triangles.length; i += 1) {
    const raw = region.triangles[i];
    if (!raw || typeof raw !== 'object') {
      throw new TypeError(`Invalid triangle entry at index ${i}`);
    }
    if (!Array.isArray(raw.indices) || raw.indices.length !== 3) {
      throw new TypeError(`Triangle ${i} must have 3 vertex indices`);
    }
    const [ia, ib, ic] = raw.indices;
    if (
      !Number.isInteger(ia) ||
      !Number.isInteger(ib) ||
      !Number.isInteger(ic) ||
      ia < 0 ||
      ib < 0 ||
      ic < 0 ||
      ia >= vertices.length ||
      ib >= vertices.length ||
      ic >= vertices.length
    ) {
      throw new RangeError(`Triangle ${i} has vertex index out of bounds`);
    }

    const va = vertices[ia];
    const vb = vertices[ib];
    const vc = vertices[ic];
    const area = Math.abs(triArea2(va, vb, vc)) * 0.5;
    const centroid = Array.isArray(raw.centroid) && raw.centroid.length === 2
      && Number.isFinite(raw.centroid[0]) && Number.isFinite(raw.centroid[1])
      ? [raw.centroid[0], raw.centroid[1]]
      : [(va[0] + vb[0] + vc[0]) / 3, (va[1] + vb[1] + vc[1]) / 3];

    const tri = {
      id: i,
      indices: [ia, ib, ic],
      points: [va, vb, vc],
      centroid,
      area,
      minX: Math.min(va[0], vb[0], vc[0]),
      minY: Math.min(va[1], vb[1], vc[1]),
      maxX: Math.max(va[0], vb[0], vc[0]),
      maxY: Math.max(va[1], vb[1], vc[1]),
      neighbors: [],
      portals: new Map(),
    };
    triangles[i] = tri;

    const edges = [
      [ia, ib, ic],
      [ib, ic, ia],
      [ic, ia, ib],
    ];
    for (let e = 0; e < 3; e += 1) {
      const [u, v, opp] = edges[e];
      const key = u < v ? `${u}:${v}` : `${v}:${u}`;
      const existing = edgeToTri.get(key);
      if (existing !== undefined) {
        const otherTri = triangles[existing.triId];
        const pA = vertices[u];
        const pB = vertices[v];
        const midpoint = [(pA[0] + pB[0]) * 0.5, (pA[1] + pB[1]) * 0.5];

        // Orient portal for current tri -> otherTri using current tri's opposite vertex
        const curOpp = vertices[opp];
        const curOriented = triArea2(curOpp, pA, pB) >= 0
          ? { left: pA, right: pB, midpoint }
          : { left: pB, right: pA, midpoint };

        // Orient portal for otherTri -> current tri using otherTri's opposite vertex
        const otherOpp = vertices[existing.opp];
        const otherOriented = triArea2(otherOpp, pA, pB) >= 0
          ? { left: pA, right: pB, midpoint }
          : { left: pB, right: pA, midpoint };

        tri.neighbors.push(existing.triId);
        tri.portals.set(existing.triId, curOriented);

        otherTri.neighbors.push(i);
        otherTri.portals.set(i, otherOriented);
      } else {
        edgeToTri.set(key, { triId: i, opp });
      }
    }
  }

  for (let i = 0; i < triangles.length; i += 1) {
    triangles[i].neighbors.sort((a, b) => a - b);
  }

  const bounds = region.bounds && typeof region.bounds === 'object'
    && Number.isFinite(region.bounds.minX)
    && Number.isFinite(region.bounds.minY)
    && Number.isFinite(region.bounds.maxX)
    && Number.isFinite(region.bounds.maxY)
    ? {
        minX: region.bounds.minX,
        minY: region.bounds.minY,
        maxX: region.bounds.maxX,
        maxY: region.bounds.maxY,
      }
    : { minX, minY, maxX, maxY };

  const navMesh = {
    id: typeof region.id === 'string' ? region.id : 'region-0',
    bounds,
    vertices,
    triangles,
  };
  NORMALIZED_NAVMESHES.add(navMesh);
  return navMesh;
}

function funnelSmooth(triangles, triPath, startPt, endPt) {
  const portals = [];
  for (let i = 0; i < triPath.length - 1; i += 1) {
    const portal = triangles[triPath[i]].portals.get(triPath[i + 1]);
    if (portal) {
      portals.push(portal);
    }
  }
  portals.push({ left: endPt, right: endPt });

  const points = [[startPt[0], startPt[1]]];
  let portalApex = startPt;
  let portalLeft = startPt;
  let portalRight = startPt;
  let apexIndex = -1;
  let leftIndex = -1;
  let rightIndex = -1;

  const maxSteps = Math.max(64, portals.length * portals.length + 16);
  let steps = 0;

  for (let i = 0; i < portals.length && steps < maxSteps; i += 1) {
    steps += 1;
    const left = portals[i].left;
    const right = portals[i].right;

    // Tighten right side of funnel
    if (!pointsEqual(portalRight, right) && triArea2(portalApex, portalRight, right) <= 0) {
      if (pointsEqual(portalApex, portalRight) || triArea2(portalApex, portalLeft, right) > 0) {
        portalRight = right;
        rightIndex = i;
      } else {
        // Right crossed over left: emit left corner and restart from leftIndex (strictly advancing)
        if (!pointsEqual(points[points.length - 1], portalLeft)) {
          points.push([portalLeft[0], portalLeft[1]]);
        }
        const nextApexIndex = leftIndex > apexIndex ? leftIndex : i;
        portalApex = portalLeft;
        apexIndex = nextApexIndex;
        portalLeft = portalApex;
        portalRight = portalApex;
        leftIndex = apexIndex;
        rightIndex = apexIndex;
        i = apexIndex;
        continue;
      }
    }

    // Tighten left side of funnel
    if (!pointsEqual(portalLeft, left) && triArea2(portalApex, portalLeft, left) >= 0) {
      if (pointsEqual(portalApex, portalLeft) || triArea2(portalApex, portalRight, left) < 0) {
        portalLeft = left;
        leftIndex = i;
      } else {
        // Left crossed over right: emit right corner and restart from rightIndex (strictly advancing)
        if (!pointsEqual(points[points.length - 1], portalRight)) {
          points.push([portalRight[0], portalRight[1]]);
        }
        const nextApexIndex = rightIndex > apexIndex ? rightIndex : i;
        portalApex = portalRight;
        apexIndex = nextApexIndex;
        portalLeft = portalApex;
        portalRight = portalApex;
        leftIndex = apexIndex;
        rightIndex = apexIndex;
        i = apexIndex;
        continue;
      }
    }
  }

  if (!pointsEqual(points[points.length - 1], endPt)) {
    points.push([endPt[0], endPt[1]]);
  }
  return points;
}

/**
 * Create a deterministic NavMesh A* + Funnel pathfinding navigator.
 */
export function createNavMeshNavigator(navMeshInput, regionNameOrIndex = 0) {
  const navMesh = navMeshInput && typeof navMeshInput === 'object' && NORMALIZED_NAVMESHES.has(navMeshInput)
    ? navMeshInput
    : parseNavMesh(navMeshInput, regionNameOrIndex);

  const triangles = navMesh.triangles;
  const n = triangles.length;
  const triCosts = new Float32Array(n);
  triCosts.fill(1);

  // Reusable TypedArray search buffers for triangle-graph A*
  const distBuf = new Float64Array(n);
  const prevBuf = new Int32Array(n);
  const stampBuf = new Uint32Array(n);
  const entryXBuf = new Float64Array(n);
  const entryYBuf = new Float64Array(n);
  let currentStamp = 0;
  let cachedMinTriCost = 1;
  let minTriCostDirty = false;

  function getMinPositiveTriCost() {
    if (minTriCostDirty) {
      let minPositive = Infinity;
      for (let i = 0; i < n; i += 1) {
        const c = triCosts[i];
        if (c > 0 && c < minPositive) minPositive = c;
      }
      cachedMinTriCost = minPositive === Infinity ? 1 : minPositive;
      minTriCostDirty = false;
    }
    return cachedMinTriCost;
  }

  let heapCap = Math.max(64, n);
  let heapNode = new Int32Array(heapCap);
  let heapF = new Float64Array(heapCap);
  let heapG = new Float64Array(heapCap);

  function ensureHeapCapacity(needed) {
    if (needed <= heapCap) return;
    const nextCap = Math.max(needed, heapCap * 2);
    const nextNode = new Int32Array(nextCap);
    const nextF = new Float64Array(nextCap);
    const nextG = new Float64Array(nextCap);
    nextNode.set(heapNode);
    nextF.set(heapF);
    nextG.set(heapG);
    heapNode = nextNode;
    heapF = nextF;
    heapG = nextG;
    heapCap = nextCap;
  }

  function assertTriId(id) {
    if (!Number.isInteger(id) || id < 0 || id >= n) {
      throw new RangeError(`Triangle id out of bounds: ${String(id)}`);
    }
  }

  function findTriangle(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return -1;
    const b = navMesh.bounds;
    if (x < b.minX - TRI_EPS || x > b.maxX + TRI_EPS || y < b.minY - TRI_EPS || y > b.maxY + TRI_EPS) {
      return -1;
    }
    for (let i = 0; i < n; i += 1) {
      if (pointInTriangle(x, y, triangles[i])) {
        return i;
      }
    }
    return -1;
  }

  function findWalkableOrAnyTriangle(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return -1;
    const b = navMesh.bounds;
    if (x < b.minX - TRI_EPS || x > b.maxX + TRI_EPS || y < b.minY - TRI_EPS || y > b.maxY + TRI_EPS) {
      return -1;
    }
    let firstMatch = -1;
    for (let i = 0; i < n; i += 1) {
      if (pointInTriangle(x, y, triangles[i])) {
        if (triCosts[i] > 0) return i;
        if (firstMatch === -1) firstMatch = i;
      }
    }
    return firstMatch;
  }

  function getTriangleCost(id) {
    assertTriId(id);
    return triCosts[id];
  }

  function setTriangleCost(id, cost) {
    assertTriId(id);
    if (typeof cost !== 'number' || !Number.isFinite(cost) || cost < 0) {
      throw new RangeError(`Expected finite non-negative triangle cost, got ${String(cost)}`);
    }
    triCosts[id] = cost;
    minTriCostDirty = true;
  }

  function setTriangleBlocked(id, blocked, restoreCost = 1) {
    assertTriId(id);
    if (blocked) {
      triCosts[id] = 0;
    } else {
      if (typeof restoreCost !== 'number' || !Number.isFinite(restoreCost) || restoreCost <= 0) {
        throw new RangeError(`Expected positive finite restoreCost, got ${String(restoreCost)}`);
      }
      triCosts[id] = restoreCost;
    }
    minTriCostDirty = true;
  }

  function findPath(start, end, options = {}) {
    const startPt = normalizePoint(start, 'start');
    const endPt = normalizePoint(end, 'end');

    const startTri = findWalkableOrAnyTriangle(startPt[0], startPt[1]);
    const endTri = findWalkableOrAnyTriangle(endPt[0], endPt[1]);

    if (startTri === -1 || endTri === -1) {
      return { status: 'out-of-bounds', triangles: [], points: [], cost: null, visited: 0 };
    }
    if (!(triCosts[startTri] > 0) || !(triCosts[endTri] > 0)) {
      return { status: 'blocked', triangles: [], points: [], cost: null, visited: 0 };
    }

    if (startTri === endTri) {
      if (pointsEqual(startPt, endPt)) {
        return {
          status: 'same',
          triangles: [startTri],
          points: [[startPt[0], startPt[1]]],
          cost: 0,
          visited: 1,
        };
      }
      return {
        status: 'ok',
        triangles: [startTri],
        points: [[startPt[0], startPt[1]], [endPt[0], endPt[1]]],
        cost: dist(startPt, endPt) * triCosts[startTri],
        visited: 1,
      };
    }

    const smooth = options.smooth !== false;
    const astar = options.astar !== false;
    const edge = typeof options.edge === 'function' ? options.edge : null;
    const maxVisited = options.maxVisited !== undefined ? options.maxVisited : Infinity;

    if (maxVisited !== Infinity && (!Number.isInteger(maxVisited) || maxVisited < 1)) {
      throw new RangeError(`Expected positive integer for maxVisited, got ${String(maxVisited)}`);
    }

    currentStamp += 1;
    if (currentStamp === 0xffffffff) {
      stampBuf.fill(0);
      currentStamp = 1;
    }
    const gen = currentStamp;

    let heapSize = 0;
    let visited = 0;
    const minTriCost = astar ? getMinPositiveTriCost() : 0;

    function push(node, g) {
      if (heapSize >= heapCap) ensureHeapCapacity(heapSize + 1);
      const h = astar && node !== endTri
        ? Math.hypot(endPt[0] - entryXBuf[node], endPt[1] - entryYBuf[node]) * minTriCost
        : 0;
      const f = g + h;
      let k = heapSize;
      heapSize += 1;
      while (k > 0) {
        const parent = (k - 1) >> 1;
        const pf = heapF[parent];
        if (
          f > pf ||
          (f === pf && (g < heapG[parent] || (g === heapG[parent] && node >= heapNode[parent])))
        ) {
          break;
        }
        heapNode[k] = heapNode[parent];
        heapF[k] = pf;
        heapG[k] = heapG[parent];
        k = parent;
      }
      heapNode[k] = node;
      heapF[k] = f;
      heapG[k] = g;
    }

    stampBuf[startTri] = gen;
    distBuf[startTri] = 0;
    prevBuf[startTri] = -1;
    entryXBuf[startTri] = startPt[0];
    entryYBuf[startTri] = startPt[1];
    push(startTri, 0);

    while (heapSize > 0) {
      const i = heapNode[0];
      const g = heapG[0];
      heapSize -= 1;
      if (heapSize > 0) {
        const lastNode = heapNode[heapSize];
        const lastF = heapF[heapSize];
        const lastG = heapG[heapSize];
        let k = 0;
        const half = heapSize >> 1;
        while (k < half) {
          let best = (k << 1) + 1;
          let bf = heapF[best];
          let bg = heapG[best];
          let bn = heapNode[best];
          const right = best + 1;
          if (right < heapSize) {
            const rf = heapF[right];
            const rg = heapG[right];
            const rn = heapNode[right];
            if (rf < bf || (rf === bf && (rg > bg || (rg === bg && rn < bn)))) {
              best = right;
              bf = rf;
              bg = rg;
              bn = rn;
            }
          }
          if (
            lastF < bf ||
            (lastF === bf && (lastG > bg || (lastG === bg && lastNode <= bn)))
          ) {
            break;
          }
          heapNode[k] = bn;
          heapF[k] = bf;
          heapG[k] = bg;
          k = best;
        }
        heapNode[k] = lastNode;
        heapF[k] = lastF;
        heapG[k] = lastG;
      }

      if (stampBuf[i] !== gen || g !== distBuf[i]) continue;
      if (visited >= maxVisited) {
        return { status: 'unreachable', triangles: [], points: [], cost: null, visited };
      }
      visited += 1;

      if (i === endTri) {
        const triPath = [endTri];
        let cur = endTri;
        while (cur !== startTri) {
          cur = prevBuf[cur];
          triPath.push(cur);
        }
        triPath.reverse();

        let points;
        if (smooth) {
          points = funnelSmooth(triangles, triPath, startPt, endPt);
        } else {
          points = [[startPt[0], startPt[1]]];
          for (let m = 0; m < triPath.length - 1; m += 1) {
            const portal = triangles[triPath[m]].portals.get(triPath[m + 1]);
            if (portal && !pointsEqual(points[points.length - 1], portal.midpoint)) {
              points.push([portal.midpoint[0], portal.midpoint[1]]);
            }
          }
          if (!pointsEqual(points[points.length - 1], endPt)) {
            points.push([endPt[0], endPt[1]]);
          }
        }

        let uniformUnitCost = true;
        for (let m = 0; m < triPath.length; m += 1) {
          if (triCosts[triPath[m]] !== 1) {
            uniformUnitCost = false;
            break;
          }
        }

        const cost = uniformUnitCost ? polylineLength(points) : g;
        return { status: 'ok', triangles: triPath, points, cost, visited };
      }

      const curTri = triangles[i];
      const curWeight = triCosts[i];
      const curEx = entryXBuf[i];
      const curEy = entryYBuf[i];
      const neighbors = curTri.neighbors;
      for (let e = 0; e < neighbors.length; e += 1) {
        const next = neighbors[e];
        const nextWeight = triCosts[next];
        if (!(nextWeight > 0)) continue;
        if (edge && !edge(i, next)) continue;

        const portal = curTri.portals.get(next);
        const midX = portal ? portal.midpoint[0] : triangles[next].centroid[0];
        const midY = portal ? portal.midpoint[1] : triangles[next].centroid[1];
        const legToPortal = Math.hypot(midX - curEx, midY - curEy) * curWeight;
        const finalLeg = next === endTri
          ? Math.hypot(endPt[0] - midX, endPt[1] - midY) * nextWeight
          : 0;
        const candidateG = g + legToPortal + finalLeg;
        if (stampBuf[next] !== gen || candidateG < distBuf[next]) {
          stampBuf[next] = gen;
          distBuf[next] = candidateG;
          prevBuf[next] = i;
          entryXBuf[next] = next === endTri ? endPt[0] : midX;
          entryYBuf[next] = next === endTri ? endPt[1] : midY;
          push(next, candidateG);
        }
      }
    }

    return { status: 'unreachable', triangles: [], points: [], cost: null, visited };
  }

  return {
    navMesh,
    triangleCount: n,
    findTriangle,
    getTriangleCost,
    setTriangleCost,
    setTriangleBlocked,
    findPath,
  };
}
