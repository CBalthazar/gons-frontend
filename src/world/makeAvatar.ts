import * as THREE from "three";

export interface Avatar {
  group: THREE.Group;
  body: THREE.Mesh;
  setColor: (color: string) => void;
}

/**
 * Basic avatar: an ovoid (Y-scaled sphere) with a soft blob shadow.
 * Renderer-free — safe to import in unit tests.
 */
export function createAvatar(color = "#008dd5"): Avatar {
  const group = new THREE.Group();
  group.name = "player-avatar";

  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 32, 24),
    new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.05 }),
  );
  body.scale.set(1, 1.3, 1);
  body.position.y = 0.75;
  body.castShadow = true;
  group.add(body);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.5, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.18 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  function setColor(next: string): void {
    (body.material as THREE.MeshStandardMaterial).color.set(next);
  }

  return { group, body, setColor };
}
