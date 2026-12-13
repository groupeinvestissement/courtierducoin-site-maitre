"""Check the confirmed primary campaign players before and after a release."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
import sys
from urllib.parse import urljoin, urlsplit

from verify_home_and_sectors import ORIGIN, check_remote, read_page


REQUIRED_PAGES = frozenset(Path(__file__).with_name('campaign-player-pages.txt').read_text(encoding='utf-8').splitlines())
DEDICATED_PLAYERS = frozenset({'/succession-video/', '/en/succession-video/'})


class CampaignPlayer(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.sections = []
        self.video = False
        self.sources = set()
        self.links = set()
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        attrs = {key: value or '' for key, value in attrs}
        if tag == 'section':
            self.sections.append('video-section' in attrs.get('class', '').split())
        if not any(self.sections):
            return
        if tag == 'video':
            self.video = ('controls' in attrs and 'hidden' not in attrs and 'data-sector-hero-video' not in attrs)
        if self.video and tag in {'video', 'source'} and attrs.get('src'):
            self.sources.add(attrs['src'])
        if tag == 'a' and attrs.get('href'):
            self.links.add(attrs['href'])

    def handle_endtag(self, tag):
        if tag == 'video':
            self.video = False
        if tag == 'section' and self.sections:
            self.sections.pop()


def check_page(html, route, origin=ORIGIN):
    """Find an accessible MP4 or a reviewed dedicated player inside the campaign section."""
    page = CampaignPlayer(html)
    allowed_hosts = {urlsplit(origin).netloc, urlsplit(ORIGIN).netloc}

    def same_site(reference):
        url = urlsplit(urljoin(origin + route, reference))
        return url if url.scheme in {'http', 'https'} and url.netloc in allowed_hosts else None

    media = set()
    for reference in page.sources:
        source = same_site(reference)
        if source and source.path.casefold().endswith('.mp4') and not source.path.startswith('/assets/video/heroes/'):
            media.add(source.geturl())
    players = set()
    for reference in page.links:
        link = same_site(reference)
        if link and link.path in DEDICATED_PLAYERS and link.path != route:
            players.add(link.path)
    issues = [] if media or players else [f'{route} : aucun lecteur MP4 ni lien vers un lecteur de campagne validé dans la section vidéo']
    return issues, media, players


def check_site(names=REQUIRED_PAGES, origin=ORIGIN, candidate=None):
    origin = origin.rstrip('/')
    routes = ['/' + name.removesuffix('index.html') for name in sorted(set(names) & REQUIRED_PAGES)]

    def check_route(route):
        try:
            return check_page(read_page(origin, route, candidate), route, origin)
        except (OSError, ValueError) as error:
            return [f'{route} : {error}'], set(), set()

    issues, video_sources, dedicated = [], set(), set()
    with ThreadPoolExecutor(max_workers=8) as pool:
        for errors, sources, players in pool.map(check_route, routes):
            issues.extend(errors)
            video_sources.update(sources)
            dedicated.update(players)
        if candidate is None:
            for route, (errors, sources, _) in zip(sorted(dedicated), pool.map(check_route, sorted(dedicated))):
                if not sources:
                    issues.extend(errors or [f'{route} : lecteur MP4 dédié indisponible'])
                video_sources.update(sources)
            issues.extend(error for error in pool.map(lambda url: check_remote(origin, 'video', url), sorted(video_sources)) if error)
    return issues


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--origin', default=ORIGIN)
    parser.add_argument('--candidate', type=Path)
    parser.add_argument('pages', nargs='*', metavar='path/to/index.html')
    args = parser.parse_args()
    names = set(args.pages) or REQUIRED_PAGES
    unknown = names - REQUIRED_PAGES
    if unknown:
        parser.error('Pages hors des campagnes contrôlées : ' + ', '.join(sorted(unknown)))
    errors = check_site(names, args.origin, args.candidate)
    if errors:
        print('\n'.join(errors), file=sys.stderr)
        return 1
    print(f'Lecteurs de campagne vérifiés sur {len(names)} pages.')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
