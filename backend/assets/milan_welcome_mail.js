/* MILAN welcome mail (12 Dec 2026): one email per user with account details, the MILAN ecosystem, MILAN Verified and privacy.
   Uses the same SMTP settings as the backend (backend/.env).
   CLI: echo '[{"id":"1","name":"A","email":"a@b.c","did":"did:..."}]' | node milan_welcome_mail.js [--dry]
   Prints one line per user: SENT <id> <masked> | DRY <id> <masked> | FAIL <id> <masked> <reason> */
'use strict';
var fs = require('fs'), path = require('path');

function loadEnv() {
  var f = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(f)) return;
  fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach(function (line) {
    var m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || (m[1] in process.env)) return;
    var v = m[2];
    if (/^(['"]).*\1$/.test(v)) v = v.slice(1, -1);
    process.env[m[1]] = v;
  });
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function mask(e) { var p = String(e || '').split('@'); return (p[0] || '').slice(0, 2) + '***@' + (p[1] || ''); }
function from() { return process.env.WELCOME_FROM || 'MILAN Life <support@milanlife.in>'; }

function blocks(u) {
  return [
    { p: 'Welcome to MILAN. Your account has been created successfully, and your MILAN ID is now active.' },
    { h: 'Your account', kv: [['Name', u.name || '-'], ['Email', u.email], ['MILAN ID (DID)', u.did || 'Shown in your profile'], ['Sign in', 'https://milanlife.in']] },
    { p: 'MILAN is a social platform built around one idea: your identity and your content belong to you. Every account comes with its own decentralised ID, and you decide who sees each post: private, public, or by permission.' },
    { h: 'What you can do on MILAN', items: [
      ['Home', 'Posts, photos, videos and reels from the people you follow, with stories at the top.'],
      ['Stories', 'Share a moment that disappears after 24 hours.'],
      ['Reels', 'Watch and create short videos.'],
      ['Messages', 'Chat privately with your friends and connections.'],
      ['Search', 'Find people, posts and tags across MILAN.'],
      ['Profile', 'Your posts, followers, following and friends, all in one place.']] },
    { h: 'The MILAN ecosystem, free for every member', items: [
      ['MILAN AI', 'Your built-in assistant, powered by Fortloom. It answers questions and helps you write in English, Hindi and Hinglish.'],
      ['Fortloom API', 'For developers who want to build with MILAN AI. Visit milanlife.in/developers.'],
      ['MILAN Live', 'Go live and connect with your audience in real time.'],
      ['MILAN Music', 'Listen to music while you browse.'],
      ['Chameleon', 'Voice-powered search. Speak, and MILAN finds it.'],
      ['Travel Agent', 'Plan trips and get travel help inside MILAN.']] },
    { h: 'MILAN Verified: the blue tick for real people', p: 'MILAN is free to use. If you want to stand out, you can join MILAN Verified.', items: [
      ['A blue tick on your profile photo', 'Shown in the feed, in comments and in chats.'],
      ['A confirmed account', 'The tick shows that your email is confirmed and your membership is active.'],
      ['Support an ad-free MILAN', 'Your membership helps keep MILAN free of ads and tracking.'],
      ['No ID documents', 'MILAN Verified never asks for Aadhaar or any ID document.']],
      after: 'Price: \u20b92,500 for 30 days, paid securely through PayU, an RBI-authorised payment aggregator. Renew any time; renewing early adds 30 more days.',
      link: ['Learn more about MILAN Verified', 'https://milanlife.in/verified'] },
    { h: 'Your privacy: how MILAN treats your data', p: 'We want you to know exactly what happens to your information.', items: [
      ['What we collect', 'Your name, email and profile details; the posts, photos, videos and messages you choose to share; and basic technical information needed to keep your account secure and signed in.'],
      ['Who can see your posts', 'You decide for each post: private, public, or by permission.'],
      ['Your own data space', 'Your posts and messages stay in your own data space, linked to your own decentralised ID (DID).'],
      ['Where your data is stored', 'On secure Amazon Web Services (AWS) servers in Sydney, Australia.'],
      ['MILAN AI', 'Questions you ask are processed by our Fortloom model. Some answers are generated using Amazon Bedrock on AWS.'],
      ['Payments', 'Handled by PayU. MILAN never sees your card or bank details. For MILAN Verified, only your membership end date is stored with your account.'],
      ['No ads, no tracking', 'MILAN does not show ads or track you.'],
      ['Your password', 'We will never ask for your password by email.'],
      ['Your control', 'Edit your profile and change who sees each post at any time. To delete your account, email support@milanlife.in.']],
      link: ['Read the full privacy policy', 'https://milanlife.in/privacy'] },
    { p: 'If you did not create this account, reply to this email or write to support@milanlife.in and we will help you right away.' },
    { p: 'Welcome to the community. We are glad you are here.' }
  ];
}

function build(u) {
  var name = String(u.name || '').trim();
  var hi = name ? name.split(/\s+/)[0] : 'there';
  var subject = name ? 'Welcome to MILAN, ' + name + '. Your account is ready.' : 'Welcome to MILAN. Your account is ready.';
  var F = "font-family:Roboto,'Segoe UI',Arial,Helvetica,sans-serif";
  var P = 'margin:0 0 16px;font-size:15px;line-height:1.6;color:#3c4043';
  var H2 = 'margin:30px 0 10px;font-size:17px;font-weight:600;line-height:1.35;color:#202124';
  var LI = 'margin:0 0 8px;font-size:15px;line-height:1.6;color:#3c4043';
  var A = 'color:#5b21b6;text-decoration:none;font-weight:600';
  var h = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + esc(subject) + '</title></head><body style="margin:0;padding:0;background:#ffffff">';
  h += '<div style="display:none;max-height:0;overflow:hidden;opacity:0">Your MILAN ID is live. Here is everything you need to know.</div>';
  h += '<div style="max-width:560px;margin:0 auto;padding:32px 20px;' + F + ';color:#202124">';
  h += '<div style="font-size:20px;font-weight:700;letter-spacing:.18em;color:#5b21b6">MILAN</div>';
  h += '<h1 style="margin:28px 0 14px;font-size:22px;font-weight:600;line-height:1.3;color:#202124">Hi ' + esc(hi) + ',</h1>';
  var t = 'MILAN\n\nHi ' + hi + ',\n\n';
  blocks(u).forEach(function (b) {
    if (b.h) { h += '<h2 style="' + H2 + '">' + esc(b.h) + '</h2>'; t += b.h.toUpperCase() + '\n'; }
    if (b.p) { h += '<p style="' + P + '">' + esc(b.p) + '</p>'; t += b.p + '\n\n'; }
    if (b.kv) {
      h += '<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#3c4043">';
      b.kv.forEach(function (r) {
        var v = /^https?:\/\//.test(r[1]) ? '<a href="' + esc(r[1]) + '" style="' + A + '">' + esc(r[1].replace(/^https?:\/\//, '')) + '</a>' : esc(r[1]);
        var mono = r[0].indexOf('DID') > -1 ? ';font-family:Consolas,Menlo,monospace;font-size:13px;word-break:break-all' : '';
        h += '<tr><td style="padding:3px 16px 3px 0;vertical-align:top;color:#5f6368;white-space:nowrap">' + esc(r[0]) + '</td><td style="padding:3px 0;vertical-align:top' + mono + '">' + v + '</td></tr>';
        t += '- ' + r[0] + ': ' + r[1] + '\n';
      });
      h += '</table>'; t += '\n';
    }
    if (b.items) {
      h += '<ul style="margin:0 0 16px;padding-left:20px">';
      b.items.forEach(function (it) { h += '<li style="' + LI + '"><b style="color:#202124">' + esc(it[0]) + ':</b> ' + esc(it[1]) + '</li>'; t += '- ' + it[0] + ': ' + it[1] + '\n'; });
      h += '</ul>'; t += '\n';
    }
    if (b.after) { h += '<p style="' + P + '">' + esc(b.after) + '</p>'; t += b.after + '\n'; }
    if (b.link) { h += '<p style="' + P + '"><a href="' + esc(b.link[1]) + '" style="' + A + '">' + esc(b.link[0]) + ' &rarr;</a></p>'; t += b.link[0] + ': ' + b.link[1] + '\n\n'; }
  });
  h += '<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:8px 0 28px"><tr><td style="border-radius:6px;background:#5b21b6"><a href="https://milanlife.in" style="display:inline-block;padding:12px 26px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;' + F + '">Open MILAN</a></td></tr></table>';
  h += '<p style="' + P + '">Warm regards,<br><b style="color:#202124">Team MILAN</b><br><a href="https://milanlife.in" style="' + A + '">milanlife.in</a></p>';
  h += '<hr style="border:0;border-top:1px solid #e0e0e0;margin:24px 0 16px">';
  h += '<p style="margin:0;font-size:12px;line-height:1.6;color:#80868b">You are receiving this email because an account was created on milanlife.in with this address.<br>MILAN &middot; Lucknow, India &middot; <a href="mailto:support@milanlife.in" style="color:#80868b">support@milanlife.in</a></p>';
  h += '</div></body></html>';
  t += 'Open MILAN: https://milanlife.in\n\nWarm regards,\nTeam MILAN\nhttps://milanlife.in\n\n--\nYou are receiving this email because an account was created on milanlife.in with this address.\nMILAN - Lucknow, India - support@milanlife.in\n';
  return { subject: subject, html: h, text: t };
}

var transport = null;
async function send(u) {
  if (!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)) throw new Error('SMTP not configured');
  var port = Number(process.env.SMTP_PORT || 587);
  if (!transport) transport = require('nodemailer').createTransport({ host: process.env.SMTP_HOST, port: port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
  var m = milanWelcomeV2(u);
  await transport.sendMail({ from: from(), to: u.email, replyTo: 'support@milanlife.in', subject: m.subject, text: m.text, html: m.html });
}

module.exports = { build: build, send: send, loadEnv: loadEnv, mask: mask };

if (require.main === module) {
  loadEnv();
  var dry = process.argv.indexOf('--dry') > -1, raw = '';
  process.stdin.on('data', function (c) { raw += c; });
  process.stdin.on('end', async function () {
    var list = [];
    try { list = JSON.parse(raw || '[]'); } catch (e) { console.log('FAIL - - bad input json'); process.exit(2); }
    var ok = 0, bad = 0;
    for (var i = 0; i < list.length; i++) {
      var u = list[i], id = u.id == null || u.id === '' ? '-' : String(u.id);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(u.email || ''))) { console.log('FAIL ' + id + ' ' + mask(u.email) + ' invalid-email'); bad++; continue; }
      if (dry) { console.log('DRY ' + id + ' ' + mask(u.email)); continue; }
      try { await send(u); console.log('SENT ' + id + ' ' + mask(u.email)); ok++; }
      catch (e) { console.log('FAIL ' + id + ' ' + mask(u.email) + ' ' + String(e && e.message || e).replace(/\s+/g, ' ').slice(0, 120)); bad++; }
      if (i < list.length - 1) await new Promise(function (r) { setTimeout(r, 1200); });
    }
    if (!dry) console.log('DONE sent=' + ok + ' failed=' + bad);
    process.exit(bad && !ok ? 1 : 0);
  });
}

/* MILAN-WELCOME-V2 (14 Dec 2026): professional welcome email - no personal names, download via milanlife.in */
function milanWelcomeV2(u) {
  var F = "font-family:Roboto,'Segoe UI',Arial,Helvetica,sans-serif";
  function H2(t) { return '<h2 style="margin:30px 0 10px;font-size:17px;font-weight:600;line-height:1.4;color:#202124">' + t + '</h2>'; }
  function P(t) { return '<p style="margin:0 0 14px;font-size:15px;line-height:1.65;color:#3c4043">' + t + '</p>'; }
  function LIST(tag, a) { return '<' + tag + ' style="margin:0 0 14px;padding-left:22px;font-size:15px;line-height:1.7;color:#3c4043">' + a.map(function (x) { return '<li style="margin:0 0 6px">' + x + '</li>'; }).join("") + '</' + tag + '>'; }
  function BOX(t, d) { return '<div style="margin:0 0 12px;padding:14px 16px;border:1px solid #e8eaed;border-radius:8px;background:#fafafa"><div style="margin:0 0 4px;font-size:15px;font-weight:600;color:#202124">' + t + '</div><div style="font-size:14px;line-height:1.6;color:#5f6368">' + d + '</div></div>'; }
  var space = "A dedicated Decentralized Web Node (DWN) that stores your posts, photos, videos, stories and messages. It is separate from every other user's space, and its storage is allocated to you alone.";
  var ident = "A Decentralized Identifier (DID) that represents you across MILAN. It is how other members recognise you and how your content is linked to you, without relying on a profile held in a shared corporate database.";
  var means = [["Ownership", "your content lives in your own space, not in a common pool of user data"], ["Privacy", "your data is not sold, and it is not used to target you with advertising"], ["Direct communication", "messages travel from your space to the recipient's space"], ["Control", "you decide what you share, and you can remove your posts and stories at any time"], ["Fair storage", "every account starts with 1.5 GB of personal storage at no cost"]];
  var can = ["Share posts, photos and videos with the people who matter to you", "Publish stories that remain visible for 24 hours", "Watch and share Reels", "Send private messages", "Use MILAN AI to write captions and translate posts into more than 100 languages", "Add music and videos to your posts"];
  var steps = ["Sign in with your email address and password", "Add a profile photo so people can recognise you", "Find people you know and share your first story"];
  var install = "If your phone asks for permission during installation, allow it for your browser. This is a standard step for apps distributed outside the Play Store. Once installed, all future updates are delivered automatically within the app.";
  var html = '<!doctype html><html><body style="margin:0;padding:0;background:#ffffff"><div style="max-width:560px;margin:0 auto;padding:32px 20px;' + F + ';color:#202124">'
    + '<div style="font-size:20px;font-weight:700;letter-spacing:.18em;color:#5b21b6">MILAN</div>'
    + '<h1 style="margin:28px 0 12px;font-size:24px;font-weight:600;line-height:1.3;color:#202124">Welcome to MILAN</h1>'
    + P("Your MILAN account has been created successfully. This email explains how MILAN works, what makes it different, and how to get started.")
    + H2("A different foundation for social networking")
    + P("Most social platforms store everything their users create in one central database owned by the company. MILAN is built on a decentralized architecture designed to put ownership back with you.")
    + P("When your account was created, MILAN set up two things exclusively for you:")
    + BOX("Your personal data space", space) + BOX("Your digital identity", ident)
    + H2("What this means for you") + LIST("ul", means.map(function (m) { return '<b style="color:#202124">' + m[0] + ':</b> ' + m[1]; }))
    + H2("What you can do with MILAN") + LIST("ul", can)
    + H2("Get the Android app")
    + '<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:4px 0 16px"><tr><td style="border-radius:6px;background:#5b21b6"><a href="https://milanlife.in" style="display:inline-block;padding:13px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;' + F + '">Download MILAN</a></td></tr></table>'
    + P(install)
    + H2("Recommended next steps") + LIST("ol", steps)
    + H2("Need help?") + P("Reply to this email and our support team will get back to you.")
    + '<p style="margin:24px 0 28px;font-size:15px;color:#202124">The MILAN Team</p>'
    + '<hr style="border:0;border-top:1px solid #e0e0e0;margin:0 0 16px">'
    + '<p style="margin:0;font-size:12px;line-height:1.6;color:#80868b">You received this email because a MILAN account was created using this email address. If you did not create this account, please reply to this email so we can secure it.<br>MILAN &middot; <a href="https://milanlife.in" style="color:#80868b">milanlife.in</a></p>'
    + '</div></body></html>';
  var text = "Welcome to MILAN\n\nYour MILAN account has been created successfully. This email explains how MILAN works, what makes it different, and how to get started.\n\n"
    + "A DIFFERENT FOUNDATION FOR SOCIAL NETWORKING\n\nMost social platforms store everything their users create in one central database owned by the company. MILAN is built on a decentralized architecture designed to put ownership back with you.\n\nWhen your account was created, MILAN set up two things exclusively for you:\n\n"
    + "Your personal data space\n" + space + "\n\nYour digital identity\n" + ident + "\n\n"
    + "WHAT THIS MEANS FOR YOU\n\n" + means.map(function (m) { return "- " + m[0] + ": " + m[1]; }).join("\n") + "\n\n"
    + "WHAT YOU CAN DO WITH MILAN\n\n" + can.map(function (x) { return "- " + x; }).join("\n") + "\n\n"
    + "GET THE ANDROID APP\n\nDownload MILAN from https://milanlife.in\n\n" + install + "\n\n"
    + "RECOMMENDED NEXT STEPS\n\n" + steps.map(function (x, i) { return (i + 1) + ". " + x; }).join("\n") + "\n\n"
    + "NEED HELP?\nReply to this email and our support team will get back to you.\n\nThe MILAN Team\n\n--\nYou received this email because a MILAN account was created using this email address. If you did not create this account, please reply to this email so we can secure it.\nMILAN - milanlife.in";
  return { subject: "Welcome to MILAN: your account is ready", text: text, html: html };
}
