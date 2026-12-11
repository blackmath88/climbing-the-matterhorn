"""Offline lookup for the project's optional, advisory source catalog.

No network access, subprocesses, installation, or execution of retrieved content.
The agent makes the architecture choice; this CLI only exposes candidate sources.
"""
import argparse
from datetime import date
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
CATALOG = Path('references/catalog.json')
KINDS = {'documentation', 'agent-guidance', 'application-example',
         'starter-example', 'workflow-prior-art'}
AUTHORITIES = {'maintainer', 'community'}
REQUIRED_TEXT = ('id', 'title', 'kind', 'authority', 'url',
                 'use_when', 'avoid_when', 'notes')


def validate_catalog(catalog):
    """Return all structural errors; links are syntax-checked, never fetched."""
    if not isinstance(catalog, dict):
        return ['Catalog must be a JSON object']
    errors = []
    if catalog.get('schema') != 'project-template.reference-catalog/v1':
        errors.append('Unsupported reference catalog schema')
    try:
        date.fromisoformat(catalog['reviewed_on'])
    except (KeyError, TypeError, ValueError):
        errors.append('Missing or invalid reviewed_on date')
    if not isinstance(catalog.get('purpose'), str) or not catalog['purpose'].strip():
        errors.append('Missing catalog purpose')
    entries = catalog.get('entries')
    if not isinstance(entries, list) or not entries:
        return errors + ['Catalog entries must be a nonempty list']
    seen = set()
    for index, entry in enumerate(entries):
        label = f'Entry {index + 1}'
        if not isinstance(entry, dict):
            errors.append(f'{label}: expected an object')
            continue
        for field in REQUIRED_TEXT:
            if not isinstance(entry.get(field), str) or not entry[field].strip():
                errors.append(f'{label}: missing {field}')
        rid = entry.get('id')
        if isinstance(rid, str):
            if not re.fullmatch(r'[a-z][a-z0-9-]*', rid):
                errors.append(f'{label}: invalid id')
            if rid in seen:
                errors.append(f'{label}: duplicate id {rid}')
            seen.add(rid)
            label = rid
        if not isinstance(entry.get('kind'), str) or entry['kind'] not in KINDS:
            errors.append(f'{label}: unknown kind')
        if not isinstance(entry.get('authority'), str) or entry['authority'] not in AUTHORITIES:
            errors.append(f'{label}: unknown authority')
        url = entry.get('url')
        if isinstance(url, str):
            try:
                parsed = urlsplit(url)
                safe = (parsed.scheme == 'https' and bool(parsed.hostname) and
                        parsed.username is None and parsed.password is None and
                        not any(c.isspace() for c in url))
            except ValueError:
                safe = False
            if not safe:
                errors.append(f'{label}: require an HTTPS URL without embedded credentials')
        tags = entry.get('tags')
        if (not isinstance(tags, list) or not tags or
                any(not isinstance(tag, str) or
                    not re.fullmatch(r'[a-z][a-z0-9-]*', tag) for tag in tags) or
                len(tags) != len(set(tags))):
            errors.append(f'{label}: tags must be unique lowercase slugs')
    return errors


def load_catalog(root=ROOT):
    catalog = json.loads((root / CATALOG).read_text(encoding='utf-8'))
    errors = validate_catalog(catalog)
    if errors:
        raise ValueError('; '.join(errors))
    return catalog


def select_entries(catalog, tag=None, query=None):
    """Deterministic filtering, not automated stack selection or approval."""
    result = catalog['entries']
    if tag:
        result = [entry for entry in result if tag.lower() in entry['tags']]
    if query:
        term = query.casefold()
        result = [entry for entry in result if term in ' '.join([
            entry['id'], entry['title'], entry['use_when'],
            ' '.join(entry['tags'])]).casefold()]
    return result


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    listing = commands.add_parser('list', help='List candidate references')
    listing.add_argument('--tag', help='Filter by exact tag, e.g. ui or infra')
    listing.add_argument('--search', help='Filter titles, tags and use cases by text')
    listing.add_argument('--json', action='store_true', help='Emit JSON for agents')
    showing = commands.add_parser('show', help='Show a single entry with cautions')
    showing.add_argument('id')
    commands.add_parser('check', help='Validate catalog locally; no HTTP requests')
    args = parser.parse_args(argv)
    try:
        catalog = load_catalog()
    except (OSError, ValueError, json.JSONDecodeError) as error:
        print(f'Reference catalog unavailable: {error}', file=sys.stderr)
        return 1
    if args.command == 'check':
        print(f'Reference catalog: OK ({len(catalog["entries"])} entries; links not fetched)')
    elif args.command == 'show':
        matches = [entry for entry in catalog['entries'] if entry['id'] == args.id]
        if not matches:
            print('Unknown reference: ' + args.id, file=sys.stderr)
            return 2
        print(json.dumps(matches[0], indent=2, ensure_ascii=False))
    else:
        matches = select_entries(catalog, args.tag, args.search)
        if args.json:
            print(json.dumps(matches, indent=2, ensure_ascii=False))
        else:
            for entry in matches:
                print(f"{entry['id']} [{', '.join(entry['tags'])}] — {entry['use_when']}")
            if not matches:
                print('No catalog matches; do not infer that no suitable source exists.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
