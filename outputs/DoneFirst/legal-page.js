'use strict';
// Legal documents are reviewed plain text, never executable HTML.
const escapeHtml=text=>String(text).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
function legalPage(title,text){
  return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escapeHtml(title)+' | DoneFirst</title><style>body{font:1rem/1.65 system-ui,sans-serif;color:#173a34;background:#f4f8f6;margin:0;padding:clamp(12px,4vw,32px)}main{max-width:760px;margin:auto;background:white;padding:clamp(18px,5vw,36px);border-radius:18px}h1{line-height:1.2;margin:0 0 24px;font-size:1.8rem}.notice{white-space:pre-wrap;overflow-wrap:anywhere}nav{display:flex;gap:1rem;flex-wrap:wrap;margin-bottom:24px}a{color:#005f4b;text-decoration:underline}a:focus-visible{outline:3px solid #005f4b;outline-offset:3px}</style></head><body><main><nav aria-label="DoneFirst legal documents"><a href="/">DoneFirst home</a><a href="/privacy">Privacy notice</a><a href="/terms">Terms of use</a></nav><article><h1>'+escapeHtml(title)+'</h1><div class="notice">'+escapeHtml(text)+'</div></article></main></body></html>';
}
module.exports={legalPage};
