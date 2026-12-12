import {currentBellState} from './world-affordances.js';
import {studyTracks} from './sensory-evidence.js';

// Short, local sensory actions. In "wait to see if ...", the
// uncertainty belongs to what might be seen. The decision to wait is immediate.
// Accept only a complete request before committing either part of it.
function command(text){
  return text.replace(/^(?:please )?(?:i |we )?(?:try to |want to )?(?:(?:quickly|quietly|silently|carefully|cautiously|patiently|just) ){0,2}/,'');
}

function checkBehind(text){
  if(/^(?:see|check(?: to see)?|watch) what(?: is|'s) behind (?:us|me)$/.test(text))return true;
  if(/^(?:look(?:ing)?|glanc(?:e|ing)|check(?:ing)?|watch(?:ing)?|scan(?:ning)?) (?:back |over my shoulder )?behind (?:me|us)$/.test(text) ||
    /^(?:watch(?:ing)? my back|(?:look(?:ing)?|glanc(?:e|ing)|check(?:ing)?|peek(?:ing)?) (?:back|(?:back )?over my shoulder))$/.test(text))return true;
  const check=/^(?:mak(?:e|ing) sure(?: that)?|(?:check(?:ing)?(?: to see)?|look(?:ing)? to see|see) (?:if|whether)) (.+)$/.exec(text);
  if(!check)return false;
  const threat=/^(?:nothing|no one|nobody|anything|anyone|anybody|someone|something)(?: is|'s) (.+)$/.exec(check[1]);
  return threat&&/^(?:(?:(?:sneaking|creeping|coming)(?: up)? (?:from )?)?behind|(?:sneaking|creeping|closing) (?:up )?on|following) (?:me|us)$/.test(threat[1]);
}

// Restrict these modifiers to hearing. Stripping them before deciding which
// sense is requested could turn a closed-eye request into a sighting.
const hearingOnly=/(?:(?:with )?(?:my )?eyes (?:closed|shut)|keep(?:ing)? my eyes (?:closed|shut)|(?:close|shut) my eyes|without (?:looking|opening my eyes|turning(?: around| round| back)?)|by ear(?: alone)?|listening only)/;
const beforeHearing=new RegExp('^'+hearingOnly.source+'(?:[,.;]? (?:and |while )?(?:i )?)');
const afterHearing=new RegExp('(?:[,.;]? (?:and |while )?(?:i )?)'+hearingOnly.source+'$');
// A trailing refusal restricts an affirmative listen. A leading "don't"
// could govern both clauses, so never strip that from the start.
const noLook=/[.,;] (?:i )?(?:don't|do not) (?:turn(?: around| round| back)?|look (?:back|behind me))$/;
const heldBreath=/^hold(?:ing)? (?:my|our) breath(?:,? (?:and|to|while|as) |, )(?:i |we )?/;
const sourceOfSnap=/^(?:(?:what|who)(?:ever)? (?:made (?:the |that )?(?:noise|sound|crack|snap|racket)|snapped (?:the |that )?branch|moved)|the source of (?:the|that) (?:noise|sound|crack|snap|racket))(?: behind (?:me|us))?$/;

function hearingTarget(text,scene,flags,positioned){
  const hearing=text.replace(beforeHearing,'').replace(afterHearing,'').replace(noLook,'');
  const request=hearing.replace(heldBreath,'').replace(/^(?:freeze|pause|stop|wait|hold still|stay still|stand still)(?: here| quietly| in place)?(?:,? (?:and|to|while) |, )(?:i )?/,'')
    .replace(/ (?:again|once more|carefully|closely)$/,'');
  if(scene==='crossroads'&&/^listen(?:ing)?(?: closely| hard| carefully)? (?:over my shoulder|(?:to |for sounds? )?behind (?:me|us))$/.test(request))return 'crossroads.noise';
  const purpose=/^(?:hear|listen to (?:identify|find out|figure out|hear)|strain (?:my ears )?to hear) (.+)$/.exec(request);
  if(scene==='crossroads'&&purpose&&sourceOfSnap.test(purpose[1]))return 'crossroads.noise';
  const heard=/^(?:only )?(?:(?:listen(?:ing)?|strain my ears)(?: closely| carefully| hard)?(?: (?:for|to|toward|towards) (.+))?|strain (?:my ears )?to hear (.+))$/.exec(request);
  if(!heard)return null;
  const sound=(heard[1]||heard[2]||'').replace(/^(?:the |that |any |another |a )/,'');
  const modified=positioned||text!==request;
  if(/^(?:distant |chapel )?bell(?: ringing| tolling)?$/.test(sound)){
    if(scene==='vault'&&flags.ending)return 'vault.environment';
    // Preserve the ordinary bell action on the road, including its echo.
    if(scene==='crossroads'&&modified)return 'crossroads.bell';
    return null;
  }
  if(scene!=='crossroads')return null;
  if(!sound)return modified?'crossroads.noise':null;
  if(sound==='it')return flags.focusId==='crossroads.noise'?flags.focusId:null;
  return /^(?:(?:approaching )?footsteps|steps|movement|rustling|sounds?|noise|(?:branch )?(?:snap|crack|snapping|snapping sound)|(?:what|whatever) snapped (?:the|that) branch)(?: (?:from )?behind (?:me|us))?$/.test(sound)?'crossroads.noise':null;
}

function listen(flags,target,covered,breath){
  const bell=currentBellState(flags);
  if(target==='vault.environment'){
    const local='You pause to listen. Water moves beyond the walls of the vault. ';
    return local+(bell==='silent'?'You hear no bell here.':bell==='tolling'?
      'A distant bell tolls again, faint through the stone.':'You cannot tell from here whether the bell is ringing.');
  }
  const start=breath?'You hold your breath and listen'+(covered?' from cover. ':'. '):
    covered?'You listen from cover. ':'You hold still and listen. ';
  const road=target==='crossroads.bell'?'':'Rain taps the leaves behind you. You hear no clear footsteps or second snap. '+
    (flags.noiseInvestigated?'':'The sound alone cannot tell you what broke the branch. ');
  const valley=bell==='tolling'?'The bell sounds three times from the valley.':bell==='silent'?
    'The chapel bell remains silent.':'You cannot make out a bell through the rain.';
  if(target==='crossroads.bell'&&bell==='tolling')flags.bellHeard=true;
  return start+road+valley;
}

function lookForSource(text,flags){
  // A question can name the subject of a separate, explicit look. Require
  // both parts in full so asking alone never grants a sighting.
  const question=/^([^?]+)\? (.+)$/.exec(text);
  const act=question?command(question[2]):text;
  const turn=/^(?:turn(?: my head)?|spin|wheel|pivot|crane my neck)(?: around| round| back| on my heels?)? (?:to|and) (?:(?:get|take|have) a (?:good |better |closer |careful )?)?look(?: back| behind (?:me|us)| over my shoulder)?(?: at (.+))?$/.exec(act);
  const named=turn?.[1]&&sourceOfSnap.test(turn[1]);
  if(question){
    const pointsBack=/^(?:what|who) (?:was|is) that(?: (?:noise|sound|racket|snap))?$/.test(question[1]);
    if(!sourceOfSnap.test(question[1])&&!(pointsBack&&(named||flags.focusId==='crossroads.noise')))return false;
    return /^(?:look|glance|peer|peek) (?:behind (?:me|us)|back|(?:back )?over my shoulder)$/.test(act)||
      !!turn&&(!turn[1]||named);
  }
  if(named)return true;
  const followup=/[.,;] (?:is (?:it|the deer) still (?:there|here|behind me)|(?:can|do) i still see (?:it|the deer))\??$/;
  if(followup.test(text)&&(!flags.noiseInvestigated||flags.focusId!=='crossroads.noise'))return false;
  const look=text.replace(followup,'').replace(/ (?:again|once more|a second time)$/,'');
  if((look!==text||look.endsWith('over my shoulder'))&&checkBehind(look))return true;
  const purpose=/^(?:crane (?:my )?neck|turn(?: my head| around)?|pivot|look(?: back| over my shoulder)?|peek(?: back)?) (?:to |and )?(?:see|check|find out|identify) (.+)$/.exec(look);
  return purpose&&sourceOfSnap.test(purpose[1]);
}

function waitAndWatch(text,noise,focused){
  if(noise&&focused&&/^(?:keep (?:watching|waiting)|wait for (?:it|the creature) to (?:come out|appear|emerge|move|show itself))$/.test(text))return true;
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
  if(scene==='forest'){
    const study=studyTracks(s,raw,entities);
    if(study)return study;
  }
  const noise=scene==='crossroads';
  const cover=entities.find(e=>e.visible&&e.kind==='cover'&&e.capabilities.includes('conceal')&&e.id===scene+'.cover');
  const covered=cover&&flags.coverId===cover.id;
  let text=command(raw.trim().toLowerCase().replace(/[’]/g,"'").replace(/[.!]+$/,'').replace(/\s+/g,' '));
  const restricted=beforeHearing.test(text);
  if(restricted)text=text.replace(beforeHearing,'');
  const pair=/^(.+?)(?:,? (?:and(?: then)?|while|then|to) |[,.;] )(.+)$/.exec(text);
  const first=pair?pair[1]:text;
  const hiding=/^(?:hide(?: myself)?|conceal myself|take cover|duck into cover|duck|crouch)(?: quickly| quietly)?(?: (?:behind|under|in|among) (?:the |a )?(.+))?$/.exec(first);
  const low=/^(?:hunker down|crouch(?: down)?|duck down|squat down|(?:sink|drop|lower myself) into a crouch)$/.test(first);
  const hide=hiding&&!low&&first!=='duck';
  const stay=pair&&/^(?:stay|remain|keep) (?:hidden|in cover)$/.test(first);
  if(hide){
    const place=hiding[1];
    const roadside=noise&&/^(?:dripping boughs|(?:nearest |roadside )?trees?)$/.test(place);
    if(!cover||place&&!cover.aliases.includes(place)&&!roadside)return null;
    if(!pair&&!roadside)return null;
  }else if(low){
    if(!noise||!entities.some(e=>e.visible&&e.id==='self'&&e.capabilities.includes('crouch')))return null;
  }else if(stay&&!covered)return null;
  if(hide||low||stay)text=pair?command(pair[2]):'';
  if(hide||covered)text=text.replace(/ (?:from (?:my )?cover|while (?:staying|remaining) hidden|without leaving (?:my )?cover)$/,'');
  if(noise&&(low||hide||stay)&&/^(?:can (?:i|you|we)|do (?:i|you|we)) (?:still )?hear (?:that |the )?(?:chapel )?bell(?: from here)?\??$/.test(text))text='listen for the bell';
  const hearing=hearingTarget(text,scene,flags,hide||low||stay||restricted);
  if(restricted&&!hearing)return null;
  const target=hearing||(noise?'crossroads.noise':scene+'.environment');
  const watch=entities.find(e=>e.id===target&&e.visible&&e.capabilities.includes(hearing?'listen':'observe'));
  if(!watch)return null;
  const wait=!hearing&&waitAndWatch(text,noise,flags.focusId===target);
  // A simple look behind you still belongs to the ordinary inspection path.
  const rearCheck=hide&&checkBehind(text);
  const directTurn=!covered&&!hide&&!low&&/^turn to see /.test(text);
  const sight=noise&&!directTurn&&!rearCheck&&lookForSource(text,flags);
  const postureOnly=!pair&&(low||hide);
  if(!hearing&&!wait&&!sight&&!rearCheck&&!postureOnly)return null;

  const steps=[];
  function add(capability,target,outcome){
    steps.push({capability,target,source:raw,outcome,succeeded:true});
  }
  if(low){
    flags.posture='crouched';
    add('crouch','self',covered?'You crouch low in cover.':'You sink into a crouch on the road.');
  }else if(hide){
    flags.posture='crouched';
    flags.coverId=cover.id;
    add('conceal',cover.id,noise?'You slip off the road and crouch beneath the dripping boughs. A cold drop runs down the back of your neck.':
      'You crouch low '+(cover.label.startsWith('Cover ')?cover.label.slice(6):'behind the '+cover.label.toLowerCase())+'.');
  }
  if(hearing){
    add('listen',target,listen(flags,target,hide||covered,heldBreath.test(text)));
  }else if(wait){
    const start=hide||covered?'You wait in cover, watching through a gap. ':'You wait and watch. ';
    add('wait',target,start+(noise?sighting(flags):watch.description+' Nothing new comes into view.'));
  }else if(sight){
    add('observe',target,'You peer back over your shoulder. '+sighting(flags));
  }else if(text){
    const clue=noise&&!flags.noiseInvestigated?' A patch of ferns quivers where the branch snapped, then goes still. Whatever made that sound is still out of sight.':'';
    add('observe',target,'You look back over your shoulder. You see nothing creeping up behind you.'+clue);
  }
  if(noise&&text)flags.focusId=target;
  return {outcome:steps.map(step=>step.outcome).join(' '),steps};
}
