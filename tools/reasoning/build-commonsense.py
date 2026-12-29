#!/usr/bin/env python3
"""Build compact sourced commonsense & taxonomic graph for the smallTalk reasoning engine.

Streams from:
  - external-data/wordnet-3.1/wordnet31.sop.gz
  - sop-llm-dataset/datasets/knowledge/commons-*-v1/sources-*.csv.gz
  - external-data/conceptnet-5.7/conceptnet-assertions-5.7.0.csv.gz
  - external-data/pubchem-elements-2026-12-10/elements.csv
  - explicit commonsense-core axioms (disjointness, prerequisites, defaults & exceptions)

Output: models/textVSA/weights/commonsense.json.gz (target 300-650 KB gzipped, ~35k-60k triples).
Run with: nice -n 10 python3 tools/reasoning/build-commonsense.py
"""
from __future__ import annotations

import argparse
import csv
import gzip
import json
import re
import sqlite3
import tempfile
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORKSPACE = ROOT.parent.parent if ROOT.parent.name == ".worktrees" else ROOT.parent

RELS = [
    "is_a", "has_prop", "has_part", "capable_of", "at_loc", "made_of",
    "used_for", "causes", "same_as", "antonym_of", "implies", "before",
    "after", "during", "until", "moves_to", "holds_at", "sees", "told", "requires",
]
REL_IDX = {r: i for i, r in enumerate(RELS)}

SOURCES = [
    "commonsense-core",
    "pubchem-elements",
    "wordnet-3.1",
    "sop-commons",
    "conceptnet-5.7",
]
SRC_IDX = {s: i for i, s in enumerate(SOURCES)}

DISJOINT_PAIRS = [
    ["animal", "plant"],
    ["plant", "machine"],
    ["animal", "machine"],
    ["living", "nonliving"],
    ["solid", "liquid"],
    ["liquid", "gas"],
    ["solid", "gas"],
    ["mammal", "bird"],
    ["mammal", "reptile"],
    ["mammal", "fish"],
    ["bird", "fish"],
    ["bird", "reptile"],
    ["fish", "reptile"],
    ["human", "nonliving"],
    ["person", "nonliving"],
    ["bird", "human"], ["bird", "person"],
    ["fish", "human"], ["fish", "person"],
    ["reptile", "human"], ["reptile", "person"],
    ["plant", "human"], ["plant", "person"],
    ["insect", "human"], ["insect", "person"],
    ["canine", "human"], ["canine", "person"],
    ["feline", "human"], ["feline", "person"],
    ["equine", "human"], ["equine", "person"],
    ["bovine", "human"], ["bovine", "person"],
    ["ungulate", "human"], ["ungulate", "person"],
]

HUMAN_SINKS = {
    "person", "people", "human", "man", "woman", "boy", "girl", "child",
    "actor", "actress", "worker", "expert", "professional", "leader", "player",
    "specialist", "entertainer", "performer", "scholar", "scientist",
    "communicator", "contestant", "traveler", "inhabitant", "user",
    "member", "official", "citizen", "native",
    "artist", "musician", "painter", "writer", "author", "poet", "composer",
    "singer", "conductor", "inventor", "creator", "director", "architect",
    "designer", "lawyer", "doctor", "nurse", "teacher", "politician",
    "soldier", "officer", "athlete", "wrongdoer", "criminal", "relative",
    "parent", "adult",
}

BAD_ISA = {
    ("living", "people"), ("living", "person"),
    ("organism", "person"), ("organism", "people"),
    ("ham", "actor"), ("tree", "actor"),
    ("ostrich", "person"), ("shark", "expert"), ("calculator", "expert"),
    ("fish", "person"), ("machine", "person"), ("automaton", "person"),
    ("mouse", "person"), ("bear", "person"), ("lion", "person"),
    ("tiger", "person"), ("crab", "person"), ("ram", "person"),
    ("weasel", "person"), ("cat", "woman"), ("turkey", "country"),
    ("clown", "fish"),
    ("shark", "wrongdoer"), ("parrot", "copycat"), ("wood", "painter"),
    ("wood", "writer"), ("wood", "conductor"), ("wood", "actress"),
    ("thrush", "singer"), ("singer", "writer"), ("singer", "inventor"),
    ("hawk", "board"), ("hawk", "militarist"), ("bear", "investor"),
    ("substance", "capital"), ("capital", "character"),
    ("paris", "plant genus"),
}

BAD_AT_LOC = {
    ("bridge", "mouth"),
    ("bridge", "circuit"),
}

GEO_KINDS = {
    "city", "town", "capital", "country", "nation", "state", "province",
    "island", "mountain", "river", "lake", "sea", "ocean", "continent",
    "village", "county", "region", "peninsula", "valley", "desert",
}

NAMED_PLACE_ROOTS = {
    "state", "us state", "american state", "province", "continent",
    "country", "nation", "city", "capital", "region", "territory",
    "administrative district", "geographical area", "geographic area",
}

NAMED_PLACE_FALLBACK = {
    "germany", "austria", "canada", "colorado", "michigan", "africa",
}

OCCUPATION_SEEDS = {
    "worker", "skilled worker", "craftsman", "professional", "health professional",
    "medical practitioner", "educator", "businessperson", "merchant", "scientist",
    "artist", "writer", "performer", "entertainer", "musician", "athlete",
    "serviceman", "military officer", "police officer", "lawman", "clergyman",
    "aviator", "employee", "laborer", "labourer", "technician", "operator",
    "designer", "architect", "journalist", "photographer", "cook", "waiter",
    "driver", "librarian", "lawyer", "judge", "accountant", "engineer",
    "farmer", "gardener", "mechanic", "electrician", "plumber", "carpenter",
    "baker", "butcher", "tailor", "barber", "hairdresser", "dentist", "nurse",
    "physician", "surgeon", "veterinarian", "pharmacist", "therapist",
    "politician", "diplomat", "official", "civil servant", "clerk", "secretary",
    "salesperson", "shopkeeper", "banker", "broker", "economist",
    "historian", "psychologist", "teacher", "professor", "coach", "trainer",
    "translator", "interpreter", "pilot", "sailor", "soldier", "firefighter",
    "postman", "caretaker", "janitor", "guard", "detective", "reporter", "editor",
    "programmer", "analyst", "developer", "author", "barista", "brewer", "monk", "nun",
    "bartender", "cashier", "receptionist", "waitress", "cleaner", "welder", "roofer", "mason",
}

NON_OCCUPATION_HYPERNYMS = {
    "adult", "male", "female", "parent", "male sibling", "female sibling",
    "sibling", "offspring", "child", "relative", "kinsman", "kinswoman",
    "spouse", "ancestor", "descendant", "juvenile", "friend", "associate",
    "acquaintance", "visitor", "guest", "stranger", "intruder",
}

BAD_ANTONYMS = {
    ("light", "heavy"), ("heavy", "light"),
    ("light", "dark"), ("dark", "light"),
    ("hard", "soft"), ("soft", "hard"),
}

