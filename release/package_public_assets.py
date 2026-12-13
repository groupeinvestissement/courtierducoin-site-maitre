"""Build and verify the public media assets of an existing GitHub draft release."""

import argparse
from contextlib import closing
import hashlib
from http.client import HTTPException, HTTPSConnection
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tarfile
from tempfile import TemporaryDirectory
import time
from urllib.parse import quote, urlencode

from verify_site import checked_path


REPOSITORY = 'groupeinvestissement/courtierducoin-site-maitre'
ORIGIN_HOST = 'www.courtierducoin.ca'
API_HOST = 'api.github.com'
UPLOAD_HOST = 'uploads.github.com'
RELEASES = f'/repos/{REPOSITORY}/releases'
MANIFEST = Path(__file__).resolve().with_name('public-files.json')
BUNDLES = tuple(f'public-assets-{number:02}.tar' for number in range(1, 13))
MEDIA_SUFFIXES = frozenset({'.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg', '.ico', '.pdf', '.mp4', '.webm', '.vtt'})
MAX_ASSET_BYTES = 2 * 1024 ** 3
CHUNK = 2 * 1024 ** 2


def enforce_workflow():
    if (os.environ.get('GITHUB_REPOSITORY', '').casefold() != REPOSITORY or
            os.environ.get('GITHUB_REF') != 'refs/heads/main' or
            os.environ.get('GITHUB_EVENT_NAME') != 'workflow_dispatch'):
        raise ValueError('Ce workflow manuel est réservé à main sur le dépôt Courtier du Coin.')
    commit = os.environ.get('GITHUB_SHA', '')
    current = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=MANIFEST.parent.parent, text=True).strip()
    if not re.fullmatch(r'[a-f0-9]{40}', commit) or current != commit:
        raise ValueError('Le checkout doit correspondre exactement au SHA du workflow.')
    return commit


def read_plan(manifest):
    document = json.loads(manifest.read_text(encoding='utf-8-sig'))
    tag = document['asset_release']
    if not isinstance(tag, str) or not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]*', tag):
        raise ValueError('Identifiant asset_release invalide.')
    groups = {bundle: [] for bundle in BUNDLES}
    seen = set()
    for row in document['files']:
        name = row['path']
        member = checked_path(name)
        if name.casefold() in seen:
            raise ValueError(f'Chemin en double dans le manifeste : {name}')
        seen.add(name.casefold())
        if row['storage'] == 'git':
            continue
        if (row['storage'] != 'release' or row.get('bundle') not in groups or
                member.suffix.casefold() not in MEDIA_SUFFIXES):
            raise ValueError(f'Fichier hors des médias publics des douze archives : {name}')
        if not isinstance(row.get('sha256'), str) or not re.fullmatch(r'[a-f0-9]{64}', row['sha256']):
            raise ValueError(f'SHA-256 invalide : {name}')
        if type(row.get('size')) is not int or not 0 < row['size'] < MAX_ASSET_BYTES:
            raise ValueError(f'Taille de média invalide : {name}')
        groups[row['bundle']].append(row)
    for bundle, rows in groups.items():
        if not rows or sum(row['size'] for row in rows) >= MAX_ASSET_BYTES:
            raise ValueError(f'Archive vide ou trop grande pour GitHub : {bundle}')
        rows.sort(key=lambda row: row['path'])
    return tag, groups


def download_verified(row, destination):
    remote_path = '/' + quote(row['path'], safe='/')
    for attempt in range(3):
        try:
            with closing(HTTPSConnection(ORIGIN_HOST, timeout=60)) as connection:
                connection.request('GET', remote_path, headers={
                    'Accept-Encoding': 'identity', 'User-Agent': 'CourtierDuCoin-GitHub-Public-Media/1',
                })
                with connection.getresponse() as response:
                    if response.status >= 500 or response.status == 429:
                        raise OSError(f'HTTP {response.status}')
                    if response.status != 200 or response.getheader('Content-Encoding', 'identity').casefold() != 'identity':
                        raise ValueError(f'{row["path"]} : HTTP {response.status} ou encodage inattendu')
                    length = response.getheader('Content-Length')
                    if length is not None and (not length.isdecimal() or int(length) != row['size']):
                        raise ValueError(f'{row["path"]} : taille HTTP différente du manifeste')
                    digest = hashlib.sha256()
                    received = 0
                    with destination.open('wb') as output:
                        while data := response.read(min(CHUNK, row['size'] - received + 1)):
                            received += len(data)
                            if received > row['size']:
                                raise ValueError(f'{row["path"]} : média plus grand que le manifeste')
                            digest.update(data)
                            output.write(data)
                    if received != row['size'] or digest.hexdigest() != row['sha256']:
                        raise ValueError(f'{row["path"]} : taille ou SHA-256 différent du manifeste')
            return
        except (HTTPException, OSError) as error:
            if attempt == 2:
                raise ValueError(f'{row["path"]} : téléchargement public incomplet ({error})') from error
            time.sleep(2 ** attempt)


