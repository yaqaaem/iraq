#!/usr/bin/env python3
"""IraqYar safe ZIP deployer, Python 3.8+. Run only from shell/cron, outside public_html."""
import argparse
import datetime as dt
import fcntl
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import stat
import sys
import tempfile
import time
import zipfile

DEFAULT_ROOT = Path.home() / 'domains/emam.my/public_html'
REQUIRED = {'index.html', '.htaccess', 'robots.txt', 'sitemap.xml', 'sw.js',
            '404.html', 'api/health.php', 'data/rates.seed.json'}
MAX_BYTES = 500 * 1024 * 1024
WORKBOX = re.compile(r'workbox-[0-9a-f]{8,64}\.js$', re.I)
OLD_ASSET = re.compile(r'.+[-.][A-Za-z0-9_-]{8,}\.(?:js|css|woff2?|png|webp|svg|jpg|jpeg|avif)$')
OLD_PAGE = re.compile(r'p/(?:services/\d+|dossiers/[A-Za-z0-9_-]+)\.html$')

def die(msg):
    raise RuntimeError(msg)

def digest(p):
    h = hashlib.sha256()
    with p.open('rb') as f:
        for chunk in iter(lambda: f.read(1024*1024), b''):
            h.update(chunk)
    return h.hexdigest()

def atomic_json(path, obj):
    fd, tmp = tempfile.mkstemp(prefix='.journal-', dir=str(path.parent))
    try:
        with os.fdopen(fd, 'w', encoding='utf-8') as f:
            json.dump(obj, f, ensure_ascii=False, indent=2)
            f.flush(); os.fsync(f.fileno())
        os.replace(tmp, path)
    finally:
        if os.path.exists(tmp): os.unlink(tmp)

def read_json(path, default=None):
    if not path.exists(): return default
    return json.loads(path.read_text(encoding='utf-8'))

def protected(rel):
    p = PurePosixPath(rel)
    low = rel.lower()
    if p.parts[0].lower() in {'.well-known', 'cron', 'iraqyar-private', 'logs', 'cgi-bin'}:
        return True
    if low.startswith('api/_private/') or low.startswith('api/storage/') and low not in {'api/storage/.htaccess','api/storage/index.php'}:
        return True
    if low in {'data/rates.json','data/rates-history.json','data/flights.json','data/flight-deals.json','data/flights-cache.json'}:
        return True
    if low.startswith('data/') and re.search(r'(?:history|cache|runtime|live|backup|\.sqlite|\.db)(?:[._/-]|$)', low):
        return True
    if re.fullmatch(r'google[^/]*\.html', p.name, re.I): return True
    if p.name.lower() == 'config.php' or p.name.lower().startswith('.env'): return True
    if p.suffix.lower() in {'.sqlite','.sqlite3','.db','.log','.bak','.sql','.lock','.secret','.zip','.tar','.gz'}: return True
    return False

def checked_rel(raw):
    if not raw or '\\' in raw or '\x00' in raw or raw.startswith('/') or re.match(r'^[A-Za-z]:', raw):
        die('Unsafe ZIP path: ' + repr(raw))
    parts = raw.rstrip('/').split('/')
    if any(x in ('', '.', '..') for x in parts): die('Unsafe path: ' + raw)
    return '/'.join(parts)

def inside(root, rel):
    rel = checked_rel(rel)
    p = root.joinpath(*rel.split('/'))
    for c in [p, *p.parents]:
        if c == root: break
        if c.is_symlink(): die('Symlink not allowed in target: ' + str(c))
        if c != p and c.exists() and not c.is_dir(): die('Parent is not a directory: ' + str(c))
    if p.exists() and not p.is_file(): die('Target is not a regular file: ' + str(p))
    return p

