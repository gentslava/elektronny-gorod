#!/usr/bin/env python3
"""Readability ratchet: file and function length, TypeScript complexity, duplication.

Check mode (``BASE [HEAD]``) fails on a new or growing violation in a file changed
since the merge base; violations the base already had are reported, not failed.
Report mode (``--report [PATH ...]``) prints the working tree's scores, worst first.
"""

from __future__ import annotations

import argparse
import ast
from collections import Counter
from dataclasses import dataclass, field, replace
import hashlib
import io
import json
import os
import re
from pathlib import Path
import shutil
import subprocess
import sys
import tarfile
from tempfile import TemporaryDirectory
import tokenize


PACKAGE = "custom_components/elektronny_gorod"
FRONTEND = "frontend/src"
SUFFIXES = (".py", ".ts")
TS_HELPER = Path(__file__).with_name("readability-ts.mjs")
SKIPPED_TOKENS = {
    tokenize.COMMENT, tokenize.NL, tokenize.NEWLINE,
    tokenize.INDENT, tokenize.DEDENT, tokenize.ENDMARKER,
}


@dataclass(frozen=True)
class Metric:
    limit: int
    advice: str
    gated: bool = True


# Lines count code only: blank lines, comments and docstrings are free.
METRICS = {
    "py-file-lines": Metric(500, "split the module by responsibility"),
    "ts-file-lines": Metric(500, "split the module by responsibility"),
    "py-function-lines": Metric(50, "extract steps into named helpers"),
    "ts-function-lines": Metric(50, "extract steps into named helpers"),
    "ts-complexity": Metric(10, "flatten branches: early return, lookup table, split decisions"),
    "py-complexity": Metric(
        9, "gated by check-python-complexity.py; flatten branches", gated=False,
    ),
    "duplication": Metric(0, "move the shared fragment into one helper"),
}
FUNCTION_METRICS = {"py-function-lines", "ts-function-lines", "ts-complexity"}
COMMENT_LINE = re.compile(r"^\s*(#|//|/\*|\*)")
TRAILING_COMMENT = re.compile(r"\s+(#|//)[^'\"`]*$")


@dataclass(frozen=True)
class Finding:
    metric: str
    ident: tuple[str, ...]
    paths: tuple[str, ...]
    line: int
    score: int
    label: str
    # Duplication only: the clone's code without comments and indentation, and
    # every copy of it as (path, first line, last line).
    content: str = field(default="", compare=False)
    copies: frozenset[tuple[str, int, int]] = field(default=frozenset(), compare=False)

    @property
    def over(self) -> bool:
        return self.score > METRICS[self.metric].limit

    def describe(self) -> str:
        limit = METRICS[self.metric].limit
        bound = "" if not limit else f" > {limit}" if self.over else f" <= {limit}"
        return f"{self.paths[0]}:{self.line}: {self.metric} {self.score}{bound} {self.label}"


def _git(*args: str, cwd: Path | None = None) -> bytes:
    return subprocess.check_output(["git", *args], cwd=cwd)


# --- Python -----------------------------------------------------------------


def _docstrings(tree: ast.Module) -> list[tuple[tuple[int, int], tuple[int, int]]]:
    spans = []
    for node in ast.walk(tree):
        if isinstance(node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)):
            if node.body and ast.get_docstring(node, clean=False) is not None:
                value = node.body[0]
                spans.append(((value.lineno, value.col_offset), (value.end_lineno, value.end_col_offset)))
    return spans


def _code_lines(source: str, tree: ast.Module) -> set[int]:
    """Lines holding a code token; a docstring token alone does not make one."""
    docstrings = _docstrings(tree)
    lines: set[int] = set()
    for token in tokenize.generate_tokens(io.StringIO(source).readline):
        if token.type in SKIPPED_TOKENS or (
            token.type == tokenize.STRING
            and any(start <= token.start and token.end <= end for start, end in docstrings)
        ):
            continue
        lines.update(range(token.start[0], token.end[0] + 1))
    return lines


