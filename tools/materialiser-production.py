"""Reconstruct the reviewed public document root without modifying an existing site."""

import argparse
from hashlib import sha256
import json
from pathlib import Path, PurePosixPath
import re
import tarfile
from tempfile import TemporaryDirectory


def copy_verified(source, output, entry):
    output.parent.mkdir(parents=True, exist_ok=True)
    checksum = sha256()
    size = 0
    with output.open('xb') as target:
        for block in iter(lambda: source.read(1024 * 1024), b''):
            checksum.update(block)
            target.write(block)
            size += len(block)
    if size != entry['size'] or checksum.hexdigest() != entry['sha256']:
        raise ValueError(f"Empreinte inattendue pour {entry['path']}")


def read_manifest(path):
    files = json.loads(path.read_text(encoding='utf-8'))['files']
    names = set()
    for entry in files:
        name = entry['path']
        position = PurePosixPath(name)
        if (not name or position.is_absolute() or position.as_posix() != name or
                set(part.casefold() for part in position.parts) & {'..', '.git'} or
                '\\' in name or ':' in name or name.casefold() in names):
            raise ValueError(f'Chemin inutilisable dans le manifeste : {name}')
        names.add(name.casefold())
        if entry['storage'] not in {'git', 'release'} or not re.fullmatch(r'[a-f0-9]{64}', entry['sha256']):
            raise ValueError(f'Entrée invalide : {name}')
        if entry['storage'] == 'release' and not re.fullmatch(r'public-assets-[0-9]+\.tar', entry['bundle']):
            raise ValueError(f'Archive invalide : {name}')
    return files


def materialize(repo, bundles, destination):
    files = read_manifest(repo / 'release' / 'public-files.json')
    destination = destination.absolute()
    if destination.exists() or destination.is_symlink():
        raise ValueError('Choisissez une destination qui n’existe pas encore.')
    parent = destination.parent.resolve(strict=True)
    bundled = {}
    with TemporaryDirectory(prefix='.courtierducoin-', dir=parent) as temporary:
        staging = Path(temporary) / 'site'
        staging.mkdir()
        for entry in files:
            if entry['storage'] == 'git':
                source = repo / entry['path']
                if source.resolve() != repo.resolve() / entry['path']:
                    raise ValueError(f"Lien inattendu dans Git : {entry['path']}")
                with source.open('rb') as content:
                    copy_verified(content, staging / entry['path'], entry)
            else:
                bundled.setdefault(entry['bundle'], {})[entry['path']] = entry
        for archive_name, expected in sorted(bundled.items()):
            seen = set()
            with tarfile.open(bundles / archive_name, mode='r') as archive:
                for member in archive:
                    name = member.name.removeprefix('./')
                    if not member.isfile() or name not in expected or name in seen:
                        raise ValueError(f'Membre inattendu dans {archive_name} : {name}')
                    content = archive.extractfile(member)
                    if content is None:
                        raise ValueError(f'Fichier illisible : {name}')
                    with content:
                        copy_verified(content, staging / name, expected[name])
                    seen.add(name)
            if seen != expected.keys():
                raise ValueError(f'Archive incomplète : {archive_name}')
        destination = parent / destination.name
        if destination.exists() or destination.is_symlink():
            raise ValueError('La destination a été créée pendant la vérification.')
        staging.rename(destination)
    return len(files)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archives', type=Path)
    parser.add_argument('destination', type=Path)
    args = parser.parse_args()
    repo = Path(__file__).resolve().parent.parent
    try:
        count = materialize(repo, args.archives, args.destination)
    except (OSError, ValueError, KeyError, tarfile.TarError) as error:
        raise SystemExit(str(error)) from None
    print(f'{count} fichiers vérifiés dans {args.destination}')


if __name__ == '__main__':
    main()
