"use client";

export type EscapeResult = { status: "won" | "lost"; seconds: number; score: number; spotted: boolean; tokens: number };
type EscapeCallbacks = { onUpdate: (state: EscapeState) => void; onEnd: (result: EscapeResult) => void };
export type EscapeState = { remaining: number; stamina: number; detection: number; distance: number; card: boolean; tokens: number; message: string; clock: string; hidden: boolean };
type T3 = any;
const THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/0.158.0/three.min.js";
let loading: Promise<T3> | null = null;
function three(): Promise<T3> {
  const global = window as unknown as { THREE?: T3 };
  if (global.THREE) return Promise.resolve(global.THREE);
  if (!loading) loading = new Promise((resolve, reject) => {
    const script = document.createElement("script"); script.src = THREE_URL; script.async = true;
    script.onload = () => global.THREE ? resolve(global.THREE) : reject(new Error("3D renderer did not initialize."));
    script.onerror = () => reject(new Error("Could not load 3D renderer. Check your connection.")); document.head.appendChild(script);
  }).catch((error) => { loading = null; throw error; });
  return loading;
}

type Actor = { group: any; x: number; z: number; speed: number; targetX: number; targetZ: number; phase: number };
export class EscapeOffice {
  private T: T3; private canvas: HTMLCanvasElement; private renderer: any; private scene: any; private camera: any; private raf = 0; private disposed = false; private paused = false; private ended = false; private last = 0; private elapsed = 0; private tick = 0;
  private keys = new Set<string>(); private controls = { left: false, right: false, forward: false, back: false, sprint: false }; private player = { x: 0, z: 7, stamina: 100, detection: 0, card: false, hidden: false, tokens: 0, facing: 0 };
  private boss!: Actor; private coworkers: Actor[] = []; private obstacles: Array<{x:number;z:number;w:number;d:number}> = []; private cardMesh: any; private exitMesh: any; private tokenMeshes: any[] = []; private callbacks: EscapeCallbacks; private message = "Find the access card, then reach the emergency exit before 6:30."; private keyHandler: (e: KeyboardEvent) => void;
  private constructor(T: T3, canvas: HTMLCanvasElement, callbacks: EscapeCallbacks) {
    this.T=T;this.canvas=canvas;this.callbacks=callbacks;this.scene=new T.Scene();this.scene.background=new T.Color("#262a28");this.scene.fog=new T.Fog("#262a28",22,48);
    this.camera=new T.PerspectiveCamera(54,1,.1,100);this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"low-power"});this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));this.renderer.shadowMap.enabled=true;
    this.build();this.spawnActors();this.resize();window.addEventListener("resize",this.resize);this.last=performance.now();this.keyHandler=(e)=>{const key=e.key.toLowerCase();if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(key))e.preventDefault();if(e.type==="keydown")this.keys.add(key);else this.keys.delete(key);if(e.type==="keydown"&&!e.repeat&&key==="e")this.interact();};window.addEventListener("keydown",this.keyHandler);window.addEventListener("keyup",this.keyHandler);this.animate();
  }
  static async create(canvas:HTMLCanvasElement,callbacks:EscapeCallbacks){const T=await three();if(!canvas.getContext("webgl2")&&!canvas.getContext("webgl"))throw new Error("This device does not support WebGL.");return new EscapeOffice(T,canvas,callbacks);}
  private material(color:string,roughness=.8){return new this.T.MeshStandardMaterial({color,roughness});}
  private cube(parent:any,x:number,y:number,z:number,w:number,h:number,d:number,color:string){const mesh=new this.T.Mesh(new this.T.BoxGeometry(w,h,d),this.material(color));mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;}
  private build(){const T=this.T;this.scene.add(new T.HemisphereLight("#fff0d4","#3a3b35",2));const light=new T.DirectionalLight("#ffe7bd",2);light.position.set(-5,12,8);light.castShadow=true;light.shadow.mapSize.set(1024,1024);this.scene.add(light);for(const x of [-7,0,7]){const lamp=new T.PointLight("#fff1c8",.65,14);lamp.position.set(x,5,0);this.scene.add(lamp);}
    const floor=new T.Mesh(new T.PlaneGeometry(24,30),this.material("#665f4e"));floor.rotation.x=-Math.PI/2;floor.position.set(0,-.08,0);this.scene.add(floor);
    for(let x=-11;x<=11;x+=2)for(let z=-14;z<=14;z+=2)this.cube(this.scene,x,-.045,z,1.96,.025,1.96,(x+z)%4?"#777060":"#6b6656");
    // Perimeter walls leave a reception exit opening at the south end.
    this.cube(this.scene,0,2,-15,24,4,.4,"#72766c");this.cube(this.scene,-12,2,0,.4,4,30,"#72766c");this.cube(this.scene,12,2,0,.4,4,30,"#72766c");this.cube(this.scene,-8,2,15,.4,4,.4,"#72766c");this.cube(this.scene,8,2,15,.4,4,.4,"#72766c");
    // Windows, desks, cubicles, meeting rooms, pantry, reception and elevator block.
    for(const x of [-8,-4,0,4,8]){this.cube(this.scene,x,2.7,-14.75,3.5,1.8,.08,"#4d9199");this.cube(this.scene,x,3.7,-14.68,3.6,.08,.12,"#d1c8ae");}
    const desk=(x:number,z:number,w=2.2)=>{this.cube(this.scene,x,.82,z,w,.16,1.1,"#9d7751");for(const dx of [-w*.42,w*.42])for(const dz of [-.4,.4])this.cube(this.scene,x+dx,.38,z+dz,.1,.76,.1,"#4d4d45");this.obstacles.push({x,z,w:w*.52,d:.38});};
    for(const [x,z] of [[-8,-8],[-4,-8],[0,-8],[4,-8],[8,-8],[-8,-2],[-4,-2],[0,-2],[4,-2],[8,-2],[-8,4],[-4,4],[4,4],[8,4]] as number[][])desk(x,z);
    for(const [x,z] of [[-6,-10],[-2,-10],[2,-10],[6,-10],[-6,-4],[-2,-4],[2,-4],[6,-4],[-6,2],[-2,2],[2,2],[6,2]] as number[][]){this.cube(this.scene,x,1.15,z,2.1,1.5,.12,"#788784");this.cube(this.scene,x,1.15,z+.95,.12,1.5,1.9,"#788784");}
    // Meeting-room glass and pantry/reception props.
    for(const x of [-10,-6,6,10])this.cube(this.scene,x,1.4,8,.12,2.8,5,"#6f9996");this.cube(this.scene,0,.65,9,3,.12,1.4,"#9c7951");this.cube(this.scene,9,.65,11,3,.12,1.1,"#8d7758");this.cube(this.scene,-9,1,11,1.6,2,.8,"#6e7775");
    // Exit sign and access door.
    this.exitMesh=this.cube(this.scene,0,1.7,14.55,2.6,3,.22,"#3c8c59");this.cube(this.scene,0,3.55,14.4,2.5,.25,.12,"#d0fa54");
    this.cardMesh=this.cube(this.scene,9,.35,5,.25,.07,.38,"#d0fa54");
    for(const [x,z] of [[-10,6],[9,-5],[0,11]] as number[][]){const token=this.cube(this.scene,x,.45,z,.3,.3,.3,"#ffcf45");this.tokenMeshes.push(token);}
    // fluorescent fixtures animate softly as the shift gets late.
    for(const x of [-8,-3,3,8]){const fixture=this.cube(this.scene,x,5.25,0,2.8,.07,.4,"#f6efd7");fixture.material.emissive=new T.Color("#5a574b");}
  }
  private actor(color:string, boss=false){const group=new this.T.Group();this.scene.add(group);const torso=this.cube(group,0,1.05,0,.55,.72,.34,color);this.cube(group,0,1.65,0,.4,.4,.4,boss?"#d6a17a":"#deb285");this.cube(group,0,1.9,0,.43,.13,.43,boss?"#33231c":"#3b2b21");this.cube(group,-.17,.48,0,.16,.55,.2,"#282a29");this.cube(group,.17,.48,0,.16,.55,.2,"#282a29");if(boss)this.cube(group,0,1.17,.19,.19,.09,.04,"#d0fa54");return group;}
  private spawnActors(){const bossGroup=this.actor("#a93d32",true);this.boss={group:bossGroup,x:8,z:-12,speed:2.05,targetX:0,targetZ:0,phase:0};this.coworkers=[[-8,-5],[8,5]].map(([x,z],i)=>({group:this.actor(i?"#a99461":"#588b91"),x,z,speed:1.15,targetX:x,targetZ:z,phase:i*2}));}
  setControl(name:"left"|"right"|"forward"|"back"|"sprint",down:boolean){this.controls[name]=down;}
  setPaused(value:boolean){this.paused=value;}
  restart(){this.player={x:0,z:7,stamina:100,detection:0,card:false,hidden:false,tokens:0,facing:0};this.elapsed=0;this.ended=false;this.paused=false;this.boss.x=8;this.boss.z=-12;this.coworkers.forEach((c,i)=>{c.x=i?-8:8;c.z=i?5:-5;});this.cardMesh.visible=true;this.tokenMeshes.forEach(t=>t.visible=true);this.message="Find the access card, then reach the emergency exit before 6:30.";}
  interact(){if(this.ended||this.paused)return;const p=this.player;if(Math.hypot(p.x-9,p.z-5)<1.5&&!p.card){p.card=true;this.cardMesh.visible=false;this.message="ACCESS CARD ACQUIRED! Emergency exit is now unlocked.";return;}const nearCoworker=this.coworkers.some(c=>Math.hypot(c.x-p.x,c.z-p.z)<1.5);if(nearCoworker){p.hidden=!p.hidden;this.message=p.hidden?"HIDING BEHIND THE CUBICLE. Boss detection is falling.":"You leave cover. Sneaky sneakers engaged.";return;}if(Math.hypot(p.x,p.z-14)<2){if(!p.card){this.message="EXIT LOCKED! Find the glowing access card in the pantry.";return;}this.finish("won");return;}this.message="Nothing to interact with here. Find the glowing access card.";}
  private finish(status:"won"|"lost"){if(this.ended)return;this.ended=true;this.message=status==="won"?"YOU ESCAPED! NO MORE MEETINGS. NO MORE EMAILS. FREEDOM!":"YOU HAVE BEEN ASSIGNED ANOTHER TASK!";this.callbacks.onEnd({status,seconds:Math.ceil(this.elapsed),score:Math.round((180-this.elapsed)*10+this.player.tokens*100),spotted:this.player.detection>15,tokens:this.player.tokens});}
  private collides(x:number,z:number){if(Math.abs(x)>10.8||z>13.3||z< -13.8)return true;return this.obstacles.some(o=>Math.abs(x-o.x)<o.w+.34&&Math.abs(z-o.z)<o.d+.34);}
  private resize=()=>{if(this.disposed)return;const w=this.canvas.clientWidth||800,h=this.canvas.clientHeight||450;this.renderer.setSize(w,h,false);this.camera.aspect=w/h;this.camera.updateProjectionMatrix();};
  private animate=()=>{if(this.disposed)return;this.raf=requestAnimationFrame(this.animate);const now=performance.now(),dt=Math.min((now-this.last)/1000,.04);this.last=now;if(!this.paused&&!this.ended)this.update(dt);this.render();};
  private update(dt:number){this.elapsed+=dt;this.tick+=dt;const p=this.player;const forward=this.keys.has("w")||this.keys.has("arrowup")||this.controls.forward;const back=this.keys.has("s")||this.keys.has("arrowdown")||this.controls.back;const left=this.keys.has("a")||this.keys.has("arrowleft")||this.controls.left;const right=this.keys.has("d")||this.keys.has("arrowright")||this.controls.right;const sprint=this.keys.has("shift")||this.controls.sprint;const jump=this.keys.has(" ");
    const speed=sprint&&p.stamina>0?5.8:3.5;if(sprint&&(forward||back||left||right))p.stamina=Math.max(0,p.stamina-24*dt);else p.stamina=Math.min(100,p.stamina+13*dt);
    let dx=(right?1:0)-(left?1:0),dz=(back?1:0)-(forward?1:0);const length=Math.hypot(dx,dz)||1;dx=dx/length*speed*dt;dz=dz/length*speed*dt;if(dx||dz)p.facing=Math.atan2(dx,dz);
    const nx=p.x+dx,nz=p.z+dz;if(!this.collides(nx,p.z))p.x=nx;if(!this.collides(p.x,nz))p.z=nz;
    if(jump&&this.tick>1){this.tick=.9;this.message="NICE HOP! Office policy says jumping is technically a stretch break.";}
    for(const token of this.tokenMeshes){if(token.visible&&Math.hypot(token.position.x-p.x,token.position.z-p.z)<.7){token.visible=false;p.tokens++;this.message="FREEDOM TOKEN +100 ESCAPE SCORE!";}}
    const timeLeft=Math.max(0,180-this.elapsed);if(timeLeft<=0){this.finish("lost");return;}
    const distance=Math.hypot(this.boss.x-p.x,this.boss.z-p.z);const spotted=distance<7&&!p.hidden;const chaseSpeed=this.boss.speed+(timeLeft<45?.5:0);if(spotted){this.player.detection=Math.min(100,this.player.detection+27*dt);this.message=this.player.detection>70?"BOSS ALERT! BREAK LINE OF SIGHT OR HIDE!":"⚠ BOSS HAS SPOTTED YOU! RUN OR HIDE!";this.boss.targetX=p.x;this.boss.targetZ=p.z;}else{this.player.detection=Math.max(0,this.player.detection-(p.hidden?42:16)*dt);if(Math.hypot(this.boss.x-this.boss.targetX,this.boss.z-this.boss.targetZ)<1.1){this.boss.targetX=(Math.random()-.5)*16;this.boss.targetZ=(Math.random()-.5)*20;}}
    this.moveActor(this.boss,dt,chaseSpeed);for(const coworker of this.coworkers){coworker.phase+=dt;if(Math.hypot(coworker.x-p.x,coworker.z-p.z)<3&&!p.hidden){p.detection=Math.min(100,p.detection+13*dt);if(this.tick>3){this.message="COWORKER: ‘Quick spreadsheet question!’ They have alerted the boss.";this.tick=0;}}if(Math.hypot(coworker.x-coworker.targetX,coworker.z-coworker.targetZ)<1){coworker.targetX=(Math.random()-.5)*17;coworker.targetZ=(Math.random()-.5)*18;}this.moveActor(coworker,dt,coworker.speed);}
    if(distance<.9){this.finish("lost");return;}if(this.player.detection>=100){this.finish("lost");return;}
    const target=new this.T.Vector3(p.x,1,p.z+5),cameraPos=new this.T.Vector3(p.x,7,p.z+10);this.camera.position.lerp(cameraPos,.08);this.camera.lookAt(target);
    this.callbacks.onUpdate({remaining:timeLeft,stamina:p.stamina,detection:p.detection,distance:Math.hypot(p.x,p.z-14),card:p.card,tokens:p.tokens,message:this.message,clock:this.clock(timeLeft),hidden:p.hidden});
  }
  private get clock(){return (left:number)=>{const minutes=Math.max(0,30-Math.floor((180-left)/6));return `6:${minutes.toString().padStart(2,"0")} PM`;};}
  private moveActor(actor:Actor,dt:number,speed:number){const dx=actor.targetX-actor.x,dz=actor.targetZ-actor.z,len=Math.hypot(dx,dz)||1;const nx=actor.x+dx/len*speed*dt,nz=actor.z+dz/len*speed*dt;if(!this.collides(nx,actor.z))actor.x=nx;if(!this.collides(actor.x,nz))actor.z=nz;actor.group.position.set(actor.x,0,actor.z);actor.group.rotation.y=Math.atan2(dx,dz);}
  private render(){this.renderer.render(this.scene,this.camera);}
  dispose(){if(this.disposed)return;this.disposed=true;cancelAnimationFrame(this.raf);window.removeEventListener("resize",this.resize);window.removeEventListener("keydown",this.keyHandler);window.removeEventListener("keyup",this.keyHandler);this.scene.traverse((node:any)=>{node.geometry?.dispose();if(Array.isArray(node.material))node.material.forEach((m:any)=>m.dispose());else node.material?.dispose();});this.renderer.dispose();this.renderer.forceContextLoss();this.keys.clear();}
}
