import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,applyAction,applyActionPlan,loadGame} from '../game.js';
import {AFFORDANCE_SCENES} from '../world-affordances.js';
import {resolveConsumptionRequest} from '../action-contracts.js';
import {actionPlanNeedsConfirmation} from '../action-runtime.js';

const at=(scene='camp')=>({...newGame(),scene,hp:10});
const foodState=state=>({scene:state.scene,hp:state.hp,gold:state.gold,
  inventory:state.inventory,stewUsed:state.flags.stewUsed});
const plan=target=>({mode:'attempt',steps:[{capability:'eat',target}]});
const ordered=(requests,targets)=>({version:2,mode:'attempt',
  clauses:Object.fromEntries(requests.map((_,index)=>['s'+index,'attempt'])),
  steps:targets.map((target,index)=>({source:'s'+index,capability:'eat',target}))});

test('a named unavailable food, drink, or non-food cannot consume a different available item',()=>{
  const state=at(),before=structuredClone(state);
  for(const input of ['Drink some water','Eat some bread','Eat my sword',
    'Eat poisoned rations','Eat Mara\'s rations','Eat Gorren\'s food','Drink my dried rations']){
    for(const result of [applyAction(state,input),applyActionPlan(state,input,plan('camp.stew')),
      applyActionPlan(state,input,plan('inventory.dried_rations'))]){
      assert.deepEqual(foodState(result.state),foodState(state),input);
      assert.doesNotMatch(result.outcome,/You eat your dried rations|Mara serves a bowl|recover \d+ health/i,input);
    }
  }
  assert.deepEqual(state,before,'admission and rejected previews leave the caller state intact');
});

test('taking, sharing, or asking about food does not authorize eating it',()=>{
  const state=at();
  for(const input of ['Take the stew','Take my food','Share the stew with Mara',
    'Pick up my rations to eat later','Ask Mara for some stew','Ask Mara to eat my rations',
    'Share my rations','Drop my rations','Offer my rations','Store my rations',
    'Pass my rations','Lend my rations','Keep my rations']){
    for(const result of [applyAction(state,input),applyActionPlan(state,input,plan('camp.stew')),
      applyActionPlan(state,input,plan('inventory.dried_rations'))]){
      assert.deepEqual(foodState(result.state),foodState(state),input);
    }
  }
});

test('whole current target names retain supported consumption in both execution routes',()=>{
  for(const [target,inputs,gain] of [
    ['inventory.dried_rations',['Eat dried rations','I eat my rations','I eat some of my dried rations','Consume my dried rations','I quietly chew my rations'],5],
    ['camp.stew',['Eat some stew','I consume the soup','Drink some stew','I eat one serving of stew'],8]
  ])for(const input of inputs)for(const mode of ['direct','plan']){
    const state=at(),result=mode==='direct'?applyAction(state,input):applyActionPlan(state,input,plan(target));
    assert.equal(result.state.hp,state.hp+gain,input+' '+mode);
    assert.equal(result.state.inventory.includes('Dried rations'),target!=='inventory.dried_rations',input);
    assert.equal(result.state.flags.stewUsed,target==='camp.stew',input);
    assert.equal(result.state.turn,state.turn+1,'one submission still commits only one turn');
  }
});

test('ownership distinguishes carried food from Mara\'s offered serving',()=>{
  for(const [input,target] of [['Eat my food','inventory.dried_rations'],['Eat food from my pack','inventory.dried_rations'],
    ['Eat Mara\'s stew','camp.stew'],['Eat her stew','camp.stew']]){
    const state=at();
    for(const result of [applyAction(state,input),applyActionPlan(state,input,plan(target))]){
      assert.equal(result.state.flags.stewUsed,target==='camp.stew',input);
      assert.equal(result.state.inventory.includes('Dried rations'),target!=='inventory.dried_rations',input);
    }
  }
});

test('a vague food target cannot let a proposed plan choose between two available foods',()=>{
  const state=at();
  for(const result of [applyAction(state,'Eat some food'),
    applyActionPlan(state,'Eat some food',plan('camp.stew')),
    applyActionPlan(state,'Eat some food',plan('inventory.dried_rations'))]){
    assert.deepEqual(foodState(result.state),foodState(state));
    assert.match(result.outcome,/which|more than one|specific|ambiguous/i);
  }
});

test('a sample or a different quantity is not replaced with consumption of one whole ration or serving',()=>{
  const state=at();
  for(const input of ['Taste the stew','Sip the soup','Partially eat my rations','Eat a bite of my rations',
    'Eat half my rations','Eat two servings of stew','Drink a little water']){
    for(const result of [applyAction(state,input),applyActionPlan(state,input,plan('camp.stew')),
      applyActionPlan(state,input,plan('inventory.dried_rations'))])assert.deepEqual(foodState(result.state),foodState(state),input);
  }
});

