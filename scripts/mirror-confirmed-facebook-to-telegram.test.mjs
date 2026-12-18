import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { LEDGER, run } from './mirror-confirmed-facebook-to-telegram.mjs';

const now = new Date('2026-12-18T12:06:00Z'); // 14:06 in Cairo
const env = {GITHUB_REF:'refs/heads/main',GITHUB_EVENT_NAME:'schedule',SLOT_CRON:'6 14 * * *',
 GITHUB_REPOSITORY:'test/fixture',TELEGRAM_CHAT_ID:'@channel_fixture',TELEGRAM_BOT_TOKEN:'fixture',PAGE_TOKEN:'fixture',GH_LEDGER_TOKEN:'fixture'};
const data = {page_id:'123', posts:[{when:'2026-12-18T14:00',status:'scheduled',kind:'reel',post_id:'456'}]};
const caption = 'الكابشن نفسه\n\n#رمضان_كريم\nhttps://example.com/';
const response = (body, status=200) => new Response(JSON.stringify(body),{status});
function fixture({phase='published', isPublished=true, loseReply=false}={}) {
 const calls=[]; let claimed=false;
 const fetcher = async (input,options) => {
  const url = String(input); calls.push({url,options});
  if (url.includes('graph.facebook.com')) {
   if (url.includes('/789?')) return response({id:'789',page_story_id:'123_890'});
   if (url.includes('/123_890?')) return response({id:'123_890',from:{id:'123'},is_published:isPublished,message:caption,permalink_url:'https://www.facebook.com/123/posts/890'});
   return response({id:'456',from:{id:'123'},description:caption,status:{publishing_phase:{publish_status:phase}},permalink_url:'/reel/456'});
  }
  if (url.includes('api.github.com')) {
   const req = JSON.parse(options.body); assert.equal(req.branch,LEDGER);
   if (req.sha) return response({});
   if (claimed) return response({},422);
   claimed=true; return response({content:{sha:'a'.repeat(40)}},201);
  }
  if (loseReply) throw new Error('mock lost reply');
  return response({ok:true,result:{message_id:7}});
 };
 return {calls,fetcher, sends:()=>calls.filter(x=>x.url.includes('api.telegram.org'))};
}
const quiet = () => {};
const runWith = (f,overrides={}) => run({data,env,now,fetcher:f.fetcher,log:quiet,...overrides});

test('published reel sends exact caption plus link, only once across retries',async()=>{
 const f=fixture(); await runWith(f); await runWith(f);
 assert.equal(f.sends().length,1);
 assert.deepEqual(JSON.parse(f.sends()[0].options.body),{chat_id:'@channel_fixture',text:caption+'\n\nhttps://www.facebook.com/reel/456'});
 assert.ok(f.calls[1].url.endsWith(createHash('sha256').update('456').digest('hex')+'.json'));
});
test('only one concurrent send can win the create-only claim',async()=>{
 const f=fixture(); await Promise.all([runWith(f),runWith(f)]); assert.equal(f.sends().length,1);
});
test('scheduled-only reel never claims or sends',async()=>{
 const f=fixture({phase:'scheduled'}); await runWith(f); assert.equal(f.calls.length,1); assert.equal(f.sends().length,0);
});
test('photo resolves published Page ID and uses that ID to dedupe',async()=>{
 const f=fixture(); const p={...data,posts:[{...data.posts[0],kind:'photo',post_id:'789'}]};
 await runWith(f,{data:p}); assert.equal(f.sends().length,1);
 assert.ok(f.calls[2].url.endsWith(createHash('sha256').update('123_890').digest('hex')+'.json'));
 const notLive=fixture({isPublished:false}); await runWith(notLive,{data:p}); assert.equal(notLive.sends().length,0);
});
test('lost response retains claim and retry cannot send again',async()=>{
 const f=fixture({loseReply:true}); await runWith(f); await runWith(f); assert.equal(f.sends().length,1);
});
test('non-main and manual dry runs make zero API calls',async()=>{
 const f=fixture(); await runWith(f,{env:{...env,GITHUB_REF:'refs/heads/review'}});
 await runWith(f,{env:{...env,GITHUB_EVENT_NAME:'workflow_dispatch',SLOT_MANUAL:'14:00',MIRROR_MANUAL_LIVE:'false'}});
 assert.equal(f.calls.length,0);
});
test('a non-verifiable story, wrong slot and a late schedule make zero API calls', async()=>{
 const f=fixture(); await runWith(f,{data:{...data,posts:[{...data.posts[0],kind:'story'}]}});
 await runWith(f,{env:{...env,SLOT_CRON:'51 20 * * *'}}); await runWith(f,{now:new Date('2026-12-18T21:59:00Z')});
 assert.equal(f.calls.length,0);
});
