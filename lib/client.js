window.__ModuleLoader__.load({
  id: '@feiwell/dsh-enhance-prompt',
  factory(require) {
    const React = require('react');
    const {
      Menu,
      IconChevronDownOutlineRegular,
      IconEnhanceOutlineMedium,
      IconListPenOutlineRegular,
      IconListPenOutlineMedium,
      IconCodeOutlineRegular,
      IconCodeOutlineMedium,
      IconEditOutlineRegular,
      IconEditOutlineMedium,
    } = require('@deepseek-ai/dsh-client-ui-primitives/client');
    const h = React.createElement;
    const modes = ['work', 'code', 'design'];
    const modeIcons = {
      work: [IconListPenOutlineRegular, IconListPenOutlineMedium],
      code: [IconCodeOutlineRegular, IconCodeOutlineMedium],
      design: [IconEditOutlineRegular, IconEditOutlineMedium],
    };
    const storageKey = 'dsh-enhance-prompt:mode';
    const copy = {
      zh: { work: '日常办公', code: '代码开发', design: '设计创意', mode: '增强模式', empty: '先输入内容，再增强提示词', enhance: '增强提示词', undo: '恢复原文', busy: '增强中…', locked: '仅可增强可编辑的纯文本草稿', stale: '草稿已变化，未替换原文', large: '提示词太长（上限 48 KB）', failed: '增强失败', timeout: '增强超时' },
      en: { work: 'Work', code: 'Code', design: 'Design', mode: 'Prompt mode', empty: 'Enter a draft first', enhance: 'Enhance prompt', undo: 'Restore original', busy: 'Enhancing…', locked: 'Only editable plain-text drafts can be enhanced', stale: 'Draft changed; no text was replaced', large: 'Draft exceeds 48 KB', failed: 'Enhancement failed', timeout: 'Enhancement timed out' },
    };
    const css = [
      '.dshEnhance_row{display:inline-flex;align-items:center;gap:2px}',
      '.dshEnhance_trigger{display:inline-flex;align-items:center;gap:4px;min-width:0;max-width:160px;height:28px;padding:0 4px 0 8px;border:none;outline:none;background:transparent;border-radius:var(--dsw-radius-sm,8px);color:var(--dsw-alias-label-secondary,var(--dsw-alias-fg-secondary,currentColor));font:inherit;font-size:13px;line-height:20px;font-weight:500;cursor:pointer}',
      '@media(hover:hover){.dshEnhance_trigger:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-hover))}}',
      '.dshEnhance_trigger:focus-visible{box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,var(--dsw-alias-border-focus,currentColor)))}',
      '.dshEnhance_trigger:disabled{color:var(--dsw-alias-label-dimmed,var(--dsw-alias-fg-tertiary,currentColor));cursor:default}',
      '.dshEnhance_triggerIcon{display:inline-flex;flex:0 0 auto}',
      '.dshEnhance_triggerLabel{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.dshEnhance_chevron{display:inline-flex;flex:0 0 auto;color:var(--dsw-alias-label-caption,var(--dsw-alias-fg-tertiary,currentColor));transition:transform 120ms ease}',
      '.dshEnhance_chevronOpen{transform:rotate(180deg)}',
      '.dshEnhance_button{width:28px;height:28px;display:inline-grid;place-items:center;padding:0;border:0;border-radius:var(--dsw-radius-sm,8px);background:transparent;color:var(--dsw-alias-label-secondary,var(--dsw-alias-fg-secondary,currentColor));font:inherit;cursor:pointer}',
      '@media(hover:hover){.dshEnhance_button:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-hover))}}',
      '.dshEnhance_button:focus-visible{box-shadow:0 0 0 2px var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,var(--dsw-alias-border-focus,currentColor)))}',
      '.dshEnhance_button:disabled{cursor:default;opacity:.4}',
      '.dshEnhance_button_revert{color:var(--dsw-alias-brand-primary,currentColor)}',
      '@container (max-width:460px){.dshEnhance_triggerIcon~.dshEnhance_triggerLabel{display:none}}',
    ].join('');
    function readMode() {
      try { const id = window.localStorage.getItem(storageKey); if (modes.includes(id)) return id; } catch { /* unavailable */ }
      return 'work';
    }
    function undoIcon() {
      return h('svg', { width: 16, height: 16, viewBox: '0 0 16 16', 'aria-hidden': true, fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' },
        h('path', { d: 'M3 7h7a3 3 0 1 1 0 6H8M3 7l3-3M3 7l3 3' }));
    }
    function Button({ useInput, inputActions, t }) {
      const draft = useInput(s => s.draft);
      const rev = useInput(s => s.draftRev);
      const locked = useInput(s => s.phase !== 'plain' || s.occurrences.length !== 0);
      const [mode, setMode] = React.useState(readMode);
      const [menuOpen, setMenuOpen] = React.useState(false);
      const [busy, setBusy] = React.useState(false);
      const [backup, setBackup] = React.useState(null);
      const [error, setError] = React.useState(null);
      const active = React.useRef(null);
      const undo = backup !== null && backup.after === draft && backup.rev === rev;
      const disabled = locked || busy || !draft.trim();
      const label = error || t(locked ? 'locked' : busy ? 'busy' : undo ? 'undo' : !draft.trim() ? 'empty' : 'enhance');
      React.useEffect(() => () => { active.current?.abort(); active.current = null; }, [inputActions]);
      React.useEffect(() => { if (locked || busy) setMenuOpen(false); }, [locked, busy]);
      React.useEffect(() => {
        if (!error) return;
        const timer = setTimeout(() => setError(null), 4000);
        return () => clearTimeout(timer);
      }, [error]);
      const replace = text => inputActions.insertText(text, { start: 0, end: draft.length, draftRev: rev });
      const closeMenu = () => setMenuOpen(false);
      const chooseMode = id => {
        if (!modes.includes(id)) return;
        setMode(id);
        setMenuOpen(false);
        try { window.localStorage.setItem(storageKey, id); } catch { /* keep in memory */ }
      };
      async function click() {
        if (disabled || active.current) return;
        setMenuOpen(false);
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
      const items = modes.map(id => ({ id, label: t(id), icon: h(modeIcons[id][0], { size: 14 }) }));
      const trigger = h('button', {
        type: 'button',
        className: 'dshEnhance_trigger',
        'aria-label': t('mode') + '：' + t(mode),
        'aria-haspopup': 'menu',
        'aria-expanded': menuOpen,
        title: t(mode),
        disabled: locked || busy,
        onClick: () => setMenuOpen(!menuOpen),
      },
        h('span', { className: 'dshEnhance_triggerIcon', 'aria-hidden': true }, h(modeIcons[mode][1], { size: 16 })),
        h('span', { className: 'dshEnhance_triggerLabel' }, t(mode)),
        h('span', { className: 'dshEnhance_chevron' + (menuOpen ? ' dshEnhance_chevronOpen' : ''), 'aria-hidden': true }, h(IconChevronDownOutlineRegular, { size: 16 })));
      return h('span', { className: 'dshEnhance_row' }, h('style', null, css),
        h(Menu, {
          open: menuOpen && !locked && !busy,
          items,
          selectedId: mode,
          onSelect: chooseMode,
          onClose: closeMenu,
          side: 'top',
          portal: true,
          anchor: trigger,
        }),
        h('button', { type: 'button', className: 'dshEnhance_button' + (undo ? ' dshEnhance_button_revert' : ''), title: label, 'aria-label': label, 'aria-busy': busy, disabled, onMouseDown: e => e.preventDefault(), onClick: click },
          busy ? '…' : undo ? undoIcon() : h(IconEnhanceOutlineMedium, { size: 16 })));
    }
    return { inject: ['slots'], apply(ctx) {
      const t = key => copy.zh[key];
      ctx.slots.inject('conversation.input.right', () => ctx.slots.register({ name: 'conversation.input.right', id: 'enhance-prompt', order: 10 }, props =>
        props.useInput && props.inputActions ? h(Button, { ...props, key: props.sessionId, t }) : null));
    } };
  },
});