test('an unresolved simultaneous action is not discarded to execute only eating',()=>{
  const state=at(),input='Eat my rations while handing the stew to Mara';
  for(const result of [applyAction(state,input),applyActionPlan(state,input,plan('inventory.dried_rations'))])
    assert.deepEqual(foodState(result.state),foodState(state));
  const constrained=applyAction(state,'Eat my rations while staying here');
  assert.equal(constrained.state.hp,state.hp+5);
  assert.equal(constrained.state.scene,state.scene);
  assert.equal(constrained.state.flags.stewUsed,false);
});

test('food contact and ingestion restrictions retain their exact target instead of disappearing',()=>{
  const state=at();
  for(const [input,target] of [
    ['Chew my rations without swallowing them','inventory.dried_rations'],
    ['Eat my rations without consuming them','inventory.dried_rations'],
    ['Eat the stew but leave it untouched','camp.stew'],
    ['Eat the stew without touching it','camp.stew']
  ])for(const result of [applyAction(state,input),applyActionPlan(state,input,plan(target))]){
    assert.deepEqual(foodState(result.state),foodState(state),input);
    assert.match(result.outcome,/restriction|conflict|untouched|not.*consume/i,input);
  }
  for(const [input,target,gain] of [
    ['Eat my rations without eating the stew','inventory.dried_rations',5],
    ['Eat the stew without touching my rations','camp.stew',8]
  ])for(const result of [applyAction(state,input),applyActionPlan(state,input,plan(target))]){
    assert.equal(result.state.hp,state.hp+gain,input);
    assert.equal(result.state.flags.stewUsed,target==='camp.stew',input);
    assert.equal(result.state.inventory.includes('Dried rations'),target!=='inventory.dried_rations',input);
  }
});

test('a consumed or absent food cannot silently use another food or heal through the rest fallback',()=>{
  for(const scene of AFFORDANCE_SCENES){
    const state=at(scene);state.inventory=state.inventory.filter(item=>item!=='Dried rations');
    state.flags.stewUsed=true;
    for(const input of ['Eat my rations','Eat the stew','Drink some water','Eat bread']){
      const result=applyAction(state,input);
      assert.deepEqual(foodState(result.state),foodState(state),scene+' '+input);
    }
  }
  let state=applyAction(at(),'Eat some stew').state;
  const repeated=applyAction(state,'Eat some stew again');
  assert.deepEqual(foodState(repeated.state),foodState(state));
});

test('a known food pronoun survives reload and does not permit substitution after consumption',()=>{
  let state=applyAction(at(),'Inspect my rations').state;
  state=loadGame(JSON.stringify(state));
  const eaten=applyAction(state,'Eat them');
  assert.equal(eaten.state.inventory.includes('Dried rations'),false);
  assert.equal(eaten.state.flags.stewUsed,false);
  assert.equal(eaten.state.hp,state.hp+5);
  const repeat=applyActionPlan(loadGame(JSON.stringify(eaten.state)),'Eat them',plan('camp.stew'));
  assert.deepEqual(foodState(repeat.state),foodState(eaten.state));
});

test('an unsupported later food preserves the completed prefix and stops subsequent consumption',()=>{
  const state=at(),requests=['I eat my rations.','I drink some water.','I eat the stew.'];
  const result=applyActionPlan(state,requests.join(' '),ordered(requests,
    ['inventory.dried_rations','camp.stew','camp.stew']));
  assert.equal(result.state.hp,state.hp+5);
  assert.equal(result.state.inventory.includes('Dried rations'),false);
  assert.equal(result.state.flags.stewUsed,false);
  assert.equal(result.executedSteps,1);
  assert.equal(result.state.turn,state.turn+1);
  assert.match(result.outcome,/earlier completed parts remain in effect/i);
});

test('each consumption target is resolved against its actual intermediate state',()=>{
  const state=at(),requests=['I eat the stew.','I eat some food.'];
  const result=applyActionPlan(state,requests.join(' '),ordered(requests,['camp.stew','inventory.dried_rations']));
  assert.equal(result.state.hp,state.hp+13);
  assert.equal(result.state.inventory.includes('Dried rations'),false);
  assert.equal(result.state.flags.stewUsed,true);
  assert.equal(result.executedSteps,2);
  assert.equal(result.state.turn,state.turn+1);
});

test('questions, promises, reports, refusals, and conditions containing food actions remain nonconsuming',()=>{
  const state=at();
  for(const input of ['Can I eat my rations?','I promise Mara that I will eat the stew.',
    'I tell Mara that I ate my rations.','I do not eat the stew.',
    'If Mara agrees, I will eat the stew.','I ask Mara whether I can eat my rations.']){
    for(const result of [applyAction(state,input),applyActionPlan(state,input,plan('camp.stew')),
      applyActionPlan(state,input,plan('inventory.dried_rations'))])assert.deepEqual(foodState(result.state),foodState(state),input);
  }
});

