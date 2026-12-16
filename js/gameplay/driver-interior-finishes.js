/** Acabamentos em lotes e texturas geradas na primeira visita. */
class DriverInteriorFinishes {
    static STYLES = {
        casa:          { floor: 'wood',     colors: ['#a77c53','#936a45'], trim: 0x68492f, accent: 0x876741, light: 0xffdfb7 },
        luxo:          { floor: 'marble',   colors: ['#8e786a','#b4a296'], trim: 0x382923, accent: 0xb58a50, light: 0xffdcae },
        garagem:       { floor: 'concrete', colors: ['#686b6c','#717476'], trim: 0x323944, accent: 0x637285, light: 0xf5f5ff },
        restaurante:   { floor: 'checker',  colors: ['#e8ded3','#945454'], trim: 0x692e35, accent: 0xab4249, light: 0xffe1c3 },
        taxi:          { floor: 'tile',     colors: ['#9b9282','#a79e8e'], trim: 0x45484e, accent: 0xd8a53f, light: 0xffedce },
        oficina:       { floor: 'concrete', colors: ['#585d61','#62666a'], trim: 0x272c35, accent: 0xd5a33c, light: 0xe6efff },
        concessionaria:{ floor: 'marble',   colors: ['#dad8d6','#c7cdd2'], trim: 0x343c47, accent: 0x58799e, light: 0xf9f6ee },
        loja:          { floor: 'tile',     colors: ['#d7d3bc','#d0cdb7'], trim: 0x4b553a, accent: 0x7c9b54, light: 0xf9ffe9 },
        hospital:      { floor: 'tile',     colors: ['#dde6e5','#d4dfdf'], trim: 0x486871, accent: 0x6698a4, light: 0xe4f6ff },
        delegacia:     { floor: 'tile',     colors: ['#88909b','#949ba5'], trim: 0x343e51, accent: 0x526b94, light: 0xe4edff },
        transportadora:{ floor: 'concrete', colors: ['#71706a','#7c7972'], trim: 0x47443e, accent: 0xd4a440, light: 0xffecd1 },
        clube:         { floor: 'wood',     colors: ['#594043','#4d393a'], trim: 0x23202a, accent: 0xbe4c30, light: 0xffc29d }
    };

    static style(kind) {
        return this.STYLES[kind] || this.STYLES.garagem;
    }

