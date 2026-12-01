import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { assetUrl, type AssetModel } from '../manifest';
import { useLab, type HierarchyNode } from '../store';
import { collectMaterials, disposeObject, geometryStats, loadModel, snapshotMaterial, type LoadedObject } from './loadModel';

const DEG = Math.PI / 180;

/** Loads the selected model, centers it on the ground and applies edits from the store. */
export function ModelStage({ model }: { model: AssetModel }) {
  const [loaded, setLoaded] = useState<LoadedObject | null>(null);
  const info = useLab((s) => s.loaded);
  const scale = useLab((s) => s.scale);
  const rotation = useLab((s) => s.rotation);
  const overrides = useLab((s) => s.overrides);
  const hidden = useLab((s) => s.hidden);
  const animation = useLab((s) => s.animation);

  const lift = useRef<THREE.Group>(null);
  const transform = useRef<THREE.Group>(null);

  // Load on demand; ignore results of superseded loads.
  useEffect(() => {
    let cancelled = false;
    const { setLoading, setError, setLoaded: publish } = useLab.getState();
    setLoading();
    setLoaded(null);
    loadModel(assetUrl(model.path), model.preferredFormat)
      .then((res) => {
        if (cancelled) return disposeObject(res.object);
        const { object } = res;
        object.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
        });
        // Center on X/Z around the origin.
        const box = new THREE.Box3().setFromObject(object);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        object.position.sub(center);
        const materials = collectMaterials(object);
        const hierarchy: HierarchyNode[] = [];
        const walk = (o: THREE.Object3D, depth: number) => {
          hierarchy.push({ uuid: o.uuid, name: o.name, type: o.type, depth });
          o.children.forEach((c) => walk(c, depth + 1));
        };
        object.children.forEach((c) => walk(c, 0));
        setLoaded(res);
        publish({
          modelId: model.id,
          materials,
          originals: new Map(materials.map((m) => [m.uuid, snapshotMaterial(m)])),
          hierarchy,
          animations: res.clips.map((c) => c.name),
          ...geometryStats(object),
          size: size.toArray(),
          radius: Math.max(size.length() / 2, 0.001),
        });
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      cancelled = true;
    };
  }, [model]);

  // Free GPU memory once an object leaves the scene.
  useEffect(() => {
    if (!loaded) return;
    return () => disposeObject(loaded.object);
  }, [loaded]);

  // Rotation/scale around the model center, then lift so it rests on the ground.
  useLayoutEffect(() => {
    if (!transform.current || !lift.current || !loaded) return;
    transform.current.scale.setScalar(scale);
    transform.current.rotation.set(rotation[0] * DEG, rotation[1] * DEG, rotation[2] * DEG);
    lift.current.position.y = 0;
    lift.current.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(transform.current);
    lift.current.position.y = -box.min.y;
  }, [loaded, scale, rotation]);

  // Material edits: override ?? original snapshot.
  useEffect(() => {
    if (!info) return;
    for (const m of info.materials) {
      const orig = info.originals.get(m.uuid)!;
      const o = overrides[m.uuid] ?? {};
      const std = m as THREE.MeshStandardMaterial;
      if (orig.color !== null) std.color.set(o.color ?? orig.color);
      if (orig.metalness !== null) std.metalness = o.metalness ?? orig.metalness;
      if (orig.roughness !== null) std.roughness = o.roughness ?? orig.roughness;
    }
  }, [info, overrides]);

  // Component visibility.
  useEffect(() => {
    loaded?.object.traverse((o) => {
      if (o !== loaded.object) o.visible = !hidden[o.uuid];
    });
  }, [loaded, hidden]);

  // Animation playback.
  const mixer = useMemo(() => (loaded ? new THREE.AnimationMixer(loaded.object) : null), [loaded]);
  useEffect(() => {
    if (!mixer || !loaded) return;
    const clip = loaded.clips.find((c) => c.name === animation);
    if (!clip) return;
    // Remember the rest pose so stopping returns the model to its original state.
    const rest: [THREE.Object3D, THREE.Vector3, THREE.Quaternion, THREE.Vector3][] = [];
    loaded.object.traverse((o) => rest.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]));
    mixer.clipAction(clip).reset().play();
    return () => {
      mixer.stopAllAction();
      mixer.uncacheClip(clip);
      for (const [o, p, q, s] of rest) {
        o.position.copy(p);
        o.quaternion.copy(q);
        o.scale.copy(s);
      }
    };
  }, [mixer, loaded, animation]);
  useEffect(() => () => mixer?.uncacheRoot(mixer.getRoot()), [mixer]);
  useFrame((_, dt) => mixer?.update(dt));

  if (!loaded) return null;
  return (
    <group ref={lift}>
      <group ref={transform}>
        <primitive object={loaded.object} />
      </group>
    </group>
  );
}
