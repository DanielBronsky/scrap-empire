import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { assetUrl, modelById } from '../manifest';
import { useLab } from '../store';
import { LookSet } from '../styling/lookSet';
import { loadModel } from '../viewer/loadModel';
import { YARD_PADS, YARD_PLACEMENTS } from './yardLayout';

const DEG = Math.PI / 180;

interface Template {
  /** Wrapper whose origin is the model's bottom-centre, long side along X. */
  root: THREE.Group;
  size: THREE.Vector3;
}

/** Loads each referenced model once and returns a bottom-centred template for cloning. */
async function loadTemplate(id: string): Promise<Template> {
  const model = modelById.get(id)!;
  const { object } = await loadModel(assetUrl(model.path), model.preferredFormat);
  const box = new THREE.Box3().setFromObject(object);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  object.position.set(-center.x, -box.min.y, -center.z);
  const inner = new THREE.Group();
  inner.add(object);
  // Normalise orientation so `length` always measures along X.
  if (size.z > size.x) {
    inner.rotation.y = Math.PI / 2;
    size.set(size.z, size.y, size.x);
  }
  const root = new THREE.Group();
  root.add(inner);
  return { root, size };
}

function buildYard(templates: Map<string, Template>, looks: LookSet) {
  const yard = new THREE.Group();
  const boxes: THREE.Box3[] = [];
  for (const p of YARD_PLACEMENTS) {
    const t = templates.get(p.model)!;
    const inst = t.root.clone(true); // shares geometry + materials with the template
    const s = p.height ? p.height / t.size.y : (p.length ?? Math.max(t.size.x, t.size.z)) / t.size.x;
    inst.scale.setScalar(s);
    inst.rotation.y = (p.rot ?? 0) * DEG;
    inst.position.set(p.x, p.on !== undefined ? boxes[p.on].max.y : 0, p.z);
    inst.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
    });
    yard.add(inst);
    inst.updateMatrixWorld(true);
    boxes.push(new THREE.Box3().setFromObject(inst));
    looks.add(inst, modelById.get(p.model)!.library);
  }
  return yard;
}

export function YardScene() {
  const [yard, setYard] = useState<{ group: THREE.Group; looks: LookSet } | null>(null);
  const look = useLab((s) => s.view.look);

  useEffect(() => {
    let cancelled = false;
    const ids = [...new Set(YARD_PLACEMENTS.map((p) => p.model))];
    useLab.setState({ loading: true, error: null });
    Promise.all(ids.map(async (id) => [id, await loadTemplate(id)] as const))
      .then((entries) => {
        const looks = new LookSet();
        const group = buildYard(new Map(entries), looks);
        if (cancelled) return looks.dispose();
        let triangles = 0;
        group.traverse((o) => {
          const g = (o as THREE.Mesh).geometry;
          if (g) triangles += Math.floor((g.index?.count ?? g.attributes.position.count) / 3);
        });
        setYard({ group, looks });
        useLab.setState({
          loading: false,
          yardStats: { models: ids.length, instances: YARD_PLACEMENTS.length, triangles, materials: looks.slots.size },
        });
      })
      .catch((e: unknown) => {
        if (!cancelled) useLab.setState({ loading: false, error: e instanceof Error ? e.message : String(e) });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!yard) return;
    return () => {
      yard.looks.dispose();
      useLab.setState({ yardStats: null });
    };
  }, [yard]);

  useEffect(() => {
    yard?.looks.apply(look);
  }, [yard, look]);

  return (
    <>
      {YARD_PADS.map((p, i) => (
        <mesh key={i} rotation-x={-Math.PI / 2} position={[p.rect[0], p.y, p.rect[1]]} receiveShadow>
          <planeGeometry args={[p.rect[2], p.rect[3]]} />
          <meshStandardMaterial color={p.color} roughness={0.95} metalness={0} />
        </mesh>
      ))}
      {yard && <primitive object={yard.group} />}
    </>
  );
}
