"""Offline TapeMind/1 verifier. Python 3.9+ with no dependencies."""
import hashlib
import json
import sys
from pathlib import Path


def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(',', ':'), ensure_ascii=False)


def digest(value):
    return '0x' + hashlib.sha256(canonical(value).encode('utf-8')).hexdigest()


def create_passport(design, target):
    n, gates = design['inputs'], design['gates']
    if type(n) is not int or not 1 <= n <= 8 or not isinstance(gates, list) or not 1 <= len(gates) <= 64:
        raise ValueError('Unsupported design')
    depths = [0] * (n + 2)
    for pair in gates:
        if type(pair) is not list or len(pair) != 2 or not all(type(p) is int and 0 <= p < len(depths) for p in pair):
            raise ValueError('Invalid wiring')
        depths.append(1 + max(depths[p] for p in pair))
    total = 1 << n
    actual, expected = [], []
    for row in range(total):
        bits = [(row >> j) & 1 for j in range(n)]
        values = [0, 1] + bits
        for a, b in gates:
            values.append(int(not (values[a] and values[b])))
        actual.append(str(values[-1]))
        rules = dict(AND=all(bits), OR=any(bits), XOR=sum(bits) % 2,
                     NAND=not all(bits), NOR=not any(bits), XNOR=sum(bits) % 2 == 0)
        if n == 1:
            rules['NOT'] = not bits[0]
        if n == 3:
            rules['MAJ'] = sum(bits) >= 2
        if n == 8:
            rules['CAP'] = row % 16 <= row // 16
        expected.append(str(int(rules[target])))
    clean = dict(inputs=n, gates=gates)
    body = dict(format='TapeMind/1', stage='LOCAL ONLY — NOT TAPED OUT',
                design=clean, target=target, dna=digest(clean), outputs=''.join(actual),
                expected=''.join(expected), matched=sum(a == b for a, b in zip(actual, expected)),
                total=total, depth=depths[-1])
    return dict(body, digest=digest(body))


def replay_passport(record):
    regenerated = create_passport(record['design'], record['target'])
    if canonical(regenerated) != canonical(record):
        raise ValueError('Replay differs')
    return regenerated


if __name__ == '__main__':
    try:
        path = Path(sys.argv[1])
        if not path.is_file() or path.stat().st_size > 32000:
            raise ValueError('File size')
        p = replay_passport(json.loads(path.read_text(encoding='utf-8')))
        print('Reproduced', p['digest'], str(p['matched']) + '/' + str(p['total']), p['stage'])
        sys.exit(int(p['matched'] != p['total']))
    except (KeyError, TypeError, ValueError, IndexError, OSError, RecursionError):
        print('Invalid passport or replay differs', file=sys.stderr)
        sys.exit(2)