    static details(kind) {
        const style = this.style(kind), parts = [];
        const box = (x,y,z,w,h,d,color,lit=false) => parts.push([x,y,z,w,h,d,color,lit]);
        // O revestimento acompanha a parede e fica fora dos corredores.
        for (const x of [-11.47,11.47]) {
            box(x,.91,0,.05,1.50,21,style.accent);
            box(x,1.69,0,.09,.10,21,style.trim);
        }
        box(0,.91,10.43,23,1.50,.05,style.accent);
        box(0,1.69,10.40,23,.10,.08,style.trim);
        for (const x of [-1.76,1.76]) box(x,2.32,-10.47,.18,4.64,.24,style.trim);
        box(0,4.60,-10.47,3.7,.16,.24,style.trim);
        const longLights = ['garagem','oficina','hospital','loja','transportadora','delegacia'].includes(kind);
        for (const x of [-6,0,6]) for (const z of [-5,3]) {
            const width = longLights ? 3 : 1.7;
            const height = longLights ? 5.90 : 5.30;
            box(x,6.01,z,.08,.32,.08,style.trim);
            if (!longLights) box(x,5.64,z,.08,.60,.08,style.trim);
            box(x,height,z,width,.20,.58,style.trim);
            box(x,height-.11,z,width-.15,.04,.43,style.light,true);
        }

        if (['casa','luxo','restaurante','taxi','hospital','concessionaria'].includes(kind)) {
            // Vidro fosco e caixilhos. A parede continua opaca e sólida.
            for (const z of [-3.5,3.9]) {
                box(-11.42,3.65,z,.13,2.22,4.52,style.trim);
                box(-11.34,3.65,z,.05,1.94,4.24,0x97afb8);
                box(-11.30,4.16,z,.04,.54,4.20,0xbacdd2);
                box(-11.28,3.65,z,.07,1.94,.09,style.trim);
                box(-11.28,3.65,z,.07,.09,4.24,style.trim);
            }
        }
        switch (kind) {
        case 'casa':
            for (const x of [-7.7,-6,-4.3]) box(x,1.04,7.85,1.54,.15,1.42,0x71849a);
            box(-6,.58,4,3.05,.09,1.64,0xb27e59);
            box(-7.5,1.03,-5.8,2.92,.18,3.9,0x6c889c);
            box(-8,1.14,-7.42,2.35,.18,.61,0xf1e8de);
            break;
        case 'luxo':
            box(0,1.67,8,13.3,.14,1.55,0x9e7651);
            for (const x of [-6,-4,-2,0,2,4,6]) {
                box(x,2.34,9.95,.32,.65,.28,0x355c49);
                box(x,2.72,9.95,.14,.12,.12,0xd1ad70);
            }
            box(5,.97,-2,4.26,.09,2.50,0x6c3c2d);
            box(5,1.025,-2,3.93,.03,2.12,0x247054);
            break;
        case 'restaurante':
            for (const x of [-8.5,8.5]) for (const z of [-2,-6.5]) {
                for (const side of [-1,1]) box(x+side*1.78,.98,z,.22,1.10,2,0x98283b);
                box(x,1.01,z,.60,.025,.38,0xb35c58);
                box(x,.995,z-.58,2.42,.07,.12,0xbcc0c4);
            }
            box(0,1.16,6.9,13.3,.13,1.52,0xd6d9db);
            for (const x of [-4,0,4]) {
                box(x,1.50,8.02,1.45,.61,.72,0x626b72);
                box(x,1.57,7.64,1.12,.13,.05,0xc8c4aa);
            }
            break;
        case 'loja':
            // Fileiras de embalagens sobre as prateleiras existentes.
            for (const x of [-4,1.5,7]) for (let row=0;row<4;row++) {
                for (let slot=0;slot<10;slot++) {
                    const color = [0xd26954,0xecc773,0x529084,0x7596bd][(slot+row)%4];
                    box(x,.58+row*.55,2.23+slot*.60,.58,.26,.36,color);
                }
            }
            for (const z of [-1.3,.9,3.1,5.3]) box(9.99,1.43,z,.08,1.92,.08,0x526970);
            break;
        case 'hospital':
            for (const x of [-8,-2.5,3]) {
                box(x,1.00,8.84,2.30,.19,2.69,0xdce9e8);
                box(x,.85,9.45,2.39,.09,.85,0x75a4ab);
                for (const side of [-1,1]) box(x+side*1.16,1.18,8.55,.07,.08,1.9,0xaabec3);
            }
            box(0,1.22,-1,6.59,.10,1.81,0xf0f2e8);
            break;
        case 'delegacia':
            for (const x of [-9.4,-5.4,-1.4]) {
                box(x-1.2,.82,9.2,1.38,.13,2.05,0x738393);
                box(x-1.2,1.60,9.2,1.38,.13,2.05,0x738393);
                box(x,2.45,6.09,.43,.22,.12,0x808894);
            }
            box(0,1.25,2,9.2,.10,1.82,0x8d9ba5);
            break;
        case 'garagem':
        case 'oficina':
            for (const z of [-2.5,-1.9,-1.3,-.7,-.1]) box(-10.93,1.85,z,.065,.40,.12,0xb2b9bf);
            for (const x of [-4,4]) for (const z of [-4.8,5.7]) {
                box(x-2.4,.014,z,1.5,.024,.10,style.accent);
                box(x+2.4,.014,z,1.5,.024,.10,style.accent);
            }
            break;
        case 'concessionaria':
            for (const [x,z] of [[-6,3],[0,5],[6,3]]) {
                box(x,.34,z-1.70,5.21,.035,.03,0xa9d3fb,true);
                box(x,.45,z-1.08,4.22,.13,.08,0x1f2937);
            }
            break;
        case 'taxi':
            for (const x of [-8,8]) {
                box(x,.85,-3,.84,.12,6,0x765c4d);
                box(x+Math.sign(x)*.36,1.13,-3,.13,.54,6,0x765c4d);
            }
            box(0,1.14,5,5.34,.10,1.88,0xa77e4f);
            break;
        case 'transportadora':
            for (const [x,z,h] of [[-8,5,2],[-8,8,3],[-5,8,1.6],[9,-4,3],[9,-1,1.6]]) {
                for (const side of [-1,1]) box(x+side*.91,h/2,z-1.31,.14,h,.04,0xb88d57);
                box(x,h*.65,z-1.34,.46,.24,.06,0xe8d9ba);
            }
            break;
        case 'clube':
            for (let i=0;i<12;i++) box(-8+i*.32,2.3+i*.11,10.19,.15,.15,.06,0xfbbd63,true);
            for (const x of [-5.5,-1.8]) box(x,1.44,.26,1.16,.07,.55,0xb6a4a1);
            break;
        }
        return parts;
    }

