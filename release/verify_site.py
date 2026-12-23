"""Verify the Courtier du Coin Git checkout and its public asset manifest."""

import argparse
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys
import tarfile
from urllib.parse import parse_qs, unquote, urljoin, urlsplit

from verify_campaign_players import REQUIRED_PAGES, check_page as check_campaign_page
from verify_home_and_sectors import LANGUAGES, ORIGIN, SECTOR_SLUGS, check_page as check_home_page


TOOLS = Path(__file__).resolve().parent
REQUIRED_RESOURCES = frozenset((TOOLS / 'required-resource-paths.txt').read_text(encoding='utf-8').splitlines())
MAX_GIT_BYTES = 100 * 1024 ** 2
SENSITIVE_NAMES = re.compile(r'^(?:\.env(?:\..*)?|\.htpasswd|\.netrc|id_(?:rsa|dsa|ecdsa|ed25519)(?:\..*)?|.+\.(?:pem|key|p12|pfx))$', re.I)
SECRET_SIGNATURE = re.compile(
    rb'-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----|'
    rb'\b(?:gh[pousr]_[A-Za-z0-9_]{32,}|github_pat_[A-Za-z0-9_]{40,}|AKIA[A-Z0-9]{16})\b|'
    rb'''(?ix:\b(?:smtp[_-]?password|client[_-]?secret|refresh[_-]?token|api[_-]?key|access[_-]?token)["']?'''
    rb'''\s*(?:=>|[:=])\s*["'](?!example|placeholder|replace|change|dummy|your[_-])[A-Za-z0-9_+./~-]{24,}["'])'''
)


def checked_path(name):
    if not isinstance(name, str) or not name or name != name.strip() or '\\' in name or ':' in name:
        raise ValueError('chemin de fichier public invalide')
    if any(ord(char) < 32 for char in name) or any(part in {'', '.', '..'} for part in name.split('/')):
        raise ValueError('chemin de fichier public non canonique')
    return PurePosixPath(name)


def file_path(root, name):
    relative = checked_path(name)
    current = root
    for part in relative.parts:
        current /= part
        if current.is_symlink():
            raise ValueError('lien symbolique dans le chemin')
    return current


def load_manifest(filename):
    document = json.loads(filename.read_text(encoding='utf-8-sig'))
    if not isinstance(document, dict):
        raise ValueError('objet JSON de publication attendu')
    tag = document.get('asset_release')
    if not isinstance(tag, str) or not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]*', tag):
        raise ValueError('identifiant asset_release invalide')
    if not isinstance(document.get('files'), list) or not document['files']:
        raise ValueError('inventaire public vide ou invalide')
    files = {}
    case_names = set()
    for row in document['files']:
        if not isinstance(row, dict):
            raise ValueError('objet JSON attendu pour chaque fichier public')
        name = row['path']
        checked_path(name)
        if name.casefold() in case_names:
            raise ValueError(f'chemin en double dans le manifeste : {name}')
        if not isinstance(row.get('sha256'), str) or not re.fullmatch('[a-f0-9]{64}', row['sha256']):
            raise ValueError(f'SHA-256 invalide : {name}')
        if type(row.get('size')) is not int or row['size'] < 0:
            raise ValueError(f'taille invalide : {name}')
        bundle = row.get('bundle')
        storage = row.get('storage')
        if storage == 'release' and (not isinstance(bundle, str) or not re.fullmatch(r'public-assets-[0-9]+\.tar', bundle)):
            raise ValueError(f'archive publique absente ou invalide : {name}')
        if storage not in {'git', 'release'} or (storage == 'git' and bundle is not None):
            raise ValueError(f'stockage invalide : {name}')
        files[name] = row
        case_names.add(name.casefold())
    return files


def file_sha256(file):
    return hashlib.file_digest(file, 'sha256').hexdigest()


def read_tracked(root):
    process = subprocess.run(['git', 'ls-files', '-z'], cwd=root, capture_output=True, check=True)
    return {name for name in process.stdout.decode('utf-8').split('\0') if name}


def check_secret_path(name):
    names = PurePosixPath(name).parts
    lower = {part.casefold() for part in names}
    return bool({'.git', '.ssh', '.aws', '.codex-audit-backups'} & lower or (
        names[-1].casefold() not in {'.env.example', '.env.sample'} and SENSITIVE_NAMES.match(names[-1])
    ))


