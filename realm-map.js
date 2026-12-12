// Map ink is a projection of player knowledge. Its paths have no movement
// handlers and supply no actions, discoveries or coordinates to the engine.
import {publicRegion} from './world-bible.js';

const sites={
  crossroads:[206,208,'Hollow Road'],
  valley:[71,206,'Bell-Mist Valley'],
  bridge:[335,206,'Broken Bridge'],
  forest:[191,123,'Thornwood'],
  chapel:[71,299,'Sunken Chapel'],
  fortress:[370,108,'Ashen Keep'],
  camp:[67,68,'Hunter’s Camp'],
  tower:[238,47,'Starwatch Tower'],
  vault:[372,298,'Moon Vault'],
  sluice:[206,299,'Bellrace']
};
const paths={
  'crossroads-valley':'M206 208 Q177 218 158 205 T114 203 Q93 213 71 206',
  'crossroads-bridge':'M206 208 C230 190 247 217 263 211 S293 199 335 206',
  'crossroads-forest':'M206 208 C180 188 229 152 191 123',
  'valley-chapel':'M71 206 Q38 238 61 258 T71 299',
  'forest-camp':'M191 123 C175 120 155 84 134 87 S103 57 67 68',
  'forest-tower':'M191 123 Q188 88 212 79 T238 47',
  'bridge-fortress':'M335 206 Q394 197 372 161 T370 108',
  'chapel-sluice':'M71 299 Q110 286 138 299 T206 299',
  'sluice-fortress':'M206 299 Q267 301 280 258 T292 176 Q299 119 370 108',
  'fortress-vault':'M370 108 C425 133 435 254 372 298'
};
const rendered=new WeakMap();
const labels={here:'Here',visited:'Visited',charted:'Charted',sighted:'Sighted'};
const ink='#48331f',sea='#426d70',paper='#efdba9',red='#9c321b',green='#415c41';
const symbol={
  crossroads:'M-4 14L-1 -15H2V3L5 13M-1 -12H12L16 -8L12 -5H-1M-1 -3H-12L-16 0L-12 3H-1M3 -9H11M-4 0H-10M-10 13Q-4 10 10 14',
  valley:'M-17 2L-7 -9L-1 -2L4 -4L11 -13L18 1M-11 1L-7 -6M-8 1L-6 -3M6 -2L10 -9M9 0L12 -6M-18 5Q-10 3 -2 5T16 5M-11 9Q-7 7 1 9T12 9M-4 13H3',
  bridge:'M-21 5L-19 -2Q0 -16 19 -2L21 5H11Q0 -9 -11 5ZM-18 1Q0 -12 18 1M-15 0V4M15 0V4M-21 10Q-18 7 -14 10T-6 10T2 10T10 10T18 10M-9 13H-5M5 13H10',
  forest:'M-14 9V13M-14 -8L-20 2H-17L-22 9H-6L-11 2H-8ZM14 9V13M14 -8L8 2H11L6 9H22L17 2H20ZM0 9V14M0 -16L-7 -4H-4L-10 3H-6L-12 10H12L6 3H10L4 -4H7ZM0 -12V8M-5 6L-1 4M1 2L4 4',
  chapel:'M-14 8V-4L-3 -11L7 -4V8ZM-15 -3L-3 -12L8 -3M-6 8V3Q-3 -2 0 3V8M6 -4V-11L10 -19L15 -11V8H7M6 -11H15M10 -8V-4M-19 12Q-12 10 -4 12T16 12',
  fortress:'M-17 11V-14H-13V-10H-9V-14H-5V-6H5V-14H9V-10H13V-14H17V11H4V5Q0 -3 -4 5V11ZM-16 -6H-5M5 -6H16M-11 -2V2M11 -2V2M-16 7H-10M7 7H13M-6 -2H5',
  camp:'M-19 10L-5 -11L10 10ZM-7 -14L-5 -11L-3 -15M-5 -9L-7 10H-1ZM-11 6L-16 9M12 12L20 9M12 9L20 12M16 7C8 4 18 0 14 -5Q25 4 16 7Z',
  tower:'M-11 14L-8 -5H8L11 14ZM-11 -5V-9L0 -18L11 -9V-5ZM-10 -9H10M-6 -8V-6M0 -8V-6M6 -8V-6M-2 14V8Q0 4 2 8V14M-2 -1V2M5 3H9M-10 8H-6M-15 14H15',
  sluice:'M-16 0Q-12 -4 -8 0T0 0T8 0T16 0M-17 6Q-13 2 -9 6T-1 6T7 6T15 6M-10 12Q-6 8 -2 12T6 12M-16 -4Q0 -22 16 -4',
  vault:'M-17 11V-1A17 17 0 0 1 17 -1V11H10V-1A10 10 0 0 0 -10 -1V11ZM-16 0H-10M16 0H10M0 -17V-11M-11 -13L-7 -8M11 -13L7 -8M-10 11H10M-7 7H7M-4 3H4'
};

