/**
 * Fluxo contínuo de campanha Driver 2: entrada por marcador, progressão
 * em ordem e conclusão sem bloquear a cidade. Sem WebGL/DOM acoplado.
 */
class DriverCampaignFlow {
    static CHICAGO=[
        'story_tipoff','story_witness','story_train','story_drop',
        'story_safehouse','story_intruder','story_caine','story_leaving'
    ];
    static VEGAS=[
        'story_vegas_ambulance','story_vegas_c4','story_vegas_heist'
    ];
    static RIO=[
        'story_rio_barge','story_rio_jericho','story_rio_helicopter'
    ];
    /** R95: títulos para o diário de missões. */
    static TITLES={
        story_tipoff:'A denúncia',story_witness:'A testemunha',story_train:'Perseguição ao trem',
        story_drop:'A entrega',story_safehouse:'Fuga do esconderijo',story_intruder:'O intruso',
        story_caine:'O complexo de Caine',story_leaving:'Deixando Chicago',story_havana_lead:'A pista em Havana',
        story_vegas_ambulance:'Ambulância em Las Vegas',story_vegas_c4:'Sabotagem C4',story_vegas_heist:'O assalto',
        story_rio_barge:'A balsa no Rio',story_rio_jericho:'Jericho',story_rio_helicopter:'O helicóptero'
    };
    static CHAPTERS=['chicago','havana','vegas','rio'];
    static list(chapter){
        return chapter==='vegas'?this.VEGAS:chapter==='rio'?this.RIO:
            chapter==='havana'?['story_havana_lead']:this.CHICAGO;
    }
    /**
     * Diário: por capítulo, cada missão com estado ('done' | 'next' | 'locked').
     * Pura (sem DOM) para teste.
     */
    static journal(completed,rewardFn){
        return this.CHAPTERS.map(ch=>{
            const nextType=this.next(ch,completed);
            return {chapter:ch,title:this.chapterTitle(ch),missions:this.list(ch).map(type=>({
                type,title:this.TITLES[type]||type,
                state:completed?.has(type)?'done':type===nextType?'next':'locked',
                reward:rewardFn?rewardFn(type):0
            }))};
        });
    }
    static next(chapter,completed){
        if(chapter==='vegas'||chapter==='rio'){
            for(const type of (chapter==='vegas'?this.VEGAS:this.RIO))
                if(!completed?.has(type))return type;
            return null;
        }
        if(chapter==='havana')return completed?.has('story_havana_lead')?
            null:'story_havana_lead';
        for(const type of this.CHICAGO)
            if(!completed?.has(type))return type;
        return null;
    }
    static nextChapter(chapter,completed){
        if(this.next(chapter,completed))return null;
        return ({chicago:'havana',havana:'vegas',
            vegas:'rio'})[chapter]||null;
    }
    static chapterTitle(chapter){
        return ({chicago:'CHICAGO',havana:'HAVANA',
            vegas:'LAS VEGAS',rio:'RIO DE JANEIRO'})[chapter]||chapter;
    }
    static isFailure(title){
        // Algumas derrotas de Chicago eram tratadas como vitória:
        // "O SUSPEITO VIU VOCÊ!" e "TREM PERDIDO" não coincidiam.
        return /FALH|ESGOTAD|DESTRUÍD[OA]|ESCAPOU|ATINGID[OA]|PONTE FECHOU|FIM DO SURVIVAL|TEMPO ESGOTADO|VIU VOCÊ|TREM PERDIDO|ALVO PERDIDO|VOCÊ FOI DESCOBERTO/i.test(String(title));
    }
    static summarize(title,description,failed,next){
        return {
            kind:failed?'failure':'success',
            message:(failed?'MISSÃO FALHOU • ':'MISSÃO CONCLUÍDA • ')+
                String(title||'').replace(/\s*CONCLUÍDA!?/gi,'').trim(),
            description:String(description||''),
            next:failed?'Retorne ao marcador para tentar novamente':
                next?'Próxima missão disponível no marcador verde (J)':
                'Explore a cidade ou escolha outro modo pelo MENU'
        };
    }
}
