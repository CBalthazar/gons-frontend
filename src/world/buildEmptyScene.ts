import * as THREE from "three";

/** Arena tuning shared by the scene, controls and tests. */
export const WORLD = {
  arenaRadius: 14,
  groundRadius: 20,
  plinthCount: 3,
  plinthRingRadius: 6,
  skyColor: 0xdfe9f5,
  groundColor: 0xe8e4da,
  gridColor: 0xb9c2cc,
  accentColor: 0x008dd5,
} as const;

export interface EmptyScene {
  scene: THREE.Scene;
  ground: THREE.Mesh;
  plinths: THREE.Group[];
  boundary: THREE.Mesh;
}

export interface EmptySceneOptions {
  /** Number of empty plinths (future catalog stands) arranged in a ring. */
  plinthCount?: number;
}

/**
 * Builds the default empty showroom: sky, lights, ground + grid,
 * empty plinths (future catalog stands) and an arena boundary ring.
 * No renderer needed — safe to import in unit tests.
 */
export function buildEmptyScene(options: EmptySceneOptions = {}): EmptyScene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(WORLD.skyColor);
  scene.fog = new THREE.Fog(WORLD.skyColor, 30, 70);

  const hemisphere = new THREE.HemisphereLight(0xffffff, 0x9aa5b1, 0.9);
  scene.add(hemisphere);

  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(8, 14, 6);
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(WORLD.groundRadius, 64),
    new THREE.MeshStandardMaterial({ color: WORLD.groundColor, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.name = "ground";
  scene.add(ground);

  const grid = new THREE.GridHelper(
    WORLD.groundRadius * 2,
    40,
    WORLD.gridColor,
    WORLD.gridColor,
  );
  grid.position.y = 0.01;
  (grid.material as THREE.Material).transparent = true;
  (grid.material as THREE.Material).opacity = 0.5;
  scene.add(grid);

  // Empty plinths: placeholders for future catalog stands / portals.
  const plinthCount = options.plinthCount ?? WORLD.plinthCount;
  const plinths: THREE.Group[] = [];
  for (let i = 0; i < plinthCount; i++) {
    const angle = (i / plinthCount) * Math.PI * 2 - Math.PI / 2;
    const plinth = new THREE.Group();
    plinth.name = `plinth-${i}`;

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.3, 0.9, 32),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
    );
    base.position.y = 0.45;
    plinth.add(base);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.45, 0.05, 12, 48),
      new THREE.MeshStandardMaterial({
        color: WORLD.accentColor,
        emissive: WORLD.accentColor,
        emissiveIntensity: 0.6,
      }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.03;
    plinth.add(ring);

    plinth.position.set(
      Math.cos(angle) * WORLD.plinthRingRadius,
      0,
      Math.sin(angle) * WORLD.plinthRingRadius,
    );
    scene.add(plinth);
    plinths.push(plinth);
  }

  const boundary = new THREE.Mesh(
    new THREE.RingGeometry(WORLD.arenaRadius - 0.15, WORLD.arenaRadius, 64),
    new THREE.MeshBasicMaterial({ color: WORLD.accentColor, side: THREE.DoubleSide }),
  );
  boundary.rotation.x = -Math.PI / 2;
  boundary.position.y = 0.02;
  boundary.name = "boundary";
  scene.add(boundary);

  return { scene, ground, plinths, boundary };
}
