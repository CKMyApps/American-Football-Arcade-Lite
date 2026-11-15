"use strict";
const teams = {East:["Packers","Bears","Cowboys","Eagles"],West:["Chiefs","Raiders","Bills","Ravens"]};
const attacks = ["run","short","deep"], labels = {run:"Run",short:"Short Pass",deep:"Deep Pass",punt:"Punt",kick:"Field Goal"};
const roll = (a,b) => a + Math.floor(Math.random()*(b-a+1));
function newGame() {
  return {quarter:1, time:60, yard:25, target:35, down:1, player:true, score:[0,0], ot:false, final:false, result:"Kickoff. Ball on the 25."};
}
function play(game, choice) {
  if (game.final) return;
  const attack = game.player ? choice : game.down===4 && game.yard>=65 ? "kick" :
    game.down===4 && game.target-game.yard>2 ? "punt" : attacks[roll(0,2)];
  const defense = game.player ? attacks[roll(0,2)] : choice;
  const team = game.player ? 0 : 1;
  const covered = attack===defense;
  const switchDrive = yard => {
    game.player = !game.player;
    game.yard = Math.min(99,Math.max(1,yard));
    game.down = 1;
    game.target = Math.min(100,game.yard+10);
  };
  let result;
  if (attack==="punt") {
    const landing=game.yard+roll(32,49);
    switchDrive(landing>=100 ? 20 : 100-landing);
    result="Possession changes.";
  } else if (attack==="kick") {
    if (roll(1,100)<=Math.min(96,Math.max(4,(game.yard-55)*4))) {
      game.score[team]+=3;
      switchDrive(25);
      result="Good! +3.";
    } else {
      switchDrive(Math.max(20,107-game.yard));
      result="Missed.";
    }
  } else {
    const chance=roll(0,99);
    if (chance<(attack==="deep"?8:4)+(covered?5:0)) {
      switchDrive(100-game.yard);
      result=attack==="run"?"Fumble!":"Intercepted!";
    } else {
      let yards;
      if (attack==="run") yards=covered?roll(-4,6):roll(-1,13);
      else if (attack==="short") yards=chance<(covered?52:32)?0:roll(3,15);
      else yards=chance<(covered?74:54)?0:roll(14,39);
      game.yard+=yards;
      result=yards===0 && attack!=="run"?"Incomplete.":yards+" yards.";
      if (game.yard>=100) {
        const points=roll(1,100)<=94?7:6;
        game.score[team]+=points;
        switchDrive(25);
        result="Touchdown! +"+points+".";
      } else if (game.yard<=0) {
        game.score[1-team]+=2;
        switchDrive(35);
        result="Safety! Defense scores two.";
      } else if (game.yard>=game.target) {
        game.target=Math.min(100,game.yard+10);
        game.down=1;
        result+=" First down.";
      } else if (game.down===4) {
        switchDrive(100-game.yard);
        result+=" Turnover on downs.";
      } else game.down++;
    }
  }
  game.result=(team===0?"You":"CPU")+" · "+labels[attack]+" · "+result;
  if (game.ot) game.final=game.score[0]!==game.score[1];
  else {
    game.time=Math.max(0,game.time-roll(7,13));
    if (!game.time) {
      if (game.quarter<4) { game.quarter++; game.time=60; }
      else if (game.score[0]===game.score[1]) game.ot=true;
      else game.final=true;
    }
  }
}
if (typeof module !== "undefined") module.exports={newGame,play};
if (typeof document !== "undefined") {
  const by=id=>document.getElementById(id);
  const buttons=[...by("plays").querySelectorAll("button")];
  let game, playerName, cpuName, music=true;
  try { music=localStorage.getItem("afa-lite-music")!=="off"; } catch {}
  function updateMusic() {
    by("music").textContent="Music "+(music?"On":"Off");
    by("music").setAttribute("aria-pressed",String(music));
    if (music) by("track").play().catch(()=>{});
    else by("track").pause();
  }
  function fill(select) {
    for (const [division,names] of Object.entries(teams)) {
      const group=document.createElement("optgroup");
      group.label=division;
      for (const name of names) group.append(new Option(name,name));
      select.append(group);
    }
  }
  fill(by("team")); fill(by("opponent"));
  function syncOpponents() {
    const opponent=by("opponent");
    for (const option of opponent.options) option.disabled=option.value===by("team").value;
    if (opponent.selectedOptions[0].disabled) opponent.value=[...opponent.options].find(o=>!o.disabled).value;
  }
  by("team").onchange=syncOpponents;
  syncOpponents();
  function render() {
    by("player-name").textContent=playerName;
    by("cpu-name").textContent=cpuName;
    by("player-score").textContent=game.score[0];
    by("cpu-score").textContent=game.score[1];
    by("clock").textContent=game.final?"FINAL":game.ot?"OT · NEXT SCORE WINS":
      "Q"+game.quarter+" · "+Math.floor(game.time/60)+":"+String(game.time%60).padStart(2,"0");
    by("ball").style.left=(game.player?game.yard:100-game.yard)+"%";
    by("target").style.left=Math.min(99.5,Math.max(.5,game.player?game.target:100-game.target))+"%";
    by("field").setAttribute("aria-label","Ball on yard "+game.yard+" from the attacking team's goal line.");
    by("situation").textContent=game.final?(game.score[0]>game.score[1]?playerName:cpuName)+" win":
      (game.player?"Offense →":"← Defense")+" · "+["","1st","2nd","3rd","4th"][game.down]+" & "+(game.target===100?"Goal":game.target-game.yard);
    by("result").textContent=game.result;
    by("plays").hidden=game.final;
    by("finish").hidden=!game.final;
    for (const button of buttons) {
      const call=button.dataset.play;
      button.hidden=!game.player && !attacks.includes(call);
      button.textContent=(game.player?"":"Cover ")+labels[call];
    }
  }
  by("start").onclick=()=>{
    playerName=by("team").value; cpuName=by("opponent").value;
    game=newGame(); by("setup").hidden=true; by("match").hidden=false;
    render(); buttons[0].focus(); updateMusic();
  };
  for (const button of buttons) button.onclick=()=>{
    if (!game.player && !attacks.includes(button.dataset.play)) return;
    play(game,button.dataset.play); render();
    if (game.final) by("again").focus();
    else if (button.hidden) buttons[0].focus();
  };
  by("again").onclick=()=>{
    by("match").hidden=true; by("setup").hidden=false; by("start").focus();
  };
  by("settings").onclick=()=>{ by("settings-panel").showModal(); updateMusic(); };
  by("help").onclick=()=>by("help-panel").showModal();
  by("music").onclick=()=>{
    music=!music; try { localStorage.setItem("afa-lite-music",music?"on":"off"); } catch {}
    updateMusic();
  };
}
