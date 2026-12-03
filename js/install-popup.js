// 설치 팝업 (대장 플레이와 같은 방식). 저장 키·서비스 워커 없음.
(()=>{
const ua=navigator.userAgent;
const isKakao=/KAKAOTALK/i.test(ua);
const isAndroid=/Android/i.test(ua);
const isIOS=/iPhone|iPad|iPod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const isIOSSafari=isIOS&&/Version\/.*Safari\//i.test(ua)&&!/CriOS|FxiOS|EdgiOS/i.test(ua);
const standaloneMode=matchMedia('(display-mode: standalone)');
const guide=document.getElementById('installGuide');
if(!guide||typeof guide.showModal!=='function'||location.protocol==='file:')return;
const now=document.getElementById('installNow'),ok=document.getElementById('installOk'),later=document.getElementById('installLater'),steps=document.getElementById('installIosSteps');
let promptEvent,shown=false,installed=false;
const blocked=()=>isKakao||installed||standaloneMode.matches||!!navigator.standalone;
function show(){
  if(blocked()||shown)return;
  const canPrompt=!!promptEvent;
  now.hidden=later.hidden=!canPrompt;
  ok.hidden=steps.hidden=canPrompt;
  shown=true;
  guide.showModal();
  (canPrompt?now:ok).focus();
}
addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();
  if(blocked())return;
  promptEvent=e;
  if(!shown&&performance.now()<=3000)show();
});
now.addEventListener('click',async()=>{
  if(!promptEvent||blocked())return guide.close();
  const p=promptEvent;promptEvent=undefined;now.disabled=true;
  try{await p.prompt();}catch{}
  now.disabled=false;guide.close();
});
addEventListener('appinstalled',()=>{installed=true;promptEvent=undefined;if(guide.open)guide.close();});
standaloneMode.addEventListener?.('change',()=>{if(blocked()&&guide.open)guide.close();});
if(isIOSSafari&&!blocked())setTimeout(show,1000);
})();