def _functions(tree: ast.Module):
    """Yield (qualified name, occurrence, node) for every function."""
    occurrences: Counter[str] = Counter()

    def visit(node: ast.AST, scope: tuple[str, ...]):
        if isinstance(node, (ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)):
            scope = (*scope, node.name)
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            name = ".".join(scope)
            occurrences[name] += 1
            yield name, occurrences[name], node
        for child in ast.iter_child_nodes(node):
            yield from visit(child, scope)

    yield from visit(tree, ())


def _measure_python(root: Path, path: str) -> list[Finding]:
    source = (root / path).read_text(encoding="utf-8")
    tree = ast.parse(source, filename=path)
    code = _code_lines(source, tree)
    findings = [Finding("py-file-lines", (path,), (path,), 1, len(code), "file")]
    for name, occurrence, node in _functions(tree):
        span = range(node.lineno, (node.end_lineno or node.lineno) + 1)
        findings.append(Finding(
            "py-function-lines", (path, name, str(occurrence)), (path,),
            node.lineno, len(code.intersection(span)), name,
        ))
    return findings


def _measure_python_complexity(root: Path, paths: list[str]) -> list[Finding]:
    """Ruff C901 scores for the report; the gate lives in check-python-complexity.py."""
    if not paths or shutil.which("ruff") is None:
        return []
    result = subprocess.run(
        ["ruff", "check", "--isolated", "--no-cache", "--target-version", "py314",
         "--select", "C901", "--config", "lint.mccabe.max-complexity=0",
         "--output-format", "json", *paths],
        cwd=root, capture_output=True, check=False,
    )
    if result.returncode not in (0, 1):
        raise ValueError(f"Ruff failed: {result.stderr.decode().strip()}")
    names = {}
    for path in paths:
        tree = ast.parse((root / path).read_text(encoding="utf-8"), filename=path)
        names.update({(path, node.lineno): name for name, _, node in _functions(tree)})
    findings = []
    for item in json.loads(result.stdout):
        path = Path(item["filename"]).resolve().relative_to(root.resolve()).as_posix()
        line = item["location"]["row"]
        score = int(item["message"].rsplit("(", 1)[1].split(" ", 1)[0])
        name = names.get((path, line), "?")
        findings.append(Finding("py-complexity", (path, name, str(line)), (path,), line, score, name))
    return findings


# --- TypeScript and duplication (Node tools from frontend/node_modules) --------


def _node_tool(repo: Path, name: str) -> Path:
    tool = repo / "frontend/node_modules" / name
    if not tool.exists():
        raise ValueError(f"{tool} is missing: run `npm ci --prefix frontend` first")
    return tool


def _measure_typescript(repo: Path, root: Path, paths: list[str]) -> list[Finding]:
    if not paths:
        return []
    _node_tool(repo, "eslint")
    output = subprocess.check_output(
        ["node", str(TS_HELPER), str(repo / "frontend"), str(root), *paths], cwd=root,
    )
    occurrences: Counter[tuple[str, str, str]] = Counter()
    findings = []
    for item in sorted(json.loads(output), key=lambda item: (item["path"], item["line"])):
        metric, path, symbol = item["metric"], item["path"], item["symbol"]
        occurrences[metric, path, symbol] += 1
        ident = (path,) if metric == "ts-file-lines" else (path, symbol, str(occurrences[metric, path, symbol]))
        findings.append(Finding(metric, ident, (path,), item["line"], item["score"], symbol or "file"))
    return findings


def _clone_content(fragment: str) -> str:
    """Code of a clone without comment lines, trailing comments and indentation."""
    lines = (TRAILING_COMMENT.sub("", line) for line in fragment.splitlines() if not COMMENT_LINE.match(line))
    return "\n".join(" ".join(line.split()) for line in lines if line.strip())


