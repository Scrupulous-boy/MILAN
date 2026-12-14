#!/usr/bin/env python3
"""MILAN search pages: built from the live home page (same header, GPU background, intro, chips, cursor, scripts, footer),
with each page's own hero text, content cards, FAQ and SEO tags. Run: python3 frontend/seo/build.py"""
import os, re, json, html
HERE=os.path.dirname(os.path.abspath(__file__)); IDX=os.path.join(HERE,"..","index.html")
E=html.escape
FEAT=["Share posts, photos and videos","Post stories that disappear after 24 hours","Watch and share Reels","Send private messages","Use MILAN AI to write captions and translate posts into more than 100 languages","Add music and videos to your posts","Start with 1.5 GB of personal storage at no cost"]
TECH="Each MILAN account comes with a Decentralized Web Node (DWN), a personal data store, and a Decentralized Identifier (DID), a digital identity that belongs to you. These are open standards often described as Web5."
JOIN=("How to join",["Create your free account on milanlife.in from any device, then install the MILAN app for Android. Sign in with your email and password, add a profile photo and start sharing."],[])
PAGES=[
dict(slug="instagram-alternative",title="MILAN: A Private, Ad-Free Instagram Alternative",desc="Looking for an Instagram alternative without ads or data tracking? MILAN lets you share photos, videos, stories and Reels from your own private data space. Free to join.",
 h1a="A private, ad-free",h1b="Instagram alternative.",lead="Share photos, videos, stories and Reels with the people who matter, without ads, without data tracking, and with your content stored in a space that belongs to you.",
 intro="Many people feel their feed no longer belongs to them. Ads interrupt every few posts, recommendations are decided by opaque algorithms, and personal photos become data used to target advertising. More and more people are searching for a calmer, more private place to share their lives. MILAN was built for them.",
 cards=[("How MILAN is different",[],["No ads in your feed","Your posts, photos and videos are stored in your own personal data space, not in a shared corporate database","Your data is not sold and is not used to target you","You decide what you share, and you can remove your posts and stories at any time","1.5 GB of personal storage at no cost"]),("Everything you expect from a photo and video app",[],FEAT),("Built on decentralized technology",[TECH],[]),JOIN],
 faq=[("Is MILAN free?","Yes. Creating an account is free and every account includes 1.5 GB of personal storage."),("Does MILAN show ads?","No. MILAN does not show ads and does not sell your data."),("Is MILAN available on iPhone?","MILAN is currently available as an Android app. You can create your account on milanlife.in from any device."),("Can I delete my posts and stories?","Yes. You can remove your posts and stories at any time, and stories disappear automatically after 24 hours.")]),
dict(slug="decentralized-social-media",title="Decentralized Social Media App | MILAN",desc="MILAN is a decentralized social media app. Every member gets a personal data space and a digital identity of their own. Share posts, stories and Reels with no ads.",
 h1a="Decentralized social media,",h1b="made simple.",lead="MILAN gives every member their own data space and digital identity, inside an app that feels as easy as the social networks you already know.",
 intro="Traditional social networks keep everything their users create in one central database owned by a single company. Decentralized social media changes that model: data and identity are separated from any one platform and placed under the control of the people who create them. Interest in this approach has grown steadily as people look for more privacy and control.",
 cards=[("How MILAN decentralizes your social life",[],["Personal data space: a Decentralized Web Node (DWN) dedicated to you stores your posts, photos, videos, stories and messages","Your own identity: a Decentralized Identifier (DID) represents you across MILAN","Direct messaging: messages travel from your space to the recipient's space","No ads and no selling of personal data"]),("Decentralized, without the complexity",["You do not need a crypto wallet, tokens or technical knowledge to use MILAN. Sign up with an email address, install the Android app and start sharing. The decentralized architecture works quietly in the background."],[]),("What you can do on MILAN",[],FEAT),JOIN],
 faq=[("Do I need cryptocurrency to use MILAN?","No. MILAN does not require a wallet, tokens or any cryptocurrency."),("What is a DWN?","A Decentralized Web Node is a personal data store linked to your digital identity. On MILAN, every account has its own."),("How do I join MILAN?","Create a free account on milanlife.in, then install the Android app and sign in.")]),
dict(slug="private-social-media",title="Private Social Media App Where You Own Your Data | MILAN",desc="MILAN is a private social media app with no ads and no data selling. Your posts, photos and messages live in your own personal data space. Join free.",
 h1a="The private social app",h1b="where your data stays yours.",lead="MILAN is built for people who want to share their lives without becoming the product. No ads, no data selling, and a personal data space for every member.",
 intro="Most social apps are free because they turn your attention and your personal data into advertising revenue. MILAN takes a different path: your content is stored in your own space and is never used to target you with ads.",
 cards=[("What privacy means on MILAN",[],["No ads, ever, in your feed","Your data is not sold to anyone","Your posts, photos, videos and messages live in your own personal data space","You choose who sees each post, and you can remove posts at any time","Stories disappear automatically after 24 hours","Private messages between you and the people you choose"]),("Free personal storage",["Every account includes 1.5 GB of personal storage at no cost, with options to expand when you need more space."],[]),("Everything you need to stay connected",[],FEAT),JOIN],
 faq=[("Who can see my posts?","You choose when you post. Posts can be shared publicly or kept private."),("Does MILAN use my data for advertising?","No. MILAN does not show ads and does not sell or share your data for advertising."),("How do I get started?","Create a free account on milanlife.in and install the MILAN app for Android.")]),
dict(slug="indian-social-media-app",title="Indian Social Media App Built for Privacy | MILAN",desc="MILAN is a social media app built in India, with no ads and no data selling. Share photos, videos, stories and Reels from your own private data space.",
 h1a="Built in India.",h1b="Made for everyone.",lead="MILAN is designed and built in India, with a simple idea at its core: your social life should belong to you, not to an advertising business.",
 intro="MILAN brings a modern social experience to anyone, anywhere. Create your account from any device, share with friends and family, and translate posts into more than 100 languages, including Hindi, with MILAN AI.",
 cards=[("What makes MILAN different",[],["No ads and no selling of personal data","A personal data space and a digital identity for every member","1.5 GB of personal storage at no cost","A clean, modern Android app"]),("What you can do on MILAN",[],FEAT),JOIN],
 faq=[("Is MILAN an Indian app?","Yes. MILAN is designed and built in India."),("Is MILAN free?","Yes. Creating an account is free and includes 1.5 GB of personal storage."),("Can I use MILAN in Hindi?","You can use MILAN AI to translate posts into Hindi and more than 100 other languages.")]),
dict(slug="web5",title="Web5 Social Network Built on DIDs and DWNs | MILAN",desc="MILAN is a social network built on Web5 ideas: decentralized identifiers (DIDs) and decentralized web nodes (DWNs) that give people ownership of their identity and data.",
 h1a="A social network",h1b="built on Web5.",lead="MILAN brings decentralized identity and personal data storage to everyday social networking, in an app anyone can use.",
 intro="Web5 describes a decentralized web platform built on open building blocks: Decentralized Identifiers (DIDs), Verifiable Credentials and Decentralized Web Nodes (DWNs). These components are developed as open standards in the decentralized identity community. Unlike many Web3 projects, the Web5 approach does not depend on tokens to give people ownership of their identity and data.",
 cards=[("How MILAN uses DIDs and DWNs",[],["Every account receives its own Decentralized Identifier (DID)","Every account receives its own Decentralized Web Node (DWN) that stores posts, media, stories and messages","Messages are delivered from one person's node to another's","Storage is allocated per person, so each member's space is separate"]),("Why it matters",["When identity and data belong to the person instead of the platform, social networking becomes more private, more portable and less dependent on advertising. MILAN shows how these ideas can power a familiar consumer experience."],[]),("For developers and researchers",["If you are working on decentralized identity, personal data stores or open social protocols, we would be glad to hear from you at support@milanlife.in."],[]),JOIN],
 faq=[("Is Web5 the same as Web3?","No. Web3 usually refers to blockchain-based applications and tokens. Web5 focuses on decentralized identity and personal data stores."),("Do I need a crypto wallet to use MILAN?","No. MILAN works with a normal email sign-up and does not require tokens or a wallet."),("Where can I try MILAN?","Create a free account on milanlife.in and install the Android app.")]),
]
CSS=("<style>/* MILAN-SEO-CONTENT */.ms-sec{padding:10px 0 30px}.ms-intro{font-size:clamp(17px,1.5vw,20px);line-height:1.75;color:#c9cde3;max-width:1000px;margin:0 0 8px}"
 ".ms-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:22px;margin:28px 0}"
 ".ms-card{background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.09);border-radius:22px;padding:26px 26px 14px;-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);box-shadow:0 20px 60px rgba(0,0,0,.25);transition:transform .35s cubic-bezier(.2,.8,.2,1),border-color .35s,box-shadow .35s}"
 ".ms-card:hover{transform:translateY(-4px);border-color:rgba(167,139,250,.35);box-shadow:0 26px 70px rgba(124,58,237,.18)}"
 ".ms-card h2{font-size:clamp(21px,2vw,26px);line-height:1.3;margin:0 0 12px;color:#fff}.ms-card p,.ms-card li{font-size:16px;line-height:1.7;color:#c9cde3}.ms-card ul{padding-left:20px;margin:0 0 12px}.ms-card li{margin:6px 0}"
 ".ms-faq details{border-top:1px solid rgba(255,255,255,.08);padding:16px 0}.ms-faq summary{cursor:pointer;font-weight:600;color:#fff;font-size:17px;list-style:none}.ms-faq summary::-webkit-details-marker{display:none}"
 ".ms-faq summary:after{content:'+';float:right;color:#a78bfa;font-size:22px;line-height:1;transition:transform .3s}.ms-faq details[open] summary:after{transform:rotate(45deg)}.ms-faq p{margin:10px 0 0}"
 ".ms-cta-row{display:flex;gap:14px;flex-wrap:wrap;justify-content:center;margin:36px 0 10px}.ms-btn{display:inline-block;padding:15px 30px;border-radius:999px;font-weight:700;color:#fff;text-decoration:none;background:linear-gradient(135deg,#7c3aed,#06b6d4);box-shadow:0 10px 30px rgba(124,58,237,.4);transition:transform .2s}.ms-btn:hover{transform:translateY(-2px)}</style>")
