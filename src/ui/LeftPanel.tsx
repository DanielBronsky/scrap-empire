import { useEffect, useMemo, useRef } from 'react';
import { assetUrl, libraryById, manifest, type AssetModel, type ModelFormat } from '../manifest';
import { useShallow } from 'zustand/react/shallow';
import { useLab } from '../store';
import { Segmented } from './controls';

const FORMATS: { value: ModelFormat | null; label: string }[] = [
  { value: null, label: 'All' },
  { value: 'glb', label: 'GLB' },
  { value: 'fbx', label: 'FBX' },
  { value: 'obj', label: 'OBJ' },
];

function matches(m: AssetModel, q: string) {
  if (!q) return true;
  const hay = `${m.name} ${m.group} ${m.library} ${(m.nodes ?? []).join(' ')}`.toLowerCase();
  return q.split(/\s+/).every((t) => hay.includes(t));
}

export function LeftPanel() {
  const { libraryId, group, search, format, selectedId } = useLab(
    useShallow((s) => ({ libraryId: s.libraryId, group: s.group, search: s.search, format: s.format, selectedId: s.selectedId })),
  );
  const { setLibrary, setGroup, setSearch, setFormat, select } = useLab.getState();
  const listRef = useRef<HTMLUListElement>(null);

  const inLibrary = useMemo(
    () => manifest.models.filter((m) => !libraryId || m.library === libraryId),
    [libraryId],
  );
  const groups = useMemo(() => {
    const c = new Map<string, number>();
    inLibrary.forEach((m) => c.set(m.group, (c.get(m.group) ?? 0) + 1));
    return [...c.entries()].sort((a, b) => (a[0] === 'other' ? 1 : b[0] === 'other' ? -1 : a[0].localeCompare(b[0])));
  }, [inLibrary]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inLibrary.filter((m) => (!group || m.group === group) && (!format || m.formats[format]) && matches(m, q));
  }, [inLibrary, group, format, search]);

  // Keep the selected item visible when navigating with the keyboard.
  useEffect(() => {
    listRef.current?.querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
  }, [selectedId]);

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
          placeholder="Search models, parts…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select value={group ?? ''} onChange={(e) => setGroup(e.target.value || null)}>
          <option value="">All categories ({inLibrary.length})</option>
          {groups.map(([g, n]) => (
            <option key={g} value={g}>
              {g} ({n})
            </option>
          ))}
        </select>
        <Segmented options={FORMATS} value={format} onChange={setFormat} />
      </div>

      <div className="block-title list-title">
        Models <span className="count">{filtered.length}</span>
      </div>
      <ul className="models" ref={listRef} tabIndex={0} onKeyDown={onKeyDown}>
        {filtered.map((m) => (
          <li key={m.id} className={m.id === selectedId ? 'selected' : ''} onClick={() => select(m.id)}>
            <div className="thumb">
              {m.preview ? (
                <img src={assetUrl(m.preview)} loading="lazy" alt="" />
              ) : (
                <span className="thumb-fallback">{m.preferredFormat.toUpperCase()}</span>
              )}
            </div>
            <div className="model-meta">
              <span className="model-name">{m.name}</span>
              <span className="model-sub">
                {!libraryId && <>{libraryById.get(m.library)?.name} · </>}
                {m.group}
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