STOP_TERMS = {
    "a", "an", "the", "this", "that", "these", "those", "one", "two", "someone",
    "something", "anything", "everything", "nothing", "somebody", "anybody",
    "everyone", "nobody", "both", "each", "either", "neither", "other", "another",
    "very", "good", "bad", "be", "have", "do", "make", "get", "go", "it", "they",
    "we", "you", "i", "he", "she", "me", "us", "them", "him", "her", "my", "your",
    "its", "our", "their", "entity", "physical entity", "abstract entity",
    "abstraction", "object", "thing", "unit", "whole", "group",
}

CLEAN_RE = re.compile(r"^[a-z][a-z' -]{0,30}$")
WN_LINE_RE = re.compile(
    r'^@wordnet31\.(\d)(\d{8})(\d{3})\d+\.([a-z_]+)\s+kb\.record\s+'
    r'label="([^"]+)"\s+relation=([a-z_]+)\s+value="([^"]+)"'
)
CN_ASSERT_RE = re.compile(r"^/a/\[/r/([^/,]+)/,/c/en/([^/,]+)/?,/c/en/([^/,]+)/?\]")

CN_REL_MAP = {
    "IsA": ("is_a", 1, 0),
    "CapableOf": ("capable_of", 1, 1),
    "NotCapableOf": ("capable_of", -1, 0),
    "HasProperty": ("has_prop", 1, 1),
    "NotHasProperty": ("has_prop", -1, 0),
    "HasPrerequisite": ("requires", 1, 0),
    "Causes": ("causes", 1, 0),
    "PartOf": ("part_of_rev", 1, 0),
    "HasA": ("has_part", 1, 0),
    "AtLocation": ("at_loc", 1, 1),
    "MadeOf": ("made_of", 1, 0),
    "UsedFor": ("used_for", 1, 1),
    "Antonym": ("antonym_of", 1, 0),
}

METAL_GROUPS = {
    "alkali metal",
    "alkaline earth metal",
    "transition metal",
    "post-transition metal",
    "lanthanide",
    "actinide",
}

