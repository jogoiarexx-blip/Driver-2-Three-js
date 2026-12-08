/**
 * R95 — Nome do bairro na tela ao entrar nele (estilo GTA Vice City).
 * Sem placas no mundo. Texto grande, sombra, aparece ~3,5 s e some.
 */
class DriverDistrictBannerR95 {
    static RADIUS=95;
    static ANCHORS={
        havana:[['VIEJA',-130,-130],['CENTRO',130,-130],['VEDADO',-130,130],['PUERTO',130,130]],
        vegas:[['THE STRIP',-130,-130],['DOWNTOWN',130,-130],['RESORT',-130,130],['RESIDENCIAL',130,130]]
    };
    /** Pura: nome do bairro em (x,z) ou null. */
    static districtAt(cityKey,x,z){
        let list=null;
        if(cityKey==='chicago'&&typeof DriverChicagoNeighborhoods!=='undefined')
            list=DriverChicagoNeighborhoods.DISTRICTS.map(d=>[d.name,d.x,d.z]);
        else list=this.ANCHORS[cityKey]||null;
        if(!list)return null;
        let best=null,bd=this.RADIUS;
        for(const [n,dx,dz] of list){const d=Math.hypot(x-dx,z-dz);if(d<bd){bd=d;best=n;}}
        return best;
    }
    constructor(game){
        this.game=game;this.current=null;this.shownAt=-1e9;this.el=null;this.hideT=null;
    }
    ensure(){
        if(this.el||typeof document==='undefined')return this.el;
        const el=document.createElement('div');el.id='hud-r95-district';
        el.style.cssText='position:fixed;left:6%;bottom:22%;z-index:45;pointer-events:none;'+
            'font:italic 900 clamp(28px,6vw,64px)/1 Georgia,serif;letter-spacing:.06em;color:#fff;'+
            'text-shadow:3px 3px 0 #000,-1px -1px 0 #000,0 0 18px rgba(236,72,153,.7);'+
            'opacity:0;transition:opacity .6s ease';
        document.body.appendChild(el);this.el=el;return el;
    }
    update(now){
        const g=this.game;
        if(g.loadingActive||!g.city)return;
        const p=g.getPlayerPosition?.();if(!p||g.interiorPlace)return;
        const onOuterStreet=g.city.outerStreets&&p.z>DriverOuterStreetNetwork.START_Z&&
            DriverOuterStreetNetwork.contains(g.city,p.x,p.z);
        const name=onOuterStreet?
            (g.currentCityKey==='havana'?DriverHavanaOuterStreets.districtAt(p.x):
                p.x<-320?'SETOR OESTE':p.x>=235?'ORLA NORTE':'CHICAGO NORTE'):
            DriverDistrictBannerR95.districtAt(g.currentCityKey,p.x,p.z);
        if(name===this.current)return;
        this.current=name;
        if(!name)return;
        const el=this.ensure();if(!el)return;
        el.textContent=name;el.style.opacity='1';this.shownAt=now;
        clearTimeout(this.hideT);this.hideT=setTimeout(()=>{el.style.opacity='0';},3500);
    }
}
if(typeof window!=='undefined')window.DriverDistrictBannerR95=DriverDistrictBannerR95;
if(typeof module!=='undefined'&&module.exports)module.exports=DriverDistrictBannerR95;