def check_files(root, files, tracked):
    issues = []
    git_files = {name for name, row in files.items() if row['storage'] == 'git'}
    for name in sorted(files):
        if check_secret_path(name):
            issues.append(f'{name} : chemin de configuration privée dans le lot public')
    if tracked is not None:
        missing = (git_files | {'release/public-files.json'}) - tracked
        issues.extend(f'{name} : déclaré dans le lot, absent de Git' for name in sorted(missing))
        for name in sorted((tracked & files.keys()) - git_files):
            issues.append(f'{name} : déclaré dans une archive GitHub Release et suivi dans Git')
    for name in sorted(git_files | (tracked or set())):
        try:
            if check_secret_path(name):
                issues.append(f'{name} : fichier de configuration privée suivi dans Git')
                continue
            file = file_path(root, name)
            if not file.is_file():
                raise ValueError('fichier Git absent du checkout')
            size = file.stat().st_size
            if size > MAX_GIT_BYTES:
                raise ValueError('fichier de plus de 100 Mio suivi dans Git')
            row = files.get(name)
            if row and size != row['size']:
                raise ValueError('taille différente de celle du manifeste')
            with file.open('rb') as stream:
                prefix = stream.read(min(size, 2 * 1024 ** 2))
                if row and prefix.startswith(b'version https://git-lfs.github.com/spec/v1\n'):
                    raise ValueError('pointeur Git LFS au lieu du fichier public')
                if b'\0' not in prefix and SECRET_SIGNATURE.search(prefix):
                    raise ValueError('signature de secret ou clé privée détectée')
                if row:
                    stream.seek(0)
                    if file_sha256(stream) != row['sha256']:
                        raise ValueError('SHA-256 différent de celui du manifeste')
        except (OSError, ValueError) as error:
            issues.append(f'{name} : {error}')
    return issues


def local_resource(value, route):
    address = urlsplit(urljoin(ORIGIN + route, value))
    if address.netloc not in {'www.courtierducoin.ca', 'courtierducoin.ca'} or address.scheme not in {'http', 'https'}:
        return None
    name = unquote(address.path).removeprefix('/')
    if address.path.endswith('/'):
        name += 'index.html'
    return checked_path(name).as_posix()


