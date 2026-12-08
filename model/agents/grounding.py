"""
Is the typed text a real medical term? Two independent signals, either one is enough:
  1. the word (or a near-spelling of it) appears in the NAMASTE / ICD-11 data itself
  2. the text is an exact NAMASTE / ICD-11 code
The LLM yes/no check (linguistic agent) is the third signal.

Vector similarity can NOT do this job: the English-only MiniLM scores a person's name
as high as a real Sanskrit disease term, so it is not used here.
"""

import difflib
import re
from typing import Callable, List, Set

STOPWORDS = {
    "the", "and", "for", "with", "this", "that", "from", "are", "was", "has", "have", "not", "you", "your",
    "our", "his", "her", "its", "who", "what", "when", "how", "why", "can", "will", "may", "all", "any",
    "one", "two", "name", "today", "hello", "type", "other", "due", "also", "than", "then", "into", "such",
}
MIN_LEN = 4
CUTOFF = 0.84


def _words(text: str) -> List[str]:
    return [w for w in re.findall(r"[a-z]{%d,}" % MIN_LEN, text.lower()) if w not in STOPWORDS]


class Grounding:
    def __init__(self, vocab: Set[str], codes: Set[str]):
        self.vocab = sorted(vocab)
        self.vocab_set = set(vocab)
        self.codes = codes

    @classmethod
    def from_dataframes(cls, normalize: Callable[[str], str], namaste_df, icd11_df) -> "Grounding":
        vocab: Set[str] = set()

        def add(value):
            if isinstance(value, (list, tuple)):
                for v in value:
                    add(v)
            elif isinstance(value, str):
                vocab.update(_words(normalize(value)))

        for col in ("name", "original_term", "english_name", "definition", "synonyms"):
            if col in namaste_df.columns:
                namaste_df[col].map(add)
        for col in ("name", "synonyms", "normalized_synonyms"):
            if col in icd11_df.columns:
                icd11_df[col].map(add)

        codes: Set[str] = set()
        for df in (namaste_df, icd11_df):
            if "code" in df.columns:
                codes.update(str(c).strip().upper() for c in df["code"].dropna())
        return cls(vocab, codes)

    def is_code(self, raw: str) -> bool:
        return raw.strip().upper() in self.codes

    def hits(self, normalized_text: str) -> List[str]:
        """Words from the text that occur (or nearly occur) in the data."""
        found = []
        for w in _words(normalized_text):
            if w in self.vocab_set or difflib.get_close_matches(w, self.vocab, n=1, cutoff=CUTOFF):
                found.append(w)
        return found
