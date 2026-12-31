import * as THREE from "three";

/**
 * Splits instances into square cells of the ground, `size` metres across, so that each cell can be
 * drawn as its own batch: what is off screen or far off is then skipped a cell at a time.
 */
export function byCell(places: THREE.Matrix4[], size: number) {
  const cells = new Map<string, { z: number; list: THREE.Matrix4[] }>();
  for (const m of places) {
    const col = Math.floor(m.elements[12] / size),
      row = Math.floor(m.elements[14] / size),
      key = `${col},${row}`;
    let cell = cells.get(key);
    if (!cell) cells.set(key, (cell = { z: (row + 0.5) * size, list: [] }));
    cell.list.push(m);
  }
  return cells;
}

/**
 * One batch of the model for each cell that has any of `places`, each with a sphere round its own
 * instances for Three.js to cull by. `part` is where this mesh sits inside its model.
 */
export function cellMeshes(
  geometry: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
  places: THREE.Matrix4[],
  size: number,
  part?: THREE.Matrix4,
) {
  return [...byCell(places, size).values()].map(({ z, list }) => {
    const im = new THREE.InstancedMesh(geometry, material, list.length),
      m = new THREE.Matrix4();
    list.forEach((p, i) =>
      im.setMatrixAt(i, part ? m.multiplyMatrices(p, part) : p),
    );
    im.computeBoundingSphere();
    im.receiveShadow = true;
    return { z, im };
  });
}
