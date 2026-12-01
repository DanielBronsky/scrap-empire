import { useEffect } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { frameBox } from '../../asset-lab/viewer/frameBox';
import { LAYOUT } from '../config';
import type { Actionable, World } from './World';
import { SCENE_LOOK } from './look';

const ISO = new THREE.Vector3(1, 1, 1).normalize();
const FRAME = new THREE.Box3(new THREE.Vector3(...LAYOUT.frame.min), new THREE.Vector3(...LAYOUT.frame.max));
const LOOK = SCENE_LOOK.lighting;

/** Fixed isometric game camera (same framing helper as the Asset Lab demo yard), re-fit on every resize. */
function Rig({ world }: { world: World }) {
  const camera = useThree((s) => s.camera) as THREE.OrthographicCamera;
  const size = useThree((s) => s.size);
  useEffect(() => {
    if (!size.width || !size.height) return;
    frameBox(camera, { target: new THREE.Vector3(), update() {} }, FRAME, ISO, size.width, size.height, 1.02);
    world.camera = camera;
  }, [camera, world, size.width, size.height]);
  useFrame((_, dt) => world.update(Math.min(dt, 0.1)));
  return null;
}

function Environment() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    scene.environment = target.texture;
    scene.environmentIntensity = LOOK.environment;
    gl.toneMapping = LOOK.toneMapping;
    gl.toneMappingExposure = LOOK.exposure;
    return () => {
      scene.environment = null;
      target.dispose();
      room.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return null;
}

function Lights() {
  const r = SCENE_LOOK.shadowRange;
  const [kx, ky, kz] = LOOK.key.dir;
  return (
    <>
      <hemisphereLight args={[LOOK.hemisphere.sky, LOOK.hemisphere.ground, LOOK.hemisphere.intensity]} />
      <directionalLight
        position={[kx * 6, ky * 6, kz * 6]}
        color={LOOK.key.color}
        intensity={LOOK.key.intensity}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-r}
        shadow-camera-right={r}
        shadow-camera-top={r}
        shadow-camera-bottom={-r}
        shadow-camera-near={0.5}
        shadow-camera-far={80}
        shadow-bias={-0.0005}
        shadow-normalBias={0.05}
        shadow-radius={LOOK.shadowRadius}
      />
    </>
  );
}

/** Action of the nearest tagged ancestor. three's Raycaster ignores `visible`, so hidden objects never act. */
function actionOf(o: THREE.Object3D | null, root: THREE.Object3D): Actionable | null {
  let action: Actionable | null = null;
  for (; o && o !== root; o = o.parent) {
    if (!o.visible) return null;
    action ??= (o.userData.action as Actionable | undefined) ?? null;
  }
  return action;
}

/** Mouse and touch go through the same pointer events (R3F raycasting). */
export function GameCanvas({ world, onAction }: { world: World; onAction: (a: Actionable) => void }) {
  // Decide once per tap over ALL hits: a wheel wins over the car body in front of it (generous touch target).
  const down = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const acts = e.intersections.map((i) => actionOf(i.object, world.root)).filter((x): x is Actionable => !!x);
    const a = acts.find((x) => x.kind === 'wheel') ?? acts[0];
    if (a) onAction(a);
  };
  const move = (e: ThreeEvent<PointerEvent>) => {
    if (!actionOf(e.object, world.root)) return;
    e.stopPropagation();
    document.body.style.cursor = 'pointer';
  };
  const clear = () => (document.body.style.cursor = '');
  return (
    <Canvas
      shadows="percentage"
      dpr={[1, 2]}
      orthographic
      camera={{ position: [20, 20, 20], near: 0.1, far: 200 }}
      gl={{ antialias: true }}
      onPointerMissed={clear}
    >
      <color attach="background" args={[SCENE_LOOK.background]} />
      <Rig world={world} />
      <Environment />
      <Lights />
      <primitive object={world.root} onPointerDown={down} onPointerMove={move} onPointerOut={clear} />
    </Canvas>
  );
}
