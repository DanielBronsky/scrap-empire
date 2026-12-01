import { useEffect, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Grid, OrbitControls, OrthographicCamera, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { modelById } from '../manifest';
import { useLab, type CameraPreset } from '../store';
import { ModelStage } from './ModelStage';

const FOV = 40;
const PRESET_DIRS: Record<Exclude<CameraPreset, 'fit'>, THREE.Vector3> = {
  iso: new THREE.Vector3(1, 1, 1).normalize(), // 35.26° elevation, 45° azimuth
  front: new THREE.Vector3(0, 0.15, 1).normalize(),
  side: new THREE.Vector3(1, 0.15, 0).normalize(),
  top: new THREE.Vector3(0, 1, 0.0001).normalize(),
};
/** The subset of OrbitControls the rig needs (drei registers it via makeDefault). */
interface OrbitLike extends THREE.EventDispatcher<{ change: object }> {
  target: THREE.Vector3;
  update(): void;
}

const DEFAULT_DIR = new THREE.Vector3(1.2, 0.9, 1.6).normalize();

/** Effective size of the model after user scale. */
function useModelRadius() {
  const radius = useLab((s) => s.loaded?.radius ?? 1);
  const scale = useLab((s) => s.scale);
  return radius * scale;
}

/** Positions the active camera for presets, camera-type switches and newly loaded models. */
function CameraRig() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as unknown as OrbitLike | null;
  const request = useLab((s) => s.cameraRequest);
  const sizeY = useLab((s) => (s.loaded?.size[1] ?? 1) * s.scale);
  const radius = useModelRadius();
  const lastDir = useRef(DEFAULT_DIR.clone());
  const handled = useRef(-1);

  useEffect(() => {
    if (!controls) return;
    const isNewRequest = handled.current !== request.n;
    handled.current = request.n;

    let dir: THREE.Vector3;
    if (isNewRequest && request.preset !== 'fit') dir = PRESET_DIRS[request.preset].clone();
    else if (isNewRequest) dir = DEFAULT_DIR.clone();
    else dir = lastDir.current.clone(); // camera type switched: keep the current view direction

    const target = new THREE.Vector3(0, Math.min(sizeY / 2, radius), 0);
    const r = Math.max(radius, 0.05);
    if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      const dist = (r / Math.sin((FOV / 2) * THREE.MathUtils.DEG2RAD)) * 1.15;
      camera.position.copy(target).addScaledVector(dir, dist);
      camera.near = dist / 200;
      camera.far = dist * 200;
    } else {
      const cam = camera as THREE.OrthographicCamera;
      cam.position.copy(target).addScaledVector(dir, r * 20);
      cam.near = 0.01;
      cam.far = r * 60;
      cam.zoom = Math.min(size.width, size.height) / (r * 2.3);
    }
    camera.updateProjectionMatrix();
    controls.target.copy(target);
    controls.update();
    // Intentionally re-run only on explicit triggers (camera swap, controls ready, new request).
  }, [camera, controls, request.n]);

  // Track the user's orbit direction so switching cameras keeps the view.
  useEffect(() => {
    if (!controls) return;
    const onChange = () => lastDir.current.copy(camera.position).sub(controls.target).normalize();
    controls.addEventListener('change', onChange);
    return () => controls.removeEventListener('change', onChange);
  }, [camera, controls]);

  return null;
}

/** Local studio environment for PBR reflections (no network HDRIs). */
function StudioEnvironment() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const envLight = useLab((s) => s.view.envLight);
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const target = pmrem.fromScene(room, 0.04);
    scene.environment = target.texture;
    return () => {
      scene.environment = null;
      target.dispose();
      room.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  useEffect(() => {
    scene.environmentIntensity = envLight;
  }, [scene, envLight]);
  return null;
}

function Lights() {
  const view = useLab((s) => s.view);
  const r = Math.max(useModelRadius(), 0.5);
  const light = useRef<THREE.DirectionalLight>(null);

  useEffect(() => {
    const l = light.current;
    if (!l) return;
    const cam = l.shadow.camera;
    cam.left = cam.bottom = -r * 1.6;
    cam.right = cam.top = r * 1.6;
    cam.near = 0.01;
    cam.far = r * 12;
    cam.updateProjectionMatrix();
    l.shadow.mapSize.set(view.shadowQuality, view.shadowQuality);
    l.shadow.map?.dispose();
    l.shadow.map = null;
    l.shadow.intensity = view.shadowIntensity;
    l.shadow.bias = -0.0005;
    l.shadow.normalBias = r * 0.01;
  }, [r, view.shadowQuality, view.shadowIntensity]);

  return (
    <>
      <hemisphereLight args={['#ffffff', '#3a3530', 0.35]} />
      <directionalLight
        ref={light}
        position={[r * 2.5, r * 4, r * 1.8]}
        intensity={view.keyLight}
        castShadow={view.shadows}
      />
    </>
  );
}

/** Grid step as a power of ten that suits the model size (Kenney ≈ 1 unit, FBX packs are in cm). */
function gridStep(r: number) {
  return 10 ** Math.max(0, Math.floor(Math.log10(r / 5)));
}

function Floor() {
  const { grid, ground, background } = useLab((s) => s.view);
  const r = Math.max(useModelRadius(), 1);
  const step = gridStep(r);
  const groundColor = new THREE.Color(background).offsetHSL(0, 0, 0.04);
  return (
    <>
      {ground && (
        <mesh rotation-x={-Math.PI / 2} position-y={-r * 0.002} receiveShadow>
          <circleGeometry args={[r * 40, 64]} />
          {/* polygonOffset keeps the ground behind the grid at any scale (no z-fighting) */}
          <meshStandardMaterial color={groundColor} roughness={0.95} metalness={0} polygonOffset polygonOffsetFactor={2} polygonOffsetUnits={2} />
        </mesh>
      )}
      {grid && (
        <Grid
          infiniteGrid
          cellSize={step}
          sectionSize={step * 10}
          cellColor="#3b3f45"
          sectionColor="#c96a1b"
          cellThickness={0.6}
          sectionThickness={1}
          fadeDistance={r * 30}
          fadeStrength={1.5}
          position-y={r * 0.0005}
        />
      )}
    </>
  );
}

export function Viewport() {
  const selectedId = useLab((s) => s.selectedId);
  const cameraMode = useLab((s) => s.cameraMode);
  const background = useLab((s) => s.view.background);
  const model = selectedId ? modelById.get(selectedId) : undefined;

  return (
    <Canvas shadows dpr={[1, 2]} gl={{ antialias: true, preserveDrawingBuffer: false }}>
      <color attach="background" args={[background]} />
      {cameraMode === 'perspective' ? (
        <PerspectiveCamera makeDefault fov={FOV} position={[3, 2.5, 4]} />
      ) : (
        <OrthographicCamera makeDefault position={[3, 2.5, 4]} />
      )}
      <OrbitControls makeDefault enableDamping dampingFactor={0.12} />
      <CameraRig />
      <StudioEnvironment />
      <Lights />
      <Floor />
      {model && <ModelStage key={model.id} model={model} />}
    </Canvas>
  );
}