    // LRU de quatro imagens de até 512² (até 4 MiB de pixels RGBA).
    // Ao sair, disposeSubtree libera a cópia WebGL. Na próxima visita
    // reenviamos a textura para a GPU sem redesenhar o Canvas2D.
    static recent = new Map();
    static cached(key, create) {
        const cache=this.recent;
        let texture=cache.get(key);
        if(texture){
            cache.delete(key);
            texture.needsUpdate=true;
        }else{
            texture=create();
            if(!texture)return null;
            if(cache.size>=4)cache.delete(cache.keys().next().value);
        }
        cache.set(key,texture);
        return texture;
    }

    static texture(canvas) {
        const map = new THREE.CanvasTexture(canvas);
        map.encoding = THREE.sRGBEncoding;
        map.anisotropy = 2;
        return map;
    }

    static floorMap(layout, style) {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 512;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const {width:w,height:h} = canvas;
        const wood = style.floor === 'wood', concrete = style.floor === 'concrete';
        const rows = wood ? 24 : concrete ? 6 : 12;
        const tileWidth = w/(wood ? 7 : concrete ? 6 : 12), tileHeight = h/rows;
        for (let row=0;row<rows;row++) {
            const stagger = wood ? (row%3)*tileWidth/3 : 0;
            for (let col=-1;col*tileWidth+stagger<w;col++) {
                const x=col*tileWidth+stagger, y=row*tileHeight;
                const alternate = style.floor === 'checker' ? (row+col)&1 : ((row*17+col*31)>>>2)&1;
                ctx.fillStyle=style.colors[alternate];
                ctx.fillRect(x,y,tileWidth+1,tileHeight+1);
                ctx.strokeStyle=wood ? '#422a2460' : '#43434b45';
                ctx.strokeRect(x,y,tileWidth,tileHeight);
                if (wood || style.floor === 'marble') {
                    ctx.strokeStyle=wood ? '#f7e5cb2b' : '#68656d28';
                    ctx.beginPath();
                    ctx.moveTo(x,y+tileHeight*.31);
                    ctx.bezierCurveTo(x+tileWidth*.40,y+tileHeight*.84,
                        x+tileWidth*.73,y+tileHeight*.14,x+tileWidth,y+tileHeight*.60);
                    ctx.stroke();
                }
            }
        }
        // Sombras de contato fixas, sem mapas de sombra ou luzes extras.
        ctx.shadowColor='#131a29d0';
        ctx.shadowBlur=15;
        ctx.fillStyle='#23283137';
        for (const [x,z,width,depth] of layout.solids) {
            ctx.fillRect((x-width/2+12)*w/24,(z-depth/2+11)*h/22,width*w/24,depth*h/22);
        }
        ctx.shadowBlur=0;
        const edges=ctx.createRadialGradient(w/2,h/2,110,w/2,h/2,340);
        edges.addColorStop(0,'#00000000');
        edges.addColorStop(1,'#161c3766');
        ctx.fillStyle=edges;
        ctx.fillRect(0,0,w,h);
        return this.texture(canvas);
    }