function element(tag,cls,content){
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(content)node.textContent=content;
  return node;
}
function mark(parent,tag,attrs,text){
  const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  if(text)node.textContent=text;
  parent.append(node);
  return node;
}
function path(parent,d,stroke=ink,width=1,attrs={}){
  return mark(parent,'path',{d,stroke,'stroke-width':width,fill:'none',...attrs});
}
function group(parent,x,y,attrs={}){
  return mark(parent,'g',{transform:'translate('+x+' '+y+')',...attrs});
}

function compass(paperLayer,x,y){
  const wheel=group(paperLayer,x,y,{opacity:.75});
  for(const r of [16,19])mark(wheel,'circle',{r,fill:'none',stroke:ink,'stroke-width':.65});
  for(let a=0;a<360;a+=45){
    const spoke=mark(wheel,'g',{transform:'rotate('+a+')'});
    const l=a%90?14:24;
    path(spoke,'M0 0L-3 -3L0 -'+l+'Z',ink,.65,{fill:ink});
    path(spoke,'M0 0L3 -3L0 -'+l+'Z',ink,.65,{fill:paper});
  }
  mark(wheel,'text',{y:-26,fill:ink,'text-anchor':'middle','font-size':10},'N');
}

function terrain(layer,ids){
  // Engraved strokes, paper fibres and contour lines are deterministic.
  for(let i=0;i<16;i++){
    const y=i*26-16;
    path(layer,'M-5 '+y+' q40 -33 95 -10 t118 -5 t161 3 t98 -3','#89653c',.65,{opacity:.15});
  }
  for(let i=0;i<150;i++){
    const x=i*191%444,y=(i*i*19+i*31)%357;
    path(layer,'M'+x+' '+y+'l'+(1+i%5)+' '+(i%3-1),'#835332',.8,{opacity:.23});
  }
  if(ids.has('bridge')){
    const water='M293 -10C267 65 357 96 322 186S353 258 294 370';
    path(layer,water,sea,11,{opacity:.8});
    path(layer,water,'#a0b3a1',9);
    path(layer,water,'#f1e3bb',1.25,{'stroke-dasharray':'11 4 2 3',opacity:.85});
  }
  if(ids.has('valley'))for(let i=0;i<7;i++){
    const x=7+i*3,y=160+i*5;
    path(layer,'M'+x+' '+y+'q4 -2 8 0t8 0t8 0',sea,.85);
  }
  if(ids.has('forest')){
    for(const [x,y,n] of [[85,137,4],[104,151,4],[261,109,3],[249,124,5],[263,140,3],[146,51,2]]){
      if(y===51&&!ids.has('camp'))continue;
      for(let i=0;i<n;i++){
        const px=x+i*13,py=y+(i*7%9);
        path(layer,'M'+px+' '+py+'v-5m-5 0l3 -5h-2l4 -8 4 8h-2l3 5z',green,.8,{fill:'#87936c'});
      }
    }
  }
}
function drawMap(region){
  const ids=new Set(region.places.map(place=>place.id));
  const top=ids.has('tower')||ids.has('camp')?0:52;
  const bottom=ids.has('chapel')||ids.has('vault')?352:262;
  const sheet=element('div','realm-sheet');
  const svg=mark(sheet,'svg',{viewBox:'0 '+top+' 444 '+(bottom-top),role:'img',
    'aria-label':'Routes from '+region.places.find(p=>p.status==='here').name+'. A text key follows.',
    'stroke-linecap':'round','stroke-linejoin':'round'});
  terrain(svg,ids);
  if(ids.has('sluice'))compass(svg,top===0?379:55,top+40);
  else if(bottom>300)compass(svg,214,297);
  else if(!ids.has('camp'))compass(svg,55,top+40);
  const visited=new Set(region.places.filter(p=>p.status==='here'||p.status==='visited').map(p=>p.id));
  for(const {from,to,status} of region.routes){
    const d=paths[from+'-'+to];
    if(!d)continue;
    const blocked=['guarded','locked'].includes(status);
    const familiar=visited.has(from)&&visited.has(to);
    const channel=from==='sluice'||to==='sluice';
    path(svg,d,paper,channel?7:5);
    // Draw the submerged passage in a different ink from the surface paths.
    if(channel)path(svg,d,sea,4.7);
    path(svg,d,channel?paper:blocked?red:ink,familiar?2.2:1.9,{'stroke-dasharray':familiar?'none':'4 5'});
    if(blocked){
      const [x,y]=channel?[274,273]:status==='guarded'?[377,174]:[411,207];
      const gate=group(svg,x,y);
      mark(gate,'circle',{r:7,fill:red,stroke:paper,'stroke-width':1.4});
      path(gate,'M-3 0H3',paper,2);
    }
  }
  for(const {id,status,name} of region.places){
    const [x,y,label]=sites[id];
    const here=status==='here',seen=visited.has(id),color=here?red:seen?ink:status==='charted'?sea:'#6e593e';
    const pin=group(svg,x,y);
    mark(pin,'circle',{r:23,fill:paper,stroke:color,'stroke-width':here?2.5:1.1,
      'stroke-dasharray':seen?'none':'3 3',opacity:seen?1:.93});
    if(here){
      mark(pin,'circle',{r:26,fill:'none',stroke:red,'stroke-width':1});
      if(id==='forest'||id==='crossroads')path(pin,'M-38 -6L-28 0L-38 6Z',red,1,{fill:red});
      else path(pin,'M-6 -38L0 -28L6 -38Z',red,1,{fill:red});
    }
    path(pin,symbol[id],color,seen?1.7:1.35,{fill:seen?'#ddc593':'none'});
    mark(pin,'text',{y:41,'text-anchor':'middle',fill:here?red:ink,
      'font-size':15.5,'font-weight':seen?'bold':'normal','font-style':seen?'normal':'italic',
      stroke:paper,'stroke-width':4,'paint-order':'stroke'},id==='vault'&&!seen?'Lower stair':name==='Ruined fortress'?name:label);
  }
  return sheet;
}