# Explicit high-precision axioms (subject, rel, object, polarity, weight, isDefault)
CORE_AXIOMS = [
    # Taxonomic spine & living/nonliving
    ("mammal", "is_a", "animal", 1, 1.0, 0),
    ("bird", "is_a", "animal", 1, 1.0, 0),
    ("reptile", "is_a", "animal", 1, 1.0, 0),
    ("fish", "is_a", "animal", 1, 1.0, 0),
    ("amphibian", "is_a", "animal", 1, 1.0, 0),
    ("insect", "is_a", "animal", 1, 1.0, 0),
    ("animal", "is_a", "living", 1, 1.0, 0),
    ("plant", "is_a", "living", 1, 1.0, 0),
    ("tree", "is_a", "plant", 1, 1.0, 0),
    ("flower", "is_a", "plant", 1, 1.0, 0),
    ("machine", "is_a", "nonliving", 1, 1.0, 0),
    ("metal", "is_a", "nonliving", 1, 1.0, 0),
    ("rock", "is_a", "nonliving", 1, 1.0, 0),
    ("human", "is_a", "mammal", 1, 1.0, 0),
    ("person", "is_a", "human", 1, 1.0, 0),
    ("man", "is_a", "human", 1, 1.0, 0),
    ("woman", "is_a", "human", 1, 1.0, 0),
    ("human", "has_prop", "mortal", 1, 1.0, 0),
    ("living", "has_prop", "mortal", 1, 1.0, 0),
    ("pig", "is_a", "mammal", 1, 1.0, 0),
    ("dog", "is_a", "mammal", 1, 1.0, 0),
    ("cat", "is_a", "mammal", 1, 1.0, 0),
    ("terrier", "is_a", "dog", 1, 1.0, 0),
    ("bat", "is_a", "mammal", 1, 1.0, 0),
    ("whale", "is_a", "mammal", 1, 1.0, 0),
    ("dolphin", "is_a", "mammal", 1, 1.0, 0),
    ("penguin", "is_a", "bird", 1, 1.0, 0),
    ("ostrich", "is_a", "bird", 1, 1.0, 0),
    ("emu", "is_a", "bird", 1, 1.0, 0),
    ("kiwi", "is_a", "bird", 1, 1.0, 0),
    ("sparrow", "is_a", "bird", 1, 1.0, 0),
    ("eagle", "is_a", "bird", 1, 1.0, 0),
    ("robin", "is_a", "bird", 1, 1.0, 0),
    ("salmon", "is_a", "fish", 1, 1.0, 0),
    ("shark", "is_a", "fish", 1, 1.0, 0),
    ("trout", "is_a", "fish", 1, 1.0, 0),
    # Prerequisites
    ("fly", "requires", "wings", 1, 1.0, 0),
    ("photosynthesize", "requires", "chlorophyll", 1, 1.0, 0),
    ("breathe_underwater", "requires", "gills", 1, 1.0, 0),
    ("rust", "requires", "iron", 1, 1.0, 0),
    ("swim", "requires", "water", 1, 1.0, 0),
    # Taxonomic defaults & exceptions
    ("mammal", "capable_of", "fly", -1, 0.95, 1),
    ("bat", "capable_of", "fly", 1, 0.99, 0),
    ("bat", "has_part", "wings", 1, 1.0, 0),
    ("bird", "capable_of", "fly", 1, 0.90, 1),
    ("bird", "has_part", "wings", 1, 1.0, 1),
    ("penguin", "capable_of", "fly", -1, 1.0, 0),
    ("ostrich", "capable_of", "fly", -1, 1.0, 0),
    ("emu", "capable_of", "fly", -1, 1.0, 0),
    ("kiwi", "capable_of", "fly", -1, 1.0, 0),
    ("penguin", "capable_of", "swim", 1, 1.0, 0),
    ("fish", "capable_of", "swim", 1, 0.95, 1),
    ("fish", "capable_of", "breathe_underwater", 1, 0.95, 1),
    ("fish", "has_part", "gills", 1, 1.0, 1),
    ("whale", "capable_of", "swim", 1, 1.0, 0),
    ("whale", "capable_of", "breathe_underwater", -1, 1.0, 0),
    ("dolphin", "capable_of", "swim", 1, 1.0, 0),
    ("dolphin", "capable_of", "breathe_underwater", -1, 1.0, 0),
    ("animal", "capable_of", "photosynthesize", -1, 1.0, 0),
    ("plant", "capable_of", "photosynthesize", 1, 0.95, 1),
    ("plant", "has_part", "chlorophyll", 1, 0.95, 1),
    ("machine", "capable_of", "photosynthesize", -1, 1.0, 0),
    ("machine", "capable_of", "breathe_underwater", -1, 1.0, 0),
    ("living", "has_prop", "alive", 1, 1.0, 1),
    ("nonliving", "has_prop", "alive", -1, 1.0, 0),
    # Metals & states of matter
    ("metal", "has_prop", "solid", 1, 0.95, 1),
    ("metal", "has_prop", "conductive", 1, 0.95, 1),
    ("mercury", "is_a", "metal", 1, 1.0, 0),
    ("mercury", "has_prop", "liquid", 1, 1.0, 0),
    ("bromine", "has_prop", "liquid", 1, 1.0, 0),
    ("iron", "is_a", "metal", 1, 1.0, 0),
    ("iron", "capable_of", "rust", 1, 1.0, 0),
    ("gold", "is_a", "metal", 1, 1.0, 0),
    ("gold", "capable_of", "rust", -1, 1.0, 0),
    ("water", "has_prop", "liquid", 1, 1.0, 1),
    ("ice", "has_prop", "solid", 1, 1.0, 0),
    ("steam", "has_prop", "gas", 1, 1.0, 0),
    # Basic antonyms (excluding polysemous light/heavy, light/dark, hard/soft)
    ("alive", "antonym_of", "dead", 1, 1.0, 0),
    ("living", "antonym_of", "nonliving", 1, 1.0, 0),
    ("mortal", "antonym_of", "immortal", 1, 1.0, 0),
    ("hot", "antonym_of", "cold", 1, 1.0, 0),
    ("fast", "antonym_of", "slow", 1, 1.0, 0),
    ("big", "antonym_of", "small", 1, 1.0, 0),
    ("open", "antonym_of", "closed", 1, 1.0, 0),
    ("wet", "antonym_of", "dry", 1, 1.0, 0),
    ("true", "antonym_of", "false", 1, 1.0, 0),
    # Review #5 (Opus B4): material, colour shade, and room taxonomies
    ("silver", "is_a", "metal", 1, 1.0, 0),
    ("copper", "is_a", "metal", 1, 1.0, 0),
    ("steel", "is_a", "metal", 1, 1.0, 0),
    ("brass", "is_a", "metal", 1, 1.0, 0),
    ("bronze", "is_a", "metal", 1, 1.0, 0),
    ("aluminum", "is_a", "metal", 1, 1.0, 0),
    ("aluminium", "is_a", "metal", 1, 1.0, 0),
    ("tin", "is_a", "metal", 1, 1.0, 0),
    ("lead", "is_a", "metal", 1, 1.0, 0),
    ("zinc", "is_a", "metal", 1, 1.0, 0),
    ("nickel", "is_a", "metal", 1, 1.0, 0),
    ("titanium", "is_a", "metal", 1, 1.0, 0),
    ("pewter", "is_a", "metal", 1, 1.0, 0),
    ("oak", "is_a", "wood", 1, 1.0, 0),
    ("pine", "is_a", "wood", 1, 1.0, 0),
    ("cedar", "is_a", "wood", 1, 1.0, 0),
    ("birch", "is_a", "wood", 1, 1.0, 0),
    ("maple", "is_a", "wood", 1, 1.0, 0),
    ("walnut", "is_a", "wood", 1, 1.0, 0),
    ("ash", "is_a", "wood", 1, 1.0, 0),
    ("mahogany", "is_a", "wood", 1, 1.0, 0),
    ("bamboo", "is_a", "wood", 1, 1.0, 0),
    ("timber", "is_a", "wood", 1, 1.0, 0),
    ("porcelain", "is_a", "ceramic", 1, 1.0, 0),
    ("ceramic ware", "is_a", "ceramic", 1, 1.0, 0),
    ("stoneware", "is_a", "ceramic", 1, 1.0, 0),
    ("earthenware", "is_a", "ceramic", 1, 1.0, 0),
    ("terracotta", "is_a", "ceramic", 1, 1.0, 0),
    ("granite", "is_a", "stone", 1, 1.0, 0),
    ("marble", "is_a", "stone", 1, 1.0, 0),
    ("slate", "is_a", "stone", 1, 1.0, 0),
    ("limestone", "is_a", "stone", 1, 1.0, 0),
    ("sandstone", "is_a", "stone", 1, 1.0, 0),
    ("cotton", "is_a", "fabric", 1, 1.0, 0),
    ("wool", "is_a", "fabric", 1, 1.0, 0),
    ("silk", "is_a", "fabric", 1, 1.0, 0),
    ("linen", "is_a", "fabric", 1, 1.0, 0),
    ("canvas", "is_a", "fabric", 1, 1.0, 0),
    ("metal", "is_a", "material", 1, 1.0, 0),
    ("wood", "is_a", "material", 1, 1.0, 0),
    ("ceramic", "is_a", "material", 1, 1.0, 0),
    ("stone", "is_a", "material", 1, 1.0, 0),
    ("fabric", "is_a", "material", 1, 1.0, 0),
    ("glass", "is_a", "material", 1, 1.0, 0),
    ("plastic", "is_a", "material", 1, 1.0, 0),
    ("rubber", "is_a", "material", 1, 1.0, 0),
    ("leather", "is_a", "material", 1, 1.0, 0),
    ("paper", "is_a", "material", 1, 1.0, 0),
    ("cardboard", "is_a", "material", 1, 1.0, 0),
    ("brick", "is_a", "material", 1, 1.0, 0),
    ("clay", "is_a", "material", 1, 1.0, 0),
    ("concrete", "is_a", "material", 1, 1.0, 0),
    ("navy", "is_a", "blue", 1, 1.0, 0),
    ("indigo", "is_a", "blue", 1, 1.0, 0),
    ("cobalt", "is_a", "blue", 1, 1.0, 0),
    ("azure", "is_a", "blue", 1, 1.0, 0),
    ("cyan", "is_a", "blue", 1, 1.0, 0),
    ("teal", "is_a", "blue", 1, 1.0, 0),
    ("turquoise", "is_a", "blue", 1, 1.0, 0),
    ("crimson", "is_a", "red", 1, 1.0, 0),
    ("scarlet", "is_a", "red", 1, 1.0, 0),
    ("maroon", "is_a", "red", 1, 1.0, 0),
    ("burgundy", "is_a", "red", 1, 1.0, 0),
    ("emerald", "is_a", "green", 1, 1.0, 0),
    ("olive", "is_a", "green", 1, 1.0, 0),
    ("lime", "is_a", "green", 1, 1.0, 0),
    ("jade", "is_a", "green", 1, 1.0, 0),
    ("amber", "is_a", "yellow", 1, 1.0, 0),
    ("violet", "is_a", "purple", 1, 1.0, 0),
    ("lavender", "is_a", "purple", 1, 1.0, 0),
    ("magenta", "is_a", "purple", 1, 1.0, 0),
    ("lilac", "is_a", "purple", 1, 1.0, 0),
    ("ivory", "is_a", "white", 1, 1.0, 0),
    ("cream", "is_a", "white", 1, 1.0, 0),
    ("beige", "is_a", "brown", 1, 1.0, 0),
    ("tan", "is_a", "brown", 1, 1.0, 0),
    ("khaki", "is_a", "brown", 1, 1.0, 0),
    ("charcoal", "is_a", "gray", 1, 1.0, 0),
    ("cellar", "is_a", "room", 1, 1.0, 0),
    ("basement", "is_a", "room", 1, 1.0, 0),
    ("attic", "is_a", "room", 1, 1.0, 0),
    ("bedroom", "is_a", "room", 1, 1.0, 0),
    ("bathroom", "is_a", "room", 1, 1.0, 0),
    ("kitchen", "is_a", "room", 1, 1.0, 0),
    ("pantry", "is_a", "room", 1, 1.0, 0),
    ("hallway", "is_a", "room", 1, 1.0, 0),
    ("lobby", "is_a", "room", 1, 1.0, 0),
    ("office", "is_a", "room", 1, 1.0, 0),
    ("study", "is_a", "room", 1, 1.0, 0),
    ("nursery", "is_a", "room", 1, 1.0, 0),
    ("garage", "is_a", "room", 1, 1.0, 0),
    ("parlor", "is_a", "room", 1, 1.0, 0),
]