def archive_manifest(zip_path, stage=None):
    files = {}
    total = 0
    with zipfile.ZipFile(zip_path) as z:
        for member in z.infolist():
            rel = checked_rel(member.filename)
            mode = (member.external_attr >> 16) & 0xffff
            kind = stat.S_IFMT(mode)
            if kind not in (0, stat.S_IFREG, stat.S_IFDIR):
                die('ZIP contains a non-regular entry: ' + rel)
            if member.is_dir(): continue
            if kind == stat.S_IFDIR: die('Bad ZIP directory: ' + rel)
            if rel in files: die('Duplicate ZIP path: ' + rel)
            if protected(rel): die('Package contains protected file: ' + rel)
            total += member.file_size
            if total > MAX_BYTES: die('Uncompressed ZIP exceeds safety limit')
            h = hashlib.sha256()
            target = None
            if stage:
                target = inside(stage, rel)
                target.parent.mkdir(parents=True, exist_ok=True)
            with z.open(member) as src:
                out = target.open('xb') if target else None
                try:
                    for chunk in iter(lambda: src.read(1024*1024), b''):
                        h.update(chunk)
                        if out: out.write(chunk)
                finally:
                    if out: out.close()
            files[rel] = h.hexdigest()
    missing = REQUIRED - files.keys()
    if missing: die('Not a complete IraqYar SEO release; missing: ' + ', '.join(sorted(missing)))
    if not any(x.startswith('assets/') for x in files): die('Package lacks assets/')
    return files

def checksum(zip_path, sha_file, mandatory):
    actual = digest(zip_path)
    if not sha_file.exists():
        if mandatory: die('SHA-256 sidecar required for apply: ' + str(sha_file))
        print('WARNING: no SHA-256 sidecar; preview only.')
    else:
        expected = sha_file.read_text(encoding='utf-8').split()[0].lower()
        if not re.fullmatch(r'[0-9a-f]{64}', expected) or expected != actual:
            die('SHA-256 mismatch')
    return actual

def safe_copy(src, dest):
    # Apache must be able to traverse newly installed public directories even
    # though the process umask is intentionally private for journals/backups.
    missing=[]
    parent=dest.parent
    while not parent.exists():
        missing.append(parent); parent=parent.parent
    for directory in reversed(missing):
        directory.mkdir(mode=0o755)
        directory.chmod(0o755)
    fd, tmp = tempfile.mkstemp(prefix='.iraqyar-', dir=str(dest.parent))
    os.close(fd)
    try:
        shutil.copyfile(src, tmp)
        mode = stat.S_IMODE(dest.stat().st_mode) if dest.exists() else 0o644
        os.chmod(tmp, mode & 0o777)
        os.replace(tmp, dest)
    finally:
        if os.path.exists(tmp): os.unlink(tmp)

def safe_cleanup(rel, old, new, root, cutoff, htaccess, retired):
    if rel in new or protected(rel): return False
    p = inside(root, rel)
    if not p.is_file(): return False
    # Retain old hashed JS/CSS/font files for old PWA/browser clients.
    if WORKBOX.fullmatch(rel) or (rel.startswith('assets/') and OLD_ASSET.fullmatch(PurePosixPath(rel).name)):
        # Only previously managed assets (or exact Workbox roots) can be quarantined.
        return (rel in old or WORKBOX.fullmatch(rel)) and retired.get(rel, float('inf')) <= cutoff and (rel not in old or digest(p) == old[rel])
    if rel in old and OLD_PAGE.fullmatch(rel) and digest(p) == old[rel]:
        # Only exact old legacy redirect routes, with a rule in the new .htaccess.
        for line in htaccess.splitlines():
            parts = line.strip().split()
            if len(parts) >= 4 and parts[0] == 'RewriteRule' and 'R=301' in parts[-1]:
                pattern = parts[1]
                if pattern.startswith('^') and pattern.endswith('$') and pattern[1:-1].replace(r'\.', '.').replace(r'\-', '-') == rel:
                    return True
        return False
    # Other old paths might be intentionally retained or locally maintained.
    # Never remove them automatically, even if absent from the new release.
    return False

def collect_plan(root, stage, old, new, cutoff, retired):
    changes = []
    for rel, sha in sorted(new.items()):
        dest = inside(root, rel)
        if not dest.exists(): changes.append({'path':rel,'action':'create','before':None,'after':sha})
        else:
            before = digest(dest)
            if before != sha: changes.append({'path':rel,'action':'replace','before':before,'after':sha})
    htaccess = (stage/'.htaccess').read_text(encoding='utf-8')
    candidates = set(old) | {p.name for p in root.iterdir() if WORKBOX.fullmatch(p.name) and p.is_file() and not p.is_symlink()}
    deferred = []
    for rel in sorted(candidates - new.keys()):
        if protected(rel): continue
        dest = inside(root, rel)
        if not dest.is_file(): continue
        if safe_cleanup(rel, old, new, root, cutoff, htaccess, retired):
            changes.append({'path':rel,'action':'quarantine','before':digest(dest),'after':None})
        else:
            deferred.append(rel)
    return changes, deferred

