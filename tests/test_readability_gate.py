"""Exercise the readability gate against real Git commits, ESLint and jscpd."""

from __future__ import annotations

from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest


REPO_ROOT = Path(__file__).parents[1]
HOOK = REPO_ROOT / ".agents/hooks/check-readability.py"
NODE_MODULES = REPO_ROOT / "frontend/node_modules"
PACKAGE = Path("custom_components/elektronny_gorod")
FRONTEND = Path("frontend/src")


def _py_function(name: str, lines: int) -> str:
    body = "".join(f"    value_{index} = {index}\n" for index in range(lines - 2))
    return f"def {name}():\n    # Comments and blank lines are free.\n\n{body}    return 0\n"


def _ts_function(name: str, branches: int) -> str:
    cases = "".join(f"  if (value === {index}) return {index};\n" for index in range(branches))
    return f"export function {name}(value: number): number {{\n{cases}  return -1;\n}}\n"


def _shared_block(name: str) -> str:
    body = "".join(f"    total = total * {index} + offset - scale // {index + 1}\n" for index in range(12))
    return f"def {name}(total, offset, scale):\n{body}    return total\n"


def _commented_block(name: str) -> str:
    header, line, body = _shared_block(name).split("\n", 2)
    return f"{header}\n    # Why the arithmetic is shared.\n{line}  # same as the other copy\n{body}"


def _separator(index: int) -> str:
    return f"\n\nSEPARATOR_{index} = {{'kind': {index}, 'name': 'separator {index}'}}\n\n\n"


