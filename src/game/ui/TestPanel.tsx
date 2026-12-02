import { useState } from 'react';
import { analytics, playtestExport, resetProgress } from '../state/store';
import type { PlaytestSummary } from '../../services/analytics/playtestReport';

/** Test mode = `?test` in the URL (dev server or preview build). Players never see this panel. */
export const TEST_MODE = new URLSearchParams(window.location.search).has('test');

const sec = (ms: number | null) => (ms === null ? '—' : `${Math.round(ms / 1000)} с`);

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Observer tools: run metrics, anonymised JSON export, confirmed reset of local progress. */
export function TestPanel() {
  const [open, setOpen] = useState(false);
  const [sum, setSum] = useState<PlaytestSummary | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [json, setJson] = useState<string | null>(null);

  const refresh = () => setSum(playtestExport().summary);
  const toggle = () => {
    if (!open) refresh();
    setOpen(!open);
    setConfirm(false);
    setJson(null);
  };
  const exportJson = () => {
    const data = playtestExport();
    setSum(data.summary);
    const text = JSON.stringify(data);
    setJson(text); // shown as a fallback: some mobile browsers block blob downloads
    try {
      download(`scrap-empire-playtest-${data.summary.run}.json`, text);
    } catch {
      /* textarea fallback stays visible */
    }
  };
  const reset = () => {
    resetProgress();
    window.location.reload();
  };

  return (
    <div className="test">
      <button className="test-toggle" onClick={toggle}>
        Тест {open ? '×' : '☰'}
      </button>
      {open && (
        <div className="test-panel" data-testid="test-panel">
          <div>
            Run <b>{analytics.run}</b> · загрузок {sum?.sessions ?? 0}
          </div>
          {sum && (
            <div className="test-stats">
              1-е действие {sec(sum.first.interaction)} · продажа {sec(sum.first.sale)} · улучшение {sec(sum.first.upgrade)}
              <br />
              машин {sum.cars_processed} · продаж {sum.sales} · активно {sec(sum.active_ms)} · ошибок {sum.errors}
              {!sum.order_ok && <br />}
              {!sum.order_ok && <span className="test-warn">Порядок событий нарушен: {sum.funnel.join(' → ')}</span>}
            </div>
          )}
          <div className="test-row">
            <button className="btn" onClick={refresh}>
              Обновить
            </button>
            <button className="btn" onClick={exportJson}>
              Экспорт JSON
            </button>
          </div>
          {json && <textarea readOnly value={json} onFocus={(e) => e.currentTarget.select()} rows={3} />}
          {!confirm ? (
            <button className="btn danger" onClick={() => setConfirm(true)}>
              Сбросить прогресс…
            </button>
          ) : (
            <div className="test-confirm">
              Удалить деньги, улучшение и оба сохранения (основное и резервное)? Начнётся новый run.
              <div className="test-row">
                <button className="btn danger" onClick={reset}>
                  Да, сбросить
                </button>
                <button className="btn" onClick={() => setConfirm(false)}>
                  Отмена
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