SHIM=("<script>(function(){var d=document,g=d.getElementById.bind(d),q=d.querySelector.bind(d);"
 "d.getElementById=function(i){return g(i)||d.createElement('div')};d.querySelector=function(s){return q(s)||d.createElement('div')}})();</script>")
def ld(o): return '<script type="application/ld+json">'+json.dumps(o).replace("</","<\\/")+"</script>"
def card(t,paras,bullets,cls="ms-card r"):
    return '<div class="%s"><h2>%s</h2>%s%s</div>'%(cls,E(t),"".join("<p>%s</p>"%E(p) for p in paras),("<ul>%s</ul>"%"".join("<li>%s</li>"%E(b) for b in bullets)) if bullets else "")
def build(p, idx):
    url="https://milanlife.in/"+p["slug"]; k=idx.find("</head>"); head,rest=idx[:k],idx[k:]
    head=re.sub(r"<title>.*?</title>","<title>%s</title>"%E(p["title"]),head,count=1,flags=re.S)
    for rx in [r'<meta[^>]*name=["\']description["\'][^>]*>\s*',r'<link[^>]*rel=["\']canonical["\'][^>]*>\s*',r'<meta[^>]*property=["\']og:(title|description|url|type|site_name)["\'][^>]*>\s*',r'<meta[^>]*name=["\']twitter:(card|title|description)["\'][^>]*>\s*',r'<script type="application/ld\+json">.*?</script>\s*']:
        head=re.sub(rx,"",head,flags=re.S)
    t,ds=E(p["title"]),E(p["desc"])
    head+=('<meta name="description" content="%s"><link rel="canonical" href="%s"><meta property="og:type" content="website"><meta property="og:site_name" content="MILAN"><meta property="og:title" content="%s"><meta property="og:description" content="%s"><meta property="og:url" content="%s"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="%s"><meta name="twitter:description" content="%s">'%(ds,url,t,ds,url,t,ds))
    head+=ld({"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":a}} for q,a in p["faq"]]})
    head+=ld({"@context":"https://schema.org","@type":"SoftwareApplication","name":"MILAN","operatingSystem":"Android","applicationCategory":"SocialNetworkingApplication","url":"https://milanlife.in/","description":p["desc"],"offers":{"@type":"Offer","price":"0","priceCurrency":"USD"}})
    head+=CSS
    bm=re.search(r"<body\b[^>]*>",rest); rest=rest[:bm.end()]+"<!-- MILAN-SEO-PAGE -->"+SHIM+rest[bm.end():]
    ms=rest.find("<main>"); me=rest.find("</main>",ms)
    if ms<0 or me<0: raise SystemExit("main not found")
    main=rest[ms:me]; hs=main.find('<section class="hero"'); nx=main.find("<section",hs+10); le=main.rfind("</section>")+len("</section>")
    if hs<0 or nx<0: raise SystemExit("hero not found")
    hero=main[hs:nx]
    m=re.search(r"(<h1\b[^>]*>)(.*?)(</h1>)",hero,re.S)
    if not m: raise SystemExit("hero h1 not found")
    sp=re.findall(r'<span\b[^>]*class="([^"]+)"',m.group(2))
    if len(sp)>=2: nh='<span class="%s">%s</span> <span class="%s">%s</span>'%(sp[0],E(p["h1a"]),sp[-1],E(p["h1b"]))
    elif len(sp)==1: nh='%s<br><span class="%s">%s</span>'%(E(p["h1a"]),sp[0],E(p["h1b"]))
    else: nh="%s<br>%s"%(E(p["h1a"]),E(p["h1b"]))
    hero=hero[:m.start(2)]+nh+hero[m.end(2):]
    a=hero.find("</h1>"); pm=re.search(r"(<p\b[^>]*>)(.*?)(</p>)",hero[a:],re.S)
    if pm: hero=hero[:a+pm.start(2)]+E(p["lead"])+hero[a+pm.end(2):]
    cards="".join(card(t,pa,bu) for t,pa,bu in p["cards"])
    faq='<div class="ms-card ms-faq r" id="questions"><h2>Frequently asked questions</h2>%s</div>'%"".join("<details><summary>%s</summary><p>%s</p></details>"%(E(q),E(a)) for q,a in p["faq"])
    ours=('<section class="sec" id="about"><div class="ms-sec"><p class="ms-intro r">%s</p><div class="ms-grid">%s</div>%s'
          '<div class="ms-cta-row r"><a class="ms-btn" href="#signup">Create your free account</a></div></div></section>')%(E(p["intro"]),cards,faq)
    main=main[:hs]+hero+ours+main[le:]
    out=head+rest[:ms]+main+rest[me:]
    ids=set(re.findall(r'id="([\w-]+)"',out))
    out=re.sub(r'href="#([\w-]+)"',lambda x: x.group(0) if (x.group(1) in ids or x.group(1)=="signup") else 'href="/#%s"'%x.group(1),out)
    return out, len(sp)
if __name__=="__main__":
    idx=open(IDX).read()
    for p in PAGES:
        out,n=build(p,idx); open(os.path.join(HERE,p["slug"]+".html"),"w").write(out)
        print("built: /%s (%d KB, hero spans %d)"%(p["slug"],len(out)//1024,n))
