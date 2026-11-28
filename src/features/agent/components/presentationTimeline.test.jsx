import {describe,it,expect} from 'vitest';
import {arrangePresentationTimeline} from './presentationTimeline';
const deck={id:'a'.repeat(32),deck:{slides:[{title:'One'}]},status:'completed'};
const user={id:1,role:'user',content:'Create'};
const result=(id,tool='get_presentation')=>({id,kind:'tool_result',content:JSON.stringify({tool,result:deck})});
describe('presentation delivery order',()=>{
 it('keeps pending delivery hidden during generation, with progress visible',()=>{
  const progress={id:3,kind:'tool_result',tool:'report_presentation_progress',result:{ok:true,data:{message:'Checking sources'}}};
  const items=arrangePresentationTimeline([user,result(2),progress],true);
  expect(items.some(item=>item.presentationDelivery)).toBe(false);
  expect(items.at(-1).presentationProgress).toBe('Checking sources');
 });
 it('puts exactly one latest card after the final answer',()=>{
  const answer={id:6,role:'assistant',content:'Done'};
  const items=arrangePresentationTimeline([user,result(2,'create_presentation'),result(4),result(5),answer]);
  expect(items.map(item=>item.id)).toEqual([1,6]);
  expect(items.at(-1).presentationDeliveries.map(item=>item.id)).toEqual([5]);
 });
 it('keeps earlier turn delivery visible while the next turn runs',()=>{
  const next={id:8,role:'user',content:'Revise'};
  expect(arrangePresentationTimeline([user,result(2),{id:3,role:'assistant',content:'Done'},next,result(9)],true).map(item=>item.id)).toEqual([1,3,8]);
 });
 it('replaces abandoned drafts of the same deck while retaining distinct deliverables',()=>{
  const draft={...result(2),result:{...deck,id:'b'.repeat(32),deck:{title:'Product',slides:[{}]}}};
  const replacement={...result(3),result:{...deck,deck:{title:'Product',slides:Array(6).fill({})}}};
  const other={...result(4),result:{...deck,id:'c'.repeat(32),deck:{title:'Another deck',slides:[{}]}}};
  const answer={id:5,role:'assistant',content:'Done'};
  const items=arrangePresentationTimeline([user,draft,replacement,other,answer]);
  expect(items.map(item=>item.id)).toEqual([1,5]);
  expect(items[1].presentationDeliveries.map(item=>item.id)).toEqual([3,4]);
 });
 it('keeps each delivery owned by its corresponding reply',()=>{
  const items=arrangePresentationTimeline([user,result(2),{id:3,role:'assistant',content:'Saved'},
   {id:8,role:'user',content:'Finish it'},result(9),{id:10,role:'assistant',content:'Done'}]);
  expect(items.map(item=>item.id)).toEqual([1,3,8,10]);
  expect(items[1].presentationDeliveries[0].id).toBe(2);
  expect(items[3].presentationDeliveries[0].id).toBe(9);
 });
});

it('unwraps merged persistent progress payloads',()=>{
 const entry={id:4,kind:'trace',type:'trace',tool:'report_presentation_progress',result:{tool:'report_presentation_progress',result:{ok:true,data:{message:'Checking the preview'}}}};
 expect(arrangePresentationTimeline([entry],true)[0].presentationProgress).toBe('Checking the preview');
});

it('wraps tool-only delivery in an assistant reply without attaching it to the next user',()=>{
 const next={id:8,role:'user',content:'Another request'};
 const items=arrangePresentationTimeline([user,result(2),next]);
 expect(items[1].role).toBe('assistant');
 expect(items[1].presentationDeliveries[0].id).toBe(2);
 expect(items[2]).toBe(next);
});

it('deduplicates replayed presentation progress entries by invocationId and consecutive text',()=>{
 const fromSnapshot={id:-10,kind:'tool_result',invocationId:'inv-1',content:JSON.stringify({tool:'report_presentation_progress',invocationId:'inv-1',result:{message:'Preparing 6 navy slides'}})};
 const fromTrace={id:11,kind:'trace',type:'trace',invocationId:'inv-1',tool:'report_presentation_progress',result:{ok:true,data:{message:'Preparing 6 navy slides'}}};
 const duplicateText={id:12,kind:'trace',type:'trace',invocationId:'inv-2',tool:'report_presentation_progress',result:{ok:true,data:{message:'Preparing 6 navy slides'}}};
 const nextStep={id:13,kind:'trace',type:'trace',invocationId:'inv-3',tool:'report_presentation_progress',result:{ok:true,data:{message:'Checking slide previews'}}};
 const items=arrangePresentationTimeline([user,fromSnapshot,fromTrace,duplicateText,nextStep],true);
 expect(items.filter(item=>item.presentationProgress).map(item=>item.presentationProgress)).toEqual([
  'Preparing 6 navy slides',
  'Checking slide previews',
 ]);
});