@unittest.skipUnless(
    shutil.which("node") and (NODE_MODULES / ".bin/jscpd").exists() and (NODE_MODULES / "eslint").exists(),
    "requires `npm ci --prefix frontend`",
)
class ReadabilityGateTests(unittest.TestCase):
    def setUp(self) -> None:
        scratch = TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        self.repo = Path(scratch.name)
        self._git("init", "-b", "master")
        self._git("config", "user.name", "Gate tests")
        self._git("config", "user.email", "gate@example.com")
        (self.repo / PACKAGE).mkdir(parents=True)
        (self.repo / FRONTEND).mkdir(parents=True)
        (self.repo / "frontend/node_modules").symlink_to(NODE_MODULES)
        (self.repo / ".gitignore").write_text("node_modules\n", encoding="utf-8")

    def _git(self, *args: str) -> str:
        return subprocess.run(
            ["git", *args], cwd=self.repo, check=True, capture_output=True, text=True
        ).stdout.strip()

    def _commit(self, files: dict[Path, str]) -> str:
        for path, text in files.items():
            (self.repo / path).write_text(text, encoding="utf-8")
        self._git("add", "--all")
        self._git("commit", "--no-gpg-sign", "-m", "fixture")
        return self._git("rev-parse", "HEAD")

    def _run(self, *args: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            [sys.executable, str(HOOK), *args], cwd=self.repo, capture_output=True, text=True, check=False
        )

    def test_new_long_python_function_fails_and_legacy_one_passes(self) -> None:
        source = PACKAGE / "example.py"
        base = self._commit({source: _py_function("legacy", 60)})
        self._commit({source: _py_function("legacy", 60) + _py_function("added", 51)})
        result = self._run(base)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("FAIL custom_components/elektronny_gorod/example.py:63: py-function-lines 51 > 50 added (new)", result.stdout)
        self.assertIn("legacy custom_components/elektronny_gorod/example.py:1: py-function-lines 60 > 50 legacy (was 60)", result.stdout)

    def test_growing_legacy_function_fails_and_shrinking_passes(self) -> None:
        source = PACKAGE / "example.py"
        base = self._commit({source: _py_function("legacy", 60)})
        self._commit({source: _py_function("legacy", 61)})
        result = self._run(base)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("py-function-lines 61 > 50 legacy (was 60)", result.stdout)
        self._commit({source: _py_function("legacy", 55)})
        self.assertEqual(self._run(base).returncode, 0)

    def test_complex_typescript_function_fails(self) -> None:
        source = FRONTEND / "example.ts"
        base = self._commit({source: _ts_function("legacy", 12)})
        self._commit({source: _ts_function("legacy", 12) + _ts_function("added", 10)})
        result = self._run(base)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("ts-complexity 11 > 10 Function 'added' (new)", result.stdout)
        self.assertIn("legacy frontend/src/example.ts:1: ts-complexity 13 > 10 Function 'legacy' (was 13)", result.stdout)

    def test_eslint_comments_cannot_hide_violations(self) -> None:
        source = FRONTEND / "example.ts"
        base = self._commit({source: "export const VALUE = 1;\n"})
        for comment in (
            "/* eslint-disable complexity, max-lines, max-lines-per-function */",
            "// eslint-disable-next-line complexity",
            "/* eslint complexity: off */",
        ):
            with self.subTest(comment=comment):
                self._commit({source: f"{comment}\n{_ts_function('added', 12)}"})
                result = self._run(base)
                self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
                self.assertIn("FAIL frontend/src/example.ts:2: ts-complexity 13 > 10 Function 'added' (new)", result.stdout)

    def test_typescript_rename_keeps_legacy_status(self) -> None:
        source = FRONTEND / "example.ts"
        base = self._commit({source: _ts_function("legacy", 12)})
        self._commit({source: _ts_function("renamed", 12)})
        result = self._run(base)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("legacy frontend/src/example.ts:1: ts-complexity 13 > 10 Function 'renamed' (was 13)", result.stdout)

    def test_new_duplicate_fails(self) -> None:
        first, second = PACKAGE / "first.py", PACKAGE / "second.py"
        base = self._commit({first: _shared_block("one"), second: "VALUE = 1\n"})
        self._commit({second: _shared_block("two")})
        result = self._run(base)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("FAIL custom_components/elektronny_gorod/second.py:1: duplication 14 duplicated code lines (new)", result.stdout)

    def test_another_copy_of_a_legacy_clone_fails(self) -> None:
        source = PACKAGE / "example.py"
        legacy = _shared_block("one") + _separator(1) + _shared_block("two")
        base = self._commit({source: legacy})
        whole = _shared_block("three")
        part = "".join(whole.splitlines(keepends=True)[:9]) + "    return total\n"
        for name, copy in (("whole", whole), ("part", part)):
            with self.subTest(copy=name):
                self._commit({source: legacy + _separator(2) + copy})
                result = self._run(base)
                self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
                self.assertRegex(result.stdout, r"FAIL \S+/example.py:\d+: duplication \d+ duplicated code lines \(was 28\)")

    def test_another_adjacent_copy_fails(self) -> None:
        source = PACKAGE / "example.py"
        legacy = "\n\n".join(_shared_block(name) for name in ("one", "two", "three"))
        base = self._commit({source: legacy})
        self._commit({source: legacy + "\n\n" + _shared_block("four")})
        result = self._run(base)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertRegex(result.stdout, r"FAIL \S+/example.py:1: duplication \d+ duplicated code lines \(was 42\)")

    def test_comments_in_both_copies_keep_legacy_status(self) -> None:
        first, second = PACKAGE / "first.py", PACKAGE / "second.py"
        base = self._commit({first: _shared_block("one"), second: _shared_block("two")})
        self._commit({first: _commented_block("one"), second: _commented_block("two")})
        result = self._run(base)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("legacy custom_components/elektronny_gorod/first.py:1: duplication 14 duplicated code lines (was 14)", result.stdout)

    def test_renamed_file_with_comment_keeps_legacy_status(self) -> None:
        first, second = PACKAGE / "first.py", PACKAGE / "second.py"
        base = self._commit({first: _shared_block("one"), second: _shared_block("two")})
        self._git("mv", str(first), str(PACKAGE / "third.py"))
        self._commit({PACKAGE / "third.py": _commented_block("one")})
        result = self._run(base)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("legacy custom_components/elektronny_gorod/third.py:", result.stdout)

    def test_comment_inside_legacy_clone_is_not_a_new_duplicate(self) -> None:
        first, second = PACKAGE / "first.py", PACKAGE / "second.py"
        base = self._commit({first: _shared_block("one"), second: _shared_block("two")})
        self._commit({first: _commented_block("one")})
        result = self._run(base)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("legacy custom_components/elektronny_gorod/first.py:", result.stdout)

    def test_code_after_docstring_on_the_same_line_counts(self) -> None:
        source = PACKAGE / "example.py"
        base = self._commit({source: "VALUE = 1\n"})
        body = "".join(f"    value_{index} = {index}\n" for index in range(49))
        self._commit({source: f'def packed():\n    """Docstring."""; value = 0\n{body}'})
        result = self._run(base)
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn("py-function-lines 51 > 50 packed (new)", result.stdout)

    def test_function_and_file_renames_keep_legacy_status(self) -> None:
        source = PACKAGE / "example.py"
        base = self._commit({source: _py_function("legacy", 60)})
        self._commit({source: _py_function("renamed", 60)})
        self.assertEqual(self._run(base).returncode, 0)
        self._git("mv", str(source), str(PACKAGE / "moved.py"))
        self._commit({PACKAGE / "moved.py": _py_function("renamed", 60) + "VALUE = 1\n"})
        result = self._run(base)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("compared 1 file(s)", result.stdout)

    def test_report_lists_worst_first_with_limits(self) -> None:
        self._commit({PACKAGE / "example.py": _py_function("short", 10) + _py_function("long", 70) + _py_function("longer", 80)})
        result = self._run("--report", "--top", "1")
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        report = result.stdout
        self.assertIn("== py-function-lines: limit 50, 2 over (gated)", report)
        self.assertLess(report.index("py-function-lines 80 > 50 longer"), report.index("py-function-lines 70 > 50 long"))
        self.assertIn("ok   custom_components/elektronny_gorod/example.py:1: py-function-lines 10 <= 50 short", report)

    def test_invalid_source_fails_closed(self) -> None:
        base = self._commit({PACKAGE / "example.py": "VALUE = 1\n"})
        self._commit({PACKAGE / "example.py": "def incomplete(:\n    pass\n"})
        result = self._run(base)
        self.assertEqual(result.returncode, 2, result.stdout + result.stderr)
        self.assertIn("Cannot check readability", result.stderr)


if __name__ == "__main__":
    unittest.main()