def rollback(root, tx, journal, manifest_path):
    # Preflight all operations to avoid overwriting manual edits/newer releases.
    for e in journal['entries']:
        if e['state'] == 'pending': continue
        p = inside(root, e['path'])
        actual = digest(p) if p.is_file() else None
        if actual not in {e['before'], e['after']}:
            die('Rollback conflict; file changed outside transaction: ' + e['path'])
        if e['before'] is not None:
            b = inside(tx/'original', e['path'])
            if not b.is_file() or digest(b) != e['before']: die('Backup missing/corrupt: ' + e['path'])
    for e in reversed(journal['entries']):
        if e['state'] == 'pending': continue
        p = inside(root,e['path'])
        if e['before'] is None:
            if p.exists(): p.unlink()
        else:
            if not p.exists() or digest(p) != e['before']:
                safe_copy(inside(tx/'original',e['path']),p)
        e['state']='rolled_back'
        atomic_json(tx/'journal.json',journal)
    atomic_json(manifest_path, journal['manifest_before'])
    atomic_json(manifest_path.parent/'retired.json', journal.get('retired_before',{}))
    journal['status']='rolled_back'
    atomic_json(tx/'journal.json',journal)

def apply(root, state, stage, new, old, changes, package_sha, retired):
    manifest_path = state/'manifest.json'
    transaction = dt.datetime.now(dt.timezone.utc).strftime('%Y%m%dT%H%M%SZ')+'-'+package_sha[:8]+'-'+str(os.getpid())
    tx = state/'transactions'/transaction
    tx.mkdir(parents=True, mode=0o700)
    (tx/'original').mkdir(mode=0o700)
    journal = {'root':str(root),'status':'in_progress','package_sha256':package_sha,
               'manifest_before':old,'retired_before':read_json(state/'retired.json',{}),'entries':[dict(e,state='pending') for e in changes]}
    atomic_json(tx/'journal.json', journal)
    print('TRANSACTION:',transaction,flush=True)
    try:
        # Prepare every backup before changing any live file.
        for e in journal['entries']:
            dest = inside(root,e['path'])
            actual = digest(dest) if dest.exists() else None
            if actual != e['before']: die('File changed during planning: '+e['path'])
            if actual is not None:
                backup = inside(tx/'original',e['path'])
                backup.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(dest,backup)
                if digest(backup) != actual: die('Backup verification failed: '+e['path'])
        # Install assets first, then pages; switch root HTML/SW last.
        priority = lambda e: (3 if e['action']=='quarantine' else 2 if e['path'] in {'index.html','sw.js','.htaccess'} else 1 if e['path'].endswith('.html') else 0, e['path'])
        journal['entries'].sort(key=priority)
        atomic_json(tx/'journal.json',journal)
        for e in journal['entries']:
            dest = inside(root,e['path'])
            actual = digest(dest) if dest.exists() else None
            if actual != e['before']: die('File changed during deployment: '+e['path'])
            e['state']='started'; atomic_json(tx/'journal.json',journal)
            if e['action']=='quarantine':
                dest.unlink()  # verified backup remains outside webroot
            else:
                safe_copy(inside(stage,e['path']),dest)
                if digest(dest) != e['after']: die('Installed file hash mismatch: '+e['path'])
            e['state']='done'; atomic_json(tx/'journal.json',journal)
        # Keep prior ownership for deferred old files, so a later run can quarantine them.
        merged = {k:v for k,v in old.items() if not protected(k)}
        merged.update(new)
        for e in changes:
            if e['action']=='quarantine': merged.pop(e['path'],None)
        atomic_json(manifest_path,merged)
        atomic_json(state/'retired.json',retired)
        journal['status']='committed'; atomic_json(tx/'journal.json',journal)
    except BaseException:
        print('Deployment failed; attempting transaction rollback.',file=sys.stderr)
        rollback(root,tx,journal,manifest_path)
        raise
    print('SUCCESS. Rollback transaction:',transaction)

