import { useMemo } from 'react';
import { WebView } from 'react-native-webview';

import { API_URL } from '@/lib/api';

/**
 * The live stream with our own controls, like the website: YouTube only
 * gives the picture and sound; play/pause, 10 s back/forward, sound, the
 * LIVE jump and full screen are drawn here. Runs as a small page in a
 * WebView, talking to the player with the IFrame API messages. Reports the
 * channel name YouTube gives, for the caption under it.
 */
export function LivePlayer({
    src,
    onAuthor,
}: {
    src: string;
    onAuthor?: (author: string) => void;
}) {
    const html = useMemo(() => page(src), [src]);

    return (
        <WebView
            source={{ html, baseUrl: API_URL }}
            originWhitelist={['*']}
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            allowsFullscreenVideo
            scrollEnabled={false}
            style={{ backgroundColor: '#000' }}
            onMessage={(event) => {
                const author = event.nativeEvent.data;
                if (author) onAuthor?.(author);
            }}
        />
    );
}

const icon = {
    play: '<svg viewBox="0 0 24 24" fill="#fff"><path d="M7 4.5v15l12-7.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="#fff"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>',
    forward:
        '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>',
    muted: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6M16 9l6 6"/></svg>',
    sound: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>',
    full: '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/></svg>',
};

function page(src: string): string {
    const safe = src.replace(/"/g, '&quot;');

    return `<!doctype html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<style>
*{box-sizing:border-box;margin:0;-webkit-tap-highlight-color:transparent}
html,body{height:100%;background:#000;overflow:hidden;font-family:-apple-system,Roboto,sans-serif}
#box{position:fixed;inset:0;overflow:hidden}
iframe{position:absolute;top:50%;left:50%;width:100%;height:100%;transform:translate(-50%,-50%);border:0;pointer-events:none}
#tap{position:absolute;inset:0}
#big{position:absolute;top:50%;left:50%;width:60px;height:60px;margin:-30px 0 0 -30px;border-radius:50%;background:rgba(0,0,0,.5);display:none;align-items:center;justify-content:center;pointer-events:none}
#big svg{width:26px;height:26px;margin-left:3px}
#bar{position:absolute;left:0;right:0;bottom:0;padding:36px 8px 6px;background:linear-gradient(to top,rgba(0,0,0,.75),rgba(0,0,0,.3),transparent);transition:opacity .3s}
#bar.hide{opacity:0;pointer-events:none}
input{width:100%;height:4px;-webkit-appearance:none;appearance:none;border-radius:9px;margin:0 0 4px;background:linear-gradient(to right,#e5241b var(--p,100%),rgba(255,255,255,.3) var(--p,100%))}
input::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;border-radius:50%;background:#fff}
.row{display:flex;align-items:center;gap:2px}
button{width:38px;height:38px;border:0;border-radius:50%;background:transparent;display:flex;align-items:center;justify-content:center;padding:0}
button svg{width:20px;height:20px}
#live{width:auto;height:auto;margin-left:4px;padding:4px 10px;border-radius:99px;background:rgba(255,255,255,.18);color:#fff;font-size:11px;letter-spacing:.16em;font-weight:700;gap:6px}
#live i{width:6px;height:6px;border-radius:50%;background:#fff}
#live.on{background:#e5241b}
#left{color:rgba(255,255,255,.75);font-size:12px;margin-left:6px;font-variant-numeric:tabular-nums}
.grow{flex:1}
#end{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:16px;text-align:center;color:#fff;background:linear-gradient(to top,rgba(0,0,0,.92),rgba(0,0,0,.62),rgba(0,0,0,.45));-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);animation:fade .7s ease}
#end.on{display:flex}
#end .pill{display:inline-flex;align-items:center;gap:7px;padding:5px 12px;border-radius:99px;background:rgba(255,255,255,.15);font-size:10px;letter-spacing:.24em;text-transform:uppercase}
#end .pill i{width:6px;height:6px;border-radius:50%;background:rgba(255,255,255,.7)}
#end b{font-size:21px;line-height:1.05;font-weight:900;letter-spacing:-.03em;max-width:300px}
#again{width:auto;height:auto;padding:9px 18px;border-radius:99px;background:#fff;color:#000;font-size:14px;font-weight:700;gap:8px}
#again svg{width:14px;height:14px}
@keyframes fade{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:none}}
</style></head><body><div id="box">
<iframe id="yt" src="${safe}" allow="autoplay; encrypted-media"></iframe>
<div id="tap"></div><div id="big">${icon.play}</div>
<div id="end"><span class="pill"><i></i>Siaran selesai</span><b>Terima kasih sudah beribadah bersama</b><button id="again">${icon.play.replace('#fff', '#000')}Tonton ulang</button></div>
<div id="bar"><input id="seek" type="range" min="0" max="0" step="1" value="0" style="display:none">
<div class="row">
<button id="pp" aria-label="Jeda">${icon.pause}</button>
<button id="bk" aria-label="Mundur 10 detik">${icon.back}</button>
<button id="fw" aria-label="Maju 10 detik">${icon.forward}</button>
<button id="snd" aria-label="Nyalakan suara">${icon.muted}</button>
<button id="live" class="on"><i></i>LIVE</button><span id="left"></span>
<span class="grow"></span>
<button id="fs" aria-label="Layar penuh">${icon.full}</button>
</div></div></div>
<script>
var yt=document.getElementById('yt'),st={playing:true,muted:true,cur:0,dur:0,at:0,live:null,replay:false},told='',timer;
function cmd(f,a){yt.contentWindow.postMessage(JSON.stringify({event:'command',func:f,args:a||[]}),'*')}
function $(i){return document.getElementById(i)}
function clock(s){s=Math.max(0,Math.floor(s));var h=Math.floor(s/3600),m=Math.floor(s%3600/60),r=('0'+s%60).slice(-2);return h?h+':'+('0'+m).slice(-2)+':'+r:m+':'+r}
function edge(){return st.live!==false&&st.dur>0&&st.at>0?st.dur+(Date.now()-st.at)/1000:st.dur}
function draw(){var e=edge();
$('pp').innerHTML=st.playing?'${icon.pause}':'${icon.play}';
$('big').style.display=st.playing?'none':'flex';
$('snd').innerHTML=st.muted?'${icon.muted}':'${icon.sound}';
var done=st.live===false;var atLive=e-st.cur<30;$('live').className=atLive?'on':'';$('live').style.display=done?'none':'flex';$('end').className=done&&!st.replay?'on':'';$('bar').style.display=done&&!st.replay?'none':'';
$('left').textContent=done?clock(st.cur)+' / '+clock(st.dur):(!atLive&&st.dur)?'−'+clock(e-st.cur):'';
var s=$('seek');if(st.dur>0){s.style.display='block';s.max=Math.max(e,st.cur);s.value=st.cur;s.style.setProperty('--p',Math.min(100,st.cur/e*100)+'%')}
if(!st.playing)$('bar').classList.remove('hide');}
function wake(){$('bar').classList.remove('hide');clearTimeout(timer);timer=setTimeout(function(){if(st.playing)$('bar').classList.add('hide')},3000)}
function seek(t){t=Math.max(0,Math.min(t,edge()||t));cmd('seekTo',[t,true]);st.cur=t;draw()}
var ask=setInterval(function(){yt.contentWindow.postMessage(JSON.stringify({event:'listening',id:'live',channel:'widget'}),'*')},1500);
window.addEventListener('message',function(e){if(e.source!==yt.contentWindow)return;var d;try{d=JSON.parse(e.data)}catch(x){return}
if(d.event!=='infoDelivery'||!d.info)return;clearInterval(ask);var i=d.info;
if(i.playerState!==undefined)st.playing=i.playerState===1||i.playerState===3;
if(i.muted!==undefined)st.muted=i.muted;if(i.currentTime!==undefined)st.cur=i.currentTime;if(i.duration!==undefined&&i.duration!==st.dur){st.dur=i.duration;st.at=Date.now()}
if(i.videoData&&typeof i.videoData.isLive==='boolean')st.live=i.videoData.isLive;else if(i.playerState===0)st.live=false;
if(st.live===false&&!st.replay&&st.playing){cmd('pauseVideo');st.playing=false}
if(i.videoData&&i.videoData.author&&i.videoData.author!==told&&window.ReactNativeWebView){told=i.videoData.author;window.ReactNativeWebView.postMessage(told)}
draw()});
function toggle(){cmd(st.playing?'pauseVideo':'playVideo');st.playing=!st.playing;draw();wake()}
$('tap').onclick=toggle;$('again').onclick=function(){st.replay=true;cmd('seekTo',[0,true]);cmd('playVideo');st.cur=0;st.playing=true;draw();wake()};$('pp').onclick=toggle;
$('bk').onclick=function(){seek(st.cur-10);wake()};$('fw').onclick=function(){seek(st.cur+10);wake()};
$('snd').onclick=function(){if(st.muted){cmd('unMute');cmd('setVolume',[100])}else cmd('mute');st.muted=!st.muted;draw();wake()};
$('live').onclick=function(){var e=edge();cmd('seekTo',[e+600,true]);cmd('playVideo');st.cur=e;st.playing=true;draw();wake()};
$('seek').oninput=function(){seek(Number(this.value));wake()};
$('fs').onclick=function(){var b=$('box');(b.requestFullscreen||b.webkitRequestFullscreen||function(){}).call(b)};
document.addEventListener('touchstart',wake);wake();draw();
</script></body></html>`;
}
