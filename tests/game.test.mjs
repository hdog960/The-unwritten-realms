import test from "node:test";
import assert from "node:assert/strict";
import { newGame, loadGame, applyAction, prompts, promptFor, visibleSceneDetails } from "../game.js";

const act = (s, words) => applyAction(s, words).state;
test("new save starts with stable stats and story", () => {
  const s = newGame();
  assert.equal(s.hp, 30);
  assert.equal(s.gold, 12);
  assert.equal(s.scene, "crossroads");
  assert.ok(s.history[0].text.includes("fork"));
  assert.deepEqual(loadGame(JSON.stringify(s)), s);
});
test("invalid or incompatible saved data is rejected", () => {
  assert.equal(loadGame("not json"), null);
  assert.equal(loadGame('{"version":99}'), null);
  assert.equal(loadGame({ ...newGame(), scene: "unknown" }), null);
});
test("free text travels from crossroads to valley and chapel", () => {
  let s = act(newGame(), "I follow the bells left into the mist");
  assert.equal(s.scene, "valley");
  s = act(s, "I enter the ruined chapel");
  assert.equal(s.scene, "chapel");
  s = act(s, "I take the silver relic from the altar");
  assert.ok(s.inventory.includes("Silver moon charm"));
  s = act(s, "I leave");
  assert.equal(s.scene, "valley");
});
test("ogre can be bargained with, opens the keep", () => {
  let s = act(newGame(), "I head right toward the bridge");
  assert.equal(s.scene, "bridge");
  s = act(s, "I pay the ogre a toll of 3 coins");
  assert.equal(s.gold, 9);
  assert.equal(s.flags.ogre, "paid");
  s = act(s, "I cross to the fortress");
  assert.equal(s.scene, "fortress");
});
test("a hoist operation uses actual gear and preserves the warned ogre", () => {
  let s = act(newGame(), "I approach the bridge");
  s.inventory.push('Rope');
  s = act(s, "Examine the hoist");
  s = act(s, "Warn the ogre about the slab");
  s = act(s, "Lower the slab with the hoist");
  assert.equal(s.flags.ogre, "guarding");
  assert.equal(s.flags.bridgeSlab,'lowered');
  assert.equal(s.flags.ogreWarned,true);
  assert.equal(s.hp, 30);
});
test("forest route and hunter are reachable", () => {
  let s = act(newGame(), "I go into the forest");
  assert.equal(s.scene, "forest");
  s = act(s, "I follow the smoke to the hunter's camp");
  assert.equal(s.scene, "camp");
  s = act(s, "I speak to the hunter");
  assert.equal(s.flags.campMet, true);
});
test("any nonempty player text produces a saved response", () => {
  let s = act(newGame(), "I recite a strange poem backward and juggle three acorns");
  assert.equal(s.turn, 1);
  assert.equal(s.history.at(-2).role, "player");
  assert.equal(s.history.at(-1).role, "narrator");
  assert.ok(s.history.at(-1).text.length > 25);
});
test("save stays bounded through many actions", () => {
  let s = newGame();
  for (let i = 0; i < 100; i++) s = act(s, "look around");
  assert.equal(s.history.length, 60);
  assert.equal(s.turn, 100);
  assert.ok(loadGame(JSON.stringify(s)));
});
test("prompts and local model context are derived from gameplay", () => {
  const result = applyAction(newGame(), "I head toward the bridge");
  assert.ok(prompts(result.state).includes("Talk to the ogre"));
  const chat = promptFor(result);
  assert.equal(chat[0].role, "system");
  assert.ok(chat[1].content.includes("I head toward the bridge"));
});

