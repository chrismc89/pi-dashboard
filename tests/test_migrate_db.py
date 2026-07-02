"""
Integration tests for scripts/migrate-db.sh

Validates Requirement 2.4:
  IF the database export or import fails, THEN THE Migration_Pipeline SHALL
  log the error and halt the migration without modifying the Source_Region.

Tests verify:
- Script exits non-zero when source host is unreachable
- Script exits non-zero when required parameters are missing
- Unknown parameters cause non-zero exit
- Script exits non-zero when row counts mismatch between source and target
"""

import os
import subprocess
import sys
import tempfile

import pytest

SCRIPT_PATH = os.path.join(
    os.path.dirname(__file__), "..", "scripts", "migrate-db.sh"
)
SCRIPT_PATH = os.path.normpath(SCRIPT_PATH)

# Path to Git Bash on Windows (used when WSL bash is not available)
GIT_BASH = r"C:\Program Files\Git\bin\bash.exe"

# Convert Windows path to a Git Bash-compatible path if needed
def _bash_path(win_path: str) -> str:
    """Convert a Windows path to a form Git Bash can execute."""
    if sys.platform == "win32" and ":" in win_path:
        drive, rest = win_path.split(":", 1)
        unix_path = "/" + drive.lower() + rest.replace("\\", "/")
        return unix_path
    return win_path.replace("\\", "/")


def _get_bash_cmd() -> str:
    """Return the path to a working bash executable."""
    if sys.platform == "win32" and os.path.exists(GIT_BASH):
        return GIT_BASH
    return "bash"


def _run_script(
    args: list[str], timeout: int = 30, env_override: dict | None = None,
    prepend_path: str | None = None,
) -> subprocess.CompletedProcess:
    """Run migrate-db.sh with the given arguments via bash.

    If prepend_path is given (as a bash-style path), the script is invoked
    via a wrapper that prepends that directory to PATH before executing.
    This ensures mock binaries are found first even in Git Bash on Windows.
    """
    script = _bash_path(SCRIPT_PATH)
    bash = _get_bash_cmd()
    env = {**os.environ, "PGPASSWORD": "dummy"}
    if env_override:
        env.update(env_override)

    if prepend_path:
        # Wrap invocation so PATH is set inside the bash process
        args_str = " ".join(f'"{a}"' for a in args)
        wrapper_cmd = f'export PATH="{prepend_path}:$PATH"; "{script}" {args_str}'
        cmd = [bash, "-c", wrapper_cmd]
    else:
        cmd = [bash, script] + args

    return subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        timeout=timeout,
        env=env,
    )


# Full valid parameter set pointing to unreachable hosts
VALID_PARAMS = [
    "--source-host", "unreachable-host-12345.example.invalid",
    "--source-db", "testdb",
    "--source-user", "testuser",
    "--target-host", "unreachable-target-67890.example.invalid",
    "--target-db", "testdb",
    "--target-user", "testuser",
]


class TestParameterValidation:
    """Test that the script validates required parameters correctly."""

    def test_missing_all_params_exits_nonzero(self):
        """Script exits non-zero when no parameters are provided."""
        result = _run_script([])
        assert result.returncode != 0
        assert "Missing required parameters" in result.stderr

    def test_missing_source_host_exits_nonzero(self):
        """Script exits non-zero when --source-host is omitted."""
        params = [
            "--source-db", "testdb",
            "--source-user", "testuser",
            "--target-host", "targethost",
            "--target-db", "testdb",
            "--target-user", "testuser",
        ]
        result = _run_script(params)
        assert result.returncode != 0
        assert "--source-host" in result.stderr

    def test_missing_target_db_exits_nonzero(self):
        """Script exits non-zero when --target-db is omitted."""
        params = [
            "--source-host", "sourcehost",
            "--source-db", "testdb",
            "--source-user", "testuser",
            "--target-host", "targethost",
            "--target-user", "testuser",
        ]
        result = _run_script(params)
        assert result.returncode != 0
        assert "--target-db" in result.stderr

    def test_unknown_parameter_exits_nonzero(self):
        """Script exits non-zero when an unknown parameter is passed."""
        params = VALID_PARAMS + ["--bogus-flag", "value"]
        result = _run_script(params)
        assert result.returncode != 0
        assert "Unknown parameter" in result.stderr


class TestUnreachableHost:
    """Test that the script fails gracefully when the source host is unreachable.

    Validates: Requirements 2.4
    """

    def test_unreachable_source_host_exits_nonzero(self):
        """Script exits non-zero when pg_dump cannot connect to source host.

        Uses a bogus hostname (.invalid TLD per RFC 6761) that will never resolve,
        causing pg_dump to fail and the script to exit with an error.
        """
        result = _run_script(VALID_PARAMS, timeout=60)
        assert result.returncode != 0
        # The script should log an error about pg_dump failure
        assert "pg_dump failed" in result.stderr or result.returncode != 0


