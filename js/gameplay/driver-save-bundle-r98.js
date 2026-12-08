/**
 * R98/CP13 — Pacote de save unificado.
 * Reúne campanha (DriverHomeSave) e economia (DriverEconomy) em um único
 * arquivo JSON versionado com soma de verificação. Importar só grava depois
 * de validar as duas partes pelos sanitizadores existentes; qualquer falha
 * deixa os saves atuais intactos (e um backup do estado anterior é mantido).
 */
class DriverSaveBundleR98 {
    static FORMAT='driver2-save-bundle';
    static VERSION=1;
    static MAX_BYTES=400000;
    static BACKUP_KEY='driver2-bundle-backup-r98';

    static checksum(text){
        let h=2166136261;
        for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}
        return h.toString(16).padStart(8,'0');
    }
    static readPart(storage,key){
        try{const raw=storage?.getItem(key);return raw&&raw.length<200000?JSON.parse(raw):null;}
        catch(_){return null;}
    }
    /** Texto JSON do pacote atual. */
    static exportBundle(storage){
        const payload={
            campaign:DriverSaveBundleR98.readPart(storage,DriverHomeSave.KEY),
            economy:DriverSaveBundleR98.readPart(storage,DriverEconomy.KEY)
        };
        const body=JSON.stringify(payload);
        return JSON.stringify({format:DriverSaveBundleR98.FORMAT,version:DriverSaveBundleR98.VERSION,
            exportedAt:new Date().toISOString(),checksum:DriverSaveBundleR98.checksum(body),payload});
    }
    /** Valida sem gravar. Retorna {ok,error?,campaign,economy}. */
    static validate(text){
        const B=DriverSaveBundleR98;
        if(typeof text!=='string'||text.length>B.MAX_BYTES)return {ok:false,error:'Arquivo inválido ou grande demais.'};
        let o;try{o=JSON.parse(text);}catch(_){return {ok:false,error:'JSON corrompido.'};}
        if(!o||o.format!==B.FORMAT)return {ok:false,error:'Formato desconhecido.'};
        if(o.version!==B.VERSION)return {ok:false,error:'Versão não suportada.'};
        const p=o.payload;
        if(!p||typeof p!=='object'||o.checksum!==B.checksum(JSON.stringify(p)))
            return {ok:false,error:'Soma de verificação não confere.'};
        let economy=null,campaign=null;
        if(p.economy!=null){
            economy=DriverEconomy.sanitize(p.economy,0);
            if(!economy)return {ok:false,error:'Economia inválida.'};
        }
        if(p.campaign!=null){
            try{
                const tmp={v:null,getItem:()=>JSON.stringify(p.campaign),setItem(k,v){this.v=v;}};
                campaign=new DriverHomeSave(tmp).read();
            }catch(_){campaign=null;}
            if(!campaign)return {ok:false,error:'Campanha inválida.'};
        }
        if(!economy&&!campaign)return {ok:false,error:'Pacote vazio.'};
        return {ok:true,economy,campaign};
    }
    /** Valida e grava; guarda backup do estado anterior. */
    static importBundle(storage,text){
        const B=DriverSaveBundleR98;
        const v=B.validate(text);
        if(!v.ok||!storage)return v.ok?{ok:false,error:'Sem armazenamento.'}:v;
        try{
            storage.setItem(B.BACKUP_KEY,B.exportBundle(storage));
            if(v.economy)storage.setItem(DriverEconomy.KEY,JSON.stringify(v.economy));
            if(v.campaign)new DriverHomeSave(storage).write(v.campaign);
        }catch(_){return {ok:false,error:'Falha ao gravar.'};}
        return {ok:true,economy:!!v.economy,campaign:!!v.campaign};
    }
    static restoreBackup(storage){
        const raw=storage?.getItem(DriverSaveBundleR98.BACKUP_KEY);
        return raw?DriverSaveBundleR98.importBundle(storage,raw):{ok:false,error:'Sem backup.'};
    }
}
if(typeof window!=='undefined')window.DriverSaveBundleR98=DriverSaveBundleR98;
