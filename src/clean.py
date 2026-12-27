"""Keep only the logins of real people.

auth.txt has three kinds of accounts:
    U748@DOM1      a person         -> keep
    C653$@DOM1     a computer       -> drop
    SYSTEM@C653    Windows itself   -> drop

Sometimes the source user is a computer but the destination user is a person,
for example when Windows starts a scheduled task for that person:
    C625$@DOM1 -> U147@DOM1
We keep these too, and count them for the person.
"""
import pyarrow as pa
import pyarrow.compute as pc

PERSON = r"^U\d+@"
KEEP_ORIENTATION = pa.array(["LogOn", "TGS", "TGT"])   # not LogOff, AuthMap, screen locks

EVENT_COLUMNS = [
    "time", "user", "src_computer", "dst_computer",
    "auth_type", "logon_type", "auth_orientation", "outcome",
]


def clean(table: pa.Table) -> pa.Table:
    """Return only people's logins, with a new `user` column."""
    src_is_person = pc.match_substring_regex(table["src_user"], PERSON)
    dst_is_person = pc.match_substring_regex(table["dst_user"], PERSON)

    user = pc.if_else(src_is_person, table["src_user"], table["dst_user"])
    is_person = pc.or_(src_is_person, dst_is_person)
    is_login = pc.is_in(table["auth_orientation"], value_set=KEEP_ORIENTATION)

    table = table.append_column("user", user)
    return table.filter(pc.and_(is_person, is_login)).select(EVENT_COLUMNS)