def clean_term(raw: str, max_spaces: int = 1) -> str | None:
    t = raw.strip().lower().replace("_", " ")
    t = re.sub(r"\s+", " ", t)
    if not t or t in STOP_TERMS or len(t) > 32:
        return None
    if t.count(" ") > max_spaces:
        return None
    if not CLEAN_RE.match(t):
        return None
    return t


def is_clean_pair(s: str | None, r: str, o: str | None) -> bool:
    if not s or not o or s == o:
        return False
    if r == "is_a" and o in {"entity", "physical entity", "abstraction", "object", "thing"}:
        return False
    if r == "is_a" and o.startswith(("in ", "at ", "on ", "of ", "for ", "from ", "to ", "with ")):
        return False
    return True


def add_triple(
    store: dict[tuple[str, int, str], list],
    src_counts: Counter,
    s: str,
    rel: str,
    o: str,
    pol: int,
    wt: float,
    source: str,
    is_default: int,
    override: bool = False,
) -> bool:
    if not s or not o or s == o:
        return False
    ri = REL_IDX[rel]
    si = SRC_IDX[source]
    key = (s, ri, o)
    existing = store.get(key)
    if existing is not None:
        if not override and existing[5] <= si:
            return False
        # Replace lower-priority source
        old_src = SOURCES[existing[5]]
        src_counts[old_src] -= 1
    store[key] = [s, ri, o, pol, round(float(wt), 2), si, is_default]
    src_counts[source] += 1
    return True


def load_core(store, src_counts):
    for s, r, o, pol, wt, is_def in CORE_AXIOMS:
        add_triple(store, src_counts, s, r, o, pol, wt, "commonsense-core", is_def, override=True)


def load_geo_types(path: Path, store, src_counts):
    """Attach is_a city / country for gazetteer entries in models/common/assets/knowledge/types.json."""
    if not path.exists():
        return 0
    rows = json.loads(path.read_text(encoding="utf-8"))
    added = 0
    for row in rows:
        if not isinstance(row, list) or len(row) < 2:
            continue
        name = clean_term(row[0])
        kind = row[1]
        if not name or name in STOP_TERMS:
            continue
        if kind == "k.geo.city":
            if add_triple(store, src_counts, name, "is_a", "city", 1, 1.0, "commonsense-core", 0, override=True):
                added += 1
        elif kind == "k.geo.country":
            if add_triple(store, src_counts, name, "is_a", "country", 1, 1.0, "commonsense-core", 0, override=True):
                added += 1
    return added