class LinkedResources(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.references = set()
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if not value:
                continue
            if key == 'poster' or key == 'data-market-data' or (
                key == 'src' and tag in {'video', 'source', 'track', 'script'}
            ) or (key == 'href' and urlsplit(value).path.casefold().endswith(('.pdf', '.css'))):
                self.references.add(value)


def check_pages(root, files):
    home_and_directories = {
        (home.removeprefix('/') + suffix): (lang, suffix == 'index.html')
        for lang, home in LANGUAGES.items() for suffix in ('index.html', 'secteurs/index.html')
    }
    sectors = {f'{home.removeprefix("/")}secteurs/{slug}/index.html' for home in LANGUAGES.values() for slug in SECTOR_SLUGS}
    issues = []
    for name in sorted(home_and_directories.keys() | sectors | REQUIRED_PAGES):
        try:
            if name not in files or files[name]['storage'] != 'git':
                raise ValueError('page HTML absente du manifeste Git')
            route = '/' + name.removesuffix('index.html')
            text = file_path(root, name).read_text(encoding='utf-8-sig')
            references = LinkedResources(text).references
            if name in home_and_directories:
                errors, dependencies = check_home_page(text, *home_and_directories[name])
                issues.extend(errors)
                references.update(reference for _, reference in dependencies)
                for kind, reference in dependencies:
                    if kind != 'image':
                        continue
                    poster = files.get(local_resource(reference, route))
                    if poster is None:
                        continue
                    address = urlsplit(reference)
                    fingerprint = poster['sha256'][:12]
                    versioned_path = PurePosixPath(address.path).stem.endswith('-' + fingerprint)
                    if not versioned_path and parse_qs(address.query).get('v') != [fingerprint]:
                        issues.append(f'{route} : empreinte de l’affiche vidéo absente ou incorrecte : {reference}')
            if name in REQUIRED_PAGES:
                errors, sources, dedicated = check_campaign_page(text, route)
                issues.extend(errors)
                references.update(sources | dedicated)
            for reference in sorted(references):
                dependency = local_resource(reference, route)
                if dependency and dependency not in files:
                    issues.append(f'{route} : ressource absente du manifeste : {dependency}')
        except (OSError, ValueError) as error:
            issues.append(f'{name} : {error}')

    for name in sorted(REQUIRED_RESOURCES):
        if name not in files or files[name]['size'] == 0:
            issues.append(f'{name} : guide ou données statistiques absents du manifeste')
            continue
        if name.endswith('.json'):
            try:
                if files[name]['storage'] != 'git':
                    raise ValueError('données statistiques absentes du checkout Git')
                if not isinstance(json.loads(file_path(root, name).read_text(encoding='utf-8-sig')), dict):
                    raise ValueError('objet JSON attendu')
            except (OSError, ValueError) as error:
                issues.append(f'{name} : {error}')
        elif files[name]['storage'] == 'git':
            try:
                with file_path(root, name).open('rb') as guide:
                    if not guide.read(5).startswith(b'%PDF-'):
                        raise ValueError('fichier PDF attendu')
            except (OSError, ValueError) as error:
                issues.append(f'{name} : {error}')
    return issues


def check_bundles(directory, files):
    issues = []
    bundles = {}
    for name, row in files.items():
        if row['storage'] == 'release':
            bundles.setdefault(row['bundle'], {})[name] = row
    for bundle, expected in sorted(bundles.items()):
        seen = set()
        try:
            with tarfile.open(directory / bundle, 'r|') as archive:
                for member in archive:
                    if member.isdir() and member.name == '.':
                        continue
                    name = member.name.removeprefix('./').rstrip('/')
                    checked_path(name)
                    if member.isdir():
                        continue
                    row = expected.get(name)
                    if not member.isfile() or row is None or name in seen:
                        raise ValueError(f'membre inattendu, dupliqué ou non régulier : {name}')
                    seen.add(name)
                    if member.size != row['size'] or file_sha256(archive.extractfile(member)) != row['sha256']:
                        issues.append(f'{bundle}/{name} : empreinte ou taille différente du manifeste')
        except (OSError, ValueError, tarfile.TarError) as error:
            issues.append(f'{bundle} : {error}')
        issues.extend(f'{bundle}/{name} : absent de l’archive' for name in sorted(expected.keys() - seen))
    return issues


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=TOOLS.parent)
    parser.add_argument('--require-tracked', action='store_true')
    parser.add_argument('--bundles', type=Path, help='Répertoire local des archives GitHub Release à relire')
    args = parser.parse_args()
    root = args.root.resolve()
    try:
        files = load_manifest(file_path(root, 'release/public-files.json'))
        tracked = read_tracked(root) if args.require_tracked else None
    except (OSError, ValueError, KeyError, TypeError, subprocess.CalledProcessError) as error:
        print(f'Manifeste public invalide : {error}', file=sys.stderr)
        return 1
    issues = check_files(root, files, tracked) + check_pages(root, files)
    from validate_video_ux import validate
    from test_video_ux_guard import run_negative_tests
    approval = json.loads((TOOLS / 'approved_video_ux.json').read_text(encoding='utf-8'))
    guard = validate(root, approval)
    if guard['status'] != 'PASS':
        issues.append('Video UX guard failed')
        issues.extend(item['path'] + ': ' + item['error'] for item in guard['errors'])
    else:
        print(f"Video UX: {guard['passed']} / {guard['expected']} approved pages.")
        try:
            tested = run_negative_tests(root, approval)
            print(f"Video UX regression tests: {len(tested)} / 9 mutations rejected.")
            if len(tested) != 9:
                issues.append('Video UX negative test count mismatch')
        except Exception as exc:
            issues.append(f'Video UX negative test failed: {exc}')
    if args.bundles:
        issues.extend(check_bundles(args.bundles, files))
    if issues:
        print('\n'.join(dict.fromkeys(issues)), file=sys.stderr)
        return 1
    print(f'{len(files)} fichiers du manifeste, deux accueils, 38 fiches, {len(REQUIRED_PAGES)} lecteurs de campagne et {len(REQUIRED_RESOURCES)} guides ou données contrôlés.')
    if args.bundles:
        print('Les contenus des archives GitHub Release correspondent au manifeste.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
