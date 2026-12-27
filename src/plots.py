"""Draw the figures and the results table for the report.

    python -m src.plots            from the validation results
    python -m src.plots --final    from the test results, after evaluate.py --final

Reads the files that evaluate.py saved in results/. Writes two figures to
results/figures/ and one table to results/.
"""
import argparse

import matplotlib
matplotlib.use("Agg")       # draw to a file, no window needed
import matplotlib.pyplot as plt
import pandas as pd

from src import config

# name in the files -> name in the report, and its colour in every figure
DETECTORS = {"rule": ("Rule", "#257de0"), "iforest": ("Isolation Forest", "#f47230")}
NAMES = {model: name for model, (name, _) in DETECTORS.items()} | {
    "iforest_src": "Isolation Forest, with shared source"}
DARK, GREY, LIGHT = "#191919", "#666666", "#dddddd"


def new_figure(title: str, note: str):
    fig, ax = plt.subplots(figsize=(7, 4.2), layout="constrained")
    ax.set_title(f"{title}\n", loc="left", fontsize=12, fontweight="bold", color=DARK)
    ax.text(0, 1.03, note, transform=ax.transAxes, fontsize=9.5, color=GREY)
    ax.spines[["top", "right", "left"]].set_visible(False)
    ax.spines["bottom"].set_color(LIGHT)
    ax.tick_params(colors=GREY, length=0)
    ax.grid(axis="y", color="#eeeeee", linewidth=1)
    ax.set_axisbelow(True)
    return fig, ax


def save(fig, name: str) -> None:
    path = config.FIGURES / f"{name}.png"
    fig.savefig(path, dpi=200, facecolor="white")
    plt.close(fig)
    print(f"Saved {path}")


def budget_curve(total: pd.DataFrame, period: str) -> None:
    """How many attacks are caught when the team checks more alerts per day?"""
    fig, ax = new_figure("Attacks caught at each alert limit",
                         f"Share of attacked user-hours caught, {period} days")
    best = total[total["model"] == total["model"].iloc[0]]
    ax.plot(best["budget"], best["max_recall"], color=GREY, linewidth=1.5, linestyle=(0, (4, 3)))
    ends = [("Best possible", best["max_recall"].iloc[-1])]
    for model, (name, colour) in DETECTORS.items():
        part = total[total["model"] == model]
        if len(part):
            ax.plot(part["budget"], part["recall"], color=colour, linewidth=2, marker="o", markersize=7,
                    markeredgecolor="white", markeredgewidth=1.5, clip_on=False, zorder=3)
            ends.append((name, part["recall"].iloc[-1]))

    # write each name at the end of its line, at least 7 points apart
    last, height = best["budget"].iloc[-1], None
    for name, value in sorted(ends, key=lambda end: end[1]):
        height = value if height is None else max(value, height + 0.07)
        ax.annotate(f"{name}  {value:.0%}", (last, value), xytext=(last + 4, height), va="center",
                    fontsize=9.5, color=DARK, annotation_clip=False,
                    bbox={"facecolor": "white", "edgecolor": "none", "pad": 2})
    ax.set_xticks(best["budget"])
    ax.set_xlim(best["budget"].iloc[0] - 4, last + 44)
    ax.set_ylim(0, 1.04)
    ax.yaxis.set_major_formatter(lambda value, _: f"{value:.0%}")
    ax.set_xlabel("Alerts checked per day", color=GREY)
    save(fig, f"alert_budget_{period}")


def caught_per_day(by_day: pd.DataFrame, period: str) -> None:
    """On which days were the attacks caught?"""
    fig, ax = new_figure("Attacks caught on each day",
                         f"Attacked user-hours, {period} days, {config.MAIN_BUDGET} alerts per day")
    days = sorted(by_day["day"].unique())
    attacks = by_day.drop_duplicates("day").set_index("day")["attacks"]
    bars = [("All attacks", "#c9c9c9", attacks)]
    bars += [(name, colour, by_day[by_day["model"] == model].set_index("day")["caught"])
             for model, (name, colour) in DETECTORS.items() if (by_day["model"] == model).any()]

    width = min(0.26, 0.045 * max(len(days), 3))
    for number, (name, colour, values) in enumerate(bars):
        places = [place + (number - (len(bars) - 1) / 2) * width for place in range(len(days))]
        drawn = ax.bar(places, values.reindex(days), width * 0.92, color=colour, label=name)
        ax.bar_label(drawn, fmt="{:.0f}", padding=2, fontsize=8, color=DARK)
    ax.set_xticks(range(len(days)), [f"Day {day}" for day in days])
    ax.set_xlim(-0.6, len(days) - 0.4)
    ax.set_yticks([])
    ax.legend(frameon=False, fontsize=9.5, labelcolor=DARK, loc="upper right")
    save(fig, f"caught_per_day_{period}")


def results_table(total: pd.DataFrame, period: str) -> None:
    """The numbers as a table that can be pasted into the report."""
    lines = ["| Detector | Alerts per day | Caught | Best possible | Precision | False alerts per day "
             "| Accounts caught | Median delay (hours) | PR-AUC |", "|---|---|---|---|---|---|---|---|---|"]
    for row in total.itertuples():
        delay = "-" if pd.isna(row.delay_hours) else f"{row.delay_hours:.1f}"
        lines.append(f"| {NAMES.get(row.model, row.model)} | {row.budget} | {row.recall:.1%} | {row.max_recall:.1%} "
                     f"| {row.precision:.1%} | {row.false_per_day:.1f} | {row.users_caught:.1f} of "
                     f"{row.users_attacked:.0f} | {delay} | {row.pr_auc:.3f} |")
    path = config.RESULTS / f"table_{period}.md"
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Saved {path}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--final", action="store_true", help="use the test results")
    period = "test" if parser.parse_args().final else "validation"

    total_file = config.RESULTS / f"metrics_{period}.csv"
    if not total_file.exists():
        command = "python -m src.evaluate" + (" --final" if period == "test" else "")
        raise SystemExit(f"No {total_file.name}. First run:  {command}")
    config.ensure_dirs()
    total = pd.read_csv(total_file)
    budget_curve(total, period)
    caught_per_day(pd.read_csv(config.RESULTS / f"metrics_{period}_by_day.csv"), period)
    results_table(total, period)


if __name__ == "__main__":
    main()