def load_pubchem(path: Path, store, src_counts):
    with path.open("r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            name = clean_term(row["Name"])
            if not name:
                continue
            state_raw = (row["StandardState"] or "").strip().lower()
            state = None
            if "solid" in state_raw:
                state = "solid"
            elif "liquid" in state_raw:
                state = "liquid"
            elif "gas" in state_raw:
                state = "gas"
            group = clean_term(row["GroupBlock"])
            add_triple(store, src_counts, name, "is_a", "element", 1, 1.0, "pubchem-elements", 0, override=True)
            if group:
                if group in METAL_GROUPS:
                    add_triple(store, src_counts, name, "is_a", "metal", 1, 1.0, "pubchem-elements", 0, override=True)
                else:
                    add_triple(store, src_counts, name, "is_a", group, 1, 1.0, "pubchem-elements", 0, override=True)
            if state:
                is_expected = "expected" in state_raw
                add_triple(
                    store, src_counts, name, "has_prop", state, 1,
                    0.9 if is_expected else 1.0,
                    "pubchem-elements", 1 if is_expected else 0, override=True,
                )


def load_wordnet(path: Path, store, src_counts, max_triples: int = 20000):
    # Track noun hypernyms per label, prioritizing concrete physical WordNet synset ranges
    # (02 animal, 03 artifact, 07 food, 12-13 plant) over 01 act/event or 04 attribute/color
    # because wordnet31.sop.gz is ordered by synset offset rather than sense frequency.
    def synset_priority(syn: str, sense: str) -> tuple[int, int, str]:
        pfx = syn[:2]
        is_sense1 = 0 if sense == "001" else 1
        # Concrete physical entities first: artifacts (03-04? 03), animals (02), food (07), plants (11-13)
        if pfx in ("02", "03", "07", "11", "12", "13"):
            dom_rank = 0
        elif pfx in ("05", "06", "09", "10", "14"):
            dom_rank = 1
        elif pfx in ("04", "08"):
            dom_rank = 2
        else:
            dom_rank = 3
        return (dom_rank, is_sense1, syn)

    syn_hyper: dict[str, list[tuple[tuple[int, int, str], str]]] = defaultdict(list)
    extra_edges: list[tuple[str, str, str]] = []
    seen_hyper: set[tuple[str, str]] = set()
    kept_extra: set[tuple[str, str, str]] = set()

    with gzip.open(path, "rt", encoding="utf-8", errors="ignore") as f:
        for line in f:
            if not line.startswith("@wordnet31."):
                continue
            m = WN_LINE_RE.match(line)
            if not m:
                continue
            pos, synset, sense, _tag, label_raw, rel, value_raw = m.groups()
            if rel not in ("hypernym", "instance_of", "part_of", "has_part", "antonym"):
                continue
            if pos not in ("1", "2"):  # nouns & verbs
                continue
            s = clean_term(label_raw)
            o = clean_term(value_raw)
            if not is_clean_pair(s, "is_a" if rel in ("hypernym", "instance_of") else rel, o):
                continue

            if rel in ("hypernym", "instance_of"):
                if pos != "1":
                    continue
                if (s, o) not in seen_hyper:
                    seen_hyper.add((s, o))
                    syn_hyper[s].append((synset_priority(synset, sense), o))
            elif rel == "part_of":
                tup = (o, "has_part", s)
                if tup not in kept_extra and len(extra_edges) < 5000:
                    kept_extra.add(tup)
                    extra_edges.append(tup)
            elif rel == "has_part":
                tup = (s, "has_part", o)
                if tup not in kept_extra and len(extra_edges) < 5000:
                    kept_extra.add(tup)
                    extra_edges.append(tup)
            elif rel == "antonym":
                if s < o and (s, o) not in BAD_ANTONYMS:
                    tup = (s, "antonym_of", o)
                    if tup not in kept_extra and len(extra_edges) < 8000:
                        kept_extra.add(tup)
                        extra_edges.append(tup)

    hyper_edges: dict[str, list[str]] = {}
    for s, items in syn_hyper.items():
        if s not in HUMAN_SINKS and any(o not in HUMAN_SINKS for _p, o in items):
            items = [x for x in items if x[1] not in HUMAN_SINKS]
        items = [x for x in items if (s, x[1]) not in BAD_ISA]
        items.sort(key=lambda x: (x[0], " " in x[1], len(x[1]), x[1]))
        ordered: list[str] = []
        for _prio, o in items:
            if o not in ordered:
                ordered.append(o)
                if len(ordered) >= 2:
                    break
        hyper_edges[s] = ordered

    # Filter hypernym graph to be acyclic and prefer single-word & depth 2-8 nodes.
    # Build single-parent map avoiding cycles.
    parent: dict[str, str] = {}

    def creates_cycle(child: str, cand: str) -> bool:
        cur = cand
        steps = 0
        while cur in parent and steps < 25:
            if cur == child:
                return True
            cur = parent[cur]
            steps += 1
        return steps >= 25

    def depth_of(node: str) -> int:
        d = 0
        cur = node
        seen = set()
        while cur in parent and cur not in seen and d < 20:
            seen.add(cur)
            cur = parent[cur]
            d += 1
        return d

    # Prioritize single-word labels first
    ordered_terms = sorted(hyper_edges.keys(), key=lambda t: (" " in t, len(t), t))
    for s in ordered_terms:
        for o in hyper_edges[s]:
            if s not in parent and not creates_cycle(s, o):
                parent[s] = o
                break

    # Keep triples within depth 1..8 (root depth=0 is top category) and cap at max_triples.
    # Always prioritize core animal/plant/food/tool/vehicle/body/material terms.
    wn_budget = max_triples
    chosen_isa: list[tuple[str, str]] = []
    # Keep single-word edges first
    for s in sorted(parent.keys(), key=lambda t: (" " in t or " " in parent[t], len(t) + len(parent[t]), t)):
        d = depth_of(s)
        if 1 <= d <= 9:
            chosen_isa.append((s, parent[s]))
    # Ensure bridge nodes along any kept chain remain connected
    keep_nodes = set()
    kept_isa_set = set()
    for s, o in chosen_isa:
        if len(kept_isa_set) >= int(wn_budget * 0.78):
            break
        # Add s -> o and skip overly long chains
        cur = s
        steps = 0
        while cur in parent and steps < 8:
            p = parent[cur]
            if (cur, p) not in kept_isa_set:
                kept_isa_set.add((cur, p))
                keep_nodes.add(cur)
                keep_nodes.add(p)
            cur = p
            steps += 1

    for s, o in sorted(kept_isa_set):
        add_triple(store, src_counts, s, "is_a", o, 1, 1.0, "wordnet-3.1", 0)

    added = len(kept_isa_set)
    for s, rel, o in extra_edges:
        if added >= wn_budget:
            break
        if rel == "antonym_of" or (s in keep_nodes or o in keep_nodes):
            if add_triple(store, src_counts, s, rel, o, 1, 1.0, "wordnet-3.1", 0):
                added += 1

    return parent


def load_sop_commons(knowledge_dir: Path, store, src_counts):
    for d in sorted(knowledge_dir.glob("commons-*-v1")):
        for sf in sorted(d.glob("sources-*.csv.gz")):
            with gzip.open(sf, "rt", encoding="utf-8", errors="ignore") as f:
                reader = csv.DictReader(f)
                for row in reader:
                    assertion = row.get("assertion", "")
                    m = CN_ASSERT_RE.match(assertion)
                    if not m:
                        continue
                    cn_rel, raw_s, raw_o = m.groups()
                    if cn_rel not in CN_REL_MAP:
                        continue
                    s = clean_term(raw_s)
                    o = clean_term(raw_o)
                    rel, pol, is_def = CN_REL_MAP[cn_rel]
                    if rel == "part_of_rev":
                        s, o, rel = o, s, "has_part"
                    if not is_clean_pair(s, rel, o):
                        continue
                    add_triple(store, src_counts, s, rel, o, pol, 0.85 if is_def else 1.0, "sop-commons", is_def)


def load_conceptnet(path: Path, store, src_counts, max_triples: int = 24000, min_weight: float = 2.0):
    candidates: list[tuple[float, str, str, str, int, int]] = []
    cn_isa: dict[str, list[tuple[float, str]]] = defaultdict(list)
    # Single-pass streaming over ConceptNet 5.7 English assertions
    with gzip.open(path, "rt", encoding="utf-8", errors="ignore") as f:
        for line in f:
            if "\t/c/en/" not in line:
                continue
            parts = line.split("\t")
            if len(parts) < 5:
                continue
            cn_rel_raw, start, end, meta_raw = parts[1], parts[2], parts[3], parts[4]
            if not cn_rel_raw.startswith("/r/"):
                continue
            cn_rel = cn_rel_raw[3:]
            if cn_rel not in CN_REL_MAP:
                continue
            if not start.startswith("/c/en/") or not end.startswith("/c/en/"):
                continue
            # Quick pre-filter on weight before json.loads for speed
            if '"weight": ' not in meta_raw:
                continue
            try:
                meta = json.loads(meta_raw)
                wt = float(meta.get("weight", 0.0))
            except Exception:
                continue
            if wt < (1.0 if cn_rel == "IsA" else min_weight):
                continue
            s_tok = start[6:].split("/", 1)[0]
            o_tok = end[6:].split("/", 1)[0]
            s = clean_term(s_tok)
            o = clean_term(o_tok)
            rel, pol, is_def = CN_REL_MAP[cn_rel]
            if rel == "part_of_rev":
                s, o, rel = o, s, "has_part"
            if not is_clean_pair(s, rel, o):
                continue
            if rel == "antonym_of" and (s, o) in BAD_ANTONYMS:
                continue
            if rel == "is_a" and pol == 1 and s != o:
                cn_isa[s].append((wt, o))
            if wt < min_weight:
                continue
            candidates.append((wt, s, rel, o, pol, is_def))

    # Highest weight first, prefer single-word pairs, keep balanced relations.
    candidates.sort(key=lambda x: (-x[0], " " in x[1] or " " in x[3], x[2], x[1], x[3]))
    for s in cn_isa:
        cn_isa[s].sort(key=lambda x: (-x[0], " " in x[1], x[1]))
    per_rel = Counter()
    rel_cap = {
        "is_a": 5500,
        "capable_of": 4000,
        "has_prop": 3500,
        "has_part": 3000,
        "at_loc": 3500,
        "used_for": 3000,
        "causes": 2000,
        "made_of": 1200,
        "requires": 2000,
        "antonym_of": 2000,
    }
    added = 0
    for wt, s, rel, o, pol, is_def in candidates:
        if added >= max_triples:
            break
        if per_rel[rel] >= rel_cap.get(rel, 2000):
            continue
        conf = min(0.95, 0.70 + 0.05 * min(wt - 1.0, 5.0)) if is_def else min(1.0, 0.85 + 0.03 * min(wt - 1.0, 5.0))
        if add_triple(store, src_counts, s, rel, o, pol, conf, "conceptnet-5.7", is_def):
            per_rel[rel] += 1
            added += 1
    return per_rel, len(candidates), cn_isa


def backfill_everyday_parents(
    store: dict[tuple[str, int, str], list],
    src_counts: Counter,
    wn_parent: dict[str, str],
    cn_isa: dict[str, list[tuple[float, str]]],
) -> dict[str, int]:
    """Ensure concepts appearing in used_for/at_loc/made_of/has_part/capable_of have everyday is_a parents."""
    isa_ri = REL_IDX["is_a"]
    target_ris = {REL_IDX[r] for r in ("used_for", "at_loc", "made_of", "has_part", "capable_of")}
    parents_by_child: dict[str, set[str]] = defaultdict(set)
    need_terms: set[str] = set()
    for s, ri, o, pol, _wt, _si, _def in store.values():
        if ri == isa_ri and pol == 1:
            parents_by_child[s].add(o)
            need_terms.add(s)
        if ri in target_ris and pol == 1:
            need_terms.add(s)
            need_terms.add(o)

    def reaches(start: str, target: str) -> bool:
        seen = set()
        stack = [start]
        while stack:
            cur = stack.pop()
            if cur == target:
                return True
            if cur in seen or len(seen) > 40:
                continue
            seen.add(cur)
            stack.extend(parents_by_child.get(cur, ()))
        return False

    def try_add_isa(child: str, par: str, wt: float, source: str) -> bool:
        if not child or not par or child == par or par in parents_by_child.get(child, ()):
            return False
        if reaches(par, child):
            return False
        if add_triple(store, src_counts, child, "is_a", par, 1, wt, source, 0):
            parents_by_child[child].add(par)
            return True
        return False

    # Dynamic supertype degree from the graph itself (no hardcoded noun list).
    child_count: Counter = Counter()
    for _c, pars in parents_by_child.items():
        for p in pars:
            child_count[p] += 1

    added_cn_missing = 0
    added_wn_missing = 0
    added_cn_everyday = 0
    for term in sorted(need_terms):
        has_parent = bool(parents_by_child.get(term))
        cn_list = sorted(
            cn_isa.get(term, []),
            key=lambda x: (-x[0], -(child_count[x[1]] if child_count[x[1]] <= 350 else 0), x[1]),
        )
        added_here = 0
        if not has_parent:
            # Prefer ConceptNet IsA to a well-populated non-generic category or high-weight parent first.
            for wt, par in cn_list:
                cc = child_count[par]
                if cc > 500:
                    continue
                if (wt >= 2.5 or (wt >= 2.0 and cc >= 8) or (wt >= 1.0 and cc >= 40)) and " " not in par:
                    conf = min(1.0, 0.85 + 0.03 * min(wt - 1.0, 5.0))
                    if try_add_isa(term, par, conf, "conceptnet-5.7"):
                        added_cn_missing += 1
                        added_here += 1
                        has_parent = True
                        if added_here >= 2:
                            break
            # Also walk concrete-priority WordNet acyclic single-parent chain up to 4 hops.
            cur = term
            for _ in range(4):
                p = wn_parent.get(cur)
                if not p:
                    break
                if try_add_isa(cur, p, 1.0, "wordnet-3.1"):
                    added_wn_missing += 1
                cur = p
        else:
            # Ensure concrete-priority WordNet chain is connected up to 4 hops even when term had a partial edge.
            cur = term
            for _ in range(4):
                p = wn_parent.get(cur)
                if not p:
                    break
                if cur == term or not parents_by_child.get(cur):
                    if try_add_isa(cur, p, 1.0, "wordnet-3.1"):
                        added_wn_missing += 1
                cur = p
            # Also attach up to 2 single-word ConceptNet everyday parents into well-populated non-generic categories.
            for wt, par in cn_list:
                cc = child_count[par]
                if cc > 500:
                    continue
                if (wt >= 3.5 or (wt >= 2.0 and cc >= 20) or (wt >= 1.0 and cc >= 40)) and " " not in par:
                    conf = min(1.0, 0.85 + 0.03 * min(wt - 1.0, 5.0))
                    if try_add_isa(term, par, conf, "conceptnet-5.7"):
                        added_cn_everyday += 1
                        added_here += 1
                        if added_here >= 2:
                            break
    return {
        "termsChecked": len(need_terms),
        "addedCnMissing": added_cn_missing,
        "addedWnMissing": added_wn_missing,
        "addedCnEveryday": added_cn_everyday,
    }


def purge_nonhuman_to_human_isa(
    store: dict[tuple[str, int, str], list],
    src_counts: Counter,
) -> int:
    """Remove wrong-sense is_a edges that route animals, plants, food or artifacts into human roles."""
    isa_ri = REL_IDX["is_a"]
    nonhuman_roots = {
        "nonliving", "machine", "vehicle", "car", "bus", "boat", "ship", "aircraft",
        "tool", "hand tool", "implement", "instrument", "device", "appliance",
        "furniture", "clothing", "garment", "fabric", "container", "vessel",
        "building", "structure", "material", "substance", "metal", "element",
        "chemical", "liquid", "gas", "rock", "mineral", "plant", "tree", "flower",
        "fruit", "vegetable", "food", "meat", "bird", "fish", "reptile", "amphibian",
        "insect", "artifact",
    }
    animal_roots = {"animal", "mammal"}

    parents: dict[str, set[str]] = defaultdict(set)
    for s, ri, o, pol, _wt, _si, _def in store.values():
        if ri == isa_ri and pol == 1:
            parents[s].add(o)

    def reaches_any(start: str, targets: set[str], block: set[str] | None = None, max_hops: int = 6) -> bool:
        if start in targets:
            return True
        seen = {start}
        frontier = [(start, 0)]
        while frontier:
            cur, d = frontier.pop()
            if d >= max_hops:
                continue
            for p in parents.get(cur, ()):
                if block and p in block:
                    continue
                if p in targets:
                    return True
                if p not in seen:
                    seen.add(p)
                    frontier.append((p, d + 1))
        return False

    all_nodes = set(parents.keys()) | {o for ps in parents.values() for o in ps}
    nonhuman_nodes = {
        n for n in all_nodes
        if n not in HUMAN_SINKS
        and (
            reaches_any(n, nonhuman_roots, block=HUMAN_SINKS, max_hops=6)
            or reaches_any(n, animal_roots, block=HUMAN_SINKS, max_hops=6)
        )
    }
    removed = 0
    for key in list(store.keys()):
        s, ri, o, pol, _wt, si, _def = store[key]
        if ri != isa_ri or pol != 1:
            continue
        if (s, o) in BAD_ISA or (s in nonhuman_nodes and o in HUMAN_SINKS and s not in HUMAN_SINKS):
            del store[key]
            src_counts[SOURCES[si]] -= 1
            removed += 1
    return removed


def load_currencies(db_path: Path) -> list[dict]:
    """Extract CLDR 48 k.units.currency records verbatim from basics-0.sqlite.gz."""
    if not db_path.exists():
        return []
    slot_re = re.compile(r'([a-z_]+)=("([^"]*)"|[^\s]+)')
    raw = gzip.open(db_path).read()
    with tempfile.NamedTemporaryFile() as tmp:
        tmp.write(raw)
        tmp.flush()
        con = sqlite3.connect(tmp.name)
        rows = con.execute(
            "SELECT id, sop FROM fact WHERE sop LIKE '% k.units.currency %' ORDER BY id"
        ).fetchall()
    out = []
    for rec_id, sop in rows:
        body = sop.split(" ", 2)[2] if sop.count(" ") >= 2 else ""
        slots: dict[str, list[str]] = {}
        for m in slot_re.finditer(body):
            k = m.group(1)
            v = m.group(3) if m.group(3) is not None else m.group(2)
            slots.setdefault(k, []).append(v)
        code = (slots.get("code") or [""])[0].strip()
        name = (slots.get("name") or [""])[0].strip()
        unit = (slots.get("unit") or [""])[0].strip()
        countries = [c.strip() for c in slots.get("country", []) if c.strip()]
        source = (slots.get("core.source") or ["cldr 48"])[0].strip()
        if code and name and countries:
            out.append({
                "id": rec_id,
                "code": code,
                "name": name,
                "unit": unit,
                "countries": countries,
                "source": source,
            })
    return out


def load_occupations(wn_path: Path, types_path: Path, store, src_counts) -> int:
    """Derive occupation roles from WordNet 3.1 noun.person hierarchy (sense 001) + k.people.role."""
    children: dict[str, set[str]] = defaultdict(set)
    sense1_hyper: dict[str, set[str]] = defaultdict(set)
    if wn_path.exists():
        with gzip.open(wn_path, "rt", encoding="utf-8", errors="ignore") as f:
            for line in f:
                if not line.startswith("@wordnet31.1"):
                    continue
                m = WN_LINE_RE.match(line)
                if not m:
                    continue
                _pos, syn, sense, _tag, label_raw, rel, value_raw = m.groups()
                if rel != "hypernym":
                    continue
                s = clean_term(label_raw, max_spaces=2)
                o = clean_term(value_raw, max_spaces=2)
                if not s or not o or s == o:
                    continue
                if sense == "001":
                    sense1_hyper[s].add(o)
                    if (syn.startswith("09") or syn.startswith("10")) and " " not in s:
                        children[o].add(s)

    from collections import deque
    occ: set[str] = set()
    q = deque((seed, 0) for seed in OCCUPATION_SEEDS)
    while q:
        cur, depth = q.popleft()
        if cur in occ or depth > 3:
            continue
        # Skip kinship/demographic/social-relationship nouns whose primary sense is non-occupational
        if cur not in OCCUPATION_SEEDS and (sense1_hyper.get(cur, set()) & NON_OCCUPATION_HYPERNYMS):
            continue
        occ.add(cur)
        for ch in children.get(cur, ()):
            if ch not in occ:
                q.append((ch, depth + 1))

    # Also include curated k.people.role entries from types.json
    core_roles: set[str] = set()
    if types_path.exists():
        rows = json.loads(types_path.read_text(encoding="utf-8"))
        for row in rows:
            if isinstance(row, list) and len(row) >= 2 and row[1] == "k.people.role":
                name = clean_term(row[0], max_spaces=2)
                if name and name not in STOP_TERMS:
                    core_roles.add(name)

    added = 0
    for term in sorted(core_roles):
        if add_triple(store, src_counts, term, "is_a", "occupation", 1, 1.0, "commonsense-core", 0, override=True):
            added += 1
    for term in sorted(occ - core_roles):
        if add_triple(store, src_counts, term, "is_a", "occupation", 1, 1.0, "wordnet-3.1", 0):
            added += 1
    return added


def geo_key_variants(raw: str) -> list[str]:
    """Return normalized geographic term keys (ASCII-folded + original lowercased if distinct)."""
    import unicodedata
    s = raw.strip().lower().replace("\u2019", "'").replace("_", " ").replace(",", " ").replace(".", "")
    s = re.sub(r"\s+", " ", s).strip()
    if not s or s in STOP_TERMS or len(s) > 48 or s.count(" ") > 4:
        return []
    folded = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode("ascii")
    folded = re.sub(r"\s+", " ", folded).strip()
    out: list[str] = []
    if folded and folded not in STOP_TERMS and re.match(r"^[a-z][a-z' -]{0,47}$", folded):
        out.append(folded)
    if s != folded and re.match(r"^[^\W\d_][^\d_=;\"()]{0,47}$", s, re.UNICODE):
        out.append(s)
    return out


def load_places_kb(db_path: Path, store, src_counts) -> tuple[dict[str, str], dict[str, str], set[str], dict[str, int]]:
    """Load sourced Natural Earth 5.1.2 / GeoNames city->country and capital_of facts from places-2.sqlite.gz."""
    if not db_path.exists():
        return {}, {}, set(), {"cities": 0, "countries": 0, "capitals": 0, "purgedNonGeo": 0}
    slot_re = re.compile(r'([a-z_]+)=("([^"]*)"|[^\s]+)')
    raw = gzip.open(db_path).read()
    with tempfile.NamedTemporaryFile() as tmp:
        tmp.write(raw)
        tmp.flush()
        con = sqlite3.connect(tmp.name)
        rows = con.execute(
            "SELECT id, sop FROM fact WHERE sop LIKE '% k.geo.city %' OR sop LIKE '% k.geo.country %' ORDER BY id"
        ).fetchall()
    capitals: dict[str, str] = {}
    countries_capital: dict[str, str] = {}
    geo_terms: set[str] = set()
    cities_n = 0
    countries_n = 0
    for _rec_id, sop in rows:
        parts = sop.split(" ", 2)
        if len(parts) < 3:
            continue
        kind, body = parts[1], parts[2]
        slots: dict[str, str] = {}
        for m in slot_re.finditer(body):
            slots[m.group(1)] = m.group(3) if m.group(3) is not None else m.group(2)
        if kind == "k.geo.country":
            c_raw = slots.get("name", "").strip()
            for c_key in geo_key_variants(c_raw):
                if add_triple(store, src_counts, c_key, "is_a", "country", 1, 1.0, "commonsense-core", 0, override=True):
                    countries_n += 1
                geo_terms.add(c_key)
        elif kind == "k.geo.city":
            city_raw = slots.get("name", "").strip()
            country_raw = slots.get("country", "").strip()
            cap_of = slots.get("capital_of", "").strip()
            city_keys = geo_key_variants(city_raw)
            country_keys = geo_key_variants(country_raw)
            if not city_keys:
                continue
            for city_key in city_keys:
                add_triple(store, src_counts, city_key, "is_a", "city", 1, 1.0, "commonsense-core", 0, override=True)
                geo_terms.add(city_key)
                for country_key in country_keys:
                    if country_key == city_key:
                        continue
                    add_triple(store, src_counts, city_key, "at_loc", country_key, 1, 1.0, "commonsense-core", 0, override=True)
                    add_triple(store, src_counts, country_key, "is_a", "country", 1, 1.0, "commonsense-core", 0, override=True)
                    geo_terms.add(country_key)
                    cities_n += 1
                if cap_of:
                    cap_country_keys = geo_key_variants(cap_of)
                    if cap_country_keys and city_key not in capitals:
                        capitals[city_key] = cap_of
                        for cck in cap_country_keys:
                            countries_capital[cck] = city_raw
                            add_triple(store, src_counts, city_key, "at_loc", cck, 1, 1.0, "commonsense-core", 0, override=True)
                            add_triple(store, src_counts, cck, "is_a", "country", 1, 1.0, "commonsense-core", 0, override=True)
                            geo_terms.add(cck)

    # Purge non-geographic WordNet/ConceptNet is_a senses on pure place names (e.g. rome -> leadership,
    # paris -> plant genus), while preserving homonyms that are everyday English common nouns.
    isa_ri = REL_IDX["is_a"]
    common_roots = {
        "animal", "mammal", "bird", "fish", "reptile", "insect", "plant", "tree", "flower",
        "food", "fruit", "vegetable", "meat", "drink", "tool", "hand tool", "implement",
        "material", "substance", "fabric", "metal", "element", "furniture", "clothing",
        "garment", "room", "color", "colour",
    }
    parents: dict[str, set[str]] = defaultdict(set)
    for s, ri, o, pol, _wt, _si, _def in store.values():
        if ri == isa_ri and pol == 1:
            parents[s].add(o)

    def is_common_noun(term: str) -> bool:
        if term in HUMAN_SINKS or term in common_roots:
            return True
        seen = {term}
        stack = list(parents.get(term, ()))
        for _ in range(120):
            if not stack:
                break
            cur = stack.pop()
            if cur in common_roots or cur in HUMAN_SINKS:
                return True
            if cur not in seen:
                seen.add(cur)
                stack.extend(parents.get(cur, ()))
        return False

    allowed_geo_parents = {"city", "country", "capital", "municipality", "island", "port", "state", "region", "territory", "nation", "continent"}
    purged_non_geo = 0
    for key in list(store.keys()):
        s, ri, o, pol, _wt, si, _def = store[key]
        if ri != isa_ri or pol != 1 or si == SRC_IDX["commonsense-core"]:
            continue
        if s in geo_terms and o not in allowed_geo_parents and not is_common_noun(s):
            del store[key]
            src_counts[SOURCES[si]] -= 1
            purged_non_geo += 1
    return capitals, countries_capital, geo_terms, {
        "cities": cities_n,
        "countries": countries_n,
        "capitals": len(capitals),
        "purgedNonGeo": purged_non_geo,
    }


def purge_geo_kind_at_loc(
    store: dict[tuple[str, int, str], list],
    src_counts: Counter,
    geo_terms: set[str],
) -> list[tuple[str, str]]:
    """Remove at_loc triples where subject is a geographic kind and object is a named place (Opus 2a)."""
    isa_ri = REL_IDX["is_a"]
    at_loc_ri = REL_IDX["at_loc"]
    parents: dict[str, set[str]] = defaultdict(set)
    for s, ri, o, pol, _wt, _si, _def in store.values():
        if ri == isa_ri and pol == 1:
            parents[s].add(o)

    def is_named_place(term: str) -> bool:
        if term in GEO_KINDS or term == "earth":
            return False
        if term in geo_terms or term in NAMED_PLACE_FALLBACK:
            return True
        seen = {term}
        stack = list(parents.get(term, ()))
        for _ in range(80):
            if not stack:
                break
            cur = stack.pop()
            if cur in NAMED_PLACE_ROOTS and term not in NAMED_PLACE_ROOTS:
                return True
            if cur not in seen:
                seen.add(cur)
                stack.extend(parents.get(cur, ()))
        return False

    removed: list[tuple[str, str]] = []
    for key in list(store.keys()):
        s, ri, o, _pol, _wt, si, _def = store[key]
        if ri == at_loc_ri and s in GEO_KINDS and is_named_place(o):
            del store[key]
            src_counts[SOURCES[si]] -= 1
            removed.append((s, o))
    return removed


def main():
    default_places = WORKSPACE / ".worktrees/sop-kb-repair/worlds/common/catalog/places-2.sqlite.gz"
    if not default_places.exists():
        default_places = WORKSPACE / "nlu-demo/docs/model-comparison/build/knowledge/places-2.sqlite.gz"
    p = argparse.ArgumentParser()
    p.add_argument("--out", type=Path, default=ROOT / "models/textVSA/weights/commonsense.json.gz")
    p.add_argument("--places-db", type=Path, default=default_places)
    p.add_argument("--wn-max", type=int, default=20000)
    p.add_argument("--cn-max", type=int, default=24000)
    args = p.parse_args()

    store: dict[tuple[str, int, str], list] = {}
    src_counts: Counter = Counter()

    load_core(store, src_counts)
    load_pubchem(WORKSPACE / "external-data/pubchem-elements-2026-12-10/elements.csv", store, src_counts)
    wn_path = WORKSPACE / "external-data/wordnet-3.1/wordnet31.sop.gz"
    wn_parent = load_wordnet(wn_path, store, src_counts, max_triples=args.wn_max)
    load_sop_commons(WORKSPACE / "sop-llm-dataset/datasets/knowledge", store, src_counts)
    cn_per_rel, cn_seen, cn_isa = load_conceptnet(
        WORKSPACE / "external-data/conceptnet-5.7/conceptnet-assertions-5.7.0.csv.gz",
        store, src_counts, max_triples=args.cn_max,
    )
    backfill_stats = backfill_everyday_parents(store, src_counts, wn_parent, cn_isa)
    types_path = ROOT / "models/common/assets/knowledge/types.json"
    geo_added = load_geo_types(types_path, store, src_counts)
    capitals, countries_capital, geo_terms, places_stats = load_places_kb(
        args.places_db,
        store,
        src_counts,
    )
    occ_added = load_occupations(wn_path, types_path, store, src_counts)
    purged_human = purge_nonhuman_to_human_isa(store, src_counts)
    purged_geo_at_loc = purge_geo_kind_at_loc(store, src_counts, geo_terms)
    at_loc_ri = REL_IDX["at_loc"]
    purged_at_loc = 0
    for key in list(store.keys()):
        s, ri, o, _pol, _wt, si, _def = store[key]
        if ri == at_loc_ri and (s, o) in BAD_AT_LOC:
            del store[key]
            src_counts[SOURCES[si]] -= 1
            purged_at_loc += 1

    currencies = load_currencies(WORKSPACE / "nlu-demo/docs/model-comparison/build/knowledge/basics-0.sqlite.gz")
    triples = sorted(store.values(), key=lambda t: (t[5], t[1], t[0], t[2]))
    payload = {
        "version": 1,
        "rels": RELS,
        "sources": SOURCES,
        "disjoint": DISJOINT_PAIRS,
        "triples": triples,
        "currencies": currencies,
        "capitals": capitals,
        "countriesCapital": countries_capital,
    }
    raw = json.dumps(payload, separators=(",", ":"), ensure_ascii=True).encode("utf-8")
    args.out.parent.mkdir(parents=True, exist_ok=True)
    with gzip.open(args.out, "wb", compresslevel=9) as f:
        f.write(raw)

    gz_bytes = args.out.stat().st_size
    rel_counts = Counter(RELS[t[1]] for t in triples)
    print(json.dumps({
        "out": str(args.out),
        "placesDb": str(args.places_db),
        "totalTriples": len(triples),
        "currenciesCount": len(currencies),
        "rawBytes": len(raw),
        "gzBytes": gz_bytes,
        "gzKB": round(gz_bytes / 1024.0, 1),
        "bySource": {s: src_counts[s] for s in SOURCES},
        "byRel": dict(sorted(rel_counts.items())),
        "conceptnetCandidatesWge2": cn_seen,
        "conceptnetPerRel": dict(sorted(cn_per_rel.items())),
        "backfill": backfill_stats,
        "geoTypesAdded": geo_added,
        "occupationsAdded": occ_added,
        "placesKb": places_stats,
        "purgedNonhumanToHuman": purged_human,
        "purgedGeoKindAtLoc": sorted(purged_geo_at_loc),
        "purgedBadAtLoc": purged_at_loc,
    }, indent=2))


if __name__ == "__main__":
    main()
