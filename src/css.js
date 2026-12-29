// Styles live inside a closed shadow root, so the page's CSS does not reach them and they do not reach the page.
export const CSS = `
:host{all:initial}
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
.root{--size:96px;font:400 15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0f1a3d;-webkit-text-size-adjust:100%}
@media (min-width:600px){.root{--size:120px}}
button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation}
button:focus-visible,a:focus-visible,input:focus-visible,.card:focus-visible{outline:3px solid #1d5cff;outline-offset:2px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}

.fig{display:flex;flex-direction:column;align-items:center;flex:none}
.stage{position:relative;width:var(--size);height:var(--size)}
.fallback{position:absolute;inset:18%;border-radius:50% 4px 50% 50%;transform:rotate(-45deg);background:radial-gradient(circle at 35% 35%,#d6e8ff,#6fa8f5)}
.mark{display:block;align-self:center;padding:2px 10px 8px;color:#5b6a94;font:500 11px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-decoration:none}
.mark:hover{text-decoration:underline}

.launcher{position:fixed;bottom:max(12px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:6px;max-width:calc(100vw - 24px)}
.right{right:12px;align-items:flex-end}
.left{left:12px;align-items:flex-start}
.home{position:relative}
.hit{position:absolute;left:0;right:0;top:0;height:var(--size);border:0;background:transparent;border-radius:24px;padding:0;margin:0}
.hit.grab{cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.hit.grab:active{cursor:grabbing}

.bubble{display:flex;align-items:flex-start;gap:4px;max-width:min(270px,calc(100vw - 24px));padding:10px 4px 10px 14px;border-radius:16px;background:#fff;box-shadow:0 8px 24px rgba(10,20,50,.2),0 0 0 1px rgba(23,59,143,.12);font-weight:600}
.bubble .body{flex:1;min-width:0;overflow-wrap:anywhere}
.bubble .act{display:block;margin-top:8px}
.icon{flex:none;display:inline-grid;place-items:center;min-width:44px;min-height:44px;margin:-10px 0;padding:0;border:0;border-radius:12px;background:none;color:#4a5676;font-size:22px;line-height:1}
.icon svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.icon[aria-pressed="true"]{background:#e4edff;color:#1d4ed8}
.primary,.quiet{min-height:40px;padding:8px 16px;border-radius:999px;border:1px solid #1d4ed8;font-weight:600}
.primary{background:#1d4ed8;color:#fff}
.quiet{background:#fff;color:#1d4ed8}

.panel{position:fixed;bottom:12px;display:flex;flex-direction:column;width:360px;height:min(560px,calc(100vh - 24px));border-radius:20px;background:#fff;box-shadow:0 18px 60px rgba(10,20,50,.3),0 0 0 1px rgba(23,59,143,.14);overflow:hidden}
.panel.right{right:12px;align-items:stretch}
.panel.left{left:12px;align-items:stretch}
.head{display:flex;align-items:center;gap:8px;padding:8px 10px 6px;background:linear-gradient(#eaf2ff,#f7faff);border-bottom:1px solid #dbe5f7}
.head .fig{--size:64px}
.head h2{flex:1;margin:0;font-size:16px}
.head .icon{margin:0}
.log{flex:1;min-height:0;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px;overscroll-behavior:contain}
.msg{max-width:85%;margin:0;padding:8px 12px;border-radius:16px;white-space:pre-wrap;overflow-wrap:anywhere}
.msg.assistant{align-self:flex-start;background:#eef3fc;border-bottom-left-radius:4px}
.msg.user{align-self:flex-end;background:#1d4ed8;color:#fff;border-bottom-right-radius:4px}
.msg.note{align-self:center;max-width:100%;background:#fff4e0;color:#6b4200;font-size:13px;text-align:center}
.status{min-height:20px;padding:0 14px;color:#4a5676;font-size:13px}
.tour{align-self:flex-start;margin:0 12px 8px}
.consent{margin:0 12px 8px;padding:10px 12px;border-radius:14px;background:#f2f5fb;font-size:13px}
.consent p{margin:0 0 8px}
.consent .row{display:flex;gap:8px;flex-wrap:wrap}
.form{display:flex;align-items:center;gap:6px;padding:8px 8px max(8px,env(safe-area-inset-bottom));border-top:1px solid #dbe5f7}
.form input{flex:1;min-width:0;min-height:44px;padding:8px 14px;border:1px solid #b9c7e6;border-radius:999px;background:#fff;color:#0f1a3d;font:400 16px/1.3 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.form .icon{margin:0}
.form .primary{min-height:44px}

.spot{position:fixed;border-radius:12px;pointer-events:none;box-shadow:0 0 0 3px #3d7bff,0 0 0 200vmax rgba(8,16,40,.5)}
.card{position:fixed;display:flex;align-items:flex-end;gap:8px;width:min(440px,calc(100vw - 16px))}
.sheet{flex:1;min-width:0;padding:12px 14px 12px;border-radius:18px;background:#fff;box-shadow:0 14px 40px rgba(10,20,50,.32);max-height:calc(100vh - 24px);overflow-y:auto}
.sheet .top{display:flex;align-items:flex-start;gap:6px}
.sheet h2{flex:1;margin:0;font-size:16px;overflow-wrap:anywhere}
.sheet p{margin:6px 0 10px;overflow-wrap:anywhere;white-space:pre-wrap}
.sheet .nav{display:flex;align-items:center;gap:8px}
.sheet .count{flex:1;color:#4a5676;font-size:13px}
.sheet .icon{margin:-6px -8px 0 0}

@media (max-width:600px){
.root{--size:96px}
.panel,.panel.right,.panel.left{left:0;right:0;bottom:0;width:auto;height:min(82vh,640px);height:min(82dvh,640px);border-radius:20px 20px 0 0}
.head .fig{--size:56px}
.card{left:8px!important;right:8px;width:auto}
.card .fig{--size:72px}
}
.moving{transition:top .28s ease,left .28s ease,width .28s ease,height .28s ease}
@media (prefers-reduced-motion:no-preference){
.bubble,.panel,.sheet{animation:in .22s ease-out both}
@keyframes in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
}
.still *{animation:none!important;transition:none!important}
`;
