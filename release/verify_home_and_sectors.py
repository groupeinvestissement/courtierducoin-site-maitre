"""Vérifie les accueils, les guides et les parcours Secteurs de Courtier du Coin."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
import re
import sys
from urllib.error import HTTPError
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, urlopen


ORIGIN = "https://www.courtierducoin.ca"
LANGUAGES = {"fr": "/", "en": "/en/"}
GUIDES = {
    "fr": "Guide_du_vendeur_Courtier_du_coin_FR.pdf",
    "en": "Sellers_guide_Courtier_du_coin_EN.pdf",
}
GUIDE_DIRECTORY = "/assets/guides-vendeur-general-20261125/"
FORM_FIELDS = {
    "projet", "prenom", "nom", "courriel", "telephone", "adresse", "contact_pref",
    "moment", "langue", "source", "site_web", "consentement",
}
SECTOR_SLUGS = (
    "ahuntsic-cartierville", "anjou-saint-leonard", "cdn-cote-saint-luc",
    "lachine-lasalle", "laval", "le-plateau-mont-royal", "le-sud-ouest",
    "longueuil", "mercier-hochelaga-maisonneuve", "ndg-montreal-ouest",
    "ouest-de-lile", "outremont-westmount-vmr", "repentigny",
    "rosemont-la-petite-patrie", "saint-laurent", "vaudreuil-soulanges",
    "verdun-ile-des-soeurs", "ville-marie", "villeray-saint-michel-parc-extension",
)


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.nav_depth = 0
        self.nav_links = set()
        self.sector_links = set()
        self.links = set()
        self.scripts = set()
        self.forms = []
        self.canonical = ""
        self.has_building_lines = False
        self.videos = []
        self.current_video = None
        self.current_form = None
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        attrs = {key: value or "" for key, value in attrs}
        classes = attrs.get("class", "").split()
        if "building-lines" in classes:
            self.has_building_lines = True
        if tag == "nav":
            self.nav_depth += 1
        if tag == "a" and attrs.get("href"):
            self.links.add(attrs["href"])
            if self.nav_depth:
                self.nav_links.add(attrs["href"])
            if "sector-card" in classes:
                self.sector_links.add(attrs["href"])
        if tag == "link" and "canonical" in attrs.get("rel", "").lower().split():
            self.canonical = attrs.get("href", "")
        if tag == "video" and "data-accueil-video" in attrs:
            self.current_video = {
                "controls": "controls" in attrs,
                "poster": attrs.get("poster", ""),
                "sources": [attrs["src"]] if attrs.get("src") else [],
            }
            self.videos.append(self.current_video)
        if tag == "source" and self.current_video is not None and attrs.get("src"):
            self.current_video["sources"].append(attrs["src"])
        if tag == "script" and attrs.get("src"):
            self.scripts.add(attrs["src"])
        if tag == "form" and "data-home-form" in attrs:
            self.current_form = (attrs, {})
            self.forms.append(self.current_form)
        if tag in {"input", "select", "textarea"} and self.current_form and attrs.get("name"):
            self.current_form[1][attrs["name"]] = attrs

    def handle_endtag(self, tag):
        if tag == "nav" and self.nav_depth:
            self.nav_depth -= 1
        if tag == "video":
            self.current_video = None
        if tag == "form":
            self.current_form = None


def check_page(html, lang, is_home, origin=ORIGIN):
    """Retourne les erreurs et les ressources à vérifier sur le serveur."""
    home = LANGUAGES[lang]
    directory = home + "secteurs/"
    route = home if is_home else directory
    page = Page(html)
    issues = []
    resources = []
    if urlsplit(urljoin(origin + route, page.canonical)).path != route or not page.canonical:
        issues.append("URL canonique absente ou incorrecte")
    if not any(urljoin(origin + route, link) == origin + directory for link in page.nav_links):
        issues.append("lien vers les secteurs absent du menu")
    expected = {origin + directory + slug + "/" for slug in SECTOR_SLUGS}
    missing = sorted(expected - {urljoin(origin + route, link) for link in page.sector_links})
    if missing:
        issues.append("fiches manquantes : " + ", ".join(urlsplit(url).path for url in missing))
    if is_home:
        if page.has_building_lines:
            issues.append("lignes décoratives présentes sur l’accueil")
        media_dir = origin + f"/assets/video/accueil-{lang}/"
        for video in page.videos:
            sources = [urljoin(origin + route, item) for item in video["sources"]]
            sources = [url for url in sources if url.startswith(media_dir) and urlsplit(url).path.endswith(".mp4")]
            poster = urljoin(origin + route, video["poster"])
            if video["controls"] and poster.startswith(media_dir) and sources:
                resources.append(("image", poster))
                resources.extend(("video", source) for source in sources)
        if not resources:
            issues.append(f"lecteur avec affiche et source MP4 {lang.upper()} absent")

        guide = origin + GUIDE_DIRECTORY + GUIDES[lang]
        if guide in {urljoin(origin + route, link) for link in page.links}:
            resources.append(("guide", guide))
        else:
            issues.append(f"lien vers le guide vendeur {lang.upper()} absent")

        action = origin + "/api/contact.php"
        confirmation = origin + home + "merci.html"
        language = "Français" if lang == "fr" else "English"
        has_contact_form = any(
            urljoin(origin + route, form.get("action", "")) == action
            and form.get("method", "").lower() == "post"
            and urljoin(origin + route, form.get("data-confirm", "")) == confirmation
            and FORM_FIELDS <= fields.keys()
            and fields["langue"].get("value") == language
            and fields["source"].get("value") == "site-maitre"
            and fields["consentement"].get("value") == "oui"
            and "required" in fields["consentement"]
            for form, fields in page.forms
        )
        if has_contact_form:
            resources.extend((("form_api", action), ("confirmation", urlsplit(confirmation).path)))
        else:
            issues.append(f"formulaire de contact {lang.upper()} absent ou incomplet")
        scripts = {urljoin(origin + route, script) for script in page.scripts}
        form_scripts = {
            url for url in scripts
            if re.fullmatch(re.escape(origin) + r"/assets/cdc-bilingue-[0-9]+\.js",
                            urlsplit(url)._replace(query="", fragment="").geturl())
        }
        if form_scripts:
            resources.extend(("form_script", script) for script in form_scripts)
        else:
            issues.append("script de confirmation du formulaire absent")
    return [f"{route} : {issue}" for issue in issues], resources


def get(url, headers=None):
    request_headers = {
        "User-Agent": "Mozilla/5.0 (CourtierDuCoin QA)",
        "Cache-Control": "no-cache",
        "Accept-Encoding": "identity",
    }
    request_headers.update(headers or {})
    return urlopen(Request(url, headers=request_headers), timeout=12)


def read_page(origin, route, candidate=None, *, revalidate=False):
    if candidate is not None:
        return (candidate / route.strip("/") / "index.html").read_text(encoding="utf-8-sig")
    with get(origin + route) as response:
        if response.status != 200 or response.headers.get_content_type() != "text/html":
            raise ValueError(f"page HTML attendue, reçu HTTP {response.status}")
        if urlsplit(response.url).path != route:
            raise ValueError(f"redirection imprévue vers {response.url}")
        if revalidate:
            headers = response.headers.get_all("Cache-Control", [])
            directives = {part.strip().lower() for header in headers for part in header.split(",")}
            if len(headers) != 1 or directives != {"no-cache", "must-revalidate"}:
                raise ValueError("l’accueil doit être revalidé à chaque visite")
        return response.read().decode("utf-8-sig")


def check_remote(origin, kind, location):
    try:
        if kind == "page":
            html = read_page(origin, location)
            canonical = Page(html).canonical
            if not canonical or urlsplit(urljoin(origin + location, canonical)).path != location:
                raise ValueError("URL canonique de la fiche absente ou incorrecte")
        elif kind == "image":
            with get(location) as response:
                if not response.headers.get_content_type().startswith("image/") or not response.read(1):
                    raise ValueError("affiche de vidéo indisponible ou vide")
        elif kind == "video":
            with get(location, {"Range": "bytes=0-15"}) as response:
                if (response.status != 206 or response.headers.get_content_type() != "video/mp4"
                        or not re.fullmatch(r"bytes 0-15/[1-9][0-9]+", response.headers.get("Content-Range", ""))
                        or response.read(16)[4:8] != b"ftyp"):
                    raise ValueError("le serveur ne fournit pas les premiers octets d’un MP4 (HTTP 206)")
        elif kind == "guide":
            with get(location, {"Range": "bytes=0-15"}) as response:
                if response.headers.get_content_type() != "application/pdf" or not response.read(16).startswith(b"%PDF-"):
                    raise ValueError("guide PDF indisponible ou illisible")
        elif kind == "confirmation":
            read_page(origin, location)
        elif kind == "form_script":
            with get(location) as response:
                script = response.read()
                if ("javascript" not in response.headers.get_content_type()
                        or b"data-home-form" not in script or b"submission_id" not in script):
                    raise ValueError("script du formulaire indisponible ou incomplet")
        elif kind == "form_api":
            try:
                with get(location):
                    raise ValueError("l’API doit refuser une lecture GET")
            except HTTPError as response:
                with response:
                    if response.code != 405 or response.headers.get_content_type() != "application/json":
                        raise
    except (OSError, ValueError) as error:
        return f"{location} : {error}"
    return None


def check_site(origin=ORIGIN, candidate=None):
    origin = origin.rstrip("/")
    errors = []
    remote_checks = set()
    pages_read = 0
    for lang, home in LANGUAGES.items():
        directory = home + "secteurs/"
        for route in (home, directory):
            try:
                html = read_page(origin, route, candidate, revalidate=route == home)
            except (OSError, ValueError) as error:
                errors.append(f"{route} : {error}")
                continue
            pages_read += 1
            issues, resources = check_page(html, lang, route == home, origin)
            errors.extend(issues)
            remote_checks.update(resources)
        remote_checks.update(("page", directory + slug + "/") for slug in SECTOR_SLUGS)

    if candidate is None and pages_read:
        with ThreadPoolExecutor(max_workers=8) as pool:
            results = pool.map(lambda check: check_remote(origin, *check), sorted(remote_checks))
            errors.extend(error for error in results if error)
    return errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--origin", default=ORIGIN, help="URL de la préproduction ou de la production")
    parser.add_argument("--candidate", type=Path, help="Vérifier les quatre pages HTML d’un lot local")
    args = parser.parse_args()
    errors = check_site(args.origin, args.candidate)
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    print("Les deux accueils présentent les 19 secteurs, les vidéos, les formulaires et les guides localisés.")
    print("Les deux répertoires présentent chacun les 19 secteurs.")
    if args.candidate is None:
        print("Les 38 fiches, les vidéos, les guides PDF et les pages de confirmation répondent en ligne.")
        print("Le script des formulaires répond en ligne et l’API refuse la méthode GET comme prévu.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
