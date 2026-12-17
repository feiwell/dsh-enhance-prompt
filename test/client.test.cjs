// Run the actual browser artifact with only its published client dependencies.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const pkg = require('../package.json');
const source = fs.readFileSync(require.resolve('../lib/client.js'), 'utf8');
const DSHMenu = function DSHMenu() {};
const DSHIcon = function DSHIcon() {};
const primitives = {
  Menu: DSHMenu,
  IconChevronDownOutlineRegular: DSHIcon,
  IconEnhanceOutlineMedium: DSHIcon,
  IconListPenOutlineRegular: DSHIcon,
  IconListPenOutlineMedium: DSHIcon,
  IconCodeOutlineRegular: DSHIcon,
  IconCodeOutlineMedium: DSHIcon,
  IconEditOutlineRegular: DSHIcon,
  IconEditOutlineMedium: DSHIcon,
};
function setup({ draft = '原文', phase = 'plain', stored, locale = 'zh', occurrences = [], respond = async () => ({ ok:true, json:async () => ({text:'改写后'}) }) } = {}) {
  let factory, component, cursor = 0;
  const hooks = [], cleanups = [], calls = [], writes = [], required = [];
  const state = { draft, draftRev: 9, phase, occurrences };
  const React = {
    createElement(type, props, ...children) { return {type, props: props || {}, children}; },
    useState(init) { const i=cursor++; if (!(i in hooks)) hooks[i]=typeof init==='function'?init():init; return [hooks[i],v=>hooks[i]=v]; },
    useRef(init) { const i=cursor++; return hooks[i] ??= {current:init}; },
    useEffect(fn) { const i=cursor++; if (!(i in hooks)) {hooks[i]=true; cleanups.push(fn());} },
  };
  const window = { localStorage:{getItem:()=>stored, setItem:(_,id)=>stored=id}, __ModuleLoader__:{load(def){assert.equal(def.id,pkg.name); factory=def.factory;}} };
  new Function('window','fetch', source)(window, (...args)=>{calls.push(args);return respond(...args);});
  const mod=factory(name=>{ required.push(name); if(name==='react') return React; assert.equal(name,'@deepseek-ai/dsh-client-ui-primitives/client'); return primitives; });
  mod.apply({slots:{inject(name,fn){assert.equal(name,'conversation.input.right');fn();},register(meta,view){assert.equal(meta.name,'conversation.input.right');assert.equal(meta.id,'enhance-prompt');component=view;}}});
  const actions = { captureInsertion:()=>({ draftRev:state.draftRev }), insertText(next,span){if(span.draftRev!==state.draftRev || state.phase!=='plain') return false;assert.equal(span.start,0);assert.equal(span.end,state.draft.length);writes.push(next);state.draft=next;state.draftRev++;return true;} };
  function render(){
    cursor=0;
    const child=component({inputActions:actions,useInput:f=>f(state),sessionId:'test'});
    const tree=child.type(child.props);
    const menuNode=tree.children.find(n=>n.type===DSHMenu);
    const buttonNode=tree.children.find(n=>n.type==='button');
    return { tree, menu:menuNode.props, trigger:menuNode.props.anchor.props, button:buttonNode.props };
  }
  return { render, state, writes, calls, mode:()=>stored, component, required, unmount(){cleanups.forEach(fn=>fn?.());} };
}
test('loads under the published name with the native DSH primitives; absent session does not mount',()=>{
  const v=setup();
  assert.deepEqual(v.required,['react','@deepseek-ai/dsh-client-ui-primitives/client']);
  assert.equal(v.component({}),null);
});
test('mode picker renders one native DSH Menu instead of a select',()=>{
  const r=setup().render();
  assert.equal(r.tree.children.some(n=>n.type==='select'),false);
  assert.equal(r.tree.children.filter(n=>n.type===DSHMenu).length,1);
  assert.equal(r.menu.side,'top');
  assert.equal(r.menu.portal,true);
  assert.deepEqual(r.menu.items.map(item=>item.id),['work','code','design']);
  assert.deepEqual(r.menu.items.map(item=>item.label),['日常办公','代码开发','设计创意']);
  assert.equal(r.trigger['aria-haspopup'],'menu');
  assert.equal(r.trigger['aria-expanded'],false);
  assert.equal(r.trigger['aria-label'],'增强模式：日常办公');
});
test('empty input is disabled',()=>{const b=setup({draft:'  '}).render().button;assert.equal(b.disabled,true);assert.match(b.title,/先输入/);});
for (const phase of ['claimed','sending','submitting','adjudicating']) test(`locks both controls during ${phase}`,()=>{const r=setup({phase}).render();assert.equal(r.button.disabled,true);assert.equal(r.trigger.disabled,true);});
test('reference chips remain untouched',()=>{assert.equal(setup({occurrences:[{}]}).render().button.disabled,true);});
test('stored mode survives reload and can be changed through the Menu',async()=>{
  const v=setup({stored:'code'});
  let r=v.render();
  assert.equal(r.menu.selectedId,'code');
  assert.equal(r.menu.open,false);
  assert.equal(r.trigger['aria-label'],'增强模式：代码开发');
  r.trigger.onClick();
  r=v.render();
  assert.equal(r.menu.open,true);
  assert.equal(r.trigger['aria-expanded'],true);
  r.menu.onClose();
  r=v.render();
  assert.equal(r.menu.open,false);
  r.trigger.onClick();
  r=v.render();
  r.menu.onSelect('design');
  r=v.render();
  assert.equal(r.menu.selectedId,'design');
  assert.equal(r.menu.open,false);
  assert.equal(v.mode(),'design');
  assert.equal(r.trigger['aria-label'],'增强模式：设计创意');
  await r.button.onClick();
  const [url,init]=v.calls[0];
  assert.equal(url,'/api/enhance-prompt');
  assert.equal(init.method,'POST');
  assert.deepEqual(JSON.parse(init.body),{input:'原文',mode:'design'});
});
test('unknown mode falls back to work with stable labels',()=>{const r=setup({stored:'other',locale:'en'}).render();assert.equal(r.menu.selectedId,'work');assert.equal(r.button.title,'增强提示词');assert.equal(r.trigger['aria-label'],'增强模式：日常办公');});
test('replaces the whole draft, then restores the exact original',async()=>{const v=setup({draft:' 原文\n'});await v.render().button.onClick();assert.equal(v.render().button.title,'恢复原文');await v.render().button.onClick();assert.deepEqual(v.writes,['改写后',' 原文\n']);});
test('a failed request keeps the draft',async()=>{const v=setup({respond:async()=>({ok:false,json:async()=>({error:'模型调用失败'})})});await v.render().button.onClick();assert.deepEqual(v.writes,[]);assert.equal(v.render().button.title,'模型调用失败');});
test('oversized draft never starts a request',async()=>{const v=setup({draft:'字'.repeat(20000)});await v.render().button.onClick();assert.equal(v.calls.length,0);});
function pending(){let finish;const v=setup({respond:()=>new Promise(r=>finish=r)});const click=v.render().button.onClick;const done=click();return {v,click,done,finish:()=>finish({ok:true,json:async()=>({text:'旧结果'})})};}
test('latest typing wins even when text changes back to the original',async()=>{const {v,done,finish}=pending();v.state.draftRev+=2;finish();await done;assert.deepEqual(v.writes,[]);assert.match(v.render().button.title,/草稿已变化/);});
test('submitting a draft while waiting prevents replacement',async()=>{const {v,done,finish}=pending();v.state.phase='sending';finish();await done;assert.deepEqual(v.writes,[]);});
test('double click starts only one request even before repaint',async()=>{const {v,click,done,finish}=pending();await click();assert.equal(v.calls.length,1);assert.equal(v.render().button.disabled,true);finish();await done;});
test('unmount aborts and ignores a late response',async()=>{const {v,done,finish}=pending();v.unmount();assert.equal(v.calls[0][1].signal.aborted,true);finish();await done;assert.deepEqual(v.writes,[]);});
