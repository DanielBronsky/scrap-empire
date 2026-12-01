import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { assetUrl, type AssetModel } from '../manifest';
import { useLab, type HierarchyNode } from '../store';
import { LookSet, type MaterialSlot } from '../styling/lookSet';
import { geometryStats, loadModel, type LoadedObject } from './loadModel';

const DEG = Math.PI / 180;

interface Stage extends LoadedObject {
  looks: LookSet;
}

/** Copies sampling/transform settings so an alternative atlas maps exactly like the original. */
function matchTexture(tex: THREE.Texture, like: THREE.Texture) {
  tex.flipY = like.flipY;
  tex.colorSpace = like.colorSpace;
  tex.wrapS = like.wrapS;
  tex.wrapT = like.wrapT;
  tex.magFilter = like.magFilter;
  tex.minFilter = like.minFilter;
  tex.generateMipmaps = like.generateMipmaps;
  tex.channel = like.channel;
  tex.offset.copy(like.offset);
  tex.repeat.copy(like.repeat);
  tex.rotation = like.rotation;
  tex.center.copy(like.center);
  tex.needsUpdate = true;
}

/** Loads the selected model, centers it on the ground and applies edits from the store. */
export function ModelStage({ model }: { model: AssetModel }) {
  const [stage, setStage] = useState<Stage | null>(null);
  const info = useLab((s) => s.loaded);
  const scale = useLab((s) => s.scale);
  const rotation = useLab((s) => s.rotation);
  const overrides = useLab((s) => s.overrides);
  const hidden = useLab((s) => s.hidden);
  const animation = useLab((s) => s.animation);
  const atlas = useLab((s) => s.atlas);
  const look = useLab((s) => s.view.look);

  const lift = useRef<THREE.Group>(null);
  const transform = useRef<THREE.Group>(null);

  // Load on demand; ignore results of superseded loads.
  useEffect(() => {
    let cancelled = false;
    const { setLoading, setError, setLoaded: publish } = useLab.getState();
    setLoading();
    setStage(null);
    loadModel(assetUrl(model.path), model.preferredFormat)
      .then((res) => {
        const looks = new LookSet();
        looks.add(res.object, model.library);
        if (cancelled) return looks.dispose();
        const { object } = res;
        object.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
        });
        const box = new THREE.Box3().setFromObject(object);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        object.position.sub(center);
        const hierarchy: HierarchyNode[] = [];
        const walk = (o: THREE.Object3D, depth: number) => {
          hierarchy.push({ uuid: o.uuid, name: o.name, type: o.type, depth });
          o.children.forEach((c) => walk(c, depth + 1));
        };
        object.children.forEach((c) => walk(c, 0));
        setStage({ ...res, looks });
        publish({
          modelId: model.id,
          slots: [...looks.slots.values()],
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

  // Rotation/scale around the model center, then lift so it rests on the ground.
  useLayoutEffect(() => {
    if (!transform.current || !lift.current || !stage) return;
    transform.current.scale.setScalar(scale);
    transform.current.rotation.set(rotation[0] * DEG, rotation[1] * DEG, rotation[2] * DEG);
    lift.current.position.y = 0;
    lift.current.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(transform.current);
    lift.current.position.y = -box.min.y;
  }, [stage, scale, rotation]);

  // Original ↔ styled materials, then user edits on top of the active set.
  useEffect(() => {
    if (!stage || !info) return;
    stage.looks.apply(look);
    const write = (m: THREE.Material, snap: MaterialSlot['snapOriginal'], o: (typeof overrides)[string] = {}) => {
      const std = m as THREE.MeshStandardMaterial;
      if (snap.color !== null) std.color.set(o.color ?? snap.color);
      if (snap.metalness !== null) std.metalness = o.metalness ?? snap.metalness;
      if (snap.roughness !== null) std.roughness = o.roughness ?? snap.roughness;
    };
    for (const slot of info.slots) {
      const styled = look === 'styled';
      write(slot.original, slot.snapOriginal, styled ? undefined : overrides[slot.id]);
      write(slot.styled, slot.snapStyled, styled ? overrides[slot.id] : undefined);
    }
  }, [stage, info, overrides, look]);

  // Alternative atlas shipped by the pack author (e.g. Kenney variation-a.png). Files stay untouched.
  useEffect(() => {
    if (!stage || !info || !atlas) return;
    const atlased = info.slots.filter((s) => (s.original as THREE.MeshStandardMaterial).map);
    if (!atlased.length) return;
    const originalMaps = new Map(atlased.map((s) => [s.id, (s.original as THREE.MeshStandardMaterial).map!]));
    let tex: THREE.Texture | null = null;
    let cancelled = false;
    new THREE.TextureLoader().loadAsync(assetUrl(atlas)).then((t) => {
      if (cancelled) return t.dispose();
      tex = t;
      matchTexture(t, originalMaps.values().next().value!);
      for (const s of atlased) (s.original as THREE.MeshStandardMaterial).map = s.styled.map = t;
    });
    return () => {
      cancelled = true;
      for (const s of atlased) (s.original as THREE.MeshStandardMaterial).map = s.styled.map = originalMaps.get(s.id)!;
      tex?.dispose();
    };
  }, [stage, info, atlas]);

  // Free GPU memory (geometry, both material sets, textures) once the model leaves the scene.
  // Declared after the atlas effect: React runs cleanups in order, so original maps are restored first.
  useEffect(() => {
    if (!stage) return;
    return () => stage.looks.dispose();
  }, [stage]);

  // Component visibility.
  useEffect(() => {
    stage?.object.traverse((o) => {
      if (o !== stage.object) o.visible = !hidden[o.uuid];
    });
  }, [stage, hidden]);

  // Animation playback.
  const mixer = useMemo(() => (stage ? new THREE.AnimationMixer(stage.object) : null), [stage]);
  useEffect(() => {
    if (!mixer || !stage) return;
    const clip = stage.clips.find((c) => c.name === animation);
    if (!clip) return;
    // Remember the rest pose so stopping returns the model to its original state.
    const rest: [THREE.Object3D, THREE.Vector3, THREE.Quaternion, THREE.Vector3][] = [];
    stage.object.traverse((o) => rest.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]));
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
  }, [mixer, stage, animation]);
  useEffect(() => () => mixer?.uncacheRoot(mixer.getRoot()), [mixer]);
  useFrame((_, dt) => mixer?.update(dt));

  if (!stage) return null;
  return (
    <group ref={lift}>
      <group ref={transform}>
        <primitive object={stage.object} />
      </group>
    </group>
  );
}
