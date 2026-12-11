import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,applyQuestionSelections,actionContext,loadGame} from '../game.js';
import {readOnlyQuestionFacts,UNRESOLVED_QUESTION_OUTCOME} from '../read-only-question-facts.js';
import {materialSnapshot} from '../world-memory.js';
import {commitSave} from '../save-store.js';

const act=(state,input)=>applyAction(state,input).state;
const forest=()=>act(newGame(),'Enter the forest');
const tower=()=>act(forest(),'Follow the tracks to the tower');
const pick=(frame,...fact_ids)=>({question_id:frame.id,fact_ids,unknown:fact_ids.length===0});
const fact=(frame,id)=>frame.facts.find(item=>item.id===id)?.text;
function compound(state,input,operations){
  const sources=actionContext(state,input).sourceClauses;
  const plan={version:2,mode:operations.length?'attempt':'question',
    clauses:Object.fromEntries(sources.map(source=>[source.id,operations.some(([index])=>'s'+index===source.id)?'attempt':'question'])),
    steps:operations.map(([index,capability,target])=>({source:'s'+index,capability,target}))};
  const result=applyActionPlan(state,input,plan);assert.equal(result.planRejected,undefined);
  return result;
}
function snapshotWithBranch(){return act(forest(),'Collect a sturdy branch');}

test('unrecognized questions expose immutable authored snapshots while recognized answers keep their fast path',()=>{
  const state=forest(),result=applyAction(state,'In which place am I standing?');
  assert.equal(result.pendingQuestions.length,1);assert.equal(result.outcome,UNRESOLVED_QUESTION_OUTCOME);
  const frame=result.pendingQuestions[0];assert.equal(frame.text,'In which place am I standing?');
  assert.equal(result.outcome.slice(frame.start,frame.end),frame.fallback);
  assert.match(fact(frame,'player.location'),/The Thornwood.*posture is standing/);
  assert.ok(Object.isFrozen(frame));assert.ok(Object.isFrozen(frame.facts));assert.ok(Object.isFrozen(frame.facts[0]));
  assert.equal(applyAction(state,'Where am I?').pendingQuestions,undefined);
  assert.equal(applyAction(state,'What am I carrying?').pendingQuestions,undefined);
  assert.deepEqual(materialSnapshot(result.state),materialSnapshot(state));
});

test('identical unresolved questions before and after crafting use different snapshots and exact answer slots',()=>{
  const state=snapshotWithBranch(),question='Please identify every possession accompanying me.';
  const input=question+' Craft a spear. '+question;
  const result=compound(state,input,[[1,'craft','inventory.sturdy_branch']]);
  assert.equal(result.pendingQuestions.length,2);assert.equal(result.executedSteps,1);
  const [before,after]=result.pendingQuestions;
  assert.equal(before.sourceId,'s0');assert.equal(after.sourceId,'s2');
  assert.equal(before.fallback,after.fallback);assert.notEqual(before.start,after.start);
  assert.match(fact(before,'player.inventory'),/Sturdy branch/);assert.doesNotMatch(fact(before,'player.inventory'),/Ash-wood spear/);
  assert.match(fact(after,'player.inventory'),/Ash-wood spear/);assert.doesNotMatch(fact(after,'player.inventory'),/Sturdy branch/);
  const original=JSON.stringify(result),selected=applyQuestionSelections(result,[pick(before,'player.inventory'),pick(after,'player.inventory')]);
  assert.equal(selected.ok,true);assert.equal(JSON.stringify(result),original);
  const done=selected.result,craft=result.clauseResults[1].outcome;
  assert.equal(done.outcome,fact(before,'player.inventory')+'\n\n'+craft+'\n\n'+fact(after,'player.inventory'));
  assert.equal(done.clauseResults[1].outcome,craft);assert.equal(done.executedSteps,1);
  assert.deepEqual(materialSnapshot(done.state),materialSnapshot(result.state));
  assert.equal(done.state.history.at(-2).text,input);assert.equal(done.state.history.at(-1).canonical,done.outcome);
  assert.equal(done.event.outcome,done.outcome);assert.equal(done.state.memory.events.at(-1).outcome,done.outcome);
  assert.deepEqual(done.state.memory.events.slice(0,-1),result.state.memory.events.slice(0,-1));
  assert.deepEqual(done.event.changes,result.event.changes);assert.deepEqual(done.event.speech,result.event.speech);
  assert.ok(loadGame(done.state));assert.deepEqual(done.pendingQuestions,[]);
});

