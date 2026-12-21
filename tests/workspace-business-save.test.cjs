const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const source = fs.readFileSync(__dirname + '/../portal/workspace.js','utf8');
const save = source.slice(source.indexOf('async function saveWorkspace'), source.indexOf("$('workspaceForm').addEventListener('submit'"));
const generate = source.slice(source.indexOf("$('generateBusiness').onclick"), source.indexOf("$('applyBusinessCandidate').onclick"));
function form() {
  const elements = {name:{value:'QA'},website:{value:'https://example.org'}, saveWorkspace:{}, generateBusiness:{}};
  const business = {name:'QA',website:'https://example.org'};
  const calls = [];
  const ctx = { URL, crypto:require('node:crypto'), fields:Object.keys(business), $:id=>elements[id],
    user:{uid:'owner'},database:{},epoch:1,canSave:true,dirty:true,detailsDirty:true,savingWorkspace:false,
    discoveryBusy:false,discoveryError:'',renderDiscovery(){},displayedDetailsVersion:'original',
    savedWorkspace:{},formRevision:1,readDetails:()=>({test:'edited'}),
    doc(){},serverTimestamp(){},async updateDoc(){},message:m=>{ctx.msg=m;},
    async refreshConfirmation(){},currentBusinessValues:()=>business,
    matchesSavedProfile:(v,b)=>v.draft?.name===b.name&&v.draft?.website===b.website,
    async profileRequest(owner,body){if(body){calls.push(body);return {version:'updated'};}return {draft:business,draft_digest:'fresh'};},
    async discoveryRequest(body){ctx.job=body;}
  };
  vm.createContext(ctx);
  vm.runInContext(save+'\n'+generate,ctx);
  return {ctx,calls,generate:elements.generateBusiness.onclick};
}
test('one click saves base and reviewed details using the fresh digest and displayed version',async()=>{
  const {ctx,calls}=form();await ctx.saveWorkspace();
  assert.equal(calls.length,1);assert.equal(calls[0].draft_digest,'fresh');assert.equal(calls[0].base_version,'original');
  assert.equal(ctx.dirty,false);assert.equal(ctx.detailsDirty,false);assert.match(ctx.msg,/on salvestatud/);
});
test('failed detail read preserves unsaved fields and reports partial success',async()=>{
  const {ctx}=form();ctx.profileRequest=async()=>{throw Error();};await ctx.saveWorkspace();
  assert.equal(ctx.detailsDirty,true);assert.match(ctx.msg,/Lisaväljad on vormis alles/);
});
test('a late read for an old login cannot post details',async()=>{
  const {ctx,calls}=form();const read=ctx.profileRequest;
  ctx.profileRequest=async(...args)=>{ctx.epoch++;return read(...args);};await ctx.saveWorkspace();assert.equal(calls.length,0);
});
test('later edits stay dirty and simultaneous saves cannot post twice',async()=>{
  const {ctx,calls}=form();ctx.updateDoc=async()=>{ctx.formRevision++;await ctx.saveWorkspace();};
  await ctx.saveWorkspace();assert.equal(calls.length,1);assert.equal(ctx.dirty,true);assert.equal(ctx.detailsDirty,true);
});
test('generate saves the new profile and starts the job using the fresh version',async()=>{
  const {ctx,generate}=form();await generate();assert.equal(ctx.job.draft_digest,'fresh');assert.equal(ctx.discoveryBusy,false);
});
test('mismatched profile shows a reason and does not start a job',async()=>{
  const {ctx,generate}=form();ctx.dirty=false;ctx.profileRequest=async()=>({draft:{name:'Different'},draft_digest:'other'});
  await generate();assert.equal(ctx.job,undefined);assert.match(ctx.discoveryError,/kontrolli/);
});
