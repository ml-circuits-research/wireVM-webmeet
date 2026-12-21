#!/usr/bin/env python3
"""Share of short test messages whose sentence pattern also occurs in a training set.
Usage: pattern-overlap.py TRAIN.txt TEST.txt   (one message per line, UTF-8)"""
import re, sys

def pattern(text):
    t = re.sub(r'"[^"]*"|\u201c[^\u201d]*\u201d', ' Q ', text.strip())       # quoted strings
    t = re.sub(r'\b\d+(\.\d+)?\b', ' N ', t)                               # numbers
    t = re.sub(r'(?<!^)(?<![.!?]\s)\b[A-Z][a-zA-Z]*\b', ' X ', t)           # names, not the first word of a sentence
    t = re.sub(r'(X\s*)+', 'X ', t)                                          # a run of names is one name
    for mark in ',.?!':
        t = t.replace(mark, ' ')
    return ' '.join(t.lower().split())

train = {pattern(line) for line in open(sys.argv[1], encoding='utf-8') if line.strip()}
tests = [line.strip() for line in open(sys.argv[2], encoding='utf-8') if line.strip()]
short = [t for t in tests if len(t.split()) <= 12]
hits = [t for t in short if pattern(t) in train]
share = 100 * len(hits) / max(1, len(short))
print(f'messages {len(tests)} | short (12 words or fewer) {len(short)} | same pattern {len(hits)} ({share:.0f}%)')
