import { useEffect, useMemo, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { assetUrl, libraryById, manifest, modelById, type AssetModel, type ModelFormat } from '../manifest';
import { useLab } from '../store';
import { YARD_PLACEMENTS } from '../yard/yardLayout';
import { Segmented } from './controls';

const FORMATS: { value: ModelFormat | null; label: string }[] = [
  { value: null, label: 'All' },
  { value: 'glb', label: 'GLB' },
  { value: 'fbx', label: 'FBX' },
  { value: 'obj', label: 'OBJ' },
];

function matches(m: AssetModel, q: string) {
  if (!q) return true;
  const hay = `${m.name} ${m.category} ${m.tags.join(' ')} ${m.library} ${(m.nodes ?? []).join(' ')}`.toLowerCase();
  return q.split(/\s+/).every((t) => hay.includes(t));
}

function Thumb({ m }: { m: AssetModel }) {
  return (
    <div className="thumb">
      {m.preview ? (
        <img src={assetUrl(m.preview)} loading="lazy" alt="" />
      ) : (
        <span className="thumb-fallback">{m.preferredFormat.toUpperCase()}</span>
      )}
    </div>
  );
}

/** Yard mode: which assets the demo uses, grouped by library — click to inspect in the lab. */
function YardList() {
  const used = useMemo(() => {
    const counts = new Map<string, number>();
    YARD_PLACEMENTS.forEach((p) => counts.set(p.model, (counts.get(p.model) ?? 0) + 1));
    return [...counts.entries()]
      .map(([id, n]) => ({ m: modelById.get(id)!, n }))
      .sort((a, b) => a.m.library.localeCompare(b.m.library) || a.m.category.localeCompare(b.m.category));
  }, []);
  const open = (id: string) => {
    useLab.getState().setMode('lab');
    useLab.getState().select(id);
  };
  return (
    <>
      <div className="block-title list-title">
        Assets in demo yard <span className="count">{used.length}</span>
      </div>
      <ul className="models">
        {used.map(({ m, n }) => (
          <li key={m.id} onClick={() => open(m.id)} title="Open in Asset Lab">
            <Thumb m={m} />
            <div className="model-meta">
              <span className="model-name">{m.name}</span>
              <span className="model-sub">
                {libraryById.get(m.library)?.name} · {m.category}
              </span>
            </div>
            <span className="fmt">×{n}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

export function LeftPanel() {
  const { mode, libraryId, category, search, format, selectedId } = useLab(
    useShallow((s) => ({
      mode: s.mode,
      libraryId: s.libraryId,
      category: s.category,
      search: s.search,
      format: s.format,
      selectedId: s.selectedId,
    })),
  );
  const { setLibrary, setCategory, setSearch, setFormat, select } = useLab.getState();
  const listRef = useRef<HTMLUListElement>(null);

  const inLibrary = useMemo(
    () => manifest.models.filter((m) => !libraryId || m.library === libraryId),
    [libraryId],
  );
  const categories = useMemo(
    () =>
      manifest.categories
        .map((c) => [c, inLibrary.filter((m) => m.category === c || m.tags.includes(c)).length] as const)
        .filter(([, n]) => n > 0),
    [inLibrary],
  );
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inLibrary.filter(
      (m) =>
        (!category || m.category === category || m.tags.includes(category)) &&
        (!format || m.formats[format]) &&
        matches(m, q),
    );
  }, [inLibrary, category, format, search]);

  // Keep the selected item visible when navigating with the keyboard.
  useEffect(() => {
    listRef.current?.querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);

  if (mode === 'yard') {
    return (
      <aside className="panel left">
        <YardList />
      </aside>
    );
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const i = filtered.findIndex((m) => m.id === selectedId);
    const next = filtered[Math.min(filtered.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))];
    if (next) select(next.id);
  };

  return (
    <aside className="panel left">
      <div className="panel-block">
        <div className="block-title">Libraries</div>
        <ul className="libs">
          <li className={!libraryId ? 'active' : ''} onClick={() => setLibrary(null)}>
            <span>All libraries</span>
            <span className="count">{manifest.models.length}</span>
          </li>
          {manifest.libraries.map((l) => (
            <li key={l.id} className={libraryId === l.id ? 'active' : ''} onClick={() => setLibrary(l.id)} title={l.dir}>
              <span>
                {l.name}
                <small>{l.author}</small>
              </span>
              <span className="count">{l.modelCount}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="panel-block filters">
        <input
          className="search"
          type="search"
          placeholder="Search name, tag, part…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select value={category ?? ''} onChange={(e) => setCategory(e.target.value || null)}>
          <option value="">All categories ({inLibrary.length})</option>
          {categories.map(([c, n]) => (
            <option key={c} value={c}>
              {c} ({n})
            </option>
          ))}
        </select>
        <Segmented options={FORMATS} value={format} onChange={setFormat} />
      </div>

      <div className="block-title list-title">
        Models <span className="count">{filtered.length} found</span>
      </div>
      <ul className="models" ref={listRef} tabIndex={0} onKeyDown={onKeyDown}>
        {filtered.map((m) => (
          <li key={m.id} className={m.id === selectedId ? 'selected' : ''} onClick={() => select(m.id)}>
            <Thumb m={m} />
            <div className="model-meta">
              <span className="model-name">{m.name}</span>
              <span className="model-sub">
                {!libraryId && <>{libraryById.get(m.library)?.name} · </>}
                {m.category}
                {m.animations?.length ? ' · anim' : ''}
                {m.hasComponents ? ' · parts' : ''}
              </span>
            </div>
            <span className="fmt">{m.preferredFormat}</span>
          </li>
        ))}
        {!filtered.length && <li className="empty">No models match the filters</li>}
      </ul>
    </aside>
  );
}