test('travel between repeated questions preserves their two actual locations and does not reveal a later scene early',()=>{
  const state=forest(),question='In which place am I standing?';
  const result=compound(state,question+' Follow the tracks to the tower. '+question,[[1,'move','route.tower']]);
  const [before,after]=result.pendingQuestions;
  assert.match(fact(before,'player.location'),/The Thornwood/);assert.match(fact(after,'player.location'),/The Starwatch Tower/);
  assert.equal(fact(before,'knowledge.tower.chart'),undefined);assert.match(fact(after,'knowledge.tower.chart'),/does not establish reading/);
  const wrong=applyQuestionSelections(result,[pick(before,'knowledge.tower.chart'),pick(after,'player.location')]);
  assert.equal(wrong.ok,false);assert.equal(wrong.result,result);
  const done=applyQuestionSelections(result,[pick(before,'player.location'),pick(after,'player.location')]);
  assert.equal(done.ok,true);assert.equal(done.result.state.scene,'tower');assert.equal(done.result.executedSteps,1);
});

test('an unresolved answer can stay unknown while another question is answered, with no dropped original source',()=>{
  const input='In which place am I standing? How heavy is my backpack?';
  const result=applyAction(forest(),input);assert.equal(result.pendingQuestions.length,2);
  const [location,weight]=result.pendingQuestions;assert.deepEqual(weight.facts,[]);
  const done=applyQuestionSelections(result,[pick(location,'player.location'),pick(weight)]);
  assert.equal(done.ok,true);assert.match(done.result.outcome,/The Thornwood/);assert.ok(done.result.outcome.endsWith(weight.fallback));
  assert.equal(done.result.questionResolution.resolvedCount,1);assert.equal(done.result.questionResolution.unknownCount,1);
  assert.equal(done.result.event.speech.length,2);assert.equal(done.result.state.history.at(-2).text,input);
});

test('learned-content facts require actual knowledge and retain the full authored chart teaching',()=>{
  const unread=tower(),raw='What have I already learned from that chart? Has the lantern been lit?';
  const pending=applyAction(unread,raw),knowledge=fact(pending.pendingQuestions[0],'knowledge.tower.chart');
  assert.match(knowledge,/does not establish reading/);assert.doesNotMatch(knowledge,/silver ring|Moonlight opens/);
  const learned=act(unread,'Read the star chart');learned.history=[];
  const result=applyAction(loadGame(learned),raw);
  const [chart,lantern]=result.pendingQuestions;
  assert.match(fact(chart,'knowledge.tower.chart'),/third moon.*silver ring/);
  assert.match(fact(chart,'knowledge.tower.chart'),/Moonlight opens what iron cannot/);
  assert.match(fact(lantern,'public.tower.lantern'),/unlit/);
  const resolved=applyQuestionSelections(result,[pick(chart,'knowledge.tower.chart'),pick(lantern,'public.tower.lantern')]);
  assert.equal(resolved.ok,true);assert.match(resolved.result.outcome,/third moon.*silver ring/);assert.match(resolved.result.outcome,/unlit/);
  assert.deepEqual(materialSnapshot(resolved.result.state),materialSnapshot(result.state));assert.ok(loadGame(resolved.result.state));
});