def build_bundle(destination, rows, download=download_verified):
    with TemporaryDirectory(prefix='media-member-', dir=destination.parent) as directory:
        member_file = Path(directory) / 'verified-media'
        with tarfile.open(destination, 'w', format=tarfile.PAX_FORMAT) as archive:
            for row in sorted(rows, key=lambda item: item['path']):
                name = checked_path(row['path']).as_posix()
                download(row, member_file)
                entry = tarfile.TarInfo(name)
                entry.size = row['size']
                entry.mode = 0o644
                entry.mtime = 0
                entry.uid = entry.gid = 0
                entry.uname = entry.gname = ''
                with member_file.open('rb') as stream:
                    archive.addfile(entry, stream)
    if destination.stat().st_size >= MAX_ASSET_BYTES:
        raise ValueError(f'{destination.name} dépasse la limite de GitHub après archivage.')


def file_digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


class DraftAssets:
    def __init__(self, token, target_sha, tag):
        if not token:
            raise ValueError('GITHUB_TOKEN requis dans les tâches de dépôt des archives.')
        self.token = token
        self.target_sha = target_sha
        self.tag = tag

    def request(self, host, endpoint, file=None, media_type=None):
        headers = {
            'Authorization': f'Bearer {self.token}', 'Accept': 'application/vnd.github+json',
            'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'CourtierDuCoin-GitHub-Release/1',
        }
        with closing(HTTPSConnection(host, timeout=180)) as connection:
            if file is None:
                connection.request('GET', endpoint, headers=headers)
            else:
                headers.update({'Content-Type': media_type, 'Content-Length': str(file.stat().st_size)})
                with file.open('rb') as stream:
                    connection.request('POST', endpoint, body=stream, headers=headers)
            with connection.getresponse() as response:
                if response.status != (200 if file is None else 201):
                    operation = 'Dépôt de l’archive' if file else 'Lecture de la version GitHub'
                    raise ValueError(f'{operation} : HTTP {response.status}')
                return json.load(response)

    def pages(self, endpoint):
        for page in range(1, 101):
            results = self.request(API_HOST, f'{endpoint}?per_page=100&page={page}')
            if not isinstance(results, list):
                raise ValueError('Réponse GitHub non paginée.')
            yield from results
            if len(results) < 100:
                return
        raise ValueError('Pagination GitHub incomplète.')

    def require_draft(self, release_id=None):
        if release_id is None:
            matches = [release for release in self.pages(RELEASES) if release.get('tag_name') == self.tag]
            if len(matches) != 1:
                raise ValueError(f'Un seul brouillon GitHub existant est requis pour {self.tag}.')
            release = matches[0]
        else:
            release = self.request(API_HOST, f'{RELEASES}/{release_id}')
        if (release.get('tag_name') != self.tag or release.get('draft') is not True or
                release.get('target_commitish') != self.target_sha or type(release.get('id')) is not int or
                (release_id is not None and release.get('id') != release_id)):
            raise ValueError('Le brouillon GitHub doit rester associé au SHA exact de main.')
        return release['id']

    def by_name(self, release_id, name):
        matches = [asset for asset in self.pages(f'{RELEASES}/{release_id}/assets') if asset.get('name') == name]
        if len(matches) > 1:
            raise ValueError(f'Fichiers GitHub en double : {name}')
        return matches[0] if matches else None

    def verify_asset(self, release_id, name, digest, size):
        for attempt in range(8):
            asset = self.by_name(release_id, name)
            if asset and asset.get('state') == 'uploaded' and asset.get('digest'):
                if asset['digest'] != f'sha256:{digest}' or asset.get('size') != size or type(asset.get('id')) is not int:
                    raise ValueError(f'Le fichier GitHub existant ne correspond pas : {name}')
                return {'name': name, 'id': asset['id'], 'sha256': digest, 'size': size, 'release_id': release_id}
            if attempt < 7:
                time.sleep(2)
        raise ValueError(f'GitHub ne fournit pas l’empreinte finale attendue : {name}')

    def put_verified(self, release_id, file, media_type):
        self.require_draft(release_id)
        digest, size = file_digest(file), file.stat().st_size
        name = file.name
        if self.by_name(release_id, name) is None:
            endpoint = f'{RELEASES}/{release_id}/assets?{urlencode({"name": name})}'
            self.require_draft(release_id)
            self.request(UPLOAD_HOST, endpoint, file, media_type)
        receipt = self.verify_asset(release_id, name, digest, size)
        self.require_draft(release_id)
        return receipt


