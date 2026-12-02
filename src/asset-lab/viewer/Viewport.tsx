import { useEffect, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { Grid, OrbitControls, OrthographicCamera, PerspectiveCamera } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { modelById } from '../manifest';
import { useLab, type CameraPreset } from '../store';
import { YARD_FRAME, YARD_RADIUS } from '../yard/yardLayout';
import { setDevThree } from '../devHooks';
import { YardScene } from '../yard/YardScene';
import { LIGHTING_PRESETS } from './lighting';
import { ModelStage } from './ModelStage';
import { frameBox, type FrameTarget } from './frameBox';

const FOV = 40;
const PRESET_DIRS: Record<Exclude<CameraPreset, 'fit'>, THREE.Vector3> = {
  iso: new THREE.Vector3(1, 1, 1).normalize(), // 35.26° elevation, 45° azimuth
  front: new THREE.Vector3(0, 0.15, 1).normalize(),
  side: new THREE.Vector3(1, 0.15, 0).normalize(),
  top: new THREE.Vector3(0, 1, 0.0001).normalize(),
};
/** The subset of OrbitControls the rig needs (drei registers it via makeDefault). */
interface OrbitLike extends THREE.EventDispatcher<{ change: object }>, FrameTarget {}

const DEFAULT_DIR = new THREE.Vector3(1.2, 0.9, 1.6).normalize();

/** Source units → displayed units: metadata normalization (if on) × preview multiplier. */
function useDisplayScale() {
  return useLab((s) => (s.normalized && s.loaded ? s.loaded.normalization.scale : 1) * s.scale);
}

/** Effective scene size: the demo yard, or the model after normalization + user scale. */
function useModelRadius() {
  const radius = useLab((s) => s.loaded?.radius ?? 1);
  const k = useDisplayScale();
  const yard = useLab((s) => s.mode === 'yard');
  return yard ? YARD_RADIUS : radius * k;
}

/** Positions the active camera for presets, camera-type switches and newly loaded models. */
function CameraRig() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const controls = useThree((s) => s.controls) as unknown as OrbitLike | null;
  const request = useLab((s) => s.cameraRequest);
  const yard = useLab((s) => s.mode === 'yard');
  const k = useDisplayScale();
  const sizeY = useLab((s) => s.loaded?.size[1] ?? 1) * k;
  const radius = useModelRadius();
  const lastDir = useRef(DEFAULT_DIR.clone());
  const handled = useRef(-1);

  useEffect(() => {
    if (!controls) return;
    const isNewRequest = handled.current !== request.n;
    handled.current = request.n;
    // The demo yard is a fixed game view: same framing on every entry, independent of navigation.
    if (yard && (camera as THREE.OrthographicCamera).isOrthographicCamera) {
      frameBox(camera as THREE.OrthographicCamera, controls, YARD_FRAME, PRESET_DIRS.iso, size.width, size.height);
      return;
    }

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

  // Yard: re-fit after the canvas is resized so the whole yard stays visible (resets pan/zoom).
  useEffect(() => {
    if (!controls || !yard || !(camera as THREE.OrthographicCamera).isOrthographicCamera || !size.width) return;
    frameBox(camera as THREE.OrthographicCamera, controls, YARD_FRAME, PRESET_DIRS.iso, size.width, size.height);
  }, [camera, controls, yard, size.width, size.height]);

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
  const lighting = useLab((s) => s.view.lighting);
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
  // Dev-only hooks for automated checks (scripts/verify-lab.mjs).
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as OrbitLike | null;
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    setDevThree({ gl, scene, camera, controls });
    return () => setDevThree(null);
  }, [gl, scene, camera, controls]);
  useEffect(() => {
    const p = LIGHTING_PRESETS[lighting];
    scene.environmentIntensity = p.environment * envLight;
    gl.toneMapping = p.toneMapping;
    gl.toneMappingExposure = p.exposure;
  }, [gl, scene, envLight, lighting]);
  return null;
}

function Lights() {
  const view = useLab((s) => s.view);
  const preset = LIGHTING_PRESETS[view.lighting];
  const r = Math.max(useModelRadius(), 0.5);
  const light = useRef<THREE.DirectionalLight>(null);

  useEffect(() => {
    const l = light.current;
    if (!l) return;
    const cam = l.shadow.camera;
    cam.left = cam.bottom = -r * 1.6;
    cam.right = cam.top = r * 1.6;
    cam.near = 0.01;
    cam.far = r * 14;
    cam.updateProjectionMatrix();
    l.shadow.mapSize.set(view.shadowQuality, view.shadowQuality);
    l.shadow.map?.dispose();
    l.shadow.map = null;
    l.shadow.intensity = view.shadowIntensity;
    l.shadow.radius = preset.shadowRadius;
    l.shadow.bias = -0.0005;
    l.shadow.normalBias = r * 0.004;
  }, [r, view.shadowQuality, view.shadowIntensity, preset]);

  const [kx, ky, kz] = preset.key.dir;
  return (
    <>
      <hemisphereLight args={[preset.hemisphere.sky, preset.hemisphere.ground, preset.hemisphere.intensity * view.keyLight]} />
      <directionalLight
        ref={light}
        position={[r * kx, r * ky, r * kz]}
        color={preset.key.color}
        intensity={preset.key.intensity * view.keyLight}
        castShadow={view.shadows}
      />
      {preset.rim && (
        <directionalLight
          position={preset.rim.dir.map((v) => v * r) as [number, number, number]}
          color={preset.rim.color}
          intensity={preset.rim.intensity * view.keyLight}
        />
      )}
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
  const mode = useLab((s) => s.mode);
  const cameraMode = useLab((s) => s.cameraMode);
  const background = useLab((s) => s.view.background);
  const model = selectedId && mode === 'lab' ? modelById.get(selectedId) : undefined;

  // PCF + per-preset shadow.radius = soft shadows (PCFSoftShadowMap was removed from three).
  return (
    <Canvas shadows="percentage" dpr={[1, 2]} gl={{ antialias: true, preserveDrawingBuffer: false }}>
      <color attach="background" args={[background]} />
      {cameraMode === 'perspective' ? (
        <PerspectiveCamera makeDefault fov={FOV} position={[3, 2.5, 4]} />
      ) : (
        <OrthographicCamera makeDefault position={[3, 2.5, 4]} />
      )}
      {/* Yard = fixed isometric game view: zoom + pan only. */}
      <OrbitControls makeDefault enableDamping dampingFactor={0.12} enableRotate={mode !== 'yard'} />
      <CameraRig />
      <StudioEnvironment />
      <Lights />
      {mode === 'yard' ? (
        <YardScene />
      ) : (
        <>
          <Floor />
          {model && <ModelStage key={model.id} model={model} />}
        </>
      )}
    </Canvas>
  );
}
