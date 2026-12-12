import {focusTask} from './focus-task.js';
// PC planning is one proposal plus at most one explicit structural/admission
// repair. Nothing is committed here: the app owns the single save and Undo.
import {actionContext,applyActionPlan} from './game.js';
import {buildActionPlanPrompt,actionPlanFormat,inspectActionPlan,uncommittedPlanFeedback} from './action-plan.js';

export const MAX_PLANNER_ATTEMPTS=2;

export async function interpretPCAction(state,action,{generate,onRepair}={}){
  if(typeof generate!=='function')throw new TypeError('A PC interpreter needs an explicit generation callback.');
  const context=actionContext(state,action);
  const focused=focusTask(context);
  if(focused){
    const response=await generate(focused.messages,focused.options);
    const plan=focused.decode(response);
    const planned=plan?applyActionPlan(state,action,plan,{interpretationSource:'PC focused interpretation'}):null;
    return {plan,planned,attempts:[{phase:'focused',response,plan}],repairUsed:false};
  }
  const responseFormat=actionPlanFormat(context);
  const options={maxTokens:512,temperature:0,responseFormat};
  const attempts=[];
  let messages=buildActionPlanPrompt(action,context),firstResult=null;
  for(let index=0;index<MAX_PLANNER_ATTEMPTS;index++){
    let response;
    try{response=await generate(messages,options);}
    catch(error){
      if(!firstResult)throw error;
      const repairError=String(error.message||error);
      attempts.push({phase:'repair',error:repairError});
      return {...firstResult,attempts,repairUsed:true,repairError};
    }
    const inspected=response?.finishReason==='stop'?inspectActionPlan(response.text,{context}):{plan:null,feedback:null};
    const plan=inspected.plan;
    const planned=plan?applyActionPlan(state,action,plan,{interpretationSource:index?'PC contextual action plan after one uncommitted repair':'PC contextual action plan'}):null;
    const feedback=plan?uncommittedPlanFeedback(state,planned):inspected.feedback;
    attempts.push({phase:index?'repair':'initial',response,plan,feedback});
    const current={plan,planned,attempts,repairUsed:index===1};
    if(index===1){
      // Keep a useful original clarification if a repair yields no interpretable
      // answer. Never accept an earlier effectful plan after repairing another.
      const keepSpecific=firstResult.planned?.recordedClarification&&
        (!planned||planned.recordedClarification||planned.freeform);
      return plan&&!keepSpecific?current:{...firstResult,attempts,repairUsed:true};
    }
    firstResult=current;
    if(response?.finishReason!=='stop'||!feedback)return current;
    try{messages=buildActionPlanPrompt(action,context,{repair:{rejected:response.text,feedback}});}
    catch(error){return {...current,repairSkippedReason:String(error.message||error)};}
    if(typeof onRepair==='function')onRepair(feedback);
  }
  return firstResult;
}
