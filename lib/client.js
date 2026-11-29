window.__ModuleLoader__.load({
  id: '@feiwell/dsh-enhance-prompt',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const modes = ['work', 'code', 'design'];
    const storageKey = 'dsh-enhance-prompt:mode';
    const copy = {
      zh: { work: '日常办公', code: '代码开发', design: '设计创意', mode: '增强模式', empty: '先输入内容，再增强提示词', enhance: '增强提示词', undo: '恢复原文', busy: '增强中…', locked: '仅可增强可编辑的纯文本草稿', stale: '草稿已变化，未替换原文', large: '提示词太长（上限 48 KB）', failed: '增强失败', timeout: '增强超时' },
      en: { work: 'Work', code: 'Code', design: 'Design', mode: 'Prompt mode', empty: 'Enter a draft first', enhance: 'Enhance prompt', undo: 'Restore original', busy: 'Enhancing…', locked: 'Only editable plain-text drafts can be enhanced', stale: 'Draft changed; no text was replaced', large: 'Draft exceeds 48 KB', failed: 'Enhancement failed', timeout: 'Enhancement timed out' },
    };
    const css = `.dshEnhance_row{display:inline-flex;align-items:center;gap:4px}.dshEnhance_row :is(button,select){height:28px;padding:0 5px;font:inherit;font-size:12px;cursor:pointer;color:var(--dsw-alias-fg-secondary,currentColor);background:transparent;border:0;border-radius:8px}.dshEnhance_row :is(button,select):hover:not(:disabled){background:var(--dsw-alias-bg-hover)}.dshEnhance_row :is(button,select):focus-visible{outline:2px solid var(--dsw-alias-border-focus,currentColor)}.dshEnhance_row :disabled{opacity:.45;cursor:default}.dshEnhance_button{width:28px;display:inline-grid;place-items:center}.dshEnhance_mode{max-width:96px}.dshEnhance_button_revert{color:var(--dsw-alias-brand-primary,currentColor)!important}`;
    function readMode() {
      try { const id = window.localStorage.getItem(storageKey); if (modes.includes(id)) return id; } catch { /* unavailable */ }
      return 'work';
    }
    function icon(undo) {
      return h('svg', { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: undo ? 'M3 7h7a3 3 0 1 1 0 6H8M3 7l3-3M3 7l3 3' : 'M10.6 2.9l2.5 2.5-7.3 7.3-3.1.6.6-3.1zM9.2 4.3l2.5 2.5' }));
    }
    function Button({ useInput, inputActions, t }) {
      const draft = useInput(s => s.draft);
      const rev = useInput(s => s.draftRev);
      const locked = useInput(s => s.phase !== 'plain' || s.occurrences.length !== 0);
      const [mode, setMode] = React.useState(readMode);
      const [busy, setBusy] = React.useState(false);
      const [backup, setBackup] = React.useState(null);
      const [error, setError] = React.useState(null);
      const active = React.useRef(null);
      const undo = backup !== null && backup.after === draft && backup.rev === rev;
      const disabled = locked || busy || !draft.trim();
      const label = error || t(locked ? 'locked' : busy ? 'busy' : undo ? 'undo' : !draft.trim() ? 'empty' : 'enhance');
      React.useEffect(() => () => { active.current?.abort(); active.current = null; }, [inputActions]);
      React.useEffect(() => {
        if (!error) return;
        const timer = setTimeout(() => setError(null), 4000);
        return () => clearTimeout(timer);
      }, [error]);
      const replace = text => inputActions.insertText(text, { start: 0, end: draft.length, draftRev: rev });
      async function click() {
        if (disabled || active.current) return;
        setError(null);
        if (undo) {
          if (!replace(backup.before)) setError(t('stale'));
          setBackup(null);
          return;
        }
        if (new TextEncoder().encode(draft).length > 48 * 1024) { setError(t('large')); return; }
        const controller = new AbortController();
        active.current = controller;
        setBusy(true);
        const timer = setTimeout(() => controller.abort(), 30_000);
        try {
          const response = await fetch('/api/enhance-prompt', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ input: draft, mode }), signal: controller.signal });
          const body = await response.json();
          if (active.current !== controller) return;
          controller.signal.throwIfAborted();
          const after = typeof body?.text === 'string' ? body.text.trim() : '';
          if (!response.ok || !after) throw new Error(body?.error || t('failed'));
          if (!replace(after)) { setError(t('stale')); return; }
          setBackup({ before: draft, after, rev: inputActions.captureInsertion().draftRev });
        } catch (err) {
          if (active.current === controller) setError(controller.signal.aborted ? t('timeout') : err.message || t('failed'));
        } finally {
          clearTimeout(timer);
          if (active.current === controller) { active.current = null; setBusy(false); }
        }
      }
      return h('span', { className: 'dshEnhance_row' }, h('style', null, css),
        h('select', { className: 'dshEnhance_mode', value: mode, disabled: locked || busy, 'aria-label': t('mode'), title: t('mode'), onChange(e) {
          const id = e.target.value; if (!modes.includes(id)) return;
          setMode(id); try { window.localStorage.setItem(storageKey, id); } catch { /* keep in memory */ }
        } }, modes.map(id => h('option', { key: id, value: id }, t(id)))),
        h('button', { type: 'button', className: 'dshEnhance_button' + (undo ? ' dshEnhance_button_revert' : ''), title: label, 'aria-label': label, 'aria-busy': busy, disabled, onMouseDown: e => e.preventDefault(), onClick: click }, busy ? '…' : icon(undo)));
    }
    return { inject: ['slots'], apply(ctx) {
      const t = key => copy.zh[key];
      ctx.slots.inject('conversation.input.right', () => ctx.slots.register({ name: 'conversation.input.right', id: 'enhance-prompt', order: 10 }, props =>
        props.useInput && props.inputActions ? h(Button, { ...props, key: props.sessionId, t }) : null));
    } };
  },
});
