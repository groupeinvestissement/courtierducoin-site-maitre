import pathlib,tempfile,json,re
import validate_video_ux as v

def run_negative_tests(root_source, approval):
 tests={}
 p='ahuntsic-cartierville/04m44/index.html';rose='en/rosemont-la-petite-patrie/04m44/index.html'
 def check(name,rel,mutate,expected):
  with tempfile.TemporaryDirectory(prefix='guard-test-',) as tmp:
   root=pathlib.Path(tmp);dest=root/rel;dest.parent.mkdir(parents=True,exist_ok=True)
   s=(root_source/rel).read_text(encoding='utf-8')
   t=mutate(s);assert t!=s,name
   dest.write_text(t,encoding='utf-8')
   out=v.validate(root.resolve(),{'pages':{rel:approval['pages'][rel]}},False,root_source)
   assert len(out['errors'])==1 and expected in out['errors'][0]['error'],(name,out)
   tests[name]=out['errors'][0]['error']
 check('reintroduced_download',p,lambda s:s.replace('</body>','<a href="/fake.mp4" download>Download</a></body>',1),'Direct MP4/VTT')
 check('reintroduced_duplicate_track',p,lambda s:s.replace('</video>','<track kind="captions" src="/fake.vtt" srclang="fr" default></video>',1) if '<video class="sector-hero__video"' not in s else s.replace('</video>','</video>',1).replace('</video></div>','<track kind="captions" src="/fake.vtt" srclang="fr" default></video></div>',1),'Duplicate native caption')
 check('nodownload_removed',p,lambda s:s.replace('controlsList="nodownload"','',1),'nodownload missing')
 check('stale_ahuntsic_video',p,lambda s:s.replace('20261223-fr-2325ddb91c65','20261125-fr-7a0dc76c74'),'video_sources differs')
 check('fullscreen_disabled',p,lambda s:s.replace('controlsList="nodownload"','controlsList="nodownload nofullscreen"',1),'Fullscreen disabled')
 check('rose_attribution_removed',rose,lambda s:re.sub(r'<p class="video-photo-attribution">.*?</p>','',s,count=1),'Media-credit links')
 check('credits_link_moved',rose,lambda s:re.sub(r'<p class="video-photo-attribution">.*?</p>','',s,count=1).replace('</body>',re.search(r'<p class="video-photo-attribution">.*?</p>',s).group()+'</body>',1),'Required Rosemont')
 check('nonvideo_pdf_changed','universelle/04m44/index.html',lambda s:re.sub(r'(href="[^"]+\.pdf)"',r'\1?changed=1"',s,count=1),'PDF links differ')
 with tempfile.TemporaryDirectory(prefix='guard-license-',) as tmp:
  root=pathlib.Path(tmp);dest=root/rose;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes((root_source/rose).read_bytes())
  link=approval['pages'][rose]['required_attribution']['footer_link'];credit=root/link.lstrip('/');credit.parent.mkdir(parents=True,exist_ok=True);credit.write_text('invalid license record',encoding='utf-8')
  out=v.validate(root.resolve(),{'pages':{rose:approval['pages'][rose]}},False,root)
  assert len(out['errors'])==1 and 'SHA differs' in out['errors'][0]['error'],out
  tests['attribution_file_changed']=out['errors'][0]['error']
 return tests
