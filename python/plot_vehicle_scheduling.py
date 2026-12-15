import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "data"))


def main():
    csv_path = os.path.join(DATA_DIR, "vehicle_scheduling.csv")
    if not os.path.exists(csv_path):
        print(f"File not found: {csv_path}")
        return

    df = pd.read_csv(csv_path)
    routes = df["Route"].astype(str)
    x = np.arange(len(routes))
    width = 0.35

    plt.figure(figsize=(8, 4.5))
    plt.bar(x - width / 2, df["Greedy_Cost"], width, label=f"Greedy (Total={df['Greedy_Cost'].sum():.1f})", color="#e74c3c")
    plt.bar(x + width / 2, df["DP_Cost"], width, label=f"Dynamic Programming (Total={df['DP_Cost'].sum():.1f})", color="#2ecc71")

    plt.title("Vehicle Scheduling Cost per Route: Greedy vs Dynamic Programming")
    plt.xlabel("Route ID")
    plt.ylabel("Operational Assignment Cost")
    plt.xticks(x, [f"Route {r}\n(Dem={d})" for r, d in zip(df["Route"], df["Passenger_Demand"])])
    plt.legend()
    plt.grid(axis="y", alpha=0.4)
    plt.tight_layout()

    out_path = os.path.join(DATA_DIR, "vehicle_scheduling_comparison.png")
    plt.savefig(out_path, dpi=150)
    plt.close()
    print(f"Vehicle scheduling plot saved to {out_path}")


if __name__ == "__main__":
    main()