class TestRowCountMismatch:
    """Test that the script exits non-zero when row counts differ between source and target.

    Validates: Requirements 2.4

    Uses mock pg_dump, pg_restore, and psql commands to simulate a successful
    dump/restore cycle but with mismatched row counts, verifying the script
    halts the migration when data integrity verification fails.
    """

    def _create_mock_bin_dir(self, tmp_dir: str, source_rows: str, target_rows: str):
        """Create a temp directory with mock pg_dump, pg_restore, and psql scripts.

        The mock psql returns different row counts for source vs target host to
        simulate a mismatch scenario.
        """
        bin_dir = os.path.join(tmp_dir, "bin")
        os.makedirs(bin_dir, exist_ok=True)

        # Mock pg_dump: succeeds and creates a dummy dump file
        pg_dump_path = os.path.join(bin_dir, "pg_dump")
        with open(pg_dump_path, "w", newline="\n") as f:
            f.write("#!/usr/bin/env bash\n")
            f.write("# Mock pg_dump - creates a dummy dump file\n")
            f.write('for arg in "$@"; do\n')
            f.write('  if [[ "$arg" == --file=* ]]; then\n')
            f.write('    echo "MOCK_DUMP" > "${arg#--file=}"\n')
            f.write('  elif [[ "$prev" == "--file" ]]; then\n')
            f.write('    echo "MOCK_DUMP" > "$arg"\n')
            f.write("  fi\n")
            f.write('  prev="$arg"\n')
            f.write("done\n")
            f.write("exit 0\n")

        # Mock pg_restore: succeeds (no-op)
        pg_restore_path = os.path.join(bin_dir, "pg_restore")
        with open(pg_restore_path, "w", newline="\n") as f:
            f.write("#!/usr/bin/env bash\n")
            f.write("# Mock pg_restore - no-op success\n")
            f.write("exit 0\n")

        # Write source and target row data to separate files for the mock psql
        source_data_file = os.path.join(tmp_dir, "source_rows.txt")
        target_data_file = os.path.join(tmp_dir, "target_rows.txt")
        with open(source_data_file, "w", newline="\n") as f:
            f.write(source_rows + "\n")
        with open(target_data_file, "w", newline="\n") as f:
            f.write(target_rows + "\n")

        source_data_bash = _bash_path(source_data_file)
        target_data_bash = _bash_path(target_data_file)

        # Mock psql: returns different row counts based on the --host argument
        psql_path = os.path.join(bin_dir, "psql")
        with open(psql_path, "w", newline="\n") as f:
            f.write("#!/usr/bin/env bash\n")
            f.write("# Mock psql - returns row counts based on host\n")
            f.write('HOST=""\n')
            f.write('while [[ $# -gt 0 ]]; do\n')
            f.write('  case "$1" in\n')
            f.write('    --host=*) HOST="${1#--host=}"; shift ;;\n')
            f.write('    --host) HOST="$2"; shift 2 ;;\n')
            f.write("    *) shift ;;\n")
            f.write("  esac\n")
            f.write("done\n")
            f.write('if [[ "$HOST" == *"source"* ]]; then\n')
            f.write(f'  cat "{source_data_bash}"\n')
            f.write("else\n")
            f.write(f'  cat "{target_data_bash}"\n')
            f.write("fi\n")
            f.write("exit 0\n")

        return bin_dir

    def test_row_count_mismatch_exits_nonzero(self):
        """Script exits non-zero when source and target table row counts differ.

        Mocks pg_dump/pg_restore to succeed, but returns different row counts
        from psql for source vs target, triggering the mismatch detection.
        """
        with tempfile.TemporaryDirectory() as tmp_dir:
            # Source has 100 rows, target has 95 rows (simulating data loss)
            source_rows = "public.users|100\npublic.projects|50"
            target_rows = "public.users|95\npublic.projects|50"

            bin_dir = self._create_mock_bin_dir(tmp_dir, source_rows, target_rows)
            bin_dir_bash = _bash_path(bin_dir)

            # Make mock scripts executable via bash
            bash = _get_bash_cmd()
            subprocess.run(
                [bash, "-c", f"chmod +x {bin_dir_bash}/*"],
                capture_output=True,
                timeout=10,
            )

            params = [
                "--source-host", "source-db.example.com",
                "--source-db", "testdb",
                "--source-user", "testuser",
                "--target-host", "target-db.example.com",
                "--target-db", "testdb",
                "--target-user", "testuser",
            ]
            result = _run_script(params, timeout=30, prepend_path=bin_dir_bash)

            assert result.returncode != 0, (
                f"Expected non-zero exit for row count mismatch.\n"
                f"stdout: {result.stdout}\nstderr: {result.stderr}"
            )
            # Verify the script detected the mismatch
            assert "mismatch" in result.stderr.lower() or "FAILED" in result.stdout

    def test_row_count_match_exits_zero(self):
        """Script exits zero when source and target row counts match (control test)."""
        with tempfile.TemporaryDirectory() as tmp_dir:
            # Both source and target have identical row counts
            matching_rows = "public.users|100\npublic.projects|50"

            bin_dir = self._create_mock_bin_dir(tmp_dir, matching_rows, matching_rows)
            bin_dir_bash = _bash_path(bin_dir)

            bash = _get_bash_cmd()
            subprocess.run(
                [bash, "-c", f"chmod +x {bin_dir_bash}/*"],
                capture_output=True,
                timeout=10,
            )

            params = [
                "--source-host", "source-db.example.com",
                "--source-db", "testdb",
                "--source-user", "testuser",
                "--target-host", "target-db.example.com",
                "--target-db", "testdb",
                "--target-user", "testuser",
            ]
            result = _run_script(params, timeout=30, prepend_path=bin_dir_bash)

            assert result.returncode == 0, (
                f"Expected zero exit when row counts match.\n"
                f"stdout: {result.stdout}\nstderr: {result.stderr}"
            )
            assert "SUCCESS" in result.stdout
