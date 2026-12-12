// The PC writes a passage, not a list of card IDs. Only these already
// witnessed pairs of facts license replacing an entire display paragraph.
// The world, ledger, future prompts, and saved canonical text never depend
// on the draft or on a second model accepting its own output.
import {factsFor} from './sensory-evidence.js';

export function witnessTask(result){
  const facts=factsFor(result.outcome);
  if(!facts||!result.sensory||result.sensory.repeat||result.sensory.question)return null;
  const schema={type:'object',properties:{passage:{type:'string'}},required:['passage'],additionalProperties:false};
  const messages=[{role:'system',content:
    'Narrate two observations as one vivid moment in an adventure. Write one or two sentences in the present tense. Use each observation exactly once in either order. Each row is a subject, verb and location with alternative phrasings separated by |. Pick a phrase from each part. You can lead with a location, or join clauses with and, while or as. No other facts, actions, guesses or commentary. Return JSON with passage.'},
    {role:'user',content:facts.map(row=>row.map(cell=>cell.join('|')).join(' / ')).join('\n')}];
  return {messages,options:{temperature:0.55,maxTokens:92,responseFormat:{type:'json_object',schema:JSON.stringify(schema)}},canonical:result.outcome};
}

// Parse complete clauses with fixed argument roles. Do not just search for
// keywords: a reversal, negation, missing detail or third event must fail.
function realizes(clause,[subjects,verbs,places]){
  for(const subject of subjects)for(const verb of verbs){
    const core=subject+' '+verb;
    for(const place of places){
      if(clause===core+' '+place||clause===place+', '+core||clause===place+' '+core)return true;
    }
  }
  return false;
}

export function verifiedPassage(canonical,text){
  const facts=factsFor(canonical);
  if(!facts||typeof text!=='string'||text.length>350||text===canonical||!/^[A-Z][A-Za-z ,.]+\.$/.test(text)||/[^A-Za-z ,.]/.test(text))return false;
  const passage=text.slice(0,-1).toLowerCase();
  const parts=passage.split(/\. |,? (?:and|while|as) /);
  if(parts.length!==2)return false;
  return facts.some((fact,i)=>realizes(parts[0],fact)&&realizes(parts[1],facts[1-i]));
}

export function inspectWitness(response,task){
  // No extra keys, duplicate keys, escape tricks or partial completions.
  const draft=response?.finishReason==='stop'&&typeof response.text==='string'&&response.text.length<=400&&
    /^\s*\{\s*"passage"\s*:\s*"([A-Za-z ,.]+)"\s*\}\s*$/.exec(response.text);
  if(!draft||!verifiedPassage(task.canonical,draft[1]))return {reason:'The draft did not preserve both observations exactly.'};
  return {text:draft[1],contribution:'passage'};
}
