/**
 * CP04 — Economia centralizada (dinheiro exclusivamente virtual).
 *
 * Módulo independente do motor. Guarda saldo, histórico, recompensas já
 * pagas, propriedades, veículos comprados, melhorias e combustível em uma
 * chave própria do localStorage. Saves antigos de DriverHomeSave continuam
 * válidos: a economia nunca altera o formato do save da casa.
 *
 * Regras de integridade:
 *  - Valores sempre inteiros, finitos e positivos (centavos não existem).
 *  - Débito só acontece com saldo suficiente.
 *  - Toda recompensa tem um identificador; o mesmo id nunca paga duas vezes
 *    (reinícios, carregamentos ou eventos repetidos).
 *  - Save corrompido: tenta a cópia de segurança; se ambas falharem,
 *    começa de novo sem travar o jogo.
 */
class DriverEconomy {
    static KEY='driver2-economy-v1';
    static BACKUP_KEY='driver2-economy-v1-backup';
    static VERSION=1;
    static START_BALANCE=500;
    static MAX_BALANCE=99999999;
    static MAX_TX=150;
    static MAX_CLAIMS=4000;
    static MAX_AMOUNT=10000000;
    static FUEL_MAX=100;

    constructor(storage,options={}){
        this.storage=storage||null;
        this.listeners=new Set();
        this.startBalance=DriverEconomy.amount(options.startBalance)??
            DriverEconomy.START_BALANCE;
        this.state=this.load();
    }

    static amount(value){
        const n=Number(value);
        if(!Number.isFinite(n)||n<=0||n>DriverEconomy.MAX_AMOUNT)return null;
        const r=Math.round(n);
        return r>0?r:null;
    }
    static fresh(startBalance=DriverEconomy.START_BALANCE){
        return {version:DriverEconomy.VERSION,balance:startBalance,
            transactions:[],claims:[],properties:{},vehicles:[],
            upgrades:{},fuel:DriverEconomy.FUEL_MAX,
            settings:{fuelEnabled:true},
            stats:{earned:0,spent:0,jobs:0,purchases:0},
            incomeClock:0};
    }
    static str(v,n=60){return String(v??'').slice(0,n);}

    /** Valida e normaliza qualquer objeto vindo do armazenamento. */
    static sanitize(raw,startBalance){
        if(!raw||typeof raw!=='object'||raw.version!==DriverEconomy.VERSION)
            return null;
        const s=DriverEconomy.fresh(startBalance);
        const bal=Number(raw.balance);
        if(!Number.isFinite(bal)||bal<0)return null;
        s.balance=Math.min(DriverEconomy.MAX_BALANCE,Math.round(bal));
        if(Array.isArray(raw.transactions))
            s.transactions=raw.transactions.slice(-DriverEconomy.MAX_TX)
                .filter(t=>t&&Number.isFinite(Number(t.amount)))
                .map(t=>({amount:Math.round(Number(t.amount)),
                    reason:DriverEconomy.str(t.reason,80),
                    kind:DriverEconomy.str(t.kind,20),
                    at:DriverEconomy.str(t.at,30),
                    balance:Math.round(Number(t.balance)||0)}));
        if(Array.isArray(raw.claims))
            s.claims=raw.claims.filter(c=>typeof c==='string')
                .map(c=>c.slice(0,100)).slice(-DriverEconomy.MAX_CLAIMS);
        if(raw.properties&&typeof raw.properties==='object')
            for(const [id,p] of Object.entries(raw.properties)){
                if(!/^[a-z0-9_-]{1,60}$/.test(id)||!p||typeof p!=='object')continue;
                s.properties[id]={purchasedAt:DriverEconomy.str(p.purchasedAt,30),
                    price:Math.max(0,Math.round(Number(p.price)||0)),
                    pendingIncome:Math.max(0,Math.round(Number(p.pendingIncome)||0))};
            }
        if(Array.isArray(raw.vehicles))
            s.vehicles=raw.vehicles.slice(0,40).filter(v=>v&&typeof v==='object')
                .map(v=>({id:DriverEconomy.str(v.id,40),
                    model:DriverEconomy.str(v.model,40),
                    color:Number.isInteger(Number(v.color))&&Number(v.color)>=0&&
                        Number(v.color)<=0xffffff?Number(v.color):0x777777,
                    price:Math.max(0,Math.round(Number(v.price)||0))}))
                .filter(v=>v.id&&v.model);
        if(raw.upgrades&&typeof raw.upgrades==='object')
            for(const k of ['engine','brakes','suspension','armor'])
                s.upgrades[k]=Math.max(0,Math.min(3,Math.round(Number(raw.upgrades[k])||0)));
        const fuel=Number(raw.fuel);
        s.fuel=Number.isFinite(fuel)?Math.max(0,Math.min(DriverEconomy.FUEL_MAX,fuel)):
            DriverEconomy.FUEL_MAX;
        s.settings.fuelEnabled=raw.settings?.fuelEnabled!==false;
        // Contadores conhecidos + por atividade (done_<tipo>), todos inteiros.
        for(const k of Object.keys(raw.stats||{}))
            if(/^(earned|spent|jobs|purchases|jobsDone|collected|done_[a-z]{1,20})$/.test(k))
                s.stats[k]=Math.max(0,Math.min(1e9,Math.round(Number(raw.stats[k])||0)));
        s.incomeClock=Math.max(0,Number(raw.incomeClock)||0);
        return s;
    }

