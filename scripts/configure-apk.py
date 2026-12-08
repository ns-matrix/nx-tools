import os,json,re,base64, pathlib, urllib.parse, struct
c=json.loads(os.environ['CONFIG'])
assert re.fullmatch(r'apk-[a-f0-9-]{36}',c['id'])
assert re.fullmatch(r'[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+',c['pkg'])
assert re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+',c['version'])
major, minor, patch = map(int, c['version'].split('.'))
assert major <= 1000 and minor < 1000 and patch < 1000
version_code = max(1, major*1000000 + minor*1000 + patch)
assert re.fullmatch(r'#[a-fA-F0-9]{6}',c['color'])
assert 0<len(c['name'])<=40 and re.fullmatch(r'[\w .-]+',c['name'])
u=urllib.parse.urlsplit(c['url'])
assert u.scheme=='https' and u.hostname and not u.username and not u.password and not any(ord(x)<32 for x in c['url'])
assert len(c['url'])<=2048
if c.get('icon'):
    b=base64.b64decode(c['icon'],validate=True)
    assert len(b)<45000 and b[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',b[16:24])==(128,128)
    p=pathlib.Path('android/app/src/main/res/drawable')
    (p/'logo.xml').unlink()
    (p/'logo.png').write_bytes(b)
with open(os.environ['GITHUB_ENV'],'a') as f:
    for key,field in [('NX_ID','id'),('NX_NAME','name'),('NX_HOME_URL','url'),('NX_PACKAGE','pkg'),('NX_VERSION','version'),('NX_COLOR','color')]:
        f.write(key+'='+c[field]+'\n')
    f.write('NX_VERSION_CODE=' + str(version_code) + '\\n')