def main():
    os.umask(0o077)
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('mode',choices=['plan','apply','rollback'])
    ap.add_argument('--root',type=Path,default=DEFAULT_ROOT)
    ap.add_argument('--zip',type=Path)
    ap.add_argument('--sha256',type=Path)
    ap.add_argument('--previous',type=Path,help='Optional prior trusted public_html.zip for first cleanup')
    ap.add_argument('--state',type=Path,help='Private directory outside public_html (default: sibling iraqyar-deploy-state)')
    ap.add_argument('--grace-days',type=int,default=7)
    ap.add_argument('--transaction')
    a=ap.parse_args()
    root = a.root.absolute()
    if not root.is_dir() or root.is_symlink() or root.resolve()!=root or root.name!='public_html':
        die('Root must be an existing real public_html directory')
    if not (root/'index.html').is_file() or not (root/'api').is_dir():
        die('Root does not resemble installed IraqYar')
    state=(a.state or root.parent/'iraqyar-deploy-state').absolute()
    if state==root or root in state.parents or state in root.parents or state.resolve()!=state:
        die('State directory must be private, outside public_html and not a symlink/ancestor')
    state.mkdir(parents=True,exist_ok=True,mode=0o700)
    if state.stat().st_mode & 0o077: die('State directory must have permissions 0700')
    with (state/'deploy.lock').open('a') as lock:
        fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
        manifest_path=state/'manifest.json'
        old=read_json(manifest_path,{})
        txs=state/'transactions'
        if a.mode=='rollback':
            if not a.transaction or not re.fullmatch(r'[0-9]{8}T[0-9]{6}Z-[0-9a-f]{8}-[0-9]+',a.transaction):
                die('Specify transaction ID printed by apply')
            tx=txs/a.transaction
            journal=read_json(tx/'journal.json')
            if not journal or journal['root']!=str(root) or journal['status']=='rolled_back': die('Unknown or already rolled-back transaction')
            # Only revert the newest committed/in-progress deployment.
            active=[p.name for p in txs.iterdir() if p.is_dir() and (read_json(p/'journal.json',{}) or {}).get('status') in {'committed','in_progress'}]
            if not active or a.transaction!=max(active): die('Rollback only the newest active transaction')
            rollback(root,tx,journal,manifest_path)
            print('ROLLBACK SUCCESS:',a.transaction); return
        if txs.exists():
            for tx in txs.iterdir():
                if tx.is_dir() and (read_json(tx/'journal.json',{}) or {}).get('status')=='in_progress':
                    die('Incomplete transaction; rollback first: '+tx.name)
        if not a.zip or not a.zip.is_file(): die('Specify a trusted --zip outside public_html')
        pack=a.zip.resolve()
        if root in pack.parents: die('Keep ZIP outside public_html')
        if a.grace_days<1: die('Grace period must be at least 1 day')
        sha=checksum(pack,a.sha256 or Path(str(pack)+'.sha256'),a.mode=='apply')
        if a.previous:
            prev=a.previous.resolve()
            if root in prev.parents: die('Keep previous ZIP outside webroot')
            # Previous releases may predate SEO; require valid archive paths, but old package
            # must be an SEO release for this optional mechanism.
            prior=archive_manifest(prev)
            old={**prior,**old}
        with tempfile.TemporaryDirectory(prefix='stage-',dir=state) as temp:
            stage=Path(temp)
            new=archive_manifest(pack,stage)
            retired=read_json(state/'retired.json',{})
            changes,deferred=collect_plan(root,stage,old,new,time.time()-a.grace_days*86400,retired)
            now=time.time()
            retired={k:v for k,v in retired.items() if k not in new}
            for rel in deferred:
                if WORKBOX.fullmatch(rel) or (rel.startswith('assets/') and OLD_ASSET.fullmatch(PurePosixPath(rel).name)):
                    retired.setdefault(rel,now)
            for e in changes:
                if e['action']=='quarantine': retired.pop(e['path'],None)
            counts={k:sum(e['action']==k for e in changes) for k in ('create','replace','quarantine')}
            report={'mode':a.mode,'root':str(root),'zip_sha256':sha,'package_files':len(new),'counts':counts,'changes':changes,'retained_old_managed_files':deferred}
            atomic_json(state/'last-plan.json',report)
            print(json.dumps({'package_files':len(new),**counts,'retained_old_managed_files':len(deferred)},indent=2),flush=True)
            for e in changes: print(e['action'].upper(),e['path'])
            print('Report:',state/'last-plan.json')
            if a.mode=='apply':
                apply(root,state,stage,new,old,changes,sha,retired)
            else:
                print('PREVIEW ONLY: no website files changed.')

if __name__=='__main__':
    try: main()
    except Exception as exc:
        print('ERROR:',exc,file=sys.stderr); sys.exit(1)