    load(){
        for(const key of [DriverEconomy.KEY,DriverEconomy.BACKUP_KEY]){
            try{
                const raw=this.storage?.getItem(key);
                if(!raw||raw.length>200000)continue;
                const s=DriverEconomy.sanitize(JSON.parse(raw),this.startBalance);
                if(s){this.recovered=key===DriverEconomy.BACKUP_KEY;return s;}
                this.corrupted=true;
            }catch(_){this.corrupted=true;}
        }
        return DriverEconomy.fresh(this.startBalance);
    }
    persist(){
        if(!this.storage)return false;
        try{
            const json=JSON.stringify(this.state);
            // Cópia de segurança do último estado bom antes de sobrescrever.
            const prev=this.storage.getItem(DriverEconomy.KEY);
            if(prev)this.storage.setItem(DriverEconomy.BACKUP_KEY,prev);
            this.storage.setItem(DriverEconomy.KEY,json);
            return true;
        }catch(_){return false;}
    }
    onChange(fn){this.listeners.add(fn);return ()=>this.listeners.delete(fn);}
    emit(event){for(const fn of this.listeners){try{fn(event,this)}catch(_){}}}

    get balance(){return this.state.balance;}
    canAfford(value){
        const a=DriverEconomy.amount(value);
        return a!=null&&this.state.balance>=a;
    }
    record(amount,reason,kind){
        const tx={amount,reason:DriverEconomy.str(reason,80),kind,
            at:new Date().toISOString(),balance:this.state.balance};
        this.state.transactions.push(tx);
        if(this.state.transactions.length>DriverEconomy.MAX_TX)
            this.state.transactions.splice(0,
                this.state.transactions.length-DriverEconomy.MAX_TX);
        return tx;
    }
    credit(value,reason='Crédito',kind='income'){
        const a=DriverEconomy.amount(value);
        if(a==null)return {ok:false,error:'valor inválido'};
        this.state.balance=Math.min(DriverEconomy.MAX_BALANCE,this.state.balance+a);
        this.state.stats.earned+=a;
        const tx=this.record(a,reason,kind);
        this.persist();this.emit({type:'credit',tx});
        return {ok:true,tx};
    }
    debit(value,reason='Pagamento',kind='expense'){
        const a=DriverEconomy.amount(value);
        if(a==null)return {ok:false,error:'valor inválido'};
        if(this.state.balance<a)return {ok:false,error:'saldo insuficiente',
            missing:a-this.state.balance};
        this.state.balance-=a;
        this.state.stats.spent+=a;
        const tx=this.record(-a,reason,kind);
        this.persist();this.emit({type:'debit',tx});
        return {ok:true,tx};
    }
    hasClaimed(id){return this.state.claims.includes(String(id));}
    /** Paga uma recompensa no máximo uma vez por id. */
    claimReward(id,value,reason){
        const key=String(id||'').slice(0,100);
        if(!key)return {ok:false,error:'id ausente'};
        if(this.hasClaimed(key))return {ok:false,error:'já recebida'};
        const a=DriverEconomy.amount(value);
        if(a==null)return {ok:false,error:'valor inválido'};
        this.state.claims.push(key);
        if(this.state.claims.length>DriverEconomy.MAX_CLAIMS)
            this.state.claims.splice(0,this.state.claims.length-DriverEconomy.MAX_CLAIMS);
        return this.credit(a,reason||'Recompensa','reward');
    }