def _measure_duplication(repo: Path, root: Path, scan: list[str]) -> list[Finding]:
    if not scan:
        return []
    jscpd = _node_tool(repo, ".bin/jscpd")
    with TemporaryDirectory() as output:
        subprocess.run(
            [str(jscpd), *scan, "--format", "python,typescript", "--no-gitignore",
             "--absolute", "--reporters", "json", "--output", output, "--silent"],
            cwd=root, check=True, capture_output=True, env={**os.environ, "JSCPD_NO_TIPS": "1"},
        )
        report = json.loads((Path(output) / "jscpd-report.json").read_text(encoding="utf-8"))
    # One finding per duplicated code, whichever pairs jscpd reported it in.
    groups: dict[str, tuple[set[tuple[str, int, int]], list[int]]] = {}
    for clone in report["duplicates"]:
        content = _clone_content(clone["fragment"])
        if not content:
            continue
        copies, lines = groups.setdefault(content, (set(), [0]))
        lines[0] = max(lines[0], clone["lines"])
        for side in (clone["firstFile"], clone["secondFile"]):
            path = Path(side["name"]).resolve().relative_to(root.resolve()).as_posix()
            copies.add((path, side["start"], side["end"]))
    findings = []
    for content, (copies, lines) in groups.items():
        ordered = sorted(copies)
        path, line, _ = ordered[0]
        where = ", ".join(f"{other}:{start}" for other, start, _ in ordered[1:])
        findings.append(Finding(
            "duplication", (hashlib.sha256(content.encode()).hexdigest()[:12],),
            tuple(dict.fromkeys(other for other, _, _ in ordered)), line, lines[0],
            f"lines in {_count_copies(copies)} copies, also at {where}", content, frozenset(copies),
        ))
    return findings


def _count_copies(locations) -> int:
    """Count copies, merging overlapping ranges of one file into one copy."""
    count, last = 0, None
    for path, start, end in sorted(locations):
        if last is not None and last[0] == path and start <= last[1]:
            last = (path, max(last[1], end))
            continue
        count, last = count + 1, (path, end)
    return count


def _copies(content: str, clones: list[Finding]) -> int:
    """Copies of the code in a tree: every clone location whose code contains it."""
    wrapped = f"\n{content}\n"
    return _count_copies({
        location for clone in clones if wrapped in f"\n{clone.content}\n" for location in clone.copies
    })


# --- Measuring a tree ----------------------------------------------------------


def _sources(root: Path) -> list[str]:
    return sorted(
        path.relative_to(root).as_posix()
        for top in (PACKAGE, FRONTEND)
        if (root / top).is_dir()
        for path in (root / top).rglob("*")
        if path.suffix in SUFFIXES and path.is_file()
    )


def measure(repo: Path, root: Path, *, complexity: bool = False) -> list[Finding]:
    sources = _sources(root)
    python = [path for path in sources if path.endswith(".py")]
    findings = [finding for path in python for finding in _measure_python(root, path)]
    findings += _measure_typescript(repo, root, [path for path in sources if path.endswith(".ts")])
    findings += _measure_duplication(repo, root, [top for top in (PACKAGE, FRONTEND) if (root / top).is_dir()])
    if complexity:
        findings += _measure_python_complexity(root, python)
    return findings


def _export(repo: Path, revision: str, target: Path) -> Path:
    tops = [top for top in (PACKAGE, FRONTEND) if _git("ls-tree", "-d", revision, top, cwd=repo)]
    if tops:
        archive = _git("archive", "--format=tar", revision, "--", *tops, cwd=repo)
        with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
            tar.extractall(target, filter="data")
    return target


# --- Check mode ------------------------------------------------------------------


def _changes(repo: Path, base: str, head: str) -> tuple[set[str], dict[str, str]]:
    """Return changed source paths at head and a base -> head rename map."""
    raw = _git(
        "diff", "--name-status", "-z", "--find-renames", "--diff-filter=AMRT",
        base, head, "--", PACKAGE, FRONTEND, cwd=repo,
    )
    fields = iter(raw.decode().rstrip("\0").split("\0") if raw else ())
    changed: set[str] = set()
    renames: dict[str, str] = {}
    for status in fields:
        path = next(fields)
        if status.startswith("R"):
            renames[path] = path = next(fields)
            if status == "R100":
                continue
        if path.endswith(SUFFIXES):
            changed.add(path)
    return changed, renames


def _renamed(finding: Finding, renames: dict[str, str]) -> Finding:
    if not any(path in renames for path in finding.paths):
        return finding
    ident = tuple(renames.get(part, part) for part in finding.ident)
    paths = tuple(renames.get(path, path) for path in finding.paths)
    return replace(finding, ident=ident, paths=paths)