test("reeds can be searched exactly once and yield three crowns", () => {
  let s = act(newGame(), "I go left toward the valley");
  s = act(s, "I search the reeds");
  assert.equal(s.gold, 15);
  s = act(s, "I search the reeds again");
  assert.equal(s.gold, 15);
});
test("chapel inspection reveals discoverable relic", () => {
  let s = act(newGame(), "I follow the bell");
  s = act(s, "enter the chapel");
  s = act(s, "inspect the altar");
  assert.ok(s.history.at(-1).text.includes("silver moon charm"));
});
test("hunter stew heals eight without exceeding maximum", () => {
  let s = act(newGame(), "go into the forest");
  s = act(s, "follow the smoke to camp");
  s.hp = 14;
  s = act(s, "eat some stew");
  assert.equal(s.hp, 22);
});
test("unknown free-form input stays unresolved and requests a grounded clarification", () => {
  const start=newGame();
  const r = applyAction(newGame(), "I paint a dragon with starlight on my shield");
  assert.equal(r.freeform, true);
  assert.deepEqual(r.state.inventory,start.inventory);
  assert.equal(r.event,null);
  assert.match(r.outcome,/not been carried out|cannot resolve/i);
  const prompt=promptFor(r);
   assert.match(prompt[0].content,/invent no facts/i);
  assert.match(prompt[0].content,/unresolved.*ask a useful question/i);
  assert.ok(prompt[1].content.includes(r.outcome));
});

test("looking toward another road does not teleport the player", () => {
  const r = applyAction(newGame(), "I look toward the bridge and check for movement");
  assert.equal(r.state.scene, "crossroads");
  assert.equal(r.state.turn, 1);
});
test("detailed DM prompt preserves the result within the small model budget", () => {
  const state=newGame();state.history.push({role:'narrator',text:'UNRELATED_DISPLAY_HISTORY_SENTINEL'});
  const r = applyAction(state, "I walk toward the bridge");
  const prompt = promptFor(r);
  assert.match(prompt[0].content,/Dungeon Master.*Describe the arrival.*useful supported detail/);
  assert.match(prompt[0].content,/position, visible surroundings, people and available routes/);
  assert.doesNotMatch(prompt[0].content,/\b\d+[–-]\d+ words\b/,'Sparse scenes must not be padded to a word quota');
  assert.ok(prompt[1].content.includes("Confirmed outcome:"));
  assert.ok(prompt[1].content.includes("Broken Bridge"));
  assert.ok(prompt[1].content.includes(r.outcome));
  assert.ok(prompt.reduce((total,message)=>total+message.content.length,0)<=2600);
  assert.ok(prompt.every(message=>!message.content.includes('UNRELATED_DISPLAY_HISTORY_SENTINEL')));
});

test("examining the overhead chain reveals relevant detail without changing world state",()=>{
 const s=act(newGame(),"I approach the bridge");
 const r=applyAction(s,"I observe the chain over its head");
 assert.match(r.outcome,/rusted iron chain/);
 assert.match(r.outcome,/heavy slab/);
 assert.equal(r.state.flags.ogre,"guarding");
 assert.equal(r.state.hp,s.hp);
 assert.equal(r.state.gold,s.gold);
 assert.equal(r.state.scene,"bridge");
 assert.match(promptFor(r)[1].content,/I observe the chain over its head/);
});

test("bridge arrival, current scene facts, inspection and AI prompt agree on chain",()=>{
 const entered=applyAction(newGame(),"I approach the bridge");
 const facts=visibleSceneDetails(entered.state);
 assert.match(facts,/chain supports a heavy slab/);
 assert.ok(entered.outcome.includes(facts));
 assert.ok(prompts(entered.state).some(x=>x.includes("chain")));
 const existing=loadGame(JSON.stringify(entered.state));
 assert.equal(visibleSceneDetails(existing),facts);
 const inspected=applyAction(existing,"I observe the chain over its head");
 assert.ok(inspected.outcome.includes(facts));
 assert.ok(promptFor(inspected)[1].content.includes(facts));
 const passed=applyAction(inspected.state,"Pay the ogre three crowns");
 assert.equal(passed.state.flags.ogre,"paid");
 assert.ok(visibleSceneDetails(passed.state).includes(facts));
 assert.match(visibleSceneDetails(passed.state),/stands clear/);
 assert.ok(prompts(passed.state).some(x=>x.includes("chain")));
});
