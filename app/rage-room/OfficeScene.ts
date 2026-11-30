"use client";

export type SceneHit = { label: string; value: number; critical: boolean; destroyed: boolean };
type THREE = {
  Scene: new () => any; Color: new (color: string) => any; Fog: new (color: string, near: number, far: number) => any;
  PerspectiveCamera: new (fov: number, aspect: number, near: number, far: number) => any;
  WebGLRenderer: new (options: object) => any; AmbientLight: new (color: string, intensity: number) => any;
  DirectionalLight: new (color: string, intensity: number) => any; PointLight: new (color: string, intensity: number, distance?: number) => any;
  Group: new () => any; Mesh: new (geometry: any, material: any) => any; MeshStandardMaterial: new (options: object) => any; MeshBasicMaterial: new (options: object) => any;
  BoxGeometry: new (w: number, h: number, d: number) => any; CylinderGeometry: new (...args: number[]) => any; PlaneGeometry: new (w: number, h: number) => any;
  SphereGeometry: new (r: number, w: number, h: number) => any; TorusGeometry: new (r: number, tube: number, radial: number, tubular: number) => any;
  Vector2: new (x: number, y: number) => any; Vector3: new (x: number, y: number, z: number) => any; Raycaster: new () => any;
  MathUtils: { clamp: (v: number, min: number, max: number) => number }; DoubleSide: number;
};
type Destructible = { group: any; label: string; material: string; value: number; health: number; maxHealth: number; pieces: any[]; broken: boolean; bonus: boolean; critical: boolean };
type Debris = { mesh: any; velocity: { x: number; y: number; z: number }; spin: { x: number; y: number; z: number }; life: number };

const CDN = "https://cdnjs.cloudflare.com/ajax/libs/three.js/0.158.0/three.min.js";
let scriptPromise: Promise<THREE> | null = null;
function loadThree(): Promise<THREE> {
  if ((window as unknown as { THREE?: THREE }).THREE) return Promise.resolve((window as unknown as { THREE: THREE }).THREE);
  if (!scriptPromise) scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${CDN}"]`);
    const script = existing || document.createElement("script");
    const timer = window.setTimeout(() => reject(new Error("Could not load the 3D renderer. Check your connection and WebGL support.")), 15000);
    script.onload = () => { window.clearTimeout(timer); const three = (window as unknown as { THREE?: THREE }).THREE; three ? resolve(three) : reject(new Error("3D renderer initialized without a WebGL context.")); };
    script.onerror = () => { window.clearTimeout(timer); reject(new Error("Unable to load Three.js. Check your connection.")); };
    if (!existing) { script.src = CDN; script.async = true; document.head.appendChild(script); }
  }).catch((error) => { scriptPromise = null; throw error; });
  return scriptPromise;
}