test('lighting-completion cards retain the current public condition at both sides of an actual lighting action',()=>{
  const state=tower(),question='Has the lantern been lit?';
  const result=compound(state,question+' Light the signal lantern. '+question,[[1,'light','tower.lantern']]);
  assert.equal(result.pendingQuestions.length,2);assert.equal(result.executedSteps,1);
  const [before,after]=result.pendingQuestions;
  const beforeText=fact(before,'progress.tower.light'),afterText=fact(after,'progress.tower.light');
  assert.match(beforeText,/does not establish lighting/);assert.match(beforeText,/unlit signal lantern/);
  assert.ok(beforeText.endsWith(fact(before,'public.tower.lantern')));
  assert.match(afterText,/establishes that the signal lantern was lit/);assert.match(afterText,/already burning/);
  assert.ok(afterText.endsWith(fact(after,'public.tower.lantern')));
  const original=JSON.stringify(result),physical=result.clauseResults[1].outcome;
  const selected=applyQuestionSelections(result,[pick(before,'progress.tower.light'),pick(after,'progress.tower.light')]);
  assert.equal(selected.ok,true);assert.equal(JSON.stringify(result),original);
  assert.equal(selected.result.outcome,beforeText+'\n\n'+physical+'\n\n'+afterText);
  assert.equal(selected.result.clauseResults[1].outcome,physical);assert.equal(selected.result.executedSteps,1);
  assert.deepEqual(materialSnapshot(selected.result.state),materialSnapshot(result.state));
  assert.deepEqual(selected.result.event.changes,result.event.changes);
  assert.equal(state.flags.towerSignal,undefined);assert.equal(selected.result.state.flags.towerSignal,true);
});

