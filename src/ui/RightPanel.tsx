import { useState } from 'react';
import type * as THREE from 'three';
import { downloadPresets, sanitizePresets } from '../presets';
import { assetUrl, libraryById, modelById } from '../manifest';
import { useLab, VIEW_DEFAULTS, type ShadowQuality } from '../store';
import { ColorInput, Row, Section, Segmented, Slider, Toggle } from './controls';

const fmt = (n: number) => (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2));

function ModelInfo() {
  const selectedId = useLab((s) => s.selectedId);
  const loaded = useLab((s) => s.loaded);
  const scale = useLab((s) => s.scale);
  const model = selectedId ? modelById.get(selectedId) : undefined;
  if (!model) return <div className="placeholder">No model selected</div>;
  const lib = libraryById.get(model.library);
  const info = loaded?.modelId === model.id ? loaded : null;

  return (
    <Section title="Model">
      <dl className="info">
        <dt>Name</dt>
        <dd>{model.name}</dd>
        <dt>Library</dt>
        <dd>
          {lib?.name}
          {lib?.version ? ` ${lib.version}` : ''}
        </dd>
        <dt>Author</dt>
        <dd>{lib?.author ?? '—'}</dd>
        <dt>License</dt>
        <dd>
          {lib?.licenseUrl ? (
            <a href={lib.licenseUrl} target="_blank" rel="noreferrer">
              {lib.license}
            </a>
          ) : (
            (lib?.license ?? '—')
          )}
          {lib?.licenseFile && (
            <>
              {' · '}
              <a href={assetUrl(lib.licenseFile)} target="_blank" rel="noreferrer">
                file
              </a>
            </>
          )}
        </dd>
        {lib?.sourceUrl && (
          <>
            <dt>Source</dt>
            <dd>
              <a href={lib.sourceUrl} target="_blank" rel="noreferrer">
                {new URL(lib.sourceUrl).host}
              </a>
            </dd>
          </>
        )}
        <dt>Category</dt>
        <dd>{model.group}</dd>
        <dt>Loaded</dt>
        <dd>{model.preferredFormat.toUpperCase()}</dd>
        <dt>Formats</dt>
        <dd>{Object.keys(model.formats).map((f) => f.toUpperCase()).join(' · ')}</dd>
        <dt>Path</dt>
        <dd className="path" title={model.path}>
          {model.path.replace(/^asset-library\//, '')}
        </dd>
        {info && (
          <>
            <dt>Size</dt>
            <dd>{info.size.map((v) => fmt(v * scale)).join(' × ')}</dd>
            <dt>Geometry</dt>
            <dd>
              {info.meshes} mesh · {info.triangles.toLocaleString()} tris · {info.vertices.toLocaleString()} verts
            </dd>
          </>
        )}
      </dl>
    </Section>
  );
}

function Components() {
  const loaded = useLab((s) => s.loaded);
  const hidden = useLab((s) => s.hidden);
  const animation = useLab((s) => s.animation);
  const { toggleHidden, setAnimation } = useLab.getState();
  if (!loaded) return null;
  return (
    <>
      {loaded.animations.length > 0 && (
        <Section title={`Animations (${loaded.animations.length})`}>
          <div className="chips">
            {loaded.animations.map((a) => (
              <button key={a} className={animation === a ? 'active' : ''} onClick={() => setAnimation(animation === a ? null : a)}>
                {animation === a ? '■ ' : '▶ '}
                {a}
              </button>
            ))}
          </div>
        </Section>
      )}
      <Section title={`Hierarchy (${loaded.hierarchy.length} nodes)`}>
        {loaded.hierarchy.length <= 1 && <div className="material-note">Single node — no separately accessible components.</div>}
        <ul className="components">
          {loaded.hierarchy.map((n) => (
            <li
              key={n.uuid}
              className={hidden[n.uuid] ? 'hidden' : ''}
              style={{ paddingLeft: 4 + n.depth * 12 }}
              onClick={() => toggleHidden(n.uuid)}
              title="Click to toggle visibility"
            >
              <span className="eye">{hidden[n.uuid] ? '○' : '●'}</span>
              <span className="node-name">{n.name || <em>(unnamed)</em>}</span>
              <span className="node-type">{n.type}</span>
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

function Transform() {
  const scale = useLab((s) => s.scale);
  const rotation = useLab((s) => s.rotation);
  const { setScale, setRotation } = useLab.getState();
  const deg = (v: number) => v.toFixed(0);
  return (
    <Section
      title="Transform"
      actions={
        <button
          className="link"
          onClick={() => {
            setScale(1);
            [0, 1, 2].forEach((a) => setRotation(a as 0 | 1 | 2, 0));
          }}
        >
          reset
        </button>
      }
    >
      <Slider label="Scale" value={scale} min={0.05} max={10} step={0.05} onChange={setScale} />
      {(['X', 'Y', 'Z'] as const).map((axis, i) => (
        <Slider
          key={axis}
          label={`Rot ${axis}`}
          value={rotation[i]}
          min={-180}
          max={180}
          step={1}
          format={deg}
          onChange={(v) => setRotation(i as 0 | 1 | 2, v)}
        />
      ))}
    </Section>
  );
}

function MaterialEditor({ material }: { material: THREE.Material }) {
  const loaded = useLab((s) => s.loaded)!;
  const override = useLab((s) => s.overrides[material.uuid]);
  const { setOverride, resetMaterial } = useLab.getState();
  const orig = loaded.originals.get(material.uuid)!;
  const color = override?.color ?? orig.color;
  const metalness = override?.metalness ?? orig.metalness;
  const roughness = override?.roughness ?? orig.roughness;
  const map = (material as THREE.MeshStandardMaterial).map;

  return (
    <div className={`material ${override ? 'edited' : ''}`}>
      <div className="material-head">
        <span className="swatch" style={{ background: color ?? 'transparent' }} />
        <span className="material-name">{material.name || '(unnamed)'}</span>
        <span className="material-type">{material.type.replace(/^Mesh|Material$/g, '')}</span>
        {override && (
          <button className="link" onClick={() => resetMaterial(material.uuid)}>
            reset
          </button>
        )}
      </div>
      {map && (
        <div className="material-note">
          texture: {(map.image as { src?: string } | undefined)?.src?.split('/').pop() ?? map.name ?? 'embedded'}
        </div>
      )}
      {color !== null && <ColorInput label="Base color" value={color} onChange={(v) => setOverride(material.uuid, { color: v })} />}
      <Slider
        label="Metalness"
        value={metalness ?? 0}
        disabled={metalness === null}
        min={0}
        max={1}
        step={0.01}
        onChange={(v) => setOverride(material.uuid, { metalness: v })}
      />
      <Slider
        label="Roughness"
        value={roughness ?? 0}
        disabled={roughness === null}
        min={0}
        max={1}
        step={0.01}
        onChange={(v) => setOverride(material.uuid, { roughness: v })}
      />
    </div>
  );
}

function Materials() {
  const loaded = useLab((s) => s.loaded);
  const edited = useLab((s) => Object.keys(s.overrides).length);
  if (!loaded) return null;
  const nonPbr = loaded.materials.some((m) => !(m as THREE.MeshStandardMaterial).isMeshStandardMaterial);
  return (
    <Section
      title={`Materials (${loaded.materials.length})`}
      actions={
        edited > 0 && (
          <button className="link" onClick={() => useLab.setState({ overrides: {} })}>
            reset all
          </button>
        )
      }
    >
      {nonPbr && <div className="material-note">Non-PBR materials (FBX/OBJ Phong): metalness/roughness not available.</div>}
      {loaded.materials.map((m) => (
        <MaterialEditor key={m.uuid} material={m} />
      ))}
    </Section>
  );
}

function Scene() {
  const view = useLab((s) => s.view);
  const { setView } = useLab.getState();
  return (
    <Section
      title="Scene"
      actions={
        <button className="link" onClick={() => useLab.setState({ view: { ...VIEW_DEFAULTS } })}>
          reset
        </button>
      }
    >
      <Slider label="Key light" value={view.keyLight} min={0} max={8} step={0.05} onChange={(v) => setView('keyLight', v)} />
      <Slider label="Environment" value={view.envLight} min={0} max={3} step={0.05} onChange={(v) => setView('envLight', v)} />
      <Toggle label="Shadows" value={view.shadows} onChange={(v) => setView('shadows', v)} />
      {view.shadows && (
        <>
          <Slider
            label="Shadow str."
            value={view.shadowIntensity}
            min={0}
            max={1}
            step={0.05}
            onChange={(v) => setView('shadowIntensity', v)}
          />
          <Row label="Shadow map">
            <Segmented<ShadowQuality>
              options={[512, 1024, 2048, 4096].map((q) => ({ value: q as ShadowQuality, label: q >= 1024 ? `${q / 1024}k` : `${q}` }))}
              value={view.shadowQuality}
              onChange={(v) => setView('shadowQuality', v)}
            />
          </Row>
        </>
      )}
      <ColorInput label="Background" value={view.background} onChange={(v) => setView('background', v)} />
      <Toggle label="Grid" value={view.grid} onChange={(v) => setView('grid', v)} />
      <Toggle label="Ground" value={view.ground} onChange={(v) => setView('ground', v)} />
    </Section>
  );
}

function Presets() {
  const presets = useLab((s) => s.presets);
  const hasModel = useLab((s) => !!s.loaded);
  const { savePreset, applyPreset, deletePreset, importPresets } = useLab.getState();
  const [name, setName] = useState('');
  const [withMaterials, setWithMaterials] = useState(true);
  const [note, setNote] = useState<string | null>(null);

  const onImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const list = sanitizePresets(JSON.parse(await file.text()));
      importPresets(list);
      setNote(`Imported ${list.length} preset(s)`);
    } catch {
      setNote('Import failed: not a valid presets file');
    }
  };

  return (
    <Section
      title={`Visual presets (${presets.length})`}
      actions={
        <span className="head-actions">
          <label className="link">
            import
            <input type="file" accept="application/json,.json" hidden onChange={onImport} />
          </label>
          {presets.length > 0 && (
            <button className="link" onClick={() => downloadPresets(presets)}>
              export
            </button>
          )}
        </span>
      }
    >
      <form
        className="preset-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          savePreset(name, withMaterials);
          setNote(`Saved “${name.trim()}”`);
          setName('');
        }}
      >
        <input className="search" placeholder="Preset name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <button type="submit" disabled={!name.trim()}>
          Save
        </button>
      </form>
      <Toggle label="+ materials" value={withMaterials && hasModel} onChange={setWithMaterials} />
      {note && <div className="material-note">{note}</div>}
      <ul className="presets">
        {presets.map((p) => (
          <li key={p.name}>
            <button className="preset-apply" onClick={() => applyPreset(p.name)} title={`Saved ${new Date(p.createdAt).toLocaleString()}`}>
              {p.name}
              {p.materials && <small> · {Object.keys(p.materials).length} mat</small>}
            </button>
            <button className="link" onClick={() => deletePreset(p.name)} title="Delete preset">
              ✕
            </button>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function RightPanel() {
  const { resetAll } = useLab.getState();
  return (
    <aside className="panel right">
      <div className="panel-scroll">
        <ModelInfo />
        <Components />
        <Transform />
        <Materials />
        <Scene />
        <Presets />
      </div>
      <footer className="panel-footer">
        <button className="danger" onClick={resetAll}>
          Reset all changes
        </button>
      </footer>
    </aside>
  );
}
