"""Preflight guard for Courtier du coin's 234 presentation pages.
Run BEFORE every generated-page/deployment package is accepted. This tool makes no writes.
The approval file is a reviewed manifest, not auto-updated by the validator.
"""
import argparse, hashlib, json, pathlib, re, sys
VIDEO=re.compile(r'<video\b[^>]*>.*?</video\s*>',re.I|re.S)
ANCHOR=re.compile(r'<a\b[^>]*>.*?</a\s*>',re.I|re.S)
TRACK=re.compile(r'<track\b[^>]*>',re.I|re.S)
ATTR=re.compile(r'\s+([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([^\s>]+)))?')
def attr(tag,k):
 for m in ATTR.finditer(tag):
  if m.group(1).lower()==k.lower():return next((v for v in m.groups()[1:] if v is not None),'')
 return None
def hero(v):
 return bool(re.search('sector-hero__video|data-sector-hero-video',v.split('>',1)[0],re.I))
def sha(text):return hashlib.sha256(text.encode('utf-8')).hexdigest()
def parse(s):
 videos=VIDEO.findall(s)
 presentation=[v for v in videos if not hero(v)]
 if len(presentation)!=1:raise ValueError('Exactly one presentation video required')
 v=presentation[0];tag=v.split('>',1)[0]+'>'
 sources=[attr(t,'src') for t in re.findall(r'<source\b[^>]*>',v,re.I)]
 if attr(tag,'src'):sources.insert(0,attr(tag,'src'))
 if not sources or any(x is None for x in sources):raise ValueError('Missing MP4 source')
 links=[]
 for a in ANCHOR.findall(s):
  t=a.split('>',1)[0]+'>'
  h=attr(t,'href') or ''
  links.append((h,attr(t,'class') or '',bool(attr(t,'download') is not None)))
 return dict(video_sources=sources,poster=attr(tag,'poster'),heroes=[sha(x) for x in videos if hero(x)],links=links,tracks=[(attr(x,'kind') or '',attr(x,'src'),attr(x,'srclang'),attr(x,'default') is not None) for x in TRACK.findall(v)],controls=attr(tag,'controls') is not None,tokens=(attr(tag,'controlsList') or '').lower().split(),autoplay=attr(tag,'autoplay') is not None,loop=attr(tag,'loop') is not None,muted=attr(tag,'muted') is not None)
def media_link(h):return bool(re.search(r'\.(?:mp4|vtt)(?:[?#]|$)',h,re.I))
def credit_link(h):return bool(re.search(r'/credits\.html(?:[?#]|$)',h,re.I))
def validate(root,approval,exact=False,credits_root=None):
 errs=[];n=0
 for rel,expected in approval['pages'].items():
  try:
   path=(root/rel).resolve()
   if not path.is_relative_to(root) or not path.is_file():raise ValueError('Missing/invalid path')
   raw=path.read_bytes();s=raw.decode('utf-8');actual=parse(s)
   if exact and hashlib.sha256(raw).hexdigest()!=expected['approved_html_sha256']:raise ValueError('HTML SHA differs from current production baseline')
   # Changing approved video or poster requires separate proof of correct file and deliberate manifest update.
   for k in ('video_sources','poster','heroes'):
    if actual[k]!=expected[k]:raise ValueError(k+' differs from approval')
   if not actual['controls']:raise ValueError('Presentation controls attribute missing')
   if 'nodownload' not in actual['tokens']:raise ValueError('nodownload missing')
   if 'nofullscreen' in actual['tokens']:raise ValueError('Fullscreen disabled')
   if any(actual[k] for k in ('autoplay','loop','muted')):raise ValueError('Unrequested presentation autoplay/loop/mute')
   if any(media_link(h) for h,_,_ in actual['links']):raise ValueError('Direct MP4/VTT link reintroduced')
   credits=[h for h,_,_ in actual['links'] if credit_link(h)]
   if credits!=expected['allowed_media_credit_links']:raise ValueError('Media-credit links missing or reintroduced')
   # The approved 234 presentations all have a single burned-in caption layer.
   # Future non-burned footage must be approved explicitly with its authentic language-correct VTT and one default cue.
   tracks=[tr for tr in actual['tracks'] if tr[0].lower() in ('captions','subtitles')]
   if expected['caption_mode']=='burned':
    if tracks:raise ValueError('Duplicate native caption layer reintroduced')
   elif expected['caption_mode']=='native':
    if tracks!=[tuple(expected['approved_native_track'])]:raise ValueError('Caption approval mismatch')
    if not tracks[0][3]:raise ValueError('Approved native captions not default')
   else:raise ValueError('Unknown caption mode; inspect real video before approval')
   if expected.get('required_attribution'):
    needle=expected['required_attribution']['footer_link']
    # Footer proof guards placement, not just mere URL existence.
    if not re.search(r'<footer\b[^>]*>.*?<p class="video-photo-attribution"><a href="'+re.escape(needle)+r'">[^<]+</a></p>\s*</footer>',s,re.I|re.S):raise ValueError('Required Rosemont photo attribution missing from footer')
    credit_root=(credits_root or root).resolve()
    credit_path=(credit_root/needle.lstrip('/')).resolve()
    if not credit_path.is_relative_to(credit_root) or not credit_path.is_file():raise ValueError('Required attribution file absent in approved assets')
    if hashlib.sha256(credit_path.read_bytes()).hexdigest()!=expected['required_attribution']['credit_sha256']:raise ValueError('Required attribution file SHA differs from verified license record')
   if [h for h,_,_ in actual['links'] if re.search(r'\.pdf(?:[?#]|$)',h,re.I)]!=expected['pdf_links']:raise ValueError('PDF links differ from reviewed baseline')
   n+=1
  except Exception as e:errs.append({'path':rel,'error':str(e)})
 return {'passed':n,'expected':len(approval['pages']),'errors':errs,'status':'PASS' if not errs and n==234 else 'FAIL'}
def main():
 parser=argparse.ArgumentParser()
 parser.add_argument('--root',required=True,type=pathlib.Path)
 parser.add_argument('--approval',type=pathlib.Path,default=pathlib.Path(__file__).with_name('approved_video_ux.json'))
 parser.add_argument('--credits-root',type=pathlib.Path,help='Root holding the exact published attribution assets, if separate from HTML package.')
 parser.add_argument('--exact',action='store_true',help='Require current approved HTML SHA, useful for production backup verification.')
 a=parser.parse_args();approval=json.loads(a.approval.read_text(encoding='utf-8'))
 result=validate(a.root.resolve(),approval,a.exact,a.credits_root)
 print(json.dumps(result,ensure_ascii=False,indent=2))
 sys.exit(0 if result['status']=='PASS' else 1)
if __name__=='__main__':main()
