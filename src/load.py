"""Step 1: turn auth.txt.gz into one small file per day.

    python -m src.load --test     quick check on the first few million lines
    python -m src.load            full run (only needed once)

The full file is far too big for 8 GB of RAM, so we read it piece by piece:
    read a piece -> keep only people's logins -> add it to that day's file

The file is sorted by time, so we stop after the last attack day.
If the run is interrupted, start it again: finished days are skipped.
This also works with a copy of a download that is still running.
"""
import argparse
import time

import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.csv as pacsv
import pyarrow.parquet as pq

from src import config
from src.clean import clean


def open_text(path):
    """Open a .gz file. Some browsers unzip it while downloading, so check first."""
    raw = pa.OSFile(str(path))
    is_gzip = raw.read(2) == b"\x1f\x8b"
    raw.seek(0)
    return pa.CompressedInputStream(raw, "gzip") if is_gzip else raw


def read_redteam() -> pa.Table:
    """All known attack logins: time, user, src_computer, dst_computer."""
    options = pacsv.ReadOptions(column_names=config.REDTEAM_COLUMNS)
    return pacsv.read_csv(open_text(config.REDTEAM_FILE), read_options=options)


def read_auth(bad_rows: list):
    """Yield auth.txt piece by piece, each piece as a table."""
    def skip(row):
        bad_rows.append(row.text)
        return "skip"

    types = {name: pa.string() for name in config.AUTH_COLUMNS}
    types["time"] = pa.int64()
    reader = pacsv.open_csv(
        open_text(config.AUTH_FILE),
        read_options=pacsv.ReadOptions(
            column_names=config.AUTH_COLUMNS, block_size=config.BLOCK_BYTES),
        parse_options=pacsv.ParseOptions(invalid_row_handler=skip),
        convert_options=pacsv.ConvertOptions(column_types=types),
    )
    for batch in reader:
        yield pa.Table.from_batches([batch])


def day_of(table: pa.Table):
    return pc.divide(table["time"], config.SECONDS_PER_DAY)


def test(n_lines: int = 2_000_000) -> None:
    """Read the start of the file and show what is kept. Writes nothing."""
    pieces, read = [], 0
    for table in read_auth([]):
        pieces.append(table)
        read += len(table)
        if read >= n_lines:
            break
    raw = pa.concat_tables(pieces)
    events = clean(raw).to_pandas()

    print(f"Lines read: {read:,}")
    print(f"People's logins kept: {len(events):,} ({100 * len(events) / read:.0f}%)")
    print(f"Different users: {events['user'].nunique():,}")
    unknown = (events["src_computer"] == "?") | (events["dst_computer"] == "?")
    print(f"Logins with an unknown computer: {unknown.sum():,}\n")
    print(events.head(5).to_string(index=False), "\n")
    print("Before cleaning:")
    print(raw["auth_orientation"].to_pandas().value_counts().to_string(), "\n")
    print("After cleaning:")
    for column in ("logon_type", "auth_type", "outcome"):
        print(events[column].value_counts().head(8).to_string(), "\n")
    print("Test finished. For the full run:  python -m src.load")


def load(last_day: int) -> None:
    """Write data/processed/events_dayXX.parquet for day 0 to last_day."""
    start, bad_rows = time.time(), []
    day, writer, part = None, None, None
    lines = kept = 0

    def finish():
        """Close the current day. Only a complete day gets its final name."""
        nonlocal writer
        note = "already done"
        if writer:
            writer.close()
            writer = None
            part.replace(config.events_file(day))
            note = f"{kept:>10,} kept"
        minutes = (time.time() - start) / 60
        print(f"Day {day:2d} of {last_day}: {lines:>11,} lines, {note}  ({minutes:.1f} min)", flush=True)

    try:
        for table in read_auth(bad_rows):
            days = day_of(table)
            for d in pc.unique(days).to_pylist():
                if d != day:
                    if day is not None:
                        if d < day:
                            raise ValueError("auth.txt is not sorted by time")
                        finish()
                    if d > last_day:
                        return
                    day, lines, kept = d, 0, 0
                    if not config.events_file(d).exists():
                        part = config.events_file(d).with_suffix(".part")
                piece = table.filter(pc.equal(days, d))
                lines += len(piece)
                if config.events_file(d).exists():
                    continue
                piece = clean(piece)
                kept += len(piece)
                if writer is None:
                    writer = pq.ParquetWriter(part, piece.schema, compression="zstd")
                writer.write_table(piece)
        finish()
    finally:
        if writer:                      # interrupted: remove the half-written day
            writer.close()
            part.unlink()
        if bad_rows:
            print(f"Skipped {len(bad_rows)} broken lines, e.g. {bad_rows[0]!r}")


def check_attacks(last_day: int) -> None:
    """Every known attack login must still be there after cleaning."""
    red = read_redteam().to_pandas()
    red["day"] = red["time"] // config.SECONDS_PER_DAY
    red = red[red["day"] <= last_day]
    keys = config.REDTEAM_COLUMNS
    found = 0
    for day, attacks in red.groupby("day"):
        events = pq.read_table(config.events_file(day), columns=keys,
                               filters=[("time", "in", attacks["time"].unique().tolist())])
        events = events.to_pandas().drop_duplicates()
        found += len(attacks.merge(events, on=keys))
    print(f"\nAttack logins found after cleaning: {found} of {len(red)}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Turn auth.txt.gz into one file per day")
    parser.add_argument("--test", action="store_true", help="only check the start of the file")
    parser.add_argument("--last-day", type=int, help="stop after this day (default: last attack day)")
    args = parser.parse_args()

    config.ensure_dirs()
    for path in (config.AUTH_FILE, config.REDTEAM_FILE):
        if not path.exists():
            raise SystemExit(f"File not found: {path}")

    last_day = args.last_day
    if last_day is None:
        last_day = pc.max(day_of(read_redteam())).as_py()
    try:
        if args.test:
            test()
            return
        load(last_day)
    except KeyboardInterrupt:
        raise SystemExit("\nStopped. Run the same command again to continue.")
    except OSError as error:
        if "Truncated" in str(error):
            raise SystemExit("\nauth.txt.gz stops here, so the download was not complete yet."
                             "\nFinished days are saved. Copy the file again when more of it has"
                             "\narrived, then run the same command.")
        raise
    check_attacks(last_day)


if __name__ == "__main__":
    main()
