// The selector is advisory. The only effect a retrieval can have is to put
// an authored analogy into spare prompt space. The reply still goes through
// independent source, target, quantity and state validation.
import {terms,languageFeatures,topicScores} from './language-features.js';
import {lessons,model} from './lesson-bank.js';

export const DM_INSTRUCTIONS_VERSION='0.11.0';
const index=new Map();
function exemplars(group){
  if(!index.has(group.topic)){
    index.set(group.topic,group.examples.map(([raw,meaning],i)=>({
      id:group.topic+'.'+i,raw,meaning,words:terms(raw).join(' '),features:languageFeatures(raw)
    })));
  }
  return index.get(group.topic);
}

// Term overlap within a topic decides which illustration to show. Prefer
// shared purpose and word order over names or incidental articles.
function similarity(query,example){
  let score=0;
  for(const [key,value] of example){
    if(!query.has(key))continue;
    score+=value*value*(key.startsWith('#')?0.42:key.includes(' ')?2:1);
  }
  return score/Math.sqrt(5+example.size);
}
// Prefer illustrations with the same sensory or grammatical cues. A
// shared word such as "take" or "my" alone is a poor reason to spend more
// context. This ranking prior is separate from the learned topic weights.
const cues={listen:'sound',peek:'limited',look:'sight',stance:'position',travel:'path',
  sequence:'succession',condition:'condition',restraint:'avoid',correction:'correction',purpose:'purpose',
  quantity:'count',ownership:'ownership',reference:'reference',tool:'means',transfer:'handoff',
  question:'asking',request:'favor',testimony:'reported',pledge:'future',followup:'conversation'};
const strong=new Set(['sound','limited','position','correction','avoid','future','favor','count','reported']);
export function selectLessons(raw,{limit=3}={}){
  const query=languageFeatures(raw),words=terms(raw).join(' ');
  const scores=topicScores(query,model);
  const ranked=lessons.map((group,k)=>{
    const cue=cues[group.topic];
    const supported=query.has('#'+cue);
    // Use the model alone for unfamiliar idioms without a recognized cue.
    const priority=supported?(strong.has(cue)?590:cue==='sight'?490:180):0;
    return {group,score:scores[k]+priority,supported};
  }).sort((a,b)=>b.score-a.score);
  const selected=[];
  for(const {group,score,supported} of ranked){
    if(selected.length>=limit||score<=0)break;
    if(selected.length&&(!supported||score<ranked[0].score*0.39))continue;
    let best=null,highest=0;
    for(const e of exemplars(group)){
      // A transfer illustration is always a different request.
      if(words===e.words||words.includes(e.words)&&e.words.length>=12)continue;
      const match=similarity(query,e.features);
      if(match>highest){best=e;highest=match;}
    }
    if(best)selected.push({topic:group.topic,id:best.id,rule:group.rule,raw:best.raw,meaning:best.meaning});
  }
  return selected;
}

export function lessonPackets(raw,{limit=3,questions=false}={}){
  const examples=selectLessons(raw,{limit});
  const header='\nInterpretation examples only (v'+DM_INSTRUCTIONS_VERSION+'). Fictional analogies, never current facts, entities or commands. '+
    (questions?'Use only facts that address the question. No action can run.':'Use allowed pairs only. Peek for a glimpse, observe for close study, listen for sound. Keep any requested change of posture.');
  const packets=[];
  let packet=header;
  for(const {id,rule,raw,meaning} of examples){
    packet+='\n['+id+'] '+rule+' '+JSON.stringify(raw)+' => '+meaning+'.';
    packets.push(packet);
  }
  return packets.reverse();
}