    static addFloor(group, layout, style, sx, sz, kind) {
        // As sombras dos móveis dependem do layout, não do endereço.
        const map=this.cached('floor:'+kind,()=>this.floorMap(layout,style));
        if(!map)return;
        const mesh=new THREE.Mesh(new THREE.PlaneGeometry(24,22),
            new THREE.MeshLambertMaterial({color:0xc7c7c7,map}));
        mesh.name='interior-floor-finish';
        mesh.rotation.x=-Math.PI/2;
        mesh.position.set(sx,.003,sz);
        group.add(mesh);
    }

    static addWheels(group, kind, sx, sz) {
        const cars = {
            garagem:[[-4,3,.73],[5,3,.73]],
            oficina:[[-3,-1,.82],[6,-1,.82]],
            concessionaria:[[-6,3,.70],[0,5,.70],[6,3,.70]]
        }[kind];
        if (!cars) return;
        const geometry=new THREE.CylinderGeometry(.32,.32,.24,10);
        geometry.rotateX(Math.PI/2);
        geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(sx,1,sz),15);
        const wheels=new THREE.InstancedMesh(geometry,
            new THREE.MeshLambertMaterial({color:0x2a2d33}),cars.length*4);
        const matrix=new THREE.Matrix4();
        let index=0;
        for (const [x,z,y] of cars) {
            for (const dx of [-1.4,1.4]) for (const dz of [-1.05,1.05]) {
                wheels.setMatrixAt(index++,matrix.makeTranslation(sx+x+dx,y,sz+z+dz));
            }
        }
        wheels.name='interior-display-wheels';
        group.add(wheels);
    }

    static signMap(label,style,rearArea) {
        const canvas=document.createElement('canvas');
        canvas.width=512;
        canvas.height=rearArea?512:256;
        const ctx=canvas.getContext('2d');
        if (!ctx) return;
        const border='#'+style.accent.toString(16).padStart(6,'0');
        const sign=(top,background,frame,title)=>{
            ctx.fillStyle=frame;
            ctx.fillRect(0,top,512,128);
            ctx.fillStyle=background;
            ctx.fillRect(8,top+8,496,112);
            ctx.fillStyle='#f7f4e8';
            ctx.font='bold 49px sans-serif';
            ctx.textAlign='center';
            ctx.textBaseline='middle';
            ctx.fillText(title,256,top+64,454);
        };
        sign(0,'#123c32','#4d8164','↑  SAÍDA');
        sign(128,'#23303c',border,label.toLocaleUpperCase('pt-BR'));
        if (rearArea) sign(256,'#23303c',border,rearArea.toLocaleUpperCase('pt-BR'));

        return this.texture(canvas);
    }

    static addSigns(group, label, kind, style, sx, sz) {
        const rearArea = {
            luxo:'Bar', restaurante:'Cozinha', taxi:'Despacho', hospital:'Enfermaria',
            delegacia:'Celas', clube:'Telão', loja:'Prateleiras'
        }[kind];
        const map=this.cached('sign:'+kind+':'+label,()=>this.signMap(label,style,rearArea));
        if(!map)return;
        const scale=512/map.image.height;
        const positions=[],uv=[],indices=[];
        function quad(vertices,top,bottom) {
            const first=positions.length/3;
            for (const [x,y,z] of vertices) positions.push(sx+x,y,sz+z);
            const v0=1-(1-bottom)*scale,v1=1-(1-top)*scale;
            uv.push(0,v0,1,v0,1,v1,0,v1);
            indices.push(first,first+1,first+2,first,first+2,first+3);
        }
        quad([[-1.02,4.68,-10.39],[1.02,4.68,-10.39],[1.02,5.19,-10.39],[-1.02,5.19,-10.39]],.998,.752);
        quad([[11.40,2.28,-8.5],[11.40,2.28,-5.2],[11.40,3.105,-5.2],[11.40,3.105,-8.5]],.748,.502);
        if (rearArea) quad([[2.45,4.65,9.94],[-2.45,4.65,9.94],[-2.45,5.875,9.94],[2.45,5.875,9.94]],.498,.252);
        const geometry=new THREE.BufferGeometry();
        geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
        geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
        geometry.setIndex(indices);
        const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map}));
        mesh.name='interior-wayfinding';
        group.add(mesh);
    }
}