def output(name, value):
    path = Path(os.environ['GITHUB_OUTPUT'])
    with path.open('a', encoding='utf-8') as stream:
        stream.write(f'{name}={json.dumps(value, separators=(",", ":"))}\n')


def output_key(bundle):
    return f'asset_{BUNDLES.index(bundle) + 1:02}'


def finalize(client, release_id, manifest, directory, receipts):
    verified = []
    for name in BUNDLES:
        receipt = json.loads(receipts[output_key(name)])
        if (receipt['name'] != name or receipt['release_id'] != release_id or
                not re.fullmatch(r'[a-f0-9]{64}', receipt['sha256']) or
                type(receipt['size']) is not int or not 0 < receipt['size'] < MAX_ASSET_BYTES):
            raise ValueError(f'Reçu de tâche GitHub invalide : {name}')
        remote = client.verify_asset(release_id, name, receipt['sha256'], receipt['size'])
        if remote != receipt:
            raise ValueError(f'Le fichier GitHub a changé depuis sa vérification : {name}')
        verified.append(remote)
    verified.append(client.put_verified(release_id, manifest, 'application/json'))
    sums = directory / 'SHA256SUMS'
    sums.write_bytes(''.join(f'{record["sha256"]}  {record["name"]}\n' for record in verified).encode('utf-8'))
    client.put_verified(release_id, sums, 'text/plain; charset=utf-8')
    client.require_draft(release_id)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('plan', 'bundle', 'finalize'))
    parser.add_argument('--bundle', choices=BUNDLES)
    args = parser.parse_args()
    if (args.action == 'bundle') != bool(args.bundle):
        parser.error('--bundle est requis seulement pour l’action bundle')
    try:
        target_sha = enforce_workflow()
        tag, groups = read_plan(MANIFEST)
        if args.action == 'plan':
            output('matrix', {'bundle': list(groups)})
            print(f'{sum(map(len, groups.values()))} médias vérifiables répartis dans {len(groups)} archives.')
            return 0
        client = DraftAssets(os.environ.get('GITHUB_TOKEN'), target_sha, tag)
        release_id = client.require_draft()
        with TemporaryDirectory(prefix='courtier-public-', dir=os.environ.get('RUNNER_TEMP')) as directory:
            work = Path(directory)
            if args.action == 'bundle':
                archive = work / args.bundle
                build_bundle(archive, groups[args.bundle])
                receipt = client.put_verified(release_id, archive, 'application/x-tar')
                output(output_key(args.bundle), receipt)
                print(f'{args.bundle} vérifiée dans le brouillon GitHub ({receipt["size"]} octets).')
            else:
                finalize(client, release_id, MANIFEST, work, json.loads(os.environ['BUNDLE_RECEIPTS']))
                print('Les douze archives et les deux fichiers de contrôle sont vérifiés dans le brouillon GitHub.')
        return 0
    except (HTTPException, OSError, ValueError, KeyError, TypeError, subprocess.CalledProcessError) as error:
        print(str(error), file=sys.stderr)
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