const mat = (T: THREE, color: string, roughness = .8, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });
export class OfficeScene {
  private T: THREE; private canvas: HTMLCanvasElement; private scene: any; private camera: any; private renderer: any; private raycaster: any;
  private objects: Destructible[] = []; private debris: Debris[] = []; private particles: Array<{ mesh: any; life: number; velocity: {x:number;y:number;z:number} }> = [];
  private raf = 0; private last = 0; private elapsed = 0; private yaw = .55; private pitch = .32; private zoom = 12.5; private dragging = false; private down = { x: 0, y: 0 }; private pointerMoved = false; private disposed = false; private shake = 0; private attackSweep = false; private listenerCleanup: Array<() => void> = [];
  private readonly onHit: (hit: SceneHit) => void; private readonly onCount: (count: number) => void; private readonly onCamera: (message: string) => void;
  private constructor(T: THREE, canvas: HTMLCanvasElement, onHit: (hit: SceneHit) => void, onCount: (count: number) => void, onCamera: (message: string) => void) {
    this.T = T; this.canvas = canvas; this.onHit = onHit; this.onCount = onCount; this.onCamera = onCamera;
    this.scene = new T.Scene(); this.scene.background = new T.Color("#242720"); this.scene.fog = new T.Fog("#242720", 19, 42);
    this.camera = new T.PerspectiveCamera(48, 1, .1, 100); this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6)); this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = 2;
    this.raycaster = new T.Raycaster(); this.buildOffice(); this.addObjects(); this.resetCamera(); this.resize(); this.attach(); this.onCount(this.objects.length); this.last = performance.now(); this.animate();
  }
  static async create(canvas: HTMLCanvasElement, onHit: (hit: SceneHit) => void, onCount: (count: number) => void, onCamera: (message: string) => void) {
    const T = await loadThree();
    if (!canvas.getContext("webgl2") && !canvas.getContext("webgl")) throw new Error("This device does not support WebGL.");
    return new OfficeScene(T, canvas, onHit, onCount, onCamera);
  }
  private add(mesh: any, parent: any = this.scene) { mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh; }
  private box(parent: any, x: number, y: number, z: number, w: number, h: number, d: number, material: any) { const mesh = this.add(new this.T.Mesh(new this.T.BoxGeometry(w,h,d), material), parent); mesh.position.set(x,y,z); return mesh; }
  private buildOffice() {
    const T = this.T;
    this.scene.add(new T.HemisphereLight("#fff5dc", "#30342c", 2.1));
    const sunlight = new T.DirectionalLight("#fff2d6", 2.1); sunlight.position.set(-5,12,7); sunlight.castShadow = true; sunlight.shadow.mapSize.set(1024,1024); this.scene.add(sunlight);
    for (const x of [-4,0,4]) { const lamp = new T.PointLight("#fff3c9", .7, 9); lamp.position.set(x,4.7,0); this.scene.add(lamp); }
    const floor = new T.Mesh(new T.PlaneGeometry(24,18), mat(T,"#56584e")); floor.rotation.x = -Math.PI/2; floor.position.y = -.08; this.scene.add(floor);
    const tileMat = mat(T,"#77776a"); for (let x=-10;x<=10;x+=2) for (let z=-7;z<=7;z+=2) { const tile=this.box(this.scene,x,-.045,z,1.96,.025,1.96,tileMat); tile.receiveShadow=true; }
    const wall = mat(T,"#777968"); this.box(this.scene,0,3,-8,22,6,.35,wall); this.box(this.scene,-11,3,0,.35,6,16,wall); this.box(this.scene,11,3,0,.35,6,16,wall);
    const glass = new T.MeshStandardMaterial({color:"#80b3bd", roughness:.25, metalness:.1, emissive:"#294e57"});
    for (const x of [-6,-2,2,6]) { this.box(this.scene,x,3.8,-7.78,3.5,2,.08,glass); this.box(this.scene,x,2.77,-7.7,.1,4,.13,mat(T,"#bbb9a5")); }
    this.box(this.scene,9,1.5,-7.76,1.4,3,.12,mat(T,"#9d573c")); this.box(this.scene,9,1.4,-7.66,.08,.2,.08,mat(T,"#e9c65e"));
    for (let i=0;i<5;i++) { this.box(this.scene,-9,1+i*.7,-4,1.3,.62,1.2,mat(T,i%2?"#687373":"#777c78",.4,.4)); }
    for (const x of [-7,-2,3,7]) { const lamp=this.box(this.scene,x,5.75,-1,2.4,.08,.55,new T.MeshBasicMaterial({color:"#fff4d1"})); const point=new T.PointLight("#fff3d4",.45,7); point.position.set(x,5.4,-1); this.scene.add(point); void lamp; }
    // desks, screens, printers and chairs create a recognizable, navigable office scene.
    for (const [x,z] of [[-5,-2],[0,-2],[5,-2],[-3,3],[3,3]] as number[][]) {
      this.box(this.scene,x,.94,z,3.1,.16,1.45,mat(T,"#98734e"));
      for (const dx of [-1.25,1.25]) for (const dz of [-.5,.5]) this.box(this.scene,x+dx,.45,z+dz,.12,.9,.12,mat(T,"#5c5649",.4,.4));
      const monitor = this.box(this.scene,x,.94+1,z-.38,.9,.72,.12,mat(T,"#252c30",.35,.2)); this.box(this.scene,x,.96+1,z-.3,.72,.5,.035,mat(T,"#51a5a1",.3,.1)); this.box(this.scene,x,1.33,z-.37,.12,.25,.12,mat(T,"#33383a"));
      this.box(this.scene,x+.9,1.08,z+.1,.48,.12,.35,mat(T,"#b5b4aa")); this.box(this.scene,x+.9,1.16,z+.1,.34,.06,.25,mat(T,"#282c2d"));
      const chairGroup = new T.Group(); chairGroup.position.set(x,0,z+1.5); this.scene.add(chairGroup); this.box(chairGroup,0,.62,0,.65,.16,.65,mat(T,"#55737a")); this.box(chairGroup,0,1.22,-.27,.62,.85,.16,mat(T,"#55737a")); this.box(chairGroup,0,.3,0,.12,.55,.12,mat(T,"#73766e",.35,.6));
      for (let i=0;i<5;i++) { const wheel=new T.Mesh(new T.CylinderGeometry(.13,.13,.07,8),mat(T,"#30312f",.4,.4)); wheel.rotation.z=Math.PI/2; wheel.position.set(Math.cos(i*1.25)*.37,.11,Math.sin(i*1.25)*.37); chairGroup.add(wheel); }
      this.box(this.scene,x-.75,1.05,z+.1,.22,.11,.28,mat(T,"#ddd7c3"));
      void monitor;
    }
    // A photocopier, filing drawers and cups near the central workstations.
    this.box(this.scene,-8,.75,2,1.3,1.5,1.05,mat(T,"#d2d0c3")); this.box(this.scene,-8,1.53,2,.83,.08,.52,mat(T,"#3d4242")); this.box(this.scene,-8,.39,2.54,.9,.13,.04,mat(T,"#a6a39a"));
    this.box(this.scene,8,1.1,3,1.2,2.2,1.2,mat(T,"#657076",.45,.3)); for(let i=0;i<4;i++)this.box(this.scene,8,.35+i*.5,3.62,1,.04,.06,mat(T,"#b8b2a1"));
    for (let i=0;i<12;i++) { const paper=this.box(this.scene,-6+Math.random()*12,.2+Math.random()*.06,-5+Math.random()*10,.35,.025,.28,mat(T,i%2?"#f0e5c7":"#d5a974")); paper.rotation.y=Math.random(); }
  }
  private createDestructible(label: string, kind: string, x: number, z: number, value: number, bonus = false) {
    const T=this.T, group=new T.Group(); group.position.set(x,0,z); this.scene.add(group);
    const bodyColor=kind==="printer"?"#d7d4ca":kind==="monitor"?"#30383b":kind==="laptop"?"#a3a69e":kind==="keyboard"?"#5b6261":kind==="chair"?"#49757a":kind==="cabinet"?"#788080":kind==="coffee"?"#b44b39":"#95704f";
    const material=mat(T,bodyColor,.7,kind==="cabinet"?.35:0), pieces:any[]=[];
    const addPiece=(px:number,py:number,pz:number,w:number,h:number,d:number, tone?:string)=>{const part=this.box(group,px,py,pz,w,h,d,tone?mat(T,tone,.3,.2):material);pieces.push(part);return part;};
    if(kind==="printer") { addPiece(0,.68,0,1.15,.85,.8); addPiece(0,1.14,-.05,.8,.08,.58,"#454b4b"); addPiece(0,.3,.55,.9,.12,.22,"#aaa79e"); addPiece(-.4,.63,.42,.12,.08,.03,"#f14c42"); }
    else if(kind==="monitor") { addPiece(0,.65,0,1,.75,.16); addPiece(0,.66,.095,.8,.55,.035,"#3c9e9d"); addPiece(0,.2,0,.12,.2,.12); addPiece(0,.08,0,.5,.08,.32); }
    else if(kind==="laptop") { addPiece(0,.16,.12,.9,.1,.65); addPiece(0,.43,-.2,.88,.53,.08); addPiece(0,.43,-.15,.73,.38,.025,"#68aaa1"); }
    else if(kind==="keyboard") { addPiece(0,.12,0,.9,.13,.38); for(let i=0;i<14;i++)addPiece(-.39+(i%7)*.13,.205,-.11+Math.floor(i/7)*.14,.095,.045,.085,i%3?"#aeb2aa":"#dfc873"); }
    else if(kind==="chair") { addPiece(0,.68,0,.72,.16,.7); addPiece(0,1,-.28,.68,.75,.14); addPiece(0,.31,0,.14,.55,.14,"#858a87"); for(let i=0;i<5;i++){const leg=addPiece(Math.cos(i*1.25)*.38,.12,Math.sin(i*1.25)*.38,.36,.07,.07,"#6f7776"); leg.rotation.y=i*1.25;} }
    else if(kind==="coffee") { const cup=this.add(new T.Mesh(new T.CylinderGeometry(.19,.15,.35,12),mat(T,"#b6533c")),group);cup.position.set(0,.22,0);pieces.push(cup);addPiece(.22,.24,0,.16,.12,.08,"#b6533c"); }
    else if(kind==="cabinet") { addPiece(0,.83,0,.9,1.65,.68); for(let i=0;i<3;i++){addPiece(0,.35+i*.49,.36,.78,.37,.045,"#919794");addPiece(0,.35+i*.49,.4,.14,.035,.025,"#d7c389");} }
    else { addPiece(0,.26,0,.7,.5,.48); addPiece(0,.54,0,.74,.08,.52,"#a7855e"); }
    const health=kind==="printer"?3:kind==="cabinet"||kind==="chair"?3:2;
    const object:Destructible={group,label,material:kind,value,health,maxHealth:health,pieces,broken:false,bonus,critical:false}; this.objects.push(object); return object;
  }
  private addObjects() {
    const layouts: Array<[string,string,number,number,number]> = [
      ["printer","printer",-8,1.3,180],["COMPAQ MONITOR","monitor",-5,-2.8,145],["OPEN-PLAN PRINTER","printer",0,-2.8,190],
      ["LAPTOP","laptop",5,-2.8,140],["KEYBOARD","keyboard",-3,3,110],["OFFICE CHAIR","chair",3,4.5,170],
      ["FILING CABINET","cabinet",8,3,155],["COFFEE MUG","coffee",-6,2,90],["DESK PHONE","wood",6,1,125],
      ["RARE GOLDEN STAPLER","wood",1,4,300]
    ];
    for(const [label,kind,x,z,value] of layouts)this.createDestructible(label,kind,x,z,value,label.includes("GOLDEN"));
  }
  resetCamera(){this.yaw=.55;this.pitch=.32;this.zoom=12.5;this.updateCamera();}
  private updateCamera(){const target=new this.T.Vector3(0,1.2,0), radius=this.zoom;this.camera.position.set(Math.sin(this.yaw)*radius,2+Math.sin(this.pitch)*radius*.8,Math.cos(this.yaw)*radius);this.camera.lookAt(target);}
  private attach(){
    const onDown=(event:PointerEvent)=>{this.dragging=true;this.pointerMoved=false;this.down={x:event.clientX,y:event.clientY};this.canvas.setPointerCapture?.(event.pointerId);};
    const onMove=(event:PointerEvent)=>{if(!this.dragging)return;const dx=event.clientX-this.down.x,dy=event.clientY-this.down.y;if(Math.abs(dx)+Math.abs(dy)>4)this.pointerMoved=true;this.yaw-=dx*.006;this.pitch=this.T.MathUtils.clamp(this.pitch+dy*.004,-.15,.85);this.down={x:event.clientX,y:event.clientY};this.updateCamera();};
    const onUp=(event:PointerEvent)=>{if(!this.dragging)return;this.dragging=false;if(!this.pointerMoved)this.hitTest(event);};
    const onWheel=(event:WheelEvent)=>{event.preventDefault();this.zoom=this.T.MathUtils.clamp(this.zoom+event.deltaY*.012,7,22);this.updateCamera();};
    const onResize=()=>this.resize();
    this.canvas.addEventListener("pointerdown",onDown);this.canvas.addEventListener("pointermove",onMove);this.canvas.addEventListener("pointerup",onUp);this.canvas.addEventListener("pointercancel",onUp);this.canvas.addEventListener("wheel",onWheel,{passive:false});window.addEventListener("resize",onResize);
    this.listenerCleanup.push(()=>this.canvas.removeEventListener("pointerdown",onDown),()=>this.canvas.removeEventListener("pointermove",onMove),()=>this.canvas.removeEventListener("pointerup",onUp),()=>this.canvas.removeEventListener("pointercancel",onUp),()=>this.canvas.removeEventListener("wheel",onWheel),()=>window.removeEventListener("resize",onResize));
  }
  private resize(){const width=this.canvas.clientWidth||800,height=this.canvas.clientHeight||430;this.renderer.setSize(width,height,false);this.camera.aspect=width/height;this.camera.updateProjectionMatrix();}
  private hitTest(event:PointerEvent){const rect=this.canvas.getBoundingClientRect();const point=new this.T.Vector2((event.clientX-rect.left)/rect.width*2-1,-((event.clientY-rect.top)/rect.height)*2+1);this.raycaster.setFromCamera(point,this.camera);const hittable=this.objects.filter(o=>!o.broken).flatMap(o=>o.pieces.map(mesh=>({mesh,object:o})));const hit=this.raycaster.intersectObjects(hittable.map(item=>item.mesh),false)[0];if(hit){const object=hittable.find(item=>item.mesh===hit.object)?.object;if(object)this.damage(object);else this.swing();}else this.swing();}
  private swing(){this.attackSweep=true;this.shake=5;window.setTimeout(()=>{this.attackSweep=false;},180);}
  private damage(object:Destructible){this.swing();object.health-=1;object.critical=Math.random()<.14;const critical=object.critical;const amount=critical?2:1;this.burst(object.group.position.x,object.group.position.z,critical?"#ffd64d":"#f15a4a",critical?20:9);
    if(object.health<=0){object.broken=true;for(const part of object.pieces){object.group.remove(part);this.scene.add(part);part.position.x+=object.group.position.x;part.position.z+=object.group.position.z;part.userData.velocity={x:(Math.random()-.5)*.22,y:.15+Math.random()*.22,z:(Math.random()-.5)*.22};part.userData.spin=(Math.random()-.5)*.3;this.debris.push({mesh:part,velocity:part.userData.velocity,spin:{x:Math.random()*.2,y:(Math.random()-.5)*.3,z:Math.random()*.2},life:3.5});}if(object.bonus)this.spawnBonus();}
    else {const piece=object.pieces[Math.floor(Math.random()*object.pieces.length)];piece.position.x+=(Math.random()-.5)*.18;piece.rotation.y+=(Math.random()-.5)*.25;}
    this.onHit({label:object.bonus?"RARE GOLDEN STAPLER":object.label,value:Math.round(object.value/Math.max(1,object.maxHealth)*amount),critical,destroyed:object.broken});
  }
  private spawnBonus(){const x=(Math.random()-.5)*14,z=(Math.random()-.5)*8;const bonus=this.createDestructible("RARE BONUS · HR TROPHY","wood",x,z,350,true);bonus.group.scale.setScalar(.85);this.onCount(this.objects.length);}
  private burst(x:number,z:number,color:string,count:number){const T=this.T;for(let i=0;i<count&&this.particles.length<90;i++){const mesh=new T.Mesh(new T.BoxGeometry(.07,.07,.07),new T.MeshBasicMaterial({color}));mesh.position.set(x,.8+Math.random()*1.5,z);this.scene.add(mesh);this.particles.push({mesh,life:.5+Math.random()*.55,velocity:{x:(Math.random()-.5)*.22,y:.12+Math.random()*.24,z:(Math.random()-.5)*.22}});}}
  private animate=()=>{if(this.disposed)return;this.raf=requestAnimationFrame(this.animate);const now=performance.now(),dt=Math.min((now-this.last)/1000,.04);this.last=now;this.elapsed+=dt;
    for(let i=this.debris.length-1;i>=0;i--){const d=this.debris[i];d.life-=dt;d.velocity.y-=.75*dt;d.mesh.position.x+=d.velocity.x;d.mesh.position.y+=d.velocity.y*dt;d.mesh.position.z+=d.velocity.z;d.mesh.rotation.x+=d.spin.x;d.mesh.rotation.y+=d.spin.y;if(d.mesh.position.y<.08){d.mesh.position.y=.08;d.velocity.y=Math.abs(d.velocity.y)*.33;d.velocity.x*=.75;d.velocity.z*=.75;}if(d.life<=0){this.scene.remove(d.mesh);d.mesh.geometry.dispose();this.debris.splice(i,1);}}
    for(let i=this.particles.length-1;i>=0;i--){const p=this.particles[i];p.life-=dt;p.velocity.y-=.8*dt;p.mesh.position.x+=p.velocity.x;p.mesh.position.y+=p.velocity.y*dt;p.mesh.position.z+=p.velocity.z;if(p.life<=0){this.scene.remove(p.mesh);p.mesh.geometry.dispose();(p.mesh.material as any).dispose();this.particles.splice(i,1);}}
    if(this.attackSweep){this.camera.position.x+=(Math.random()-.5)*.035;}
    this.renderer.render(this.scene,this.camera);
  };
  dispose(){if(this.disposed)return;this.disposed=true;cancelAnimationFrame(this.raf);this.listenerCleanup.forEach(cleanup=>cleanup());for(const object of this.objects){object.group.traverse((node:any)=>{node.geometry?.dispose();if(Array.isArray(node.material))node.material.forEach((m:any)=>m.dispose());else node.material?.dispose();});this.scene.remove(object.group);}for(const d of this.debris){this.scene.remove(d.mesh);d.mesh.geometry.dispose();d.mesh.material?.dispose();}for(const p of this.particles){this.scene.remove(p.mesh);p.mesh.geometry.dispose();(p.mesh.material as any).dispose();}this.renderer.dispose();this.renderer.forceContextLoss();this.objects=[];this.debris=[];this.particles=[];}
}