def compare(before: list[Finding], after: list[Finding], changed: set[str]):
    """Yield (finding, history, failed) for violations in changed files.

    Duplication compares how many copies of the code each tree holds, so comments,
    shifted clone boundaries and file renames do not matter, while another copy does.
    """
    old = {(f.metric, f.ident): f.score for f in before if f.over}
    now = {(f.metric, f.ident) for f in after}
    # A function renamed without changing its score keeps its legacy status.
    vanished = Counter(
        (f.metric, f.paths, f.score) for f in before
        if f.over and f.metric in FUNCTION_METRICS and (f.metric, f.ident) not in now
    )
    clones = {tree: [f for f in findings if f.metric == "duplication"] for tree, findings in (("base", before), ("head", after))}
    for finding in after:
        if not (finding.over and METRICS[finding.metric].gated and changed.intersection(finding.paths)):
            continue
        if finding.metric == "duplication":
            now, was = (_copies(finding.content, clones[tree]) for tree in ("head", "base"))
            yield finding, f"{now} copies, was {was}", now > was
            continue
        previous = old.get((finding.metric, finding.ident))
        renamed = (finding.metric, finding.paths, finding.score)
        if previous is None and vanished[renamed]:
            vanished[renamed] -= 1
            previous = finding.score
        history = "new" if previous is None else f"was {previous}"
        yield finding, history, previous is None or finding.score > previous


def check(repo: Path, base: str, head: str) -> int:
    merge_base = _git("merge-base", base, head, cwd=repo).decode().strip()
    changed, renames = _changes(repo, merge_base, head)
    failed = False
    if changed:
        with TemporaryDirectory() as old, TemporaryDirectory() as new:
            before = [_renamed(f, renames) for f in measure(repo, _export(repo, merge_base, Path(old)))]
            after = measure(repo, _export(repo, head, Path(new)))
        results = sorted(compare(before, after, changed), key=lambda r: (not r[2], r[0].metric, -r[0].score))
        for finding, history, regression in results:
            failed |= regression
            status = "FAIL" if regression else "legacy"
            print(f"{status} {finding.describe()} ({history}); {METRICS[finding.metric].advice}")
    print(f"Readability compared {len(changed)} file(s) from {merge_base[:12]} to {head[:12]}.")
    return int(failed)


# --- Report mode ----------------------------------------------------------------


def report(repo: Path, prefixes: list[str], top: int) -> int:
    findings = measure(repo, repo, complexity=True)
    if prefixes:
        wanted = tuple(Path(p).resolve().relative_to(repo.resolve()).as_posix() for p in prefixes)
        findings = [f for f in findings if any(p.startswith(wanted) for p in f.paths)]
    for metric, spec in METRICS.items():
        if metric == "py-complexity" and shutil.which("ruff") is None:
            print(f"\n== {metric}: unavailable, install Ruff to see the scores")
            continue
        ranked = sorted((f for f in findings if f.metric == metric), key=lambda f: -f.score)
        shown = [f for f in ranked if f.over] + [f for f in ranked if not f.over][:top]
        over = sum(f.over for f in ranked)
        gate = "gated" if spec.gated else "report only"
        print(f"\n== {metric}: limit {spec.limit}, {over} over ({gate}); {spec.advice}")
        for finding in shown:
            print(f"  {'OVER' if finding.over else 'ok  '} {finding.describe()}")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", nargs="?", help="base commit or ref (check mode)")
    parser.add_argument("head", nargs="?", default="HEAD", help="head commit or ref")
    parser.add_argument("--report", nargs="*", metavar="PATH", help="report the working tree, optionally only PATH prefixes")
    parser.add_argument("--top", type=int, default=0, help="report mode: also list the N worst entries within limits")
    args = parser.parse_args()
    if (args.report is None) == (args.base is None):
        parser.error("pass either BASE [HEAD] or --report")
    try:
        repo = Path(_git("rev-parse", "--show-toplevel").decode().rstrip("\n"))
        if args.report is not None:
            return report(repo, args.report, args.top)
        base, head = (
            _git("rev-parse", "--verify", "--end-of-options", f"{ref}^{{commit}}", cwd=repo).decode().strip()
            for ref in (args.base, args.head)
        )
        return check(repo, base, head)
    except (OSError, subprocess.CalledProcessError, SyntaxError, ValueError, KeyError, TypeError, StopIteration) as exc:
        print(f"Cannot check readability: {exc}", file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
