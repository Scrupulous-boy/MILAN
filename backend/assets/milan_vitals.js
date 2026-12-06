module.exports=function(app,pool,jwt,JWT_SECRET){
const fs=require("fs"),path=require("path"),os=require("os");
const ready=(async()=>{await pool.query(`CREATE TABLE IF NOT EXISTS web_vitals(id BIGINT AUTO_INCREMENT PRIMARY KEY,ts TIMESTAMP DEFAULT CURRENT_TIMESTAMP,page VARCHAR(48) NOT NULL,device VARCHAR(8) NOT NULL,mode VARCHAR(8) NOT NULL,sw TINYINT NOT NULL DEFAULT 0,ttfb INT NULL,fcp INT NULL,lcp INT NULL,inp INT NULL,cls DECIMAL(7,4) NULL,INDEX(ts)) ENGINE=InnoDB`);await pool.query("ALTER TABLE web_vitals ADD COLUMN IF NOT EXISTS inp_t VARCHAR(80) NULL, ADD COLUMN IF NOT EXISTS cls_t VARCHAR(80) NULL, ADD COLUMN IF NOT EXISTS lcp_t VARCHAR(80) NULL")})().catch(e=>console.error("vitals table:",e.message));
const hits=new Map();
function limited(ip){const now=Date.now();let h=hits.get(ip);if(!h||now-h[1]>60000){h=[0,now];hits.set(ip,h)}h[0]++;if(hits.size>5000)hits.clear();return h[0]>30}
const sel=v=>{v=String(v==null?"":v).replace(/[^a-zA-Z0-9#._>: -]/g,"").trim().slice(0,80);return v||null};
const num=(v,max)=>{v=Number(v);return Number.isFinite(v)&&v>=0&&v<=max?Math.round(v):null};
app.post("/api/vitals",async(req,res)=>{try{
 const ip=String(req.headers["cf-connecting-ip"]||req.ip||"");if(limited(ip))return res.status(204).end();
 const b=req.body||{};
 const page=(String(b.p||"/").toLowerCase().replace(/\.html$/,"").replace(/[^a-z0-9\/_-]/g,"").slice(0,48))||"/";
 const device=["mobile","tablet","desktop"].includes(b.d)?b.d:"desktop",mode=b.m==="pwa"?"pwa":"browser";
 let cls=Number(b.cls);cls=Number.isFinite(cls)&&cls>=0&&cls<=10?Math.round(cls*10000)/10000:null;
 const row=[page,device,mode,b.sw?1:0,num(b.ttfb,60000),num(b.fcp,60000),num(b.lcp,60000),num(b.inp,30000),cls,sel(b.it),sel(b.ct),sel(b.lt)];
 if(row.slice(4,9).every(x=>x===null))return res.status(204).end();
 await ready;await pool.query("INSERT INTO web_vitals(page,device,mode,sw,ttfb,fcp,lcp,inp,cls,inp_t,cls_t,lcp_t) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",row);
 res.status(204).end()}catch(e){res.status(204).end()}});
setInterval(()=>pool.query("DELETE FROM web_vitals WHERE ts < NOW() - INTERVAL 30 DAY").catch(()=>{}),6*3600*1000).unref();
function admins(){try{return(JSON.parse(fs.readFileSync(path.join(os.homedir(),".config/milan/pay.json"),"utf8")).admin_emails||[]).map(x=>String(x).toLowerCase())}catch(e){return[]}}
async function isAdmin(req){const h=String(req.headers.authorization||"");const t=h.startsWith("Bearer ")?h.slice(7):"";if(!t)return false;let p;try{p=jwt.verify(t,JWT_SECRET)}catch(e){return false}
 let email=p.email;if(!email){const id=p.id||p.userId||p.uid||p.sub;if(id==null)return false;const[r]=await pool.query("SELECT email FROM users WHERE id=? LIMIT 1",[id]);email=r[0]&&r[0].email}
 return!!email&&admins().includes(String(email).toLowerCase())}
app.get("/api/vitals/summary",async(req,res)=>{try{
 if(!(await isAdmin(req)))return res.status(403).json({error:"Admins only"});
 const days=Math.min(30,Math.max(1,parseInt(req.query.days)||7));await ready;
 const[rows]=await pool.query("SELECT page,device,mode,sw,ttfb,fcp,lcp,inp,cls FROM web_vitals WHERE ts >= NOW() - INTERVAL ? DAY ORDER BY id DESC LIMIT 50000",[days]);
 const g=new Map();for(const r of rows){const k=r.page+"|"+r.device+"|"+r.mode;let x=g.get(k);if(!x){x={page:r.page,device:r.device,mode:r.mode,n:0,sw:0,ttfb:[],fcp:[],lcp:[],inp:[],cls:[]};g.set(k,x)}x.n++;x.sw+=r.sw;for(const m of["ttfb","fcp","lcp","inp","cls"])if(r[m]!==null)x[m].push(Number(r[m]))}
 const p75=a=>{if(!a.length)return null;a.sort((x,y)=>x-y);return a[Math.min(a.length-1,Math.floor(a.length*0.75))]};
 res.json({days,total:rows.length,groups:[...g.values()].map(x=>({page:x.page,device:x.device,mode:x.mode,loads:x.n,swPct:Math.round(x.sw*100/x.n),ttfb:p75(x.ttfb),fcp:p75(x.fcp),lcp:p75(x.lcp),inp:p75(x.inp),cls:p75(x.cls)})).sort((a,b)=>b.loads-a.loads)})
}catch(e){res.status(500).json({error:"Could not load"})}});
};
