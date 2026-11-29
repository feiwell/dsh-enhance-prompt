// Run the actual browser artifact with only the loader's public React dependency.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const pkg = require('../package.json');
const source = fs.readFileSync(require.resolve('../lib/client.js'), 'utf8');
function setup({ draft = '原文', phase = 'plain', stored, locale = 'zh', occurrences = [], respond = async () => ({ ok:true, json:async () => ({text:'改写后'}) }) } = {}) {
  let factory, component, dict, cursor = 0;
  const hooks = [], cleanups = [], calls = [], writes = [];
  const state = { draft, draftRev: 9, phase, occurrences };
  const React = {
    createElement(type, props, ...children) { return {type, props: props || {}, children}; },
    useState(init) { const i=cursor++; if (!(i in hooks)) hooks[i]=typeof init==='function'?init():init; return [hooks[i],v=>hooks[i]=v]; },
    useRef(init) { const i=cursor++; return hooks[i] ??= {current:init}; },
    useEffect(fn) { const i=cursor++; if (!(i in hooks)) {hooks[i]=true; cleanups.push(fn());} },
  };
  const window = { localStorage:{getItem:()=>stored, setItem:(_,id)=>stored=id}, __ModuleLoader__:{load(def){assert.equal(def.id,pkg.name); factory=def.factory;}} };
  new Function('window','fetch', source)(window, (...args)=>{calls.push(args);return respond(...args);});
  const mod=factory(name=>{assert.equal(name,'react');return React;});
  mod.apply({slots:{inject(name,fn){assert.equal(name,'conversation.input.right');fn();},register(meta,view){assert.equal(meta.name,'conversation.input.right');assert.equal(meta.id,'enhance-prompt');component=view;}}});
  const actions = { captureInsertion:()=>({ draftRev:state.draftRev }), insertText(next,span){if(span.draftRev!==state.draftRev || state.phase!=='plain') return false;assert.equal(span.start,0);assert.equal(span.end,state.draft.length);writes.push(next);state.draft=next;state.draftRev++;return true;} };
  function render(){cursor=0;const child=component({inputActions:actions,useInput:f=>f(state),sessionId:'test'}); const tree=child.type(child.props); return {select:tree.children.find(n=>n.type==='select').props,button:tree.children.find(n=>n.type==='button').props};}
  return { render, state, writes, calls, mode:()=>stored, component, unmount(){cleanups.forEach(fn=>fn?.());} };
}
test('loads under the published name with only React; absent session does not mount',()=>{assert.equal(setup().component({}),null);});
test('empty input is disabled',()=>{const b=setup({draft:'  '}).render().button;assert.equal(b.disabled,true);assert.match(b.title,/先输入/);});
for (const phase of ['claimed','sending','submitting','adjudicating']) test(`locks both controls during ${phase}`,()=>{const r=setup({phase}).render();assert.equal(r.button.disabled,true);assert.equal(r.select.disabled,true);});
test('reference chips remain untouched',()=>{assert.equal(setup({occurrences:[{}]}).render().button.disabled,true);});
test('stored mode survives reload and can be changed',async()=>{const v=setup({stored:'code'});assert.equal(v.render().select.value,'code');v.render().select.onChange({target:{value:'design'}});assert.equal(v.mode(),'design');await v.render().button.onClick();const [url,init]=v.calls[0];assert.equal(url,'/api/enhance-prompt');assert.equal(init.method,'POST');assert.deepEqual(JSON.parse(init.body),{input:'原文',mode:'design'});});
test('unknown mode falls back to work with stable labels',()=>{const r=setup({stored:'other',locale:'en'}).render();assert.equal(r.select.value,'work');assert.equal(r.button.title,'增强提示词');});
test('replaces the whole draft, then restores the exact original',async()=>{const v=setup({draft:' 原文\n'});await v.render().button.onClick();assert.equal(v.render().button.title,'恢复原文');await v.render().button.onClick();assert.deepEqual(v.writes,['改写后',' 原文\n']);});
test('a failed request keeps the draft',async()=>{const v=setup({respond:async()=>({ok:false,json:async()=>({error:'模型调用失败'})})});await v.render().button.onClick();assert.deepEqual(v.writes,[]);assert.equal(v.render().button.title,'模型调用失败');});
test('oversized draft never starts a request',async()=>{const v=setup({draft:'字'.repeat(20000)});await v.render().button.onClick();assert.equal(v.calls.length,0);});
function pending(){let finish;const v=setup({respond:()=>new Promise(r=>finish=r)});const click=v.render().button.onClick;const done=click();return {v,click,done,finish:()=>finish({ok:true,json:async()=>({text:'旧结果'})})};}
test('latest typing wins even when text changes back to the original',async()=>{const {v,done,finish}=pending();v.state.draftRev+=2;finish();await done;assert.deepEqual(v.writes,[]);assert.match(v.render().button.title,/草稿已变化/);});
test('submitting a draft while waiting prevents replacement',async()=>{const {v,done,finish}=pending();v.state.phase='sending';finish();await done;assert.deepEqual(v.writes,[]);});
test('double click starts only one request even before repaint',async()=>{const {v,click,done,finish}=pending();await click();assert.equal(v.calls.length,1);assert.equal(v.render().button.disabled,true);finish();await done;});
test('unmount aborts and ignores a late response',async()=>{const {v,done,finish}=pending();v.unmount();assert.equal(v.calls[0][1].signal.aborted,true);finish();await done;assert.deepEqual(v.writes,[]);});
