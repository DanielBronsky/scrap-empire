import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { gameStore } from '../state/store';
import { applyView, desiredView, gesture, hudAvail, TOUCH_RADIUS, type Focus, type View } from './camera';
import type { Actionable, World } from './World';
import { SCENE_LOOK } from './look';
import { installDevInspector } from './devInspector';

const LOOK = SCENE_LOOK.lighting;
/** Seconds-ish time constant of the portrait focus move. */
const EASE_RATE = 5;

/** Last applied view (dev/test readout: `__game.view()`). */
export const cameraView: { focus: Focus | null; zoom: number; target: [number, number, number]; moving: boolean } = { focus: null, zoom: 0, target: [0, 0, 0], moving: false };

/**
 * Fixed isometric game camera, framed into the area between the HUD panels every frame. Canvas size changes
 * (resize, rotation, iframe) snap to the new frame; focus changes between stages ease, and wait while a pointer
 * is down. Rendering only — game state, saves and running animations are untouched.
 */
function Rig({ world, onReady }: { world: World; onReady?: (firstFrameMs: number) => void }) {
  const camera = useThree((s) => s.camera) as THREE.OrthographicCamera;
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const cur = useRef<{ view: View; w: number; h: number } | null>(null);
  const firstFrame = useRef<number | null>(null);
  const readyFired = useRef(false);
  useEffect(() => {
    world.renderer = gl;
    world.camera = camera;
  }, [gl, camera, world]);
  useEffect(() => gesture.install(), []);
  useFrame((_, dt) => {
    dt = Math.min(dt, 0.1);
    // Task 014: the render pass runs right after these callbacks in the same task, so a microtask queued here
    // runs after the frame was drawn. Controls ready = a framed frame drawn while the picker is bound.
    if (firstFrame.current === null) queueMicrotask(() => (firstFrame.current ??= performance.now()));
    world.update(dt);
    const { width: w, height: h } = size;
    if (!w || !h) return;
    const want = desiredView(world, gameStore.getState(), hudAvail(gl.domElement), w, h);
    const c = cur.current;
    let moving = false;
    if (!c || c.w !== w || c.h !== h) cur.current = { view: { target: want.target.clone(), zoom: want.zoom }, w, h };
    else if (!gesture.active) {
      const k = 1 - Math.exp(-dt * EASE_RATE);
      const v = c.view;
      moving = v.target.distanceTo(want.target) > 0.01 || Math.abs(v.zoom - want.zoom) > 0.05;
      if (moving) {
        v.target.lerp(want.target, k);
        v.zoom += (want.zoom - v.zoom) * k;
      } else {
        v.target.copy(want.target);
        v.zoom = want.zoom;
      }
    } else moving = true;
    const v = cur.current!.view;
    applyView(camera, v);
    Object.assign(cameraView, { focus: want.focus, zoom: v.zoom, target: v.target.toArray(), moving });
    if (!readyFired.current && world.inputBound && onReady) {
      readyFired.current = true;
      queueMicrotask(() => onReady(firstFrame.current ?? performance.now()));
    }
  }, -1); // before the default render pass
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

/**
 * One decision per primary pointer-down (mouse and touch alike): a wheel tap target (screen space, ≥ 44 px,
 * nearest centre wins) beats anything behind it; otherwise the first tagged object under the ray. Decor is inert.
 */
function Picker({ world, onAction }: { world: World; onAction: (a: Actionable) => void }) {
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    const el = gl.domElement;
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const pick = (e: PointerEvent): Actionable | null => {
      const wheel = world.wheelAt(e.clientX, e.clientY, el, TOUCH_RADIUS);
      if (wheel) return { kind: 'wheel', wheel };
      const r = el.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      for (const h of ray.intersectObject(world.root, true)) {
        const a = actionOf(h.object, world.root);
        if (a && a.kind !== 'wheel') return a; // wheels are decided in screen space above
      }
      return null;
    };
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      if (import.meta.env.DEV && e.altKey) return; // Alt+click = dev inspector
      const a = pick(e);
      if (a) onAction(a);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') el.style.cursor = pick(e) ? 'pointer' : '';
    };
    const leave = () => (el.style.cursor = '');
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    world.inputBound = true;
    const uninspect = import.meta.env.DEV ? installDevInspector(world, el, camera) : null;
    return () => {
      uninspect?.();
      world.inputBound = false;
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    };
  }, [gl, camera, world, onAction]);
  return null;
}

export function GameCanvas({ world, onAction, onReady }: { world: World; onAction: (a: Actionable) => void; onReady?: (firstFrameMs: number) => void }) {
  return (
    <Canvas shadows="percentage" dpr={[1, 2]} orthographic camera={{ position: [20, 20, 20], near: 0.1, far: 200 }} gl={{ antialias: true }}>
      <color attach="background" args={[SCENE_LOOK.background]} />
      <Rig world={world} onReady={onReady} />
      <Picker world={world} onAction={onAction} />
      <Environment />
      <Lights />
      <primitive object={world.root} />
    </Canvas>
  );
}