    // -------------------- propriedades --------------------
    owns(id){return !!this.state.properties[id];}
    buyProperty(def){
        if(!def?.id||this.owns(def.id))return {ok:false,error:'já adquirida'};
        const r=this.debit(def.price,'Compra: '+def.name,'property');
        if(!r.ok)return r;
        this.state.properties[def.id]={purchasedAt:new Date().toISOString(),
            price:DriverEconomy.amount(def.price),pendingIncome:0};
        this.state.stats.purchases++;
        this.persist();this.emit({type:'property',id:def.id});
        return r;
    }
    sellProperty(def){
        if(!def?.id||!this.owns(def.id))return {ok:false,error:'não é sua'};
        const value=Math.round((this.state.properties[def.id].price||def.price)*.6);
        delete this.state.properties[def.id];
        const r=this.credit(value,'Venda: '+def.name,'sale');
        this.emit({type:'property',id:def.id});
        return r;
    }
    /**
     * Renda periódica: a cada "dia" de jogo (period segundos reais de
     * jogo ativo) cada propriedade comercial acumula renda, retirada no
     * próprio local. Limite de 5 dias acumulados por propriedade.
     */
    tickIncome(dt,catalog,period=300){
        if(!Number.isFinite(dt)||dt<=0||dt>5)return 0;
        this.state.incomeClock+=dt;
        if(this.state.incomeClock<period)return 0;
        this.state.incomeClock-=period;
        let total=0;
        for(const [id,p] of Object.entries(this.state.properties)){
            const def=catalog?.[id];
            const inc=DriverEconomy.amount(def?.income);
            if(!inc)continue;
            p.pendingIncome=Math.min(inc*5,(p.pendingIncome||0)+inc);
            total+=inc;
        }
        this.persist();
        return total;
    }
    collectIncome(def){
        const p=this.state.properties[def?.id];
        if(!p||!p.pendingIncome)return {ok:false,error:'sem renda acumulada'};
        const value=p.pendingIncome;p.pendingIncome=0;
        return this.credit(value,'Renda: '+def.name,'income');
    }

    // -------------------- veículos --------------------
    addVehicle(item){
        if(this.state.vehicles.length>=40)return false;
        this.state.vehicles.push({id:'v'+Date.now().toString(36)+
            Math.floor(Math.random()*1e4).toString(36),...item});
        this.persist();return true;
    }

    // -------------------- combustível --------------------
    setFuelEnabled(on){this.state.settings.fuelEnabled=!!on;this.persist();
        this.emit({type:'settings'});}
    /** Consumo proporcional à distância; nunca negativo. */
    burnFuel(meters,rate=.0016){
        if(!this.state.settings.fuelEnabled)return this.state.fuel;
        if(!Number.isFinite(meters)||meters<=0)return this.state.fuel;
        this.state.fuel=Math.max(0,this.state.fuel-Math.min(meters,50)*rate);
        return this.state.fuel;
    }
    refuelCost(pricePerUnit=3){
        return Math.ceil((DriverEconomy.FUEL_MAX-this.state.fuel)*pricePerUnit);
    }
    refuel(pricePerUnit=3){
        const cost=this.refuelCost(pricePerUnit);
        if(cost<=0)return {ok:false,error:'tanque cheio'};
        const r=this.debit(cost,'Combustível','service');
        if(r.ok){this.state.fuel=DriverEconomy.FUEL_MAX;this.persist();}
        return r;
    }

    netWorth(catalog){
        let worth=this.state.balance;
        for(const id of Object.keys(this.state.properties))
            worth+=this.state.properties[id].price||catalog?.[id]?.price||0;
        for(const v of this.state.vehicles)worth+=Math.round((v.price||0)*.7);
        return worth;
    }
    static format(v){
        const n=Math.round(Number(v)||0);
        return (n<0?'-$':'$')+Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,'.');
    }
}
if(typeof window!=='undefined')window.DriverEconomy=DriverEconomy;
