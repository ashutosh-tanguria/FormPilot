import sys,gi
gi.require_version('Gdk','3.0')
from gi.repository import Gdk
w=Gdk.get_default_root_window()
Gdk.pixbuf_get_from_window(w,0,0,1290,910).savev('docs/evidence/firefox-'+sys.argv[1]+'.png','png',[],[])
