// Short, local actions with a visual purpose. In "wait to see if ...", the
// uncertainty belongs to what might be seen. The decision to wait is immediate.
// Accept only a complete request before committing either part of it.
function command(text){
  return text.replace(/^(?:please )?(?:i |we )?(?:try to |want to )?(?:(?:quickly|quietly|silently|carefully|cautiously|patiently|just) ){0,2}/,'');
}

function checkBehind(text){
  if(/^(?:see|check|watch) what(?: is|'s) behind (?:us|me)$/.test(text))return true;
  if(/^(?:look(?:ing)?|glanc(?:e|ing)|check(?:ing)?|watch(?:ing)?|scan(?:ning)?) (?:back |over my shoulder )?behind (?:me|us)$/.test(text) ||
    /^(?:watch(?:ing)? my back|(?:look(?:ing)?|glanc(?:e|ing)) over my shoulder)$/.test(text))return true;
  const check=/^(?:mak(?:e|ing) sure(?: that)?|(?:check(?:ing)?(?: to see)?|look(?:ing)? to see|see) (?:if|whether)) (.+)$/.exec(text);
  if(!check)return false;
  const threat=/^(?:nothing|no one|nobody|anything|anyone|anybody|someone|something)(?: is|'s) (.+)$/.exec(check[1]);
  return threat&&/^(?:(?:(?:sneaking|creeping|coming)(?: up)? (?:from )?)?behind|(?:sneaking|creeping|closing) (?:up )?on|following) (?:me|us)$/.test(threat[1]);
}

function waitAndWatch(text,noise,focused){
  if(noise&&focused&&/^(?:keep watching|wait for it to (?:come out|appear|emerge|move|show itself))$/.test(text))return true;
  if(noise&&/^watch (?:whatever|what) (?:made (?:that|the) (?:noise|sound)|snapped the branch)$/.test(text))return true;
  const wait=/^(?:wait|stay still|hold still|watch and wait)(?: here)?(?: quietly| patiently| silently| a little longer| a bit| a while|(?: for)? a moment|(?: for)? a few moments| again)?(?: (.+))?$/.exec(text);
  if(wait&&!wait[1])return true;
  const purpose=wait?wait[1].replace(/^(?:to|and|while) /,''):text;
  if(/^(?:watch|keep watch|watch(?:ing)? for (?:movement|any movement|signs of movement))$/.test(purpose))return true;
  if(noise&&/^watch(?:ing)? (?:the |those )?(?:ferns|spot where the branch snapped)$/.test(purpose))return true;
  if(wait&&/^(?:see|watching|for (?:any )?movement)$/.test(purpose))return true;
  if(!wait&&!/^watch /.test(text))return false;
  const sight=purpose.replace(/^(?:watch(?:ing)? to see|see|watch) /,'');
  if(sight===purpose)return false;
  const event=/^(?:(?:if|whether) (anything|anyone|something|someone|it)|what|who) (.+)$/.exec(sight);
  if(!event||event[1]==='it'&&!(noise&&focused))return false;
  if(noise&&/^(?:comes out of|steps out of|emerges from) the ferns$/.test(event[2]))return true;
  return /^(?:comes out|steps out|emerges|appears|shows up|shows itself|moves|happens)(?: next)?$/.test(event[2]);
}

function sighting(flags){
  if(flags.noiseInvestigated)return 'The ferns have settled back into place. The deer is long gone, and nothing else steps onto the road.';
  flags.noiseInvestigated=true;
  return 'A few heartbeats pass. The ferns part and an ivy-antlered deer steps out onto the road. One hoof rests on the branch it snapped behind you. Its ears turn toward the valley, then it bounds away between the black pines.';
}

export function resolveFieldObservation(s,raw,entities){
  const {scene,flags}=s;
  const cover=entities.find(e=>e.visible&&e.kind==='cover'&&e.capabilities.includes('conceal')&&e.id===scene+'.cover');
  const covered=cover&&flags.coverId===cover.id;
  let text=command(raw.trim().toLowerCase().replace(/[’]/g,"'").replace(/[.!]+$/,'').replace(/\s+/g,' '));
  const pair=/^(.+?)(?:,? (?:and(?: then)?|while|then) |, )(.+)$/.exec(text);
  let hide=false;
  if(pair){
    const hiding=/^(?:hide(?: myself)?|conceal myself|take cover|duck into cover)(?: quickly| quietly)?(?: (?:behind|under|in|among) (?:the )?(.+))?$/.exec(pair[1]);
    if(hiding){
      const place=hiding[1];
      if(!cover||place&&!cover.aliases.includes(place)&&!(scene==='crossroads'&&place==='dripping boughs'))return null;
      hide=true;
      text=command(pair[2]);
    }else if(/^(?:stay|remain|keep) (?:hidden|in cover)$/.test(pair[1])){
      if(!covered)return null;
      text=command(pair[2]);
    }
  }
  if(hide||covered)text=text.replace(/ (?:from (?:my )?cover|while (?:staying|remaining) hidden|without leaving (?:my )?cover)$/,'');
  const noise=scene==='crossroads';
  const target=noise?'crossroads.noise':scene+'.environment';
  const watch=entities.find(e=>e.id===target&&e.visible&&e.capabilities.includes('observe'));
  if(!watch)return null;
  const wait=waitAndWatch(text,noise,flags.focusId===target);
  // A simple look behind you still belongs to the ordinary inspection path.
  if(!wait&&(!hide||!checkBehind(text)))return null;

  const steps=[];
  function add(capability,target,outcome){
    steps.push({capability,target,source:raw,outcome,succeeded:true});
  }
  if(hide){
    flags.posture='crouched';
    flags.coverId=cover.id;
    add('conceal',cover.id,noise?'You slip off the road and crouch beneath the dripping boughs. A cold drop runs down the back of your neck.':
      'You crouch low '+(cover.label.startsWith('Cover ')?cover.label.slice(6):'behind the '+cover.label.toLowerCase())+'.');
  }
  if(wait){
    const start=hide||covered?'You wait in cover, watching through a gap. ':'You wait and watch. ';
    add('wait',target,start+(noise?sighting(flags):watch.description+' Nothing new comes into view.'));
  }else{
    const clue=noise&&!flags.noiseInvestigated?' A patch of ferns quivers where the branch snapped, then goes still. Whatever made that sound is still out of sight.':'';
    add('observe',target,'You look back over your shoulder. You see nothing creeping up behind you.'+clue);
  }
  if(noise)flags.focusId=target;
  return {outcome:steps.map(step=>step.outcome).join(' '),steps};
}
