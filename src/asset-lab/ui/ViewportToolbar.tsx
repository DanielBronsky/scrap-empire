import { modelById } from '../manifest';
import { useLab, type CameraMode } from '../store';
import { Segmented } from './controls';

export function ViewportToolbar() {
  const cameraMode = useLab((s) => s.cameraMode);
  const grid = useLab((s) => s.view.grid);
  const ground = useLab((s) => s.view.ground);
  const loading = useLab((s) => s.loading);
  const error = useLab((s) => s.error);
  const selectedId = useLab((s) => s.selectedId);
  const yard = useLab((s) => s.mode === 'yard');
  const { setCameraMode, requestCamera, setView } = useLab.getState();
  const model = selectedId && !yard ? modelById.get(selectedId) : undefined;

  if (yard) {
    return (
      <>
        <div className="vp-toolbar">
          <div className="btn-group">
            <button onClick={() => requestCamera('iso')} title="Back to the game camera">
              Reset view
            </button>
          </div>
        </div>
        <div className="vp-title">
          Demo yard<span>ISOMETRIC · ORTHO</span>
        </div>
        {loading && <div className="vp-status">Loading yard assets…</div>}
        {error && <div className="vp-status error">Failed to load: {error}</div>}
      </>
    );
  }

  return (
    <>
      <div className="vp-toolbar">
        <Segmented<CameraMode>
          options={[
            { value: 'perspective', label: 'Persp' },
            { value: 'orthographic', label: 'Ortho' },
          ]}
          value={cameraMode}
          onChange={setCameraMode}
        />
        <div className="btn-group">
          <button onClick={() => requestCamera('fit')} title="Reset camera / frame model">Reset</button>
          <button onClick={() => requestCamera('iso')} title="Isometric (orthographic, 45° / 35.26°)">Iso</button>
          <button onClick={() => requestCamera('front')}>Front</button>
          <button onClick={() => requestCamera('side')}>Side</button>
          <button onClick={() => requestCamera('top')}>Top</button>
        </div>
        <div className="btn-group">
          <button className={grid ? 'active' : ''} onClick={() => setView('grid', !grid)}>Grid</button>
          <button className={ground ? 'active' : ''} onClick={() => setView('ground', !ground)}>Ground</button>
        </div>
      </div>
      {model && (
        <div className="vp-title">
          {model.name}
          <span>{model.preferredFormat.toUpperCase()}</span>
        </div>
      )}
      {!model && <div className="vp-empty">Select a model from the library</div>}
      {loading && <div className="vp-status">Loading…</div>}
      {error && <div className="vp-status error">Failed to load: {error}</div>}
    </>
  );
}
