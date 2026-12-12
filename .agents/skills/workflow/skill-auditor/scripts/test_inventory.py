import importlib.util
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


SCRIPT = Path(__file__).with_name("inventory.py")
SPEC = importlib.util.spec_from_file_location("inventory", SCRIPT)
inventory = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(inventory)


class InventoryTests(unittest.TestCase):
    def test_sizes_and_resources(self):
        with tempfile.TemporaryDirectory() as directory:
            skill = Path(directory) / "SKILL.md"
            skill.write_text("---\nname: café\n---\nBody\n", encoding="utf-8")
            (skill.parent / "reference.txt").write_text("hello", encoding="utf-8")
            result = inventory.inspect(skill)
            self.assertTrue(result["frontmatter_delimiters_found"])
            self.assertEqual(result["metadata"]["bytes"], result["metadata"]["characters"] + 1)
            self.assertEqual(result["body"], {"bytes": 5, "characters": 5})
            self.assertEqual(result["resources"], [{"path": "reference.txt", "bytes": 5}])

    def test_missing_frontmatter_is_not_validation(self):
        with tempfile.TemporaryDirectory() as directory:
            skill = Path(directory) / "SKILL.md"
            skill.write_text("Body\n", encoding="utf-8")
            result = inventory.inspect(skill)
            self.assertFalse(result["frontmatter_delimiters_found"])
            self.assertEqual(result["body"]["bytes"], 5)

    def test_collection_nested_skills_and_symlinks(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "SKILL.md").write_text("---\n---\nparent\n", encoding="utf-8")
            child = root / "child"
            child.mkdir()
            (child / "SKILL.md").write_text("---\n---\nchild\n", encoding="utf-8")
            (root / "linked").symlink_to(child, target_is_directory=True)
            output = subprocess.run(
                [sys.executable, str(SCRIPT), str(root)],
                check=True, capture_output=True, text=True,
            )
            result = json.loads(output.stdout)
            self.assertEqual(len(result), 2)
            self.assertEqual(result[0]["resources"], [])

    def test_empty_collection_fails(self):
        with tempfile.TemporaryDirectory() as directory:
            result = subprocess.run(
                [sys.executable, str(SCRIPT), directory], capture_output=True, text=True,
            )
            self.assertNotEqual(result.returncode, 0)
            self.assertIn("no SKILL.md", result.stderr)


if __name__ == "__main__":
    unittest.main()
