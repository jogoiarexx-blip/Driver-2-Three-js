/**
 * R99 — Robustez em tempo de execução.
 *  - Registro circular dos últimos erros (window.DriverErrors) para suporte.
 *  - Aviso discreto quando há erros repetidos (nunca trava nem pausa o jogo).
 *  - Perda do contexto WebGL: pausa o jogo, avisa e oferece recarregar.
 * Não altera save, campanha nem economia.
 */
class DriverRobustnessR99 {
    static MAX=20;
    static BURST_COUNT=5;
    static BURST_MS=5000;

    /** Pura: adiciona uma entrada ao registro circular. */
    static push(list,entry,max=DriverRobustnessR99.MAX){
        list.push({msg:String(entry.msg||'erro').slice(0,200),src:String(entry.src||'').slice(0,120),at:Number(entry.at)||0});
        while(list.length>max)list.shift();
        return list;
    }
    /** Pura: true se houve BURST_COUNT erros dentro da janela terminando em `now`. */
    static burst(list,now,count=DriverRobustnessR99.BURST_COUNT,windowMs=DriverRobustnessR99.BURST_MS){
        let n=0;
        for(let i=list.length-1;i>=0;i--){if(now-list[i].at<=windowMs)n++;else break;}
        return n>=count;
    }

    constructor(win=window){
        this.win=win;this.errors=[];this.banner=null;this.warned=false;this.lost=false;
        win.DriverErrors=this.errors;
        win.addEventListener('error',e=>this.onError(e.message,e.filename));
        win.addEventListener('unhandledrejection',e=>this.onError(String(e.reason?.message||e.reason||'promessa rejeitada'),'promise'));
        win.document.addEventListener('webglcontextlost',e=>{e.preventDefault?.();this.onContextLost();},true);
        win.document.addEventListener('webglcontextrestored',()=>this.onContextRestored(),true);
    }
    onError(msg,src){
        const now=Date.now();
        DriverRobustnessR99.push(this.errors,{msg,src,at:now});
        if(!this.warned&&DriverRobustnessR99.burst(this.errors,now)){
            this.warned=true;
            this.show('Erros repetidos detectados. Se o jogo travar, recarregue a página (seu progresso salvo é mantido).',false);
        }
    }
    onContextLost(){
        this.lost=true;
        const g=this.win.DriverGame;if(g)g.isPaused=true;
        this.show('A placa de vídeo perdeu o contexto gráfico. Aguardando restauração…',false);
    }
    onContextRestored(){
        this.lost=false;
        this.show('Contexto gráfico restaurado. Recomendamos recarregar a página.',true);
    }
    show(text,reload){
        const d=this.win.document;if(!d?.body)return;
        this.banner?.remove();
        const el=d.createElement('div');el.id='driver-robustness-r99';el.setAttribute('role','alert');
        el.style.cssText='position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:9999;max-width:90vw;'+
            'padding:10px 14px;border-radius:10px;background:rgba(127,29,29,.92);color:#fff;font:600 14px sans-serif;'+
            'display:flex;gap:10px;align-items:center';
        const t=d.createElement('span');t.textContent=text;el.appendChild(t);
        const mk=(label,fn)=>{const b=d.createElement('button');b.textContent=label;
            b.style.cssText='padding:4px 10px;border-radius:6px;border:0;cursor:pointer;font-weight:700';
            b.onclick=fn;el.appendChild(b);};
        if(reload)mk('Recarregar',()=>this.win.location.reload());
        mk('Ocultar',()=>{el.remove();this.banner=null;});
        d.body.appendChild(el);this.banner=el;
    }
}
if(typeof window!=='undefined'){window.DriverRobustnessR99=DriverRobustnessR99;
    if(!window.__driverRobustnessR99)window.__driverRobustnessR99=new DriverRobustnessR99(window);}
