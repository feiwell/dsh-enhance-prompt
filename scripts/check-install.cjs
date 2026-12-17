// Static package preflight. Does not install the plugin or call a model.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const root = path.resolve(process.argv[2] ?? '.');
const app = process.argv[3] ?? process.env.DSH_APP_DIR;
const read = rel => fs.readFileSync(path.resolve(root, rel), 'utf8');
(async () => {
  const pkg = JSON.parse(read('package.json'));
  const decl = pkg.dsh.client;
  assert.equal(decl.platform, 'web');
  assert(decl.inject.includes('@deepseek-ai/dsh-client-ui-conversation'));
  const patch = read(pkg.dsh.bundle.patch);
  assert(patch.split(/\r?\n/).some(l => l.trim() === '- insert:'));
  assert(patch.split(/\r?\n/).some(l => l.trim().replace(/^name:\s*['"]?|['"]$/g, '') === pkg.name));
  assert(pkg.engines.dsh && pkg.engines.node);
  for (const locale of ['zh','en']) {
    const { meta } = JSON.parse(read(pkg.exports['./locale/*.json'].replace('*',locale)));
    assert(meta.title && meta.description);
  }
  assert(read(pkg.exports['./icon']).includes('<svg'));
  assert(read(pkg.exports['./purpose'].types).includes('LlmRequestPurposeMap'));
  let def;
  vm.runInNewContext(read(pkg.exports['./client']), { window: {__ModuleLoader__: {load(value){def=value;}}} });
  assert.equal(def.id, pkg.name, 'loader id must match the package');
  const client = def.factory(name => {
    assert.ok(name === 'react' || name === '@deepseek-ai/dsh-client-ui-primitives/client', `unexpected client dependency: ${name}`);
    return {};
  });
  assert.equal(typeof client.apply,'function');
  const host = await import(pathToFileURL(path.resolve(root,pkg.exports['.'])));
  assert.equal(typeof host.apply,'function');
  assert.deepEqual(host.inject, ['commands','llm','agentDefaultModel','webServer']);
  console.log('PASS package resources, patch, Host and Client entry points');
  if (app) {
    const resolve = name => path.dirname(require.resolve('@deepseek-ai/'+name+'/package.json',{paths:[path.resolve(app)]}));
    for (const name of ['dsh-commands','dsh-llm','dsh-agent-default-model','dsh-host-webserver','dsh-client-locale']) resolve(name);
    const conv = resolve('dsh-client-ui-conversation');
    const bundle = fs.readFileSync(path.join(conv,'lib/client.js'),'utf8');
    for (const symbol of ['conversation.input.right','captureInsertion','insertText','draftRev']) assert(bundle.includes(symbol), 'missing composer feature: '+symbol);
    console.log('PASS installed service packages and composer symbols (static, not live registration)');
  } else console.log('SKIP installed DSH checks: no app directory supplied');
})().catch(err => { console.error(err); process.exitCode=1; });
