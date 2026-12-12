// Identical input representation for fitting and serving. Preserve function
// words (especially negation), adjacent words and punctuation. Word fragments
// let related inflections share evidence without assuming whole synonyms.
export function terms(text){
  return text.normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").replace(/n't\b/g,' not')
    .match(/[\p{L}]+(?:'[\p{L}]+)?|\d+|[?!;,.:]/gu)||[];
}
// Shared English cues. These are overlapping features, not intent labels or
// action rewrites. "I heard her promise" is deliberately evidence for several
// lessons. The learned weights decide their relative importance.
const concepts={
  sound:/\b(?:ears?|hearing|hear|listen\w*|hearken|audible|eavesdrop\w*|overhear|sound\w*|noises?|footfalls?|footsteps?|tune in|all ears)\b/,
  sight:/\b(?:look\w*|ey[ei]\w*|gaze|view|see|sight|visual|spot|watch\w*|stare|study|inspect\w*|examin\w*|scrutini\w*|scan|size up|survey|gander|ogle|observe|apprais\w*|notice|check out|once over|take in)\b/,
  limited:/\b(?:glanc\w*|glimps\w*|peek\w*|sidelong|flit|peep\w*|peer\w*|squiz|flick|sliver|fleeting|brief\w*|split second|quick\w*|momentary|from here|at a distance|my distance|from afar|without approaching)\b/,
  position:/\b(?:crouch\w*|kneel\w*|hunker\w*|squat\w*|duck\w*|prone|brace\w*|guard|ready|low|lower myself|stand\w*|posture|steady|cover|hide|hid\w*|balance|feet|sit|settle|flat|upright|on my knees|stoop\w*|keep still)\b/,
  path:/\b(?:walk\w*|head(?:ing)?|go|travel\w*|visit|approach|move|leave for|enter|follow\w*|towards?|back to|north|south|east|west|across|upstairs|downstairs|downhill|uphill|to the|set off|my way|our way|return|take me|through|en route|bound for|to where)\b/,
  succession:/\b(?:then|next|after|before|finally|and|once|followed by|afterward\w*|first|second|last|in order|while|as soon as)\b|[.;,] .+/,
  condition:/\b(?:if|unless|only when|provided|whenever|in case|should|otherwise|until|as long as|assuming|on condition|when|would|were to)\b/,
  avoid:/\b(?:not|none|never|without|except|avoid|leave|alone|untouched|unopened|hands off|skip|spare|no|nothing|don’t|rather than|refrain|keep away|intact)\b/,
  correction:/\b(?:actually|instead|wait|cancel|change\w* my mind|forget|hold on|scratch|take that back|make that|correct\w*|correction|belay|changed my mind|never mind|meant|stop|wrong|other one|on second thought\w*|i mean|rather)\b|\bno[,!]/,
  purpose:/\b(?:to (?:find|see|check|hear|tell|discover|learn|work out|figure|test|determine|know|look|make out)|so (?:that|i|we)|hoping|for a|in order to|in search|trying to|whether|in hopes|to get a|just to)\b/,
  count:/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|half|pair|single|couple|each|all but|rest|remaining|other|left over|fewer|at most|dozen|both|enough|handful|just the|some of|only the)\b/,
  ownership:/\b(?:my|our|their|her|his|yours|mine|ours|theirs|own|belongs?|borrow\w*|nobody's|someone else's|hers|another's|owner|return|lent|lending|someone)\b|\w's\b/,
  reference:/\b(?:it|this|that|those|these|them|same|the one|which one|last one|there|again|other|first|latter|former|just|recently|earlier|before|one i|ones|its)\b/,
  means:/\b(?:using|use|with|by means of|end of|tip of|instead of|as (?:a|an)|lever|reach|tie|hook|loop|probe|gauge|dip|push|wedge|fasten|wrap|thread|slide|poke|improvise|make a|fashion|tool|rig)\b/,
  handoff:/\b(?:take|pick up|move|hand|return|give|carry|pocket|pass|put|stash|leave|pack|drop|slip|into|transfer|trade|collect|tuck|retrieve|store|keep|lend|take out|from|bring|empty|swap)\b/,
  asking:/\b(?:what|who|why|how|when|where|whose|which|could|may|would|might|is|are|have|did|can|tell me)\b|\?/,
  favor:/\b(?:would you|could you|can you|please|any chance|spare|lend|borrow|help|mind|ask|give me|could i|may i|have you got|let me|will you|request|we need|need a|looking for)\b/,
  reported:/\b(?:say|said|tell|told|inform|heard|claim\w*|report\w*|mention\w*|repeat|explain|rumou?r|says|swore|tells|insist|admit|assure|confess|whisper|warn|convince|announce|lie|pretend|boast|recall|yesterday|allegedly)\b|[“”"]/,
  future:/\b(?:promise\w*|pledge\w*|word|oath|swear|vow\w*|guarantee|commit\w*|later|tomorrow|count on|undertake|when i|shall|i'll|i will|we will|will i|owe|deal|agree)\b/,
  address:/\b(?:you|you'll|your|she|he|they|her|him|us|me)\b/,
  fragment:/^.{1,32}$/,
  conversation:/^(?:why|how so|and |but |what about|how about|which|go on|again|who|where|when|tell me more|what else|really|since when|still|anything else|what happened|then what)/,
};

export function languageFeatures(text){
  const words=terms(text),features=new Map();
  const add=(term,value)=>features.set(term,Math.max(value,features.get(term)||0));
  let previous='^';
  for(const word of words){
    const weak=/^(the|a|an|i|my|it|to|this|of|your|our|some|we|\.)$/.test(word);
    add(word,weak?0.27:1);
    add(previous+' '+word,0.83);
    if(word.length>3){
      const padded='^'+word+'$';
      for(let j=0;j<=padded.length-4;j++)add('~'+padded.slice(j,j+4),0.38);
    }
    previous=word;
  }
  const line=text.toLowerCase().replace(/[’‘]/g,"'").replace(/n't\b/g,' not').replace(/\s+/g,' ');
  for(const [name,pattern] of Object.entries(concepts))if(pattern.test(line))add('#'+name,2.8);
  return features;
}

// A learned score only ranks examples. It never authorizes an operation.
export function topicScores(features,model){
  const norm=Math.hypot(...features.values())||1;
  const scores=model.bias.map(x=>x*norm);
  for(const [term,value] of features){
    if(!Object.hasOwn(model.weights,term))continue;
    const row=model.weights[term];
    for(let i=0;i<row.length;i+=2)scores[row[i]]+=value*row[i+1];
  }
  return scores;
}
