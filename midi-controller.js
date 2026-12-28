(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const state = {
    access: null,
    output: null,
    channel: 1,
    octave: 3,
    velocity: 96,
    bend: 0,
    activeNotes: new Map(),
    pointerNotes: new Map()
  };
  const names = ["دو","دو♯","ري","ري♯","مي","فا","فا♯","صول","صول♯","لا","لا♯","سي"];
  const keyMap = new Map([
    ["KeyA",0],["KeyW",1],["KeyS",2],["KeyE",3],["KeyD",4],["KeyF",5],
    ["KeyT",6],["KeyG",7],["KeyY",8],["KeyH",9],["KeyU",10],["KeyJ",11],
    ["KeyK",12],["KeyO",13],["KeyL",14],["KeyP",15],["Semicolon",16]
  ]);
  const status = (title,message,connected=false) => {
    $("midiStatusTitle").textContent=title;
    $("midiStatusText").textContent=message;
    $("midiStatusDot").classList.toggle("connected",connected);
  };
  const channelStatus = base => base | (state.channel-1);
  function send(bytes) {
    if(!state.output)return false;
    try{state.output.send(bytes);return true;}catch(error){
      status("تعذر إرسال MIDI","انقطع جهاز الإخراج أو رفض الرسالة. أعد الاتصال بالجهاز.");
      return false;
    }
  }
  function noteOn(note,pointerId) {
    if(!state.output)return;
    let holders=state.activeNotes.get(note);
    if(!holders){
      holders=new Set();
      state.activeNotes.set(note,holders);
      send([channelStatus(0x90),note,state.velocity]);
    }
    holders.add(pointerId);
    state.pointerNotes.set(pointerId,note);
    const key=$("midiKeys").querySelector('[data-midi-note="'+note+'"]');
    if(key)key.classList.add("pressed");
    $("midiPlayingStatus").textContent="تعزف الآن: "+names[note%12]+" · MIDI "+note;
  }
  function noteOff(note,pointerId) {
    const holders=state.activeNotes.get(note);
    if(!holders)return;
    holders.delete(pointerId);
    state.pointerNotes.delete(pointerId);
    if(holders.size===0){
      send([channelStatus(0x80),note,0]);
      state.activeNotes.delete(note);
      const key=$("midiKeys").querySelector('[data-midi-note="'+note+'"]');
      if(key)key.classList.remove("pressed");
    }
    if(state.activeNotes.size===0)$("midiPlayingStatus").textContent="لا توجد نغمات مضغوطة حالياً.";
  }
  function releaseAll() {
    for(const [note] of state.activeNotes)send([channelStatus(0x80),note,0]);
    state.activeNotes.clear();state.pointerNotes.clear();
    if(state.output){
      send([channelStatus(0xB0),123,0]);
      send([channelStatus(0xB0),120,0]);
      send([channelStatus(0xB0),64,0]);
      send([channelStatus(0xE0),0,64]);
    }
    const sustain=$("midiSustain");if(sustain)sustain.checked=false;
    const bend=$("midiBend");if(bend){bend.value="0";$("midiBendValue").textContent="0";}
    document.querySelectorAll(".midi-key.pressed").forEach(key=>key.classList.remove("pressed"));
  }
  function renderKeys() {
    const host=$("midiKeys");if(!host)return;
    host.replaceChildren();
    const first=state.octave*12+12;
    const total=25;
    for(let i=0;i<total;i++){
      const note=first+i, pitch=note%12, black=[1,3,6,8,10].includes(pitch);
      const key=document.createElement("button");
      key.type="button";key.className="midi-key "+(black?"black":"white");
      key.dataset.midiNote=String(note);
      key.setAttribute("aria-label",names[pitch]+" MIDI "+note);
      key.innerHTML='<span class="midi-key-note"></span><small></small>';
      key.querySelector(".midi-key-note").textContent=black?"":names[pitch];
      key.querySelector("small").textContent=note%12===0?"C"+(Math.floor(note/12)-1):"";
      key.addEventListener("pointerdown",event=>{
        if(!state.output){$("midiPlayingStatus").textContent="اتصل بجهاز MIDI أولاً.";return;}
        event.preventDefault();
        key.setPointerCapture?.(event.pointerId);
        noteOn(note,event.pointerId);
      });
      const stop=event=>noteOff(note,event.pointerId);
      key.addEventListener("pointerup",stop);
      key.addEventListener("pointercancel",stop);
      key.addEventListener("lostpointercapture",stop);
      key.addEventListener("contextmenu",event=>event.preventDefault());
      host.append(key);
    }
    $("midiOctaveLabel").textContent="C"+state.octave+" – C"+(state.octave+2);
  }
  function populateOutputs() {
    const select=$("midiOutputSelect"),previous=state.output?.id||"";
    select.replaceChildren();
    const outputs=state.access?Array.from(state.access.outputs.values()):[];
    if(!outputs.length){
      releaseAll();
      const option=document.createElement("option");option.value="";option.textContent="لم يتم العثور على مخارج MIDI";select.append(option);
      select.disabled=true;state.output=null;
      status("متصل دون مخارج","لم يتم العثور على جهاز MIDI Output. تحقق من توصيل الكمبيوتر أو الواجهة.");
      updateControls();return;
    }
    outputs.forEach(output=>{
      const option=document.createElement("option");option.value=output.id;
      option.textContent=output.name||("MIDI Output "+output.id);select.append(option);
    });
    const chosen=outputs.find(output=>output.id===previous)||outputs[0];
    if(state.output&&state.output.id!==chosen.id)releaseAll();
    select.value=chosen.id;state.output=chosen;select.disabled=false;
    status("جاهز للإرسال","الجهاز المحدد: "+(chosen.name||"MIDI Output"),true);
    updateControls();
  }
  function updateControls() {
    const connected=Boolean(state.output);
    $("midiDisconnect").disabled=!state.access;
    $("midiPanic").disabled=!connected;
    $("midiSustain").disabled=!connected;
    $("midiBend").disabled=!connected;
  }
  async function connect() {
    if(!window.isSecureContext){
      status("اتصال غير آمن","افتح الموقع عبر HTTPS أو localhost لاستخدام Web MIDI.");return;
    }
    if(!navigator.requestMIDIAccess){
      status("Web MIDI غير مدعوم","هذا المتصفح لا يوفّر Web MIDI API. استخدم متصفحاً متوافقاً أو تطبيق Android الأصلي مستقبلاً.");return;
    }
    $("midiConnect").disabled=true;
    try{
      state.access=await navigator.requestMIDIAccess({sysex:false});
      state.access.onstatechange=populateOutputs;
      populateOutputs();
      if(!state.output)status("لم يتم العثور على مخرج","وصّل جهازاً أو برنامج MIDI افتراضياً ثم أعد البحث.");
    }catch(error){
      status("تعذر منح الإذن","لم يسمح المتصفح بالوصول إلى MIDI. تحقق من أذونات الموقع والجهاز.");
    }finally{$("midiConnect").disabled=false;}
  }
  function disconnect() {
    releaseAll();
    if(state.access)state.access.onstatechange=null;
    state.access=null;state.output=null;
    $("midiOutputSelect").replaceChildren(new Option("غير متصل",""));
    $("midiOutputSelect").disabled=true;
    updateControls();
    status("غير متصل","تم قطع اتصال MIDI.");
    $("midiPlayingStatus").textContent="اتصل بجهاز MIDI للبدء.";
  }
  function init() {
    if(!$("midiPage"))return;
    $("midiConnect").addEventListener("click",connect);
    $("midiDisconnect").addEventListener("click",disconnect);
    $("midiOutputSelect").addEventListener("change",()=>{
      releaseAll();
      const output=state.access?.outputs.get($("midiOutputSelect").value);
      state.output=output||null;updateControls();
      if(output)status("جاهز للإرسال","الجهاز المحدد: "+(output.name||"MIDI Output"),true);
    });
    $("midiChannel").addEventListener("change",event=>{
      releaseAll();state.channel=Number(event.target.value)||1;
    });
    $("midiVelocity").addEventListener("input",event=>{
      state.velocity=Number(event.target.value);
      $("midiVelocityValue").textContent=String(state.velocity);
    });
    $("midiBend").addEventListener("input",event=>{
      state.bend=Number(event.target.value);
      const value=state.bend+8192;
      send([channelStatus(0xE0),value&0x7F,(value>>7)&0x7F]);
      $("midiBendValue").textContent=String(state.bend);
    });
    $("midiSustain").addEventListener("change",event=>send([channelStatus(0xB0),64,event.target.checked?127:0]));
    $("midiPanic").addEventListener("click",releaseAll);
    $("midiOctaveDown").addEventListener("click",()=>{
      if(state.octave>1){releaseAll();state.octave--;renderKeys();}
    });
    $("midiOctaveUp").addEventListener("click",()=>{
      if(state.octave<6){releaseAll();state.octave++;renderKeys();}
    });
    document.addEventListener("keydown",event=>{
      if(event.repeat||event.ctrlKey||event.altKey||event.metaKey)return;
      if(/INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName||""))return;
      const offset=keyMap.get(event.code);
      if(offset!==undefined){event.preventDefault();noteOn(state.octave*12+12+offset,"kbd:"+event.code);}
    });
    document.addEventListener("keyup",event=>{
      const offset=keyMap.get(event.code);
      if(offset!==undefined)noteOff(state.octave*12+12+offset,"kbd:"+event.code);
    });
    window.addEventListener("blur",releaseAll);
    window.addEventListener("pagehide",()=>{releaseAll();});
    renderKeys();updateControls();
  }
  init();
})();
