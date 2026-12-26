import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.abspath(os.path.join(BASE_DIR, "..", "data", "output"))


def plot_pathfinding():
    path = os.path.join(OUT_DIR, "pathfinding_benchmark.csv")
    if not os.path.exists(path):
        return
    df = pd.read_csv(path)

    # 1. Runtime scaling
    plt.figure(figsize=(8, 5))
    for algo in ["BFS", "DFS", "Dijkstra", "A*"]:
        sub = df[df["Algorithm"] == algo]
        plt.plot(sub["Nodes"], sub["Avg_Time_ms"], marker="o", linewidth=2, label=algo)
    plt.title("Pathfinding Execution Time vs Graph Size")
    plt.xlabel("Number of Intersections (Nodes, V)")
    plt.ylabel("Average Execution Time (ms)")
    plt.legend()
    plt.grid(alpha=0.5)
    plt.tight_layout()
    plt.savefig(os.path.join(OUT_DIR, "pathfinding_runtime.png"), dpi=150)
    plt.close()

    # 2. A* vs Dijkstra Nodes Explored
    plt.figure(figsize=(8, 5))
    for algo, style in [("Dijkstra", "s--"), ("A*", "o-")]:
        sub = df[df["Algorithm"] == algo]
        plt.plot(sub["Nodes"], sub["Nodes_Explored"], style, linewidth=2, label=algo)
    plt.title("Search Space Reduction: Dijkstra vs A* (Euclidean Heuristic)")
    plt.xlabel("Number of Intersections (Nodes, V)")
    plt.ylabel("Nodes Explored (Popped from Priority Queue)")
    plt.legend()
    plt.grid(alpha=0.5)
    plt.tight_layout()
    plt.savefig(os.path.join(OUT_DIR, "astar_vs_dijkstra_explored.png"), dpi=150)
    plt.close()


def plot_dynamic_routing():
    path = os.path.join(OUT_DIR, "dynamic_routing_benchmark.csv")
    if not os.path.exists(path):
        return
    df = pd.read_csv(path)

    plt.figure(figsize=(8, 4.5))
    bars = plt.bar(df["Scenario"], df["Updated_Cost"], color=["#3498db", "#e67e22", "#e74c3c", "#2ecc71"])
    for bar, changed in zip(bars, df["Route_Changed"]):
        label = "Rerouted" if changed == 1 else "Same Route"
        plt.text(bar.get_x() + bar.get_width() / 2, bar.get_height() + 0.3, label, ha="center", fontsize=9)
    plt.title("Dynamic Traffic Routing (DP): Route Cost Across Traffic Scenarios")
    plt.xlabel("Traffic Scenario")
    plt.ylabel("Optimal Travel Cost")
    plt.xticks(rotation=15)
    plt.grid(axis="y", alpha=0.4)
    plt.tight_layout()
    plt.savefig(os.path.join(OUT_DIR, "dynamic_routing_scenarios.png"), dpi=150)
    plt.close()


def plot_scheduling():
    path = os.path.join(OUT_DIR, "scheduling_benchmark.csv")
    if not os.path.exists(path):
        return
    df = pd.read_csv(path)

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4.5))
    for algo, color in [("Greedy", "#e74c3c"), ("DynamicProgramming", "#2ecc71")]:
        sub = df[df["Algorithm"] == algo]
        ax1.plot(sub["Size"], sub["Total_Cost"], marker="o", linewidth=2, label=algo, color=color)
        ax2.plot(sub["Size"], sub["Avg_Time_ms"], marker="s", linewidth=2, label=algo, color=color)

    ax1.set_title("Scheduling Solution Quality: Greedy vs DP")
    ax1.set_xlabel("Vehicles / Routes (N)")
    ax1.set_ylabel("Total Operational Cost (Lower is Better)")
    ax1.legend()
    ax1.grid(alpha=0.5)

    ax2.set_title("Scheduling Runtime Scaling: Greedy vs DP")
    ax2.set_xlabel("Vehicles / Routes (N)")
    ax2.set_ylabel("Average Execution Time (ms)")
    ax2.set_yscale("log")
    ax2.legend()
    ax2.grid(alpha=0.5)

    plt.tight_layout()
    plt.savefig(os.path.join(OUT_DIR, "scheduling_greedy_vs_dp.png"), dpi=150)
    plt.close()


def plot_tsp():
    path = os.path.join(OUT_DIR, "tsp_benchmark.csv")
    if not os.path.exists(path):
        return
    df = pd.read_csv(path)

    bb = df[df["Algorithm"] == "BranchAndBound"]
    nn = df[df["Algorithm"] == "NearestNeighbor"]
    nn_small = nn[nn["Cities"] <= bb["Cities"].max()]

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4.5))
    ax1.plot(bb["Cities"], bb["Avg_Time_ms"], marker="o", linewidth=2, label="Exact (Branch & Bound)", color="#8e44ad")
    ax1.plot(nn["Cities"], nn["Avg_Time_ms"], marker="s", linewidth=2, label="Approx (Nearest Neighbor)", color="#16a085")
    ax1.set_title("TSP Execution Time: Exact vs Approximation (Log Scale)")
    ax1.set_xlabel("Number of Cities (N)")
    ax1.set_ylabel("Average Execution Time (ms)")
    ax1.set_yscale("log")
    ax1.legend()
    ax1.grid(alpha=0.5)

    ax2.plot(bb["Cities"], bb["Tour_Cost"], marker="o", linewidth=2, label="Exact (Branch & Bound)", color="#8e44ad")
    ax2.plot(nn_small["Cities"], nn_small["Tour_Cost"], marker="s", linewidth=2, label="Approx (Nearest Neighbor)", color="#16a085")
    ax2.set_title("TSP Tour Cost: Exact Optimal vs Nearest Neighbor")
    ax2.set_xlabel("Number of Cities (N)")
    ax2.set_ylabel("Total Tour Cost")
    ax2.legend()
    ax2.grid(alpha=0.5)

    plt.tight_layout()
    plt.savefig(os.path.join(OUT_DIR, "tsp_exact_vs_approx.png"), dpi=150)
    plt.close()


def main():
    plot_pathfinding()
    plot_dynamic_routing()
    plot_scheduling()
    plot_tsp()
    print(f"Performance analysis charts saved in {OUT_DIR}")


if __name__ == "__main__":
    main()