export function renderRealmMap(container,state){
  const region=publicRegion(state);
  const stamp=JSON.stringify(region);
  const previous=container.querySelector('details');
  if(previous&&rendered.get(container)===stamp)return;
  const map=element('details','realm-atlas');
  map.open=previous?previous.open:true;
  const summary=element('summary');
  const count=region.places.filter(p=>p.status==='here'||p.status==='visited').length;
  summary.append(element('span','','Journey map'),element('small','',count+' visited'));
  const key=element('div','realm-key');
  for(const [id,label] of Object.entries(labels)){
    if(region.places.some(place=>place.status===id))key.append(element('span','realm-'+id,label));
  }
  if(region.places.some(p=>p.id==='sluice'))key.append(element('span','realm-channel','Waterway'));
  if(region.routes.some(r=>['guarded','locked'].includes(r.status)))key.append(element('span','realm-block','Blocked'));
  const rows=element('ul','realm-log');
  const current=region.places.find(p=>p.status==='here');
  const names=new Map(region.places.map(p=>[p.id,p.name]));
  for(const place of [current,...region.places.filter(p=>p!==current)]){
    const row=element('li','realm-'+place.status);
    const name=element('strong','',place.name);
    if(place===current)name.setAttribute('aria-current','location');
    row.append(name,element('small','',labels[place.status]));
    if(place.notes.length)row.append(element('p','',place.notes.join(' ')));
    if(place.status==='visited'||place===current){
      const exits=region.routes.filter(r=>r.from===place.id||r.to===place.id)
        .map(r=>names.get(r.from===place.id?r.to:r.from).replace(/^The /,'')+
          ((r.from===place.id||r.from==='sluice')&&['guarded','locked'].includes(r.status)?' ('+r.status+')':''));
      row.append(element('p','realm-exits','Paths · '+exits.join(' · ')));
    }
    rows.append(row);
  }
  map.append(summary,drawMap(region),key,rows);
  container.replaceChildren(map);
  rendered.set(container,stamp);
}