test('contextual food proposals accept unfamiliar verbs while retaining consequential confirmation',()=>{
  for(const [input,target,gain] of [
    ['I tuck into my dried rations.','inventory.dried_rations',5],
    ['I finish the food from my own pack.','inventory.dried_rations',5],
    ['I savor her stew.','camp.stew',8],
    ['I help myself to a bowl of her stew and eat it here.','camp.stew',8]
  ]){
    const state=at(),proposed=plan(target);
    assert.equal(resolveConsumptionRequest(state,input).requested,false,'unfamiliar verbs still need interpretation');
    assert.deepEqual(foodState(applyAction(state,input).state),foodState(state),'the shortcut cannot infer consumption');
    assert.equal(actionPlanNeedsConfirmation(state,proposed),true,'the interpreted serving/ration still has consequences');
    for(const proposal of [proposed,{version:2,mode:'attempt',clauses:{s0:'attempt'},
      steps:[{source:'s0',capability:'eat',target}]}]){
      const result=applyActionPlan(state,input,proposal);
      assert.equal(result.state.hp,state.hp+gain,input);
      assert.equal(result.state.inventory.includes('Dried rations'),target!=='inventory.dried_rations',input);
      assert.equal(result.state.flags.stewUsed,target==='camp.stew',input);
      assert.equal(result.executedSteps,1,input);
      assert.equal(result.state.turn,state.turn+1,input);
    }
  }
});

test('authored descriptors and carried ownership coexist with an independently owned excluded object',()=>{
  const state=at(),input="Eat the dried food from my own pack; leave Mara's pot alone.";
  const proposed={version:2,mode:'attempt',clauses:{s0:'attempt',s1:'constraint'},
    steps:[{source:'s0',capability:'eat',target:'inventory.dried_rations'}]};
  const result=applyActionPlan(state,input,proposed);
  assert.equal(result.state.hp,state.hp+5);
  assert.equal(result.state.inventory.includes('Dried rations'),false);
  assert.equal(result.state.flags.stewUsed,false,'the other owned object stays untouched');
  assert.equal(result.executedSteps,1);
  assert.equal(result.state.turn,state.turn+1);
  const wrong=applyActionPlan(state,input,{...proposed,steps:[{...proposed.steps[0],target:'camp.stew'}]});
  assert.deepEqual(foodState(wrong.state),foodState(state),'the model cannot swap that identity');
});

test('unfamiliar food wording cannot bypass explicit identity, portion, ownership, or method conflicts',()=>{
  const state=at();
  for(const input of [
    'I savor some water.','I finish the bread.','I savor my sword.',
    'I finish poisoned rations.',"I savor Mara's rations.","I savor Gorren's stew.",
    'I finish two servings of stew.','I savor a spoonful of stew.',
    'I help myself to her stew for later.',
    'I savor my rations without swallowing them.',
    'I finish the stew but leave it untouched.',
    'I finish the stew while handing my rations to Mara.',
    'I help myself to a bowl of her stew and give it to Mara.'
  ])for(const target of ['camp.stew','inventory.dried_rations']){
    const result=applyActionPlan(state,input,plan(target));
    assert.deepEqual(foodState(result.state),foodState(state),input+' -> '+target);
  }
  const absent=at('forest');absent.inventory=absent.inventory.filter(item=>item!=='Dried rations');
  for(const [input,target] of [['I finish my rations.','inventory.dried_rations'],['I savor her stew.','camp.stew']])
    assert.deepEqual(foodState(applyActionPlan(absent,input,plan(target)).state),foodState(absent));
});

test('interpreted consumption executes against the actual intermediate inventory and stops on an exhausted target',()=>{
  const state=at(),requests=['I finish my rations.','I savor her stew.','I finish my rations.'];
  const result=applyActionPlan(state,requests.join(' '),ordered(requests,
    ['inventory.dried_rations','camp.stew','inventory.dried_rations']));
  assert.equal(result.state.hp,state.hp+13);
  assert.equal(result.state.inventory.includes('Dried rations'),false);
  assert.equal(result.state.flags.stewUsed,true);
  assert.equal(result.executedSteps,2);
  assert.equal(result.state.turn,state.turn+1);
  assert.match(result.outcome,/earlier completed parts remain in effect|no longer available/i);
});

test('food recovery retains the shared physical-action housekeeping',()=>{
  const state=at('bridge');state.flags.ogreDistracted=true;
  for(const result of [applyAction(state,'Eat my rations.'),
    applyActionPlan(state,'I finish my rations.',plan('inventory.dried_rations'))]){
    assert.equal(result.state.hp,state.hp+5);
    assert.equal(result.state.flags.ogreDistracted,false,'healing still ends the existing brief distraction');
    assert.equal(result.state.inventory.includes('Dried rations'),false);
    assert.equal(result.state.turn,state.turn+1);
  }
});

test('unavailable samples expose a useful consumption refusal without becoming an eating command',()=>{
  const state=at();
  for(const input of ['I take a sip of water, without having any of the stew.',
    'Have a taste of some water.','Take a bite of my rations.']){
    const admission=resolveConsumptionRequest(state,input);
    assert.equal(admission.requested,true,input);
    assert.equal(admission.allowed,false,input);
    assert.match(admission.reason,/food or drink|sample|portion/i,input);
    assert.deepEqual(foodState(applyAction(state,input).state),foodState(state),input);
  }
});
