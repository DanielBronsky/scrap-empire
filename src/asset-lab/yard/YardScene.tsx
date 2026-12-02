import { useEffect, useMemo, useState } from 'react';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as THREE from 'three';
import { assetUrl, modelById } from '../manifest';
import { useLab } from '../store';
import { LookSet } from '../styling/lookSet';
import { loadModel } from '../viewer/loadModel';
import { findAtlas, loadAtlas } from '../viewer/atlas';
import { normalize, type Vec3 } from '../../assets/scale';
import { defaultVariant, findVariant } from '../../assets/atlasVariants';
import { YARD_LINES, YARD_PADS, YARD_PLACEMENTS, type Placement, type Rect } from './yardLayout';

const DEG = Math.PI / 180;

interface Template {
  /** Wrapper whose origin is the model's bottom-centre, in metres (scale metadata applied). */
  root: THREE.Group;
  library: string;
  /** Pack atlas of the model (for configuring derived atlases), if any. */
  atlas: THREE.Texture | null;
}

/** Loads each referenced model once and normalizes it with the shared scale metadata. */
async function loadTemplate(id: string): Promise<Template> {
  const model = modelById.get(id)!;
  const { object } = await loadModel(assetUrl(model.path), model.preferredFormat);
  const box = new THREE.Box3().setFromObject(object);
  const n = normalize(id, model.library, {
    size: box.getSize(new THREE.Vector3()).toArray() as Vec3,
    min: box.min.toArray() as Vec3,
    center: box.getCenter(new THREE.Vector3()).toArray() as Vec3,
  });
  const inner = new THREE.Group();
  inner.scale.setScalar(n.scale);
  inner.add(object);
  const rotated = new THREE.Group();
  rotated.rotation.y = n.rotationY * DEG;
  rotated.add(inner);
  // offset is expressed after scale + rotation
  rotated.position.set(...n.offset);
  const root = new THREE.Group();
  root.add(rotated);
  return { root, library: model.library, atlas: findAtlas(object) };
}

const variantOf = (p: Placement, library: string) => p.atlas ?? defaultVariant(p.model, library);

function buildYard(templates: Map<string, Template>, atlases: Map<string, THREE.Texture>, looks: LookSet) {
  const yard = new THREE.Group();
  yard.name = 'yard';
  const boxes: THREE.Box3[] = [];
  for (const p of YARD_PLACEMENTS) {
    const t = templates.get(p.model)!;
    const inst = t.root.clone(true); // shares geometry + materials with the template
    inst.name = p.name ?? '';
    inst.rotation.set(0, (p.rot ?? 0) * DEG, (p.tilt ?? 0) * DEG, 'YZX');
    const base = p.on !== undefined ? boxes[p.on].max.y : 0;
    inst.position.set(p.x, base, p.z);
    inst.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
    });
    yard.add(inst);
    // Re-ground after rotation (a tilt moves the bottom away from the template's ground offset).
    inst.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(inst);
    inst.position.y += base - box.min.y;
    inst.updateMatrixWorld(true);
    boxes.push(box.translate(new THREE.Vector3(0, base - box.min.y, 0)));
    const variant = findVariant(t.library, variantOf(p, t.library));
    looks.add(inst, t.library, variant ? atlases.get(variant.file) ?? null : null);
  }
  return yard;
}

function Flat({ r }: { r: Rect }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[r.rect[0], r.y, r.rect[1]]} receiveShadow>
      <planeGeometry args={[r.rect[2], r.rect[3]]} />
      <meshStandardMaterial color={r.color} roughness={r.roughness ?? 0.95} metalness={0} />
    </mesh>
  );
}

/** Paint lines merged into one mesh per color (dozens of strips → a few draw calls). */
function PaintLines({ lines }: { lines: Rect[] }) {
  const meshes = useMemo(() => {
    const byColor = new Map<string, THREE.BufferGeometry[]>();
    for (const r of lines) {
      const g = new THREE.PlaneGeometry(r.rect[2], r.rect[3]).rotateX(-Math.PI / 2).translate(r.rect[0], r.y, r.rect[1]);
      if (!byColor.has(r.color)) byColor.set(r.color, []);
      byColor.get(r.color)!.push(g);
    }
    return [...byColor].map(([color, parts]) => {
      const geometry = mergeGeometries(parts)!;
      parts.forEach((g) => g.dispose());
      return { color, geometry };
    });
  }, [lines]);
  useEffect(() => () => meshes.forEach((m) => m.geometry.dispose()), [meshes]);
  return meshes.map((m) => (
    <mesh key={m.color} geometry={m.geometry} receiveShadow>
      <meshStandardMaterial color={m.color} roughness={0.8} metalness={0} />
    </mesh>
  ));
}

export function YardScene() {
  const [yard, setYard] = useState<{ group: THREE.Group; looks: LookSet } | null>(null);
  const look = useLab((s) => s.view.look);

  useEffect(() => {
    let cancelled = false;
    const ids = [...new Set(YARD_PLACEMENTS.map((p) => p.model))];
    useLab.setState({ loading: true, error: null });
    (async () => {
      const templates = new Map(await Promise.all(ids.map(async (id) => [id, await loadTemplate(id)] as const)));
      // One derived atlas texture per (pack, variant), configured like that pack's atlas.
      const atlases = new Map<string, THREE.Texture>();
      for (const p of YARD_PLACEMENTS) {
        const t = templates.get(p.model)!;
        const v = findVariant(t.library, variantOf(p, t.library));
        if (v && t.atlas && !atlases.has(v.file)) atlases.set(v.file, await loadAtlas(v.file, t.atlas));
      }
      return { templates, atlases };
    })()
      .then(({ templates, atlases }) => {
        const looks = new LookSet();
        const group = buildYard(templates, atlases, looks);
        // Derived atlases used by no material would leak; LookSet owns the used ones.
        const used = new Set([...looks.slots.values()].map((s) => s.styled.map));
        atlases.forEach((t) => used.has(t) || t.dispose());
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
      {YARD_PADS.map((r, i) => (
        <Flat key={`p${i}`} r={r} />
      ))}
      <PaintLines lines={YARD_LINES} />
      {yard && <primitive object={yard.group} />}
    </>
  );
}

