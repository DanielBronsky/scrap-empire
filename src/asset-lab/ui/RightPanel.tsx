import { useState } from 'react';
import { downloadPresets, sanitizePresets } from '../presets';
import type { Look, MaterialSlot } from '../styling/lookSet';
import { LIGHTING_PRESETS, type LightingPresetId } from '../viewer/lighting';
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
        <dd>
          {model.category}
          {model.tags.length > 0 && <span className="tags"> · {model.tags.join(', ')}</span>}
        </dd>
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
            <dt>Polygons</dt>
            <dd>
              {info.triangles.toLocaleString()} tris · {info.vertices.toLocaleString()} verts · {info.meshes} mesh
            </dd>
            <dt>Materials</dt>
            <dd>{info.slots.length}</dd>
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

const RECIPE_LABEL: Record<string, string> = {
  atlasMatte: 'atlas · matte',
  atlasSemiGloss: 'atlas · semi-gloss',
};

function MaterialEditor({ slot }: { slot: MaterialSlot }) {
  const look = useLab((s) => s.view.look);
  const override = useLab((s) => s.overrides[slot.id]);
  const { setOverride, resetMaterial } = useLab.getState();
  const active = look === 'styled' ? slot.styled : slot.original;
  const snap = look === 'styled' ? slot.snapStyled : slot.snapOriginal;
  const color = override?.color ?? snap.color;
  const metalness = override?.metalness ?? snap.metalness;
  const roughness = override?.roughness ?? snap.roughness;

  return (
    <div className={`material ${override ? 'edited' : ''}`}>
      <div className="material-head">
        <span className="swatch" style={{ background: color ?? 'transparent' }} />
        <span className="material-name">{slot.name || '(unnamed)'}</span>
        <span className="material-type">
          {active.type.replace(/^Mesh|Material$/g, '')}
          {look === 'styled' && ` · ${RECIPE_LABEL[slot.recipe] ?? slot.recipe}`}
        </span>
        {override && (
          <button className="link" onClick={() => resetMaterial(slot.id)}>
            reset
          </button>
        )}
      </div>
      {slot.atlas && (
        <div className="material-note warn">
          Shared palette atlas <b>{slot.atlas}</b> · {slot.meshCount} mesh{slot.meshCount === 1 ? '' : 'es'}. Base color multiplies
          the whole atlas, so every part using this material changes together; per-part recolor would need atlas editing.
        </div>
      )}
      {metalness === null && (
        <div className="material-note">
          {active.type}: no metalness/roughness. Switch Look → Styled to preview it as PBR.
        </div>
      )}
      {color !== null && (
        <ColorInput label={slot.atlas ? 'Atlas tint' : 'Base color'} value={color} onChange={(v) => setOverride(slot.id, { color: v })} />
      )}
      <Slider
        label="Metalness"
        value={metalness ?? 0}
        disabled={metalness === null}
        min={0}
        max={1}
        step={0.01}
        onChange={(v) => setOverride(slot.id, { metalness: v })}
      />
      <Slider
        label="Roughness"
        value={roughness ?? 0}
        disabled={roughness === null}
        min={0}
        max={1}
        step={0.01}
        onChange={(v) => setOverride(slot.id, { roughness: v })}
      />
    </div>
  );
}

/** Alternative atlases shipped by the pack author (Kenney "variation-*"), if this model uses an atlas. */
function AtlasVariants() {
  const loaded = useLab((s) => s.loaded);
  const selectedId = useLab((s) => s.selectedId);
  const atlas = useLab((s) => s.atlas);
  const lib = selectedId ? libraryById.get(modelById.get(selectedId)!.library) : undefined;
  if (!loaded || !lib?.textureVariations.length || !loaded.slots.some((s) => s.atlas)) return null;
  return (
    <Row label="Atlas">
      <Segmented<string | null>
        options={[
          { value: null, label: 'default' },
          ...lib.textureVariations.map((v) => ({ value: v, label: v.split('/').pop()!.replace(/^variation-|\.png$/g, ''), title: v })),
        ]}
        value={atlas}
        onChange={(v) => useLab.getState().setAtlas(v)}
      />
    </Row>
  );
}

function Materials() {
  const loaded = useLab((s) => s.loaded);
  const edited = useLab((s) => Object.keys(s.overrides).length);
  if (!loaded) return null;
  return (
    <Section
      title={`Materials (${loaded.slots.length})`}
      actions={
        edited > 0 && (
          <button className="link" onClick={() => useLab.setState({ overrides: {} })}>
            reset all
          </button>
        )
      }
    >
      <AtlasVariants />
      {loaded.slots.map((m) => (
        <MaterialEditor key={m.id} slot={m} />
      ))}
    </Section>
  );
}

/** Original vs styled materials + lighting preset. Same unmodified model in every combination. */
function LookControls() {
  const look = useLab((s) => s.view.look);
  const lighting = useLab((s) => s.view.lighting);
  const { setView } = useLab.getState();
  return (
    <Section title="Look">
      <Row label="Materials">
        <Segmented<Look>
          options={[
            { value: 'original', label: 'Original' },
            { value: 'styled', label: 'Styled', title: 'Scrap Empire material library (press C to compare)' },
          ]}
          value={look}
          onChange={(v) => setView('look', v)}
        />
      </Row>
      <Row label="Lighting">
        <Segmented<LightingPresetId>
          options={(Object.keys(LIGHTING_PRESETS) as LightingPresetId[]).map((id) => ({
            value: id,
            label: LIGHTING_PRESETS[id].label.replace('Industrial ', '').replace(' Stylized', ''),
            title: LIGHTING_PRESETS[id].label,
          }))}
          value={lighting}
          onChange={(v) => setView('lighting', v)}
        />
      </Row>
      <div className="material-note">
        {LIGHTING_PRESETS[lighting].label}: {LIGHTING_PRESETS[lighting].description} Press <kbd>C</kbd> to flip Original/Styled.
      </div>
    </Section>
  );
}

function YardInfo() {
  const stats = useLab((s) => s.yardStats);
  return (
    <Section title="Demo yard">
      <div className="material-note">
        Fixed isometric game view (zoom + pan). Built only from downloaded packs; ground pads are flat primitives in palette
        colors. Each model is sized by a target size in metres because packs use different units.
      </div>
      {stats && (
        <dl className="info">
          <dt>Models</dt>
          <dd>{stats.models} unique</dd>
          <dt>Instances</dt>
          <dd>{stats.instances}</dd>
          <dt>Materials</dt>
          <dd>{stats.materials}</dd>
          <dt>Triangles</dt>
          <dd>{stats.triangles.toLocaleString()}</dd>
        </dl>
      )}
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
      <Slider label="Light ×" value={view.keyLight} min={0} max={3} step={0.05} onChange={(v) => setView('keyLight', v)} />
      <Slider label="Reflections ×" value={view.envLight} min={0} max={3} step={0.05} onChange={(v) => setView('envLight', v)} />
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
  const yard = useLab((s) => s.mode === 'yard');
  return (
    <aside className="panel right">
      <div className="panel-scroll">
        {yard ? (
          <>
            <YardInfo />
            <LookControls />
            <Scene />
          </>
        ) : (
          <>
            <ModelInfo />
            <LookControls />
            <Components />
            <Transform />
            <Materials />
            <Scene />
            <Presets />
          </>
        )}
      </div>
      <footer className="panel-footer">
        <button className="danger" onClick={resetAll}>
          Reset all changes
        </button>
      </footer>
    </aside>
  );
}