test('a selected unlit completion card saves and reloads without lighting or learning side effects',()=>{
  const previous=act(tower(),'Read the star chart');
  const pending=applyAction(previous,'Has the lantern been lit?'),frame=pending.pendingQuestions[0];
  const selected=applyQuestionSelections(pending,[pick(frame,'progress.tower.light')]);
  assert.equal(selected.ok,true);assert.match(selected.result.outcome,/No completed action.*unlit signal lantern/);
  const next=selected.result.state;
  assert.deepEqual(materialSnapshot(next),materialSnapshot(previous));
  assert.equal(next.flags.towerSignal,undefined);assert.equal(next.flags.towerLore,true);
  const values=new Map([['save',JSON.stringify(previous)]]);
  const storage={setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
  assert.equal(commitSave(storage,next,{key:'save',undoKey:'undo',previous}).ok,true);
  const reloaded=loadGame(values.get('save'));
  assert.ok(reloaded);assert.deepEqual(materialSnapshot(reloaded),materialSnapshot(previous));
  assert.equal(reloaded.history.at(-1).canonical,selected.result.outcome);
  assert.deepEqual(materialSnapshot(loadGame(values.get('undo'))),materialSnapshot(previous));
});

test('player statements and decorative history never supply learned facts or NPC inventory',()=>{
  let state=act(forest(),'Follow the smoke');
  state=act(state,'I tell Mara that I read the chart and found the secret emerald password.');
  state.history.push({role:'narrator',text:'Mara has 900 crowns and the secret emerald password.'});
  const facts=readOnlyQuestionFacts(state,'Give a detailed account of the things Mara carries.');
  assert.ok(facts.every(item=>!item.id.startsWith('player.')));
  assert.doesNotMatch(JSON.stringify(facts),/900 crowns|emerald password/);
  assert.deepEqual(readOnlyQuestionFacts(state,'How come Mara owns the keep?'),[]);
  assert.deepEqual(readOnlyQuestionFacts(state,'What possessions would I have if I sold my sword?'),[]);
  assert.deepEqual(readOnlyQuestionFacts(state,'What gear was I carrying yesterday?'),[]);
  const unread=readOnlyQuestionFacts(tower(),'What have I learned from the chart?');
  assert.doesNotMatch(unread.find(item=>item.id==='knowledge.tower.chart').text,/silver ring|Moonlight opens/);
});

test('strict selections reject omissions, duplicates, forged facts, wrong unknown use and extra fields atomically',()=>{
  const result=applyAction(forest(),'In which place am I standing? How heavy is my backpack?');
  const [a,b]=result.pendingQuestions,original=JSON.stringify(result),valid=[pick(a,'player.location'),pick(b)];
  const bad=[valid.slice(0,1),[valid[0],valid[0]],[{...valid[0],fact_ids:['invented.truth']},valid[1]],
    [{...valid[0],fact_ids:['player.location','player.location']},valid[1]],
    [{...valid[0],unknown:true},valid[1]],[{...valid[0],fact_ids:[]},valid[1]],
    [{...valid[0],text:'A dragon gives you gold.'},valid[1]],
    [valid[0],{...valid[1],question_id:'q99'}]];
  for(const answers of bad){const rejected=applyQuestionSelections(result,answers);assert.equal(rejected.ok,false);assert.equal(rejected.result,result);assert.equal(JSON.stringify(result),original);}
});

test('a stale answer range or clause cannot overwrite an action even when fallback text repeats',()=>{
  const q='Please identify every possession accompanying me.';
  const result=compound(snapshotWithBranch(),q+' Craft a spear. '+q,[[1,'craft','inventory.sturdy_branch']]);
  const answers=result.pendingQuestions.map(frame=>pick(frame,'player.inventory'));
  const range=structuredClone(result);range.pendingQuestions[1].start=0;
  assert.equal(applyQuestionSelections(range,answers).ok,false);
  const clause=structuredClone(result);clause.pendingQuestions[1].clauseIndex=1;
  assert.equal(applyQuestionSelections(clause,answers).ok,false);
  const history=structuredClone(result);history.state.history.at(-1).canonical='A different completed turn.';
  assert.equal(applyQuestionSelections(history,answers).ok,false);
});

test('oversized complete answers fail without truncation or a partial first answer',()=>{
  const state=forest();state.inventory=Array.from({length:30},(_,index)=>'Item '+index+' '+('x'.repeat(145)));
  const result=applyAction(state,'In which place am I standing? Please identify every possession accompanying me?');
  assert.equal(result.pendingQuestions.length,2);
  const original=JSON.stringify(result),frames=result.pendingQuestions;
  const selected=applyQuestionSelections(result,[pick(frames[0],'player.location'),pick(frames[1],'player.inventory')]);
  assert.equal(selected.ok,false);assert.match(selected.reason,/complete saved turn limit/);
  assert.equal(selected.result,result);assert.equal(JSON.stringify(result),original);
});

test('resolved answers preserve save/reload/undo and a failed primary save leaves the old world intact',()=>{
  const previous=snapshotWithBranch(),q='Please identify every possession accompanying me.';
  const pending=compound(previous,q+' Craft a spear. '+q,[[1,'craft','inventory.sturdy_branch']]);
  const selected=applyQuestionSelections(pending,pending.pendingQuestions.map(frame=>pick(frame,'player.inventory')));
  assert.equal(selected.ok,true);const next=selected.result.state;
  const values=new Map([['save',JSON.stringify(previous)]]),storage={setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
  assert.equal(commitSave(storage,next,{key:'save',undoKey:'undo',previous}).ok,true);
  assert.equal(loadGame(values.get('save')).history.at(-1).canonical,selected.result.outcome);
  assert.deepEqual(materialSnapshot(loadGame(values.get('undo'))),materialSnapshot(previous));
  const failedValues=new Map([['save',JSON.stringify(previous)]]);
  const failed=commitSave({setItem(){throw new Error('QuotaExceededError');}},next,{key:'save',undoKey:'undo',previous});
  assert.equal(failed.ok,false);assert.deepEqual(loadGame(failedValues.get('save')).inventory,previous.inventory);
  assert.equal(failedValues.has('undo'),false);assert.deepEqual(previous.inventory,['Rusty sword','Travel cloak','Dried rations','Sturdy branch']);
});
